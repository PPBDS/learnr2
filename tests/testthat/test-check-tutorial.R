# Covers R/check_tutorial.R: check_tutorial(), parse_tutorial(),
# parse_chunks(), parse_blocks(), unprefixed_calls(), webr_packages_used(),
# and every entry of tutorial_checks.

# A tutorial that passes every check, assembled from the same pieces the
# create_tutorial() template and the bundled tutorials use.
# withr is a Suggests package: skip the whole file if it isn't installed,
# so a check run without Suggests (CRAN's noSuggests) passes.
testthat::skip_if_not_installed("withr")

good_lines <- c(
  "---",
  'title: "Good"',
  "format: live-html",
  "engine: knitr",
  "toc: true",
  "webr:",
  "  packages:",
  "    - dplyr",
  "---",
  "",
  "{{< include _extensions/r-wasm/live/_knitr.qmd >}}",
  "{{< include _extensions/r-wasm/live/_gradethis.qmd >}}",
  "",
  "```{r}",
  "#| label: student-information-1",
  "#| echo: false",
  "learnr2::student_info()",
  "```",
  "",
  "## Vectors",
  "",
  "```{webr}",
  "#| label: vectors-1",
  "library(dplyr)",
  "1:3",
  "```",
  "",
  "```{webr}",
  "#| label: vectors-2",
  "#| exercise: ex_sum",
  "#| persist: true",
  "#| id: ex_sum",
  "sum(______)",
  "```",
  "",
  "```{webr}",
  "#| label: vectors-3",
  "#| exercise: ex_sum",
  "#| solution: true",
  "sum(1:3)",
  "```",
  "",
  "```{webr}",
  "#| label: vectors-4",
  "#| exercise: ex_sum",
  "#| check: true",
  "gradethis::grade_this_code()",
  "```",
  "",
  "```{r}",
  "#| label: vectors-5",
  "#| echo: false",
  'learnr2::question("Q?", learnr2::answer("a", correct = TRUE))',
  "```",
  "",
  "## Your answers",
  "",
  "```{r}",
  "#| label: your-answers-1",
  "#| echo: false",
  "learnr2::question(",
  '  "How many minutes?",',
  '  type = "reflection_editable",',
  '  validate = "integer"',
  ")",
  "```",
  "",
  "```{r}",
  "#| label: your-answers-2",
  "#| echo: false",
  'learnr2::download_answers_button(filename_prefix = "good")',
  "```"
)

write_qmd <- function(lines, name = "t") {
  d <- fs::path(withr::local_tempdir(.local_envir = parent.frame()), name)
  fs::dir_create(d)
  f <- fs::path(d, name, ext = "qmd")
  writeLines(lines, f)
  f
}

# Problems for `lines`, as a character vector of check names (possibly with
# repeats), without erroring.
failing_checks <- function(lines) {
  check_tutorial(write_qmd(lines), error = FALSE)$check
}

# `good_lines` with the lines matching `pattern` dropped, or replaced.
without <- function(pattern, lines = good_lines) lines[!grepl(pattern, lines)]
replacing <- function(pattern, replacement, lines = good_lines) sub(pattern, replacement, lines)

test_that("a well-formed tutorial passes every check and returns a zero-row frame invisibly", {
  f <- write_qmd(good_lines)
  res <- withVisible(check_tutorial(f))
  expect_false(res$visible)
  expect_s3_class(res$value, "data.frame")
  expect_named(res$value, c("path", "check", "severity", "message"))
  expect_identical(nrow(res$value), 0L)
  # The create_tutorial() template must pass too, or every new tutorial starts red.
  tpl <- create_tutorial("fresh", dir = withr::local_tempdir(), open = FALSE)
  expect_identical(nrow(check_tutorial(tpl)), 0L)
})

test_that("format / engine / include checks read the YAML header and the include line", {
  expect_identical(failing_checks(replacing("^format: live-html", "format: html")), "format")
  expect_identical(failing_checks(without("^format:")), "format")
  expect_identical(failing_checks(replacing("^engine: knitr", "engine: jupyter")), "engine")
  expect_identical(failing_checks(without("^engine:")), "engine")
  expect_identical(failing_checks(without("_knitr\\.qmd")), "include")
  # format given in the list form Quarto also accepts.
  lst <- replacing("^format: live-html", "format:\n  live-html:\n    toc: true")
  expect_identical(nrow(check_tutorial(write_qmd(lst), error = FALSE)), 0L)
})

