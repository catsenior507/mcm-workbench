# MCM/ICM literature and evidence workflow

Use this skill when the team needs to search the local seed library, choose references, support a modeling claim, or manage the bibliography.

## Scope of this version

The first version searches only the bundled local seed library (`data/library/seed-2027.jsonl`). That library is review batch 01 and is marked `pending-review`; it is not an approved final bibliography. The tool does not call OpenAlex, Crossref, arXiv, or a general web search yet.

Do not use general web search or discussion sites to find solution ideas. Do not fill gaps with citations recalled from memory.

## Procedure

1. State the information need as a topic, not as a request for a complete solution: for example "fairness metrics in ranking" or "feature selection under time dependence".
2. Call `mcm_literature action=search` with a short query, optional `direction`, and a modest limit. Search Chinese or English tags; the seed records contain both.
3. Call `mcm_literature action=get` for the IDs that look relevant. Show the user the title, year, venue, DOI/arXiv, license, version, and the recorded rationale.
4. Open the PDF packet entry when it is available in the workspace. A tool record is metadata, not evidence that you read the paper.
5. Distinguish:
   - **Metadata only**: you know the record exists but have not checked the claim.
   - **Abstract only**: the claim is supported only by an abstract.
   - **Full text**: you checked the relevant part of the paper.
6. Record a claim only with `mcm_literature action=evidence`. Include the paper ID, the claim, a quote or precise locator, the evidence level, and the section of the paper where it is used. Do not describe a claim as full-text supported unless the relevant text was actually available and checked.
7. Use `mcm_literature action=bib` to add selected seed-library entries to `paper/refs.bib`. The tool generates the BibTeX deterministically and skips keys already present. Never hand-type bibliographic fields from memory.
8. Tell the user that review status is pending for this batch, and that the official version/license should be checked before submission. The current version has no live DOI verification. If a citation is not in the seed library, ask the user to supply the source or PDF; do not invent one.

## Quality bar

- Prefer reviews, method papers, authoritative reports, and sources that connect to the actual modeling need.
- For every key citation, be able to answer: What does it support? Where in the paper is that claim used? Is the package PDF the version of record or a preprint/accepted manuscript?
- A long bibliography is not a quality signal. Remove decorative citations.
- If evidence is thin or conflicting, say so directly; do not overstate consensus.
