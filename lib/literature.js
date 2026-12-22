import path from 'node:path';
import {
  ToolFailure,
  appendJsonl,
  ensureDir,
  escapeBib,
  normalizeText,
  readJsonl,
  readText,
  resolveInside,
  writeText,
} from './util.js';
import { PLUGIN_ROOT } from './util.js';

const LIBRARY_FILE = path.join(PLUGIN_ROOT, 'data', 'library', 'seed-2027.jsonl');

async function loadLibrary() {
  const rows = await readJsonl(LIBRARY_FILE);
  return rows.map((row) => ({
    ...row,
    authors: Array.isArray(row.authors) ? row.authors : String(row.authors || '').split(';').map((s) => s.trim()).filter(Boolean),
  }));
}

function compact(entry) {
  return {
    id: entry.id,
    title: entry.title,
    authors: entry.authors,
    year: entry.year,
    venue: entry.venue,
    doi: entry.doi,
    arxiv: entry.arxiv,
    type: entry.type,
    direction: entry.direction,
    tags: entry.tags,
    rationale: entry.rationale,
    reviewStatus: entry.status || 'pending-review',
    license: entry.license,
    citeKey: entry.citeKey,
    locator: entry.locator,
    version: entry.version,
    sourcePage: entry.sourcePage,
    pdfSource: entry.pdfSource,
  };
}

function scoreEntry(entry, query) {
  if (!query) return 1;
  const tokens = normalizeText(query)
    .split(/[\s,，;；。、/|:：()（）]+/)
    .map((token) => token.trim())
    .filter(Boolean);
  if (tokens.length === 0) return 1;
  const fields = {
    title: normalizeText(entry.title),
    authors: normalizeText(entry.authors.join(' ')),
    venue: normalizeText(entry.venue),
    tags: normalizeText((entry.tags || []).join(' ')),
    rationale: normalizeText(entry.rationale || ''),
    direction: normalizeText(entry.direction || ''),
  };
  let score = 0;
  for (const token of tokens) {
    if (fields.title.includes(token)) score += 5;
    if (fields.tags.includes(token)) score += 4;
    if (fields.rationale.includes(token)) score += 2;
    if (fields.authors.includes(token)) score += 2;
    if (fields.venue.includes(token)) score += 1;
    if (fields.direction === token.toUpperCase()) score += 2;
  }
  return score;
}

export async function searchLiterature(options = {}) {
  const library = await loadLibrary();
  const query = String(options.query || '').trim();
  const direction = options.direction ? String(options.direction).toUpperCase() : undefined;
  if (direction && !['A', 'B', 'C', 'D', 'E', 'F', 'X'].includes(direction)) {
    throw new ToolFailure('direction must be A, B, C, D, E, F, or X.', 'MCM_BAD_DIRECTION');
  }
  const limit = Math.min(50, Math.max(1, Number(options.limit) || 8));
  const scored = library
    .filter((entry) => !direction || entry.direction === direction)
    .map((entry) => ({ entry, score: scoreEntry(entry, query) }))
    .filter((item) => (!query || item.score > 0))
    .sort((a, b) => b.score - a.score || b.entry.year - a.entry.year || a.entry.id.localeCompare(b.entry.id));
  return {
    ok: true,
    query,
    direction: direction || null,
    total: scored.length,
    shown: Math.min(scored.length, limit),
    results: scored.slice(0, limit).map((item) => compact(item.entry)),
    note: 'This first version searches only the local seed library (review batch 01, pending association review). It does not make external network requests.',
    reviewStatus: 'pending-review',
  };
}