test_that("gradethis check fires only when a check: true cell lacks the include", {
  expect_identical(failing_checks(without("_gradethis\\.qmd")), "gradethis")
  # No check cell -> no gradethis include needed. The former check cell
  # becomes a hint cell, which (like setup/solution) needs no persist: true.
  no_check <- without("_gradethis\\.qmd")
  no_check <- replacing("^#\\| check: true", "#| hint: true", no_check)
  expect_identical(nrow(check_tutorial(write_qmd(no_check), error = FALSE)), 0L)
})

test_that("student_info / minutes / download checks look for the boilerplate calls", {
  expect_identical(failing_checks(without("learnr2::student_info")), "student_info")
  expect_identical(failing_checks(without('validate = "integer"')), "minutes")
  expect_identical(failing_checks(without("learnr2::download_answers_button")), "download")
})

test_that("labels check catches missing and duplicated #| label: lines, in {r} and {webr} alike", {
  res <- check_tutorial(write_qmd(without("^#\\| label: vectors-1")), error = FALSE)
  expect_identical(res$check, "labels")
  expect_match(res$message, "line 2[0-9] \\(unlabelled \\{webr\\} chunk\\): no `#\\| label:` line")

  res <- check_tutorial(write_qmd(without("^#\\| label: vectors-5")), error = FALSE)
  expect_match(res$message, "unlabelled \\{r\\} chunk")

  dup <- replacing("^#\\| label: vectors-2", "#| label: vectors-1")
  res <- check_tutorial(write_qmd(dup), error = FALSE)
  expect_identical(res$check, "labels")
  expect_match(res$message, "label `vectors-1` is used by more than one chunk \\(lines [0-9]+, [0-9]+\\)")
})

test_that("echo check requires echo: false on widget chunks only", {
  res <- check_tutorial(write_qmd(without("^#\\| echo: false")), error = FALSE)
  expect_true(all(res$check == "echo"))
  # student_info, question, minutes question, download button: four widget chunks.
  expect_identical(nrow(res), 4L)
  expect_match(res$message[1], "student-information-1.*widget chunk needs `#\\| echo: false`")
  # A non-widget {r} chunk without echo is fine.
  extra <- c(good_lines, "", "```{r}", "#| label: your-answers-3", "x <- 1", "```")
  expect_identical(nrow(check_tutorial(write_qmd(extra), error = FALSE)), 0L)
})

test_that("persist check requires persist: true on exercise cells, not on setup/solution/check/hint cells", {
  expect_identical(failing_checks(without("^#\\| persist: true")), "persist")
  res <- check_tutorial(write_qmd(without("^#\\| persist: true")), error = FALSE)
  expect_match(res$message, "vectors-2.*exercise cell needs `#\\| persist: true`")

  setup <- c(good_lines, "", "```{webr}", "#| label: your-answers-3", "#| setup: true",
             "#| exercise: ex_sum", "y <- 1", "```")
  expect_identical(nrow(check_tutorial(write_qmd(setup), error = FALSE)), 0L)
  hint <- c(good_lines, "", "```{webr}", "#| label: your-answers-3", "#| hint: true",
            "#| exercise: ex_sum", "sum(?)", "```")
  expect_identical(nrow(check_tutorial(write_qmd(hint), error = FALSE)), 0L)
})

test_that("solution check requires a solution: true cell for every graded exercise", {
  res <- check_tutorial(write_qmd(without("^#\\| solution: true")), error = FALSE)
  # Dropping the option also turns that cell into a persist-less second
  # editor cell for ex_sum, which `persist` and `exercises` both report.
  expect_setequal(res$check, c("persist", "solution", "exercises"))
  expect_match(res$message[res$check == "solution"],
               "exercise `ex_sum` has a `check: true` cell but no `solution: true` cell")
  # A .solution div does not satisfy it.
  div <- c(without("^#\\| solution: true"), "", '::: { .solution exercise="ex_sum" }', "```r", "sum(1:3)", "```", ":::")
  expect_true("solution" %in% failing_checks(div))
})

