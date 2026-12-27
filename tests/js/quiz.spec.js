"use strict";
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");

// canonicalSubmission() and sha256() live in helpers.js, shared with audio.spec.js.
const { canonicalSubmission, sha256 } = require("./helpers");

const TINY_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
const TINY_GIF_BASE64 = "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBTAA7";

// Writes to the real OS/browser clipboard via the Async Clipboard API, for
// tests that then send a genuine Control+V keypress -- the most realistic
// check available, exercising the actual native paste path a reader's
// browser uses. Chromium only accepts a handful of well-known types here
// (notably image/png) and validates that the bytes actually decode as that
// type, so this can't be used to simulate a wrong-type or corrupt paste.
async function writeImageToClipboard(page, base64, type) {
  await page.evaluate(
    async ({ base64, type }) => {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const blob = new Blob([bytes], { type: type });
      await navigator.clipboard.write([new ClipboardItem({ [type]: blob })]);
    },
    { base64: base64, type: type }
  );
}

// For invalid-input cases the real clipboard API refuses to hold (wrong
// MIME type, corrupt/undecodable image bytes), dispatch a synthetic `paste`
// DOM event directly instead. This bypasses the OS clipboard entirely, so
// it's only used where the real clipboard can't represent the scenario --
// the happy-path tests above use the real clipboard + real keypress.
async function dispatchSyntheticPaste(page, selector, bytesOrLength, type, filename) {
  await page.evaluate(
    ({ selector, bytesOrLength, type, filename }) => {
      const el = document.querySelector(selector);
      const bytes =
        typeof bytesOrLength === "number"
          ? new Uint8Array(bytesOrLength)
          : Uint8Array.from(atob(bytesOrLength), (c) => c.charCodeAt(0));
      const file = new File([bytes], filename, { type: type });
      const dt = new DataTransfer();
      dt.items.add(file);
      const event = new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true });
      el.dispatchEvent(event);
    },
    { selector: selector, bytesOrLength: bytesOrLength, type: type, filename: filename }
  );
}

// Builds a real PNG of the given size in the page and pastes it into the
// question's textarea through a synthetic paste event (no clipboard
// permission needed, so this runs in local headless Chromium too).
async function pasteGeneratedPng(page, width, height) {
  await page.evaluate(async ({ width, height }) => {
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext("2d");
    // Noise, so the image doesn't compress to nothing.
    const img = ctx.createImageData(width, height);
    for (let i = 0; i < img.data.length; i++) img.data[i] = (i * 2654435761) % 256;
    ctx.putImageData(img, 0, 0);
    const blob = await new Promise((r) => canvas.toBlob(r, "image/png"));
    const file = new File([blob], "shot.png", { type: "image/png" });
    const dt = new DataTransfer();
    dt.items.add(file);
    document.querySelector(".learnr2-text-input").dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true })
    );
  }, { width, height });
}

test.describe("single-choice questions", () => {
  test("the correct answer shows positive feedback and hides submit", async ({ page }) => {
    await page.goto("/single-choice");
    await page.locator("#single-choice-answer-0").check();
    await page.locator(".learnr2-submit").click();

    await expect(page.locator(".learnr2-feedback")).toHaveClass(/learnr2-feedback-correct/);
    await expect(page.locator(".learnr2-feedback")).toHaveText("Correct!");
    await expect(page.locator(".learnr2-submit")).toBeHidden();
  });

  test("an incorrect answer with allow_retry shows Try Again, which resets the question", async ({ page }) => {
    await page.goto("/single-choice");
    await page.locator("#single-choice-answer-1").check();
    await page.locator(".learnr2-submit").click();

    await expect(page.locator(".learnr2-feedback")).toHaveClass(/learnr2-feedback-incorrect/);
    await expect(page.locator(".learnr2-try-again")).toBeVisible();

    await page.locator(".learnr2-try-again").click();
    await expect(page.locator(".learnr2-submit")).toBeVisible();
    await expect(page.locator("#single-choice-answer-1")).not.toBeChecked();
  });
});

test.describe("random answer order", () => {
  test("the options are shuffled between loads but grade and restore the same", async ({ page }) => {
    await page.goto("/random-order");
    await page.evaluate(() => localStorage.clear());
    const orders = new Set();
    for (let i = 0; i < 8; i++) {
      await page.reload();
      orders.add((await page.locator(".learnr2-answer span").allTextContents()).join(","));
    }
    // Six options have 720 orderings; eight loads all identical is a 1 in 720^7 event.
    expect(orders.size).toBeGreaterThan(1);
    for (const order of orders) expect(order.split(",").sort()).toEqual(["1", "2", "3", "5", "7", "9"]);
    // Grading follows the option, not its position, and the saved pick is
    // found again after a reshuffle.
    await page.locator(".learnr2-answer").filter({ hasText: /^2$/ }).locator("input").check();
    await page.locator(".learnr2-submit").click();
    await expect(page.locator(".learnr2-feedback")).toHaveText("Correct!");
    await page.reload();
    await expect(page.locator(".learnr2-feedback")).toHaveText("Correct!");
    await expect(page.locator("input:checked + span")).toHaveText("2");
  });
});

test.describe("multiple-choice questions", () => {
  test("a partial selection is graded incorrect", async ({ page }) => {
    await page.goto("/multiple-choice");
    await page.locator("#multiple-choice-answer-0").check();
    await page.locator(".learnr2-submit").click();
    await expect(page.locator(".learnr2-feedback")).toHaveClass(/learnr2-feedback-incorrect/);
  });

  test("selecting exactly the correct answers is graded correct", async ({ page }) => {
    await page.goto("/multiple-choice");
    await page.locator("#multiple-choice-answer-0").check();
    await page.locator("#multiple-choice-answer-2").check();
    await page.locator(".learnr2-submit").click();
    await expect(page.locator(".learnr2-feedback")).toHaveClass(/learnr2-feedback-correct/);
  });
});

test.describe("text questions", () => {
  test("grading trims whitespace and ignores case", async ({ page }) => {
    await page.goto("/text");
    await page.locator(".learnr2-text-input").fill("  paris  ");
    await page.locator(".learnr2-submit").click();
    await expect(page.locator(".learnr2-feedback")).toHaveClass(/learnr2-feedback-correct/);
  });

  test("a wrong answer is graded incorrect", async ({ page }) => {
    await page.goto("/text");
    await page.locator(".learnr2-text-input").fill("London");
    await page.locator(".learnr2-submit").click();
    await expect(page.locator(".learnr2-feedback")).toHaveClass(/learnr2-feedback-incorrect/);
  });
});

test.describe("reflection questions", () => {
  test("locked type: submitting reveals the model answer and disables the response", async ({ page }) => {
    await page.goto("/reflection-locked");
    await page.locator("textarea").fill("My own explanation.");
    await page.locator(".learnr2-submit").click();

    await expect(page.locator(".learnr2-model-answer")).toBeVisible();
    await expect(page.locator(".learnr2-model-answer")).toContainText("Rayleigh scattering.");
    await expect(page.locator("textarea")).toBeDisabled();
    await expect(page.locator(".learnr2-submit")).toBeHidden();
  });

  test("locked type: state survives a reload", async ({ page }) => {
    await page.goto("/reflection-locked");
    await page.locator("textarea").fill("Persisted answer.");
    await page.locator(".learnr2-submit").click();

    await page.reload();
    await expect(page.locator("textarea")).toHaveValue("Persisted answer.");
    await expect(page.locator("textarea")).toBeDisabled();
    await expect(page.locator(".learnr2-model-answer")).toBeVisible();
  });

  test("editable type: Submit locks it with an Edit button; Edit reopens it with a Submit button", async ({ page }) => {
    await page.goto("/reflection-editable");
    const submit = page.locator(".learnr2-submit");
    const textarea = page.locator("textarea");
    const note = page.locator(".learnr2-editing-note");
    await expect(submit).toHaveText("Submit Answer");

    await textarea.fill("First draft.");
    await submit.click();
    // Submitted: locked, and the button offers to reopen it.
    await expect(textarea).toBeDisabled();
    await expect(submit).toHaveText("Edit Answer");
    await expect(note).toBeHidden();

    // Edit only reopens: nothing is saved yet, and the reader is told so.
    await submit.click();
    await expect(textarea).toBeEnabled();
    await expect(submit).toHaveText("Submit Answer");
    await expect(note).toBeVisible();
    await expect(note).toHaveText("Editing. Submit to save your changes.");

    await textarea.fill("Revised answer.");
    await submit.click();
    await expect(textarea).toBeDisabled();
    await expect(submit).toHaveText("Edit Answer");
    await expect(note).toBeHidden();

    await page.reload();
    await expect(textarea).toHaveValue("Revised answer.");
    await expect(textarea).toBeDisabled();
  });

  test("editable type: a reopened edit survives a reload as an edit, still showing the last submitted answer", async ({ page }) => {
    await page.goto("/reflection-editable");
    await page.locator("textarea").fill("First draft.");
    await page.locator(".learnr2-submit").click();
    await page.locator(".learnr2-submit").click(); // Edit
    await page.locator("textarea").fill("Unsent change.");

    await page.reload();
    await expect(page.locator(".learnr2-submit")).toHaveText("Submit Answer");
    await expect(page.locator("textarea")).toBeEnabled();
    await expect(page.locator(".learnr2-editing-note")).toBeVisible();
    // The unsent change was never received.
    await expect(page.locator("textarea")).toHaveValue("First draft.");
  });

  test("an ordinary reflection question stays locked for good: no Edit button", async ({ page }) => {
    await page.goto("/reflection-locked");
    await page.locator("textarea").fill("My answer.");
    await page.locator(".learnr2-submit").click();
    await expect(page.locator("textarea")).toBeDisabled();
    await expect(page.locator(".learnr2-submit")).toBeHidden();
  });

  test("with no answer() marked correct: submitting saves the response but reveals no model answer box", async ({
    page
  }) => {
    await page.goto("/reflection-no-model-answer");
    // This fixture uses validate: "integer" (see the "how many minutes"
    // example it's modeled on), which renders a single-line input sized
    // like student_info()'s fields rather than a multi-row textarea.
    await page.locator(".learnr2-text-input").fill("90");
    await page.locator(".learnr2-submit").click();

    // Still behaves like a normal reflection_editable submission otherwise --
    // just nothing to reveal.
    await expect(page.locator(".learnr2-model-answer")).toBeHidden();
    await expect(page.locator(".learnr2-model-answer")).toBeEmpty();
    await expect(page.locator(".learnr2-submit")).toHaveText("Edit Answer");
    await expect(page.locator(".learnr2-text-input")).toBeDisabled();

    await page.reload();
    await expect(page.locator(".learnr2-text-input")).toHaveValue("90");
    await expect(page.locator(".learnr2-model-answer")).toBeHidden();
  });
});

test.describe("validate = \"integer\"", () => {
  test("text question: non-integer input is rejected without grading, valid input proceeds to grading", async ({ page }) => {
    await page.goto("/text-integer");
    const input = page.locator(".learnr2-text-input");
    const feedback = page.locator(".learnr2-feedback");

    await input.fill("nineteen ninety-nine");
    await page.locator(".learnr2-submit").click();
    await expect(feedback).toHaveClass(/learnr2-feedback-incorrect/);
    await expect(feedback).toHaveText(/whole number/);
    // Rejected at the validation step, before grading -- input stays enabled.
    await expect(input).toBeEnabled();

    await input.fill("2000");
    await page.locator(".learnr2-submit").click();
    await expect(feedback).toHaveText("Incorrect.");
    await expect(input).toBeDisabled();
  });

  test("text question: a signed integer passes validation and grades correct", async ({ page }) => {
    await page.goto("/text-integer");
    await page.locator(".learnr2-text-input").fill("1999");
    await page.locator(".learnr2-submit").click();
    await expect(page.locator(".learnr2-feedback")).toHaveClass(/learnr2-feedback-correct/);
  });

  test("reflection_editable question: non-integer input blocks submission, no model answer revealed", async ({ page }) => {
    await page.goto("/reflection-editable-integer");
    // validate: "integer" renders a single-line input, not a textarea (see
    // the fixture above).
    const textarea = page.locator(".learnr2-text-input");
    const feedback = page.locator(".learnr2-feedback");

    await textarea.fill("about an hour");
    await page.locator(".learnr2-submit").click();
    await expect(feedback).toHaveClass(/learnr2-feedback-incorrect/);
    await expect(feedback).toHaveText(/whole number/);
    await expect(page.locator(".learnr2-model-answer")).toBeHidden();
    await expect(textarea).toBeEnabled();

    await textarea.fill("45");
    await page.locator(".learnr2-submit").click();
    await expect(page.locator(".learnr2-model-answer")).toBeVisible();
    // Submitted: locked behind an Edit button, like every reflection_editable.
    await expect(textarea).toBeDisabled();
    await expect(page.locator(".learnr2-submit")).toHaveText("Edit Answer");
  });
});

