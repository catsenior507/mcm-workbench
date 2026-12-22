import path from 'node:path';
import {
  PLUGIN_ROOT,
  ToolFailure,
  appendJsonl,
  readJsonl,
  readText,
} from './util.js';

export const EXTERNAL_SOURCES = ['openalex', 'crossref', 'arxiv'];
export const EXTERNAL_SOURCE_LABELS = {
  openalex: 'OpenAlex',
  crossref: 'Crossref',
  arxiv: 'arXiv',
};

const SEED_FILE = path.join(PLUGIN_ROOT, 'data', 'library', 'seed-2027.jsonl');
const EXTERNAL_LIBRARY = path.join('refs', 'external-library.jsonl');
const USER_AGENT = 'mcm-workbench/0.2.0 (DeepSeek Harness plugin; https://github.com/catsenior507/mcm-workbench)';

const ALLOWED_OPENALEX_TYPES = new Set([
  'article', 'review', 'preprint', 'conference-paper', 'book-chapter', 'book',
  'dissertation', 'report', 'monograph', 'standard', 'posted-content',
]);

const ALLOWED_CROSSREF_TYPES = new Set([
  'journal-article', 'proceedings-article', 'book-chapter', 'book-section',
  'posted-content', 'report', 'book', 'monograph', 'dissertation',
]);

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'by', 'for', 'from', 'in', 'into', 'is',
  'of', 'on', 'or', 'the', 'to', 'toward', 'towards', 'using', 'via', 'with',
]);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function truncate(value, max = 1200) {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function decodeXml(text) {
  return String(text ?? '')
    .replace(/&#x([0-9a-fA-F]+);/g, (_match, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_match, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&');
}

function stripMarkup(text) {
  return truncate(decodeXml(text).replace(/<[^>]+>/g, ' '), 4000);
}

function cleanText(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function normalizeDoi(value) {
  return String(value ?? '')
    .trim()
    .replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '')
    .replace(/[)\],.;]+$/, '');
}

function normalizeArxiv(value) {
  return String(value ?? '')
    .trim()
    .replace(/^arXiv:\s*/i, '')
    .replace(/^https?:\/\/arxiv\.org\/(?:abs|pdf)\//i, '')
    .replace(/\.pdf$/i, '')
    .replace(/[?#].*$/, '')
    .replace(/\/+$/, '');
}

function versionlessArxiv(value) {
  return normalizeArxiv(value).replace(/v\d+$/i, '');
}

function normalizePages(value) {
  const text = String(value ?? '').trim();
  if (!text) return '';
  return text.replace(/[–—]/g, '-').replace(/-+/g, '--');
}

function asciiSlug(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

function familyName(author) {
  const text = cleanText(author);
  if (!text) return '';
  if (text.includes(',')) return text.split(',')[0].trim();
  const words = text.split(/\s+/);
  return words[words.length - 1];
}

function titleWord(title) {
  const words = cleanText(title).split(/\s+/);
  for (const word of words) {
    const slug = asciiSlug(word);
    if (slug.length >= 3 && !STOP_WORDS.has(slug)) return slug;
  }
  return 'paper';
}

function uniqueCiteKey(base, used) {
  let key = base;
  let counter = 2;
  while (used.has(key)) {
    key = `${base}${counter}`;
    counter += 1;
  }
  used.add(key);
  return key;
}

export function deriveCiteKey(record, used = new Set()) {
  const first = Array.isArray(record.authors) ? record.authors[0] : '';
  const family = asciiSlug(familyName(first)) || 'anon';
  const year = record.year ? String(record.year) : '';
  const word = titleWord(record.title);
  return uniqueCiteKey(`${family}${year}${word}`.replace(/[^a-z0-9]/gi, '').toLowerCase(), used);
}

function dedupeKey(record) {
  if (record.doi) return `doi:${normalizeDoi(record.doi).toLowerCase()}`;
  if (record.arxiv) return `arxiv:${versionlessArxiv(record.arxiv).toLowerCase()}`;
  return '';
}

async function loadSeedIndex() {
  const records = await readJsonl(SEED_FILE);
  const index = new Map();
  for (const entry of records) {
    const key = dedupeKey(entry);
    if (key) index.set(key, entry);
  }
  return index;
}

function recordAuthors(value) {
  if (!Array.isArray(value)) return [];
  return value.map((author) => cleanText(author)).filter(Boolean);
}

function makeRecord(base) {
  return {
    source: base.source,
    sourceId: String(base.sourceId || ''),
    id: base.id,
    title: cleanText(base.title),
    authors: recordAuthors(base.authors),
    year: Number.isInteger(base.year) ? base.year : null,
    venue: cleanText(base.venue),
    publisher: cleanText(base.publisher),
    type: cleanText(base.type),
    bibType: base.bibType || 'misc',
    doi: normalizeDoi(base.doi),
    arxiv: normalizeArxiv(base.arxiv),
    volume: cleanText(base.volume),
    number: cleanText(base.number),
    pages: normalizePages(base.pages),
    url: base.url || '',
    pdfUrl: base.pdfUrl || '',
    sourcePage: base.url || '',
    pdfSource: base.pdfUrl || '',
    abstract: truncate(base.abstract || '', 4000),
    tags: Array.isArray(base.tags) ? base.tags.map((tag) => cleanText(tag)).filter(Boolean) : [],
    citedByCount: Number.isFinite(base.citedByCount) ? base.citedByCount : null,
    publicationDate: base.publicationDate || '',
    reviewStatus: 'unreviewed',
    rationale: 'Imported from an external academic index; metadata is unverified against the version of record and the full text.',
  };
}

function contactEmail() {
  return cleanText(process.env.MCM_CONTACT_EMAIL || '');
}

function requestHeaders(accept) {
  const headers = { 'User-Agent': USER_AGENT };
  if (accept) headers.Accept = accept;
  const email = contactEmail();
  if (email) headers['From'] = email;
  return headers;
}

async function fetchText(url, accept, label) {
  let lastError;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: requestHeaders(accept),
        signal: AbortSignal.timeout(25000),
      });
      const text = await response.text();
      if (response.ok) return text;
      const detail = cleanText(text).slice(0, 300);
      lastError = new Error(`HTTP ${response.status}${detail ? `: ${detail}` : ''}`);
      if (![429, 500, 502, 503, 504].includes(response.status)) break;
    } catch (error) {
      lastError = error;
    }
    if (attempt === 0) await sleep(1200);
  }
  throw new ToolFailure(`${label} request failed: ${lastError?.message || 'network error'}`, 'MCM_EXTERNAL_REQUEST_FAILED');
}