test_that("packages check compares {webr} usage against webr: packages:, ignoring base and gradethis", {
  expect_identical(failing_checks(without("^    - dplyr")), "packages")
  res <- check_tutorial(write_qmd(without("^    - dplyr")), error = FALSE)
  expect_match(res$message, "not listed under `webr: packages:`: dplyr")

  more <- replacing("^1:3$", "tidyr::pivot_longer(x); require(ggplot2); utils::head(x); stats::sd(x) # nycflights13::flights")
  res <- check_tutorial(write_qmd(more), error = FALSE)
  expect_identical(res$check, "packages")
  expect_match(res$message, "ggplot2")
  expect_match(res$message, "tidyr")
  expect_false(grepl("utils|stats|nycflights13|gradethis", res$message))

  # Usage inside {r} chunks is deliberately *not* counted: those run at
  # render time, not in WebR.
  r_only <- c(good_lines, "", "```{r}", "#| label: your-answers-3", "#| echo: false",
              "library(not.for.webr)", "```")
  expect_identical(nrow(check_tutorial(write_qmd(r_only), error = FALSE)), 0L)

  # Inline-list YAML form.
  inl <- without("^    - dplyr")
  inl <- without("^  packages:$", inl)
  inl <- replacing("^webr:$", "webr:\n  packages: [dplyr, ggplot2]", inl)
  expect_identical(nrow(check_tutorial(write_qmd(inl), error = FALSE)), 0L)
})

test_that("webr_packages_used() is empty for a tutorial with no {webr} cells", {
  doc <- learnr2:::parse_tutorial(write_qmd(good_lines[!grepl("^```\\{webr\\}", good_lines)]))
  expect_identical(learnr2:::webr_packages_used(doc), character(0))
})

test_that("skip leaves named checks out, and rejects unknown names", {
  f <- write_qmd(without('validate = "integer"'))
  expect_error(check_tutorial(f), "\\[minutes\\]")
  expect_identical(nrow(check_tutorial(f, skip = "minutes")), 0L)
  expect_error(check_tutorial(f, skip = "mintues"), "`skip` must name checks from")
  expect_error(check_tutorial(f, skip = 1), "`skip` must name checks from")
})

test_that("error = TRUE lists every problem across every file, with the file name and check", {
  a <- write_qmd(without("learnr2::student_info"), "a")
  b <- write_qmd(without("^#\\| persist: true"), "b")
  expect_error(
    check_tutorial(c(a, b)),
    "2 problem\\(s\\) found:\n  a\\.qmd \\[student_info\\] .*\n  b\\.qmd \\[persist\\] "
  )
  res <- check_tutorial(c(a, b), error = FALSE)
  expect_identical(res$check, c("student_info", "persist"))
  expect_identical(fs::path_file(res$path), c("a.qmd", "b.qmd"))
})

test_that("check_tutorial() accepts a tutorial directory and validates paths", {
  f <- write_qmd(good_lines)
  expect_identical(nrow(check_tutorial(fs::path_dir(f))), 0L)
  expect_error(check_tutorial("no/such/file.qmd"), "not found")
})

test_that("a document with no YAML header fails format and engine rather than crashing", {
  bare <- good_lines[-(1:9)]
  res <- check_tutorial(write_qmd(bare), error = FALSE)
  expect_true(all(c("format", "engine") %in% res$check))
})

# ---- parse_chunks() ---------------------------------------------------------

test_that("parse_chunks() reads engine, leading #| options (quotes stripped), body, and line number", {
  lines <- c(
    "prose",
    "```{webr}",
    "#| label: 'a-1'",
    "#| exercise: ex",
    "#| persist: true",
    "x <- 1",
    "#| not: an option -- after the body started",
    "```",
    "```{r setup, include=FALSE}",
    "library(x)",
    "```",
    "```{python}",
    "```",
    "```{r}",
    "unterminated"
  )
  ch <- learnr2:::parse_chunks(lines)
  expect_length(ch, 4)
  expect_identical(ch[[1]]$engine, "webr")
  expect_identical(ch[[1]]$label, "a-1")
  expect_identical(ch[[1]]$options, list(label = "a-1", exercise = "ex", persist = "true"))
  expect_identical(ch[[1]]$body, c("x <- 1", "#| not: an option -- after the body started"))
  expect_identical(ch[[1]]$line, 2L)
  # Inline-header labels are not `#| label:` lines, so they don't count.
  expect_identical(ch[[2]]$engine, "r")
  expect_true(is.na(ch[[2]]$label))
  expect_identical(ch[[2]]$header, "setup, include=FALSE")
  expect_identical(ch[[3]]$body, character(0))
  expect_identical(ch[[4]]$body, "unterminated")
  expect_identical(learnr2:::parse_chunks(character(0)), list())
})

