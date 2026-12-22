import path from 'node:path';
import { readdir } from 'node:fs/promises';
import {
  PLUGIN_ROOT,
  ToolFailure,
  normalizeText,
  readJson,
} from './util.js';

let cache;

async function loadData() {
  if (cache) return cache;
  const playbookDir = path.join(PLUGIN_ROOT, 'data', 'playbooks');
  const files = (await readdir(playbookDir)).filter((name) => name.endsWith('.json')).sort();
  const playbooks = await Promise.all(files.map((file) => readJson(path.join(playbookDir, file))));
  const methods = await readJson(path.join(PLUGIN_ROOT, 'data', 'methods.json'));
  cache = {
    playbooks: playbooks.sort((a, b) => String(a.id).localeCompare(String(b.id))),
    methods: [...methods].sort((a, b) => String(a.id).localeCompare(String(b.id))),
  };
  return cache;
}

function searchable(text) {
  if (Array.isArray(text)) return text.join(' ');
  if (text && typeof text === 'object') return Object.values(text).flat().join(' ');
  return String(text ?? '');
}

function makeItem(kind, item) {
  return {
    kind,
    id: item.id,
    title: item.title,
    direction: item.direction,
    summary: item.summary,
    tags: item.tags || [],
    type: item.type || 'playbook',
  };
}

function scoreItem(item, query) {
  const tokens = normalizeText(query)
    .split(/[\s,，;；。、/|]+/)
    .map((token) => token.trim())
    .filter(Boolean);
  if (tokens.length === 0) return 1;
  const haystack = normalizeText([
    item.id,
    item.title,
    item.direction,
    item.summary,
    item.tags,
    item.modelFamilies,
    item.whenToUse,
    item.avoidWhen,
    item.fingerprints,
  ].map(searchable).join(' '));
  let score = 0;
  for (const token of tokens) {
    if (haystack.includes(token)) score += 1;
    if (normalizeText(item.title || '').includes(token)) score += 2;
    if (normalizeText((item.tags || []).join(' ')).includes(token)) score += 2;
  }
  return score;
}

export async function listKnowledge(options = {}) {
  const data = await loadData();
  const type = options.type || 'all';
  const direction = options.direction ? String(options.direction).toUpperCase() : undefined;
  if (direction && !['A', 'B', 'C', 'D', 'E', 'F', 'X'].includes(direction)) {
    throw new ToolFailure('direction must be A, B, C, D, E, F, or X.', 'MCM_BAD_DIRECTION');
  }
  const query = options.query ? String(options.query) : '';
  const limit = Math.min(100, Math.max(1, Number(options.limit) || 50));
  let items = [];
  if (type === 'all' || type === 'playbook') {
    items.push(...data.playbooks.map((item) => ({ ...makeItem('playbook', item), score: scoreItem(item, query) })));
  }
  if (type === 'all' || type === 'method') {
    items.push(...data.methods.map((item) => ({ ...makeItem('method', item), score: scoreItem(item, query) })));
  }
  if (direction) items = items.filter((item) => item.direction === direction);
  if (query) items = items.filter((item) => item.score > 0);
  items.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  return {
    ok: true,
    query,
    direction: direction || null,
    count: Math.min(items.length, limit),
    total: items.length,
    items: items.slice(0, limit).map(({ score, ...item }) => item),
  };
}

export async function getKnowledge(id) {
  const data = await loadData();
  const wanted = String(id || '').trim().toUpperCase();
  const playbook = data.playbooks.find((item) => String(item.id).toUpperCase() === wanted);
  if (playbook) return { ok: true, kind: 'playbook', id: playbook.id, item: playbook };
  const method = data.methods.find((item) => String(item.id).toUpperCase() === wanted);
  if (method) return { ok: true, kind: 'method', id: method.id, item: method };
  throw new ToolFailure(`Unknown playbook or method id: ${id}`, 'MCM_KNOWLEDGE_NOT_FOUND');
}

function listField(label, value) {
  if (value === undefined || value === null || value === '') return [];
  if (Array.isArray(value)) {
    if (value.length === 0) return [];
    const lines = [`**${label}:**`];
    for (const item of value) lines.push(`- ${item}`);
    lines.push('');
    return lines;
  }
  return [`**${label}:** ${value}`, ''];
}

export function renderKnowledgeItem(result) {
  const item = result.item;
  const lines = [`# ${item.id} · ${item.title}`, ''];
  if (result.kind === 'playbook') {
    lines.push(item.summary, '');
    for (const [label, key] of [
      ['Official label', 'officialLabel'],
      ['Official focus', 'officialFocus'],
      ['Recent problems', 'recentProblems'],
      ['Problem fingerprints', 'fingerprints'],
      ['Model families', 'modelFamilies'],
      ['Data needs', 'dataNeeds'],
      ['Validation', 'validation'],
      ['Deliverables', 'deliverables'],
      ['Pitfalls', 'pitfalls'],
      ['Seed references', 'seedRefs'],
      ['Time plan', 'timePlan'],
    ]) {
      lines.push(...listField(label, item[key]));
    }
  } else {
    lines.push(item.summary || '', '');
    for (const [label, key] of [
      ['Use when', 'whenToUse'],
      ['Avoid when', 'avoidWhen'],
      ['Assumptions', 'assumptions'],
      ['Inputs', 'inputs'],
      ['Outputs', 'outputs'],
      ['Mathematical idea', 'mathIdea'],
      ['Implementation', 'implementation'],
      ['Validation', 'validation'],
      ['Sensitivity / robustness', 'sensitivity'],
      ['Compute', 'compute'],
      ['Pitfalls', 'pitfalls'],
      ['References', 'refs'],
    ]) {
      lines.push(...listField(label, item[key]));
    }
  }
  return lines.join('\n').trim();
}

export function renderKnowledgeList(result) {
  if (!result.items.length) return result.query ? `No playbooks or methods matched "${result.query}".` : 'No knowledge items available.';
  const lines = [`${result.total} item(s) matched${result.query ? ` "${result.query}"` : ''}. Showing ${result.items.length}.`, ''];
  for (const item of result.items) {
    lines.push(`- **${item.id}** [${item.kind}/${item.direction}] ${item.title}`);
    if (item.summary) lines.push(`  ${item.summary}`);
  }
  lines.push('', 'Use mcm_knowledge action=get with an id for the full card.');
  return lines.join('\n');
}