function normalizeYear(value) {
  if (value === undefined || value === null || value === '') return undefined;
  const year = Number(value);
  if (!Number.isInteger(year) || year < 1800 || year > 2100) {
    throw new ToolFailure('yearFrom/yearTo must be integers between 1800 and 2100.', 'MCM_BAD_YEAR');
  }
  return year;
}

function normalizeLimit(value) {
  return Math.min(20, Math.max(1, Number(value) || 8));
}

function normalizeSources(value) {
  if (value === undefined || value === null) return [...EXTERNAL_SOURCES];
  const list = Array.isArray(value) ? value : [value];
  const normalized = [...new Set(list.map((item) => String(item || '').trim().toLowerCase()).filter(Boolean))];
  if (normalized.length === 0) throw new ToolFailure('sources must name at least one of openalex, crossref, arxiv.', 'MCM_BAD_SOURCE');
  for (const source of normalized) {
    if (!EXTERNAL_SOURCES.includes(source)) {
      throw new ToolFailure(`Unknown external source: ${source}. Use openalex, crossref, or arxiv.`, 'MCM_BAD_SOURCE');
    }
  }
  return normalized;
}

function mapBibType(source, type, venue) {
  const raw = String(type || '').toLowerCase();
  if (source === 'openalex') {
    if (['article', 'review'].includes(raw)) return 'article';
    if (['conference-paper', 'proceedings', 'proceedings-article'].includes(raw)) return venue ? 'inproceedings' : 'misc';
    if (['book-chapter', 'book-section'].includes(raw)) return 'incollection';
    if (['book', 'monograph', 'textbook'].includes(raw)) return 'book';
    if (raw === 'dissertation') return 'phdthesis';
    if (raw === 'report') return 'techreport';
    return 'misc';
  }
  if (source === 'crossref') {
    if (raw === 'journal-article') return 'article';
    if (raw === 'proceedings-article') return venue ? 'inproceedings' : 'misc';
    if (['book-chapter', 'book-section'].includes(raw)) return 'incollection';
    if (['book', 'monograph'].includes(raw)) return 'book';
    if (raw === 'dissertation') return 'phdthesis';
    if (['report', 'standard'].includes(raw)) return 'techreport';
    return 'misc';
  }
  return 'misc';
}