test_that("parse_chunks() skips chunk syntax shown inside four-backtick blocks", {
  lines <- c(
    "````{verbatim}",
    "```{r}",
    "1 + 1",
    "```",
    "````",
    "`````",
    "````",
    "```{r}",
    "````",
    "`````",
    "```{r}",
    "#| label: real-1",
    "2 + 2",
    "```"
  )
  ch <- learnr2:::parse_chunks(lines)
  expect_length(ch, 1)
  expect_identical(ch[[1]]$label, "real-1")
  expect_identical(ch[[1]]$line, 11L)
})

test_that("echo check treats a tutorial_options() chunk as a widget chunk", {
  with_options <- c(good_lines, "", "```{r}", "#| label: your-answers-3",
                    "learnr2::tutorial_options(allow_skip = TRUE)", "```")
  res <- check_tutorial(write_qmd(with_options), error = FALSE)
  expect_identical(res$check, "echo")
  expect_match(res$message, "your-answers-3.*widget chunk needs `#\\| echo: false`")

  hidden <- c(good_lines, "", "```{r}", "#| label: your-answers-3", "#| echo: false",
              "learnr2::tutorial_options(allow_skip = TRUE)", "```")
  expect_identical(nrow(check_tutorial(write_qmd(hidden), error = FALSE)), 0L)
})

test_that("the ordering check accepts a number and flags anything else", {
  fn <- learnr2:::tutorial_checks$ordering
  expect_length(fn(list(yaml = list(title = "T"))), 0)
  expect_length(fn(list(yaml = list(learnr2 = list(ordering = 3)))), 0)
  expect_match(fn(list(yaml = list(learnr2 = list(ordering = "first")))), "single number")
  expect_match(fn(list(yaml = list(learnr2 = list(ordering = c(1, 2))))), "single number")
  expect_match(fn(list(yaml = list(learnr2 = "x"))), "mapping")
})

# ---- checks added 2026-10 ------------------------------------------------

test_that("prefix check flags learnr2 functions called without learnr2::", {
  bare <- replacing('learnr2::question\\("Q\\?", learnr2::answer', 'question("Q?", answer')
  res <- check_tutorial(write_qmd(bare), error = FALSE)
  expect_identical(unique(res$check), "prefix")
  expect_match(res$message, "vectors-5.*`learnr2::question\\(\\)`, `learnr2::answer\\(\\)`")
  # ...and the echo rule still sees the unprefixed widget chunk.
  bare_no_echo <- bare[!grepl("^#\\| echo: false", bare) | !grepl("vectors-5", c("", bare[-1]))]
  expect_true("echo" %in% check_tutorial(write_qmd(without("^#\\| echo: false", bare)), error = FALSE)$check)
  # A comment mentioning question( is not a call.
  commented <- c(good_lines, "", "```{r}", "#| label: your-answers-3", "# see question() above", "```")
  expect_false("prefix" %in% check_tutorial(write_qmd(commented), error = FALSE)$check)
})

test_that("options check allows one tutorial_options() chunk and flags a second", {
  one <- c(good_lines, "", "```{r}", "#| label: your-answers-3", "#| echo: false",
           "learnr2::tutorial_options(allow_skip = TRUE)", "```")
  expect_identical(nrow(check_tutorial(write_qmd(one), error = FALSE)), 0L)
  two <- c(one, "", "```{r}", "#| label: your-answers-4", "#| echo: false",
           "learnr2::tutorial_options(require_submission = FALSE)", "```")
  res <- check_tutorial(write_qmd(two), error = FALSE)
  expect_identical(res$check, "options")
  expect_match(res$message, "called 2 times")
})

