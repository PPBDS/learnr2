# Tutorials in the Age of AI

*There are no questions here. There are only simple instructions.*

*Tutorials are not challenging. They are confidence-building.*

*Create the shallowest possible learning curve.*

*Every word matters. Never waste a student’s time.*

*Drop some knowledge with each exercise.*

*Do not build code line-by-line. That is the AI’s job.*

## Introduction

AI changes everything.

This document describes the best way to write R tutorials using the
[**learnr2**](https://ppbds.github.io/learnr2/) package. Our purpose is
no longer to teach students how to code.

> *Our purpose is to teach students how to use AI to create.*

A **learnr2** tutorial is a Quarto document that renders to a single
HTML page. Code cells on the page run in the reader’s browser via WebR.
Quiz and text questions are graded there too, with plain JavaScript.
This vignette is about how a tutorial should teach. Its companion,
[Translating learnr
Tutorials](https://ppbds.github.io/learnr2/articles/translating.md), is
the mechanics reference: how the file is put together, and how to
convert an existing **learnr** tutorial. Make sure that you are using
the latest development version of **learnr2**. Install it with
`pak::pak("PPBDS/learnr2")`.

### Philosophy

Imagine the *shallowest* possible learning curve. Almost every student
should be able to answer almost every exercise. There are no hard
questions. In fact, there really aren’t any *questions* at all. Instead,
there are *instructions*: Do one thing, then the next, and then the
next.

Tutorials are not challenging. They are confidence-building. A student
who finishes one should feel that she has done real work and understood
all of it, not that she has been tested.

Almost all exercises feature a knowledge drop, a bit of information,
rarely more than two sentences, provided after the student has followed
the instructions. Assume that you are giving the student a private
lesson. You ask them a question. They give you an answer. What would you
say to them next? What do you want to teach them, given that context?
That is the knowledge drop.

We are building a “[pit of
success](https://blog.codinghorror.com/falling-into-the-pit-of-success/).”
Generally, students don’t do the assigned reading, at least in a large
class. However, they will complete required work. They will do the
assigned tutorials. *Our promise: If you complete the tutorials, you
will learn the material. There is simply no way not to.* In the age of
AI, the material is less a set of functions and more a way of working:
stating what you want, judging what the AI hands back, noticing when it
is wrong, and refining.

Every word matters. Never waste a student’s time. More exercises are
better than fewer, so long as each one is small. One long exercise that
does three things is worse than three short ones that do one thing each
because every exercise is another chance to drop some knowledge.

## Overview

To create a new tutorial, you first need a new directory, located in the
`inst/tutorials` directory of your package.
`learnr2::create_tutorial("<name>", dir = "inst/tutorials")` creates
that directory and a `<name>.qmd` file inside it, already containing the
boilerplate described below, with the `quarto-live` extension copied
alongside so the file renders out of the box. You can also write the
file by hand.

Every tutorial begins with
[`student_info()`](https://ppbds.github.io/learnr2/reference/student_info.md),
which records a student’s name, email and (optionally) ID. Include it
near the top of the tutorial in its own chunk:

```` default
```{r}
#| label: student-information-1
#| echo: false
learnr2::student_info()
```
````

Every tutorial ends with two chunks: a question asking how many minutes
the tutorial took, and
[`download_answers_button()`](https://ppbds.github.io/learnr2/reference/download_answers_button.md),
which gathers every answer saved on the page into one file the student
can turn in:

```` default
```{r}
#| label: your-answers-1
#| echo: false
learnr2::question(
  "How many minutes, approximately, did it take you to complete this
  tutorial? For example, an hour and a half would be 90 minutes.",
  type = "reflection_editable",
  validate = "integer"
)
```

```{r}
#| label: your-answers-2
#| echo: false
learnr2::download_answers_button(filename_prefix = "<name>")
```
````

There is no `setup` chunk. **learnr2** functions are always called with
the `learnr2::` prefix rather than attached with
[`library()`](https://rdrr.io/r/base/library.html). Any `{r}` chunk in a
tutorial runs once, when the tutorial is *rendered* – on your machine or
in CI, never in the student’s browser – so every package such a chunk
uses must be installed there. If your tutorials are part of an R
package, list each one under Suggests in the DESCRIPTION file, and list
**learnr2** under Imports. Packages used by
[webr](https://github.com/cardiomoon/webr) code cells (the ones that run
in the browser) are declared separately, in a `webr: packages:` block in
the YAML header. AI-era tutorials rarely have any.

Anything typed at the keyboard belongs in \`backticks\` (not “quotation
marks”), except for package names, which are always **bolded**. Function
names always include the parentheses: `read_csv()`, not `read_csv`.
Example: the `+` sign is used to connect `ggplot()` components when
using the **ggplot2** library.

Tutorials are [Quarto](https://quarto.org) documents, meaning that their
suffix is `.qmd`, with `format: live-html` and `engine: knitr` in the
YAML header. Per-chunk options use Quarto’s `#| key: value` syntax on
lines inside the chunk – never inline within the
[`{}`](https://rdrr.io/r/base/Paren.html). Two options are required on
every chunk. First, a unique `#| label:`, following a fixed convention:
the enclosing `##` section’s heading, lowercased and dashed, then a dash
and a sequential number (`introduction-1`, `introduction-2`, …). The
next section describes the exercise-style variant. A question’s label is
the key its saved answer is stored under, so renaming one resets that
question for every student. Second, `#| echo: false` on every chunk that
renders a **learnr2** widget
([`student_info()`](https://ppbds.github.io/learnr2/reference/student_info.md),
[`question()`](https://ppbds.github.io/learnr2/reference/question.md),
[`download_answers_button()`](https://ppbds.github.io/learnr2/reference/download_answers_button.md)),
so the student sees the widget and not the R code that produced it.
[`learnr2::check_tutorial()`](https://ppbds.github.io/learnr2/reference/check_tutorial.md)
checks both, along with the boilerplate above.

AI tutorials begin with an *Introduction* which provides a summary of
the key packages/functions which the tutorial will cover. The
Introduction continues with a series of exercises which set up the
repo/project/QMD in which most of the tutorial will be completed.

After the Introduction, there are 1 or 2 sections — the official
**learnr** nomenclature, kept here, is *Topics* — which are the meat of
the tutorial.

The last section is the *Summary*. It starts with the same overview with
which the Introduction began, but in the past tense. It then has a
couple of exercises which finish up the tutorial by using
`quarto publish gh-pages analysis.qmd` to create a webpage featuring the
cool plots which the student has created. The URL for this new webpage
is usually the answer to the last exercise in Summary, thereby
completing the tutorial.

Anytime you ask a student to execute something in the R Terminal, you
confirm that they have done so with CP/CR, the abbreviation for
**C**opy/**P**aste the **C**ommand/**R**esponse.

**learnr2** has no equivalent of **tutorial.helpers**’s
`make_exercise()` and `check_current_tutorial()`, which generated and
renumbered exercises. Number exercises and chunk labels by hand.
[`learnr2::check_tutorial()`](https://ppbds.github.io/learnr2/reference/check_tutorial.md)
will tell you about a missing or duplicated label, a widget chunk
without `echo: false`, or missing boilerplate, but it does not renumber
anything.
[`learnr2::show_file()`](https://ppbds.github.io/learnr2/reference/show_file.md)
is ported from **tutorial.helpers** and does the same job, for students
in their own R session and for you when reading a student’s QMD.

In olden days, students always needed more practice working in a Quarto
document (the QMD) and the R Terminal at the same time. Good data
scientists used to go back and forth between these two modes, writing
something in the QMD, executing it in the R Terminal, editing the QMD,
executing again, and so on. We used to force students to do that
repeatedly.

But that was the pre-AI world. With AI, we rarely edit our Quarto
documents directly. Instead, we tell the AI what we want and it edits
and then renders the Quarto document, usually showing us the result as
an HTML file, viewable in the browser. Our purpose is no longer to teach
students how to code. The AI codes. Our purpose is to teach students how
to ensure that the results produced by the AI are correct.

> *Students no longer code. They check.*

Tutorials are divided into *Topics* that appear in the table of contents
at the side of the page. To create these topics, we include a double
hash (##) before the text. This is also called the *topic title*. Use
[sentence
case](https://apastyle.apa.org/style-grammar-guidelines/capitalization/sentence-case).
On the line after the topic title, put three hashes. This ensures that
students will see the introductory text before they see the first
exercise.

**learnr2** reveals a tutorial one section at a time, behind
**Continue** buttons. Every `##` and `###` heading is a stop, and so is
a bare `###` line with no text after it: the content below it stays
hidden until the student clicks a button that says just “Continue”, and
no heading is shown. By default the table of contents cannot be used to
read ahead – entries for sections the student has not reached are dimmed
and inert, lighting up as each is unlocked – and a Continue button does
not work until every question above it has been submitted (see *Submit
once, then it’s locked*, below). If a particular tutorial should let
students roam, add
`learnr2::tutorial_options(allow_skip = TRUE, require_submission = FALSE)`
in an `echo: false` chunk.

### Topics

Each topic begins with a sentence or two about what this group of
exercises is trying to accomplish. Example:

``` default
## Interacting with sites with `GET()`

In order to get data from an API, we use the **httr** package. 
The package is designed to imitate standard HTTP in R. 
Read more about HTTP [here](https://www.jmarshall.com/easy/http/).

### Exercise 1
```

The link will be formatted correctly once the tutorial is rendered.
Topic introductions will sometimes have two parts: the introductory text
as above and a plot which will be replicated in this portion of the
tutorial. Those two parts are generally separated by a bare `###`.

After the last exercise in a topic, put a bare `###` and then give a two
sentence summary about what this topic accomplished. A topic is a 10
minute transfer of knowledge from you to the student. At the beginning,
you mentioned its purpose. Conclude by tying things back to that
original purpose. Often, these “purposes” will be fairly trivial: You
promised to go through an example of a scatter plot and, in fact, you
did. And that is OK! We are not writing poetry. Not every topic leads to
salvation.

That closing knowledge drop should take a broader view than the
exercises did. If the topic has involved creating a scatter plot, then
the last exercise will be putting the final touches on that scatter
plot, and the last knowledge drop should be something about scatter
plots in general, not a minor point about this particular one.

One or two high quality links, specifically relevant to this topic,
should be included/explained at either the beginning or end of a topic,
unless the topic is very short.

### Questions

There are two types of text questions: 1) those that provide the
students with the correct answer, after they have submitted their own
answer, and, 2) those that do not provide an answer. Both are
[`learnr2::question()`](https://ppbds.github.io/learnr2/reference/question.md)
calls. The `type` argument tells them apart. Examples:

```` default
### Exercise 6

```{r}
#| label: definitions-6
#| echo: false
learnr2::question(
  "Explain potential outcomes in about two sentences.",
  learnr2::answer(
    "This is where we place the correct answer. It will appear only after
    students have submitted their own answers. Note that we do not need to
    wrap the answer text by hand.",
    correct = TRUE
  ),
  type = "reflection"
)
``` 
````

For the
[`answer()`](https://ppbds.github.io/learnr2/reference/answer.md) text,
you should provide an **excellent** answer. We want to allow students to
check for themselves that they got, more or less, the correct answer.
Note that `type = "reflection"` *locks* the student’s response once
submitted. This means that, after they see our answer, students can’t
modify their own. The response box grows with what the student types, so
there is no `rows` argument to set.

#### Submit once, then it’s locked

Every question in a tutorial – CP/CR, a pasted screenshot, a written
answer, anything where the student supplies text or an image – should be
`type = "reflection"`, and that is what every template below uses. Two
things follow from it, and both are deliberate:

1.  The student cannot advance until she has submitted something. By
    default (`learnr2::tutorial_options(require_submission = TRUE)`),
    the Continue button at the end of a section is disabled, with a note
    under it, until every question above it has been submitted. She can
    type anything, but she must submit.
2.  Once she has submitted, she cannot change it.

Why? First, we always want to show students the right answer: our answer
chunk runs right after their submission, and the whole method depends on
their comparing the two. Second, if we show the right answer *and* leave
their box editable, some number of students – small, perhaps, but not
zero – will copy our answer back into the box in which they should have
submitted their own. Locking the box removes the temptation. Requiring a
submission removes the option of clicking past the question and filling
it in later from our answer.

`type = "reflection_editable"` still exists for the questions where
there is no right answer to copy: the minutes question at the end of
every tutorial, and any question whose answer is a URL of the student’s
own, such as the address of their repository or their published page. A
wrong URL is the commonest reason a student resubmits, so those stay
editable. Don’t reach for it otherwise.

Unlike `learnr::question_text()`, where the prompt was prose above the
chunk and the question itself got `NULL` for text, a
[`learnr2::question()`](https://ppbds.github.io/learnr2/reference/question.md)
always carries its prompt in `text`: that string is what the student
sees in the question box, what is saved with their answer, and what
appears beside it in the downloaded file. Put the question there, and
keep any longer set-up prose above the chunk. (If the wording really
belongs on the page as a paragraph, pass `show_text = FALSE` and repeat
it in `text` anyway, for the saved data and screen readers.)

Always specify (approximately) how much you want students to write.
Reasonable units are: one sentence, two sentences and a paragraph. Pick
one of these three unless you have a good reason not to. But be wary of
asking for more than a sentence, unless you just want an AI answer. The
ideal question is easier for a student to just answer than to ask AI.

The purpose of these questions is to ensure that students understand
concepts.

> *You can’t check the AI’s work if you don’t understand the underlying
> concepts which the code is implementing.*

For paragraph questions, you should mention specific words or phrases
which the students should include in their answers. If your suggested
answer includes the word “validity,” for example, then tell the students
to include (and define) validity as part of their answer.

However, for many written questions, we don’t provide a model answer at
all. This format is most commonly used for “process” questions in which
we have told students to do something and then confirm that they have
done it by copying/pasting the result from a command. These are still
`type = "reflection"` – they lock on submit like every other question –
but pass no
[`answer()`](https://ppbds.github.io/learnr2/reference/answer.md), so
nothing is revealed. What the student compares against is our answer
chunk after the next Continue. The template for one, in full, looks like
this:

```` default
### Exercise 7

<!-- XX: The instructions for this step go here, as prose. -->

```{r}
#| label: exercise-7
#| echo: false
learnr2::question(
  'In the R Terminal, run show_file("analysis.qmd", chunk = "Last"). CP/CR.',
  type = "reflection"
)
```

###

```{r}
#| label: exercise-7-answer
#| echo: true
# XX: our code, which both runs and is shown
```

###
````

The question’s `text` will almost always be the CP/CR instruction
itself, often `show_file(chunk = "Last")`, so that the thing the student
is asked to paste sits right above the box they paste it into. The chunk
after the first bare `###` is *our answer*. It runs when we render the
tutorial, which ensures our code is correct, and its output – a printed
tibble, summary statistics, or plot – is shown to students after they
click Continue, giving them something concrete to check their work
against. Label it with the exercise’s label plus `-answer`.
`#| echo: true` shows students our code as well as its output – we often
show students our code so that they learn something from comparing it
with their own. In output-focused tutorials, `#| echo: false` to show
just the result is fine. The second bare `###` makes the student pause
on our answer before the knowledge drop that follows.

#### The flow of an exercise

Each exercise should have a *flow* which requires that students hit the
Continue button at least once.

- Begin with a *Start*: a sentence or two of knowledge and/or the
  instructions themselves. If the Start runs longer than two sentences,
  put a bare `###` after it so the question arrives on its own, after a
  Continue. If it is short enough that students will actually read it,
  the question chunk can follow directly.

- Do not expect students to read more than two sentences of text at a
  time. After two sentences, you almost always want a bare `###` so that
  students get a break. They won’t read more than two sentences without
  one.

- There is a danger that students will just click Continue until they
  see a question and, only then, start reading. There is little we can
  do about that. However, we can take advantage of students’ tendency to
  read the sentence or two which precedes the question fairly closely.
  This is a great place for teaching, since students can’t skip it: they
  don’t know whether it provides context they need to answer.

- The question chunk is always followed by a bare `###`. We want a
  student to pause after she has submitted her answer, so that she is
  more likely to consider our answer and compare it with her own before
  moving on.

- The last part of an exercise is the end, our main opportunity to drop
  some knowledge. The last part of a topic is one more knowledge drop,
  after the final exercise, that takes the broader view described under
  *Topics* above.

#### Code cells

**learnr2** does support in-page code cells –
[webr](https://github.com/cardiomoon/webr) chunks that run R in the
student’s browser, with `.hint` and `.solution` blocks tied to them. The
bundled `hello-learnr2` tutorial shows every variant. AI-era tutorials
rarely use them, because the student’s work happens in her own QMD, not
on the tutorial page. If you do use one, the old rules still hold. Every
cell should print something, so the student sees what her code did. A
hint shows the shape of the answer with `...` where the student must
fill something in, and if there are several hints the *last* one must
carry the key information, since that is the one the student ends up
looking at. The learning curve is measured in how many new characters
each cell asks for relative to the one before – fewer is better, so
split a long answer across cells.

### Knowledge drops

The most difficult part of tutorial creation is writing the “knowledge
drops,” the snippets of wisdom (and the associated links) which are used
at the end of each exercise. These generally come in two categories:
details about R packages/websites and background information about the
substantive data science problem at hand.

Do not expect this to be easy! Good knowledge drops are hard. Make them
short. Students will not read more than a sentence or two.

Perhaps the best place for a knowledge drop, especially for written
questions, is at the start of the exercise. That is, instead of just
asking the question immediately, provide a sentence or two of knowledge
even if this information is not really needed to answer the question.
Students tend to read those sentences closely since they might be
relevant to the question they need to answer.

Rhetorical questions (almost) always work poorly for knowledge drops.

A knowledge drop should not be a road sign. Example: “In the next
section we will explore the data further.” Don’t waste time telling
students what you expect to do next, or what you have just completed
doing. Teach them something real!

In normal, output-focused tutorials, the most important knowledge drops
mention *packages* which we want students to be aware of — a map of the
infrastructure. Since students don’t write the code, they rarely need
individual function names. When a transformation matters, teach the
concept, not the function which does it. Modeling tutorials are the
exception: there the modeling functions themselves, like `reg_linear()`
and `plot_predictions()`, are the curriculum, so knowledge drops may and
should name them.

#### Advice for knowledge drops

- Not sure what knowledge to drop? Look up the help page for the
  package, or one of the functions, used in the topic. The help page
  will have two areas of interest: arguments which were not used in the
  topic but are worth knowing about, and related functions – the “Useful
  filter functions” section of `?dplyr::filter`, or the “See also”
  section of `?arrange`. In the age of AI, turn what you find into a
  sentence about what the *package* can do or what the *concept* is,
  rather than a sentence about the function’s signature. The student
  will not type it, but she needs to know it exists in order to ask for
  it.

- Use high quality links. The second edition of [*R for Data
  Science*](https://r4ds.hadley.nz/) is amazing. Link to it as often as
  you can. Anything associated with [Posit](https://posit.co/) is high
  quality, including the [Tidyverse](https://tidyverse.org/) and
  [Tidymodels](https://www.tidymodels.org/) sites.

- Avoid links to low quality sites like `https://rdrr.io/`,
  `https://www.rdocumentation.org/`, and `https://www.datamentor.io/`.
  Any site which uses ads should be avoided.

- When a link to documentation is warranted, link to the package’s own
  site for **tidyverse** packages
  (e.g. [`arrange()`](https://dplyr.tidyverse.org/reference/arrange.html))
  and to the `stat.ethz.ch` server, home base for the core R developers,
  for base R
  (e.g. [`cut()`](https://stat.ethz.ch/R-manual/R-devel/library/base/html/cut.html)).

- One concise pattern provides both the command which brings up a help
  page and a link to it:

      See `?readr::locale` for [details](https://readr.tidyverse.org/articles/locales.html).

### Inputs

In addition to the `.qmd`, a tutorial will often use other inputs. The
two most common locations for storing these inputs are `data` and
`images` directories at the same level as the `.qmd` file. Relative
paths in the tutorial resolve against the `.qmd`’s own directory, both
when you render it and when
[`run_tutorial()`](https://ppbds.github.io/learnr2/reference/run_tutorial.md)
copies the directory to render it, so these names are a convention
rather than a requirement – but stick to them.

#### Data

If you need an R object for our-answer chunks throughout a tutorial,
create it in a `{r}` chunk near the top of the file with
`#| include: false`. Every `{r}` chunk in a tutorial shares one
**knitr** session at render time, so later chunks can use it.

Be wary of code which downloads data from the web. The tutorial is
rendered wherever it is built – your laptop, CI, a student’s own machine
via
[`run_tutorial()`](https://ppbds.github.io/learnr2/reference/run_tutorial.md)
– and a download that fails there breaks the render. Instead, save the
code which downloaded the data and then place that object in an RDS file
in the `data` directory. Here is an example from the “Wrangling Census
data with Tidyverse tools” tutorial from the
[**tidycensus.tutorials**](https://ppbds.github.io/tidycensus.tutorials/)
package.

``` default
median_age <- get_acs(geography = "county",
                      variables = "B01002_001",
                      year = 2020)
write_rds(median_age, "data/median_age.rds")

median_age <- read_rds("data/median_age.rds")
```

The first two commands download data and save it to an RDS file in the
`data` directory.

This code assumes that you are located in the same directory as the
`.qmd` file. You only run those commands once, and then you comment them
out because you don’t want them re-run each time the tutorial is
rendered. The `read_rds()` call is never commented out because we always
need the `median_age` object.

When designing tutorials which use objects like `median_age`, we
generally write two questions. The first has the student run the
download code themselves. The second informs students that we have,
behind the scenes, already assigned the result to an R object, and asks
them to print that object. We don’t have them do the assignment
themselves, since we prefer questions that generate visible output. Our
answer chunk then shows that printed output — not the code — so students
can check their result against ours.

We use a similar approach with models which can take awhile to fit.
Example:

``` default
fit_gauss <- brm(formula = biden ~ 1,
                data = poll_data,
                refresh = 0,
                silent = 2,
                seed = 9)
write_rds(fit_gauss, "data/fit_gauss.rds")

fit_gauss <- read_rds("data/fit_gauss.rds")
```

Again, this code only works if you are in the tutorial directory, not in
the higher directory of the R project itself. Also, the first two
commands are commented out, unless you are running them by hand to
create the object.

What happens if the data is too large? First, we generally rely on
written exercises: students run the required commands and then
copy/paste the command/response. Second, we create small versions of
this big data in that top-of-file chunk, so that our-answer chunks
render quickly. Also, for any package on CRAN, we need to keep the
overall size of the package as small as possible.

Files in `data` are used at render time, when the `.qmd` is turned into
HTML, for making plots or anything else our-answer chunks need. They are
*not* automatically available to
[webr](https://github.com/cardiomoon/webr) code cells, which run in the
student’s browser and have no access to the package’s files. In the age
of AI that rarely matters: we make little use of in-page code cells.
Instead, we have students use AI to edit their own Quarto documents
directly. Any data or R objects which they need must be created by them,
which is probably better anyway.

#### Images

To add images to a tutorial, first make a directory called `images` in
the folder that contains the `.qmd`. Store all images for that tutorial
there. You can work with those files in all the usual ways.

Add an image with plain Markdown, in the place where you want it to
appear:

``` default
![](images/example.png){width=90%}
```

Because students will complete the tutorials using screens of very
different widths, the `{width=90%}` attribute is a good habit: images
then appear at a sensible size regardless of whether students are using
a phone screen or a big monitor. There is no chunk, so there is nothing
to label or hide.

#### Complex text

You sometimes want to include “complex” text in a tutorial. This is most
common when trying to teach students how to use R code chunks and other
strings which Quarto wants to process in certain ways. Since a
**learnr2** tutorial *is* a Quarto document, the tools this vignette
itself uses are available to you: a block fenced by four backticks and
`{verbatim}` displays everything inside it exactly as typed, including
complete `{r}` chunks with their three-backtick fences, with no
execution and no highlighting. (The `<pre><code>` trick that classic R
Markdown tutorials needed is unnecessary here.)

The one case `{verbatim}` doesn’t cover is *inline* code that you want
to show rather than run, in the middle of a sentence – the literal text
`` `r x` ``. Wrapping it in extra backticks does not work. Quarto still
evaluates it, and this very paragraph broke the vignette’s render the
first time, written that way. Spell the backticks as the HTML entity
instead: `<code>&#96;r x&#96;</code>` renders as the literal syntax,
because there is no backtick character in the source for Quarto to
match.

## Tutorial Introduction

Students need some background in order to complete these sorts of
tutorials, some familiarity with R, GitHub and so on. Students should
have completed the “Getting Started” tutorial from the
[**tutorial.helpers**](https://CRAN.R-project.org/package=tutorial.helpers)
package. They should also complete the first four VS Code tutorials
(i.e., “Orientation,” “Workflow,” “Code,” and “Quarto”) from
[**vscode.tutorials**](https://ppbds.github.io/vscode.tutorials/).

Always begin by having students set up a repo and a Quarto document to
work in. Again, you must replace `XX` with something sensible and
usually different from the other `XX`’s. So, in the below example, the
name of the repo and the title of the QMD will be different even though
we hold their places with `XX` in both cases.

```` default
### Exercise 1

You should be connected to a repo named `r4ds-1`. If you are not, create one and connect to it.

You need two R Terminals: one for running this tutorial and one for your exercises.

Create a new Quarto Document and save it as `analysis.qmd`. Add a YAML header at the top with a title (`"Analyzing the Billboard 100"`) and your name as author. 

Render the document by running `quarto render` in the bash Terminal. Open the rendered `analysis.html` file in a new tab by right clicking it in the Explorer and selecting "Open with Live Server". When you run `quarto render` from now on that tab will be updated with the newly rendered file.

Create a `.gitignore` file with `analysis_files` on the first line and then a blank line. Commit and push.

If `show_file()` fails, it is probably because you have not yet loaded `library(learnr2)` in the R Terminal.

```{r}
#| label: introduction-1
#| echo: false
learnr2::question(
  'In the R Terminal, run show_file(".gitignore"). CP/CR.',
  type = "reflection"
)
```

### 

<!-- XX: Insert a knowledge drop related to this project. -->

<!-- XX: By default, the next two questions just mention tidyverse. If there is more than one required library, you can just add those libraries to these steps, adjusting the grammar as needed. Or, you might have separate questions for each library, thereby providing more room for knowledge drops. -->
````

Feel free to copy/paste this question as-is, replacing `XX` with
whatever makes sense for your assignment. That is, you need to provide
your own repo name, Quarto document title and so on. The repo name
should be descriptive and also not likely to have conflicts with other
repos in the students GitHub account, i.e., `golf-scores` not
`project-1`.

You do not need to use `analysis.qmd` as the name of the QMD file which
the student creates. But using the same name doesn’t hurt anything and
is convenient since it decreases the number of things which the tutorial
author needs to change.

You are, obviously, responsible for adding a knowledge drop which
teaches the students something about the larger topic. The most
important things to mention are useful packages and functions.

The second question in the Introduction is usually:

```` default
### Exercise 2

In your QMD, put `library(tidyverse)` in a new code chunk. Render the file by running `quarto render` in the bash Terminal.

Notice that the file does not look good because the code is visible and there are annoying messages. To take care of this, add `#| message: false` to remove all the messages in this setup chunk. Also, add the following to the YAML header to remove all code echoes from the HTML:

```yaml
execute: 
  echo: false
```

Render the file again, using `quarto render`. Only the title and author should appear in the HTML.

```{r}
#| label: introduction-2
#| echo: false
learnr2::question(
  'In the R Terminal, run show_file("analysis.qmd", chunk = "Last"). CP/CR.',
  type = "reflection"
)
```

### 

<!-- XX: Insert a knowledge drop related to this project. -->
````

The third question generally loads the **tidyverse** library into the R
Terminal:

```` default
### Exercise 3

Place your cursor in the QMD file on the `library(tidyverse)` line. Use `Cmd/Ctrl + Enter` to execute that line.

Note how this command causes `library(tidyverse)` to be copied down to the R Terminal and then executed. 

```{r}
#| label: introduction-3
#| echo: false
learnr2::question("CP/CR.", type = "reflection")
```

###

<!-- XX: Insert a knowledge drop related to this project. -->
````

If the target audience for the tutorial is more experienced, you can be
less didactic, leaving out several of these instructions. You could also
add more steps, like loading more libraries at once.

I recommend offering these explicit instructions in every tutorial.
First, students need lots of practice. Second, each time you tell them
to add something to the QMD, you give yourself an opportunity for a
knowledge drop. The same applies when you tell students to execute, in
the R Terminal, a new addition to the QMD.

```` default
### Exercise 4

<!-- XX: Delete this question if you do not make use of a `data` directory in this tutorial. -->

Create a `data` directory at the top level of the `XX` repo. This is a good place to store any data that you are working with.

```{r}
#| label: introduction-4
#| echo: false
learnr2::question("In the bash Terminal, run `ls`. CP/CR.", type = "reflection")
```

###

You answer should look something like this:

```{.output}
$ ls
README.md  analysis.html  analysis.qmd  analysis_files  data
```

###

<!-- XX: If you have downloaded some data, then you might want to create the tibbles that you will use here. (Of course, you also need to create those tibbles in a top-of-file chunk so that our-answer chunks will run.) -->
````

Note that we state the goal — create a `data` directory — rather than
dictating the command. Students will usually have AI do it, which is
fine. In introductory tutorials, though, when students are meeting these
tools for the first time, you ought to provide the specific commands —
for example, having them run
[`getwd()`](https://rdrr.io/r/base/getwd.html), `dir.create("data")`,
and [`list.files()`](https://rdrr.io/r/base/list.files.html) in the R
Terminal — so they see exactly what is happening.

## Tutorial Topics

You will probably have one or two Topics, in between the Introduction
and Summary. Any tutorial which both uses a lot of AI and is supposed to
take an hour or so will only have, at most, two Topics.

``` default
## XX: First topic (use sentence case)

<!-- XX: Mention the packages/functions which you plan on covering in this Topic. Not everything mentioned here is specified in the Introduction/Summary, but everything in Introduction/Summary is referenced in one of these topic introductions, the space before Exercise 1 in each topic. -->
```

If you are downloading some data, the natural place to do so is in the
first exercise of a Section.

```` default
### Exercise 1

<!-- XX: In this question, "XX" is the full name of the file, like "cheeses.xlsx". -->

We begin by downloading XX directly from GitHub to the `data` directory using `download.file()`. 

In the R Terminal, run:

```{.r filename="R Terminal"}
download.file(
  "https://github.com/PPBDS/ai.tutorials/raw/refs/heads/main/inst/tutorials/r4ds-2/data/cheeses.xlsx",
  destfile = "data/XX"
)
```

```{r}
#| label: cheese-1
#| echo: false
learnr2::question("CP/CR.", type = "reflection")
```

###

<!-- XX: Insert a knowledge drop related to this project. -->
````

The meat of a Topic is a run of questions which each ask the student to
have AI do one of two things: calculate some summary statistics, or make
a plot. Often these are combined — make a plot of summary statistics.
That is how we do data science with AI, and it is why these are the
questions worth practicing. The student is not practicing coding. She is
practicing *checking*: making sure that the AI has not made a mistake
or, more commonly, that she has not misunderstood the data. The end of a
Topic always finishes up with a plot. The last four questions set up and
then guide the student to creating that plot. If you want the student to
mimic a plot, you can place it in the `images` subdirectory and show it
with `![](images/plot.png){width=90%}`.

After the student submits and hits Continue, show her the same summary
statistics or the same plot, calculated on the fly by our answer chunk,
so she has something concrete to check her AI-generated work against.
Then say something educational: something the AI does not know,
something you might say to a student whose shoulder you are looking
over. That is the knowledge drop, and it is the part only you can write.

Students never show *their* code in the rendered document — readers of
an analysis want the graphics, not the code. But we, when writing
tutorials, often show students *our* code so that they learn something.
At a minimum, show the *result*. Add `#| echo: true` when the code
itself is worth studying. Because the answer chunk really runs when the
tutorial renders, it is also the test that our code works. A tutorial
written this way needs far less separate testing than a classic one did.

Consider this example:

```` default
### Exercise 6

Prompt AI to generate R code that ... Add the code to your QMD in a new chunk. Place your cursor on the first line of the code and run `Cmd/Ctrl + Enter`.

```{r}
#| label: something-1
#| echo: false
learnr2::question(
  'In the R Terminal, run show_file("analysis.qmd", chunk = "Last"). CP/CR.',
  type = "reflection"
)
```

###

```{r}
#| label: something-1-answer
#| echo: false
# XX: Insert code that produces the correct result — a plot, summary statistics, or printed tibble. With echo: false, students see only the output; use echo: true when you want them to study the code too.
```

### 

<!-- XX: Insert a knowledge drop related to this project. -->
````

With `#| echo: false`, students see only the output of the chunk — a
plot, printed tibble, or other result — not the code itself. Use
`#| echo: true` when the code is worth studying. If there is no
meaningful output to show, omit the answer chunk or set `#| eval: false`
explicitly.

## Plotting Questions

Plotting exercises are generally handled with a short sequence of
questions. Prior to these, the tutorial will probably have the student
practice gathering, organizing, and cleaning the data.

The first of these questions ensures that the student’s data matches
ours. We show our result — the printed code that produces our tibble —
in an answer chunk, and ask students to copy and paste their own pipe
and compare. We check their code with
[`show_file()`](https://ppbds.github.io/learnr2/reference/show_file.md).

```` default
### Exercise 3

Before creating a plot, we need to ensure that your data matches ours. Run your pipe in the R Terminal and compare your output to the result shown below.

```{r}
#| label: xx-first-topic-3
#| echo: false
learnr2::question(
  'In the R Terminal, run show_file("analysis.qmd", chunk = "Last"). CP/CR.',
  type = "reflection"
)
```

###

```{r}
#| label: xx-first-topic-3-answer
#| echo: false
# XX: Insert code that prints the tibble students should have at this stage.
```

###

<!-- XX: Insert a knowledge drop related to this project. -->
````

Note that the numbering of these questions is arbitrary. Just keep the
`### Exercise N` headers and the `-N` in the labels in step as you add
and remove exercises, and run
[`learnr2::check_tutorial()`](https://ppbds.github.io/learnr2/reference/check_tutorial.md)
to catch a duplicate.

The second question tells the student to, in the QMD, assign the result
of the pipe to a new variable, often `x`. We then tell the student to
`Cmd/Ctrl + Enter` this code so that the workspace includes a copy of
`x`.

```` default
### Exercise 4

Within the latest code chunk, assign the result of the pipe to `x`.

Place your cursor on the line where the pipe is assigned to `x`, run `Cmd/Ctrl + Enter`, thus ensuring that the workspace also includes a copy of `x`.

```{r}
#| label: xx-first-topic-4
#| echo: false
learnr2::question("CP/CR.", type = "reflection")
```

<!-- XX: Show x here. -->

###

<!-- XX: Insert a knowledge drop related to this project. -->
````

Note that we need `x` to be created in the QMD, not just in the R
Terminal, because later chunks will use `x` to create the plot.

Caching gets its own questions — never fold `#| cache: true` into
another step. Since the chunk already holds only the assignment to `x`,
no cleanup is needed. The next two questions cache the chunk and then
update `.gitignore`.

```` default
### Exercise 5

Add the option `#| cache: true` to the chunk which creates `x`. This causes Quarto to cache the results of the chunk. The next time you render your QMD, as long as you have not changed the code, Quarto will just load up the saved object.

Run `quarto render` in the bash Terminal. Rendering creates an `analysis_cache` directory next to the QMD.

```{r}
#| label: xx-first-topic-5
#| echo: false
learnr2::question("In the bash Terminal, run `ls`. CP/CR.", type = "reflection")
```

###

<!-- XX: Insert a knowledge drop related to this project. -->
````

```` default
### Exercise 6

Add `analysis_cache` to the `.gitignore`. The contents of the cache directory do not belong on GitHub.

```{r}
#| label: xx-first-topic-6
#| echo: false
learnr2::question(
  'In the R Terminal, run show_file(".gitignore"). CP/CR.',
  type = "reflection"
)
```

###

<!-- XX: Insert a knowledge drop related to this project. -->
````

The next question tells the student to type `x` in the R Terminal,
followed by “CP/CR.” The purpose is both to have the student look at the
tibble and also to set the stage for the actual graphics question. In
defining `x`, you should probably require that the students keep only a
reasonable number of variables.

```` default
### Exercise 7

Within the R Terminal, type `x`, which we previously assigned to a pipe and ran in the R Terminal. Hit `Enter`.

```{r}
#| label: xx-first-topic-7
#| echo: false
learnr2::question("CP/CR.", type = "reflection")
```

###

Our result:

```{r}
#| label: xx-first-topic-7-answer
#| echo: false
# x
```

###

<!-- XX: Insert a knowledge drop related to this project. -->
````

This also reminds students that they will often need to tell AI the
variables in `x`, if they are using a chat interface, most easily by
just copy/pasting the top of `x`.

Could these questions be combined into one? Probably. But spreading
things has two advantages. First, it ensures that even the weaker
students do not get lost. Second, it provides us with more opportunities
to drop some knowledge.

Sometimes, though, a run of small steps doesn’t deserve a question each.
Then give the steps as plain instructions and end with one screenshot
question, asking for a screen that only looks right if every step was
done correctly. [Translating learnr
Tutorials](https://ppbds.github.io/learnr2/articles/translating.md)
describes this and the other uses of screenshot questions.

Now, we can move on to the plotting question. In the age of AI, students
will have AI write code for their plot. They will do that while
specifying that their data is `x` from earlier. The student will add
their new code to a new code chunk and render. Because the result is an
image, the student submits a *screenshot* of her rendered plot, pasted
into an `allow_image = TRUE` question, rather than her code via
[`show_file()`](https://ppbds.github.io/learnr2/reference/show_file.md).
A screenshot proves she drew the right picture, which is what we are
checking. Code proves only that she has code. Use
[`show_file()`](https://ppbds.github.io/learnr2/reference/show_file.md)
for exercises whose result is text, such as a printed tibble or summary
statistics.

```` default
### Exercise 8

Ask AI to generate R code that uses `x` to plot a basic graph showing XX ... Mention you want to use the data from `x`. If using a chat interface copy/paste the `x` you ran in the R Terminal with the resulting tibble. You only need the top 3 lines, mainly to include column names.

Consider adding a title, subtitle, and caption. If axis labels would be useful, add them, but if unnecessary, don't bother. Don't assign the code for the plot to any variable. Put the plot code in a new code chunk. Run `quarto render` to ensure that everything works. Make your plot look nice.

Take a screenshot of the plot in your rendered page and paste it below.

```{r}
#| label: xx-first-topic-8
#| echo: false
learnr2::question(
  "Paste a screenshot of your plot.",
  type = "reflection",
  allow_image = TRUE
)
```

###

Our result:

```{r}
#| label: xx-first-topic-8-answer
#| echo: false
# XX: Insert plotting code. With echo: false, students see only the plot, not this code. Make sure the plot has a subtitle that states the take-away message and uses clean, concise code.
```

###

<!-- XX: Insert a knowledge drop related to this project. -->
````

Create a few exercises where students iteratively improve a plot.
Perhaps adding features and themes. Since students are using AI to
generate plots, they can make more of them. They need lots of practice
evaluating and improving AI outputs.

## Tutorial Summary

Once you have completed one or two Topics, it is time for the Summary
section.

``` default
## Summary

<!-- XX: The exact same two to four sentences about the main packages/functions used in the Introduction, but written here in the past tense. You made a promise and you kept it.  -->
```

The last three questions are fairly self-explanatory.

```` default
### Exercise 1

Run `quarto render` to ensure that everything works.  The resulting HTML page should be attractive, showing clean versions of your plot(s).

```{r}
#| label: summary-1
#| echo: false
learnr2::question(
  'At the R Terminal, run show_file("analysis.qmd"). CP/CR.',
  type = "reflection"
)
```

### 

<!-- XX: Insert a knowledge drop related to this project. -->
````

```` default
### Exercise 2

Publish your rendered QMD to GitHub Pages. In the bash Terminal --- not the R Terminal! --- run:

```{.bash filename="bash Terminal"}
quarto publish gh-pages analysis.qmd
```

```{r}
#| label: summary-2
#| echo: false
learnr2::question("Copy/paste the resulting URL below.", type = "reflection")
```

### 

<!-- XX: Insert a knowledge drop related to this project. -->
````

```` default
### Exercise 3

Commit and push all your files.

```{r}
#| label: summary-3
#| echo: false
learnr2::question("Copy/paste the URL to your GitHub repo.", type = "reflection")
```

### 

<!-- XX: The tutorial is now over. Add any necessary acknowledgements and/or provide a link to further high quality readings, ideally readings which you mentioned in at least one knowledge drop above. -->
````

The minutes question and
[`download_answers_button()`](https://ppbds.github.io/learnr2/reference/download_answers_button.md)
chunks from the Overview come after this, at the very end of the file.

In the age of AI, the purpose of a tutorial is to teach students how to
create with AI. We do that by forcing them to practice, and by providing
intelligent advice along the way.

## Tutorials for a book

A common use case is a collection of tutorials for a book. Consider the
[**r4ds.tutorials**](https://ppbds.github.io/r4ds.tutorials/) package, a
companion to [*R for Data Science (2e)*](https://r4ds.hadley.nz/) by
Hadley Wickham, Mine Çetinkaya-Rundel, and Garrett Grolemund.

Instructors like to assign books with code. Ideally, we want our
students to read the book, working through the included code. Sadly,
very few students are so disciplined. In fact, in a large class, a
majority of the students won’t even read the book. A structured tutorial
is how the chapter actually reaches them. Students used to type in
(almost) every command the book demonstrates. Now they have AI produce
each result and check it against ours. Either way, the chapter’s code
gets exercised and its key points get made.

Some idiosyncratic advice for book-based tutorials, using *R for Data
Science* as the example:

- Do one or two of the existing tutorials before you start working on
  your own.

- Make your Introduction look like this:

&nbsp;

    This tutorial covers [Chapter 20: Spreadsheets](https://r4ds.hadley.nz/spreadsheets.html)
    from [*R for Data Science (2e)*](https://r4ds.hadley.nz/) by Hadley Wickham,
    Mine Çetinkaya-Rundel, and Garrett Grolemund. You will learn how to get data from Excel
    spreadsheets using [`read_excel()`](https://readxl.tidyverse.org/reference/read_excel.html)
    from the [**readxl**](https://readxl.tidyverse.org/) package and Google sheets using
    [`read_sheet()`](https://googlesheets4.tidyverse.org/reference/range_read.html) from
    the [**googlesheets4**](https://googlesheets4.tidyverse.org/) package.

- The first sentence provides a link to your exact chapter as well as to
  the book and its authors. A reader should be able to click straight
  through to the matching chapter.

- We highlight some of the most important packages and functions used in
  the tutorial.

- We don’t go overboard. You can’t mention every package or every
  function used in the tutorial.

- Make your Summary look like this:

&nbsp;

    This tutorial covered [Chapter 20: Spreadsheets](https://r4ds.hadley.nz/spreadsheets.html)
    from [*R for Data Science (2e)*](https://r4ds.hadley.nz/) by Hadley Wickham,
    Mine Çetinkaya-Rundel, and Garrett Grolemund. You have learned how to get data from Excel
    spreadsheets using [`read_excel()`](https://readxl.tidyverse.org/reference/read_excel.html)
    from the [**readxl**](https://readxl.tidyverse.org/) package and Google sheets using
    [`read_sheet()`](https://googlesheets4.tidyverse.org/reference/range_read.html) from
    the [**googlesheets4**](https://googlesheets4.tidyverse.org/) package.

    Read "[Data Organization in Spreadsheets](https://kbroman.org/dataorg/)"
    by Karl Broman and Kara Woo for great advice about organizing your data using spreadsheets.

- The first paragraph is identical to the Introduction, except that
  “covers” is replaced with “covered” and “will learn” with “have
  learned.” We began the tutorial with a promise about what students
  would learn. One hopes that we kept that promise.

- The second paragraph gives one or two pointers about the best material
  which a student might look into if she is interested in learning more
  about the broad topic of the tutorial. These pointers were also
  mentioned as knowledge drops earlier in the tutorial.

- These pointers will often (always?) be items which were mentioned in
  the book itself. Those authors, presumably, have good taste, otherwise
  you would not have selected their book in the first place.

- Regularly require students to look up the help page for a function,
  proving that they have done so by copy/pasting a portion of the help
  page. These are no-answer questions. Students need to get in the
  practice of using help, and it is one of the few things an analyst
  still does by hand.

- In most books, the authors will include more than one new thing in
  each code example. They will add two or three lines to a pipe or pass
  in two or three arguments to a function. We never want to go that
  fast. Spread out such code snippets into two or three separate
  exercises, each of which asks for the smallest possible change. We are
  building the shallowest possible learning curve.

- Our answer chunks, taken together, should cover most of the code the
  chapter demonstrates. One approach is to go through the chapter first,
  copying each snippet of example code into the answer chunk of an empty
  exercise, and only then write the prompts whose results those snippets
  produce. (If the book is freely licensed, copy the knowledge drop that
  goes with each snippet at the same time.)

- Recall the distinction between books which have a permissive license,
  meaning that we can copy/paste text at our own discretion, and those
  which do not. For the latter, you can not copy/paste text. But you can
  express, in your own words, the key points made in each chapter. In
  either case, your knowledge drops should cover the most important
  things for students to know, in your opinion, among those topics
  covered in the chapter.

- The pre-AI advice was to give each library and each data set its own
  exercise, for the practice and for the knowledge-drop slot. The AI-era
  default is one [`library()`](https://rdrr.io/r/base/library.html)
  chunk in the Introduction. Splitting it is still a legitimate choice
  for a book tutorial whose chapter introduces several packages worth a
  sentence each. Just make it deliberately.

## Appendix: Checking a tutorial

Once you are done editing a tutorial, you need to make sure it works,
either on your own behalf or before you submit a pull request to the
package maintainer. There are four ways to check, and you should do them
in this order:

1.  `learnr2::check_tutorial("inst/tutorials/<name>")` runs the static
    checks: every chunk labelled, no duplicate labels, `echo: false` on
    widget chunks, the
    [`student_info()`](https://ppbds.github.io/learnr2/reference/student_info.md)/minutes/[`download_answers_button()`](https://ppbds.github.io/learnr2/reference/download_answers_button.md)
    boilerplate present, and a few more. It takes a second and catches
    most of what a render would only show you as a wrong-looking page.

2.  `learnr2::render_tutorials("inst/tutorials/<name>")` does a real
    Quarto render into a temporary directory and errors if it fails.
    (Or, by hand, `learnr2::add_live_extension("inst/tutorials/<name>")`
    once, then `quarto render inst/tutorials/<name>/<name>.qmd`.) It is
    smart to render regularly, since it will identify syntax errors
    quickly, and a render is the only thing that runs your answer
    chunks. Open the resulting HTML in a browser and click through it:
    you are looking for anything a student shouldn’t see, most
    importantly R source code above a widget.

3.  Do a full test, which means running `devtools::check()`, the
    shortcut key for which is `Cmd/Ctrl + Shift + E`. This is the
    equivalent of `R CMD check`. It validates package structure,
    documentation, tests, and compliance with CRAN standards. A good
    result would be `0 errors ✔ | 0 warnings ✔ | 0 notes ✔`, but don’t
    worry too much about NOTES. Your package’s tests should call the two
    functions above over every tutorial. See **learnr2**’s own
    `tests/testthat/test-render-tutorials.R` for the pattern.

4.  Test your tutorial from a student’s perspective:
    `learnr2::run_tutorial("<name>", package = "<your package>")`
    renders it, serves it on a local port, and opens it in your browser.
    During development, load your package with `devtools::load_all()`
    first and
    [`run_tutorial()`](https://ppbds.github.io/learnr2/reference/run_tutorial.md)
    will read the tutorial from your source tree. Otherwise it reads
    whatever copy of your package is *installed*, which is not
    necessarily the one you just edited.

The most important check is `devtools::check()`, which you *must* do
before submitting a pull request.

### If `devtools::check()` fails

1.  Read the error message carefully. It will often provide a clue as to
    where in your code the error occurred.

2.  If that error message is not detailed enough, go to the
    `your.package.rcheck` folder, which should be located in the same
    directory as `your.package` is on your computer. This is a folder
    created by the `R CMD check` process, and it will be automatically
    deleted if the check process succeeds. If the process fails, the
    `your.package.rcheck` folder stays around so that you can examine
    it. The key file is `testthat.Rout.fail`, which should be in the
    `tests` directory. It has more details on what went wrong.

### Difficult bugs

- `devtools::check()` does not catch a package that an answer chunk uses
  but that is not in DESCRIPTION. But such a discrepancy will cause an
  error on GitHub Actions because, there, you only have access to
  packages that have been installed as part of that test. Every package
  named in any `{r}` chunk belongs under Suggests.

- [`check_tutorial()`](https://ppbds.github.io/learnr2/reference/check_tutorial.md)
  will fail a tutorial that is missing the required boilerplate – the
  [`student_info()`](https://ppbds.github.io/learnr2/reference/student_info.md)
  chunk, the minutes question, or the
  [`download_answers_button()`](https://ppbds.github.io/learnr2/reference/download_answers_button.md)
  chunk – so make sure to include these in every tutorial you create.

- Be careful of the way that GitHub is sloppy in how it deals with
  capitalization changes, especially when you change the name of a file.
  For example, you might first commit a file named `Quarto.png`. Later,
  you decide to change all file names for images to all lower case. So,
  you change the name of the file to `quarto.png`. Commit and push.
  Everything is great, right? No! Even if GitHub shows you the new file
  name, it might still have that file as `Quarto.png` internally, with
  the capital “Q.” This will cause errors when your run your checks on
  GitHub:

&nbsp;

    Error: Cannot find the file(s): "images/quarto.png"

But the file is there! You can see it! The tests work on your local
machine. The easiest solution is to delete the file (and commit that
change). And then change the name of the file to something else and use
it.
