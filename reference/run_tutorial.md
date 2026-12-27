# Run a bundled tutorial

Runs a learnr2 tutorial bundled with an installed package: renders it
into a per-user cache – or reuses that render, if nothing has changed –
and, when `open` is `TRUE`, serves it to a browser. learnr2 runs only
its own Quarto (`.qmd`) tutorials and does not depend on 'learnr'. Asked
for a classic 'learnr' tutorial (an `.Rmd`), it stops and says to run
that one with `learnr::run_tutorial()`.

## Usage

``` r
run_tutorial(
  name = NULL,
  package = "learnr2",
  output_dir = tools::R_user_dir("learnr2", "cache"),
  open = interactive(),
  refresh = FALSE
)
```

## Arguments

- name:

  Name of the tutorial to run. See
  [`available_tutorials()`](https://ppbds.github.io/learnr2/reference/available_tutorials.md).
  If `NULL`, the available tutorials in `package` are listed.

- package:

  Name of the package the tutorial is bundled with. Defaults to
  `"learnr2"`; set this to run a tutorial from another installed package
  (e.g. a 'primer.tutorials'-style content package), or from one loaded
  with
  [`pkgload::load_all()`](https://pkgload.r-lib.org/reference/load_all.html)
  (see
  [`available_tutorials()`](https://ppbds.github.io/learnr2/reference/available_tutorials.md)).

- output_dir:

  Root of the render cache. Each tutorial is rendered into
  `output_dir/<package>/<name>/`. Defaults to a persistent per-user
  directory (see
  [`tools::R_user_dir()`](https://rdrr.io/r/tools/userdir.html)), *not*
  [`tempfile()`](https://rdrr.io/r/base/tempfile.html): a persistent
  location is what makes the render cache (below) work at all, and R
  deletes its session temp directory as soon as the R process exits,
  which races with the browser actually loading the page when
  `open = TRUE` is used from `Rscript`.

- open:

  Whether to serve the tutorial and open it in a browser. Defaults to
  `TRUE` when interactive. When `TRUE`, this call blocks (like
  [`httpuv::runStaticServer()`](https://rstudio.github.io/httpuv/reference/runStaticServer.html)
  or `shiny::runApp()`) until you interrupt it (Ctrl+C, or the console's
  Stop button) – see the sections below for why. When `FALSE`, the
  tutorial is rendered (or found in the cache) and its path returned
  without serving or blocking. Note that under `Rscript` the default is
  `FALSE`, so pass `open = TRUE` explicitly there.

- refresh:

  Re-render the tutorial even if the cached render is current. Defaults
  to `FALSE`.

## Value

Path to the rendered HTML file, invisibly.

## Render cache

Rendering a Quarto tutorial takes several seconds on a laptop and well
over ten on a small cloud machine, and nothing about an installed
tutorial changes between one launch and the next. So the render is
cached: alongside the HTML in `output_dir/<package>/<name>/`, a stamp
file records the learnr2 version, a fingerprint of the files learnr2
itself puts into every page (its script, stylesheet and translations,
and the bundled 'quarto-live' extension), a fingerprint of every file in
the installed tutorial directory, and the instructor's choice of
[`student_info()`](https://ppbds.github.io/learnr2/reference/student_info.md)
fields (`LEARNR2_STUDENT_INFO`). On the next launch, if all four still
match, the cached HTML is served at once. Reinstalling the tutorial's
package, upgrading or reinstalling a changed learnr2, or changing the
fields invalidates the cache; so does `refresh = TRUE`. Before any
re-render the old copy is deleted, so files a previous version of the
tutorial had and the current one does not cannot linger.

[`prerender_tutorials()`](https://ppbds.github.io/learnr2/reference/prerender_tutorials.md)
fills the cache for every installed Quarto tutorial ahead of time – for
instance while building a container image – so that even a student's
first launch is instant.

## Serving, the fixed port, and saved answers

A reader's answers and typed exercise code are saved in the browser's
`localStorage`, keyed by the page URL (see "Progress persistence" in
[`question()`](https://ppbds.github.io/learnr2/reference/question.md)).
For them to be found again tomorrow, the URL has to be the same
tomorrow. So learnr2 always serves on one fixed port, 7446
(`getOption("learnr2.port")` overrides it), and never falls back to a
random one; and it serves the whole cache root rather than a single
tutorial, so every tutorial has its own stable address,
`http://127.0.0.1:7446/<package>/<name>/`, and no two tutorials share
saved state or get wiped together by one tutorial's "Start Over".

Because the server serves the whole cache, one server is enough for any
number of tutorials. If a learnr2 server is already running on the port
(say, in another terminal), this function renders into the cache if
needed and simply opens the tutorial's address in the browser, without
starting a second server or blocking. If the port is held by something
other than a learnr2 server, it stops with an error rather than silently
serving somewhere the browser has no saved answers for.

The cache root itself (`http://127.0.0.1:7446/`) is a small page that
forwards to the tutorial launched most recently and lists every other
rendered tutorial in the cache. That root is what a tool that only knows
the port opens – notably the "open in browser" notification VS Code and
GitHub Codespaces show when they detect a new local port – so landing on
it has to reach the tutorial rather than a 404.

## Running in GitHub Codespaces (or another remote container)

The server runs inside the container, so `http://127.0.0.1:7446/...` is
only reachable from inside it; in the browser on your own machine that
address refuses to connect. Codespaces forwards the port to a public
address, `https://<codespace>-7446.app.github.dev/`, and this function
detects a codespace (the `CODESPACE_NAME` and
`GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN` environment variables) and
prints the tutorial's forwarded address. The browser is still opened on
the local address, through the helper VS Code puts in `BROWSER`, which
forwards the port as part of opening it, just as clicking a localhost
link in the terminal does; opening the forwarded address directly can
race the port forwarding and show an empty 404 until reloaded. The
forwarded root page forwards to the tutorial too, so the "Open in
Browser" button on the port notification lands in the right place. Saved
answers are keyed by page URL, so they live under the forwarded address
and are found again as long as the codespace keeps its name.

## Why this blocks and serves over local HTTP instead of opening the file directly

Every `{webr}` exercise compiles down to Observable JS, which Quarto's
runtime loads as ES modules, and browsers refuse to load ES modules from
a `file://` URL: a rendered tutorial opened as a file shows an "OJS
runtime" error (plain
[`question()`](https://ppbds.github.io/learnr2/reference/question.md)
and
[`student_info()`](https://ppbds.github.io/learnr2/reference/student_info.md)
widgets would work, the code cells would not). So the tutorial is
served, by httpuv's static server inside this R process. A background
daemon
([`quarto::quarto_preview()`](https://quarto-dev.github.io/quarto-r/reference/quarto_preview.html))
was tried and did not reliably outlive the call. The trade-off is that
serving blocks the caller, as 'learnr”s own `run_tutorial()` (a Shiny
app) did; stop the server to get your prompt back.

## See also

[`prerender_tutorials()`](https://ppbds.github.io/learnr2/reference/prerender_tutorials.md)
to fill the render cache in advance.

## Examples

``` r
# With no `name`, just lists the tutorials that can be run.
run_tutorial()
#> Available tutorials in learnr2:
#>   - hello-learnr2

# Render without serving (open = FALSE), into a temporary directory
# rather than the user cache. Calling it again would reuse this render;
# pass refresh = TRUE to force a new one. Runs only interactively, with the
# Quarto command line tool installed: a full tutorial takes several
# seconds to render.
if (interactive() && !is.null(quarto::quarto_path())) {
  out <- tempfile()
  html <- run_tutorial("hello-learnr2", output_dir = out, open = FALSE)
  file.exists(html)
  unlink(out, recursive = TRUE)
}

# Not run: with open = TRUE, starts a local web server that blocks the
# session until interrupted.
if (FALSE) { # \dontrun{
run_tutorial("hello-learnr2")
} # }
```
