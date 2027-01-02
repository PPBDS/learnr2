# learnr2

learnr2 reimplements the ideas behind **learnr** and
**tutorial.helpers** on **Quarto + quarto-live + WebR** instead of **R
Markdown + Shiny**. Tutorials render to a static `.html` page. Code
cells run in the reader’s browser via WebR, and questions are graded
there by `inst/extdata/quiz/quiz.js`. There is no server.

This file is for working **on learnr2 itself**: its R code, `quiz.js`,
tests, CI and CRAN submissions. Each rule here carries a line or two on
the failure that taught it; keep that when editing, because it is what
stops a rule from being “simplified” away.

## Writing or translating a tutorial? Read the vignette

The mechanics of a tutorial live in the package vignette, which ships to
CRAN and the pkgdown site, so authors in content packages
(`openintro.modern`, `walker.census`, …) get it too:

- `vignettes/translating.qmd`, “Translating learnr Tutorials”: the
  mechanics reference. Learnr-to-learnr2 mapping, YAML, labels, `echo`,
  exercise cells, hints, grading, question types, packages, the “page
  needs nothing installed” rule, checking.

How a tutorial should teach is not this package’s business. That essay,
“Tutorials in the Age of AI”, once `vignettes/ai.qmd`, now lives in
[making-tutorials](https://github.com/learnr2-tutorials/making-tutorials)
as `philosophy.md`, beside the guide built on it. Nothing of it remains
in this package: the website stub that forwarded the old
`articles/ai.html` address was deleted (2026-12).

Read it before authoring tutorial content in this repo. When a rule
about the file format changes, change it in the vignette, not here. A
rule about how tutorials teach belongs in making-tutorials. Also see
`inst/tutorials/hello-learnr2/hello-learnr2.qmd`, the feature tour, and
`inst/templates/tutorial.qmd`, what
[`create_tutorial()`](https://ppbds.github.io/learnr2/reference/create_tutorial.md)
scaffolds.

Vignette prose follows the house style: package names **bold**, keyboard
input in backticks, function names with `()`, no semicolons.

## Where things are

- `R/tutorials.R` lists tutorials
  ([`available_tutorials()`](https://ppbds.github.io/learnr2/reference/available_tutorials.md),
  pkgload detection); `R/run_tutorial.R` renders into the cache and
  serves
  ([`run_tutorial()`](https://ppbds.github.io/learnr2/reference/run_tutorial.md),
  [`prerender_tutorials()`](https://ppbds.github.io/learnr2/reference/prerender_tutorials.md),
  `probe_server()`); `R/render_tutorials.R` renders and works out a
  tutorial’s package (`tutorial_identity()`); `R/load_tutorial.R`
  restores a download.
- `R/question.R`, `R/submission.R`
  ([`student_info()`](https://ppbds.github.io/learnr2/reference/student_info.md),
  the download button,
  [`submission_time()`](https://ppbds.github.io/learnr2/reference/submission_time.md),
  [`check_submission()`](https://ppbds.github.io/learnr2/reference/check_submission.md)),
  `R/tutorial_options.R` build widget payloads; `R/widgets.R` turns any
  of them into the `<div>` plus dependency and holds the shared
  print/knit methods; `R/language.R` the string tables; `R/utils.R` the
  small argument checks.
- `R/check_tutorial.R` is the per-file static checks,
  `R/check_tutorials.R` the whole-package run; `R/show_file.R` is ported
  from tutorial.helpers.
- `inst/extdata/quiz/quiz.js` is one file, in the order: strings and
  storage, shared widget pieces, the four builders (with the image paste
  box and the voice recorder before the reflection one), download and
  fingerprint, Load Answers, Start Over, options, progressive reveal,
  init. `quiz.css` beside it; `lang/*.json` the translations.

## Settled design decisions

- **Instructions beat templates.** A template shows what a correct file
  looks like once; it can’t say why, so authors repeat the documented
  mistakes the moment they deviate. The vignettes are the authoring
  guide.
  [`create_tutorial()`](https://ppbds.github.io/learnr2/reference/create_tutorial.md)
  stays as a one-call way to get correct boilerplate plus the extension,
  which suits agents well.
- **Submit once, then locked.** Every text or image question is
  `type = "reflection"`, and
  `tutorial_options(require_submission = TRUE)`, the default, disables a
  section’s Continue until every
  [`question()`](https://ppbds.github.io/learnr2/reference/question.md)
  and
  [`student_info()`](https://ppbds.github.io/learnr2/reference/student_info.md)
  above it is submitted. Reason: we show our answer right after the
  reader’s, and an editable box beside it invites copying it back.
  `reflection_editable` is for two kinds of question: the minutes
  question, and any question whose answer is a URL (2026-11). A wrong
  URL is the commonest reason a student resubmits, and a URL is theirs
  alone, so reopening it copies nothing of ours;
  [`check_tutorial()`](https://ppbds.github.io/learnr2/reference/check_tutorial.md)’s
  `urls` check enforces it. One exception (2026-10): a submitted
  `allow_image` reflection has a “Edit Answer” button (`edit_button`)
  that reopens only the image box (text box hidden and disabled,
  `editing: true` so it counts as unsubmitted, Submit refuses an empty
  box). Readers who pasted the wrong screenshot had to Start Over the
  whole tutorial. A screenshot can’t be lifted from the model answer the
  way text can, so the reason for locking doesn’t apply.
- **Tutorial-wide switches go through
  [`tutorial_options()`](https://ppbds.github.io/learnr2/reference/tutorial_options.md)**,
  never a new YAML key: `quiz.js` can’t see the YAML, and the hidden
  `<div class="learnr2-options">` with base64 JSON (merged over
  `OPTION_DEFAULTS` by `readTutorialOptions()`) is the one channel that
  reaches it.
  [`check_tutorial()`](https://ppbds.github.io/learnr2/reference/check_tutorial.md)
  treats a
  [`tutorial_options()`](https://ppbds.github.io/learnr2/reference/tutorial_options.md)
  chunk as a widget chunk for the `echo` rule.
- **learnr2 is independent of learnr** (2026-10). It lists and runs only
  its own `.qmd` tutorials. A tutorial directory holding only a classic
  `.Rmd` is skipped by
  [`available_tutorials()`](https://ppbds.github.io/learnr2/reference/available_tutorials.md);
  [`run_tutorial()`](https://ppbds.github.io/learnr2/reference/run_tutorial.md)
  on one stops and names `learnr::run_tutorial()`
  (`is_classic_tutorial()`). learnr is in no DESCRIPTION field and no
  code path calls it. It used to be Suggested, with
  [`run_tutorial()`](https://ppbds.github.io/learnr2/reference/run_tutorial.md)
  handing classic tutorials to `learnr::run_tutorial()` so the R
  Tutorials extension could run everything through learnr2.
  [`available_tutorials()`](https://ppbds.github.io/learnr2/reference/available_tutorials.md)
  keeps its `type` argument and its `format` and `package_dependencies`
  columns, now constant (`"quarto"`, `character(0)`), so tools written
  against the old shape keep working; `type = "rmarkdown"` is an error.
  Don’t reintroduce a learnr call: tools that want both kinds call
  learnr for classic tutorials themselves.
- **The instructor chooses the
  [`student_info()`](https://ppbds.github.io/learnr2/reference/student_info.md)
  fields** (2026-12). An author of a content-package tutorial does not
  know which course will use it, and instructors split between
  name+email and name+email+ID, so a bare
  [`student_info()`](https://ppbds.github.io/learnr2/reference/student_info.md)
  reads `LEARNR2_STUDENT_INFO` (`student_info_setting()` in
  `R/submission.R`) and defaults to `name,email`. It is an environment
  variable, not only an option, because Quarto knits in its own R
  process where a session option never arrives; `with_tutorial_env()`
  copies the `learnr2.student_info` option into the variable for a
  [`run_tutorial()`](https://ppbds.github.io/learnr2/reference/run_tutorial.md)
  render, and the render-cache stamp records the setting so a change
  re-renders (`render_is_current()`). Bare keys in `fields` get the
  translated labels; only an unknown key needs a label. A published
  GitHub Pages copy shows the default, since no instructor is present at
  that render.
- **Question ids default to the chunk label** (`question_id()` /
  `current_chunk_label()` in `R/question.R`). The id is the
  `localStorage` key and the id in the downloaded file, so renaming a
  chunk resets that question. JS fixture ids are written chunk-label
  style to match.

## Editing learnr2 and seeing the result

[`run_tutorial()`](https://ppbds.github.io/learnr2/reference/run_tutorial.md)
and every asset lookup go through
[`system.file()`](https://rdrr.io/r/base/system.file.html), which reads
the **installed** copy of learnr2, not this checkout. A user once edited
a tutorial, `quiz.js` and `quiz.css` here, ran
[`run_tutorial()`](https://ppbds.github.io/learnr2/reference/run_tutorial.md),
and saw none of it.

- Reinstall, then restart R:
  `install.packages(".", repos = NULL, type = "source")` needs nothing
  extra. (`devtools::install()` and `pak::pak("local::.")` need those
  packages, which a plain setup may lack.)
- Or iterate with `devtools::load_all(".")`: pkgload patches
  [`system.file()`](https://rdrr.io/r/base/system.file.html) for the
  loaded package, as long as the same session calls
  [`run_tutorial()`](https://ppbds.github.io/learnr2/reference/run_tutorial.md).
- `quarto render path/to/<name>.qmd` after
  [`add_live_extension()`](https://ppbds.github.io/learnr2/reference/add_live_extension.md)
  sidesteps [`system.file()`](https://rdrr.io/r/base/system.file.html)
  entirely, so it is the quickest check.
- **The cache stamp covers learnr2’s own page files** (2026-12):
  `assets_fingerprint()` hashes `extdata/quiz` and the bundled
  extension, so a reinstall at the same version number re-renders. What
  follows is the trap that fixed, kept for the case it doesn’t reach: a
  browser holding the old `quiz.js` under an unchanged URL.
- **Cache staleness.** Even after a correct reinstall, a re-render into
  [`run_tutorial()`](https://ppbds.github.io/learnr2/reference/run_tutorial.md)’s
  cache (`tools::R_user_dir("learnr2", "cache")`) can keep an old
  `quiz.js`, because Quarto doesn’t always overwrite
  `<name>_files/libs/learnr2-quiz-<version>/`. After editing `quiz.js`
  or `quiz.css`, delete the cache dir or bump the version, and grep the
  served `quiz.js` for your change.

Content packages hit the reverse trap: their `devtools::test()` loads
them with `load_all()`, but learnr2’s own
[`system.file()`](https://rdrr.io/r/base/system.file.html) call didn’t
see that, so every test skipped or tested a stale install. Fixed
(2026-10):
[`available_tutorials()`](https://ppbds.github.io/learnr2/reference/available_tutorials.md)
and
[`run_tutorial()`](https://ppbds.github.io/learnr2/reference/run_tutorial.md)
detect a pkgload namespace via the internal `pkg_file()` in
`R/tutorials.R` and read the source tree. That fixes tutorial
*discovery* only; learnr2’s own assets still come from the learnr2 that
is loaded.

**Verify against a real render.** Synthetic JS fixtures built from a
*description* of Quarto’s output have missed real structure more than
once (see “Progressive reveal” below). For anything that walks the
rendered page, render a real tutorial and check it in a browser.

## Progressive reveal and `quiz.js` page behaviour

`initProgressiveSections()` gates every
`section.level2`/`section.level3` (Quarto wraps each heading and its
content in one, nested for subsections) behind a Continue button.
Verified against real renders.

- **Hints/Solutions are not stops.** A `section.level3` containing
  quarto-live’s `.exercise-hint`/`.exercise-solution` marker (the
  `exercise-` prefixed classes, not bare `.hint`/`.solution`) is
  excluded from gating. The first version gated them, adding two
  invisible extra clicks that a user reported as the numbering “jumping”
  from 2 to 5.
- **No Continue directly under a heading** (2026-10). A `section.level3`
  that is its parent’s heading’s next sibling is excluded from gating,
  so it is revealed with that heading. tutorial.helpers opens every
  topic as `## Title` then a bare `###`, and gating that put a Continue
  under the heading with nothing above it (reported on the Orientation
  translation). Rule: a button ends readable content; clicking it
  reveals the next heading *and* its text. Fixture:
  `progressive-sections-topic-start`. `markPauseSections()` runs over
  *every* section, not just the gated list: when it ran only on gated
  sections, the ungated first pause kept its empty `<h3>`, a 64px blank
  band between a topic’s title and its first paragraph.
- **Bare `###` dividers are stops** (2026-10). Quarto renders them as
  sections with an empty `<h3>` and ids `section`, `section-1`, ….
  `markPauseSections()` adds `.learnr2-pause`, CSS hides the empty
  heading, and the button reads plain “Continue”. Quarto already hides
  their empty TOC entries. Fixture: `progressive-sections-pauses`.
- **TOC locking** (2026-10). Sidebar links would otherwise bypass
  Continue entirely. By default, entries for sections at or past
  `unlocked` get `.learnr2-toc-locked`, `aria-disabled`, `tabindex=-1`,
  `pointer-events: none`, and a `preventDefault()` for keyboard clicks.
  `tutorial_options(allow_skip = TRUE)` restores the old
  unlock-and-jump. Fixtures: `progressive-sections` and
  `progressive-sections-skip`.
- **Submission gate** (2026-10). `pendingWidgets()` counts unsubmitted
  [`question()`](https://ppbds.github.io/learnr2/reference/question.md)
  and
  [`student_info()`](https://ppbds.github.io/learnr2/reference/student_info.md)
  widgets *above* the current Continue button within its section;
  `refreshContinueGate()` re-runs after any submit, try-again or edit
  click. Fixture: `progressive-sections-gated`. Structural fixtures that
  click past unanswered widgets opt out with
  `require_submission: false`.
- **Start Over placement.** It used to go only into
  `#quarto-margin-sidebar`, so `toc: false` tutorials had none, and
  neither did any tutorial on a phone, where Quarto’s CSS hides the
  sidebar below 768px. Now it goes in the sidebar only when it is
  actually showing (`getClientRects()`), otherwise right after
  `#title-block-header`, and a resize listener moves it. Fixtures: the
  `-no-toc` variants.
- **Edit/Submit cycle** (2026-10), for
  [`student_info()`](https://ppbds.github.io/learnr2/reference/student_info.md)
  and `reflection_editable` (the minutes question and URL questions)
  only. Submit locks the fields and shows “Edit”; Edit only reopens
  them, shows “Submit” and an editing note (`t("editing_note")`).
  Received means last submitted: `widgetPending()` (used by the Continue
  gate and the download) treats a reopened widget as unsubmitted, the
  download reads submitted values, never the live DOM, and is blocked
  until every
  [`student_info()`](https://ppbds.github.io/learnr2/reference/student_info.md)
  is submitted. Info storage: flat keys are the submitted values,
  `draft` holds typing, `submitted` and `editing` are flags; old
  flat-keys-plus-`submitted: false` data is read as a draft. The old
  design left fields open after Submit and relabelled the button “Edit”,
  which silently resaved, so readers had no signal their change had gone
  in (user report, 2026-10). A text `reflection` never gets the cycle:
  reopening it would let a reader paste in the model answer. The one
  exception is a screenshot (`allow_image`) reflection, which can reopen
  its image box; see “Submit once, then locked” under Settled design
  decisions.
- **Interface strings** (2026-11, issue \#7). Every reader-visible
  string in `quiz.js` goes through `t(key, vars)` / `tn(key, n, vars)`
  over `STRINGS`: the built-in English table `STRINGS_EN` (pure JSON, so
  the Playwright parity test can parse it), overlaid by
  `window.learnr2Strings` (the document language’s
  `inst/extdata/quiz/lang/<lang>.json`, injected into `<head>` by
  `learnr2_dependency()` via `R/language.R`, which reads Quarto’s
  `lang:` from
  [`rmarkdown::metadata`](https://pkgs.rstudio.com/rmarkdown/reference/metadata.html)
  at knit time), overlaid by `tutorial_options(language = ...)` from the
  options div. R-side label defaults are `NULL`, so JS fills them
  (`labelOr()`); the R side itself uses `tutorial_string()` only for
  render-time text (noscript, quiz caption). Adding a string means:
  `en.json`, `STRINGS_EN`, every other `lang/*.json` (test-language.R
  checks key parity). quarto-live’s Run Code/Show Hint/Show
  Solution/Start Over buttons and Exercise/R Code captions are English
  literals in its bundle with no option (upstream \#3, \#74; our i18next
  PR is pending), so `relabelLiveButtons()` rewrites them by English
  text via a MutationObserver, skipped on English pages. Once the PR
  ships in the bundled extension, delete it. Don’t patch the bundle: it
  is replaced wholesale on extension updates. The language is Quarto’s
  `lang:` key rather than a
  [`tutorial_options()`](https://ppbds.github.io/learnr2/reference/tutorial_options.md)
  switch because Quarto must see it too (TOC title, copy tooltip) and
  both halves of learnr2 can read it; it is the one YAML key quiz.js
  depends on, indirectly.
- **Code blocks: commands vs output** (2026-10), CSS only, at the end of
  `quiz.css`. Quarto boxes a fenced block only when it names a language;
  a bare fence got a monospace font and nothing else, and
  tutorial.helpers sources use bare fences everywhere. Bare `<pre>`s in
  `#quarto-document-content` now get the grey command box; `pre.output`
  (```` ```{.output} ````) and `.cell-output pre` (output of `{r}`
  chunks and [webr](https://github.com/cardiomoon/webr) cells) get a
  lighter output style. Quarto’s `filename` label is itself a `<pre>`,
  excluded explicitly. Authoring convention:
  `vignettes/translating.qmd`, “Code, commands and output”.
- **The free-response box is monospace** (2026-12), CSS only
  (`.learnr2-textarea`). In techne.tutorials 413 of 699 questions ask
  for a pasted command and its output, and in the page’s proportional
  font the columns of [`search()`](https://rdrr.io/r/base/search.html)
  never lined up, while the box held 71 characters a line against 86 in
  the `{.output}` block under it. Now 81, measured on a real render at
  1280px. It still soft-wraps, so in a window under about 1000px a
  59-column row breaks; that is deliberate, since a no-wrap box would
  run typed prose off the edge. The one-line `validate = "integer"`
  input is not a textarea and keeps the page font.
- **Shared widget pieces** (2026-10): `makeStatus()`, `setFeedback()`,
  `makeControls()`, `lockGraded()`, `wireTryAgain()` and
  `questionTextId()` sit above `buildChoiceQuestion()`. The four
  builders used to each carry their own copies of the feedback, Try
  Again and Edit-reopen code, which drifted (three different “could not
  be saved” strings). Add to the helpers rather than to one builder.
  `renderWidget()` wraps every widget’s decode+build in a try/catch: one
  bad payload used to stop every later widget on the page. Everything
  that reads a payload after that (`widgetPending()`, the download, the
  progress count) goes through `decodeAttr()` and skips a broken widget;
  a bare `decodeBase64Json()` there threw inside
  `initProgressiveSections()` and left the page ungated (2026-12).
  Fixture: `broken-payload-gated`.
- **Accessibility conventions** (2026-10): any text that changes to tell
  the reader something (feedback, errors, notes) is a `makeStatus()`
  live region; every input is `aria-labelledby` the question’s prompt
  element (`<id>-text`, set in `renderQuestion()`); info fields get
  `aria-required`/`aria-invalid`/`aria-describedby`; dialogs restore
  focus to their opener. Grey text on white is `#6c757d` or darker
  (4.5:1); `#adb5bd` is only for borders and backgrounds.
- **Outbound links open in a new tab** (`openLinksInNewTabs()`): every
  `a[href]` except `#...`, `download`, `mailto:`/`tel:`/`javascript:`.
  Students worried when a tutorial “disappeared”. Quarto’s
  `link-external-newwindow` would miss same-site links.
- **[`load_tutorial()`](https://ppbds.github.io/learnr2/reference/load_tutorial.md)
  restores a download through a page, not the HTML** (2026-11). Answers
  live in `localStorage` keyed by the tutorial’s address, and that
  address differs between `127.0.0.1` and a Codespaces forwarded port,
  so R cannot know the key.
  [`load_tutorial()`](https://ppbds.github.io/learnr2/reference/load_tutorial.md)
  parses the *rendered* page for its widgets (`page_widgets()`, the same
  markup `quiz.js` reads), rebuilds the stored shapes
  (`restore_entries()`), and writes `learnr2-restore.html` beside the
  tutorial; that page derives the tutorial’s address from its own,
  stores the entries, and forwards. `quiz.js` then opens the tutorial
  through the last section holding a submitted widget when no progress
  is saved (a no-op in normal use). `serve_tutorial(page =)` opens a
  file inside the tutorial’s directory and reports `served_here` so the
  restore page can be deleted once our own server stops. Exercise code
  is keyed by quarto-live’s block id, not the exercise label, so the map
  is read from the `<script type="webr-N- contents">` tags. The
  browser-side twin is `loadAnswersFile()` in `quiz.js` (the Load
  Answers button and a document `drop` listener): `planRestore()`
  matches ids against `pageWidgets()` and `restoredState()` builds the
  same shapes; the two must stay in step with the builders’ saved
  formats. It clears the tutorial’s storage first, so a load is a
  restart from the file, then reloads. The restore page clears the same
  keys before storing (2026-12): it used to only add, so a grader
  loading one student’s file after another’s saw the first student’s
  answers wherever the second had none.
- **Download from anywhere, reveal nothing** (2026-11). The utility
  control beside Start Over calls the same `downloadAnswers()` as the
  end button; hidden sections are in the DOM, so nothing need unlock.
  The confirmation names only unanswered questions outside
  `section.d-none` and counts the rest (`unansweredQuestions()`):
  listing them all would read the unseen tutorial aloud. `progress`
  (sections revealed of gated, answers of questions) is in the file and
  in the fingerprint.
- **Fingerprint and provenance are tamper-evident, not tamper-proof**
  (2026-11). `fingerprint` is SHA-256 of `canonicalSubmission()`’s text
  (quiz.js) and `canonical_submission()` (R/submission.R) must produce
  the identical text; a pinned fixture in both test suites holds them to
  it. The text has versions (`FINGERPRINT_VERSIONS`, newest first): v2
  added `package`, `version` and `tutorial`. The file carries no marker;
  a checker tries each version, so v1 files still verify. A new version
  means a new header line and a pinned text in both suites. There is no
  secret: a reader who reads quiz.js can regenerate it, so the aim is
  the hand-edited copy of a friend’s file, not forgery. `loadedFrom`
  (storage id `loaded-from`, a reserved label) is written by both
  loaders and is inside the hashed text, so deleting it breaks the
  fingerprint. So is `loadedFrom.verified` (2026-12): both loaders check
  the file they are given (`fingerprintState()` in quiz.js,
  `fingerprint_state()` in R) and record “valid”, “invalid”, “missing”
  or “unchecked”. Without it, edit-load-download laundered a hand edit
  into a fresh valid fingerprint, and got round submit-once locking
  besides. The verdict is appended to the `loadedFrom=` line only when
  present, so files from before it still check. `sha256Hex()` returns
  null without SubtleCrypto (plain http from a non-local address) and
  [`check_submission()`](https://ppbds.github.io/learnr2/reference/check_submission.md)
  then reports “missing”. Only the browser produces “unchecked” (no
  SubtleCrypto at load time): R’s own branch for it went when the
  package came to require R 4.5.0, where
  [`tools::sha256sum()`](https://rdrr.io/r/tools/sha256sum.html)
  arrived.
- **The download file’s header comes through the environment**
  (2026-11).
  [`render_tutorials()`](https://ppbds.github.io/learnr2/reference/render_tutorials.md)
  copies a tutorial into a work directory before Quarto renders it, and
  Quarto knits in its own R process, so the knit cannot see where the
  tutorial came from. `tutorial_identity(qmd)` reads package, version
  and name from the *source* path (`inst/tutorials/` in a source tree or
  pkgload checkout, `tutorials/` once installed, each package’s own
  DESCRIPTION) and `with_tutorial_env()` hands them to the subprocess as
  `LEARNR2_TUTORIAL_*` variables, which
  [`download_answers_button()`](https://ppbds.github.io/learnr2/reference/download_answers_button.md)
  reads via `render_identity()`; a plain `quarto render` falls back to
  [`knitr::current_input()`](https://rdrr.io/pkg/knitr/man/current_input.html)’s
  location. The variables are set even when empty, so a nested or
  earlier render’s values can’t leak into a tutorial that has no
  package. Readers use `Sys.getenv(unset = "")`: on Windows, setting a
  variable to `""` removes it, so unset and empty must mean the same
  thing. A test that probed with `unset = "<unset>"` passed on macOS and
  failed on the Windows runner (2026-12).
- **Rendering a test copy of learnr2 changes needs an install.** Quarto
  runs a tutorial’s R chunks in its own R process, which loads the
  *installed* learnr2, not a `load_all()` copy, so a render from a
  `load_all()` session still embeds the old `quiz.js`. Install the
  working tree into a scratch library (`R CMD INSTALL -l <dir> .`) and
  render with `R_LIBS=<dir>`, into a fresh output directory.
- **Pasted screenshots are shrunk** (2026-10), in `compressImage()`: at
  most 1600x4000 px, white background, WebP (JPEG where the canvas can’t
  encode WebP, detected from the data URL), stepping quality then size
  down to fit ~450 KB. They used to be stored as full-size PNG, up to 3
  MB each against a ~5 MB localStorage shared by the whole *site* (all
  of `127.0.0.1:7446`, all of `ppbds.github.io`). Input cap is 20 MB.
- **Failed saves are loud.** `saveState()` returns `false` and
  `reportStorageFailure()` shows a sticky page warning (full vs blocked
  storage); a reflection or
  [`student_info()`](https://ppbds.github.io/learnr2/reference/student_info.md)
  whose submit couldn’t be stored stays open rather than locking.
  Previously failures were swallowed, so a full storage meant an answer
  looked submitted but was missing from the download. Tests stub
  `Storage.prototype.setItem` to throw `QuotaExceededError`.
- **Image-paste answers.** Once an image is pasted, the textarea hides
  and typed text is not saved (`value` is `""`). A user reported the
  visible empty textarea above a pasted image as a second box to fill
  in. Don’t bring it back. `question(allow_text = FALSE)` (payload
  `allowText`) goes further: no text box at all, and Submit is refused
  without an image. Primer’s Getting Started screenshot questions use
  it, because a typed answer there proves nothing. `quiz.js` treats only
  an explicit `allowText: false` as image-only, so older payloads keep
  the text box.
- **The paste hint names the reader’s screenshot shortcut** (2026-12).
  `pasteHint()` puts `screenshot_how_<platform>` ahead of the paste
  hint, with `screenshotPlatform()` returning `mac`, `windows`,
  `chromeos` or null. Taking the screenshot is the one step that differs
  by system, and every tutorial had to spell out all three shortcuts in
  prose. Null (Linux, where desktops differ, and phones) leaves the hint
  as it was, so don’t guess a shortcut there. The paste strings take
  `{key}` from `pasteKey()`: `Cmd+V` on anything Apple, `Ctrl+V`
  elsewhere. A capture button (`getDisplayMedia()`) was considered and
  left out: macOS needs a Screen Recording permission and a browser
  restart, harder for a beginner than the shortcut. Tests pin the
  platform with `pretendPlatform()`, since the hint otherwise depends on
  the machine running them.
- **Voice answers** (2026-11):
  `question(allow_audio = TRUE, max_seconds =)`, `buildAudioRecorder()`
  in `quiz.js`. The browser’s MediaRecorder, Opus in WebM at 24 kbps
  (about 3 KB/s), stored as a `data:audio/` URL in `saved.audio` and
  handled everywhere exactly as `saved.image` is: the reflection
  builder’s `media` is whichever box the question has, so Edit Answer,
  the download, `restoredState()` and `restore_entries()` each needed
  one branch. One screenshot or one recording per question, never both.
  Chrome and Edge are the browsers we test; current Firefox and Safari
  record WebM/Opus too (a Safari 26 download proved it, 2026-11, after
  the docs had said Safari couldn’t), so the docs name Chrome and Edge
  as the recommendation, not a requirement. `audioRecordingSupported()`
  decides at load, giving a note in place of the Record button and, when
  the page has any voice question, a page-top notice
  (`noteUnsupportedAudio()`), so the requirement never depends on the
  author’s prose. There is deliberately no
  [`check_tutorial()`](https://ppbds.github.io/learnr2/reference/check_tutorial.md)
  check that greps the introduction for “Chrome”: a wording check
  misfires the way the title smoke test did. MediaRecorder’s WebM
  carries no duration, so `seconds` is saved beside the data URL and
  shown as “Recorded: m:ss”.
  [`check_tutorial()`](https://ppbds.github.io/learnr2/reference/check_tutorial.md)’s
  `audio` warning sums `max_seconds` (default 120, cap 300) against ten
  minutes, for the 5 MB site storage.
  [`extract_submission_media()`](https://ppbds.github.io/learnr2/reference/extract_submission_media.md)
  is the grader’s way out of the data URLs. Its file names are built
  from the student’s file, so the id and the mime type are both
  sanitised (`media_file_stem()`, `media_file_ext()`): an id of `../../`
  with type `image/rprofile` once wrote `.rprofile` into the directory
  two above `dir` (2026-12). Anything a grader’s function reads from a
  submission is untrusted input.
- **Exercise code is saved by position unless the cell sets `id`**
  (2026-12). quarto-live keys a persisted editor as `editor-<url>#<id>`,
  and `webr-exercise.ojs` defaults `id` to `webr-<N>-contents`, N being
  the cell’s position, with the cell’s own options laid over it. Adding
  a [webr](https://github.com/cardiomoon/webr) cell to a published
  tutorial therefore shifted every later exercise’s saved code.
  [`check_tutorial()`](https://ppbds.github.io/learnr2/reference/check_tutorial.md)’s
  `ids` warning asks for `#| id:` on every persisted exercise; the
  download and both loaders already read `attr.id`. Confirmed in the
  bundled template and by the `exercise-kinds` fixture, not in a browser
  against booted WebR.
- **An empty box is not an answer** (2026-12). Text and reflection
  questions refuse an empty or whitespace-only submit
  (`t("answer_required")`), as choice questions refuse no selection. A
  stray click used to lock a reflection for good. A `""` answer can
  still arrive from a loaded file.
- **Storage keys strip the URL hash** (`pageUrl` at the top of
  `quiz.js`). TOC clicks change the hash, and reading `location.href`
  fresh made Start Over and the download miss saved answers.
- **`window.confirm()` is never used.** VS Code’s Simple Browser
  silently resolves it to `false`, which made Start Over look dead. Use
  the in-page `<dialog>` (`showConfirmDialog()`).

## Serving: `run_tutorial()` and `probe_server()`

- **The served root must not 404.** In a codespace, the port
  notification opens `/`, which held only `<package>/<name>/`
  subdirectories: a bare 404, while the server was fine.
  `write_root_index()` now writes a root page that forwards to the
  tutorial just launched and lists the rest. General rule: anything
  serving a directory on a port must answer `/` with something that
  reaches the content. Its links are relative (`pkg/name/`, not
  `/pkg/name/`), so the page also works behind a proxy that serves the
  port under a path prefix (2026-12).
- **Codespaces addresses.** `public_tutorial_url()` builds the forwarded
  `https://<codespace>-<port>.<domain>/` address from `CODESPACE_NAME`
  and `GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN`, but
  `open_in_browser()` always opens the *local* address: VS Code forwards
  the port as part of opening a localhost link, while opening the
  forwarded address first hit the proxy before forwarding and showed
  a 404. It honours a `BROWSER` env var ahead of R’s `browser` option,
  which is `xdg-open` with nothing to open in a container.
- **`prerender_tutorials(workers =)` forks** (2026-12), in
  `render_each()`. A Docker image build spent 391 of its 720 seconds
  rendering 55 tutorials one at a time. Workers are
  [`parallel::mclapply()`](https://rdrr.io/r/parallel/mclapply.html)
  forks, not a cluster of fresh sessions, so options, the environment
  and a `load_all()` package come along for free; Windows cannot fork
  and renders serially with a message. Safe because each render stays
  inside its own `root/<package>/<name>/` and its own process, so
  `with_tutorial_env()`’s variables cannot cross. The one shared thing
  was `dir_fingerprint()`’s temporary file: forks share
  [`tempdir()`](https://rdrr.io/r/base/tempfile.html) and the state
  [`tempfile()`](https://rdrr.io/r/base/tempfile.html) names come from,
  so its name carries the pid. Checked on 15 real tutorials: 56 s
  serially, 19 s with four workers, same 759 files, every page naming
  its own tutorial. Failures are collected and reported together, in
  serial mode too. Unit tests list three fake tutorials
  (`local_three_tutorials()`), because learnr2 ships one and one
  tutorial never forks.
- **Never infer network state from error wording.** `probe_server()`
  once grepped a [`url()`](https://rdrr.io/r/base/connections.html)
  error for “refused” to mean “port free”; on Windows the wording
  differs and
  [`run_tutorial()`](https://ppbds.github.io/learnr2/reference/run_tutorial.md)
  refused to start. `port_listening()` is now a plain
  [`socketConnection()`](https://rdrr.io/r/base/connections.html)
  connect.
- **httpuv closes listeners asynchronously.** After `stopServer()` a
  port briefly still accepts connections that nothing answers, long
  enough on Windows to be misread as “something else holds the port”.
  `probe_server()` re-checks that verdict (`attempts`, `wait`), and
  tests use `free_port()` (in `tests/testthat/helper-stubs.R`), never
  [`httpuv::randomPort()`](https://rstudio.github.io/httpuv/reference/randomPort.html)
  directly. Found from the actual CI job log
  (`gh api repos/PPBDS/learnr2/actions/jobs/<id>/logs`) after a first
  fix based on guessing; get the log before fixing.

## Test suite

Two layers, both in CI (`R-CMD-check.yaml`, `js-tests.yaml`).

**R, `tests/testthat/` (edition 3).** One `test-*.R` per `R/*.R` file,
same name (`test-run_tutorial.R` for `R/run_tutorial.R`, and so on).
Stubs shared across files live in `helper-stubs.R`:
`local_stub_quarto()`, `local_stub_serving()`,
`local_dev_tutorial_package()`, `free_port()`.

- Every exported function and internal helper has a test; call internals
  as `learnr2:::helper()`. Coverage (`covr::package_coverage()`) is
  about 99%; what is left is error branches that need a broken install.
- Heavy calls are mocked with `local_mocked_bindings()`: `quarto`,
  `httpuv`, `utils`, plus learnr2’s own seams `probe_server()`,
  `open_in_browser()` and `block_serving()`. No test boots WebR, opens a
  browser, or hits the network.
- **One test serves for real**: the “served root, against a real httpuv
  server” block fetches `/` from a live httpuv server, because stubs can
  only show that `index.html` was written. It fails if
  `write_root_index()` is removed.
- **One test renders for real**: the last test in
  `test-render-tutorials.R` runs
  [`check_tutorial()`](https://ppbds.github.io/learnr2/reference/check_tutorial.md)
  and
  [`render_tutorials()`](https://ppbds.github.io/learnr2/reference/render_tutorials.md)
  over every bundled tutorial with real Quarto (`skip_on_cran()`,
  skipped without Quarto). `hello-learnr2` is checked with
  `skip = c("echo", "minutes", "fences", "mentions")`, since the tour
  shows its widget source, has no minutes question, shows a bare code
  block on purpose and talks about learnr. The same skip list is in
  `tools/render_tutorials_for_pages.R`; keep the two in step.
- **[`check_tutorials()`](https://ppbds.github.io/learnr2/reference/check_tutorials.md)
  is the content-package entry point** (2026-11). It lists a package’s
  tutorials itself
  ([`available_tutorials()`](https://ppbds.github.io/learnr2/reference/available_tutorials.md),
  so a `load_all()` checkout is read from source), runs
  [`check_tutorial()`](https://ppbds.github.io/learnr2/reference/check_tutorial.md),
  renders each with
  [`render_tutorials()`](https://ppbds.github.io/learnr2/reference/render_tutorials.md)
  and decodes the rendered page’s download payload to confirm it names
  the package, version and tutorial (`check_download_header()`). Content
  packages used to hand-roll the three-line equivalent; their tests now
  make one call. Its tests mock
  [`available_tutorials()`](https://ppbds.github.io/learnr2/reference/available_tutorials.md)
  and
  [`quarto::quarto_render()`](https://quarto-dev.github.io/quarto-r/reference/quarto_render.html),
  never rendering.
- **[`check_tutorial()`](https://ppbds.github.io/learnr2/reference/check_tutorial.md)
  has two severities** (2026-10). `warning_checks` (`fences`,
  `mentions`, `yaml`, `audio`, `ids`, `language`) report as one
  [`warning()`](https://rdrr.io/r/base/warning.html), everything else as
  [`stop()`](https://rdrr.io/r/base/stop.html). Content packages’ tests
  call `expect_no_error(check_tutorial(paths))`, so a style check that
  errored would have broken their CI the day it shipped; a warning shows
  up in their test output without failing it. Keep new style checks
  warning-level and new correctness checks error-level.
- **`withr` is in Suggests**, and every test file using it starts with
  `testthat::skip_if_not_installed("withr")` for CRAN’s no-Suggests
  check. Moving it to Imports instead gave a NOTE (“not imported from”),
  because no package code uses it.
- Deliberately untested:
  [`live_extension_dir()`](https://ppbds.github.io/learnr2/reference/live_extension_dir.md)’s
  missing-package branch (needs a broken install).

**JS, `tests/js/` (Playwright).** `quiz.js` is covered end to end:
`quiz.spec.js` against a local fixture server (`server.js`,
`fixtures.js`), `audio.spec.js` for the voice recorder, and
`persistence.spec.js` across a real browser restart; `helpers.js` holds
the fingerprint helpers the specs share. Any fixture is also served as
`<name>-no-toc`, without a sidebar. The six image-paste tests fail in
local headless Chromium (clipboard) but pass in CI. `audio.spec.js` runs
on the full Chromium build (`channel: "chromium"`) with Chromium’s fake
microphone: Playwright’s default headless shell never answers
`getUserMedia()` (the promise hangs, no error), found when every
recording test timed out waiting for a player. Fixture payloads mirror
the R `payload <- list(...)` shapes by hand; when a payload field
changes, change `fixtures.js` too.

Run: `R -q -e 'devtools::test()'`, and
`cd tests/js && npx playwright test`.

## GitHub Pages and the smoke test

`.github/workflows/tutorials.yaml` renders every bundled tutorial with
`tools/render_tutorials_for_pages.R` and pushes `_site/tutorials/` to
the `tutorials/` path of `gh-pages`, the branch pkgdown also publishes
to. A tutorial lands at
`https://ppbds.github.io/learnr2/tutorials/<name>/<name>.html`. The
deploy action uses `clean: false`, so a tutorial removed from the
package stays on the site until deleted from `gh-pages` by hand.

`rsconnect` under `Config/Needs/website` in DESCRIPTION is not left
over: pkgdown’s tutorial discovery needs it, and the site build failed
without it (2026-07). The tutorials job runs one at a time
(`concurrency: group: tutorials-deploy`); pkgdown has its own group.

The `smoke-test` job then waits for the live page and runs
`tests/js/deployed-smoke.spec.js` against it: fill in known
[`student_info()`](https://ppbds.github.io/learnr2/reference/student_info.md)
values and two answers, download, and assert exactly those come back. It
avoids [webr](https://github.com/cardiomoon/webr) cells so WebR’s boot
time can’t make it flaky. It relies on `hello-learnr2` setting
`tutorial_options(require_submission = FALSE)`, since it clicks through
every Continue before answering.

- The wait loop greps the live page for `data-learnr2-question`, a
  structural marker. It used to grep for the title “Hello, learnr2” and
  failed for five minutes the day the title lost its comma, while the
  page was fine (2026-10-07). Smoke checks key on structure, never on
  prose.
- `playwright.smoke.config.js` includes the `html` reporter, so the
  failure artifact the workflow uploads actually exists. So does
  `playwright.config.js` (2026-12): `js-tests.yaml` uploads the same
  directory and had been uploading nothing.

Run locally: `cd tests/js && SMOKE_URL="<url>" npm run test:smoke`.

## CRAN

- **Bundled code.** quarto-live and the libraries compiled into its
  minified bundles are listed in `inst/COPYRIGHTS` (copyright holders,
  licenses, upstream URLs), referenced from the DESCRIPTION `Copyright`
  field, with a license table in `LICENSE.note`. Their authors are *not*
  in `Authors@R`: CRAN policy allows the `Copyright` field instead, and
  listing them would make them package authors. A check of the bundle
  (2026-10) found three undisclosed components (webR’s JavaScript
  client, ansi-to-html, entities): they had been missed because
  quarto-live lists them as build-time dependencies. When updating the
  extension, re-check what the bundles contain, not just
  `package.json`’s runtime dependencies. No GPL code may be bundled:
  webR’s GPL-3 worker and binaries are fetched from its CDN at view time
  and must stay that way.
- **Example timing.** CRAN’s check machines are several times slower
  than a laptop: rendering `hello-learnr2` took 1.7 s locally and about
  5 s on CRAN, which flags examples over 5 s on some machines and 10 s
  on others. Examples that render a full tutorial are wrapped in
  `if (interactive() && !is.null(quarto::quarto_path()))`. Only
  [`render_tutorials()`](https://ppbds.github.io/learnr2/reference/render_tutorials.md)’s
  example, which renders a minimal scaffold, runs on CRAN. Time examples
  on win-builder, not locally.
- **`\dontrun{}`** is used once, for the blocking server launch in
  [`run_tutorial()`](https://ppbds.github.io/learnr2/reference/run_tutorial.md).
  Keep `cran-comments.md` in step with any change to examples or bundled
  code: it has twice described things that were no longer true.