function reconstructOpenAlexAbstract(index) {
  if (!index || typeof index !== 'object') return '';
  const words = [];
  for (const [word, positions] of Object.entries(index)) {
    if (!Array.isArray(positions)) continue;
    for (const position of positions) {
      if (Number.isInteger(position)) words[position] = word;
    }
  }
  return words.filter(Boolean).join(' ');
}

function openAlexRecord(item) {
  const sourceId = String(item.id || '').split('/').pop();
  const type = String(item.type || '');
  if (type && !ALLOWED_OPENALEX_TYPES.has(type)) return undefined;
  const primary = item.primary_location || {};
  const venue = cleanText(primary.raw_source_name || primary.source?.display_name || '');
  const biblio = item.biblio || {};
  let pages = '';
  if (biblio.first_page && biblio.last_page) pages = `${biblio.first_page}-${biblio.last_page}`;
  else if (biblio.first_page) pages = biblio.first_page;
  const doi = normalizeDoi(item.doi || '');
  const arxiv = normalizeArxiv(item.ids?.arxiv || '');
  const landing = cleanText(primary.landing_page_url || '');
  const pdfUrl = cleanText(item.best_oa_location?.pdf_url || primary.pdf_url || '');
  return makeRecord({
    source: 'openalex',
    sourceId,
    id: `oa:${sourceId}`,
    title: item.title || item.display_name || '',
    authors: (item.authorships || []).map((authorship) => authorship.author?.display_name),
    year: item.publication_year,
    venue,
    publisher: primary.source?.host_organization_name || '',
    type: type || 'unknown',
    bibType: mapBibType('openalex', type, venue),
    doi,
    arxiv,
    volume: biblio.volume || '',
    number: biblio.issue || '',
    pages,
    url: landing || (doi ? `https://doi.org/${doi}` : item.id),
    pdfUrl,
    abstract: reconstructOpenAlexAbstract(item.abstract_inverted_index),
    tags: (item.keywords || []).map((keyword) => keyword.display_name).filter(Boolean),
    citedByCount: item.cited_by_count,
    publicationDate: item.publication_date || '',
  });
}

async function searchOpenAlex(query, options) {
  const params = new URLSearchParams({ search: query, 'per-page': String(Math.min(50, Math.max(options.limit * 2, options.limit))) });
  const filters = [];
  if (options.yearFrom) filters.push(`from_publication_date:${options.yearFrom}-01-01`);
  if (options.yearTo) filters.push(`to_publication_date:${options.yearTo}-12-31`);
  if (filters.length > 0) params.set('filter', filters.join(','));
  if (contactEmail()) params.set('mailto', contactEmail());
  if (process.env.MCM_OPENALEX_API_KEY) params.set('api_key', process.env.MCM_OPENALEX_API_KEY);
  params.set('select', [
    'id', 'doi', 'title', 'publication_year', 'publication_date', 'authorships',
    'primary_location', 'best_oa_location', 'biblio', 'type', 'ids',
    'cited_by_count', 'abstract_inverted_index', 'keywords', 'relevance_score',
  ].join(','));
  const text = await fetchText(`https://api.openalex.org/works?${params.toString()}`, 'application/json', 'OpenAlex');
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw new ToolFailure(`OpenAlex returned invalid JSON: ${error.message}`, 'MCM_EXTERNAL_BAD_RESPONSE');
  }
  if (!Array.isArray(data.results)) {
    throw new ToolFailure(`OpenAlex returned no results array${data.error ? `: ${cleanText(data.error)}` : ''}.`, 'MCM_EXTERNAL_BAD_RESPONSE');
  }
  const results = data.results.map(openAlexRecord).filter(Boolean).slice(0, options.limit);
  const notice = data.meta?.notice && /no api key/i.test(data.meta.notice)
    ? 'OpenAlex is using the keyless shared daily quota. Set MCM_OPENALEX_API_KEY to use a personal key; if the quota is exhausted, Crossref and arXiv remain available.'
    : '';
  return { results, note: notice };
}

