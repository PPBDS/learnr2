#' Define an answer choice for a quiz question
#'
#' @param text The answer text shown to the reader. For `type = "text"`
#'   questions (see [question()]), this is instead one acceptable response
#'   that the reader's typed input is compared against. For `"reflection"`
#'   and `"reflection_editable"` questions, the `text` of every `correct`
#'   answer is shown to the reader as the model answer -- it is not compared
#'   against anything.
#' @param correct Is this a correct answer? Defaults to `FALSE`. For
#'   `"reflection"`/`"reflection_editable"` questions, this instead marks
#'   `text` as one of the model answers to reveal.
#' @param message Optional feedback shown when the reader picks (or types)
#'   this specific answer. Unused for `"reflection"`/`"reflection_editable"`
#'   questions.
#'
#' @return A `learnr2_answer` object for use inside [question()].
#' @export
#' @examples
#' answer("4", correct = TRUE)
#' answer("3", message = "Close, but check your arithmetic.")
answer <- function(text, correct = FALSE, message = NULL) {
  if (missing(text) || !is.character(text) || length(text) != 1 || is.na(text)) {
    stop("`text` must be a single string.", call. = FALSE)
  }
  structure(
    list(text = text, correct = isTRUE(correct), message = message),
    class = "learnr2_answer"
  )
}

#' @export
print.learnr2_answer <- function(x, ...) {
  flag <- if (x$correct) " [correct]" else ""
  cat("<answer: \"", x$text, "\"", flag, ">\n", sep = "")
  invisible(x)
}