test.describe("image paste (allow_image)", () => {
  test.beforeEach(async ({ context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  });

  test("pasting into the response textarea captures the image", async ({ page }) => {
    // Regression test: paste handling originally lived only on the small
    // box below the textarea. A reader naturally clicks the textarea (the
    // obvious input) and pastes there; that must work too.
    await page.goto("/reflection-image");
    await writeImageToClipboard(page, TINY_PNG_BASE64, "image/png");

    await page.locator("textarea").click();
    await page.keyboard.press("Control+V");

    await expect(page.locator(".learnr2-image-paste-preview")).toBeVisible();
    const src = await page.locator(".learnr2-image-paste-preview").getAttribute("src");
    expect(src).toMatch(/^data:image\/(webp|jpeg);base64,/);
  });

  test("plain text pasted into the textarea is unaffected", async ({ page }) => {
    await page.goto("/reflection-image");
    await page.evaluate(async () => {
      await navigator.clipboard.writeText("just some notes");
    });

    await page.locator("textarea").click();
    await page.keyboard.press("Control+V");

    await expect(page.locator("textarea")).toHaveValue("just some notes");
    await expect(page.locator(".learnr2-image-paste-error")).toBeHidden();
  });

  test("pasting directly into the dedicated box also works", async ({ page }) => {
    await page.goto("/reflection-image");
    await writeImageToClipboard(page, TINY_PNG_BASE64, "image/png");

    await page.locator(".learnr2-image-paste").click();
    await page.keyboard.press("Control+V");

    await expect(page.locator(".learnr2-image-paste-preview")).toBeVisible();
  });

  test("a non-PNG raster image (GIF) is accepted and re-encoded (as WebP or JPEG)", async ({ page }) => {
    // A screenshot isn't guaranteed to already be a PNG -- the real OS
    // clipboard format varies by platform (verified: only the *write*
    // side of the newer Async Clipboard API is documented as PNG-only;
    // this code reads via the older paste-event path instead, which has
    // no such guarantee). So common raster types are accepted directly
    // and converted, rather than rejected for not already being PNG.
    await page.goto("/reflection-image");
    await dispatchSyntheticPaste(page, ".learnr2-image-paste", TINY_GIF_BASE64, "image/gif", "photo.gif");

    await expect(page.locator(".learnr2-image-paste-error")).toBeHidden();
    await expect(page.locator(".learnr2-image-paste-preview")).toBeVisible();
    // What's actually stored is always WebP or JPEG, regardless of the source format.
    const src = await page.locator(".learnr2-image-paste-preview").getAttribute("src");
    expect(src).toMatch(/^data:image\/(webp|jpeg);base64,/);
  });

  test("a non-image file (e.g. a PDF) is rejected with an error", async ({ page }) => {
    await page.goto("/reflection-image");
    await dispatchSyntheticPaste(page, ".learnr2-image-paste", TINY_PNG_BASE64, "application/pdf", "notes.pdf");

    await expect(page.locator(".learnr2-image-paste-error")).toBeVisible();
    await expect(page.locator(".learnr2-image-paste-error")).toContainText("Please paste an image");
    await expect(page.locator(".learnr2-image-paste-preview")).toBeHidden();
  });

  test("an oversized image is rejected with an error", async ({ page }) => {
    await page.goto("/reflection-image");
    // 20MB + 100 bytes, just over quiz.js's MAX_BYTES sanity cap. (Anything
    // under it is accepted and shrunk; see the compression tests below.)
    await dispatchSyntheticPaste(
      page,
      ".learnr2-image-paste",
      20 * 1024 * 1024 + 100,
      "image/png",
      "huge.png"
    );

    await expect(page.locator(".learnr2-image-paste-error")).toContainText("too large");
  });

  test("pasting an image hides the text box; removing it brings the box back", async ({ page }) => {
    await page.goto("/reflection-image");
    await writeImageToClipboard(page, TINY_PNG_BASE64, "image/png");

    await page.locator("textarea").click();
    await page.keyboard.press("Control+V");
    await expect(page.locator(".learnr2-image-paste-preview")).toBeVisible();
    await expect(page.locator("textarea")).toBeHidden();

    await page.locator(".learnr2-image-paste-remove").click();
    await expect(page.locator(".learnr2-image-paste-preview")).toBeHidden();
    await expect(page.locator("textarea")).toBeVisible();
  });

  test("submitting saves only the image, which survives a reload", async ({ page }) => {
    await page.goto("/reflection-image");
    await writeImageToClipboard(page, TINY_PNG_BASE64, "image/png");

    await page.locator("textarea").fill("Here is my plot.");
    await page.locator("textarea").click();
    await page.keyboard.press("Control+V");
    await expect(page.locator(".learnr2-image-paste-preview")).toBeVisible();

    await page.locator(".learnr2-submit").click();
    await expect(page.locator("textarea")).toBeDisabled();

    await page.reload();
    await expect(page.locator("textarea")).toBeHidden();
    await expect(page.locator("textarea")).toHaveValue("");
    await expect(page.locator(".learnr2-image-paste-preview")).toBeVisible();
    const src = await page.locator(".learnr2-image-paste-preview").getAttribute("src");
    expect(src).toMatch(/^data:image\/(webp|jpeg);base64,/);
    await expect(page.locator(".learnr2-image-paste")).toHaveClass(/learnr2-image-paste-disabled/);
  });

  test("Edit Answer reopens only the image box of a submitted question", async ({ page }) => {
    // Readers who submitted the wrong screenshot had to Start Over the
    // whole tutorial to fix it.
    await page.goto("/reflection-image");
    const replace = page.locator(".learnr2-image-edit");
    await expect(replace).toBeHidden();

    await dispatchSyntheticPaste(page, ".learnr2-image-paste", TINY_PNG_BASE64, "image/png", "first.png");
    await expect(page.locator(".learnr2-image-paste-preview")).toBeVisible();
    await page.locator(".learnr2-submit").click();
    await expect(page.locator(".learnr2-submit")).toBeHidden();
    await expect(replace).toHaveText("Edit Answer");

    await replace.click();
    await expect(replace).toBeHidden();
    await expect(page.locator(".learnr2-submit")).toBeVisible();
    await expect(page.locator(".learnr2-editing-note")).toContainText("paste a new screenshot");
    await expect(page.locator(".learnr2-image-paste")).not.toHaveClass(/learnr2-image-paste-disabled/);
    // The text box stays out of reach, even with the image removed.
    await expect(page.locator("textarea")).toBeHidden();
    await page.locator(".learnr2-image-paste-remove").click();
    await expect(page.locator("textarea")).toBeHidden();

    // A reload mid-replace keeps it reopened, and still counts as unsubmitted.
    await page.reload();
    await expect(page.locator(".learnr2-submit")).toBeVisible();
    await expect(page.locator("textarea")).toBeHidden();
    const editing = await page.evaluate(() => {
      for (let i = 0; i < localStorage.length; i++) {
        let value = null;
        try { value = JSON.parse(localStorage.getItem(localStorage.key(i))); } catch (e) {}
        if (value && value.submitted) return value.editing === true;
      }
      return null;
    });
    expect(editing).toBe(true);

    await dispatchSyntheticPaste(page, ".learnr2-image-paste", TINY_GIF_BASE64, "image/gif", "second.gif");
    await expect(page.locator(".learnr2-image-paste-preview")).toBeVisible();
    await page.locator(".learnr2-submit").click();
    await expect(page.locator(".learnr2-submit")).toBeHidden();
    await expect(replace).toBeVisible();
    await expect(page.locator(".learnr2-image-paste")).toHaveClass(/learnr2-image-paste-disabled/);

    await page.reload();
    await expect(replace).toBeVisible();
    await expect(page.locator(".learnr2-image-paste-preview")).toBeVisible();
  });

  test("submitting a replacement with no image is refused", async ({ page }) => {
    await page.goto("/reflection-image");
    await dispatchSyntheticPaste(page, ".learnr2-image-paste", TINY_PNG_BASE64, "image/png", "first.png");
    await expect(page.locator(".learnr2-image-paste-preview")).toBeVisible();
    await page.locator(".learnr2-submit").click();

    await page.locator(".learnr2-image-edit").click();
    await page.locator(".learnr2-image-paste-remove").click();
    await page.locator(".learnr2-submit").click();
    await expect(page.locator(".learnr2-feedback")).toHaveText("Paste an image before submitting.");
    await expect(page.locator(".learnr2-submit")).toBeVisible();
    await expect(page.locator("textarea")).toBeHidden();
  });

  // The hint leads with the screenshot shortcut of the reader's system, so
  // these tests say which system the page is on rather than inherit the
  // machine's.
  async function pretendPlatform(page, platform, userAgent) {
    await page.addInitScript(([platform, userAgent]) => {
      Object.defineProperty(navigator, "userAgentData", { get: () => ({ platform }) });
      if (userAgent) {
        Object.defineProperty(navigator, "userAgent", { get: () => userAgent });
      }
    }, [platform, userAgent || null]);
  }

  const pasteHint = (key) => `Paste a screenshot with ${key} into the text box above, ` +
    "or click here and paste it directly.";

  for (const [platform, shortcut, key] of [
    ["macOS", "Cmd+Ctrl+Shift+4", "Cmd+V"],
    ["Windows", "Win+Shift+S", "Ctrl+V"],
    ["Chrome OS", "Ctrl+Shift+Show windows", "Ctrl+V"]
  ]) {
    test(`the paste hint names the screenshot and paste shortcuts on ${platform}`, async ({ page }) => {
      await pretendPlatform(page, platform);
      await page.goto("/reflection-image");
      await expect(page.locator(".learnr2-image-paste-placeholder")).toHaveText(
        `To take a screenshot, press ${shortcut} and drag over what you want to show. ${pasteHint(key)}`
      );
    });
  }

  test("the paste hint names no screenshot shortcut where there is not one to name", async ({ page }) => {
    await pretendPlatform(page, "Linux");
    await page.goto("/reflection-image");
    await expect(page.locator(".learnr2-image-paste-placeholder")).toHaveText(pasteHint("Ctrl+V"));
  });

  test("the paste hint names no screenshot shortcut on a phone", async ({ page }) => {
    await pretendPlatform(page, "", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1");
    await page.goto("/reflection-image");
    await expect(page.locator(".learnr2-image-paste-placeholder")).toHaveText(pasteHint("Cmd+V"));
  });

  test("the replacing note and the not-an-image error name the reader's paste key", async ({ page }) => {
    await pretendPlatform(page, "macOS");
    await page.goto("/reflection-image");
    await dispatchSyntheticPaste(page, ".learnr2-image-paste", 10, "text/plain", "notes.txt");
    await expect(page.locator(".learnr2-image-paste-error")).toHaveText(
      "Please paste an image (copy a screenshot, then press Cmd+V here)."
    );
    await dispatchSyntheticPaste(page, ".learnr2-image-paste", TINY_PNG_BASE64, "image/png", "first.png");
    await page.locator(".learnr2-submit").click();
    await page.locator(".learnr2-image-edit").click();
    await expect(page.locator(".learnr2-question")).toContainText(
      "Click the image box and paste a new screenshot (Cmd+V), then Submit."
    );
  });

  test("allow_text = FALSE: no text box, and Submit needs an image", async ({ page }) => {
    await pretendPlatform(page, "Linux");
    await page.goto("/reflection-image-only");
    await expect(page.locator("textarea")).toBeHidden();
    await expect(page.locator(".learnr2-image-paste-placeholder")).toHaveText(
      "Click here, then paste a screenshot with Ctrl+V."
    );

    await page.locator(".learnr2-submit").click();
    await expect(page.locator(".learnr2-feedback")).toHaveText("Paste an image before submitting.");
    await expect(page.locator(".learnr2-submit")).toBeVisible();

    await dispatchSyntheticPaste(page, ".learnr2-image-paste", TINY_PNG_BASE64, "image/png", "plot.png");
    await expect(page.locator(".learnr2-image-paste-preview")).toBeVisible();
    // Removing the image doesn't bring a text box back.
    await page.locator(".learnr2-image-paste-remove").click();
    await expect(page.locator("textarea")).toBeHidden();

    await dispatchSyntheticPaste(page, ".learnr2-image-paste", TINY_PNG_BASE64, "image/png", "plot.png");
    await page.locator(".learnr2-submit").click();
    await expect(page.locator(".learnr2-submit")).toBeHidden();
    await expect(page.locator(".learnr2-image-edit")).toBeVisible();

    await page.reload();
    await expect(page.locator("textarea")).toBeHidden();
    await expect(page.locator(".learnr2-image-paste-preview")).toBeVisible();
  });

  test("a text-only reflection has no Edit Answer button", async ({ page }) => {
    await page.goto("/reflection-locked");
    await page.locator("textarea").fill("Some thoughts.");
    await page.locator(".learnr2-submit").click();
    await expect(page.locator(".learnr2-image-edit")).toHaveCount(0);
  });
});

test.describe("show_text = FALSE", () => {
  test("the prompt is hidden visually but stays in the DOM", async ({ page }) => {
    await page.goto("/reflection-hidden-text");

    const prompt = page.locator(".learnr2-question-text");
    await expect(prompt).toHaveText("Paste a screenshot of a new browser tab.");
    await expect(prompt).toHaveClass(/learnr2-visually-hidden/);
    const box = await prompt.boundingBox();
    expect(box.width).toBeLessThanOrEqual(1);
    expect(box.height).toBeLessThanOrEqual(1);
    // The rest of the widget still renders normally.
    await expect(page.locator("textarea")).toBeVisible();
    await expect(page.locator(".learnr2-submit")).toBeVisible();
  });

  test("a normal question (showText true) still shows its prompt", async ({ page }) => {
    await page.goto("/reflection-image");

    const prompt = page.locator(".learnr2-question-text");
    await expect(prompt).toBeVisible();
    await expect(prompt).not.toHaveClass(/learnr2-visually-hidden/);
  });
});

test.describe("student info form", () => {
  test("unsubmitted typing is kept as a draft across a reload, but not as an answer", async ({ page }) => {
    await page.goto("/student-info");
    await page.locator("#learnr2-info-student-info-name").fill("Ada Lovelace");
    await page.locator("#learnr2-info-student-info-email").fill("ada@example.com");
    // Blur the last field to force a save without waiting on the debounce.
    await page.locator("body").click();

    await page.reload();
    await expect(page.locator("#learnr2-info-student-info-name")).toHaveValue("Ada Lovelace");
    await expect(page.locator("#learnr2-info-student-info-email")).toHaveValue("ada@example.com");
  });

  test("button reads Submit, flags a missing required field, then switches to Edit on a valid submission", async ({ page }) => {
    await page.goto("/student-info");

    const submit = page.locator(".learnr2-info .learnr2-submit");
    const feedback = page.locator(".learnr2-info .learnr2-feedback");
    await expect(submit).toHaveText("Submit");

    // Required fields still blank -- clicking should flag it, not silently
    // succeed, and it must not switch to "Edit" for an invalid attempt.
    await submit.click();
    await expect(feedback).toBeVisible();
    await expect(feedback).toHaveClass(/learnr2-feedback-incorrect/);
    await expect(submit).toHaveText("Submit");
    await expect(
      page.locator("#learnr2-info-student-info-name")
        .locator("xpath=../div[contains(@class,'learnr2-info-error')]")
    ).toBeVisible();

    await page.locator("#learnr2-info-student-info-name").fill("Ada Lovelace");
    await page.locator("#learnr2-info-student-info-email").fill("ada@example.com");
    await submit.click();
    await expect(feedback).toHaveClass(/learnr2-feedback-correct/);
    // Mirrors question()'s reflection_editable behavior exactly: once
    // submitted successfully, further clicks are edits, not first submissions.
    await expect(submit).toHaveText("Edit");
    // Submitted: the fields lock, so what is shown is what was received.
    await expect(page.locator("#learnr2-info-student-info-name")).toBeDisabled();

    // Edit reopens the fields and turns the button back into Submit.
    await submit.click();
    await expect(page.locator("#learnr2-info-student-info-name")).toBeEditable();
    await expect(submit).toHaveText("Submit");
    await expect(page.locator(".learnr2-info .learnr2-editing-note")).toBeVisible();

    await page.locator("#learnr2-info-student-info-name").fill("Ada King");
    await submit.click();
    await expect(submit).toHaveText("Edit");
    await expect(page.locator("#learnr2-info-student-info-name")).toBeDisabled();
    await expect(page.locator(".learnr2-info .learnr2-editing-note")).toBeHidden();
  });

  test("a submitted form is still locked with an Edit button after a reload", async ({ page }) => {
    await page.goto("/student-info");
    await page.locator("#learnr2-info-student-info-name").fill("Ada Lovelace");
    await page.locator("#learnr2-info-student-info-email").fill("ada@example.com");
    await page.locator(".learnr2-info .learnr2-submit").click();

    await page.reload();
    await expect(page.locator(".learnr2-info .learnr2-submit")).toHaveText("Edit");
    await expect(page.locator("#learnr2-info-student-info-name")).toHaveValue("Ada Lovelace");
    await expect(page.locator("#learnr2-info-student-info-name")).toBeDisabled();
  });

  test("required fields (name, email) are marked with * and show an inline error when left blank", async ({ page }) => {
    await page.goto("/student-info");

    await expect(page.locator("label[for='learnr2-info-student-info-name']")).toContainText("*");
    await expect(page.locator("label[for='learnr2-info-student-info-email']")).toContainText("*");
    await expect(page.locator("label[for='learnr2-info-student-info-id']")).not.toContainText("*");

    const nameInput = page.locator("#learnr2-info-student-info-name");
    const nameError = nameInput.locator("xpath=../div[contains(@class,'learnr2-info-error')]");

    await nameInput.click();
    await page.locator("body").click(); // blur while still empty
    await expect(nameError).toBeVisible();

    await nameInput.fill("Ada Lovelace");
    await expect(nameError).toBeHidden();
  });

  test("email field is flagged when it has no '@', and clears once fixed", async ({ page }) => {
    await page.goto("/student-info");

    const emailInput = page.locator("#learnr2-info-student-info-email");
    const emailError = emailInput.locator("xpath=../div[contains(@class,'learnr2-info-error')]");

    await emailInput.fill("adaexample.com");
    await page.locator("body").click(); // blur
    await expect(emailError).toBeVisible();
    await expect(emailError).toContainText("@");

    await emailInput.fill("ada@example.com");
    await page.locator("body").click();
    await expect(emailError).toBeHidden();
  });
});

test.describe("download answers button", () => {
  test("downloads a JSON file with student info and question answers", async ({ page }) => {
    await page.goto("/download-answers");

    await page.locator("#learnr2-info-student-info-name").fill("Ada Lovelace");
    await page.locator("#learnr2-info-student-info-email").fill("ada@example.com");
    await page.locator(".learnr2-info .learnr2-submit").click();

    // Answer the single-choice question correctly, leave the reflection one
    // untouched to confirm unanswered questions are reported as such.
    const singleChoiceQuestion = page.locator(".learnr2-question", {
      has: page.locator("#single-choice-answer-0")
    });
    await singleChoiceQuestion.locator("#single-choice-answer-0").check();
    await singleChoiceQuestion.locator(".learnr2-submit").click();
    await expect(singleChoiceQuestion.locator(".learnr2-feedback")).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await page.locator(".learnr2-download-answers-btn").click();
    // The reflection question above was left unanswered on purpose, so the
    // "make sure you submitted" check should warn before letting this
    // through -- confirm it anyway to get the download.
    await expect(page.locator(".learnr2-confirm-dialog")).toContainText("Explain why the sky is blue");
    await page.locator(".learnr2-confirm-dialog-confirm").click();
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toMatch(/^class-101-.*\.json$/);

    const stream = await download.createReadStream();
    const chunks = [];
    for await (const chunk of stream) {
      chunks.push(chunk);
    }
    const contents = JSON.parse(Buffer.concat(chunks).toString("utf8"));

    // The file opens with what it is a submission for, in this order, before
    // anything the reader typed.
    expect(Object.keys(contents).slice(0, 6)).toEqual([
      "package", "version", "tutorial", "title", "learnr2Version", "page"
    ]);
    expect(contents.package).toBe("test.tutorials");
    expect(contents.version).toBe("1.2.3");
    expect(contents.tutorial).toBe("download-answers");
    expect(contents.title).toBe("Download answers fixture");
    expect(contents.learnr2Version).toBe("0.0.0.9000");

    expect(contents.info).toEqual({ name: "Ada Lovelace", email: "ada@example.com", id: null });
    // Two question() widgets plus the two persist:true {webr} exercises in
    // the fixture -- all one flat list now, each entry just { id, answer }.
    // (Page-order across the two kinds is covered by its own test below.)
    expect(contents.answers).toHaveLength(4);

    const choiceAnswer = contents.answers.find((a) => a.id === "single-choice");
    expect(choiceAnswer.answer).toEqual(["42"]);

    const reflectionAnswer = contents.answers.find((a) => a.id === "reflection-locked");
    expect(reflectionAnswer.answer).toBeNull();

    // Nothing is hashed or signed any more. The only non-plaintext field is
    // `time`: base-36 of (epoch-seconds * 8093 + 1000003). Decode it and
    // check it's within a minute of now.
    expect(contents).not.toHaveProperty("integrity");
    expect(contents).not.toHaveProperty("downloadedAt");
    expect(contents.time).toMatch(/^[0-9a-z]+$/);
    const decodedSecs = (parseInt(contents.time, 36) - 1000003) / 8093;
    expect(Number.isInteger(decodedSecs)).toBe(true);
    expect(Math.abs(decodedSecs - Date.now() / 1000)).toBeLessThan(60);

    // The file ends with its fingerprint, which anyone can recompute from the
    // file's own content, and no provenance for a fresh run. This fixture has
    // no gated sections, so progress counts questions only.
    expect(Object.keys(contents).slice(-3)).toEqual(["progress", "loadedFrom", "fingerprint"]);
    expect(contents.progress).toEqual({ sections: null, of: null, answered: 1, of_questions: 2 });
    expect(contents.loadedFrom).toBeNull();
    expect(contents.fingerprint).toMatch(/^[0-9a-f]{64}$/);
    expect(contents.fingerprint).toBe(sha256(canonicalSubmission(contents)));
    // A hand edit to the name would no longer match.
    expect(sha256(canonicalSubmission(Object.assign({}, contents, { info: { name: "Bob", email: "ada@example.com", id: null } })))).not.toBe(contents.fingerprint);

    // metadata: what a browser can actually expose (no computer name/username,
    // and no timestamp -- that's what `time` is for).
    expect(contents.metadata).not.toHaveProperty("capturedAt");
    expect(contents.metadata.deviceId).toMatch(/^[0-9a-f-]{20,}$/i);
    expect(typeof contents.metadata.userAgent).toBe("string");
    expect(typeof contents.metadata.timezone).toBe("string");
  });

  test("includes {webr} exercise code, keyed by exercise label not the internal block id", async ({ page }) => {
    await page.goto("/download-answers");

    await page.locator("#learnr2-info-student-info-name").fill("Ada Lovelace");
    await page.locator("#learnr2-info-student-info-email").fill("ada@example.com");
    await page.locator(".learnr2-info .learnr2-submit").click();

    // Simulate quarto-live's own editor having saved the reader's code for
    // "ex-attempted" (fixture block id "1") -- real key format confirmed
    // against quarto-live's own live-runtime.js: editor-<page>#webr-<id>-contents,
    // storing the plain code string, not JSON.
    await page.evaluate(() => {
      localStorage.setItem("editor-" + location.href + "#webr-1-contents", "sum(1:100)");
    });

    const downloadPromise = page.waitForEvent("download");
    await page.locator(".learnr2-download-answers-btn").click();
    // Neither question was answered -- confirm past the unanswered-questions
    // warning to get the download.
    await page.locator(".learnr2-confirm-dialog-confirm").click();
    const download = await downloadPromise;
    const stream = await download.createReadStream();
    const chunks = [];
    for await (const chunk of stream) {
      chunks.push(chunk);
    }
    const contents = JSON.parse(Buffer.concat(chunks).toString("utf8"));

    // "ex-not-persisted" and the plain non-exercise cell (fixture block ids
    // 3 and 4) must not appear at all -- neither has anywhere a code could
    // have been recorded. Exercises share the one `answers` list with
    // question() widgets now.
    const exerciseAnswers = contents.answers.filter((a) => a.id.indexOf("ex-") === 0);
    expect(exerciseAnswers).toEqual([
      { id: "ex-attempted", answer: "sum(1:100)" },
      { id: "ex-untouched", answer: null }
    ]);
  });

  test("records a pasted image as the question's answer (the image data URL string)", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/download-answers-image");

    await page.locator("#learnr2-info-student-info-name").fill("Ada Lovelace");
    await page.locator("#learnr2-info-student-info-email").fill("ada@example.com");
    await page.locator(".learnr2-info .learnr2-submit").click();

    const imageQuestion = page.locator(".learnr2-question", {
      has: page.locator(".learnr2-image-paste")
    });
    await writeImageToClipboard(page, TINY_PNG_BASE64, "image/png");
    await imageQuestion.locator(".learnr2-image-paste").click();
    await page.keyboard.press("Control+V");
    await expect(imageQuestion.locator(".learnr2-image-paste-preview")).toBeVisible();
    await imageQuestion.locator(".learnr2-submit").click();
    await expect(imageQuestion.locator(".learnr2-image-paste")).toHaveClass(
      /learnr2-image-paste-disabled/
    );

    const downloadPromise = page.waitForEvent("download");
    await page.locator(".learnr2-download-answers-btn").click();
    const download = await downloadPromise;
    const stream = await download.createReadStream();
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    const contents = JSON.parse(Buffer.concat(chunks).toString("utf8"));

    const imageAnswer = contents.answers.find((a) => a.id === "reflection-image");
    expect(imageAnswer.answer).toMatch(/^data:image\/(webp|jpeg);base64,/);
  });

  test("answers come back in true page order, question() widgets and {webr} exercises interleaved", async ({ page }) => {
    await page.goto("/download-answers-interleaved");

    await page.locator("#learnr2-info-student-info-name").fill("Ada Lovelace");
    await page.locator("#learnr2-info-student-info-email").fill("ada@example.com");
    await page.locator(".learnr2-info .learnr2-submit").click();

    // Save code for both {webr} cells and answer the first question, so
    // every entry has a real value -- order is what's under test.
    await page.evaluate(() => {
      localStorage.setItem("editor-" + location.href + "#webr-1-contents", "alpha()");
      localStorage.setItem("editor-" + location.href + "#webr-2-contents", "beta()");
    });
    const q1 = page.locator(".learnr2-question", { has: page.locator("#q-one-answer-0") });
    await q1.locator("#q-one-answer-0").check();
    await q1.locator(".learnr2-submit").click();

    const downloadPromise = page.waitForEvent("download");
    await page.locator(".learnr2-download-answers-btn").click();
    // q-two left unanswered -- confirm past the warning.
    await page.locator(".learnr2-confirm-dialog-confirm").click();
    const download = await downloadPromise;
    const stream = await download.createReadStream();
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    const contents = JSON.parse(Buffer.concat(chunks).toString("utf8"));

    // Page order is q-one, ex-alpha, q-two, ex-beta -- NOT the two
    // questions first and then the two exercises.
    expect(contents.answers).toEqual([
      { id: "q-one", answer: ["yes"] },
      { id: "ex-alpha", answer: "alpha()" },
      { id: "q-two", answer: null },
      { id: "ex-beta", answer: "beta()" }
    ]);
  });

  test("still finds a saved answer and exercise after the reader navigates to a different TOC section (URL hash change) before downloading", async ({ page }) => {
    // Regression test: quiz.js used to build every storage key from a fresh
    // `window.location.href` read at click time. Quarto's own TOC sidebar
    // links change the URL's hash without reloading the page -- completely
    // normal navigation -- so a reader who saved an answer while the hash
    // pointed at one section, then clicked to another section before
    // downloading, made collectAnswers() look for
    // keys under the new hash while the data was actually saved under the
    // old one. Nothing was lost, but the download silently came back empty
    // for that answer/exercise. Fixed by capturing a hash-stripped page URL
    // once at load time instead (matching how quarto-live's own editor
    // caches its storage key once, in its constructor).
    await page.goto("/download-answers");

    await page.locator("#learnr2-info-student-info-name").fill("Ada Lovelace");
    await page.locator("#learnr2-info-student-info-email").fill("ada@example.com");
    await page.locator(".learnr2-info .learnr2-submit").click();
    const singleChoiceQuestion = page.locator(".learnr2-question", {
      has: page.locator("#single-choice-answer-0")
    });
    await singleChoiceQuestion.locator("#single-choice-answer-0").check();
    await singleChoiceQuestion.locator(".learnr2-submit").click();
    await page.evaluate(() => {
      localStorage.setItem("editor-" + location.href + "#webr-1-contents", "sum(1:100)");
    });

    // Same as clicking a `<a href="#some-other-section">` TOC link: changes
    // location.hash without a page reload.
    await page.evaluate(() => { location.hash = "some-other-section"; });

    const downloadPromise = page.waitForEvent("download");
    await page.locator(".learnr2-download-answers-btn").click();
    // The reflection question is still unanswered -- confirm past the warning.
    await page.locator(".learnr2-confirm-dialog-confirm").click();
    const download = await downloadPromise;
    const stream = await download.createReadStream();
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    const contents = JSON.parse(Buffer.concat(chunks).toString("utf8"));

    const choiceAnswer = contents.answers.find((a) => a.id === "single-choice");
    expect(choiceAnswer.answer).toEqual(["42"]);
    expect(contents.answers).toContainEqual({ id: "ex-attempted", answer: "sum(1:100)" });
  });

  test("the device id is stable across repeated downloads (same browser/profile)", async ({ page }) => {
    await page.goto("/download-answers");
    await page.locator("#learnr2-info-student-info-name").fill("Ada Lovelace");
    await page.locator("#learnr2-info-student-info-email").fill("ada@example.com");
    await page.locator(".learnr2-info .learnr2-submit").click();

    async function download() {
      const downloadPromise = page.waitForEvent("download");
      await page.locator(".learnr2-download-answers-btn").click();
      // Neither question is answered in this test -- confirm past the
      // unanswered-questions warning each time.
      await page.locator(".learnr2-confirm-dialog-confirm").click();
      const dl = await downloadPromise;
      const stream = await dl.createReadStream();
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      return JSON.parse(Buffer.concat(chunks).toString("utf8"));
    }

    const first = await download();
    const second = await download();
    expect(second.metadata.deviceId).toBe(first.metadata.deviceId);
  });

  test("is blocked with an error if a required info field is missing", async ({ page }) => {
    await page.goto("/download-answers");

    // Only fill in name, leaving the also-required email blank.
    await page.locator("#learnr2-info-student-info-name").fill("Ada Lovelace");
    await page.locator("body").click();

    let downloadHappened = false;
    page.once("download", () => {
      downloadHappened = true;
    });

    await page.locator(".learnr2-download-answers-btn").click();
    await expect(page.locator(".learnr2-download-error")).toBeVisible();
    await expect(page.locator(".learnr2-download-error")).toContainText("submit your student information");
    expect(downloadHappened).toBe(false);

    // Submitting the form is refused while email is missing...
    await page.locator(".learnr2-info .learnr2-submit").click();
    await expect(page.locator(".learnr2-info .learnr2-feedback")).toHaveClass(/learnr2-feedback-incorrect/);
    // ...and accepted once it's filled in, after which the download works.
    await page.locator("#learnr2-info-student-info-email").fill("ada@example.com");
    await page.locator(".learnr2-info .learnr2-submit").click();

    const downloadPromise = page.waitForEvent("download");
    await page.locator(".learnr2-download-answers-btn").click();
    // Neither question is answered in this test -- confirm past the
    // unanswered-questions warning to get the download.
    await page.locator(".learnr2-confirm-dialog-confirm").click();
    await downloadPromise;
    await expect(page.locator(".learnr2-download-error")).toBeHidden();
  });

  test("is blocked with an error if the email field has no '@', even though it's non-empty", async ({ page }) => {
    await page.goto("/download-answers");

    await page.locator("#learnr2-info-student-info-name").fill("Ada Lovelace");
    await page.locator("#learnr2-info-student-info-email").fill("adaexample.com");
    await page.locator("body").click();

    let downloadHappened = false;
    page.once("download", () => {
      downloadHappened = true;
    });

    // A bad email can't be submitted, so the form stays unsubmitted and the
    // download says so.
    await page.locator(".learnr2-info .learnr2-submit").click();
    await expect(page.locator(".learnr2-info .learnr2-submit")).toHaveText("Submit");
    await page.locator(".learnr2-download-answers-btn").click();
    await expect(page.locator(".learnr2-download-error")).toBeVisible();
    await expect(page.locator(".learnr2-download-error")).toContainText("submit your student information");
    expect(downloadHappened).toBe(false);

    await page.locator("#learnr2-info-student-info-email").fill("ada@example.com");
    await page.locator(".learnr2-info .learnr2-submit").click();

    const downloadPromise = page.waitForEvent("download");
    await page.locator(".learnr2-download-answers-btn").click();
    // Neither question is answered in this test -- confirm past the
    // unanswered-questions warning to get the download.
    await page.locator(".learnr2-confirm-dialog-confirm").click();
    await downloadPromise;
    await expect(page.locator(".learnr2-download-error")).toBeHidden();
  });

  test("warns before downloading if a question hasn't been submitted, and lets the reader cancel", async ({ page }) => {
    await page.goto("/download-answers");
    await page.locator("#learnr2-info-student-info-name").fill("Ada Lovelace");
    await page.locator("#learnr2-info-student-info-email").fill("ada@example.com");
    await page.locator(".learnr2-info .learnr2-submit").click();

    let downloadHappened = false;
    page.once("download", () => {
      downloadHappened = true;
    });

    await page.locator(".learnr2-download-answers-btn").click();
    await expect(page.locator(".learnr2-confirm-dialog")).toBeVisible();
    await expect(page.locator(".learnr2-confirm-dialog")).toContainText("2 questions");
    await expect(page.locator(".learnr2-confirm-dialog")).toContainText("What is 6 times 7?");
    await expect(page.locator(".learnr2-confirm-dialog")).toContainText("Explain why the sky is blue");

    await page.locator(".learnr2-confirm-dialog-cancel").click();
    expect(downloadHappened).toBe(false);

    // Answer both questions, then downloading should go straight through
    // with no warning at all.
    const singleChoiceQuestion = page.locator(".learnr2-question", {
      has: page.locator("#single-choice-answer-0")
    });
    await singleChoiceQuestion.locator("#single-choice-answer-0").check();
    await singleChoiceQuestion.locator(".learnr2-submit").click();

    const reflectionQuestion = page.locator(".learnr2-question", { hasText: "Explain why the sky is blue" });
    await reflectionQuestion.locator("textarea").fill("Rayleigh scattering.");
    await reflectionQuestion.locator(".learnr2-submit").click();

    const downloadPromise = page.waitForEvent("download");
    await page.locator(".learnr2-download-answers-btn").click();
    await downloadPromise;
  });
});

test.describe("Start Over", () => {
  // The "clears saved answers ... then reloads" test drives a real
  // window.location.reload() and then asserts against the fresh page. The
  // sync (a JS-context sentinel + waitForFunction) is deterministic, but on
  // a heavily loaded CI runner the reload + quiz.js re-init can still blow
  // past the time budget occasionally. Retry on CI so one such blip is
  // reported "flaky" rather than failing the run; a genuine regression
  // still fails all attempts. No retries locally -- a local failure should
  // stay visible. The other tests here are deterministic and unaffected.
  test.describe.configure({ retries: process.env.CI ? 2 : 0 });

  test("appears at the bottom of the sidebar", async ({ page }) => {
    await page.goto("/download-answers");
    const sidebar = page.locator("#quarto-margin-sidebar");
    const button = sidebar.locator(".learnr2-start-over");
    await expect(button).toHaveText("Start Over");
    // Genuinely last, not just present -- appended after the TOC nav.
    await expect(sidebar.locator(":scope > *").last()).toHaveClass(/learnr2-start-over-container/);
  });

  test("with no sidebar (toc: false), sits at the top of the tutorial, directly after the title block", async ({ page }) => {
    await page.goto("/download-answers-no-toc");
    await expect(page.locator("#quarto-margin-sidebar")).toHaveCount(0);
    const container = page.locator(".learnr2-start-over-container");
    await expect(container).toHaveCount(1);
    await expect(container).toHaveClass(/learnr2-start-over-top/);
    await expect(container.locator(".learnr2-start-over")).toHaveText("Start Over");
    // Immediately after the title block, before any content.
    const previous = await container.evaluate((node) => node.previousElementSibling && node.previousElementSibling.id);
    expect(previous).toBe("title-block-header");
    // And still wired up: clicking it asks for confirmation.
    await container.locator(".learnr2-start-over").click();
    await expect(page.locator(".learnr2-confirm-dialog")).toBeVisible();
  });

  test("on a phone-width screen, where Quarto hides the sidebar, moves to the top; and back to the sidebar when the window widens", async ({ page }) => {
    // The sidebar element exists here (toc: true) but is display: none at
    // this width, exactly as in a real render -- a button appended into it
    // would be invisible.
    await page.setViewportSize({ width: 600, height: 900 });
    await page.goto("/download-answers");
    await expect(page.locator("#quarto-margin-sidebar")).toBeHidden();
    const container = page.locator(".learnr2-start-over-container");
    await expect(container).toHaveClass(/learnr2-start-over-top/);
    await expect(container.locator(".learnr2-start-over")).toBeVisible();
    const previous = await container.evaluate((node) => node.previousElementSibling && node.previousElementSibling.id);
    expect(previous).toBe("title-block-header");

    await page.setViewportSize({ width: 1280, height: 900 });
    const sidebar = page.locator("#quarto-margin-sidebar");
    await expect(sidebar).toBeVisible();
    await expect(sidebar.locator(".learnr2-start-over")).toBeVisible();
    await expect(container).not.toHaveClass(/learnr2-start-over-top/);
    await expect(page.locator(".learnr2-start-over")).toHaveCount(1);
  });

  test("the top placement is outside every section, so the progressive reveal never hides it", async ({ page }) => {
    await page.goto("/progressive-sections-no-toc");
    await expect(page.locator(".learnr2-start-over")).toBeVisible();
    // Later sections are still locked; the button is not inside any of them.
    await expect(page.locator("#running-r-code")).toBeHidden();
    const insideSection = await page.locator(".learnr2-start-over-container").evaluate((node) => !!node.closest("section"));
    expect(insideSection).toBe(false);
  });

  test("clears saved answers, student info, and {webr} exercise persistence, but not the device id, then reloads", async ({ page }) => {
    // This test does a real full-page reload mid-way (Start Over calls
    // window.location.reload()); on a loaded CI runner that reload plus
    // quiz.js re-initialising can legitimately take longer than the default
    // 15s test budget, so give it the 3x slow-test allowance.
    test.slow();
    await page.goto("/download-answers");

    await page.locator("#learnr2-info-student-info-name").fill("Ada Lovelace");
    await page.locator("#learnr2-info-student-info-email").fill("ada@example.com");
    await page.locator("body").click();
    await page.locator("#single-choice-answer-0").check();
    const singleChoice = page.locator(".learnr2-question", { has: page.locator("#single-choice-answer-0") });
    await singleChoice.locator(".learnr2-submit").click();

    // Stand in for a real quarto-live {webr} exercise's own persisted code
    // (this fixture harness has no live webr runtime to produce one) and
    // for a device id that must survive -- it identifies this browser
    // across every tutorial and visit, not this one tutorial's progress.
    await page.evaluate(() => {
      localStorage.setItem("editor-" + location.href + "#some_exercise", JSON.stringify({ code: "1 + 1" }));
      localStorage.setItem("learnr2-device-id", "test-device-should-survive");
    });

    await page.locator(".learnr2-start-over").click();
    // Start Over clears localStorage and then calls window.location.reload();
    // every assertion below must run against the *reloaded* page. Syncing on
    // a load event isn't reliable here -- `waitForLoadState()` resolves
    // against the already-loaded current page, and even `waitForEvent("load")`
    // leaves a window where, under CPU load, the reload hasn't finished and
    // the assertions poll the stale pre-reload DOM (input still filled, radio
    // still checked) until they time out. Instead, tag the current JS context
    // and wait for that tag to be *gone* -- the reload replaces the context,
    // so `__preReload` is only ever undefined once the fresh page is live.
    await page.evaluate(() => {
      window.__preReload = true;
    });
    await page.locator(".learnr2-confirm-dialog-confirm").click();
    await page.waitForFunction(() => window.__preReload === undefined);

    // Now definitely on the reloaded page: localStorage was cleared, so the
    // fresh render has an empty info field and an unchecked radio.
    await expect(page.locator("#learnr2-info-student-info-name")).toHaveValue("");
    await expect(page.locator("#single-choice-answer-0")).not.toBeChecked();

    const remaining = await page.evaluate(() => {
      const keys = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k.indexOf("learnr2-" + location.href) === 0 || k.indexOf("editor-" + location.href) === 0) {
          keys.push(k);
        }
      }
      return keys;
    });
    expect(remaining).toEqual([]);
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem("learnr2-device-id")))
      .toBe("test-device-should-survive");
  });

  test("does nothing if the confirmation is dismissed", async ({ page }) => {
    await page.goto("/download-answers");
    await page.locator("#learnr2-info-student-info-name").fill("Ada Lovelace");
    await page.locator("body").click();

    await page.locator(".learnr2-start-over").click();
    await page.locator(".learnr2-confirm-dialog-cancel").click();

    // No reload happened -- the value typed above is still right there.
    await expect(page.locator("#learnr2-info-student-info-name")).toHaveValue("Ada Lovelace");
  });

  test("still clears a saved answer after the reader navigates to a different TOC section (URL hash change) before clicking Start Over", async ({ page }) => {
    // Same underlying bug as the equivalent download-answers regression
    // test above, but for clearAllProgress()'s own key prefixes.
    await page.goto("/download-answers");
    await page.locator("#learnr2-info-student-info-name").fill("Ada Lovelace");
    await page.locator("body").click();

    await page.evaluate(() => { location.hash = "some-other-section"; });

    await page.locator(".learnr2-start-over").click();
    await Promise.all([
      page.waitForLoadState(),
      page.locator(".learnr2-confirm-dialog-confirm").click()
    ]);

    await expect(page.locator("#learnr2-info-student-info-name")).toHaveValue("");
  });

  test("a plain window.confirm() is never used -- the dialog is in-page DOM content, since VS Code's Simple Browser webview (see the R Tutorials extension's Simple Browser case", async ({ page }) => {
    await page.goto("/download-answers");

    let nativeDialogFired = false;
    page.on("dialog", (dialog) => {
      nativeDialogFired = true;
      dialog.dismiss();
    });

    await page.locator(".learnr2-start-over").click();
    await expect(page.locator(".learnr2-confirm-dialog")).toBeVisible();
    expect(nativeDialogFired).toBe(false);

    await page.locator(".learnr2-confirm-dialog-cancel").click();
    await expect(page.locator(".learnr2-confirm-dialog")).toHaveCount(0);
  });
});