function crossrefYear(item) {
  for (const candidate of [item.published, item.issued, item.created, item['published-online'], item['published-print']]) {
    const year = candidate?.['date-parts']?.[0]?.[0];
    if (Number.isInteger(year)) return year;
  }
  return null;
}

function crossrefAuthors(item) {
  if (!Array.isArray(item.author)) return [];
  return item.author.map((author) => {
    if (author.given && author.family) return `${author.given} ${author.family}`;
    if (author.family) return author.family;
    return author.name || '';
  }).map(cleanText).filter(Boolean);
}

function crossrefRecord(item) {
  const type = String(item.type || '');
  if (type && !ALLOWED_CROSSREF_TYPES.has(type)) return undefined;
  const title = Array.isArray(item.title) ? item.title[0] : item.title;
  const venue = Array.isArray(item['container-title']) ? item['container-title'][0] : item['container-title'];
  const doi = normalizeDoi(item.DOI);
  const arxivMatch = /^10\.48550\/arxiv\.(.+)$/i.exec(doi);
  const arxiv = arxivMatch ? arxivMatch[1] : '';
  const link = Array.isArray(item.link)
    ? item.link.find((entry) => entry['content-type'] === 'application/pdf' && entry.URL)
    : undefined;
  const url = cleanText(item.URL || (doi ? `https://doi.org/${doi}` : ''));
  return makeRecord({
    source: 'crossref',
    sourceId: doi,
    id: `cr:${doi}`,
    title: title || '',
    authors: crossrefAuthors(item),
    year: crossrefYear(item),
    venue: cleanText(venue || item.publisher || ''),
    publisher: item.publisher || '',
    type: type || 'unknown',
    bibType: mapBibType('crossref', type, venue),
    doi,
    arxiv,
    volume: item.volume || '',
    number: item.issue || '',
    pages: item.page || '',
    url,
    pdfUrl: link?.URL || '',
    abstract: stripMarkup(item.abstract || ''),
    tags: Array.isArray(item.subject) ? item.subject : [],
    citedByCount: item['is-referenced-by-count'],
    publicationDate: item.published?.['date-parts']?.[0]?.join('-') || '',
  });
}

async function searchCrossref(query, options) {
  const params = new URLSearchParams({
    'query.bibliographic': query,
    rows: String(Math.min(100, Math.max(options.limit * 4, 25))),
    select: [
      'DOI', 'title', 'author', 'published', 'issued', 'created',
      'container-title', 'volume', 'issue', 'page', 'type', 'URL',
      'publisher', 'subject', 'abstract', 'is-referenced-by-count', 'link',
      'license', 'resource',
    ].join(','),
  });
  const filters = [];
  if (options.yearFrom) filters.push(`from-pub-date:${options.yearFrom}-01-01`);
  if (options.yearTo) filters.push(`until-pub-date:${options.yearTo}-12-31`);
  if (filters.length > 0) params.set('filter', filters.join(','));
  if (contactEmail()) params.set('mailto', contactEmail());
  const text = await fetchText(`https://api.crossref.org/works?${params.toString()}`, 'application/json', 'Crossref');
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw new ToolFailure(`Crossref returned invalid JSON: ${error.message}`, 'MCM_EXTERNAL_BAD_RESPONSE');
  }
  const items = data.message?.items;
  if (!Array.isArray(items)) {
    throw new ToolFailure('Crossref returned no message.items array.', 'MCM_EXTERNAL_BAD_RESPONSE');
  }
  const results = items.map(crossrefRecord).filter(Boolean).slice(0, options.limit);
  return { results, note: '' };
}

