"use strict";

// Test fixtures for the quiz.js runtime (inst/extdata/quiz/quiz.js). Each
// fixture is a payload object in exactly the shape the R side produces (see
// R/question.R's and R/submission.R's `payload <- list(...)` construction)
// -- kept in sync by hand, since there's no R dependency in this JS test
// project. If those payload fields change, update here too.

function answer(text, correct, message) {
  return { text: text, correct: !!correct, message: message === undefined ? null : message };
}

function question(overrides) {
  return Object.assign(
    {
      id: "test-question",
      text: "Question text",
      type: "single",
      answers: [],
      correctMessage: "Correct!",
      incorrectMessage: "Incorrect.",
      allowRetry: false,
      randomAnswerOrder: false,
      submitLabel: "Submit Answer",
      tryAgainLabel: "Try Again",
      editLabel: "Edit Answer",
      allowImage: false,
      allowAudio: false,
      showText: true,
      validate: "none"
    },
    overrides
  );
}

function info(overrides) {
  return Object.assign(
    {
      id: "learnr2-info-student-info",
      fields: [
        { key: "name", label: "Name:", required: true },
        { key: "email", label: "Email:", required: true },
        { key: "id", label: "ID (if requested by your instructor):", required: false }
      ],
      submitLabel: "Submit",
      editLabel: "Edit"
    },
    overrides
  );
}

function downloadButton(overrides) {
  return Object.assign(
    {
      filenamePrefix: "learnr2-answers",
      label: "Download My Answers",
      package: "test.tutorials",
      version: "1.2.3",
      tutorial: "download-answers",
      title: "Download answers fixture",
      learnr2Version: "0.0.0.9000"
    },
    overrides
  );
}

// learnr2::tutorial_options()'s payload (R/tutorial_options.R).
function tutorialOptions(overrides) {
  return Object.assign({ allowSkip: false, requireSubmission: true }, overrides);
}

function encode(payload) {
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64");
}

function questionBlock(payload) {
  return (
    '<div class="learnr2-question" data-learnr2-question="' + encode(payload) + '">\n' +
    "  <noscript>This quiz question requires JavaScript.</noscript>\n" +
    "</div>\n"
  );
}

function infoBlock(payload) {
  return (
    '<div class="learnr2-info" data-learnr2-info="' + encode(payload) + '">\n' +
    "  <noscript>This form requires JavaScript.</noscript>\n" +
    "</div>\n"
  );
}

function downloadBlock(payload) {
  return (
    '<div class="learnr2-download-answers" data-learnr2-download="' + encode(payload) + '">\n' +
    "  <noscript>This button requires JavaScript.</noscript>\n" +
    "</div>\n"
  );
}

function optionsBlock(payload) {
  return '<div class="learnr2-options" data-learnr2-options="' + encode(payload) + '" hidden></div>\n';
}

// Stands in for what learnr2_dependency() puts in <head> for a tutorial
// whose YAML sets `lang:` (R/language.R): the resolved string table as a
// global, from the real shipped translation file.
function stringsBlock(lang) {
  const strings = require("../../inst/extdata/quiz/lang/" + lang + ".json");
  return "<script>window.learnr2Strings = " + JSON.stringify(strings) + ";</script>\n";
}

// A quarto-live exercise button as its bundle renders it (renderButton()
// in live-runtime.js): an <a role="button"> holding an icon and a
// <span class="btn-label-exercise-editor"> with the English text. The
// real buttons appear only once WebR has initialised the editor, so the
// fixture adds one after a delay too.
function liveButtonScript(text, delayMs) {
  return (
    "<script>setTimeout(function () {" +
    'var h = document.createElement("div"); h.className = "card-header exercise-editor-header d-flex justify-content-between";' +
    'var left = document.createElement("div"); left.className = "d-flex align-items-center gap-3";' +
    'var cap = document.createElement("div"); cap.innerHTML = "Exercise"; left.appendChild(cap);' +
    'var a = document.createElement("a"); a.className = "btn btn-exercise-editor"; a.setAttribute("role", "button"); a.setAttribute("aria-label", ' + JSON.stringify(text) + ");" +
    'var s = document.createElement("span"); s.className = "btn-label-exercise-editor"; s.innerText = ' + JSON.stringify(text) + ";" +
    'a.appendChild(s); left.appendChild(a); h.appendChild(left); document.getElementById("live-cell").appendChild(h);' +
    "}, " + delayMs + ");</script>\n"
  );
}

