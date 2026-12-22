# MCM/ICM LaTeX and submission workflow

Use this skill when creating the paper workspace, writing the solution, generating the AI-use report, compiling, or running the final audit.

## Template and toolchain

- Default engine: pdfLaTeX, configured in `.mcm/project.json` (`latexEngine`). The compile tool runs the selected engine and biber directly; it does not require Perl or latexmk. Use `latexEngine=xelatex` when the main report must contain CJK text.
- The paper lives under `paper/`; the generated team/problem values are in `paper/config.tex`. Do not type names or the team number in many files; set them once with `mcm_project action=set`.
- `mcm_paper action=scaffold` creates missing template files. It does not overwrite existing files. Run it again only when the user wants missing pieces restored or `config.tex` regenerated.
- Do not add a new LaTeX package late in the contest. The starter uses the packages available in a standard tested TeX setup. If the compile fails on a missing package, report it to the user; do not silently switch engines or install global packages.
- The shared `paper/preamble.tex` is engine-aware: pdfLaTeX uses Latin Modern + `amsmath/amssymb/bm/siunitx`, while XeLaTeX uses `fontspec` + `unicode-math` + `ctex`/`xeCJK` + platform CJK fonts. Do not reintroduce duplicated font/inputenc packages into `main.tex` or the AI report.
- Keep figures as local files and include them with relative paths. Keep the bibliography in `paper/refs.bib`, written through `mcm_literature action=bib`.

## Writing requirements

- The first page is the Summary Sheet. Write the summary last and make it state the problem, approach, key quantitative results, validation, and conclusion. It counts toward the 25-page limit.
- The 25-page main report includes the summary, body, table of contents, references, notes, appendices, and code. The separate Report on Use of AI is appended after it and is not counted.
- Every page must have the team control number and page number at the top. The template's header does this; do not replace it with an empty page style.
- Keep the document anonymous: no student, advisor, or institution names anywhere, including PDF metadata and figure files.
- Every reference must be cited in the text and present in `refs.bib`. Check that no citation is unresolved before final submission.
- **Only the Report on Use of AI** goes in the AI report file. Put the required inline AI citations and reference entries in the main report as well.
- AI report entries may contain Chinese, Unicode, and mathematical notation. The separate AI report automatically switches to XeLaTeX when its source contains CJK; the main report remains in English for the contest. If you deliberately need a Chinese main report, set `latexEngine=xelatex` first; do not assume a silent engine switch.
- Use `MCM-TEMPLATE-PLACEHOLDER` markers as the checklist: remove them by replacing the text, not by deleting the marker word alone.

## Final sequence

1. Set team control number and problem choice:
   `mcm_project action=set ...`
2. At final writing time, record the consolidated AI use with `mcm_project action=ai-log`, then run `mcm_paper action=ai-report` once. Do not generate or export a report after every conversation turn.
3. Run `mcm_paper action=compile`. This runs the project engine + biber, compiles the separate AI report if present (using XeLaTeX automatically when that report contains CJK), merges with `pdfunite`, and writes page counts. Report any failed stage and its log tail.
4. Run `mcm_paper action=audit`. Read the resulting checks from `reports/preflight.json`.
   - `pass`: all automated checks passed.
   - `warn`: a human must review the warning; not a clean pass.
   - `fail`: blocking.
5. Do not describe the paper as ready to submit while `fail` or unresolved `warn` remains. The team must inspect the final PDF and submit it through COMAP's form.
6. Never upload or submit automatically. The team control number, advisor ID, and problem choice are required in the 2027 submission form.

## Useful files

- `paper/build/main.pdf` — main report, must be at most 25 pages.
- `paper/build/ai_use_report.pdf` — separate AI-use report.
- `paper/build/submission.pdf` — merged main report + AI report.
- `paper/build/<team-control>.pdf` — named copy for submission when the team number is set.
- `reports/preflight.json` / `reports/preflight.md` — audit results.
