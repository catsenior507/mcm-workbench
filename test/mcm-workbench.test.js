import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { apply } from '../lib/index.js';
import {
  appendAiLog,
  initProject,
  projectStatus,
  setProject,
} from '../lib/project.js';
import { getKnowledge, listKnowledge } from '../lib/knowledge.js';
import {
  addEvidence,
  getLiterature,
  importBibliography,
  searchLiterature,
} from '../lib/literature.js';
import {
  auditPaper,
  containsCjk,
  generateAiReport,
  scaffoldPaper,
} from '../lib/paper.js';
import { loadRules, phaseAt } from '../lib/rules.js';
import { PLUGIN_ROOT, readJson, readText } from '../lib/util.js';
import {
  importExternalRecords,
  loadExternalLibrary,
  parseExternalId,
  searchExternal,
} from '../lib/external.js';
import {
  loadCodeTemplates,
  scaffoldCodeTemplate,
} from '../lib/code-templates.js';
import {
  PANEL_CHANNEL,
  createPanelRpcHandler,
  runPanelAction,
} from '../lib/panel-api.js';

async function makeTempProject(prefix = 'mcm-workbench-test-') {
  const dir = await mkdtemp(path.join(os.tmpdir(), prefix));
  return dir;
}

function fakeResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async text() {
      return typeof body === 'string' ? body : JSON.stringify(body);
    },
  };
}

function withFetch(handler) {
  const original = globalThis.fetch;
  globalThis.fetch = async (url) => handler(String(url));
  return () => {
    globalThis.fetch = original;
  };
}

function openAlexFixture(id, doi, title, year, author, venue) {
  return {
    id: `https://openalex.org/${id}`,
    doi: `https://doi.org/${doi}`,
    title,
    publication_year: year,
    publication_date: `${year}-03-01`,
    authorships: [{ author: { display_name: author } }],
    primary_location: {
      landing_page_url: `https://doi.org/${doi}`,
      pdf_url: '',
      source: { display_name: venue, host_organization_name: 'Test Publisher' },
    },
    biblio: { volume: '10', issue: '2', first_page: '1', last_page: '12' },
    type: 'article',
    ids: {},
    cited_by_count: 3,
    abstract_inverted_index: { An: [0], abstract: [1], follows: [2] },
    keywords: [{ display_name: 'fairness' }],
    relevance_score: 10,
  };
}

function crossrefFixture(doi, title, year, given, family, venue) {
  return {
    DOI: doi,
    title: [title],
    author: [{ given, family }],
    published: { 'date-parts': [[year, 1, 1]] },
    'container-title': [venue],
    type: 'journal-article',
    URL: `https://doi.org/${doi}`,
  };
}

function arxivFixture() {
  const entry = `
    <entry>
      <id>http://arxiv.org/abs/2401.00001v1</id>
      <title>A Preprint About Fairness</title>
      <published>2024-01-15T00:00:00Z</published>
      <summary>A short synthetic summary.</summary>
      <link href="https://arxiv.org/abs/2401.00001v1" rel="alternate" type="text/html"/>
      <link href="https://arxiv.org/pdf/2401.00001v1" rel="related" type="application/pdf" title="pdf"/>
      <author><name>Grace Hopper</name></author>
      <arxiv:primary_category term="cs.LG"/>
      <category term="cs.LG"/>
    </entry>`;
  return `<?xml version="1.0" encoding="UTF-8"?><feed xmlns:arxiv="http://arxiv.org/schemas/atom"><entry>${entry}</entry></feed>`;
}