// Stands in for a real quarto-live {webr} exercise cell's own static
// markup -- a <script type="webr-<blockId>-contents"> holding base64-
// encoded {attr, code} JSON. Confirmed against the real bundled
// live-runtime.js/webr-exercise.ojs: `blockId` is what quarto-live's own
// editor uses as the default persistence id (not the `exercise:` label),
// so it's what a real "editor-<page>#<blockId>" localStorage key is keyed
// on too -- see exerciseAnswerFromScript() in quiz.js.
function webrExerciseScript(blockId, attr, code) {
  const type = "webr-" + blockId + "-contents";
  return '<script type="' + type + '">' + encode({ attr: attr, code: code }) + "</script>\n";
}

// Stands in for a real Quarto-rendered heading section: Quarto's HTML
// output wraps every `##`/`###` heading and everything under it in its own
// <section id="..." class="level2"|"level3">, nested for subsections (see
// initProgressiveSections() in quiz.js). `children` lets one section
// (e.g. "Running R Code") be built containing nested level3 sections
// (e.g. "Exercise 1"/"Exercise 2") the same way Quarto would.
function sectionBlock(id, level, heading, bodyHtml, children) {
  return (
    '<section id="' + id + '" class="level' + level + '">\n' +
    "<h" + level + ">" + heading + "</h" + level + ">\n" +
    (bodyHtml || "") +
    (children || []).join("\n") +
    "</section>\n"
  );
}

// Appends real <a href="#id"> links into Quarto's own TOC nav (left as an
// empty <nav id="TOC"> by renderPage() below) via a plain inline script --
// enough real markup to test TOC-driven navigation without needing
// renderPage() itself to know about per-fixture TOC content.
function tocScript(entries) {
  const html = entries
    .map(function (entry) {
      return '<a href="#' + entry[0] + '">' + entry[1] + "</a>";
    })
    .join("");
  return (
    "<script>\n" +
    'document.getElementById("TOC").innerHTML = ' + JSON.stringify(html) + ";\n" +
    "</script>\n"
  );
}

