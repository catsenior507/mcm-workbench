import path from 'node:path';
import { readdir } from 'node:fs/promises';
import {
  PLUGIN_ROOT,
  ToolFailure,
  normalizeText,
  readJson,
} from './util.js';
import { loadCodeTemplates } from './code-templates.js';

let cache;

async function loadData() {
  if (cache) return cache;
  const playbookDir = path.join(PLUGIN_ROOT, 'data', 'playbooks');
  const files = (await readdir(playbookDir)).filter((name) => name.endsWith('.json')).sort();
  const playbooks = await Promise.all(files.map((file) => readJson(path.join(playbookDir, file))));
  const methods = await readJson(path.join(PLUGIN_ROOT, 'data', 'methods.json'));
  const templates = await loadCodeTemplates();
  cache = {
    playbooks: playbooks.sort((a, b) => String(a.id).localeCompare(String(b.id))),
    methods: [...methods].sort((a, b) => String(a.id).localeCompare(String(b.id))),
    templates: [...templates].sort((a, b) => String(a.id).localeCompare(String(b.id))),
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
    type: item.type || (kind === 'method' ? 'method' : kind === 'template' ? 'template' : 'playbook'),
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
  if (!['all', 'playbook', 'method', 'template'].includes(type)) {
    throw new ToolFailure('type must be all, playbook, method, or template.', 'MCM_BAD_TYPE');
  }
  const direction = options.direction ? String(options.direction).toUpperCase() : undefined;
  if (direction && !['A', 'B', 'C', 'D', 'E', 'F', 'X'].includes(direction)) {
    throw new ToolFailure('direction must be A, B, C, D, E, F, or X.', 'MCM_BAD_DIRECTION');
  }
  const query = options.query ? String(options.query) : '';
  const limit = Math.min(100, Math.max(1, Number(options.limit) || 50));
  let items = [];
  const templateIds = new Set(data.templates.map((item) => String(item.id).toLowerCase()));
  if (type === 'all' || type === 'playbook') {
    items.push(...data.playbooks.map((item) => ({ ...makeItem('playbook', item), score: scoreItem(item, query) })));
  }
  if (type === 'all' || type === 'method') {
    items.push(...data.methods.map((item) => ({
      ...makeItem('method', item),
      hasTemplate: templateIds.has(String(item.id).toLowerCase()),
      score: scoreItem(item, query),
    })));
  }
  if (type === 'all' || type === 'template') {
    items.push(...data.templates.map((item) => ({
      ...makeItem('template', item),
      methodId: item.methodId,
      entrypoint: item.entrypoint,
      dependencies: item.dependencies || [],
      score: scoreItem(item, query),
    })));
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

export async function getKnowledge(id, options = {}) {
  const data = await loadData();
  const wanted = String(id || '').trim().toUpperCase();
  const playbook = data.playbooks.find((item) => String(item.id).toUpperCase() === wanted);
  const method = data.methods.find((item) => String(item.id).toUpperCase() === wanted);
  const template = data.templates.find((item) => String(item.id).toUpperCase() === wanted);
  const preferred = String(options.preferredKind || '').toLowerCase();
  const kinds = ['playbook', 'method', 'template'];
  if (kinds.includes(preferred)) {
    kinds.splice(kinds.indexOf(preferred), 1);
    kinds.unshift(preferred);
  }
  for (const kind of kinds) {
    if (kind === 'playbook' && playbook) {
      return { ok: true, kind: 'playbook', id: playbook.id, item: playbook };
    }
    if (kind === 'method' && method) {
      return {
        ok: true,
        kind: 'method',
        id: method.id,
        item: method,
        template: data.templates.find((item) => String(item.id).toLowerCase() === String(method.id).toLowerCase()),
      };
    }
    if (kind === 'template' && template) {
      return { ok: true, kind: 'template', id: template.id, item: template, template };
    }
  }
  throw new ToolFailure(`Unknown playbook, method, or template id: ${id}`, 'MCM_KNOWLEDGE_NOT_FOUND');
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
  } else if (result.kind === 'template') {
    lines.push(item.summary || '', '');
    lines.push(...listField('Method', item.methodId));
    lines.push(...listField('Entry point', item.entrypoint));
    lines.push(...listField('Dependencies', item.dependencies));
    lines.push(...listField('Outputs', item.outputs));
    lines.push(...listField('Tags', item.tags));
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
    if (result.template) {
      lines.push('## Runnable Python template', '');
      lines.push(`- Entry point: ${result.template.entrypoint}`);
      lines.push(`- Dependencies: ${(result.template.dependencies || []).join(', ')}`);
      lines.push(`- Outputs: ${(result.template.outputs || []).join(', ')}`);
      lines.push(`- Scaffold with: mcm_knowledge action=scaffold id=${result.template.id}`);
      lines.push('');
    }
  }
  return lines.join('\n').trim();
}

export function renderKnowledgeList(result) {
  if (!result.items.length) {
    return result.query
      ? `No playbooks, methods, or templates matched "${result.query}".`
      : 'No knowledge items available.';
  }
  const lines = [`${result.total} item(s) matched${result.query ? ` "${result.query}"` : ''}. Showing ${result.items.length}.`, ''];
  for (const item of result.items) {
    lines.push(`- **${item.id}** [${item.kind}/${item.direction}] ${item.title}`);
    if (item.summary) lines.push(`  ${item.summary}`);
  }
  lines.push('', 'Use mcm_knowledge action=get with an id for the full card.');
  return lines.join('\n');
}