export async function getLiterature(ids) {
  const wanted = Array.isArray(ids) ? ids : String(ids || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (wanted.length === 0) throw new ToolFailure('ids must contain at least one seed-library id.', 'MCM_IDS_REQUIRED');
  const library = await loadLibrary();
  const byId = new Map(library.map((entry) => [entry.id.toUpperCase(), entry]));
  const found = [];
  const missing = [];
  for (const id of wanted) {
    const entry = byId.get(String(id).trim().toUpperCase());
    if (entry) found.push(compact(entry));
    else missing.push(id);
  }
  return { ok: missing.length === 0, found, missing };
}

function parseLocator(locator = '') {
  const text = String(locator).replace(/[–—]/g, '-').trim();
  let match = /^(\d+)\((\d+)\):\s*(.+)$/.exec(text);
  if (match) return { volume: match[1], number: match[2], pages: match[3].replace(/-/g, '--') };
  match = /^(\d+):\s*(.+)$/.exec(text);
  if (match) return { volume: match[1], pages: match[2].replace(/-/g, '--') };
  return {};
}

function bibFields(entry) {
  const fields = [];
  fields.push(['author', entry.authors.join(' and ')]);
  fields.push(['title', entry.title]);
  if (entry.bibType === 'techreport') {
    fields.push(['type', 'Science-Policy Brief']);
    fields.push(['institution', 'International Labour Organization']);
    fields.push(['year', entry.year]);
    fields.push(['note', 'UN Science-Policy Brief, May 2024; based on ILO Working Paper 96']);
  } else {
    fields.push(['journal', entry.venue.replace(/（.*?）|\(.*?\)/g, '').trim()]);
    const parts = parseLocator(entry.locator);
    if (parts.volume) fields.push(['volume', parts.volume]);
    if (parts.number) fields.push(['number', parts.number]);
    if (parts.pages) fields.push(['pages', parts.pages]);
    fields.push(['year', entry.year]);
  }
  if (entry.doi) fields.push(['doi', entry.doi]);
  if (entry.arxiv) {
    fields.push(['eprint', String(entry.arxiv).replace(/^arXiv:/i, '')]);
    fields.push(['eprinttype', 'arXiv']);
  }
  if (entry.sourcePage && !entry.doi) fields.push(['url', entry.sourcePage]);
  return fields;
}

export function bibEntry(entry) {
  const type = entry.bibType === 'techreport' ? 'techreport' : 'article';
  const lines = [`@${type}{${entry.citeKey},`];
  const rawFields = new Set(['doi', 'url', 'eprint', 'archivePrefix']);
  for (const [key, value] of bibFields(entry)) {
    if (value === undefined || value === null || String(value).length === 0) continue;
    lines.push(`  ${key} = {${rawFields.has(key) ? String(value) : escapeBib(value)}},`);
  }
  // BibTeX accepts trailing commas, but keeping the last field clean makes
  // hand editing and generic parsers happier.
  lines[lines.length - 1] = lines[lines.length - 1].replace(/,$/, '');
  lines.push('}');
  return lines.join('\n');
}

export async function importBibliography(root, ids, options = {}) {
  const found = await getLiterature(ids);
  if (found.missing.length > 0) {
    throw new ToolFailure(`Unknown seed-library id(s): ${found.missing.join(', ')}`, 'MCM_KNOWLEDGE_NOT_FOUND');
  }
  const target = resolveInside(root, options.path || 'paper/refs.bib');
  const existing = await readText(target, '');
  const existingKeys = new Set(
    [...existing.matchAll(/@\s*\w+\s*\{\s*([^,\s]+)\s*,/g)].map((match) => match[1]),
  );
  const added = [];
  const skipped = [];
  const blocks = [];
  const library = await loadLibrary();
  for (const entry of found.found) {
    if (existingKeys.has(entry.citeKey)) {
      skipped.push(entry.citeKey);
      continue;
    }
    const full = library.find((item) => item.id === entry.id);
    blocks.push(bibEntry(full));
    added.push(entry.citeKey);
  }
  if (blocks.length > 0) {
    const prefix = existing.trim().length > 0 ? existing.trimEnd() + '\n\n' : '';
    await writeText(target, prefix + blocks.join('\n\n') + '\n');
  }
  return {
    ok: true,
    path: path.relative(root, target).replaceAll('\\', '/'),
    added,
    skipped,
    count: added.length,
    message: added.length > 0 ? `Added ${added.length} bibliography entr${added.length === 1 ? 'y' : 'ies'}.` : 'No bibliography entries were added.',
  };
}

export async function addEvidence(root, options = {}) {
  const claim = String(options.claim || '').trim();
  const paperId = String(options.paperId || '').trim();
  if (!claim) throw new ToolFailure('claim is required.', 'MCM_CLAIM_REQUIRED');
  if (!paperId) throw new ToolFailure('paperId is required.', 'MCM_PAPER_ID_REQUIRED');
  const library = await getLiterature([paperId]);
  if (library.missing.length > 0) throw new ToolFailure(`Unknown seed-library id: ${paperId}`, 'MCM_KNOWLEDGE_NOT_FOUND');
  const file = path.join(root, 'refs', 'evidence.jsonl');
  const existing = await readJsonl(file);
  const record = {
    id: `E${String(existing.length + 1).padStart(4, '0')}`,
    timestamp: new Date().toISOString(),
    paperId: library.found[0].id,
    claim,
    quote: String(options.quote || ''),
    locator: String(options.locator || ''),
    evidenceLevel: String(options.evidenceLevel || 'unverified'),
    usedIn: String(options.usedIn || ''),
  };
  await ensureDir(path.dirname(file));
  await appendJsonl(file, record);
  return {
    ok: true,
    record,
    path: path.relative(root, file).replaceAll('\\', '/'),
    note: 'Evidence is recorded as supplied by the team; this tool does not verify that the quote appears in the PDF.',
  };
}

export function renderSearch(result) {
  if (result.results.length === 0) {
    return `No local seed-library entries matched${result.query ? ` "${result.query}"` : ''}.`;
  }
  const lines = [
    `${result.total} matching entry(ies); showing ${result.shown}.`,
    '',
  ];
  for (const entry of result.results) {
    lines.push(`- **${entry.id}** ${entry.title} — ${entry.authors.slice(0, 3).join(', ')}${entry.authors.length > 3 ? ' et al.' : ''} (${entry.year}). ${entry.venue}.`);
    lines.push(`  ${entry.rationale}`);
    if (entry.tags?.length) lines.push(`  Tags: ${entry.tags.join('；')}`);
    lines.push(`  Review status: ${entry.reviewStatus}${entry.doi ? ` · DOI: ${entry.doi}` : ''}${entry.arxiv ? ` · ${entry.arxiv}` : ''}`);
  }
  lines.push('', result.note);
  return lines.join('\n');
}

export function renderGet(result) {
  if (result.missing?.length) return `Unknown id(s): ${result.missing.join(', ')}`;
  const lines = [];
  for (const entry of result.found) {
    lines.push(`# ${entry.id} — ${entry.title}`, '');
    lines.push(`Authors: ${entry.authors.join('; ')}`);
    lines.push(`Year: ${entry.year}`);
    lines.push(`Venue: ${entry.venue}`);
    lines.push(`DOI: ${entry.doi || '—'}`);
    lines.push(`arXiv: ${entry.arxiv || '—'}`);
    lines.push(`Type: ${entry.type}; direction: ${entry.direction}; review status: ${entry.reviewStatus}`);
    lines.push(`License: ${entry.license}`);
    if (entry.locator) lines.push(`Locator: ${entry.locator}`);
    if (entry.version) lines.push(`PDF version: ${entry.version}`);
    if (entry.sourcePage) lines.push(`Source page: ${entry.sourcePage}`);
    lines.push('', `Why it is in the seed library: ${entry.rationale}`);
    lines.push(`Tags: ${(entry.tags || []).join('；')}`);
    lines.push('');
  }
  return lines.join('\n').trim();
}

export function renderEvidence(result) {
  const record = result.record;
  return [
    `Evidence ${record.id} recorded for ${record.paperId}.`,
    `Level: ${record.evidenceLevel}; used in: ${record.usedIn || '—'}.`,
    `Claim: ${record.claim}`,
    result.note,
  ].join('\n');
}