// Each fixture is a list of HTML blocks to place on one page.
const FIXTURES = {
  "single-choice": [
    questionBlock(
      question({
        id: "single-choice",
        text: "What is 6 times 7?",
        type: "single",
        answers: [answer("42", true), answer("36"), answer("48")],
        allowRetry: true
      })
    )
  ],
  "multiple-choice": [
    questionBlock(
      question({
        id: "multiple-choice",
        text: "Pick the even numbers",
        type: "multiple",
        answers: [answer("2", true), answer("3"), answer("4", true)]
      })
    )
  ],
  text: [
    questionBlock(
      question({
        id: "text-question",
        text: "Capital of France?",
        type: "text",
        answers: [answer("Paris", true)],
        allowRetry: true
      })
    )
  ],
  "reflection-locked": [
    questionBlock(
      question({
        id: "reflection-locked",
        text: "Explain why the sky is blue.",
        type: "reflection",
        answers: [answer("Rayleigh scattering.", true)]
      })
    )
  ],
  "reflection-no-model-answer": [
    questionBlock(
      question({
        id: "reflection-no-model-answer",
        text: "How many minutes, approximately, did this take?",
        type: "reflection_editable",
        answers: [],
        validate: "integer"
      })
    )
  ],
  "reflection-editable": [
    questionBlock(
      question({
        id: "reflection-editable",
        text: "Explain photosynthesis.",
        type: "reflection_editable",
        answers: [answer("Plants convert light into chemical energy.", true)]
      })
    )
  ],
  "reflection-editable-integer": [
    questionBlock(
      question({
        id: "reflection-editable-integer",
        text: "How many minutes did this take?",
        type: "reflection_editable",
        answers: [answer("Any honest number of minutes is fine.", true)],
        validate: "integer"
      })
    )
  ],
  "text-integer": [
    questionBlock(
      question({
        id: "text-integer",
        text: "Enter the year 1999 as a number.",
        type: "text",
        answers: [answer("1999", true)],
        validate: "integer"
      })
    )
  ],
  "reflection-image": [
    questionBlock(
      question({
        id: "reflection-image",
        text: "Paste a screenshot of your plot.",
        type: "reflection",
        answers: [answer("A scatterplot with a downward trend.", true)],
        allowImage: true
      })
    )
  ],
  "reflection-image-only": [
    questionBlock(
      question({
        id: "reflection-image-only",
        text: "Paste a screenshot of your plot.",
        type: "reflection",
        answers: [],
        allowImage: true,
        allowText: false
      })
    )
  ],
  // Voice questions. "reflection-audio" is voice-only with a long limit;
  // "reflection-audio-short" allows text and stops by itself after one
  // second, for the auto-stop test; "reflection-audio-download" has the
  // info form and download button for the round-trip tests.
  "reflection-audio": [
    questionBlock(
      question({
        id: "reflection-audio",
        text: "Say what you learned.",
        type: "reflection",
        answers: [answer("A model answer.", true)],
        allowAudio: true,
        allowText: false,
        maxSeconds: 60
      })
    )
  ],
  "reflection-audio-short": [
    questionBlock(
      question({
        id: "reflection-audio-short",
        text: "Say or type what you learned.",
        type: "reflection",
        answers: [],
        allowAudio: true,
        maxSeconds: 1
      })
    )
  ],
  "reflection-audio-download": [
    infoBlock(info({ id: "learnr2-info-student-info" })),
    questionBlock(
      question({
        id: "reflection-audio",
        text: "Say what you learned.",
        type: "reflection",
        answers: [],
        allowAudio: true,
        allowText: false,
        maxSeconds: 60
      })
    ),
    downloadBlock(downloadButton({ filenamePrefix: "voice", tutorial: "voice-tutorial" }))
  ],
  "reflection-hidden-text": [
    questionBlock(
      question({
        id: "reflection-hidden-text",
        text: "Paste a screenshot of a new browser tab.",
        type: "reflection",
        answers: [],
        allowImage: true,
        showText: false
      })
    )
  ],
  "student-info": [infoBlock(info({ id: "learnr2-info-student-info" }))],
  "download-answers": [
    infoBlock(info({ id: "learnr2-info-student-info" })),
    questionBlock(
      question({
        id: "single-choice",
        text: "What is 6 times 7?",
        type: "single",
        answers: [answer("42", true), answer("36"), answer("48")]
      })
    ),
    questionBlock(
      question({
        id: "reflection-locked",
        text: "Explain why the sky is blue.",
        type: "reflection",
        answers: [answer("Rayleigh scattering.", true)]
      })
    ),
    // Four {webr} cells covering every case exerciseAnswerFromScript() needs
    // to handle: a real exercise the reader has saved code for, one they
    // haven't touched, one with no persist: true (excluded -- there is no
    // record of it to find), and a plain non-exercise cell (no `exercise`
    // attr at all -- excluded, nothing to collect).
    webrExerciseScript("1", { exercise: "ex-attempted", persist: true }, "______"),
    webrExerciseScript("2", { exercise: "ex-untouched", persist: true }, "______"),
    webrExerciseScript("3", { exercise: "ex-not-persisted", persist: false }, "______"),
    webrExerciseScript("4", { edit: false }, "sample(1:10)"),
    downloadBlock(downloadButton({ filenamePrefix: "class-101" }))
  ],
  // Deliberately interleaves question() widgets and {webr} exercise cells so
  // the download's page-order guarantee is actually exercised: on the page
  // the order is q-one, ex-alpha, q-two, ex-beta, so contents.answers must
  // come back in exactly that order (not "all questions, then all exercises").
  "download-answers-interleaved": [
    infoBlock(info({ id: "learnr2-info-student-info" })),
    questionBlock(
      question({
        id: "q-one",
        text: "First question.",
        type: "single",
        answers: [answer("yes", true), answer("no")]
      })
    ),
    webrExerciseScript("1", { exercise: "ex-alpha", persist: true }, "______"),
    questionBlock(
      question({
        id: "q-two",
        text: "Second question.",
        type: "reflection",
        answers: [answer("A model answer.", true)]
      })
    ),
    webrExerciseScript("2", { exercise: "ex-beta", persist: true }, "______"),
    downloadBlock(downloadButton({ filenamePrefix: "class-101" }))
  ],
  // An image-paste reflection plus a download button: the download must
  // record the pasted screenshot's PNG data URL as that question's `answer`.
  "download-answers-image": [
    infoBlock(info({ id: "learnr2-info-student-info" })),
    questionBlock(
      question({
        id: "reflection-image",
        text: "Paste a screenshot of your plot.",
        type: "reflection",
        answers: [answer("A scatterplot with a downward trend.", true)],
        allowImage: true
      })
    ),
    downloadBlock(downloadButton({ filenamePrefix: "class-101" }))
  ],
  // Mirrors a typical tutorial's real shape: two level2 sections with no
  // subsections (Introduction, Student Information), a level2 section
  // ("Running R Code") containing two nested level3 subsections (Exercise
  // 1/2) the way Quarto renders "### Exercise 1" under "## Running R Code",
  // and a trailing level2 (Summary) with nothing after it.
  "progressive-sections": [
    sectionBlock("introduction", 2, "Introduction", "<p>Intro text.</p>\n"),
    sectionBlock(
      "student-information",
      2,
      "Student Information",
      infoBlock(info({ id: "learnr2-info-student-info" }))
    ),
    sectionBlock(
      "running-r-code",
      2,
      "Running R Code",
      "<p>Running R code intro.</p>\n",
      [
        sectionBlock(
          "exercise-1",
          3,
          "Exercise 1",
          questionBlock(
            question({
              id: "exercise-1-q",
              text: "Exercise 1 question",
              type: "single",
              answers: [answer("Correct", true)]
            })
          )
        ),
        sectionBlock(
          "exercise-2",
          3,
          "Exercise 2",
          questionBlock(
            question({
              id: "exercise-2-q",
              text: "Exercise 2 question",
              type: "single",
              answers: [answer("Correct", true)]
            })
          )
        )
      ]
    ),
    sectionBlock("summary", 2, "Summary", "<p>All done.</p>\n"),
    tocScript([
      ["introduction", "Introduction"],
      ["student-information", "Student Information"],
      ["running-r-code", "Running R Code"],
      ["exercise-1", "Exercise 1"],
      ["exercise-2", "Exercise 2"],
      ["summary", "Summary"]
    ]),
    // These tests are about section structure and click Continue past the
    // unsubmitted student_info() form, so they opt out of the submission
    // gate; "progressive-sections-gated" below covers the gate itself.
    optionsBlock(tutorialOptions({ requireSubmission: false }))
  ],
  // Mirrors hello-learnr2's real "## 3. Exercises" shape exactly: a level2
  // section containing its own intro *and* nested "### Hints"/"### Solutions"
  // level3 sections, each wrapping the exact `exercise-hint`/
  // `exercise-solution` marker div quarto-live itself renders (confirmed
  // against a real render -- see initProgressiveSections() in quiz.js).
  // Hints/Solutions must NOT get their own Continue stop.
  "progressive-sections-hints": [
    sectionBlock(
      "exercises",
      2,
      "3. Exercises",
      "<p>Exercise intro.</p>\n",
      [
        sectionBlock(
          "hints",
          3,
          "Hints",
          '<div class="hint webr-ojs-exercise exercise-hint d-none">Hint text.</div>\n'
        ),
        sectionBlock(
          "solutions",
          3,
          "Solutions",
          '<div class="webr-ojs-exercise exercise-solution d-none">Solution text.</div>\n'
        )
      ]
    ),
    sectionBlock("setup-cells", 2, "4. Setup cells", "<p>Setup intro.</p>\n")
  ]
};