test.describe("progressive sections (Continue buttons)", () => {
  test("only the first section is visible on first load, with a Continue button naming the next one", async ({ page }) => {
    await page.goto("/progressive-sections");

    await expect(page.locator("#introduction")).toBeVisible();
    await expect(page.locator("#student-information")).toBeHidden();
    await expect(page.locator("#running-r-code")).toBeHidden();
    await expect(page.locator("#exercise-1")).toBeHidden();
    await expect(page.locator("#exercise-2")).toBeHidden();
    await expect(page.locator("#summary")).toBeHidden();

    const button = page.locator("#introduction .learnr2-continue");
    await expect(button).toBeVisible();
    await expect(button).toContainText("Student Information");
  });

  test("clicking Continue reveals only the next section, not everything", async ({ page }) => {
    await page.goto("/progressive-sections");

    await page.locator("#introduction .learnr2-continue").click();

    await expect(page.locator("#student-information")).toBeVisible();
    await expect(page.locator("#running-r-code")).toBeHidden();

    const button = page.locator("#student-information .learnr2-continue");
    await expect(button).toBeVisible();
    await expect(button).toContainText("Running R Code");
  });

  test("a Continue button inside a section with nested subsections lands before the first subsection, not after the last one", async ({ page }) => {
    // "Running R Code" (level2) contains "Exercise 1"/"Exercise 2" (level3)
    // nested inside it, mirroring a typical tutorial's structure. Reveal
    // through to "Running R Code" itself and confirm its own intro content
    // shows immediately while both exercises stay locked -- i.e. the button
    // sits right after the level2's own content, not dumped at the very end
    // of the whole subtree after Exercise 2.
    await page.goto("/progressive-sections");
    await page.locator("#introduction .learnr2-continue").click();
    await page.locator("#student-information .learnr2-continue").click();

    await expect(page.locator("#running-r-code")).toBeVisible();
    await expect(page.locator("#running-r-code")).toContainText("Running R code intro.");
    await expect(page.locator("#exercise-1")).toBeHidden();
    await expect(page.locator("#exercise-2")).toBeHidden();

    const button = page.locator("#running-r-code .learnr2-continue");
    await expect(button).toBeVisible();
    await expect(button).toContainText("Exercise 1");

    // The button must be a direct child of #running-r-code, positioned
    // before the (still-hidden) #exercise-1 section -- not appended after
    // #exercise-2, which would put it at the wrong end of the section.
    const order = await page.locator("#running-r-code > *").evaluateAll((nodes) =>
      nodes.map((n) => n.id || n.className)
    );
    expect(order.indexOf("learnr2-continue-container")).toBeLessThan(order.indexOf("exercise-1"));

    // Continuing twice more steps through both exercises one at a time.
    await button.click();
    await expect(page.locator("#exercise-1")).toBeVisible();
    await expect(page.locator("#exercise-2")).toBeHidden();
    await expect(page.locator("#exercise-1 .learnr2-continue")).toContainText("Exercise 2");

    await page.locator("#exercise-1 .learnr2-continue").click();
    await expect(page.locator("#exercise-2")).toBeVisible();
    await expect(page.locator("#exercise-2 .learnr2-continue")).toContainText("Summary");
  });

  test("no Continue button remains once every section has been revealed", async ({ page }) => {
    await page.goto("/progressive-sections");
    await page.locator("#introduction .learnr2-continue").click();
    await page.locator("#student-information .learnr2-continue").click();
    await page.locator("#running-r-code .learnr2-continue").click();
    await page.locator("#exercise-1 .learnr2-continue").click();
    await page.locator("#exercise-2 .learnr2-continue").click();

    await expect(page.locator("#summary")).toBeVisible();
    await expect(page.locator(".learnr2-continue")).toHaveCount(0);
  });

  test("progress survives a reload", async ({ page }) => {
    await page.goto("/progressive-sections");
    await page.locator("#introduction .learnr2-continue").click();
    await page.locator("#student-information .learnr2-continue").click();

    await page.reload();

    await expect(page.locator("#running-r-code")).toBeVisible();
    await expect(page.locator("#exercise-1")).toBeHidden();
    await expect(page.locator("#running-r-code .learnr2-continue")).toContainText("Exercise 1");
  });

  test("Start Over resets progress back to only the first section", async ({ page }) => {
    await page.goto("/progressive-sections");
    await page.locator("#introduction .learnr2-continue").click();
    await page.locator("#student-information .learnr2-continue").click();
    await expect(page.locator("#running-r-code")).toBeVisible();

    await page.locator(".learnr2-start-over").click();
    await Promise.all([
      page.waitForLoadState(),
      page.locator(".learnr2-confirm-dialog-confirm").click()
    ]);

    await expect(page.locator("#introduction")).toBeVisible();
    await expect(page.locator("#student-information")).toBeHidden();
    await expect(page.locator("#running-r-code")).toBeHidden();
  });

  test("by default, Continue is disabled until every question above it in the section has been submitted", async ({ page }) => {
    await page.goto("/progressive-sections-gated");

    // Topic one's own content has no widgets: its Continue works at once.
    const first = page.locator("#topic-one > .learnr2-continue-container .learnr2-continue");
    await expect(first).toBeEnabled();
    await first.click();
    await expect(page.locator("#exercise-1")).toBeVisible();

    // Exercise 1 holds an unsubmitted question: its Continue is locked, says why,
    // and a click does nothing.
    const container = page.locator("#exercise-1 .learnr2-continue-container");
    const button = container.locator(".learnr2-continue");
    await expect(button).toBeDisabled();
    await expect(container).toHaveClass(/learnr2-continue-locked/);
    await expect(container.locator(".learnr2-continue-note")).toHaveText("Submit your answer above to continue.");
    await button.click({ force: true });
    await expect(page.locator("#section")).toBeHidden();

    // Submitting the question unlocks it.
    await page.locator("#exercise-1 .learnr2-text-input").fill("> show_file(...)\nmy paste");
    await page.locator("#exercise-1 .learnr2-submit").click();
    await expect(button).toBeEnabled();
    await expect(container).not.toHaveClass(/learnr2-continue-locked/);
    await expect(container.locator(".learnr2-continue-note")).toBeHidden();
    await button.click();
    await expect(page.locator("#section")).toBeVisible();
  });

  test("the submission gate survives a reload: a submitted question stays submitted, an unsubmitted one stays locked", async ({ page }) => {
    await page.goto("/progressive-sections-gated");
    await page.locator("#topic-one > .learnr2-continue-container .learnr2-continue").click();
    await page.locator("#exercise-1 .learnr2-text-input").fill("pasted");
    await page.locator("#exercise-1 .learnr2-submit").click();
    await page.reload();
    await expect(page.locator("#exercise-1 .learnr2-continue")).toBeEnabled();
  });

  test("with tutorial_options(require_submission = FALSE), Continue ignores unsubmitted questions", async ({ page }) => {
    await page.goto("/progressive-sections-pauses");
    await page.locator(".learnr2-continue").click();
    const button = page.locator("#exercise-1 .learnr2-continue");
    await expect(button).toBeEnabled();
    await expect(page.locator(".learnr2-continue-note")).toBeHidden();
  });

  test("a bare ### right after a topic heading is shown with the heading, not behind a Continue of its own", async ({ page }) => {
    await page.goto("/progressive-sections-topic-start");
    // The heading and its first block appear together.
    await expect(page.locator("#introduction h2")).toBeVisible();
    await expect(page.locator("#section")).toBeVisible();
    await expect(page.locator("#section")).toContainText("First block");
    // ...with no blank band between them: the ungated pause's empty heading
    // is hidden too.
    await expect(page.locator("#section")).toHaveClass(/learnr2-pause/);
    await expect(page.locator("#section > h3")).toBeHidden();
    await expect(page.locator("#section-1")).toBeHidden();
    // The one Continue sits at the end of that first block, not under the heading.
    const container = page.locator(".learnr2-continue-container");
    await expect(container).toHaveCount(1);
    const prev = await container.evaluate((n) => n.previousElementSibling && n.previousElementSibling.id);
    expect(prev).toBe("section");

    await page.locator(".learnr2-continue").click();
    await expect(page.locator("#section-1")).toBeVisible();
    // The next topic's heading and first block also arrive together.
    await page.locator(".learnr2-continue").click();
    await expect(page.locator("#bash-terminal h2")).toBeVisible();
    await expect(page.locator("#section-2")).toBeVisible();
    await expect(page.locator("#exercise-1")).toBeHidden();
  });

  test("a bare ### divider is its own Continue stop, with a plain 'Continue' label and no visible heading", async ({ page }) => {
    await page.goto("/progressive-sections-pauses");

    // Topic one and Exercise 1 need two clicks; then the two bare dividers
    // each take one more, then Exercise 2.
    await expect(page.locator("#exercise-1")).toBeHidden();
    await page.locator(".learnr2-continue").click();
    await expect(page.locator("#exercise-1")).toBeVisible();
    await expect(page.locator("#section")).toBeHidden();

    // The button for a bare divider says just "Continue", no trailing colon.
    const button = page.locator(".learnr2-continue");
    await expect(button).toHaveCount(1);
    await expect(button).toHaveText("Continue");
    // And it sits at the end of Exercise 1, after the question widget.
    await expect(page.locator("#exercise-1 > :last-child")).toHaveClass(/learnr2-continue-container/);

    await button.click();
    await expect(page.locator("#section")).toBeVisible();
    await expect(page.locator("#section")).toContainText("Our answer.");
    await expect(page.locator("#section")).toHaveClass(/learnr2-pause/);
    // Its empty heading is hidden, not shown as a blank line.
    await expect(page.locator("#section > h3")).toBeHidden();
    await expect(page.locator("#section-1")).toBeHidden();

    await page.locator(".learnr2-continue").click();
    await expect(page.locator("#section-1")).toContainText("Knowledge drop.");
    await expect(page.locator("#exercise-2")).toBeHidden();
    await expect(page.locator(".learnr2-continue")).toHaveText("Continue: Exercise 2");

    // Titled sections are never marked as pauses.
    await expect(page.locator("#exercise-1")).not.toHaveClass(/learnr2-pause/);
    await expect(page.locator("#exercise-1 > h3")).toBeVisible();
  });

  test("by default, TOC links to sections not yet reached are dimmed and inert, and come alive as sections unlock", async ({ page }) => {
    await page.goto("/progressive-sections");

    const intro = page.locator('#TOC a[href="#introduction"]');
    const studentInfo = page.locator('#TOC a[href="#student-information"]');
    const exercise2 = page.locator('#TOC a[href="#exercise-2"]');

    // Only the first section is unlocked, so only its entry is a live link.
    await expect(intro).not.toHaveClass(/learnr2-toc-locked/);
    await expect(intro).not.toHaveAttribute("aria-disabled");
    await expect(studentInfo).toHaveClass(/learnr2-toc-locked/);
    await expect(exercise2).toHaveClass(/learnr2-toc-locked/);
    await expect(exercise2).toHaveAttribute("aria-disabled", "true");
    await expect(exercise2).toHaveAttribute("tabindex", "-1");

    // A click that reaches the link anyway (keyboard activation; pointer
    // events are off via CSS) reveals nothing and doesn't even move the hash.
    await exercise2.dispatchEvent("click");
    await expect(page.locator("#student-information")).toBeHidden();
    await expect(page.locator("#exercise-2")).toBeHidden();
    expect(new URL(page.url()).hash).toBe("");

    // Continue unlocks Student Information, and its TOC entry with it.
    await page.locator("#introduction .learnr2-continue").click();
    await expect(page.locator("#student-information")).toBeVisible();
    await expect(studentInfo).not.toHaveClass(/learnr2-toc-locked/);
    await expect(studentInfo).not.toHaveAttribute("aria-disabled");
    await expect(exercise2).toHaveClass(/learnr2-toc-locked/);
  });

  test("by default, a TOC link to an already-unlocked section still navigates normally", async ({ page }) => {
    await page.goto("/progressive-sections");
    await page.locator("#introduction .learnr2-continue").click();
    await expect(page.locator("#student-information")).toBeVisible();

    await page.locator('#TOC a[href="#introduction"]').click();
    expect(new URL(page.url()).hash).toBe("#introduction");
    // Navigating back doesn't change what is unlocked.
    await expect(page.locator("#student-information")).toBeVisible();
    await expect(page.locator("#running-r-code")).toBeHidden();
  });

  test("with tutorial_options(allow_skip = TRUE), clicking a TOC sidebar link skips ahead and reveals every section up through the target", async ({ page }) => {
    await page.goto("/progressive-sections-skip");

    // Nothing is dimmed: every entry is a live link.
    await expect(page.locator("#TOC a.learnr2-toc-locked")).toHaveCount(0);

    // Nothing continued through yet -- jump straight to Exercise 2 via the
    // TOC, same as a reader using the sidebar instead of Continue.
    await page.locator('#TOC a[href="#exercise-2"]').click();

    await expect(page.locator("#student-information")).toBeVisible();
    await expect(page.locator("#running-r-code")).toBeVisible();
    await expect(page.locator("#exercise-1")).toBeVisible();
    await expect(page.locator("#exercise-2")).toBeVisible();
    await expect(page.locator("#summary")).toBeHidden();
  });

  test("Hints/Solutions subsections don't get their own Continue stop -- they show as soon as their exercise section is unlocked", async ({ page }) => {
    // Regression test: an earlier version gated every level2/level3 section
    // uniformly, so reaching "4. Setup cells" from "3. Exercises" took two
    // extra, easy-to-miss clicks through bare "Hints"/"Solutions" stops with
    // no number of their own -- reported as the numbering "jumping" (e.g.
    // straight from 2 to 5 in hello-learnr2, skipping what looked like 3 and
    // 4). Confirmed against a real hello-learnr2 render before fixing.
    await page.goto("/progressive-sections-hints");

    await expect(page.locator("#exercises")).toBeVisible();
    await expect(page.locator("#hints")).toBeVisible();
    await expect(page.locator("#solutions")).toBeVisible();
    await expect(page.locator("#setup-cells")).toBeHidden();

    // Exactly one Continue click reaches "4. Setup cells" -- not one to
    // reveal Hints, another for Solutions, then a third for Setup cells.
    const button = page.locator(".learnr2-continue");
    await expect(button).toHaveCount(1);
    await expect(button).toContainText("4. Setup cells");
    await button.click();
    await expect(page.locator("#setup-cells")).toBeVisible();
  });
});