function parseArxivQueryTerms(query) {
  const terms = [];
  const pattern = /"([^"]+)"|(\S+)/g;
  let match;
  while ((match = pattern.exec(query)) !== null) {
    const term = cleanText(match[1] || match[2] || '').replace(/["()]/g, '');
    if (!term || /^(and|or|not)$/i.test(term)) continue;
    terms.push(term);
    if (terms.length >= 12) break;
  }
  return terms;
}

function xmlTag(block, name) {
  const match = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`).exec(block);
  return match ? cleanText(decodeXml(match[1])) : '';
}

function xmlAttributes(text) {
  const attributes = {};
  for (const match of String(text).matchAll(/([A-Za-z_:][\w:.-]*)="([^"]*)"/g)) {
    attributes[match[1]] = decodeXml(match[2]);
  }
  return attributes;
}

function arxivRecord(entry) {
  const rawId = xmlTag(entry, 'id');
  const arxivId = normalizeArxiv(rawId);
  if (!arxivId) return undefined;
  const links = [...entry.matchAll(/<link\b([^>]*)\/?>/g)].map((match) => xmlAttributes(match[1]));
  const alternate = links.find((link) => link.rel === 'alternate')?.href || `https://arxiv.org/abs/${arxivId}`;
  const pdf = links.find((link) => link.title === 'pdf')?.href || `https://arxiv.org/pdf/${arxivId}`;
  const published = xmlTag(entry, 'published') || xmlTag(entry, 'updated');
  const year = Number(String(published).slice(0, 4)) || null;
  const journalRef = xmlTag(entry, 'arxiv:journal_ref');
  const doi = xmlTag(entry, 'arxiv:doi');
  const primaryCategory = /<arxiv:primary_category[^>]*term="([^"]+)"/.exec(entry)?.[1] || '';
  const categories = [...entry.matchAll(/<category[^>]*term="([^"]+)"/g)].map((match) => decodeXml(match[1]));
  return makeRecord({
    source: 'arxiv',
    sourceId: versionlessArxiv(arxivId),
    id: `ax:${arxivId}`,
    title: xmlTag(entry, 'title'),
    authors: [...entry.matchAll(/<author>\s*<name>([\s\S]*?)<\/name>\s*<\/author>/g)].map((match) => decodeXml(match[1])),
    year,
    venue: journalRef || 'arXiv',
    publisher: 'arXiv',
    type: 'preprint',
    bibType: 'misc',
    doi,
    arxiv: versionlessArxiv(arxivId),
    volume: '',
    number: '',
    pages: '',
    url: alternate,
    pdfUrl: pdf,
    abstract: xmlTag(entry, 'summary'),
    tags: [...new Set([primaryCategory, ...categories].filter(Boolean))],
    citedByCount: null,
    publicationDate: published,
  });
}