// tutorial.helpers' exercise rhythm, as Quarto renders it: inside a topic,
// a titled "### Exercise 1" section followed by two bare `###` dividers
// (sections with an empty <h3> and Quarto's auto ids "section",
// "section-1"), then "### Exercise 2". Confirmed against a real render
// (AGENTS.md, "bare ### dividers"); the empty-text TOC entries are what
// Quarto emits for them too.
const PAUSES_BLOCKS = [
  sectionBlock(
    "topic-one",
    2,
    "Topic one",
    "<p>Topic intro.</p>\n",
    [
      sectionBlock("exercise-1", 3, "Exercise 1", "<p>Do the thing.</p>\n" +
        questionBlock(question({ id: "topic-one-1", type: "reflection_editable", text: "Paste it." }))),
      sectionBlock("section", 3, "", "<p>Our answer.</p>\n"),
      sectionBlock("section-1", 3, "", "<p>Knowledge drop.</p>\n"),
      sectionBlock("exercise-2", 3, "Exercise 2", "<p>Second thing.</p>\n")
    ]
  ),
  sectionBlock("summary", 2, "Summary", "<p>Done.</p>\n"),
  tocScript([
    ["topic-one", "Topic one"],
    ["exercise-1", "Exercise 1"],
    ["section", ""],
    ["section-1", ""],
    ["exercise-2", "Exercise 2"],
    ["summary", "Summary"]
  ])
];
// An allow_image reflection under the default submission gate, for the
// "Edit Answer reopens -> Continue re-locks" regression test.
FIXTURES["progressive-sections-gated-image"] = [
  sectionBlock("topic-one", 2, "Topic one", "<p>Topic intro.</p>\n", [
    sectionBlock("exercise-1", 3, "Exercise 1", "<p>Paste it.</p>\n" +
      questionBlock(question({ id: "topic-one-1", type: "reflection", text: "Paste a screenshot.", allowImage: true, editLabel: "Edit Answer" }))),
    sectionBlock("exercise-2", 3, "Exercise 2", "<p>Next.</p>\n")
  ])
];

