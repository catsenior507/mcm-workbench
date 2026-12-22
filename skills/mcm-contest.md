# MCM/ICM contest workflow

Use this skill whenever the user is preparing for or working on the MCM/ICM contest (美赛), including 2027 preparation, problem selection, modeling, computation, and final submission.

## Ground rules

- This is an unofficial workbench. Official COMAP rules and instructions always take precedence.
- Work from the user's current session workspace. Project files live under `.mcm/`, `paper/`, `refs/`, `results/`, and `reports/`.
- The team makes the substantive modeling, scope, and policy choices. Present options and trade-offs; do not silently replace the team's judgment.
- Never fabricate a reference, author, DOI, data value, result, or verification. If a fact is not in the recorded artifacts, say it is unverified.
- Do not use general web search to look for problem solutions, ideas from other people, or public discussion of the contest problem. During the contest, that can violate COMAP rules. The plugin's external action is limited to the academic indexes OpenAlex, Crossref, and arXiv; it sends only the topic-keyword query and requires project `networkMode=keywords`. Set `networkMode=local-only` to disable all external requests.
- Do not auto-submit. The team submits through COMAP's form.
- The 2027 work-stop time is 2027-02-02 09:00 Beijing time (20:00 EST on 2027-02-01). Do not edit after that. Submission closes one hour later.

## First move

1. Call `mcm_project action=status`.
2. If no project exists, call `mcm_project action=init`. If the user has not supplied a problem letter or team control number, ask for them; do not guess. The team control number can be set later with `mcm_project action=set`.
3. Read the current phase, the next deadline, and the not-set warnings returned by `status`.
4. Confirm the team control number and chosen problem before compiling the final paper.

## Working the problem

1. **Read the actual problem statement first.** Extract the required deliverables (summary, model, memo/letter, recommendations, etc.) and the data supplied by COMAP. Do not rely on memory of a previous year's problem.
2. **Match a direction, not a predicted topic.** Call `mcm_knowledge action=list type=playbook` and read the most relevant playbook with `mcm_knowledge action=get`. Use problem fingerprints and data needs, not just the A–F label.
3. **Compare routes before building.** Use `mcm_knowledge action=list type=method` and read two or three candidate method cards. Give the team a short comparison: assumptions, data needs, validation, compute cost, and failure modes. Then implement the team's chosen route.
4. **Instantiate a runnable starter when one exists.** After choosing a method, run `mcm_knowledge action=scaffold id=<method-id>` to copy its Python template to `src/<id>/`. The templates use synthetic data and are starting points; replace the data loaders, assumptions, and parameters.
5. **Search the local seed library before relying on memory.** Use `mcm_literature action=search`, then `mcm_literature action=get`. For missing topics, use `mcm_literature action=external` with short English keywords, then `mcm_literature action=import` for the selected IDs. Read the PDF or version of record when available. Record only claims actually checked with `mcm_literature action=evidence`.
6. **Compute with the workspace.** Keep raw data immutable, scripts under `src/`, results under `results/`, figures under `figures/`, and parameters recorded. Prefer a runnable baseline before an elaborate method. Use the seed library, method cards, and templates as guidance, not as a substitute for implementing and checking the model on the actual problem data.
7. **Use explicit validation.** Report what was fitted, what was held out, what was checked for feasibility, and what sensitivity or robustness analysis was run. If the team did not do a check, say so.
8. **Keep a traceable evidence trail.** Use `mcm_literature action=evidence` for claims tied to papers and keep the numeric results needed by the paper in files the paper can reference.

## AI-use record

COMAP requires transparent disclosure of AI use, including the tool/model and purpose, with inline citations and reference entries in the solution. The workbench's own use is AI use too.

- Do not export a report after every turn. Instead, append meaningful entries with `mcm_project action=ai-log` at natural milestones (or one consolidated entry per phase), including the model/version if known, the user-visible request, the contribution, and what the team verified.
- The **AI-report fields** (purpose, query, output, verification) may contain Chinese, Unicode, and mathematics; the separate report automatically uses XeLaTeX when it contains CJK. The main report remains in English for the contest. If a non-submission draft needs Chinese in the main report, set `latexEngine=xelatex` explicitly.
- Record any AI tool the team used outside DSH separately in the final review. Do not claim that the plugin's log is complete if it only covers DSH.
- At final writing time, run `mcm_paper action=ai-report` **once** to produce the separate report; then add the required inline AI citations and reference entries in the main report.

## Final gate

1. Ensure the team control number and problem choice are set.
2. Run `mcm_paper action=compile`; then `mcm_paper action=audit`.
3. Treat `fail` as blocking. A `warn` needs human review; never describe it as passed.
4. Inspect the named final PDF (normally `paper/build/<team-control>.pdf`). Do not edit after the work-stop time.
5. Remind the user of the submission form fields: team control number, advisor ID, and problem choice. The plugin does not submit or upload.
