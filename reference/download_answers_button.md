# Add a "download my answers" button

Adds a button that, when clicked, gathers every
[`question()`](https://ppbds.github.io/learnr2/reference/question.md)
and
[`student_info()`](https://ppbds.github.io/learnr2/reference/student_info.md)
answer currently on the page – each already saved to the browser's
`localStorage` when the reader submitted it – into a single readable
JSON file and downloads it. Only submitted answers count: an answer
reopened with "Edit" and not resubmitted is reported as its last
submitted version, and the download is blocked until every
[`student_info()`](https://ppbds.github.io/learnr2/reference/student_info.md)
form is submitted. This happens entirely in the reader's browser; there
is no server to submit to, so this is meant for a reader to save and
turn in themselves (e.g. attach to an email or upload to an LMS).

## Usage

``` r
download_answers_button(filename_prefix = "learnr2-answers", label = NULL)
```

## Arguments

- filename_prefix:

  Prefix for the downloaded file's name. Defaults to
  `"learnr2-answers"`.

- label:

  Button label. `NULL`, the default, means the page language's "Download
  My Answers" (see the "Language" section of
  [`question()`](https://ppbds.github.io/learnr2/reference/question.md)).

## Value

A `learnr2_download_button` object, printed as an interactive HTML
button.

## Details

The download's `answers` array is one flat list: every
[`question()`](https://ppbds.github.io/learnr2/reference/question.md)
plus every `{webr}` code exercise, each as a `{ id, answer }` pair keyed
by the widget's (or exercise's) stable id. A question never submitted
has `answer: null`; a choice question's `answer` is an array of the
picked options; an image-paste reflection's `answer` is the pasted
screenshot as a data-URL string (WebP, or JPEG where the browser can't
write WebP; see
[`question()`](https://ppbds.github.io/learnr2/reference/question.md)'s
`allow_image`), and a voice question's is the recording as a data-URL
string (WebM; see `allow_audio`).
[`extract_submission_media()`](https://ppbds.github.io/learnr2/reference/extract_submission_media.md)
writes those out as files a grader can open.

A `{webr}` exercise appears only under the condition quarto-live itself
requires to keep a record of the reader's code at all:
`#| persist: true` (already the convention every bundled tutorial
follows). An exercise without `persist: true` has no saved copy of the
reader's code anywhere – `learnr2` included – so it can't appear in the
download; this is a structural limit of quarto-live's own editor, not
something `download_answers_button()` chooses to skip.

The file opens with what it is a submission *for*: `package` and
`version` (the package the tutorial ships in, and that package's version
as rendered), `tutorial` (the tutorial's name, its directory under
`inst/tutorials/`), `title` (its YAML title) and `learnr2Version`. These
are filled in at render time – by
[`render_tutorials()`](https://ppbds.github.io/learnr2/reference/render_tutorials.md),
and so by
[`run_tutorial()`](https://ppbds.github.io/learnr2/reference/run_tutorial.md)
and
[`prerender_tutorials()`](https://ppbds.github.io/learnr2/reference/prerender_tutorials.md),
which know where the tutorial came from, or from the `.qmd`'s own
location when it is rendered with `quarto render` inside a package tree.
A tutorial outside any package has `package` and `version` `null`.

The download also carries a `metadata` block (timezone, browser info,
and a random per-device id persisted across the reader's visits) and a
`time` field: the moment the reader clicked "Download", lightly
obfuscated so the raw timestamp isn't readable or hand-editable in the
file. Recover it with
[`submission_time()`](https://ppbds.github.io/learnr2/reference/submission_time.md).

A reader need not reach this button to download: a **Download Answers**
control sits beside **Start Over** on every page that has one of these
buttons, so a student who stops part-way can hand in what they did
without revealing the rest of the tutorial. The file's `progress` field
says how far they got (sections revealed, questions answered), and the
confirmation before an incomplete download names only the unanswered
questions in sections the reader has reached.

The file ends with two fields for the grader. `fingerprint` is a SHA-256
of the submission's identifying content (the package, version and
tutorial it is for, time, device id, `loadedFrom`, the info fields and
every answer), so a name, an answer or the tutorial named edited by hand
in the file no longer matches it;
[`check_submission()`](https://ppbds.github.io/learnr2/reference/check_submission.md)
recomputes and compares. `loadedFrom` is `null` unless the page was
restored from an earlier download
([`load_tutorial()`](https://ppbds.github.io/learnr2/reference/load_tutorial.md)
or the page's Load Answers button), in which case it records that file's
`time`, device id, fingerprint, name and email, so a resubmission can be
traced to the file it grew from, and `verified`: whether that file's own
fingerprint still matched when it was loaded (`"valid"`, `"invalid"`,
`"missing"` or `"unchecked"`). A file edited by hand and loaded back in
therefore leaves `verified: "invalid"` in every later download. Neither
is a signature: everything runs in the reader's browser with no secret,
so a reader who reads the code can regenerate both. They make the common
case, a copied file with the name changed, visible; they do not make the
file tamper-proof.

## Examples

``` r
download_answers_button()
#> <div class="learnr2-download-answers" data-learnr2-download="eyJmaWxlbmFtZVByZWZpeCI6ImxlYXJucjItYW5zd2VycyIsImxhYmVsIjpudWxsLCJwYWNr&#10;YWdlIjpudWxsLCJ2ZXJzaW9uIjpudWxsLCJ0dXRvcmlhbCI6bnVsbCwidGl0bGUiOm51bGws&#10;ImxlYXJucjJWZXJzaW9uIjoiMC4yLjAuOTAwNiJ9">
#>   <noscript>This button requires JavaScript.</noscript>
#> </div>
```