function externalFetchHandler() {
  const openAlexItems = [
    openAlexFixture('W900', '10.1145/3616865', 'Fairness in Machine Learning: A Survey', 2024, 'Simon Caton', 'ACM Computing Surveys'),
    openAlexFixture('W901', '10.5555/demo-article', 'Reliable Models for Fair Decisions', 2023, 'Ada Lovelace', 'Journal of Testing'),
  ];
  const crossrefItems = [
    crossrefFixture('10.1145/3616865', 'Fairness in Machine Learning: A Survey', 2024, 'Simon', 'Caton', 'ACM Computing Surveys'),
    crossrefFixture('10.5555/other', 'Cross-Source Deduplication Test', 2022, 'Alan', 'Turing', 'Journal of Tests'),
  ];
  const byId = {
    W900: openAlexItems[0],
    W901: openAlexItems[1],
  };
  return (input) => {
    const url = new URL(input);
    if (url.hostname === 'api.openalex.org') {
      if (url.pathname.startsWith('/works/')) {
        const id = url.pathname.split('/').pop();
        if (byId[id]) return fakeResponse(byId[id]);
        return fakeResponse({ error: 'not found' }, 404);
      }
      return fakeResponse({ meta: { notice: 'No API key' }, results: openAlexItems });
    }
    if (url.hostname === 'api.crossref.org') {
      const decoded = decodeURIComponent(url.pathname);
      if (decoded === '/works') return fakeResponse({ message: { items: crossrefItems } });
      const match = crossrefItems.find((item) => decoded.endsWith(item.DOI));
      if (match) return fakeResponse({ message: match });
      return fakeResponse({ message: { error: 'not found' } }, 404);
    }
    if (url.hostname === 'export.arxiv.org') return fakeResponse(arxivFixture());
    return fakeResponse({ error: 'unexpected url' }, 404);
  };
}

test('rules phases follow the 2027 schedule', async () => {
  const rules = await loadRules(2027);
  assert.equal(phaseAt(rules, new Date('2026-12-22T00:00:00Z')).key, 'prep');
  assert.equal(phaseAt(rules, new Date('2027-01-28T21:00:00Z')).key, 'waiting');
  assert.equal(phaseAt(rules, new Date('2027-01-29T00:00:00Z')).key, 'contest');
  assert.equal(phaseAt(rules, new Date('2027-02-02T01:30:00Z')).key, 'submission-only');
  assert.equal(phaseAt(rules, new Date('2027-02-02T03:00:00Z')).key, 'closed');
  assert.equal(rules.limits.mainPages, 25);
  assert.equal(rules.format.aiReport.countsTowardPageLimit, false);
});

test('plugin registers four tools and three runtime skills', () => {
  const tools = [];
  const skills = [];
  const ctx = {
    tools: {
      register(definition) {
        tools.push(definition);
        return () => {};
      },
    },
    get(name) {
      if (name === 'skills') {
        return {
          register(definition) {
            skills.push(definition);
            return () => {};
          },
        };
      }
      return undefined;
    },
    effect() {},
  };
  apply(ctx);
  assert.deepEqual(tools.map((tool) => tool.name).sort(), [
    'mcm_knowledge',
    'mcm_literature',
    'mcm_paper',
    'mcm_project',
  ]);
  assert.deepEqual(skills.map((skill) => skill.name).sort(), [
    'mcm-contest',
    'mcm-paper',
    'mcm-research',
  ]);
  for (const tool of tools) {
    assert.equal(tool.parameters.type, 'object');
    assert.equal(tool.output.schema.type, 'object');
    assert.equal(typeof tool.execute, 'function');
  }
  for (const skill of skills) {
    assert.ok(skill.description.length > 20);
    assert.ok(skill.content.length > 100);
    assert.equal(skill.resourceBase?.path, PLUGIN_ROOT);
  }
});