async function fetchArxivEntries(searchQuery, maxResults) {
  const params = new URLSearchParams({
    search_query: searchQuery,
    start: '0',
    max_results: String(maxResults),
    sortBy: 'relevance',
    sortOrder: 'descending',
  });
  const text = await fetchText(`https://export.arxiv.org/api/query?${params.toString()}`, 'application/atom+xml', 'arXiv');
  const entries = [...text.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map((match) => match[1]);
  return entries.map(arxivRecord).filter(Boolean);
}

async function searchArxiv(query, options) {
  const terms = parseArxivQueryTerms(query);
  if (terms.length === 0) throw new ToolFailure('The arXiv query has no usable keywords.', 'MCM_BAD_QUERY');
  const parts = terms.map((term) => `all:"${term.replace(/"/g, ' ')}"`);
  if (options.yearFrom || options.yearTo) {
    const from = options.yearFrom ? `${options.yearFrom}0101` : '00010101';
    const to = options.yearTo ? `${options.yearTo}1231` : '99991231';
    parts.push(`submittedDate:[${from} TO ${to}]`);
  }
  const results = (await fetchArxivEntries(parts.join(' AND '), options.limit)).slice(0, options.limit);
  return { results, note: '' };
}

const SEARCHERS = {
  openalex: searchOpenAlex,
  crossref: searchCrossref,
  arxiv: searchArxiv,
};

export async function searchExternal(options = {}) {
  const query = String(options.query || '').trim();
  if (!query) throw new ToolFailure('query is required for external search.', 'MCM_QUERY_REQUIRED');
  if (query.length > 300 || /[\r\n]/.test(query)) {
    throw new ToolFailure('Use a short topic-keyword query (at most 300 characters, one line), not a pasted problem statement.', 'MCM_QUERY_TOO_LONG');
  }
  const sources = normalizeSources(options.sources);
  const limit = normalizeLimit(options.limit);
  const yearFrom = normalizeYear(options.yearFrom);
  const yearTo = normalizeYear(options.yearTo);
  if (yearFrom && yearTo && yearFrom > yearTo) throw new ToolFailure('yearFrom must not be after yearTo.', 'MCM_BAD_YEAR');
  const settled = await Promise.all(sources.map(async (source) => {
    try {
      const result = await SEARCHERS[source](query, { limit, yearFrom, yearTo });
      return { source, ...result };
    } catch (error) {
      return { source, error: error?.message || String(error) };
    }
  }));
  const errors = settled.filter((item) => item.error).map((item) => ({ source: item.source, message: item.error }));
  const successes = settled.filter((item) => !item.error);
  const sourceCounts = settled.map((item) => ({
    source: item.source,
    returned: item.error ? 0 : item.results.length,
    error: item.error || null,
  }));
  const notes = successes.filter((item) => item.note).map((item) => ({ source: item.source, note: item.note }));
  const seedIndex = await loadSeedIndex();
  const seen = new Map();
  const merged = [];
  const maxLength = Math.max(0, ...successes.map((item) => item.results.length));
  for (let index = 0; index < maxLength && merged.length < limit; index += 1) {
    for (const item of successes) {
      const result = item.results[index];
      if (!result) continue;
      const key = dedupeKey(result);
      if (key && seen.has(key)) {
        const original = seen.get(key);
        if (!Array.isArray(original.alsoIn)) original.alsoIn = [];
        if (!original.alsoIn.some((entry) => entry.source === result.source && entry.id === result.id)) {
          original.alsoIn.push({ source: result.source, id: result.id });
        }
        continue;
      }
      if (key) seen.set(key, result);
      if (key && seedIndex.has(key)) result.localSeedId = seedIndex.get(key).id;
      merged.push(result);
      if (merged.length >= limit) break;
    }
  }
  return {
    ok: successes.length > 0,
    query,
    sources,
    sourcesRequested: sources.map((source) => ({ source, label: EXTERNAL_SOURCE_LABELS[source] })),
    limit,
    yearFrom: yearFrom || null,
    yearTo: yearTo || null,
    sourceCounts,
    shown: merged.length,
    results: merged,
    errors,
    notes,
    reviewStatus: 'unreviewed',
    note: 'These are metadata-only results from academic indexes. Verify the version of record and full text before citing; use action=import to store selected records in refs/external-library.jsonl.',
  };
}

export function parseExternalId(value) {
  const text = String(value || '').trim();
  const match = /^(oa|openalex|cr|crossref|ax|arxiv):(.+)$/i.exec(text);
  if (!match) return undefined;
  const rawSource = match[1].toLowerCase();
  const source = rawSource === 'oa' || rawSource === 'openalex'
    ? 'openalex'
    : rawSource === 'cr' || rawSource === 'crossref'
      ? 'crossref'
      : 'arxiv';
  if (source === 'openalex') {
    const sourceId = match[2].split('/').pop().trim();
    if (!/^W\d+$/i.test(sourceId)) return undefined;
    return { source, sourceId: sourceId.toUpperCase(), id: `oa:${sourceId.toUpperCase()}` };
  }
  if (source === 'crossref') {
    const doi = normalizeDoi(match[2]);
    if (!doi) return undefined;
    return { source, sourceId: doi, id: `cr:${doi}` };
  }
  const arxivId = normalizeArxiv(match[2]);
  if (!arxivId || !/^[\w.-]+(\/[\w.-]+)?(v\d+)?$/i.test(arxivId)) return undefined;
  return { source, sourceId: arxivId, id: `ax:${arxivId}` };
}

async function fetchOpenAlexById(sourceId) {
  const params = new URLSearchParams({
    select: [
      'id', 'doi', 'title', 'publication_year', 'publication_date', 'authorships',
      'primary_location', 'best_oa_location', 'biblio', 'type', 'ids',
      'cited_by_count', 'abstract_inverted_index', 'keywords',
    ].join(','),
  });
  if (contactEmail()) params.set('mailto', contactEmail());
  if (process.env.MCM_OPENALEX_API_KEY) params.set('api_key', process.env.MCM_OPENALEX_API_KEY);
  const text = await fetchText(`https://api.openalex.org/works/${encodeURIComponent(sourceId)}?${params.toString()}`, 'application/json', 'OpenAlex');
  let item;
  try {
    item = JSON.parse(text);
  } catch (error) {
    throw new ToolFailure(`OpenAlex returned invalid JSON: ${error.message}`, 'MCM_EXTERNAL_BAD_RESPONSE');
  }
  const record = openAlexRecord(item);
  if (!record) throw new ToolFailure(`OpenAlex id ${sourceId} has an unsupported work type.`, 'MCM_EXTERNAL_UNSUPPORTED');
  return record;
}

async function fetchCrossrefByDoi(doi) {
  const params = new URLSearchParams();
  if (contactEmail()) params.set('mailto', contactEmail());
  const suffix = params.toString() ? `?${params.toString()}` : '';
  const text = await fetchText(`https://api.crossref.org/works/${encodeURIComponent(doi)}${suffix}`, 'application/json', 'Crossref');
  let item;
  try {
    item = JSON.parse(text).message;
  } catch (error) {
    throw new ToolFailure(`Crossref returned invalid JSON: ${error.message}`, 'MCM_EXTERNAL_BAD_RESPONSE');
  }
  const record = crossrefRecord(item);
  if (!record) throw new ToolFailure(`Crossref DOI ${doi} has an unsupported work type.`, 'MCM_EXTERNAL_UNSUPPORTED');
  return record;
}

async function fetchArxivById(sourceId) {
  const params = new URLSearchParams({ id_list: sourceId });
  const text = await fetchText(`https://export.arxiv.org/api/query?${params.toString()}`, 'application/atom+xml', 'arXiv');
  const entry = /<entry>([\s\S]*?)<\/entry>/.exec(text)?.[1];
  if (!entry) throw new ToolFailure(`arXiv id ${sourceId} was not found.`, 'MCM_EXTERNAL_NOT_FOUND');
  const record = arxivRecord(entry);
  if (!record) throw new ToolFailure(`arXiv id ${sourceId} could not be parsed.`, 'MCM_EXTERNAL_BAD_RESPONSE');
  return record;
}

async function fetchExternalRecord(parsed) {
  switch (parsed.source) {
    case 'openalex': return fetchOpenAlexById(parsed.sourceId);
    case 'crossref': return fetchCrossrefByDoi(parsed.sourceId);
    case 'arxiv': return fetchArxivById(parsed.sourceId);
    default: throw new ToolFailure(`Unknown source: ${parsed.source}`, 'MCM_BAD_SOURCE');
  }
}

export async function loadExternalLibrary(root) {
  const records = await readJsonl(path.join(root, EXTERNAL_LIBRARY));
  return records.map((record) => ({
    ...record,
    authors: Array.isArray(record.authors) ? record.authors : String(record.authors || '').split(';').map((s) => s.trim()).filter(Boolean),
  }));
}

async function usedCiteKeys(root, externalRecords) {
  const used = new Set();
  for (const entry of await readJsonl(SEED_FILE)) {
    if (entry.citeKey) used.add(String(entry.citeKey));
  }
  for (const entry of externalRecords) {
    if (entry.citeKey) used.add(String(entry.citeKey));
  }
  const bib = await readText(path.join(root, 'paper', 'refs.bib'), '');
  for (const match of bib.matchAll(/@\s*\w+\s*\{\s*([^,\s]+)\s*,/g)) used.add(match[1]);
  return used;
}

export async function importExternalRecords(root, ids) {
  const wanted = Array.isArray(ids) ? ids : String(ids || '').split(',').map((item) => item.trim()).filter(Boolean);
  if (wanted.length === 0) throw new ToolFailure('ids must contain at least one external id.', 'MCM_IDS_REQUIRED');
  const existing = await loadExternalLibrary(root);
  const byId = new Map(existing.map((entry) => [String(entry.id), entry]));
  const byKey = new Map(existing.map((entry) => [dedupeKey(entry), entry]).filter(([key]) => key));
  const seedIndex = await loadSeedIndex();
  const used = await usedCiteKeys(root, existing);
  const imported = [];
  const skipped = [];
  const errors = [];
  for (const rawId of wanted) {
    const id = String(rawId).trim();
    if (byId.has(id)) {
      skipped.push({ id, reason: 'already-imported', citeKey: byId.get(id).citeKey || '' });
      continue;
    }
    const parsed = parseExternalId(id);
    if (!parsed) {
      errors.push({ id, message: 'Not a recognized external id (expected oa:W..., cr:DOI, or ax:arxiv-id).' });
      continue;
    }
    try {
      const record = await fetchExternalRecord(parsed);
      const key = dedupeKey(record);
      if (key && seedIndex.has(key)) {
        skipped.push({
          id,
          reason: 'duplicate-of-local-seed',
          citeKey: seedIndex.get(key).citeKey || '',
          duplicateOf: seedIndex.get(key).id,
        });
        continue;
      }
      if (key && byKey.has(key)) {
        skipped.push({ id, reason: 'duplicate-of-existing-record', citeKey: byKey.get(key).citeKey || '', duplicateOf: byKey.get(key).id });
        continue;
      }
      record.id = parsed.id;
      record.reviewStatus = 'unreviewed';
      record.importedAt = new Date().toISOString();
      record.citeKey = deriveCiteKey(record, used);
      await appendJsonl(path.join(root, EXTERNAL_LIBRARY), record);
      byId.set(record.id, record);
      if (key) byKey.set(key, record);
      imported.push({
        id: record.id,
        citeKey: record.citeKey,
        source: record.source,
        title: record.title,
        year: record.year,
        venue: record.venue,
        reviewStatus: record.reviewStatus,
      });
    } catch (error) {
      errors.push({ id, message: error?.message || String(error) });
    }
  }
  return {
    ok: errors.length === 0,
    path: path.relative(root, path.join(root, EXTERNAL_LIBRARY)).replaceAll('\\', '/'),
    imported,
    skipped,
    errors,
    count: imported.length,
    note: 'External records are stored as unreviewed candidates. Check the version of record, license, and full text before using them as evidence.',
  };
}

export function renderExternalSearch(result) {
  const lines = [
    `${result.shown} external result(s) for "${result.query}" (sources: ${result.sources.join(', ')}).`,
  ];
  if (result.yearFrom || result.yearTo) lines.push(`Year filter: ${result.yearFrom || '—'}–${result.yearTo || '—'}.`);
  lines.push('');
  for (const entry of result.results) {
    const authors = entry.authors?.slice(0, 3).join(', ') || 'Unknown authors';
    const more = entry.authors?.length > 3 ? ' et al.' : '';
    lines.push(`- **${entry.id}** ${entry.title} — ${authors}${more} (${entry.year || 'n.d.'}). ${entry.venue || 'Unknown venue'}.`);
    const ids = [entry.doi ? `DOI: ${entry.doi}` : '', entry.arxiv ? `arXiv: ${entry.arxiv}` : ''].filter(Boolean).join(' · ');
    lines.push(`  Type: ${entry.type || 'unknown'}; source: ${EXTERNAL_SOURCE_LABELS[entry.source] || entry.source}; review status: ${entry.reviewStatus}.${ids ? ` ${ids}.` : ''}`);
    if (entry.abstract) lines.push(`  Abstract: ${truncate(entry.abstract, 420)}`);
    if (entry.localSeedId) lines.push(`  Local seed duplicate: ${entry.localSeedId} (prefer the reviewed seed entry when appropriate).`);
    if (entry.alsoIn?.length) lines.push(`  Also found in: ${entry.alsoIn.map((item) => `${EXTERNAL_SOURCE_LABELS[item.source] || item.source} (${item.id})`).join(', ')}.`);
  }
  if (result.notes?.length) {
    lines.push('', 'Source notes:');
    for (const note of result.notes) lines.push(`- ${EXTERNAL_SOURCE_LABELS[note.source] || note.source}: ${note.note}`);
  }
  if (result.errors?.length) {
    lines.push('', 'Source errors:');
    for (const error of result.errors) lines.push(`- ${EXTERNAL_SOURCE_LABELS[error.source] || error.source}: ${error.message}`);
  }
  lines.push('', result.note, '', 'Next: choose ids and run mcm_literature action=import with them; then use action=bib to add selected entries to paper/refs.bib.');
  return lines.join('\n');
}

export function renderImport(result) {
  const lines = [`Imported ${result.count} external record(s) into ${result.path}.`];
  for (const entry of result.imported) {
    lines.push(`- ${entry.id} → ${entry.citeKey} — ${entry.title} (${entry.year || 'n.d.'})`);
  }
  if (result.skipped.length) {
    lines.push('', 'Skipped:');
    for (const item of result.skipped) {
      lines.push(`- ${item.id}: ${item.reason}${item.duplicateOf ? ` (duplicate of ${item.duplicateOf})` : ''}${item.citeKey ? `; key ${item.citeKey}` : ''}`);
    }
  }
  if (result.errors.length) {
    lines.push('', 'Errors:');
    for (const item of result.errors) lines.push(`- ${item.id}: ${item.message}`);
  }
  lines.push('', result.note);
  return lines.join('\n');
}
