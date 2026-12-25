# Collect student identifying information

Adds a small, ungraded form for the reader to fill in identifying
information before starting a tutorial: by default a name and an email
address, both required. Unlike
[`question()`](https://ppbds.github.io/learnr2/reference/question.md),
nothing here is graded and there is no model answer to reveal.

## Usage

``` r
student_info(
  fields = NULL,
  required = NULL,
  id = "student-info",
  submit_button = NULL,
  edit_button = NULL
)
```

## Arguments

- fields:

  Which fields to collect. `NULL`, the default, means whatever the
  instructor asked for through `LEARNR2_STUDENT_INFO` (see "Choosing the
  fields" below), else `name` and `email`. A bare character vector of
  the built-in keys, `c("name", "email", "id")` or any subset in any
  order, labels them in the page language (see the "Language" section of
  [`question()`](https://ppbds.github.io/learnr2/reference/question.md)).
  A named vector supplies labels, e.g.
  `c(name = "Full name:", section = "Section:")`, which is the only way
  to add a field outside the built-in three; the two forms mix, so
  `c("name", "email", section = "Section:")` keeps the translated labels
  for the first two. A field named `"email"` is additionally checked for
  an `"@"` character, regardless of whether it is `required`.

- required:

  Character vector of keys (from `fields`) the reader must fill in.
  `NULL`, the default, means whichever of `"name"` and `"email"` are
  present, so an `id` is optional unless listed here. A required field
  left blank, or an `"email"` field missing an `"@"`, is flagged inline
  (on blur, and again when the button is clicked) and the form can't be
  submitted until it's fixed. Passing a key that is not in `fields` is
  an error.

- id:

  Stable identifier used to key the saved values in `localStorage`.
  Defaults to `"student-info"`; change it if a single tutorial embeds
  more than one `student_info()` form.

- submit_button:

  Button label while the form is open for editing. `NULL`, the default,
  means the page language's "Submit".

- edit_button:

  Button label while the form is locked on a submission. Clicking it
  reopens the form. `NULL`, the default, means the page language's
  "Edit".

## Value

A `learnr2_info` object, printed as an interactive HTML form.

## Details

The form has two states. While *editing*, the fields are open and the
button reads "Submit". A valid Submit saves the entry, locks the fields,
and switches the button to "Edit". Clicking Edit only reopens the fields
and switches the button back to "Submit", with a note that the change
isn't saved until the next Submit. So the button always tells the reader
whether what they see is what was received. Typing is kept as a draft in
the browser's `localStorage`, so a reload mid-edit loses nothing, but a
draft is never the answer:
[`download_answers_button()`](https://ppbds.github.io/learnr2/reference/download_answers_button.md)
reports only the last submitted entry, and is blocked until the form is
submitted. A `"reflection_editable"`
[`question()`](https://ppbds.github.io/learnr2/reference/question.md)
works the same way. Pair with
[`download_answers_button()`](https://ppbds.github.io/learnr2/reference/download_answers_button.md)
so a reader can turn their work in.

## Choosing the fields

Most tutorials call `student_info()` with no arguments and let the
instructor decide. The author of a tutorial in a content package rarely
knows which course will use it, and instructors differ: some want only a
name and an email address, others also want a student ID. So when
`fields` is `NULL` the form reads the environment variable
`LEARNR2_STUDENT_INFO`, a comma-separated list of the built-in keys such
as `name,email,id`, and falls back to `name,email`. An instructor who
runs a class through GitHub Codespaces sets it once in
`devcontainer.json`:

    "containerEnv": { "LEARNR2_STUDENT_INFO": "name,email,id" }

and every tutorial of every package then asks for an ID. The R option
`learnr2.student_info` (a character vector of keys) does the same for a
session that calls
[`run_tutorial()`](https://ppbds.github.io/learnr2/reference/run_tutorial.md);
it is passed on to the Quarto render as the environment variable, which
wins where both are set. A change to either re-renders the tutorial on
its next launch. The variable is read when the tutorial is rendered, so
a copy published to a website shows the default unless its author pinned
`fields`. A key outside the built-in three is an error, so a mistyped
setting is caught at the first render rather than silently dropping a
field.

## Examples

``` r
student_info()
#> <div class="learnr2-info" data-learnr2-info="eyJpZCI6ImxlYXJucjItaW5mby1zdHVkZW50LWluZm8iLCJmaWVsZHMiOlt7ImtleSI6Im5h&#10;bWUiLCJsYWJlbCI6bnVsbCwicmVxdWlyZWQiOnRydWV9LHsia2V5IjoiZW1haWwiLCJsYWJl&#10;bCI6bnVsbCwicmVxdWlyZWQiOnRydWV9XSwic3VibWl0TGFiZWwiOm51bGwsImVkaXRMYWJl&#10;bCI6bnVsbH0=">
#>   <noscript>This form requires JavaScript.</noscript>
#> </div>
student_info(c("name", "email", "id"))
#> <div class="learnr2-info" data-learnr2-info="eyJpZCI6ImxlYXJucjItaW5mby1zdHVkZW50LWluZm8iLCJmaWVsZHMiOlt7ImtleSI6Im5h&#10;bWUiLCJsYWJlbCI6bnVsbCwicmVxdWlyZWQiOnRydWV9LHsia2V5IjoiZW1haWwiLCJsYWJl&#10;bCI6bnVsbCwicmVxdWlyZWQiOnRydWV9LHsia2V5IjoiaWQiLCJsYWJlbCI6bnVsbCwicmVx&#10;dWlyZWQiOmZhbHNlfV0sInN1Ym1pdExhYmVsIjpudWxsLCJlZGl0TGFiZWwiOm51bGx9">
#>   <noscript>This form requires JavaScript.</noscript>
#> </div>
student_info(fields = c(name = "Full name:", section = "Section:"), required = "name")
#> <div class="learnr2-info" data-learnr2-info="eyJpZCI6ImxlYXJucjItaW5mby1zdHVkZW50LWluZm8iLCJmaWVsZHMiOlt7ImtleSI6Im5h&#10;bWUiLCJsYWJlbCI6IkZ1bGwgbmFtZToiLCJyZXF1aXJlZCI6dHJ1ZX0seyJrZXkiOiJzZWN0&#10;aW9uIiwibGFiZWwiOiJTZWN0aW9uOiIsInJlcXVpcmVkIjpmYWxzZX1dLCJzdWJtaXRMYWJl&#10;bCI6bnVsbCwiZWRpdExhYmVsIjpudWxsfQ==">
#>   <noscript>This form requires JavaScript.</noscript>
#> </div>
```
