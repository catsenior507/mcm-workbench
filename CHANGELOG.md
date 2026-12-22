# Changelog

## 0.3.0 — 2026-12-22

- Added an authenticated independent web panel (`./client` export): sidebar entry, global `main` panel, and four tabs for overview/project settings, knowledge, literature, and paper actions.
- Registered a Host `connection.rpc` channel for the panel so the UI uses DSH authentication and works without a second HTTP server; panel calls validate that the current session path is inside a registered workspace.
- Added `lib/panel-api.js` with workspace-scoped actions for project overview/init/set, knowledge browse/scaffold, local and external literature, external import+citation, and paper scaffold/AI-report/compile/audit.
- Added shared `templates/latex/preamble.tex`: pdfLaTeX uses Latin Modern + `amsmath`/`amssymb`/`amsthm`/`bm`/`siunitx`; XeLaTeX uses `fontspec` + `unicode-math` + `ctex`/`xeCJK` + platform CJK fonts.
- Chinese text is accepted in the AI-use report; it automatically compiles with XeLaTeX when needed. Main reports with CJK require an explicit `latexEngine=xelatex` and otherwise fail with a clear error instead of silently switching.
- Added `iftex`-based engine selection, math support, and compile-path checks while keeping pdfLaTeX as the default.
- Fixed `readJson` fallback behavior for missing JSON files.
- Guarded paper compile and preflight audit against concurrent operations on the same project.
- Improved panel feedback for validation, scaffolding, BibTeX repeat operations, and failed overview refreshes; added source links for external results.
- `mcm_knowledge action=get` can prefer a kind with `type=template` when method and template IDs coincide; the panel now requests the selected kind explicitly.
- Improved panel accessibility and validation: roving tab focus, labeled source groups, scoped focus CSS, contrast-safe status pills, and guards for project settings that cannot be cleared.
- Added panel API, RPC registration, package metadata, and CJK AI-report tests.

## 0.2.0 — 2026-12-22

- Added external academic search adapters for OpenAlex, Crossref, and arXiv.
- Added source-aware result merging, local-seed duplicate detection, and project import into `refs/external-library.jsonl`.
- Extended BibTeX generation for external journal articles, conference papers, chapters, reports, and preprints.
- Added `networkMode` enforcement for external requests.
- Added eight runnable Python templates and `mcm_knowledge action=scaffold`.
- Added grouped/calibration/sensitivity starter workflows and a template smoke test.
- Added doctor checks for the optional Python template modules.
- Added GitHub Actions CI for Node tests and the eight-template Python smoke test.
- Published the bundle source at <https://github.com/catsenior507/mcm-workbench>.

## 0.1.0 — 2026-12-22

- Initial public release.
- Added project workspace, direction playbooks, method cards, local seed literature, 2027 LaTeX starter, AI-use report generation, and PDF preflight.