#' Create a quiz question
#'
#' A learnr-style quiz question, rendered as a small self-contained,
#' client-side interactive widget --- no Shiny or R server required. Supports
#' single-choice ("radio"), multiple-choice ("checkbox"), and free-text
#' questions, graded entirely in the reader's browser.
#'
#' @param text Question prompt.
#' @param ... One or more [answer()] objects. Optional for
#'   `"reflection"`/`"reflection_editable"` questions (see `type`); required,
#'   with at least one marked `correct`, for every other type.
#' @param type Question type. `"auto"` (the default) picks `"single"` when
#'   exactly one answer is marked `correct`, and `"multiple"` otherwise.
#'   Other types:
#'   * `"text"` -- a free-text question, graded by comparing (trimmed,
#'     whitespace-collapsed, case-insensitive) the reader's response against
#'     the [answer()] text(s).
#'   * `"reflection"` -- an ungraded free-response question. After
#'     submitting, the reader sees the model answer (the `correct`
#'     [answer()] text(s)) and their own response is locked. If no `answer()`
#'     is marked `correct` -- including passing none at all, as for a
#'     "paste the command and its output" question with no model answer to
#'     show -- nothing is revealed; the reader's response is still saved and
#'     locked exactly the same.
#'   * `"reflection_editable"` -- like `"reflection"`, but a submitted
#'     response can be reopened. Submit locks it behind an "Edit" button;
#'     Edit reopens it, with a note that the change isn't saved until the
#'     next Submit. The saved answer is always the last submitted one.
#'     Meant for answers with nothing to copy: a question whose answer is
#'     a URL of the reader's own (see [check_tutorial()]'s `urls` check),
#'     or a minutes-spent
#'     count: an ordinary `"reflection"` stays locked for good, so a reader
#'     can't reopen it and paste in the model answer they were just shown.
#' @param correct Message shown when the reader answers correctly. `NULL`,
#'   the default, means the page language's "Correct!" (see "Language"
#'   below). Unused for `"reflection"`/`"reflection_editable"` questions.
#' @param incorrect Message shown when the reader answers incorrectly.
#'   `NULL`, the default, means the page language's "Incorrect.". Unused
#'   for `"reflection"`/`"reflection_editable"` questions.
#' @param allow_retry Allow the reader to try again after an incorrect
#'   answer? Defaults to `FALSE`. Unused for
#'   `"reflection"`/`"reflection_editable"` questions.
#' @param random_answer_order Shuffle answer order each time the page loads?
#'   Defaults to `FALSE`. Only applies to `"single"`/`"multiple"` questions.
#' @param submit_button,try_again_button Button labels. `NULL`, the
#'   default, means the page language's "Submit Answer" and "Try Again".
#' @param edit_button Button label shown while a submitted
#'   `"reflection_editable"` question, or a `"reflection"` question with
#'   `allow_image = TRUE` or `allow_audio = TRUE`, is locked; clicking it
#'   reopens the answer for editing (only the image or the recording, for
#'   the latter two). `NULL`, the default, means the page language's
#'   "Edit Answer". Ignored otherwise.
#' @param id Stable identifier for this question: it keys the reader's saved
#'   answer (see "Progress persistence" below) and is the `id` the question
#'   appears under in a [download_answers_button()] submission. Defaults to
#'   the label of the `{r}` chunk the `question()` call sits in --- which,
#'   following `tutorial.helpers`' `section-header-N` chunk-naming
#'   convention, is already a unique, readable identifier (`## Quiz
#'   questions` -> `quiz-questions-1`, `quiz-questions-2`, ...). Falls back
#'   to a slug of `text` when there is no usable chunk label, e.g. when
#'   printing a `question()` at the console. Pass `id` explicitly to pin it
#'   regardless of where the call sits.
#' @param allow_image For `"reflection"`/`"reflection_editable"` questions,
#'   let the reader paste an image (e.g. a screenshot) from their clipboard
#'   as their answer -- not a file upload, just Ctrl+V/Cmd+V into the
#'   question. Defaults to `FALSE`. Ignored for other question types.
#'   Accepts PNG, JPEG, GIF, WebP, or BMP, up to 20MB, since the clipboard
#'   format varies by platform. Before it is stored, the image is scaled to
#'   at most 1600 pixels wide and re-encoded as WebP (JPEG in browsers that
#'   can't write WebP, such as Safari), dropping quality or size further if
#'   needed to stay under about 450KB. That keeps screenshots from filling
#'   the browser's storage, which is about 5MB for a whole site. If a save
#'   fails anyway, the page says so and the answer stays unsubmitted. A
#'   submitted `"reflection"` question with `allow_image = TRUE` gets an
#'   `edit_button` ("Edit Answer"), which reopens only the image box so the reader
#'   can swap in a different screenshot; the question counts as unsubmitted
#'   until the new image is submitted. The text box stays locked.
#' @param allow_audio For `"reflection"`/`"reflection_editable"` questions,
#'   let the reader record their voice, in the browser, as their answer.
#'   Defaults to `FALSE`. **Recording works in Chrome and Edge**; tell
#'   students who will meet a voice question to open the tutorial in one of
#'   them. (Recording uses the browser's `MediaRecorder` with the Opus codec
#'   in WebM. Chrome and Edge are what we test; current Firefox and Safari
#'   record it too, and the page checks before offering Record, so an older
#'   browser gets a note instead.) In a browser that cannot record,
#'   the question shows a note saying which browsers can, and a notice at
#'   the top of the page says so before the reader starts; the Load Answers
#'   button lets them carry a download into the right browser. The widget
#'   has Record, Stop and Record again buttons, a timer, and a player for
#'   what was recorded; the microphone is asked for on the first Record and
#'   released at Stop. The recording is stored like a pasted screenshot, as
#'   a data URL in the browser's storage and in the download file (about
#'   3KB per second: two minutes is roughly 360KB of the browser's 5MB for
#'   the whole site). A submitted voice question gets an `edit_button`
#'   ("Edit Answer") that reopens only the recorder, as a screenshot
#'   question's reopens only the image box. Cannot be combined with
#'   `allow_image`. Ignored for other question types.
#' @param max_seconds With `allow_audio = TRUE`, the longest recording
#'   allowed, in seconds; recording stops by itself at this point. Defaults
#'   to `120`, at most `300`. `check_tutorial()`'s `audio` check warns when
#'   a tutorial's voice questions add up to more than ten minutes.
#' @param allow_text With `allow_image = TRUE` or `allow_audio = TRUE`, also
#'   offer a text box for a typed answer? Defaults to `TRUE`. Set it to
#'   `FALSE` for a screenshot-only or voice-only question: no text box is
#'   shown, and Submit is refused until an image is pasted or a recording
#'   made. Ignored when neither `allow_image` nor `allow_audio` is `TRUE`.
#' @param show_text Show `text` as the question's prompt inside the widget?
#'   Defaults to `TRUE`. Set it to `FALSE` when the prompt is written as
#'   ordinary text on the page, just above the question, and should not be
#'   repeated inside the box. `text` is still required: it is kept (and read
#'   by screen readers, via visually hidden text) and is what the reader is
#'   reminded of if they try to download their answers without submitting
#'   this question.
#' @param validate Client-side format check applied before the reader can
#'   submit a `"text"`, `"reflection"`, or `"reflection_editable"` answer.
#'   `"none"` (the default) accepts anything. `"integer"` requires the typed
#'   response to be a whole number (optionally signed, e.g. `-3`) -- useful
#'   for a question like "how many minutes did this take?" where any honest
#'   number is fine, but free-form prose is not; see the
#'   `"reflection_editable"` example below. A pasted image (`allow_image`)
#'   or a recording (`allow_audio`) is not validated. Ignored (forced to `"none"`) for
#'   `"single"`/`"multiple"` questions.
#'
#' @return A `learnr2_question` object. Printed as an interactive HTML
#'   widget in a rendered Quarto document; at the console it opens a browser
#'   preview in an interactive session and prints the HTML source otherwise.
#'
#' @section Language:
#' Every label and message learnr2 itself puts on the page -- these
#' buttons, "Continue", "Start Over", the feedback and notes -- follows the
#' document's language, Quarto's `lang:` YAML key (`lang: fr`), which also
#' translates Quarto's own table of contents and code-copy tooltip. A label
#' passed explicitly to this function is used as given, in any language.
#' learnr2 ships English, French and Spanish; a `lang:` with no translation falls
#' back to English, and `check_tutorial()` says so. To reword single
#' strings, or to see the list of them, see [tutorial_options()]; to add a
#' language, see the "Language" section of `vignette("translating")`.
#'
#' @section Progress persistence:
#' Once a reader submits an answer, it is saved in the browser's
#' `localStorage` (keyed by page URL and `id`) and restored on the next
#' visit. Because the default `id` is the enclosing `{r}` chunk's label,
#' renaming that chunk (or moving the question into a different one) resets
#' any saved answers for it --- but editing only the question's wording
#' does not. Pass `id` explicitly to pin it.
#'
#' `localStorage` is written straight to disk, not held only in memory, so
#' this survives closing and reopening the browser, and restarting the
#' computer -- confirmed with automated tests
#' (`tests/js/persistence.spec.js`) that fully quit and relaunch a real
#' browser against the same profile, for both a `file://` tutorial and one
#' served over HTTP. Two things it does *not* survive, by browser design
#' rather than anything learnr2 controls: private/incognito windows (their
#' storage is wiped when the window closes) and the exact page URL changing
#' -- a tutorial opened from a different server, port or path starts fresh.
#' That is why [run_tutorial()] always serves on one fixed port and gives
#' every tutorial its own stable path, `/<package>/<name>/`: the address,
#' and so the saved answers, are the same on every launch, and no two
#' tutorials share them.
#'
#' Every page also gets a "Start Over" button (nothing to opt into -- it's
#' added by the same JavaScript that renders [question()]/[student_info()]).
#' It sits at the bottom of Quarto's TOC sidebar when the page shows one,
#' and otherwise -- a tutorial rendered with `toc: false`, or any tutorial
#' on a screen too narrow for Quarto to show the sidebar -- at the top of
#' the tutorial, directly under the title, before the first section.
#' Clicking it, after a confirmation prompt, clears every `question()`/
#' [student_info()] answer *and* every `{webr}` exercise's persisted code
#' (`persist: true`) for this page on this device, then reloads -- a clean
#' slate, without needing to know that both live under different
#' `localStorage` key prefixes. It deliberately leaves alone the random
#' per-device id [download_answers_button()] embeds in a submission's
#' metadata, since that identifies this browser across every tutorial and
#' visit, not this one tutorial's progress.
#'