test.describe("pasted screenshots are shrunk, and a full storage is reported", () => {
  test("a large screenshot is scaled to at most 1600px wide and stored small, as WebP or JPEG", async ({ page }) => {
    await page.goto("/reflection-image");
    await pasteGeneratedPng(page, 3200, 1800);
    const preview = page.locator(".learnr2-image-paste-preview");
    await expect(preview).toBeVisible();
    const info = await preview.evaluate(async (img) => {
      await img.decode();
      return { w: img.naturalWidth, h: img.naturalHeight, src: img.src };
    });
    expect(info.w).toBeLessThanOrEqual(1600);
    expect(Math.abs(info.w / info.h - 3200 / 1800)).toBeLessThan(0.01);
    expect(info.src).toMatch(/^data:image\/(webp|jpeg);base64,/);
    expect(info.src.length).toBeLessThanOrEqual(600 * 1024);
  });

  test("when storage is full, the answer is not presented as submitted and a warning says so", async ({ page }) => {
    await page.goto("/reflection-image");
    await pasteGeneratedPng(page, 400, 300);
    await expect(page.locator(".learnr2-image-paste-preview")).toBeVisible();
    // Make every further save fail the way a full localStorage does.
    await page.evaluate(() => {
      Storage.prototype.setItem = function () {
        throw new DOMException("full", "QuotaExceededError");
      };
    });
    await page.locator(".learnr2-submit").click();
    const warning = page.locator(".learnr2-storage-warning");
    await expect(warning).toBeVisible();
    await expect(warning).toContainText("NOT saved");
    await expect(warning).toContainText("storage for this site is full");
    // Not locked: the reader can retry once there is room.
    await expect(page.locator(".learnr2-submit")).toBeVisible();
    await expect(page.locator(".learnr2-question .learnr2-feedback")).toContainText("could not be saved");
  });

  test("student info that can't be stored stays open with Submit, rather than locking", async ({ page }) => {
    await page.goto("/student-info");
    await page.locator("#learnr2-info-student-info-name").fill("Ada Lovelace");
    await page.locator("#learnr2-info-student-info-email").fill("ada@example.com");
    await page.evaluate(() => {
      Storage.prototype.setItem = function () {
        throw new DOMException("full", "QuotaExceededError");
      };
    });
    await page.locator(".learnr2-info .learnr2-submit").click();
    await expect(page.locator(".learnr2-storage-warning")).toBeVisible();
    await expect(page.locator(".learnr2-info .learnr2-submit")).toHaveText("Submit");
    await expect(page.locator("#learnr2-info-student-info-name")).toBeEditable();
  });
});