test('project lifecycle: init, status, set, AI log, config sync', async () => {
  const root = await makeTempProject();
  try {
    const init = await initProject(root, {
      problem: 'C',
      teamControl: '2618526',
      forbiddenTerms: ['Test University'],
    });
    assert.equal(init.ok, true);
    assert.ok(await readFile(path.join(root, '.mcm', 'project.json'), 'utf8'));
    assert.ok(await readFile(path.join(root, 'paper', 'main.tex'), 'utf8'));
    assert.ok(await readFile(path.join(root, 'paper', 'config.tex'), 'utf8'));
    assert.match(await readText(path.join(root, 'paper', 'config.tex')), /\\newcommand\{\\Team\}\{2618526\}/);
    assert.match(await readText(path.join(root, 'paper', 'config.tex')), /\\newcommand\{\\Problem\}\{C\}/);

    const status = await projectStatus(root);
    assert.equal(status.initialized, true);
    assert.equal(status.project.problem, 'C');
    assert.equal(status.project.teamControl, '2618526');
    assert.equal(status.nextDeadline.key, 'registration');
    assert.equal(status.counts.aiLogEntries, 0);

    const changed = await setProject(root, { problem: 'F', teamControl: '1234567', forbiddenTerms: ['甲同学'] });
    assert.ok(changed.changed.includes('problem'));
    assert.ok(changed.changed.includes('forbiddenTerms'));
    assert.match(await readText(path.join(root, 'paper', 'config.tex')), /\\newcommand\{\\Problem\}\{F\}/);
    const privateData = await readJson(path.join(root, '.mcm', 'private.json'));
    assert.deepEqual(privateData.forbiddenTerms, ['甲同学']);

    const logged = await appendAiLog(root, {
      tool: 'DeepSeek Harness',
      model: 'test-model',
      purpose: 'Draft a model outline',
      query: 'Draft an outline',
      output: 'An outline',
      verification: 'Team checked it',
    });
    assert.equal(logged.entries, 1);
    assert.equal(logged.complete, true);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('bundled knowledge has six playbooks, nineteen method cards, and eight templates', async () => {
  const playbooks = await listKnowledge({ type: 'playbook', limit: 100 });
  assert.equal(playbooks.total, 6);
  const methods = await listKnowledge({ type: 'method', limit: 100 });
  assert.equal(methods.total, 19);
  const a = await getKnowledge('A');
  assert.equal(a.kind, 'playbook');
  assert.match(a.item.title, /连续型/);
  const fairness = await listKnowledge({ query: '公平性', type: 'method' });
  assert.ok(fairness.items.some((item) => item.id === 'fairness-audit'));
  const templates = await listKnowledge({ type: 'template', limit: 100 });
  assert.equal(templates.total, 8);
  const methodWithTemplate = await getKnowledge('ode-parameter-estimation');
  const templateCard = await getKnowledge('ode-parameter-estimation', { preferredKind: 'template' });
  assert.equal(methodWithTemplate.kind, 'method');
  assert.ok(methodWithTemplate.template);
  assert.equal(templateCard.kind, 'template');
  assert.equal(templateCard.item.entrypoint, methodWithTemplate.template.entrypoint);
  assert.equal(methodWithTemplate.kind, 'method');
  assert.equal(methodWithTemplate.template.id, 'ode-parameter-estimation');
});

test('external identifiers and external search merge academic sources', async () => {
  assert.equal(parseExternalId('oa:W123').source, 'openalex');
  assert.equal(parseExternalId('cr:10.1145/3616865').source, 'crossref');
  assert.equal(parseExternalId('ax:2401.00001v1').source, 'arxiv');
  assert.equal(parseExternalId('not-an-id'), undefined);
  const restore = withFetch(externalFetchHandler());
  try {
    const result = await searchExternal({
      query: 'fairness',
      sources: ['openalex', 'crossref', 'arxiv'],
      limit: 10,
    });
    assert.equal(result.ok, true);
    assert.equal(result.errors.length, 0);
    assert.equal(result.results.length, 4);
    const duplicate = result.results.find((entry) => entry.doi === '10.1145/3616865');
    assert.equal(duplicate.localSeedId, 'C01');
    assert.ok(duplicate.alsoIn.some((entry) => entry.source === 'crossref'));
    assert.equal(result.results.filter((entry) => entry.doi === '10.1145/3616865').length, 1);
    assert.ok(result.results.some((entry) => entry.source === 'arxiv' && entry.year === 2024));
  } finally {
    restore();
  }
});

test('external import persists candidates and feeds BibTeX', async () => {
  const root = await makeTempProject();
  const restore = withFetch(externalFetchHandler());
  try {
    await initProject(root, {});
    const result = await importExternalRecords(root, [
      'oa:W900',
      'oa:W901',
      'cr:10.5555/other',
      'ax:2401.00001v1',
    ]);
    assert.equal(result.ok, true);
    assert.equal(result.imported.length, 3);
    assert.ok(result.skipped.some((item) => item.reason === 'duplicate-of-local-seed' && item.duplicateOf === 'C01'));

    const library = await loadExternalLibrary(root);
    assert.equal(library.length, 3);
    const externalArticle = library.find((entry) => entry.id === 'oa:W901');
    assert.equal(externalArticle.citeKey, 'lovelace2023reliable');
    assert.equal(externalArticle.reviewStatus, 'unreviewed');
    const got = await getLiterature(['oa:W901', 'ax:2401.00001v1'], root);
    assert.equal(got.found.length, 2);
    assert.equal(got.found[0].reviewStatus, 'unreviewed');
    assert.equal(got.found[1].reviewStatus, 'unreviewed');

    const bib = await importBibliography(root, ['oa:W901', 'ax:2401.00001v1']);
    assert.deepEqual(bib.added, ['lovelace2023reliable', 'hopper2024preprint']);
    const bibText = await readText(path.join(root, 'paper', 'refs.bib'));
    assert.match(bibText, /@article\{lovelace2023reliable,/);
    assert.match(bibText, /eprinttype = \{arXiv\}/);

    const again = await importExternalRecords(root, ['oa:W901']);
    assert.ok(again.skipped.some((item) => item.reason === 'already-imported'));
  } finally {
    restore();
    await rm(root, { recursive: true, force: true });
  }
});

test('networkMode local-only blocks external search before any request', async () => {
  const root = await makeTempProject();
  let literatureTool;
  try {
    await initProject(root, { networkMode: 'local-only' });
    const ctx = {
      tools: {
        register(definition) {
          if (definition.name === 'mcm_literature') literatureTool = definition;
          return () => {};
        },
      },
      get(name) {
        if (name === 'skills') return { register: () => () => {} };
        if (name === 'workingDirectory') return { ensure: async () => root };
        return undefined;
      },
      effect() {},
    };
    apply(ctx);
    const result = await literatureTool.execute(
      { action: 'external', query: 'fairness' },
      { agent: {}, signal: new AbortController().signal },
    );
    assert.equal(result.ok, false);
    assert.equal(result.error.code, 'MCM_NETWORK_DISABLED');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('template listing and scaffolding copy runnable starters', async () => {
  const templates = await loadCodeTemplates();
  assert.equal(templates.length, 8);
  const root = await makeTempProject();
  try {
    await initProject(root, {});
    const result = await scaffoldCodeTemplate(root, 'ode-parameter-estimation');
    assert.ok(result.files.includes('main.py'));
    assert.ok(result.files.includes('README.md'));
    assert.match(await readText(path.join(root, 'src', 'ode-parameter-estimation', 'main.py')), /logistic ODE/);
    await assert.rejects(
      () => scaffoldCodeTemplate(root, 'ode-parameter-estimation'),
      /already exists and is not empty/,
    );
    const forced = await scaffoldCodeTemplate(root, 'ode-parameter-estimation', { force: true });
    assert.equal(forced.overwritten, true);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('local seed library search, evidence, and BibTeX merge', async () => {
  const root = await makeTempProject();
  try {
    await initProject(root, {});
    const result = await searchLiterature({ query: '公平性', limit: 5 });
    assert.ok(result.results.some((entry) => entry.id === 'C01'));
    const one = await getLiterature(['C01']);
    assert.equal(one.found[0].title, 'Fairness in Machine Learning: A Survey');
    assert.equal(one.found[0].reviewStatus, 'pending-review');

    const bib = await importBibliography(root, ['C01', 'C02']);
    assert.deepEqual(bib.added, ['caton2024fairness', 'allgaier2024crossvalidation']);
    const bibText = await readText(path.join(root, 'paper', 'refs.bib'));
    assert.match(bibText, /@article\{caton2024fairness,/);
    assert.match(bibText, /Cross-Validation Visualized/);
    assert.doesNotMatch(bibText, /archivePrefix/);

    const again = await importBibliography(root, ['C01']);
    assert.equal(again.added.length, 0);
    assert.deepEqual(again.skipped, ['caton2024fairness']);
    assert.equal((await readText(path.join(root, 'paper', 'refs.bib'))).match(/@article\{caton2024fairness,/g).length, 1);

    const evidence = await addEvidence(root, {
      claim: 'Multiple fairness metrics can conflict.',
      paperId: 'C01',
      evidenceLevel: 'metadata-only',
      usedIn: 'fairness section',
    });
    assert.equal(evidence.record.id, 'E0001');
    assert.ok(await readText(path.join(root, 'refs', 'evidence.jsonl')));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('paper scaffold, AI report generation, and audit failure before compile', async () => {
  const root = await makeTempProject();
  try {
    const init = await initProject(root, { problem: 'A', teamControl: '1234567' });
    assert.equal(init.ok, true);
    const mainBefore = await readText(path.join(root, 'paper', 'main.tex'));
    const scaffold = await scaffoldPaper(root, (await projectStatus(root)).project);
    assert.equal(scaffold.created.length, 0);
    assert.equal(await readText(path.join(root, 'paper', 'main.tex')), mainBefore);
    await appendAiLog(root, {
      tool: 'DeepSeek Harness',
      model: 'test-model',
      purpose: 'Write the model section',
      query: 'Draft model section',
      output: 'Draft text',
      verification: 'Checked against equations',
    });
    const report = await generateAiReport(root);
    assert.equal(report.entries, 1);
    const body = await readText(path.join(root, 'paper', 'ai_use_report_body.tex'));
    assert.match(body, /Draft model section/);
    assert.match(body, /test-model/);
    assert.doesNotMatch(body, /MCM-TEMPLATE-PLACEHOLDER/);

    const audit = await auditPaper(root, (await projectStatus(root)).project);
    assert.equal(audit.verdict, 'fail');
    assert.ok(audit.checks.some((item) => item.id === 'main-pdf' && item.status === 'fail'));
    assert.ok(await readText(path.join(root, 'reports', 'preflight.json')));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('AI report accepts CJK text for the XeLaTeX path', async () => {
  const root = await makeTempProject();
  try {
    await initProject(root, {});
    await appendAiLog(root, {
      tool: 'DeepSeek Harness',
      model: 'test-model',
      purpose: '中文用途',
      query: '中文查询',
      output: '中文输出',
    });
    const report = await generateAiReport(root);
    assert.equal(report.entries, 1);
    const body = await readText(path.join(root, 'paper', 'ai_use_report_body.tex'));
    assert.match(body, /中文查询/);
    assert.match(body, /中文输出/);
    assert.equal(containsCjk('中文'), true);
    assert.equal(containsCjk('English only'), false);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('tool wrapper uses the mocked session workspace', async () => {
  const root = await makeTempProject();
  try {
    let projectTool;
    const ctx = {
      tools: {
        register(definition) {
          if (definition.name === 'mcm_project') projectTool = definition;
          return () => {};
        },
      },
      get(name) {
        if (name === 'skills') return { register: () => () => {} };
        if (name === 'workingDirectory') return { ensure: async () => root };
        return undefined;
      },
      effect() {},
    };
    apply(ctx);
    const result = await projectTool.execute(
      { action: 'init', problem: 'B', teamControl: '7654321' },
      { agent: {}, signal: new AbortController().signal },
    );
    assert.equal(result.ok, true);
    assert.match(result.text, /Initialized an MCM\/ICM project/);
    assert.ok(await readFile(path.join(root, '.mcm', 'project.json'), 'utf8'));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('host plugin registers the panel RPC channel with the connection service', () => {
  let channel = '';
  let handler;
  let disposer;
  const connectionCtx = {
    connection: {
      rpc: {
        handle(channelName, callback) {
          channel = channelName;
          handler = callback;
          return async () => {};
        },
      },
    },
    effect(callback) {
      disposer = callback();
    },
  };
  const ctx = {
    tools: { register: () => () => {} },
    get(name) {
      if (name === 'skills') return { register: () => () => {} };
      return undefined;
    },
    effect(callback) {
      callback();
    },
    inject(services, callback) {
      if (services.includes('connection')) callback(connectionCtx);
    },
  };
  apply(ctx);
  assert.equal(channel, '/mcm-workbench');
  assert.equal(typeof handler, 'function');
  assert.equal(typeof disposer, 'function');
});

test('panel API validates workspace ownership and covers the UI action payloads', async () => {
  const root = await makeTempProject();
  const registry = {
    list: () => [{ id: 'workspace-test', title: 'Test workspace', path: root }],
  };
  const ctx = {
    get(name) {
      return name === 'workspaceRegistry' ? registry : undefined;
    },
  };
  try {
    await initProject(root, { problem: 'B', teamControl: '1234567' });
    const overview = await runPanelAction(ctx, 'overview', { cwd: root });
    assert.equal(overview.status.initialized, true);
    assert.equal(overview.status.project.problem, 'B');
    assert.equal(overview.workspace.id, 'workspace-test');
    assert.deepEqual(overview.forbiddenTerms, []);
    await assert.rejects(
      () => runPanelAction(ctx, 'overview', { cwd: path.dirname(root) }),
      /not inside a registered DSH workspace/,
    );
    const handler = createPanelRpcHandler(ctx);
    const ownerResult = await handler('overview', { cwd: root }, new AbortController().signal, { principal: { kind: 'owner' } });
    assert.equal(ownerResult.ok, true);
    assert.equal(ownerResult.value.status.initialized, true);
    const denied = await handler('overview', { cwd: root }, new AbortController().signal, { principal: { kind: 'guest' } });
    assert.equal(denied.ok, false);
    assert.equal(denied.error.code, 'mcm-panel/forbidden');
    const known = await runPanelAction(ctx, 'knowledge.list', { type: 'method', limit: 1 });
    assert.equal(known.items.length, 1);
    const templateCard = await runPanelAction(ctx, 'knowledge.get', { id: 'ode-parameter-estimation', kind: 'template' });
    assert.equal(templateCard.kind, 'template');
    const changed = await runPanelAction(ctx, 'project.set', { cwd: root, problem: 'D' });
    assert.equal(changed.project.problem, 'D');
    const appended = await runPanelAction(ctx, 'project.aiLog', {
      cwd: root,
      tool: 'DeepSeek Harness',
      model: 'panel-test',
      purpose: 'Panel API test',
      query: 'q',
      output: 'o',
    });
    assert.ok(appended.entries >= 1);
    const report = await runPanelAction(ctx, 'paper.aiReport', { cwd: root });
    assert.ok(report.entries >= 1);
    const scaffold = await runPanelAction(ctx, 'template.scaffold', { cwd: root, id: 'ode-parameter-estimation' });
    assert.equal(scaffold.ok, true);
    const local = await runPanelAction(ctx, 'literature.local', { limit: 1 });
    assert.equal(local.results.length, 1);
    const bib = await runPanelAction(ctx, 'literature.bib', { cwd: root, ids: [local.results[0].id] });
    assert.equal(bib.ok, true);
    assert.ok(bib.added.length >= 1);
    const paperScaffold = await runPanelAction(ctx, 'paper.scaffold', { cwd: root });
    assert.ok(Array.isArray(paperScaffold.skipped));
    const audit = await runPanelAction(ctx, 'paper.audit', { cwd: root });
    assert.equal(audit.ok, true);
    assert.ok(['pass', 'warn', 'fail'].includes(audit.verdict));
    assert.equal(PANEL_CHANNEL, '/mcm-workbench');
    assert.deepEqual(await readJson(path.join(root, 'reports', 'missing-preflight.json'), { empty: true }), { empty: true });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('packaged templates carry the 2027 placeholder and identity markers', async () => {
  const main = await readText(path.join(PLUGIN_ROOT, 'templates', 'latex', 'main.tex'));
  const ai = await readText(path.join(PLUGIN_ROOT, 'templates', 'latex', 'ai_use_report.tex'));
  const preamble = await readText(path.join(PLUGIN_ROOT, 'templates', 'latex', 'preamble.tex'));
  assert.match(main, /Team \\Team/);
  assert.match(main, /Page \\thepage/);
  assert.match(main, /MCM-TEMPLATE-PLACEHOLDER/);
  assert.match(main, /\\begin\{document\}/);
  assert.match(main, /tabular\*/);
  assert.match(ai, /Report on Use of AI/);
  assert.match(ai, /AI Use Report — Page/);
  assert.match(main, /\\input\{preamble\}/);
  assert.match(ai, /\\input\{preamble\}/);
  assert.match(preamble, /\\usepackage\{unicode-math\}/);
  assert.match(preamble, /\\usepackage\[UTF8, scheme=plain\]\{ctex\}/);
  assert.match(preamble, /\\usepackage\{bm\}/);
});

test('package metadata exposes the web client and its panel registration', async () => {
  const packageJson = await readJson(path.join(PLUGIN_ROOT, 'package.json'));
  const client = await readText(path.join(PLUGIN_ROOT, 'lib', 'client.js'));
  assert.equal(packageJson.exports['./client'], './lib/client.js');
  assert.equal(packageJson.dsh.client.platform, 'web');
  assert.ok(packageJson.dsh.client.inject.includes('@deepseek-ai/dsh-client-connection'));
  assert.match(client, /ctx\.slots\.inject\('sidebar\.panellist'/);
  assert.match(client, /ctx\.slots\.inject\('main'/);
  assert.match(client, /ctx\.connection\.rpc\.call\(CHANNEL/);
});