// allow_image together with validate = "integer": the image must be
// accepted without the (empty, hidden) text box being validated.
FIXTURES["reflection-image-integer"] = [
  questionBlock(question({ id: "reflection-image-integer", type: "reflection", text: "Minutes, or a screenshot.", allowImage: true, validate: "integer" }))
];

// One widget with an undecodable payload, followed by a good one: the bad
// widget must not stop the good one from rendering.
FIXTURES["broken-payload"] = [
  '<div class="learnr2-question" data-learnr2-question="not*base64*at*all"><noscript></noscript></div>\n',
  questionBlock(question({ id: "after-broken", text: "Still here?", type: "single",
    answers: [answer("Yes", true), answer("No")] }))
];

// A Python ({pyodide}) exercise, which quarto-live writes as
// <script type="pyodide-N-contents">, beside an R exercise that sets its own
// `#| id:` (what check_tutorial()'s `ids` check asks for), so its code is
// saved under that id and not under its position.
FIXTURES["exercise-kinds"] = [
  '<script type="pyodide-1-contents">' + encode({ attr: { exercise: "ex-python", persist: true }, code: "____" }) + "</script>\n",
  webrExerciseScript("2", { exercise: "ex-named", persist: true, id: "ex-named" }, "______"),
  downloadBlock(downloadButton({ filenamePrefix: "kinds" }))
];

// The same broken widget inside a gated tutorial with a download button:
// the reveal, the Continue gate and the download must all work around it.
FIXTURES["broken-payload-gated"] = [
  sectionBlock("one", 2, "One",
    '<div class="learnr2-question" data-learnr2-question="not*base64*at*all"><noscript></noscript></div>\n' +
    questionBlock(question({ id: "one-1", text: "Good one?", type: "single",
      answers: [answer("Yes", true), answer("No")] }))),
  sectionBlock("two", 2, "Two", "<p>Second.</p>\n" + downloadBlock(downloadButton({ filenamePrefix: "broken" })))
];

FIXTURES["links"] = [
  '<p><a id="ext" href="https://example.com/">external</a>' +
  ' <a id="rel" href="other-page.html">same site</a>' +
  ' <a id="hash" href="#somewhere">in page</a>' +
  ' <a id="mail" href="mailto:x@example.com">mail</a>' +
  ' <a id="dl" href="file.json" download>download</a></p>\n'
];