test_that("divs check ties .hint/.solution divs to real exercises and keeps graded solutions in cells", {
  ok <- c(good_lines, "", '::: { .hint exercise="ex_sum" }', "Use sum().", ":::")
  expect_identical(nrow(check_tutorial(write_qmd(ok), error = FALSE)), 0L)

  orphan <- c(good_lines, "", '::: { .hint exercise="ex_nope" }', "Hint.", ":::")
  res <- check_tutorial(write_qmd(orphan), error = FALSE)
  expect_identical(res$check, "divs")
  expect_match(res$message, "ex_nope.*no `\\{webr\\}` cell defines")

  # ex_sum is graded (check: true), so a .solution div is wrong for it.
  graded <- c(good_lines, "", '::: { .solution exercise="ex_sum" }', "```r", "sum(1:3)", "```", ":::")
  res <- check_tutorial(write_qmd(graded), error = FALSE)
  expect_true(any(res$check == "divs" & grepl("graded", res$message)))

  noid <- c(good_lines, "", "::: { .hint }", "Hint.", ":::")
  expect_match(check_tutorial(write_qmd(noid), error = FALSE)$message, "no `exercise=")
})

test_that("labels check flags inline chunk options and the reserved progress label", {
  inline <- replacing("^```\\{r\\}$", "```{r vectors-9, echo=FALSE}", good_lines)
  res <- check_tutorial(write_qmd(inline), error = FALSE)
  expect_true(any(res$check == "labels" & grepl("options inside `\\{r vectors-9, echo=FALSE\\}`", res$message)))

  reserved <- replacing("^#\\| label: vectors-5$", "#| label: progressive-sections", good_lines)
  res <- check_tutorial(write_qmd(reserved), error = FALSE)
  expect_true(any(res$check == "labels" & grepl("reserved", res$message)))
})

test_that("fences is a warning-level check: bare code blocks are counted and listed", {
  bare <- c(good_lines, "", "```", "ls -a", "```", "", "````", "codespace $ pwd", "````",
            "", "```bash", "ls", "```", "", "```{.output}", "x", "```")
  res <- check_tutorial(write_qmd(bare), error = FALSE)
  expect_identical(res$check, "fences")
  expect_identical(res$severity, "warning")
  expect_match(res$message, "^2 code block\\(s\\) with no language \\(lines")
  # Reported as a warning, not an error, when error = TRUE.
  expect_warning(expect_no_error(check_tutorial(write_qmd(bare))), "style problem")
  # A ```{r} line inside a {verbatim} block is content, not a bare fence.
  verb <- c(good_lines, "", "````{verbatim}", "```{r}", "1 + 1", "```", "````")
  expect_identical(nrow(check_tutorial(write_qmd(verb), error = FALSE)), 0L)
})

test_that("mentions is a warning-level check on prose only", {
  prose <- c(good_lines, "", "This used to be a tutorial.helpers tutorial built on learnr.")
  res <- check_tutorial(write_qmd(prose), error = FALSE)
  expect_identical(res$check, "mentions")
  expect_identical(res$severity, "warning")
  expect_match(res$message, "line ", fixed = TRUE)
  # Inside a code block (a quoted Dockerfile, say) or an HTML comment is fine,
  # and "learnr2" is not "learnr".
  quoted <- c(good_lines, "", "```bash", "R -e 'install.packages(\"learnr\")'", "```",
              "<!-- ported from tutorial.helpers -->", "learnr2 is the package.")
  expect_identical(nrow(check_tutorial(write_qmd(quoted), error = FALSE)), 0L)
})

test_that("labels: `loaded-from` is reserved like `progressive-sections`", {
  res <- check_tutorial(write_qmd(replacing("^#\\| label: vectors-5$", "#| label: loaded-from")), error = FALSE)
  expect_identical(res$check, "labels")
  expect_match(res$message, "`loaded-from` is reserved")
})

test_that("exercises: two editor cells for one exercise id are an error", {
  dup <- c(good_lines[seq_len(which(good_lines == "## Your answers") - 1)],
           "```{webr}", "#| label: vectors-6", "#| exercise: ex_sum", "#| persist: true", "#| id: ex_sum_again", "sum(1:3)", "```", "",
           good_lines[which(good_lines == "## Your answers"):length(good_lines)])
  res <- check_tutorial(write_qmd(dup), error = FALSE)
  expect_identical(res$check, "exercises")
  expect_match(res$message, "exercise `ex_sum` has more than one editor cell")
  # Setup/check/solution/hint cells share the id by design.
  expect_false("exercises" %in% failing_checks(good_lines))
})

