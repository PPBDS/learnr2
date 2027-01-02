# Changelog

## learnr2 (development version)

- [`prerender_tutorials()`](https://ppbds.github.io/learnr2/reference/prerender_tutorials.md)
  gains `workers`, the number of tutorials to render at once, each in
  its own forked R process. Rendering was one at a time, about seven
  seconds a tutorial, which was most of a Docker image build with fifty
  tutorials in it. It also now tries every tutorial and reports all the
  failures together, where it used to stop at the first. `workers` is
  ignored on Windows. The directory a package’s tutorials share is made
  before the workers start: workers that each made it at the same moment
  failed with “permission denied”.
- The free-response text box is monospace, at the size of a code block,
  so a command and its output pasted from a terminal keeps its columns
  and fits about as many characters a line as an output block. Long
  lines still wrap.
- The screenshot box says how to take a screenshot on the reader’s own
  system: `Cmd+Ctrl+Shift+4` on a Mac, `Win+Shift+S` on Windows,
  `Ctrl+Shift+Show windows` on a Chromebook. It also names only the
  reader’s own paste key, `Cmd+V` or `Ctrl+V`, where it used to give
  both; the four strings that mention it now take a `{key}` placeholder.
  Three new interface strings, `screenshot_how_mac`,
  `screenshot_how_windows` and `screenshot_how_chromeos`, are translated
  in French and Spanish.
- [`student_info()`](https://ppbds.github.io/learnr2/reference/student_info.md)
  asks for a name and an email address by default; the ID field is no
  longer shown unless asked for. The instructor chooses the fields for a
  whole course with the environment variable `LEARNR2_STUDENT_INFO`
  (`name,email,id`), read when a tutorial is rendered, or with
  `options(learnr2.student_info = )` in a session that calls
  [`run_tutorial()`](https://ppbds.github.io/learnr2/reference/run_tutorial.md).
  An author can pin them with a bare vector of keys,
  `student_info(c("name", "email", "id"))`, keeping the translated
  labels.
- [`extract_submission_media()`](https://ppbds.github.io/learnr2/reference/extract_submission_media.md)
  writes every file directly inside `dir`. The file name came straight
  from the answer’s `id` in the student’s file, so an id such as
  `../../` wrote outside the directory; ids are now reduced to letters,
  digits, `_` and `-`, and repeated ids no longer overwrite each other.
- [`load_tutorial()`](https://ppbds.github.io/learnr2/reference/load_tutorial.md)
  replaces what the browser had saved for the tutorial, as its help said
  and as the Load Answers button does. It used to add to it, so loading
  one student’s file after another’s showed the first student’s answers
  wherever the second had left a question blank.
- A download from a page restored from a file records, in
  `loadedFrom$verified`, whether that file’s own fingerprint still
  matched when it was loaded, and
  [`check_submission()`](https://ppbds.github.io/learnr2/reference/check_submission.md)
  says when it did not. A file edited by hand, loaded and downloaded
  again used to come out with a valid fingerprint and no sign of the
  edit. Files downloaded before this change check as they always did.
- [`run_tutorial()`](https://ppbds.github.io/learnr2/reference/run_tutorial.md)’s
  render cache also records a fingerprint of learnr2’s own page files
  (its script, stylesheet and translations, and the bundled quarto-live
  extension), so reinstalling a changed learnr2 at the same version
  number re-renders instead of serving the old page. Every cached
  tutorial renders once more after this upgrade.
- [`check_tutorial()`](https://ppbds.github.io/learnr2/reference/check_tutorial.md)
  gains the warning-level `ids` check: every exercise with
  `persist: true` should set `#| id:` (the exercise name). Without it
  the student’s code is saved by the cell’s position, so adding a
  [webr](https://github.com/cardiomoon/webr) cell to a later version of
  a tutorial moved saved code onto the wrong exercise.
  [`create_tutorial()`](https://ppbds.github.io/learnr2/reference/create_tutorial.md)’s
  template and `hello-learnr2` set it.
- An empty text or reflection answer is refused with “Please type an
  answer before submitting.” It used to be accepted, which graded a text
  question wrong and locked a reflection for good on a stray click.
- The download `fingerprint` now also covers the `package`, `version`
  and `tutorial` the file names, so answers cannot be passed off as
  another tutorial’s.
  [`check_submission()`](https://ppbds.github.io/learnr2/reference/check_submission.md)
  still verifies files downloaded before this.
- Python (`{pyodide}`) exercises with `persist: true` are included in
  the download and restored by Load Answers, as R exercises are.
- Question ids start again for each document knit in one R session; a
  second render used to number its questions on from the first.
- The package now requires R 4.5.0. It said 4.0.0, which could not be
  met: fs and quarto, both imported, need R 4.1. With
  [`tools::sha256sum()`](https://rdrr.io/r/tools/sha256sum.html) always
  there,
  [`check_submission()`](https://ppbds.github.io/learnr2/reference/check_submission.md)
  no longer reports a fingerprint as `"unchecked"`.
- [`create_tutorial()`](https://ppbds.github.io/learnr2/reference/create_tutorial.md)
  writes a title containing `"` or `\` as valid YAML, and refuses a
  `name` that is a path rather than a file name.
- [`show_file()`](https://ppbds.github.io/learnr2/reference/show_file.md)
  no longer warns about a file with no final newline.
- [`check_submission()`](https://ppbds.github.io/learnr2/reference/check_submission.md)
  calls the source file’s device different only when both device ids are
  known.
- The page
  [`run_tutorial()`](https://ppbds.github.io/learnr2/reference/run_tutorial.md)
  serves at the root of its port links to the tutorials relatively, so
  it works behind a proxy that serves the port under a path prefix.
- A second click on Record while the browser is still asking for the
  microphone no longer opens a second stream that is never released.
- A widget whose payload cannot be decoded no longer stops the Continue
  buttons, the section reveal or the download for the rest of the page.
- The download errors and the note under a disabled Continue are
  announced by screen readers.
- Spanish translation of the interface (`lang: es`), contributed by
  [@ganthonyr19](https://github.com/ganthonyr19)
  ([\#9](https://github.com/PPBDS/learnr2/issues/9)).
- The vignette “Tutorials in the Age of AI” has moved out of the
  package, to `philosophy.md` in the making-tutorials repository
  <https://github.com/learnr2-tutorials/making-tutorials>, beside the
  guide built on it. How a tutorial should teach is not the package’s
  business. “Translating learnr Tutorials” remains the reference for the
  file format.

## learnr2 0.2.0

CRAN release: 2026-12-10

### Breaking changes

- learnr2 no longer depends on learnr.
  [`run_tutorial()`](https://ppbds.github.io/learnr2/reference/run_tutorial.md)
  stops on a classic `.Rmd` tutorial and names `learnr::run_tutorial()`
  instead, and `available_tutorials(type = "rmarkdown")` is an error.
  The `format` and `package_dependencies` columns are kept, now
  constant, so code written against the old shape still works.

### New features

- Every label and message learnr2 puts on a page follows Quarto’s
  `lang:` YAML key. English and French ship, a language with no
  translation falls back to English with a
  [`check_tutorial()`](https://ppbds.github.io/learnr2/reference/check_tutorial.md)
  warning, and `tutorial_options(language = ...)` rewords single
  strings.
- New
  [`check_submission()`](https://ppbds.github.io/learnr2/reference/check_submission.md)
  reads a downloaded answers file and reports when it was downloaded and
  by whom, how far the student got, whether its `fingerprint` still
  matches, and which earlier file it was restored from.
- New
  [`check_tutorials()`](https://ppbds.github.io/learnr2/reference/check_tutorials.md)
  checks, renders and verifies every tutorial in a package in one call,
  for a content package’s tests.
- New
  [`extract_submission_media()`](https://ppbds.github.io/learnr2/reference/extract_submission_media.md)
  writes the screenshots and voice recordings in a downloaded answers
  file out as `.webp`, `.jpg` and `.webm` files.
- New
  [`load_tutorial()`](https://ppbds.github.io/learnr2/reference/load_tutorial.md)
  reopens a tutorial from a downloaded answers file with every answer
  filled in. The in-page **Load Answers** button, or dropping the file
  on the page, does the same without R.
- [`question()`](https://ppbds.github.io/learnr2/reference/question.md)
  gains `allow_audio` and `max_seconds`: the student records a spoken
  answer in the browser, which is stored and downloaded like a pasted
  screenshot. Chrome and Edge are the tested browsers; a browser that
  cannot record is told so before the student starts.
- [`question()`](https://ppbds.github.io/learnr2/reference/question.md)
  gains `allow_text`. With `allow_image = TRUE` or `allow_audio = TRUE`,
  `allow_text = FALSE` removes the text box, and Submit is refused until
  an image is pasted or a recording made.

### Minor improvements and fixes

- Downloaded answers files now open with `package`, `version`,
  `tutorial`, `title` and `learnr2Version`, carry a `progress` field,
  and end with a tamper-evident `fingerprint` and the `loadedFrom`
  provenance of a file they were restored from.
- A **Download Answers** control beside Start Over downloads from
  anywhere in a tutorial, naming only the unanswered questions the
  student has reached, so a partial attempt can be handed in without
  revealing the rest.
- Feedback and notes are live regions, every input is labelled by its
  prompt, student-info fields announce required and invalid state,
  dialogs return focus to the button that opened them, and grey text
  meets WCAG AA contrast.
- Code blocks distinguish what to type (```` ```bash ````,
  ```` ```r ````, ```` ```default ````) from what to compare against
  (```` ```{.output} ````). A bare fence is boxed like a tagged one.
- rstudioapi and pkgdown are no longer in Suggests.
- [`check_tutorial()`](https://ppbds.github.io/learnr2/reference/check_tutorial.md)
  gains the `exercises`, `urls`, `audio` and `language` checks, and
  checks explicit `id =` values for clashes with chunk labels and
  reserved ids.
- `question(allow_image = TRUE)` now lets a submitted screenshot be
  replaced through an **Edit Answer** button, scales pasted images and
  stores them as WebP (JPEG where the browser cannot write WebP), and
  reports a save that fails for lack of storage instead of swallowing
  it.

## learnr2 0.1.3

CRAN release: 2026-10-20

- [`student_info()`](https://ppbds.github.io/learnr2/reference/student_info.md)
  and `type = "reflection_editable"` questions now have a clear
  Edit/Submit cycle: Submit locks the fields behind an **Edit** button,
  and Edit reopens them with a note that changes are not saved until the
  next Submit. Previously the fields stayed open after Submit and Edit
  silently resaved. The download reports only submitted answers and is
  blocked until every
  [`student_info()`](https://ppbds.github.io/learnr2/reference/student_info.md)
  form is submitted, so a student who filled in their details without
  pressing Submit must now press it before downloading.
- A Continue button no longer appears directly under a section heading.
  A subsection that starts right after its parent’s heading, as every
  tutorial.helpers topic does with `## Title` then `###`, is revealed
  with the heading.
- Links that leave a tutorial page open in a new tab, so following one
  never makes the tutorial disappear.

## learnr2 0.1.2

### Breaking changes

- `tutorial_options(require_submission = TRUE)`, the new default,
  disables the Continue button at the end of a section until every
  [`question()`](https://ppbds.github.io/learnr2/reference/question.md)
  and
  [`student_info()`](https://ppbds.github.io/learnr2/reference/student_info.md)
  form above it has been submitted. Readers of existing tutorials must
  now submit every question in a section before continuing; reference
  material can opt out with `require_submission = FALSE`.
- `tutorial_options(allow_skip = FALSE)`, the new default, dims the
  table of contents entries for sections the reader has not reached and
  makes them inert until each section is unlocked. Every existing
  tutorial now locks its sidebar; `allow_skip = TRUE` restores the old
  unlock-and-jump.
- [`run_tutorial()`](https://ppbds.github.io/learnr2/reference/run_tutorial.md)
  serves every tutorial at its own stable address,
  `http://127.0.0.1:7446/<package>/<name>/`. Answers saved under the old
  shared root address are not carried over.
- [`create_tutorial()`](https://ppbds.github.io/learnr2/reference/create_tutorial.md)
  and
  [`add_live_extension()`](https://ppbds.github.io/learnr2/reference/add_live_extension.md)
  now require `dir`, so neither writes anywhere the caller did not name.
  Pass `dir = "."` for the old behaviour.

### New features

- New
  [`tutorial_options()`](https://ppbds.github.io/learnr2/reference/tutorial_options.md)
  holds the settings that apply to a whole tutorial page, starting with
  `allow_skip` and `require_submission`. Call it once, in an
  `echo: false` chunk;
  [`check_tutorial()`](https://ppbds.github.io/learnr2/reference/check_tutorial.md)
  treats such a chunk as a widget chunk.
- New
  [`render_tutorials()`](https://ppbds.github.io/learnr2/reference/render_tutorials.md)
  and
  [`check_tutorial()`](https://ppbds.github.io/learnr2/reference/check_tutorial.md),
  learnr2’s counterparts of tutorial.helpers’ `knit_tutorials()` and
  `check_tutorial_defaults()`, let a content package test its tutorials.
  [`render_tutorials()`](https://ppbds.github.io/learnr2/reference/render_tutorials.md)
  copies each tutorial to a work directory, adds the quarto-live
  extension, renders it and errors naming any tutorial that fails.
  [`check_tutorial()`](https://ppbds.github.io/learnr2/reference/check_tutorial.md)
  catches the authoring mistakes a successful render does not: a missing
  `#| label:`, `echo: false` or `persist: true`, a graded exercise
  without a `solution: true` cell, a
  [webr](https://github.com/cardiomoon/webr) package missing from
  `webr: packages:`, and missing boilerplate.
  [`run_tutorial()`](https://ppbds.github.io/learnr2/reference/run_tutorial.md)
  and the package’s GitHub Pages build render through
  [`render_tutorials()`](https://ppbds.github.io/learnr2/reference/render_tutorials.md),
  and learnr2’s own tests render every bundled tutorial for real.
- New
  [`show_file()`](https://ppbds.github.io/learnr2/reference/show_file.md),
  ported from tutorial.helpers with its tests, prints all or part of a
  text file, the rows matching a pattern, its code chunks or its YAML
  header. The default `chunk = "auto"` shows the last code chunk of a
  file that has chunks and the whole file otherwise, and
  `chunk = "<label>"` shows the chunk with that label.
- New
  [`prerender_tutorials()`](https://ppbds.github.io/learnr2/reference/prerender_tutorials.md)
  fills the render cache for every installed tutorial ahead of time, for
  container images and other environment builds.
- [`available_tutorials()`](https://ppbds.github.io/learnr2/reference/available_tutorials.md)
  gains a `path` column, the installed `.qmd` or `.Rmd` file, and a
  `package_dependencies` column, the R packages each tutorial needs
  installed locally.
- [`available_tutorials()`](https://ppbds.github.io/learnr2/reference/available_tutorials.md)
  and
  [`run_tutorial()`](https://ppbds.github.io/learnr2/reference/run_tutorial.md)
  now see a package loaded from its source tree with
  [`pkgload::load_all()`](https://pkgload.r-lib.org/reference/load_all.html),
  so a content package’s own `devtools::test()` finds its tutorials
  instead of a stale installed copy.
- [`run_tutorial()`](https://ppbds.github.io/learnr2/reference/run_tutorial.md)
  now caches renders. A tutorial is rendered once into
  `output_dir/<package>/<name>/` with a stamp of the learnr2 version and
  a fingerprint of its files, and served from the cache while both still
  match; `refresh = TRUE` forces a clean re-render.
- [`run_tutorial()`](https://ppbds.github.io/learnr2/reference/run_tutorial.md)
  now runs classic learnr tutorials too, handing an `.Rmd` with
  `runtime: shiny_prerendered` to `learnr::run_tutorial()`, so a tool
  such as the R Tutorials VS Code extension can run both kinds through
  learnr2. learnr is only Suggested. `open = FALSE` is an error for such
  a tutorial, which has no render-only mode.
- [`run_tutorial()`](https://ppbds.github.io/learnr2/reference/run_tutorial.md)
  now works from GitHub Codespaces and other containers that forward
  ports. The served root answers `/` with a page that forwards to the
  tutorial just launched and lists the rest, the forwarded
  `https://<codespace>-7446.app.github.dev/` address is printed inside a
  codespace, and a `BROWSER` environment variable is honoured ahead of
  R’s `browser` option.

### Minor improvements and fixes

- The Start Over button no longer depends on the table-of-contents
  sidebar. It sits at the bottom of the sidebar when one is showing and
  otherwise at the top of the tutorial, directly under the title, so
  `toc: false` tutorials and phone-width screens have one too.
- The `getting-started` and `intro-vectors` tutorials are no longer
  bundled. `hello-learnr2` is the one bundled tutorial and gains a
  “Layout options” section; `getting-started` lives on in
  primer.tutorials.
- The package declares `Depends: R (>= 4.0.0)`, which
  [`tools::R_user_dir()`](https://rdrr.io/r/tools/userdir.html)
  requires.
- [`available_tutorials()`](https://ppbds.github.io/learnr2/reference/available_tutorials.md)
  with no `package` now finds packages by listing the libraries on
  [`.libPaths()`](https://rdrr.io/r/base/libPaths.html) for a
  `tutorials/` directory instead of calling
  [`utils::installed.packages()`](https://rdrr.io/r/utils/installed.packages.html).
- [`run_tutorial()`](https://ppbds.github.io/learnr2/reference/run_tutorial.md)
  always serves on port 7446 (`options(learnr2.port = )` overrides) and
  never falls back to a random port. A second call reuses a running
  learnr2 server, and a port held by anything else is an error rather
  than a silent move to an address with no saved answers.

## learnr2 0.1.1

- [`question()`](https://ppbds.github.io/learnr2/reference/question.md)
  gains `show_text`. `show_text = FALSE` keeps the prompt out of the
  widget box when it is already written on the page above; the prompt
  stays in the saved data and is still read by screen readers.
- Printing a
  [`question()`](https://ppbds.github.io/learnr2/reference/question.md),
  [`quiz()`](https://ppbds.github.io/learnr2/reference/quiz.md),
  [`student_info()`](https://ppbds.github.io/learnr2/reference/student_info.md)
  or
  [`download_answers_button()`](https://ppbds.github.io/learnr2/reference/download_answers_button.md)
  at the console opens a browser preview only in an interactive session;
  a non-interactive print emits the HTML source.

## learnr2 0.0.0

We hope to replace both **learnr** and **tutorial.helpers** with
**learnr2**. There is no reason to have two packages, or to not have
**learnr2** do everything we want a tutorial package to do.

Create interactive R tutorials that run entirely in the browser using
‘Quarto’ and ‘WebR’ via the ‘quarto-live’ extension.