// tutorial.helpers' topic opening: "## Introduction" immediately followed by
// a bare "###" (Quarto: the level3 section is the heading's next sibling),
// then a second pause, then the next topic.
FIXTURES["progressive-sections-topic-start"] = [
  sectionBlock("introduction", 2, "Introduction", "", [
    sectionBlock("section", 3, "", "<p>First block of the introduction.</p>\n"),
    sectionBlock("section-1", 3, "", "<p>Second block of the introduction.</p>\n")
  ]),
  sectionBlock("bash-terminal", 2, "Bash Terminal", "", [
    sectionBlock("section-2", 3, "", "<p>Bash intro.</p>\n"),
    sectionBlock("exercise-1", 3, "Exercise 1", "<p>Run whoami.</p>\n")
  ]),
  optionsBlock(tutorialOptions({ requireSubmission: false }))
];

// The pause test clicks straight past Exercise 1's question, so it opts
// out of the submission gate...
FIXTURES["progressive-sections-pauses"] = PAUSES_BLOCKS.concat([
  optionsBlock(tutorialOptions({ requireSubmission: false }))
]);
// ...while this one keeps the default: Exercise 1's Continue must wait for
// the question to be submitted.
FIXTURES["progressive-sections-gated"] = PAUSES_BLOCKS;

// The same progressive page with learnr2::tutorial_options(allow_skip = TRUE)
// on it: TOC links unlock and jump instead of being dimmed.
FIXTURES["progressive-sections-skip"] = FIXTURES["progressive-sections"].concat([
  optionsBlock(tutorialOptions({ allowSkip: true }))
]);

// A French tutorial: `lang: fr` in the YAML, every widget with its default
// (null) labels, and a quarto-live button arriving late.
FIXTURES["french"] = [
  stringsBlock("fr"),
  sectionBlock("introduction", 2, "Introduction", "<p>Bonjour.</p>\n" +
    infoBlock(info({
      fields: [
        { key: "name", label: null, required: true },
        { key: "email", label: null, required: true },
        { key: "section", label: "Groupe :", required: false }
      ],
      submitLabel: null,
      editLabel: null
    }))),
  sectionBlock("exercice-1", 2, "Exercice 1", "<p>Choisissez.</p>\n" +
    questionBlock(question({
      id: "fr-choice", text: "2 + 2 ?", type: "single",
      answers: [answer("4", true), answer("5", false)],
      correctMessage: null, incorrectMessage: null, submitLabel: null, tryAgainLabel: null, editLabel: null,
      allowRetry: true
    })) +
    questionBlock(question({
      id: "fr-reflection", text: "Expliquez.", type: "reflection",
      answers: [answer("Parce que.", true)],
      submitLabel: null, editLabel: null
    })) +
    '<div id="live-cell"></div>\n' + liveButtonScript("Run Code", 300)),
  sectionBlock("fin", 2, "Fin", "<p>Fin.</p>\n" + downloadBlock(downloadButton({ label: null }))),
  tocScript([["introduction", "Introduction"], ["exercice-1", "Exercice 1"], ["fin", "Fin"]])
];

// The same page with learnr2::tutorial_options(language = ...) overriding
// one key on top of the French table.
FIXTURES["french-override"] = FIXTURES["french"].concat([
  optionsBlock(tutorialOptions({ language: { continue_to: "Suite : {title}" } }))
]);

// What learnr2::load_tutorial() writes next to a rendered tutorial: a page
// that stores the downloaded answers under the tutorial's own address and
// forwards to it (R/load_tutorial.R, write_restore_page()). Here the
// "tutorial" is the gated fixture; the entries mirror restore_entries().
FIXTURES["restore-gated"] = [
  '<script type="application/json" id="learnr2-restore">' + JSON.stringify([
    { prefix: "learnr2-", id: "topic-one-1", value: { value: "my restored paste", submitted: true }, raw: false },
    { prefix: "learnr2-", id: "learnr2-info-student-info", value: { name: "Ada", email: "ada@example.com", submitted: true }, raw: false }
  ]) + "</script>\n" +
  "<script>(function () {" +
  'var entries = JSON.parse(document.getElementById("learnr2-restore").textContent);' +
  'var pageUrl = window.location.origin + "/progressive-sections-gated";' +
  'var stale = [];' +
  'for (var i = 0; i < window.localStorage.length; i++) { var k = window.localStorage.key(i);' +
  ' if (k && (k.indexOf("learnr2-" + pageUrl + "#") === 0 || k.indexOf("editor-" + pageUrl + "#") === 0)) { stale.push(k); } }' +
  'stale.forEach(function (k) { window.localStorage.removeItem(k); });' +
  'entries.forEach(function (e) { window.localStorage.setItem(e.prefix + pageUrl + "#" + e.id, e.raw ? e.value : JSON.stringify(e.value)); });' +
  "window.location.replace(pageUrl);" +
  "})();</script>\n"
];