test.describe("regressions: gate, blocked storage, image validation", () => {
  test("Edit Answer on a submitted screenshot question re-locks Continue until a new image is submitted", async ({ page }) => {
    await page.goto("/progressive-sections-gated-image");
    await page.locator("#topic-one > .learnr2-continue-container .learnr2-continue").click();
    const cont = page.locator("#exercise-1 .learnr2-continue");
    await expect(cont).toBeDisabled();

    await pasteGeneratedPng(page, 300, 200);
    await expect(page.locator(".learnr2-image-paste-preview")).toBeVisible();
    await page.locator("#exercise-1 .learnr2-submit").click();
    await expect(cont).toBeEnabled();

    // Reopening makes the question unsubmitted again: Continue must follow.
    await page.locator("#exercise-1 .learnr2-image-edit").click();
    await expect(cont).toBeDisabled();
    await expect(page.locator("#exercise-1 .learnr2-continue-note")).toBeVisible();

    await pasteGeneratedPng(page, 320, 200);
    await page.locator("#exercise-1 .learnr2-submit").click();
    await expect(cont).toBeEnabled();
  });

  test("with localStorage blocked, the download still produces a file and Start Over still reloads", async ({ page }) => {
    await page.goto("/download-answers");
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    // Submit student info while storage still works, then block every read
    // of quarto-live's exercise keys and the key listing Start Over uses.
    await page.locator("#learnr2-info-student-info-name").fill("Ada Lovelace");
    await page.locator("#learnr2-info-student-info-email").fill("ada@example.com");
    await page.locator(".learnr2-info .learnr2-submit").click();
    await page.evaluate(() => {
      const realGet = Storage.prototype.getItem;
      Storage.prototype.getItem = function (key) {
        if (String(key).startsWith("editor-")) { throw new DOMException("blocked", "SecurityError"); }
        return realGet.call(this, key);
      };
      Storage.prototype.key = function () { throw new DOMException("blocked", "SecurityError"); };
    });

    const downloadPromise = page.waitForEvent("download");
    await page.locator(".learnr2-download-answers-btn").click();
    const confirmBtn = page.locator(".learnr2-confirm-dialog-confirm");
    if (await confirmBtn.count()) { await confirmBtn.click(); }
    const download = await downloadPromise;
    const chunks = [];
    for await (const c of await download.createReadStream()) { chunks.push(c); }
    const contents = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    expect(contents.info.name).toBe("Ada Lovelace");
    // Exercise answers are unreadable, so they are reported as null, not thrown on.
    expect(contents.answers.find((a) => a.id === "ex-attempted").answer).toBeNull();

    await page.evaluate(() => { window.__sentinel = true; });
    await page.locator(".learnr2-start-over").click();
    await page.locator(".learnr2-confirm-dialog-confirm").click();
    await page.waitForFunction(() => window.__sentinel === undefined);
    expect(errors).toEqual([]);
  });

  test("a pasted image satisfies a question with validate = 'integer'", async ({ page }) => {
    await page.goto("/reflection-image-integer");
    await pasteGeneratedPng(page, 300, 200);
    await expect(page.locator(".learnr2-image-paste-preview")).toBeVisible();
    await page.locator(".learnr2-submit").click();
    // Submitted: locked, with no "whole number" complaint.
    await expect(page.locator(".learnr2-feedback")).toBeHidden();
    await expect(page.locator(".learnr2-image-edit")).toBeVisible();
    // Without an image, the integer rule still applies to typed text.
    await page.evaluate(() => localStorage.clear());
    await page.goto("/reflection-image-integer");
    await page.locator(".learnr2-text-input").fill("about an hour");
    await page.locator(".learnr2-submit").click();
    await expect(page.locator(".learnr2-feedback")).toHaveText(/whole number/);
  });
});

