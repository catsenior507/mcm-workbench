import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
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
  generateAiReport,
  scaffoldPaper,
} from '../lib/paper.js';
import { loadRules, phaseAt } from '../lib/rules.js';
import { PLUGIN_ROOT, readJson, readText } from '../lib/util.js';

async function makeTempProject(prefix = 'mcm-workbench-test-') {
  const dir = await mkdtemp(path.join(os.tmpdir(), prefix));
  return dir;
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

test('bundled knowledge has six playbooks and eighteen method cards', async () => {
  const playbooks = await listKnowledge({ type: 'playbook', limit: 100 });
  assert.equal(playbooks.total, 6);
  const methods = await listKnowledge({ type: 'method', limit: 100 });
  assert.equal(methods.total, 18);
  const a = await getKnowledge('A');
  assert.equal(a.kind, 'playbook');
  assert.match(a.item.title, /连续型/);
  const fairness = await listKnowledge({ query: '公平性', type: 'method' });
  assert.ok(fairness.items.some((item) => item.id === 'fairness-audit'));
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

test('AI report refuses CJK text instead of producing an uncompilable body', async () => {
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
    await assert.rejects(
      () => generateAiReport(root),
      /CJK\/full-width characters/,
    );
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

test('packaged templates carry the 2027 placeholder and identity markers', async () => {
  const main = await readText(path.join(PLUGIN_ROOT, 'templates', 'latex', 'main.tex'));
  const ai = await readText(path.join(PLUGIN_ROOT, 'templates', 'latex', 'ai_use_report.tex'));
  assert.match(main, /Team \\Team/);
  assert.match(main, /Page \\thepage/);
  assert.match(main, /MCM-TEMPLATE-PLACEHOLDER/);
  assert.match(main, /\\begin\{document\}/);
  assert.match(main, /tabular\*/);
  assert.match(ai, /Report on Use of AI/);
  assert.match(ai, /AI Use Report — Page/);
});