test_that("labels: an explicit `id =` that repeats a label or another id is an error", {
  clash <- sub('learnr2::question\\("Q\\?", learnr2::answer\\("a", correct = TRUE\\)\\)',
               'learnr2::question("Q?", learnr2::answer("a", correct = TRUE), id = "your-answers-1")',
               good_lines)
  res <- check_tutorial(write_qmd(clash), error = FALSE)
  expect_identical(res$check, "labels")
  expect_match(res$message, "question id `your-answers-1`")
  expect_false("labels" %in% failing_checks(sub('id = "your-answers-1"', 'id = "something-else"', clash)))
})

test_that("labels: `.id =` and `id =` outside a question() call are not question ids", {
  # An "our answer" chunk that stacks tibbles with bind_rows(.id = ...), as
  # ims.tutorials' do, once failed this check: `\bid` matched `.id`.
  with_chunks <- function(...) c(good_lines[seq_len(which(good_lines == "## Your answers") - 1)],
                                 ..., good_lines[which(good_lines == "## Your answers"):length(good_lines)])
  answers <- c(
    "```{r}", "#| label: vectors-6", "#| echo: true",
    'bind_rows(a = mtcars, b = mtcars, .id = "your-answers-1")', "```", "",
    "```{r}", "#| label: vectors-7", "#| echo: true",
    'data.frame(id = "your-answers-1")', "```", ""
  )
  expect_false("labels" %in% failing_checks(with_chunks(answers)))
})

test_that("urls: a question asking the reader to paste a URL must be reflection_editable", {
  url_q <- function(type, extra = "") c(
    "```{r}", "#| label: vectors-7", "#| echo: false",
    "learnr2::question(",
    '  "Copy and paste the URL for your repository.",',
    paste0('  type = "', type, '"', extra),
    ")", "```", ""
  )
  with_q <- function(q) c(good_lines[seq_len(which(good_lines == "## Your answers") - 1)], q,
                          good_lines[which(good_lines == "## Your answers"):length(good_lines)])
  res <- check_tutorial(write_qmd(with_q(url_q("reflection"))), error = FALSE)
  expect_identical(res$check, "urls")
  expect_match(res$message, "asks for a URL but is `type = \"reflection\"`")
  expect_false("urls" %in% failing_checks(with_q(url_q("reflection_editable"))))
  # A screenshot or voice question is exempt; so is a prompt that merely mentions a URL.
  expect_false("urls" %in% failing_checks(with_q(url_q("reflection", ",\n  allow_image = TRUE"))))
  expect_false("urls" %in% failing_checks(with_q(url_q("reflection", ",\n  allow_audio = TRUE"))))
  expect_true(learnr2:::asks_for_url("Copy/paste the resulting URL below."))
  expect_true(learnr2:::asks_for_url("Open your repo on GitHub, click index.qmd, and paste the URL of that page below."))
  expect_false(learnr2:::asks_for_url("Download movies.csv from this URL: https://example.org/x.csv. CP/CR."))
  expect_false(learnr2:::asks_for_url("Copy the URL in your address bar, then run curl -o x URL. CP/CR."))
  expect_false(learnr2:::asks_for_url("Open the URL it shows and paste the verification code into the terminal."))
})

test_that("audio is a warning-level check: voice questions over ten minutes in all are reported", {
  voice_q <- function(n, extra = "") c(
    "```{r}", paste0("#| label: vectors-", n), "#| echo: false",
    "learnr2::question(",
    '  "Say what you learned.",',
    paste0('  type = "reflection", allow_audio = TRUE', extra),
    ")", "```", ""
  )
  with_qs <- function(...) c(good_lines[seq_len(which(good_lines == "## Your answers") - 1)], ...,
                             good_lines[which(good_lines == "## Your answers"):length(good_lines)])
  # Five at the default 120 s is ten minutes exactly: allowed.
  expect_false("audio" %in% failing_checks(with_qs(voice_q(7), voice_q(8), voice_q(9), voice_q(10), voice_q(11))))
  # Two at the cap plus one default is 720 s.
  res <- check_tutorial(write_qmd(with_qs(voice_q(7, ", max_seconds = 300"), voice_q(8, ", max_seconds = 300"), voice_q(9))),
                        error = FALSE)
  expect_identical(res$check, "audio")
  expect_identical(res$severity, "warning")
  expect_match(res$message, "allow 12 minutes of recording in all")
  expect_match(res$message, "2.1MB")
  expect_warning(check_tutorial(write_qmd(with_qs(voice_q(7, ", max_seconds = 300"), voice_q(8, ", max_seconds = 300"), voice_q(9)))),
                 "style problem")
})