test.describe("accessibility and robustness", () => {
  test("inputs are labelled by their question's prompt, choices form a group, feedback is a live region", async ({ page }) => {
    await page.goto("/reflection-locked");
    const textId = await page.locator(".learnr2-question-text").getAttribute("id");
    expect(textId).toBe("reflection-locked-text");
    await expect(page.locator("textarea")).toHaveAttribute("aria-labelledby", textId);
    await expect(page.locator(".learnr2-feedback")).toHaveAttribute("role", "status");
    await expect(page.locator(".learnr2-feedback")).toHaveAttribute("aria-live", "polite");

    await page.goto("/single-choice");
    const group = page.locator(".learnr2-answers");
    await expect(group).toHaveAttribute("role", "group");
    await expect(group).toHaveAttribute("aria-labelledby", "single-choice-text");

    // show_text = FALSE keeps the prompt in the DOM for the label link.
    await page.goto("/reflection-hidden-text");
    const hidden = page.locator(".learnr2-question-text");
    await expect(hidden).toHaveClass(/learnr2-visually-hidden/);
    await expect(page.locator("textarea")).toHaveAttribute("aria-labelledby", await hidden.getAttribute("id"));
  });

  test("student info fields announce required state and invalid entries", async ({ page }) => {
    await page.goto("/student-info");
    const name = page.locator("#learnr2-info-student-info-name");
    await expect(name).toHaveAttribute("aria-required", "true");
    await expect(page.locator("#learnr2-info-student-info-id")).toHaveAttribute("aria-required", "false");
    await page.locator(".learnr2-info .learnr2-submit").click();
    await expect(name).toHaveAttribute("aria-invalid", "true");
    const errId = await name.getAttribute("aria-describedby");
    await expect(page.locator("#" + errId)).toBeVisible();
    await expect(page.locator("#" + errId)).toHaveAttribute("role", "status");
    await name.fill("Ada Lovelace");
    await expect(name).not.toHaveAttribute("aria-invalid", "true");
  });

  test("the image paste box is a labelled, described target and the preview has alt text", async ({ page }) => {
    await page.goto("/reflection-image");
    const box = page.locator(".learnr2-image-paste");
    await expect(box).toHaveAttribute("role", "textbox");
    await expect(box).toHaveAttribute("aria-label", "Screenshot paste area");
    const hint = await box.getAttribute("aria-describedby");
    await expect(page.locator("#" + hint)).toContainText("paste");
    await expect(page.locator(".learnr2-image-paste-preview")).toHaveAttribute("alt", "Your pasted screenshot");
  });

  test("dismissing the confirm dialog returns focus to the button that opened it", async ({ page }) => {
    await page.goto("/download-answers");
    await page.locator(".learnr2-start-over").focus();
    await page.locator(".learnr2-start-over").click();
    await expect(page.locator(".learnr2-confirm-dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator(".learnr2-confirm-dialog")).toHaveCount(0);
    expect(await page.evaluate(() => document.activeElement.className)).toContain("learnr2-start-over");
  });

  test("one widget with a bad payload is marked broken and the rest still render", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/broken-payload");
    await expect(page.locator(".learnr2-widget-broken")).toContainText("could not be displayed");
    const good = page.locator(".learnr2-question", { hasText: "Still here?" });
    await expect(good.locator(".learnr2-submit")).toBeVisible();
    await good.locator("input").first().check();
    await good.locator(".learnr2-submit").click();
    await expect(good.locator(".learnr2-feedback")).toHaveText("Correct!");
    expect(errors).toEqual([]);
  });

  test("a broken widget does not stop the reveal, hold Continue shut, or break the download", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/broken-payload-gated");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await expect(page.locator(".learnr2-widget-broken")).toHaveCount(1);
    // Gating still happened: the second section is hidden behind a Continue
    // that waits on the one good question, not on the broken one.
    await expect(page.locator("#two")).toBeHidden();
    const next = page.locator("#one .learnr2-continue");
    await expect(next).toBeDisabled();
    await expect(page.locator("#one .learnr2-continue-note")).toHaveText("Submit your answer above to continue.");
    await page.locator("#one .learnr2-question-rendered input").first().check();
    await page.locator("#one .learnr2-question-rendered .learnr2-submit").click();
    await expect(next).toBeEnabled();
    await next.click();
    await expect(page.locator("#two")).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await page.locator(".learnr2-download-answers-btn").click();
    const download = await downloadPromise;
    const chunks = [];
    for await (const chunk of await download.createReadStream()) chunks.push(chunk);
    const contents = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    expect(contents.answers).toEqual([{ id: "one-1", answer: ["Yes"] }]);
    expect(contents.progress).toEqual({ sections: 2, of: 2, answered: 1, of_questions: 1 });
    expect(errors).toEqual([]);
  });

  test("the download errors and the Continue note are live regions", async ({ page }) => {
    await page.goto("/progressive-download");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    for (const selector of [".learnr2-download-error", ".learnr2-download-link-error", ".learnr2-continue-note"]) {
      const node = page.locator(selector).first();
      await expect(node).toHaveAttribute("role", "status");
      await expect(node).toHaveAttribute("aria-live", "polite");
    }
  });

  test("the free-response box is monospace, so pasted output keeps its columns; the one-line integer box is not", async ({ page }) => {
    await page.goto("/reflection-locked");
    const box = await page.locator("textarea.learnr2-textarea").evaluate((el) => {
      const cs = getComputedStyle(el);
      const c = document.createElement("canvas").getContext("2d");
      c.font = cs.fontSize + " " + cs.fontFamily;
      return { family: cs.fontFamily, narrow: c.measureText("iiii").width, wide: c.measureText("MMMM").width,
               size: parseFloat(cs.fontSize), body: parseFloat(getComputedStyle(document.body).fontSize), ws: cs.whiteSpace };
    });
    expect(box.family).toMatch(/monospace/);
    expect(box.narrow).toBeCloseTo(box.wide, 1);
    expect(box.size).toBeLessThan(box.body);
    // Still wraps: a prose answer must not run off the edge.
    expect(box.ws).toBe("pre-wrap");
    await page.goto("/reflection-editable-integer");
    const family = await page.locator("input.learnr2-text-input").evaluate((el) => getComputedStyle(el).fontFamily);
    expect(family).not.toMatch(/monospace/);
  });

  test("an empty reflection is refused rather than submitted and locked", async ({ page }) => {
    await page.goto("/download-answers");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    const reflection = page.locator(".learnr2-question", { has: page.locator("textarea") }).first();
    const box = reflection.locator("textarea");
    for (const typed of ["", "   \n "]) {
      await box.fill(typed);
      await reflection.locator(".learnr2-submit").click();
      await expect(reflection.locator(".learnr2-feedback")).toHaveText("Please type an answer before submitting.");
      await expect(box).toBeEnabled();
      await expect(reflection.locator(".learnr2-model-answer")).toBeHidden();
    }
    // Nothing was saved, so the question still counts as unanswered.
    expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.indexOf("learnr2-http") === 0).length)).toBe(0);
    await box.fill("An answer.");
    await reflection.locator(".learnr2-submit").click();
    await expect(box).toBeDisabled();
    await expect(reflection.locator(".learnr2-feedback")).toBeHidden();
  });

  test("an empty text question is refused, not graded wrong and locked", async ({ page }) => {
    await page.goto("/text");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    const input = page.locator(".learnr2-text-input");
    await page.locator(".learnr2-submit").click();
    await expect(page.locator(".learnr2-feedback")).toHaveText("Please type an answer before submitting.");
    await expect(input).toBeEnabled();
    await expect(page.locator(".learnr2-submit")).toBeVisible();
  });

  test("the download holds Python exercises too, and an exercise's own id keys its saved code", async ({ page }) => {
    await page.goto("/exercise-kinds");
    await page.evaluate(() => {
      localStorage.clear();
      const here = location.href.split("#")[0];
      localStorage.setItem("editor-" + here + "#pyodide-1-contents", "print(1)");
      localStorage.setItem("editor-" + here + "#ex-named", "sum(1:3)");
      // The positional key is not where a cell with an id saves.
      localStorage.setItem("editor-" + here + "#webr-2-contents", "wrong");
    });
    await page.reload();
    const downloadPromise = page.waitForEvent("download");
    await page.locator(".learnr2-download-answers-btn").click();
    const download = await downloadPromise;
    const chunks = [];
    for await (const chunk of await download.createReadStream()) chunks.push(chunk);
    const contents = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    expect(contents.answers).toEqual([
      { id: "ex-python", answer: "print(1)" },
      { id: "ex-named", answer: "sum(1:3)" }
    ]);
  });
});

