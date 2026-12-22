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
import { loadExternalLibrary } from './external.js';

function cleanText(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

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
    reviewStatus: entry.status || entry.reviewStatus || 'pending-review',
    license: entry.license,
    citeKey: entry.citeKey,
    bibType: entry.bibType,
    locator: entry.locator,
    version: entry.version,
    sourcePage: entry.sourcePage,
    pdfSource: entry.pdfSource,
    volume: entry.volume,
    number: entry.number,
    pages: entry.pages,
    publisher: entry.publisher,
    abstract: entry.abstract,
    source: entry.source,
    importedAt: entry.importedAt,
    alsoIn: entry.alsoIn,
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
    note: 'This action searches only the local seed library (review batch 01, pending association review). Use action=external to search OpenAlex, Crossref, and arXiv.',
    reviewStatus: 'pending-review',
  };
}

export async function getLiterature(ids, root) {
  const wanted = Array.isArray(ids) ? ids : String(ids || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (wanted.length === 0) throw new ToolFailure('ids must contain at least one library id.', 'MCM_IDS_REQUIRED');
  const library = await loadLibrary();
  const external = root ? await loadExternalLibrary(root) : [];
  const byId = new Map();
  for (const entry of [...library, ...external]) {
    byId.set(String(entry.id).toLowerCase(), entry);
  }
  const found = [];
  const missing = [];
  for (const id of wanted) {
    const entry = byId.get(String(id).trim().toLowerCase());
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

function bibTypeOf(entry) {
  const type = String(entry.bibType || 'article').toLowerCase();
  return ['article', 'techreport', 'report', 'misc', 'inproceedings', 'incollection', 'book', 'phdthesis', 'mastersthesis'].includes(type)
    ? type
    : 'misc';
}

function cleanJournal(value) {
  return String(value ?? '').replace(/（.*?）|\(.*?\)/g, '').trim();
}

function normalizePages(value) {
  const text = String(value ?? '').trim();
  if (!text) return '';
  return text.replace(/[–—]/g, '-').replace(/-+/g, '--');
}

function bibFields(entry) {
  const fields = [];
  fields.push(['author', entry.authors.join(' and ')]);
  fields.push(['title', entry.title]);
  const year = entry.year ? String(entry.year) : '';
  const type = bibTypeOf(entry);
  const parsed = parseLocator(entry.locator);
  if (type === 'article') {
    fields.push(['journal', cleanJournal(entry.journal || entry.venue)]);
    const volume = entry.volume || parsed.volume;
    const number = entry.number || parsed.number;
    const pages = entry.pages || parsed.pages;
    if (volume) fields.push(['volume', volume]);
    if (number) fields.push(['number', number]);
    if (pages) fields.push(['pages', normalizePages(pages)]);
    fields.push(['year', year]);
  } else if (type === 'techreport' || type === 'report') {
    if (entry.id === 'F01') {
      fields.push(['type', 'Science-Policy Brief']);
      fields.push(['institution', 'International Labour Organization']);
      fields.push(['year', year]);
      fields.push(['note', 'UN Science-Policy Brief, May 2024; based on ILO Working Paper 96']);
    } else {
      fields.push(['institution', entry.publisher || entry.venue || '']);
      fields.push(['year', year]);
    }
  } else if (type === 'inproceedings') {
    fields.push(['booktitle', entry.booktitle || entry.journal || entry.venue || '']);
    if (entry.volume) fields.push(['volume', entry.volume]);
    if (entry.number) fields.push(['number', entry.number]);
    if (entry.pages) fields.push(['pages', normalizePages(entry.pages)]);
    fields.push(['year', year]);
    if (entry.publisher) fields.push(['publisher', entry.publisher]);
  } else if (type === 'incollection') {
    fields.push(['booktitle', entry.booktitle || entry.journal || entry.venue || '']);
    if (entry.pages) fields.push(['pages', normalizePages(entry.pages)]);
    fields.push(['year', year]);
    if (entry.publisher) fields.push(['publisher', entry.publisher]);
  } else if (type === 'book') {
    if (entry.publisher) fields.push(['publisher', entry.publisher]);
    fields.push(['year', year]);
  } else if (type === 'phdthesis' || type === 'mastersthesis') {
    fields.push(['school', entry.publisher || entry.venue || '']);
    fields.push(['year', year]);
  } else {
    const venue = cleanText(entry.venue || '');
    if (venue && !/^arxiv$/i.test(venue)) fields.push(['howpublished', venue]);
    if (entry.publisher && entry.publisher !== venue) fields.push(['publisher', entry.publisher]);
    fields.push(['year', year]);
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
  const type = bibTypeOf(entry);
  const lines = [`@${type}{${entry.citeKey},`];
  const rawFields = new Set(['doi', 'url', 'eprint', 'eprinttype', 'primaryclass']);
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
  const found = await getLiterature(ids, root);
  if (found.missing.length > 0) {
    throw new ToolFailure(`Unknown library id(s): ${found.missing.join(', ')}`, 'MCM_KNOWLEDGE_NOT_FOUND');
  }
  const target = resolveInside(root, options.path || 'paper/refs.bib');
  const existing = await readText(target, '');
  const existingKeys = new Set(
    [...existing.matchAll(/@\s*\w+\s*\{\s*([^,\s]+)\s*,/g)].map((match) => match[1]),
  );
  const added = [];
  const skipped = [];
  const blocks = [];
  for (const entry of found.found) {
    if (existingKeys.has(entry.citeKey)) {
      skipped.push(entry.citeKey);
      continue;
    }
    blocks.push(bibEntry(entry));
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
  const library = await getLiterature([paperId], root);
  if (library.missing.length > 0) throw new ToolFailure(`Unknown library id: ${paperId}`, 'MCM_KNOWLEDGE_NOT_FOUND');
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
    if (entry.type) lines.push(`Type: ${entry.type}`);
    if (entry.direction) lines.push(`Direction: ${entry.direction}`);
    if (entry.source) lines.push(`Source: ${entry.source}`);
    lines.push(`Review status: ${entry.reviewStatus}`);
    lines.push(`License: ${entry.license || '—'}`);
    if (entry.locator) lines.push(`Locator: ${entry.locator}`);
    if (entry.volume) lines.push(`Volume: ${entry.volume}`);
    if (entry.number) lines.push(`Issue: ${entry.number}`);
    if (entry.pages) lines.push(`Pages: ${entry.pages}`);
    if (entry.publisher) lines.push(`Publisher: ${entry.publisher}`);
    if (entry.version) lines.push(`PDF version: ${entry.version}`);
    if (entry.sourcePage) lines.push(`Source page: ${entry.sourcePage}`);
    if (entry.pdfSource) lines.push(`PDF link: ${entry.pdfSource}`);
    lines.push('', entry.source
      ? `Why it was imported: ${entry.rationale}`
      : `Why it is in the seed library: ${entry.rationale}`);
    lines.push(`Tags: ${(entry.tags || []).join('；')}`);
    if (entry.abstract) lines.push('', `Abstract: ${String(entry.abstract).slice(0, 1200)}`);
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