#' @export
#' @examples
#' question(
#'   "What is 6 times 7?",
#'   answer("42", correct = TRUE),
#'   answer("36"),
#'   answer("48"),
#'   allow_retry = TRUE
#' )
#'
#' # No answer() at all -- a genuinely open-ended prompt with nothing to
#' # reveal after the reader submits.
#' question(
#'   "How many minutes, approximately, did this take?",
#'   type = "reflection_editable",
#'   validate = "integer"
#' )
#'
#' # A voice-only question: Chrome or Edge, up to one minute.
#' question(
#'   "In a sentence or two, say what a p-value is.",
#'   type = "reflection",
#'   allow_audio = TRUE,
#'   allow_text = FALSE,
#'   max_seconds = 60
#' )
question <- function(text,
                      ...,
                      type = c(
                        "auto", "single", "multiple", "text",
                        "reflection", "reflection_editable"
                      ),
                      correct = NULL,
                      incorrect = NULL,
                      allow_retry = FALSE,
                      random_answer_order = FALSE,
                      submit_button = NULL,
                      try_again_button = NULL,
                      edit_button = NULL,
                      id = NULL,
                      allow_image = FALSE,
                      allow_audio = FALSE,
                      max_seconds = 120,
                      allow_text = TRUE,
                      show_text = TRUE,
                      validate = c("none", "integer")) {
  type <- match.arg(type)
  validate <- match.arg(validate)

  check_label(id, "id")

  if (missing(text) || !is.character(text) || length(text) != 1) {
    stop("`text` must be a single string.", call. = FALSE)
  }

  for (arg in c("correct", "incorrect", "submit_button", "try_again_button", "edit_button")) {
    check_label(get(arg), arg)
  }

  answers <- list(...)
  is_answer <- vapply(answers, inherits, logical(1), "learnr2_answer")
  if (!all(is_answer)) {
    stop("All elements of `...` must be created with `answer()`.", call. = FALSE)
  }

  # Every other type needs a correct answer() to grade against; a
  # reflection question isn't graded at all, so it's the one type allowed
  # no answer()s, or none marked correct -- that's simply a reflection with
  # no model answer to reveal after the reader submits (see quiz.js's
  # buildReflectionQuestion(), which skips rendering the "Model answer:"
  # box entirely in that case rather than showing it empty).
  is_reflection_type <- type %in% c("reflection", "reflection_editable")

  if (length(answers) == 0 && !is_reflection_type) {
    stop("`question()` requires at least one `answer()`.", call. = FALSE)
  }

  n_correct <- sum(vapply(answers, function(a) a$correct, logical(1)))
  if (n_correct == 0 && !is_reflection_type) {
    stop("`question()` needs at least one correct `answer()`.", call. = FALSE)
  }

  allow_image <- isTRUE(allow_image) && is_reflection_type
  allow_audio <- isTRUE(allow_audio) && is_reflection_type
  if (allow_image && allow_audio) {
    stop("`allow_image` and `allow_audio` cannot both be TRUE: a question takes a ",
         "screenshot or a recording, not either.", call. = FALSE)
  }
  if (allow_audio) {
    max_seconds <- check_max_seconds(max_seconds)
  }

  if (type == "auto") {
    type <- if (n_correct > 1) "multiple" else "single"
  }
  is_choice_type <- type %in% c("single", "multiple")
  is_free_text_type <- type %in% c("text", "reflection", "reflection_editable")

  payload <- list(
    id = question_id(id, text),
    text = text,
    type = type,
    answers = lapply(answers, function(a) {
      list(text = a$text, correct = a$correct, message = a$message)
    }),
    correctMessage = correct,
    incorrectMessage = incorrect,
    allowRetry = isTRUE(allow_retry),
    randomAnswerOrder = isTRUE(random_answer_order) && is_choice_type,
    submitLabel = submit_button,
    tryAgainLabel = try_again_button,
    editLabel = edit_button,
    allowImage = allow_image,
    allowAudio = allow_audio,
    maxSeconds = if (allow_audio) max_seconds else NULL,
    allowText = !(allow_image || allow_audio) || !isFALSE(allow_text),
    showText = isTRUE(show_text),
    validate = if (is_free_text_type) validate else "none"
  )

  structure(list(payload = payload), class = "learnr2_question")
}