test.describe("links", () => {
  test("links that leave the page open in a new tab; in-page, mailto and download links don't", async ({ page }) => {
    await page.goto("/links");
    for (const id of ["ext", "rel"]) {
      await expect(page.locator("#" + id)).toHaveAttribute("target", "_blank");
      await expect(page.locator("#" + id)).toHaveAttribute("rel", "noopener noreferrer");
    }
    for (const id of ["hash", "mail", "dl"]) {
      await expect(page.locator("#" + id)).not.toHaveAttribute("target", "_blank");
    }
  });
});

test.describe("interface language", () => {
  test("quiz.js's built-in English table matches lang/en.json key for key", async () => {
    const quizDir = path.join(__dirname, "..", "..", "inst", "extdata", "quiz");
    const source = fs.readFileSync(path.join(quizDir, "quiz.js"), "utf8");
    const match = source.match(/var STRINGS_EN = (\{[\s\S]*?\n  \});/);
    expect(match).not.toBeNull();
    const builtIn = JSON.parse(match[1]);
    const file = JSON.parse(fs.readFileSync(path.join(quizDir, "lang", "en.json"), "utf8"));
    expect(builtIn).toEqual(file);
    // The French file translates every key and keeps every placeholder.
    const fr = JSON.parse(fs.readFileSync(path.join(quizDir, "lang", "fr.json"), "utf8"));
    expect(Object.keys(fr).sort()).toEqual(Object.keys(file).sort());
    for (const key of Object.keys(file)) {
      for (const holder of file[key].match(/\{\w+\}/g) || []) {
        expect(fr[key]).toContain(holder);
      }
    }
  });

  test("a lang: fr page renders every learnr2 control in French", async ({ page }) => {
    await page.goto("/french");
    await page.evaluate(() => localStorage.clear());
    await page.reload();

    await expect(page.locator(".learnr2-start-over")).toHaveText("Recommencer");
    await expect(page.locator(".learnr2-continue")).toHaveText("Continuer : Exercice 1");

    // Default field labels come from the table; a custom one is kept.
    const labels = page.locator(".learnr2-info-label");
    await expect(labels.nth(0)).toHaveText("Nom : *");
    await expect(labels.nth(1)).toHaveText("Adresse e-mail : *");
    await expect(labels.nth(2)).toHaveText("Groupe :");
    const infoSubmit = page.locator(".learnr2-info .learnr2-submit");
    await expect(infoSubmit).toHaveText("Soumettre");
    await infoSubmit.click();
    await expect(page.locator(".learnr2-info .learnr2-info-error").first()).toHaveText("Ce champ est obligatoire.");
    await page.locator("#learnr2-info-student-info-name").fill("Léo");
    await page.locator("#learnr2-info-student-info-email").fill("leo@example.org");
    await infoSubmit.click();
    await expect(page.locator(".learnr2-info .learnr2-feedback")).toHaveText("C'est bon.");
    await expect(infoSubmit).toHaveText("Modifier");

    // The gate note counts in French, singular and plural.
    await page.locator("#introduction .learnr2-continue").click();
    const note = page.locator("#exercice-1 .learnr2-continue-note");
    await expect(note).toHaveText("Soumettez les 2 réponses ci-dessus pour continuer.");

    const choice = page.locator(".learnr2-question").nth(0);
    await expect(choice.locator(".learnr2-submit")).toHaveText("Soumettre la réponse");
    await choice.locator(".learnr2-submit").click();
    await expect(choice.locator(".learnr2-feedback")).toHaveText("Veuillez sélectionner une réponse.");
    await choice.locator("input").nth(1).check();
    await choice.locator(".learnr2-submit").click();
    await expect(choice.locator(".learnr2-feedback")).toHaveText("Incorrect.");
    await expect(choice.locator(".learnr2-try-again")).toHaveText("Réessayer");
    await choice.locator(".learnr2-try-again").click();
    await choice.locator("input").nth(0).check();
    await choice.locator(".learnr2-submit").click();
    await expect(choice.locator(".learnr2-feedback")).toHaveText("Correct !");
    await expect(note).toHaveText("Soumettez votre réponse ci-dessus pour continuer.");

    const reflection = page.locator(".learnr2-question").nth(1);
    await reflection.locator(".learnr2-text-input").fill("Voilà.");
    await reflection.locator(".learnr2-submit").click();
    await expect(reflection.locator(".learnr2-model-answer-label")).toHaveText("Réponse modèle :");

    // quarto-live's late-arriving button is relabelled, text and aria-label.
    const live = page.locator("#live-cell .btn-exercise-editor");
    await expect(live.locator("span")).toHaveText("Exécuter le code");
    await expect(live).toHaveAttribute("aria-label", "Exécuter le code");
    await expect(page.locator("#live-cell .exercise-editor-header > div > div").first()).toHaveText("Exercice");

    await page.locator("#exercice-1 .learnr2-continue").click();
    await expect(page.locator(".learnr2-download-answers-btn")).toHaveText("Télécharger mes réponses");

    // Start Over's dialog, in French, with Cancel.
    await page.locator(".learnr2-start-over").click();
    await expect(page.locator(".learnr2-confirm-dialog-message")).toContainText("Recommencer tout le tutoriel");
    await expect(page.locator(".learnr2-confirm-dialog-cancel")).toHaveText("Annuler");
    await expect(page.locator(".learnr2-confirm-dialog-confirm")).toHaveText("Recommencer");
    await page.locator(".learnr2-confirm-dialog-cancel").click();
  });

  test("tutorial_options(language = ...) overrides single keys on top of the page language", async ({ page }) => {
    await page.goto("/french-override");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await expect(page.locator(".learnr2-continue")).toHaveText("Suite : Exercice 1");
    await expect(page.locator(".learnr2-start-over")).toHaveText("Recommencer");
  });

  test("an English page is untouched: no table injected, quarto-live buttons left alone", async ({ page }) => {
    await page.goto("/progressive-sections-gated");
    await expect(page.locator(".learnr2-start-over")).toHaveText("Start Over");
    const english = await page.evaluate(() => window.learnr2Strings === undefined);
    expect(english).toBe(true);
  });
});

test.describe("fingerprint canonical text", () => {
  test("the pinned fixture produces the pinned canonical text (shared with test-submission.R)", async () => {
    const fixture = {
      package: "test.tutorials", version: "1.2.3", tutorial: "demo",
      time: "abc", metadata: { deviceId: "dev-1" },
      info: { name: "Ada", email: "ada@example.com", id: null },
      answers: [{ id: "q1", answer: ["a", "b"] }, { id: "q2", answer: "Because." }, { id: "q3", answer: null }],
      progress: { sections: 2, of: 5, answered: 2, of_questions: 3 },
      loadedFrom: null
    };
    const body = [
      "time=abc", "device=dev-1", "loadedFrom=", "progress=2/5/2/3",
      "info.email=ada@example.com", "info.id=", "info.name=Ada",
      "answer.q1=a\u001fb", "answer.q2=Because.", "answer.q3=<null>"
    ];
    expect(canonicalSubmission(fixture)).toBe(
      ["learnr2-fingerprint-v2", "package=test.tutorials", "version=1.2.3", "tutorial=demo"].concat(body).join("\n"));
    // What a file downloaded before the header was covered hashed.
    expect(canonicalSubmission(fixture, 1)).toBe(["learnr2-fingerprint-v1"].concat(body).join("\n"));
  });
});