// A gated tutorial with student info and a question in the first section,
// a second question behind a Continue, and the download button at the end:
// the "download part-way through" case.
FIXTURES["progressive-download"] = [
  sectionBlock("topic-one", 2, "Topic one", "<p>Start here.</p>\n" +
    infoBlock(info({ id: "learnr2-info-student-info" })) +
    questionBlock(question({ id: "topic-one-1", type: "reflection", text: "First question, visible." })), [
    sectionBlock("exercise-1", 3, "Exercise 1", "<p>Later.</p>\n" +
      questionBlock(question({ id: "exercise-1-1", type: "reflection", text: "Second question, hidden." })))
  ]),
  sectionBlock("summary", 2, "Summary", "<p>Done.</p>\n" + downloadBlock(downloadButton({ filenamePrefix: "partial" }))),
  tocScript([["topic-one", "Topic one"], ["exercise-1", "Exercise 1"], ["summary", "Summary"]])
];

// random_answer_order = TRUE: the options are shuffled on every load.
FIXTURES["random-order"] = [
  questionBlock(question({
    id: "shuffled", text: "Pick the even number.", type: "single", randomAnswerOrder: true,
    answers: [answer("1"), answer("2", true), answer("3"), answer("5"), answer("7"), answer("9")]
  }))
];

// Any fixture is also available as "<name>-no-toc": the same blocks on a
// page with no sidebar element at all, which is what Quarto emits for a
// tutorial rendered with `toc: false`.
const NO_TOC_SUFFIX = "-no-toc";

function renderPage(name) {
  let noToc = false;
  if (name.endsWith(NO_TOC_SUFFIX)) {
    noToc = true;
    name = name.slice(0, -NO_TOC_SUFFIX.length);
  }
  const blocks = FIXTURES[name];
  if (!blocks) {
    return null;
  }
  return (
    "<!doctype html>\n" +
    "<html>\n" +
    "<head>\n" +
    '<meta charset="utf-8">\n' +
    "<title>quiz fixture: " + name + "</title>\n" +
    '<link rel="stylesheet" href="/quiz/quiz.css">\n' +
    // Quarto's bootstrap stylesheet hides the margin sidebar on narrow
    // screens; reproduce that one rule (verified against a real render)
    // so the narrow-viewport Start Over tests see what a phone sees.
    "<style>@media (max-width: 767.98px) { #quarto-margin-sidebar { display: none; } }</style>\n" +
    "</head>\n" +
    "<body>\n" +
    // Minimal stand-in for Quarto's own TOC sidebar (the real markup has a
    // lot more in it -- a <nav id="TOC">, heading, link list -- but all
    // injectStartOverButton() needs is the #quarto-margin-sidebar container
    // itself to append into, matching every real rendered tutorial page.
    (noToc ? "" : '<div id="quarto-margin-sidebar" class="sidebar margin-sidebar"><nav id="TOC"></nav></div>\n') +
    // Quarto's main column and title block, in the same shape as a real
    // render: <main id="quarto-document-content"> holding
    // <header id="title-block-header"> and then the sections.
    '<main class="content" id="quarto-document-content">\n' +
    '<header id="title-block-header" class="quarto-title-block default"><h1 class="title">quiz fixture: ' + name + "</h1></header>\n" +
    blocks.join("\n") +
    "\n</main>\n" +
    '<script src="/quiz/quiz.js"></script>\n' +
    "</body>\n" +
    "</html>\n"
  );
}

module.exports = { FIXTURES, renderPage };