# A whole number of seconds, 1 to 300. The cap keeps one recording under
# about 900KB of the browser's storage (see `allow_audio` in ?question).
MAX_RECORDING_SECONDS <- 300L

check_max_seconds <- function(x) {
  ok <- is.numeric(x) && length(x) == 1 && !is.na(x) && x == trunc(x) &&
    x >= 1 && x <= MAX_RECORDING_SECONDS
  if (!ok) {
    stop("`max_seconds` must be a whole number between 1 and ",
         MAX_RECORDING_SECONDS, ".", call. = FALSE)
  }
  as.integer(x)
}

# lowercase; every run of non-alphanumerics (including any already-present
# dashes) collapsed to a single dash; no leading/trailing dash; capped at
# 60 chars. This is the same shape tutorial.helpers' `section-header-N`
# chunk-label convention already produces, so applying it to a chunk label
# is a no-op -- it's here to defend against a hand-written `id` or a slug
# taken from free text.
slugify <- function(text) {
  slug <- tolower(text)
  # `-` is itself non-alphanumeric, so a run like " - " or "--" collapses
  # to one `-` here too.
  slug <- gsub("[^a-z0-9]+", "-", slug)
  slug <- gsub("^-+|-+$", "", slug)
  if (!nzchar(slug)) {
    slug <- "question"
  }
  substr(slug, 1, 60)
}