test_that("language is a warning-level check: a `lang:` with no translation is reported", {
  res <- check_tutorial(write_qmd(replacing("^toc: true$", "lang: xx")), error = FALSE)
  expect_identical(res$check, "language")
  expect_identical(res$severity, "warning")
  expect_match(res$message, "`lang: xx` has no learnr2 translation")
  expect_match(res$message, "available: en, es, fr")
  # Shipped languages, regional variants of them, and English pass.
  expect_equal(nrow(check_tutorial(write_qmd(replacing("^toc: true$", "lang: fr")), error = FALSE)), 0)
  expect_equal(nrow(check_tutorial(write_qmd(replacing("^toc: true$", "lang: fr-CA")), error = FALSE)), 0)
  expect_equal(nrow(check_tutorial(write_qmd(replacing("^toc: true$", "lang: es")), error = FALSE)), 0)
  expect_equal(nrow(check_tutorial(write_qmd(replacing("^toc: true$", "lang: es-PE")), error = FALSE)), 0)
  expect_equal(nrow(check_tutorial(write_qmd(replacing("^toc: true$", "lang: en-GB")), error = FALSE)), 0)
})

test_that("yaml is a warning-level check for classic learnr keys and a document-wide echo", {
  old <- replacing("^toc: true$", "toc: true\noutput:\n  learnr::tutorial:\n    allow_skip: yes\nruntime: shiny_prerendered", good_lines)
  res <- check_tutorial(write_qmd(old), error = FALSE)
  expect_identical(unique(res$check), "yaml")
  expect_match(res$message, "`output:`, `runtime:`")
  echo <- replacing("^toc: true$", "toc: true\nexecute:\n  echo: false", good_lines)
  expect_match(check_tutorial(write_qmd(echo), error = FALSE)$message, "execute: echo: false")
})

test_that("error = TRUE stops on error-level problems after warning about style ones", {
  both <- c(without("^#\\| persist: true"), "", "```", "ls", "```")
  expect_warning(expect_error(check_tutorial(write_qmd(both)), "1 problem\\(s\\) found"), "1 style problem")
})

test_that("parse_blocks() records every fenced block and which lines are inside one", {
  lines <- c("text", "```bash", "ls", "```", "more", "````{verbatim}", "```{r}", "x", "```", "````", "end")
  b <- learnr2:::parse_blocks(lines)
  expect_length(b$blocks, 2)
  expect_identical(vapply(b$blocks, function(x) x$info, character(1)), c("bash", "{verbatim}"))
  expect_identical(vapply(b$blocks, function(x) x$line, integer(1)), c(2L, 6L))
  expect_identical(which(!b$in_block), c(1L, 5L, 11L))
})

test_that("unprefixed_calls() finds bare learnr2 calls and ignores prefixed ones", {
  expect_identical(learnr2:::unprefixed_calls("learnr2::question(\"a\", answer(\"b\"))"), "answer")
  expect_identical(learnr2:::unprefixed_calls("my_question(1)"), character(0))
  expect_identical(learnr2:::unprefixed_calls("learnr2::quiz()"), character(0))
})

test_that("ids check wants an `#| id:` of its own on every saved exercise", {
  expect_identical(failing_checks(without("^#\\| id: ex_sum")), "ids")
  res <- check_tutorial(write_qmd(without("^#\\| id: ex_sum")), error = FALSE)
  expect_identical(res$severity, "warning")
  expect_match(res$message, "1 saved exercise\\(s\\) with no `#\\| id:` \\(line \\d+\\)")
  # Warning-level: reported, but check_tutorial() does not stop.
  expect_warning(check_tutorial(write_qmd(without("^#\\| id: ex_sum"))), "style problem")
  # An exercise whose code is not saved has nothing to key, and neither do
  # its setup, solution and check cells.
  expect_false("ids" %in% failing_checks(without("^#\\| (persist: true|id: ex_sum)")))
  # Two exercises sharing an id would share one saved answer.
  twice <- c(good_lines, "", "```{webr}", "#| label: vectors-9", "#| exercise: ex_other",
             "#| persist: true", "#| id: ex_sum", "1", "```")
  res <- check_tutorial(write_qmd(twice), error = FALSE)
  expect_match(res$message[res$check == "ids"], "`#\\| id: ex_sum` is used by more than one exercise")
})