test.describe("downloading part-way through", () => {
  test("the Download Answers control beside Start Over downloads without revealing anything, and the dialog names only reached questions", async ({ page }) => {
    await page.goto("/progressive-download");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await expect(page.locator("#exercise-1")).toBeHidden();
    const link = page.locator(".learnr2-start-over-container .learnr2-download-link");
    await expect(link).toHaveText("Download Answers");

    // Blocked until student info is submitted, like the end button.
    await link.click();
    await expect(page.locator(".learnr2-download-link-error"))
      .toHaveText("Before downloading, please submit your student information above.");
    await page.locator("#learnr2-info-student-info-name").fill("Ada");
    await page.locator("#learnr2-info-student-info-email").fill("ada@example.com");
    await page.locator(".learnr2-info .learnr2-submit").click();

    await link.click();
    const dialog = page.locator(".learnr2-confirm-dialog-message");
    await expect(dialog).toHaveText(
      "You haven't submitted an answer for 1 question (First question, visible.). " +
      "1 more question is in a section you haven't reached yet. Download anyway?"
    );
    await expect(dialog).not.toContainText("Second question");
    // Nothing was revealed by asking.
    await expect(page.locator("#exercise-1")).toBeHidden();

    const downloadPromise = page.waitForEvent("download");
    await page.locator(".learnr2-confirm-dialog-confirm").click();
    const download = await downloadPromise;
    const chunks = [];
    for await (const chunk of await download.createReadStream()) chunks.push(chunk);
    const contents = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    expect(contents.progress).toEqual({ sections: 1, of: 3, answered: 0, of_questions: 2 });
    expect(contents.answers.map((a) => a.answer)).toEqual([null, null]);
    expect(contents.fingerprint).toBe(sha256(canonicalSubmission(contents)));
    await expect(page.locator("#exercise-1")).toBeHidden();
  });

  test("the control is absent on a page with no download_answers_button()", async ({ page }) => {
    await page.goto("/progressive-sections-gated");
    await expect(page.locator(".learnr2-start-over")).toBeVisible();
    await expect(page.locator(".learnr2-download-link")).toHaveCount(0);
  });
});

test.describe("restoring a download (load_tutorial)", () => {
  test("a restore page stores the answers under the tutorial's address and the tutorial opens where they left off", async ({ page }) => {
    await page.goto("/progressive-sections-gated");
    await page.evaluate(() => localStorage.clear());
    await page.goto("/restore-gated");
    await page.waitForURL("**/progressive-sections-gated");

    // The restored reflection is submitted and locked, with the model answer shown...
    const question = page.locator("#exercise-1 .learnr2-question");
    await expect(question.locator(".learnr2-text-input")).toHaveValue("my restored paste");
    await expect(question.locator(".learnr2-submit")).toHaveText("Edit Answer");
    // ...so its section is open without a saved progress value, and the
    // Continue after it is enabled, as if the reader had answered by hand.
    await expect(page.locator("#exercise-1")).toBeVisible();
    await expect(page.locator("#section")).toBeHidden();
    await expect(page.locator("#exercise-1 .learnr2-continue")).toBeEnabled();
    // Progress is saved, so a reload keeps the section open.
    await page.reload();
    await expect(page.locator("#exercise-1")).toBeVisible();
  });

  test("a restore page replaces what was saved for the tutorial, and leaves other pages' keys alone", async ({ page }) => {
    await page.goto("/progressive-sections-gated");
    await page.evaluate(() => {
      localStorage.clear();
      const here = location.href.split("#")[0];
      // Someone else's work on this tutorial: an answer and an exercise the
      // restored file does not hold, and progress to the end.
      localStorage.setItem("learnr2-" + here + "#exercise-1-1", JSON.stringify({ value: "the previous student's", submitted: true }));
      localStorage.setItem("editor-" + here + "#webr-1-contents", "previous_code()");
      localStorage.setItem("learnr2-" + here + "#progressive-sections", "99");
      localStorage.setItem("learnr2-" + here + "-other#q", JSON.stringify({ value: "another page", submitted: true }));
      localStorage.setItem("learnr2-device-id", "dev-kept");
    });
    await page.goto("/restore-gated");
    await page.waitForURL("**/progressive-sections-gated");
    const left = await page.evaluate(() => {
      const here = location.href.split("#")[0];
      return {
        answer: localStorage.getItem("learnr2-" + here + "#exercise-1-1"),
        code: localStorage.getItem("editor-" + here + "#webr-1-contents"),
        restored: localStorage.getItem("learnr2-" + here + "#topic-one-1"),
        other: localStorage.getItem("learnr2-" + here + "-other#q"),
        device: localStorage.getItem("learnr2-device-id")
      };
    });
    expect(left.answer).toBeNull();
    expect(left.code).toBeNull();
    expect(left.restored).not.toBeNull();
    expect(left.other).not.toBeNull();
    expect(left.device).toBe("dev-kept");
    // Progress is the restored file's (through its last answer), not the old 99.
    await expect(page.locator("#exercise-1")).toBeVisible();
    await expect(page.locator("#section")).toBeHidden();
  });

  const answersFile = (overrides) => ({
    name: "class-101-2026-11-08.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(Object.assign({
      package: "test.tutorials", version: "1.2.3", tutorial: "download-answers",
      info: { name: "Ada Lovelace", email: "ada@example.com", id: null },
      answers: [
        { id: "single-choice", answer: ["42"] },
        { id: "reflection-locked", answer: "Mine, restored." },
        { id: "ex-attempted", answer: "sum(1:3)" },
        { id: "ex-untouched", answer: null },
        { id: "gone-away", answer: "stale" }
      ],
      metadata: {}, time: "abc"
    }, overrides)))
  });

  test("the Load Answers button takes a downloaded file, says what it will do, and restores it in place", async ({ page }) => {
    await page.goto("/download-answers");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await expect(page.locator(".learnr2-load-answers")).toHaveText("Load Answers");

    await page.locator(".learnr2-load-answers-input").setInputFiles(answersFile());
    const dialog = page.locator(".learnr2-confirm-dialog");
    await expect(dialog).toContainText("Load the 4 answer(s) in class-101-2026-11-08.json?");
    await expect(dialog).toContainText("1 answer(s) in the file match nothing on this page and will be left out: gone-away.");
    await expect(dialog).not.toContainText("was downloaded from the tutorial");
    await Promise.all([page.waitForLoadState(), dialog.locator(".learnr2-confirm-dialog-confirm").click()]);

    const choice = page.locator(".learnr2-question").filter({ hasText: "6 times 7" });
    await expect(choice.locator("input:checked + span")).toHaveText("42");
    await expect(choice.locator(".learnr2-feedback")).toHaveText("Correct!");
    const reflection = page.locator(".learnr2-question").filter({ hasText: "sky is blue" });
    await expect(reflection.locator(".learnr2-text-input")).toHaveValue("Mine, restored.");
    await expect(reflection.locator(".learnr2-text-input")).toBeDisabled();
    await expect(page.locator("#learnr2-info-student-info-name")).toHaveValue("Ada Lovelace");
    await expect(page.locator(".learnr2-info .learnr2-submit")).toHaveText("Edit");
    const code = await page.evaluate(() => localStorage.getItem("editor-" + location.href.split("#")[0] + "#webr-1-contents"));
    expect(code).toBe("sum(1:3)");
    expect(await page.evaluate(() => localStorage.getItem("editor-" + location.href.split("#")[0] + "#webr-2-contents"))).toBeNull();

    // A download from the restored page says where it came from, and its
    // fingerprint covers that provenance.
    const downloadPromise = page.waitForEvent("download");
    await page.locator(".learnr2-download-answers-btn").click();
    const download = await downloadPromise;
    const chunks = [];
    for await (const chunk of await download.createReadStream()) chunks.push(chunk);
    const contents = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    // The loaded file carried no fingerprint, and the download says so.
    expect(contents.loadedFrom).toEqual({ time: "abc", deviceId: null, fingerprint: null, name: "Ada Lovelace", email: "ada@example.com", verified: "missing" });
    expect(contents.fingerprint).toBe(sha256(canonicalSubmission(contents)));
    expect(canonicalSubmission(contents)).toContain("loadedFrom=/missing");
  });

  // Load `file`, download again, and return the new file's provenance block.
  async function loadThenDownload(page, file) {
    await page.goto("/download-answers");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.locator(".learnr2-load-answers-input").setInputFiles(file);
    const dialog = page.locator(".learnr2-confirm-dialog");
    await Promise.all([page.waitForLoadState(), dialog.locator(".learnr2-confirm-dialog-confirm").click()]);
    await expect(page.locator(".learnr2-info .learnr2-submit")).toHaveText("Edit");
    const downloadPromise = page.waitForEvent("download");
    await page.locator(".learnr2-download-answers-btn").click();
    const confirm = page.locator(".learnr2-confirm-dialog-confirm");
    await Promise.race([confirm.click(), downloadPromise]).catch(() => {});
    const download = await downloadPromise;
    const chunks = [];
    for await (const chunk of await download.createReadStream()) chunks.push(chunk);
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  }

  test("a file edited by hand and loaded back is marked in the next download; an untouched one is verified", async ({ page }) => {
    const original = JSON.parse(answersFile({ metadata: { deviceId: "dev-1" }, progress: null, loadedFrom: null }).buffer.toString("utf8"));
    original.fingerprint = sha256(canonicalSubmission(original));
    const asFile = (obj) => ({ name: "mine.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(obj)) });

    const clean = await loadThenDownload(page, asFile(original));
    expect(clean.loadedFrom.verified).toBe("valid");
    expect(clean.loadedFrom.fingerprint).toBe(original.fingerprint);
    expect(clean.fingerprint).toBe(sha256(canonicalSubmission(clean)));

    // The round trip that used to launder an edit: change an answer in the
    // file, load it, download a fresh file with a fresh valid fingerprint.
    const edited = JSON.parse(JSON.stringify(original));
    edited.answers[1].answer = "The model answer, pasted in.";
    const laundered = await loadThenDownload(page, asFile(edited));
    expect(laundered.answers.find((a) => a.id === "reflection-locked").answer).toBe("The model answer, pasted in.");
    expect(laundered.loadedFrom.verified).toBe("invalid");
    expect(laundered.fingerprint).toBe(sha256(canonicalSubmission(laundered)));
    // A file fingerprinted the old way (version 1 text) still verifies; one
    // passed off as another tutorial's does not.
    const old = JSON.parse(JSON.stringify(original));
    old.fingerprint = sha256(canonicalSubmission(old, 1));
    expect((await loadThenDownload(page, asFile(old))).loadedFrom.verified).toBe("valid");
    const renamed = JSON.parse(JSON.stringify(original));
    renamed.version = "9.9.9";
    expect((await loadThenDownload(page, asFile(renamed))).loadedFrom.verified).toBe("invalid");
    // Deleting the verdict from the new file breaks its fingerprint.
    const stripped = JSON.parse(JSON.stringify(laundered));
    delete stripped.loadedFrom.verified;
    expect(sha256(canonicalSubmission(stripped))).not.toBe(laundered.fingerprint);
  });

  test("a file from another tutorial is flagged, and cancelling changes nothing", async ({ page }) => {
    await page.goto("/download-answers");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.locator(".learnr2-load-answers-input").setInputFiles(answersFile({ tutorial: "some-other-tutorial" }));
    const dialog = page.locator(".learnr2-confirm-dialog");
    await expect(dialog).toContainText('was downloaded from the tutorial "some-other-tutorial", not this one');
    await dialog.locator(".learnr2-confirm-dialog-cancel").click();
    await expect(page.locator(".learnr2-question").filter({ hasText: "sky is blue" }).locator(".learnr2-text-input")).toHaveValue("");
  });

  test("a file that is not an answers file is refused with a message", async ({ page }) => {
    await page.goto("/download-answers");
    await page.locator(".learnr2-load-answers-input").setInputFiles({
      name: "notes.json", mimeType: "application/json", buffer: Buffer.from('{"hello": "world"}')
    });
    await expect(page.locator(".learnr2-load-answers-error")).toHaveText("notes.json is not a learnr2 answers file.");
    await expect(page.locator(".learnr2-confirm-dialog")).toHaveCount(0);
  });

  test("dropping an answers file on the page starts the same load", async ({ page }) => {
    await page.goto("/download-answers");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.evaluate((json) => {
      const file = new File([json], "dropped.json", { type: "application/json" });
      const dt = new DataTransfer();
      dt.items.add(file);
      document.body.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true }));
    }, answersFile().buffer.toString("utf8"));
    await expect(page.locator(".learnr2-confirm-dialog")).toContainText("Load the 4 answer(s) in dropped.json?");
  });

  test("a submitted answer in a later section opens that section even with no saved progress", async ({ page }) => {
    await page.goto("/progressive-sections-gated");
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem("learnr2-" + location.href.split("#")[0] + "#topic-one-1",
        JSON.stringify({ value: "typed earlier", submitted: true }));
    });
    await page.reload();
    await expect(page.locator("#exercise-1")).toBeVisible();
    await expect(page.locator("#topic-one > .learnr2-continue-container")).toHaveCount(0);
  });
});
