# MCM/ICM literature and evidence workflow

Use this skill when the team needs to search the local seed library or academic indexes, choose references, support a modeling claim, or manage the bibliography.

## Scope

Two sources are available:

- The bundled local seed library (`data/library/seed-2027.jsonl`). It is review batch 01 and is marked `pending-review`; it is not an approved final bibliography.
- External academic indexes: OpenAlex, Crossref, and arXiv. Results are metadata-only and marked `unreviewed` until the team checks the version of record and full text. Use `action=external` followed by `action=import`.

External search requires the project setting `networkMode=keywords`. It sends only the supplied topic-keyword query, not the problem statement, team number, filenames, or workspace contents. `networkMode=local-only` disables external requests. Optional environment variables `MCM_OPENALEX_API_KEY` and `MCM_CONTACT_EMAIL` can be set for polite/quota-aware API use; never put a key in a public repository.

Do not use general web search or discussion sites to find solution ideas. Do not fill gaps with citations recalled from memory.

## Procedure

1. State the information need as a topic, not as a request for a complete solution: for example "fairness metrics in ranking" or "feature selection under time dependence".
2. Call `mcm_literature action=search` first with a short query, optional `direction`, and a modest limit. Search Chinese or English tags; the seed records contain both.
3. If the local library is thin, call `mcm_literature action=external` with short English keywords, optional `sources`, `yearFrom`/`yearTo`, and a modest limit. The result shows source ids such as `oa:W...`, `cr:DOI`, or `ax:...`. Avoid sending a pasted problem statement.
4. Call `mcm_literature action=import` with the selected external ids. This stores unreviewed candidates in `refs/external-library.jsonl`; local-seed duplicates are skipped. Then use `mcm_literature action=get` for the full record.
5. Open the PDF or version-of-record page when it is available. A tool record is metadata, not evidence that you read the paper. The imported record is not a license to cite; check the actual source.
6. Distinguish:
   - **Metadata only**: you know the record exists but have not checked the claim.
   - **Abstract only**: the claim is supported only by an abstract.
   - **Full text**: you checked the relevant part of the paper.
7. Record a claim only with `mcm_literature action=evidence`. Include the local or imported id, the claim, a quote or precise locator, the evidence level, and the section of the paper where it is used. Do not describe a claim as full-text supported unless the relevant text was actually available and checked.
8. Use `mcm_literature action=bib` to add selected local or imported entries to `paper/refs.bib`. The tool generates the BibTeX from stored metadata and skips keys already present. Never hand-type bibliographic fields from memory. Cite each added entry in the text.
9. Tell the user the review status: seed entries are `pending-review`, external imports are `unreviewed`. The tool does not verify a DOI against the publisher or guarantee that the metadata matches the version of record. If a claim is unsupported or a source is unavailable, say so; do not invent one.

## Quality bar

- Prefer reviews, method papers, authoritative reports, and sources that connect to the actual modeling need.
- For every key citation, be able to answer: What does it support? Where in the paper is that claim used? Is the package PDF the version of record or a preprint/accepted manuscript?
- A long bibliography is not a quality signal. Remove decorative citations.
- If evidence is thin or conflicting, say so directly; do not overstate consensus.