# The label of the `{r}` chunk currently being knit, or NULL when there
# isn't a meaningful one -- not rendering at all (a bare console `print()`),
# or an unlabelled chunk (knitr auto-names those "unnamed-chunk-N", which
# is neither stable nor readable, so it's no better than a text slug).
current_chunk_label <- function() {
  if (!isTRUE(getOption("knitr.in.progress"))) {
    return(NULL)
  }
  label <- knitr::opts_current$get("label")
  if (is.null(label) || !nzchar(label) ||
      grepl("^unnamed-chunk-[0-9]+$", label)) {
    return(NULL)
  }
  label
}

question_registry <- new.env(parent = emptyenv())

# The ids handed out so far belong to one document. A second document knit
# in the same R session (two rmarkdown::render() calls, a test file that
# renders twice) starts again from nothing: otherwise its first question
# came out as `label-2`, a different storage key from the same tutorial
# rendered on its own. Quarto knits each document in a fresh process, so
# this never showed there. At the console there is no document, and ids
# simply keep counting.
registry_scope <- new.env(parent = emptyenv())

reset_registry_for_document <- function() {
  input <- if (isTRUE(getOption("knitr.in.progress"))) {
    tryCatch(knitr::current_input(dir = TRUE), error = function(e) NULL)
  }
  input <- if (is.null(input)) "" else input
  if (!identical(registry_scope$input, input)) {
    rm(list = ls(question_registry, all.names = TRUE), envir = question_registry)
    registry_scope$input <- input
  }
}

# Resolve a question's id -- deterministic, so a reader's saved answer in
# localStorage survives re-rendering the same tutorial. Most specific
# source first:
#   1. an explicit `id =` argument,
#   2. the enclosing chunk's label -- in a real tutorial every question()
#      sits in its own chunk labelled `section-header-N` (see AGENTS.md),
#      so the label is already a unique, human-meaningful identifier and
#      the natural thing to key saved answers / downloads on,
#   3. a slug of the question text, for when there is no usable label
#      (printing a question() at the console, an unlabelled chunk).
# A numeric suffix disambiguates repeats within one render -- e.g. a quiz()
# of several question()s all sharing their chunk's one label.
question_id <- function(id, text) {
  reset_registry_for_document()
  base <- if (!is.null(id)) {
    slugify(id)
  } else {
    label <- current_chunk_label()
    slugify(if (!is.null(label)) label else text)
  }
  candidate <- base
  n <- 1L
  while (exists(candidate, envir = question_registry, inherits = FALSE)) {
    n <- n + 1L
    candidate <- paste0(base, "-", n)
  }
  assign(candidate, TRUE, envir = question_registry)
  candidate
}

#' Group questions into a quiz
#'
#' @param ... One or more [question()] objects.
#' @param caption Heading shown above the questions. `NULL`, the default,
#'   means the page language's "Quiz" (see the "Language" section of
#'   [question()]).
#'
#' @return A `learnr2_quiz` object, printed as a set of interactive widgets.
#' @export
#' @examples
#' quiz(
#'   caption = "Arithmetic",
#'   question(
#'     "What is 2 + 2?",
#'     answer("4", correct = TRUE),
#'     answer("22")
#'   )
#' )
quiz <- function(..., caption = NULL) {
  check_label(caption, "caption")
  questions <- list(...)
  is_question <- vapply(questions, inherits, logical(1), "learnr2_question")
  if (length(questions) == 0 || !all(is_question)) {
    stop("`quiz()` requires one or more `question()` objects.", call. = FALSE)
  }
  structure(list(caption = caption, questions = questions), class = "learnr2_quiz")
}

# ---- Rendering -------------------------------------------------------------

question_div <- function(question) {
  widget_div("learnr2-question", "data-learnr2-question", question$payload,
             noscript = "noscript_question")
}

#' @exportS3Method
widget_html.learnr2_question <- function(x) {
  with_dependency(question_div(x))
}

#' @exportS3Method
widget_html.learnr2_quiz <- function(x) {
  with_dependency(htmltools::tags$div(
    class = "learnr2-quiz",
    htmltools::tags$div(class = "learnr2-quiz-caption", x$caption %||% tutorial_string("quiz")),
    lapply(x$questions, question_div)
  ))
}

#' @exportS3Method knitr::knit_print
knit_print.learnr2_question <- function(x, ...) knit_widget(x, ...)

#' @exportS3Method knitr::knit_print
knit_print.learnr2_quiz <- function(x, ...) knit_widget(x, ...)

#' @export
print.learnr2_question <- function(x, ...) print_widget(x)

#' @export
print.learnr2_quiz <- function(x, ...) print_widget(x)
