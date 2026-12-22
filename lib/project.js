import { readdir } from 'node:fs/promises';
import path from 'node:path';
import {
  DEFAULT_PROBLEM,
  DEFAULT_TEAM,
  PLUGIN_ROOT,
  ToolFailure,
  appendJsonl,
  ensureDir,
  fileExists,
  findExecutable,
  firstLine,
  formatBytes,
  formatTime,
  readJson,
  readJsonl,
  readText,
  readProject,
  requireProject,
  todayIso,
  tryProcess,
  versionOf,
  writeJson,
  writeText,
} from './util.js';
import { deadlinesView, loadRules, phaseAt, rulesSummary } from './rules.js';
import { scaffoldPaper, writePaperConfig } from './paper.js';

const DIRS = [
  '.mcm',
  'refs',
  'data/raw',
  'data/processed',
  'src',
  'results',
  'figures',
  'paper',
  'reports',
];

function validateProblem(value) {
  if (value === undefined || value === null || value === '') return undefined;
  const problem = String(value).trim().toUpperCase();
  if (!/^[A-F]$/.test(problem)) throw new ToolFailure('problem must be one of A, B, C, D, E, F.', 'MCM_BAD_PROBLEM');
  return problem;
}

function validateTeam(value) {
  if (value === undefined || value === null || value === '') return undefined;
  const team = String(value).trim();
  if (!/^\d{3,20}$/.test(team)) throw new ToolFailure('teamControl must be 3–20 digits (for example 2618526).', 'MCM_BAD_TEAM');
  return team;
}

function validateEngine(value) {
  if (value === undefined || value === null || value === '') return undefined;
  const engine = String(value).trim().toLowerCase();
  if (!['pdflatex', 'xelatex'].includes(engine)) throw new ToolFailure('latexEngine must be pdflatex or xelatex.', 'MCM_BAD_ENGINE');
  return engine;
}

function validateNetwork(value) {
  if (value === undefined || value === null || value === '') return undefined;
  const mode = String(value).trim().toLowerCase();
  if (!['keywords', 'local-only'].includes(mode)) throw new ToolFailure('networkMode must be keywords or local-only.', 'MCM_BAD_NETWORK');
  return mode;
}

function cleanTerms(value) {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw new ToolFailure('forbiddenTerms must be an array of strings.', 'MCM_BAD_TERMS');
  const terms = value.map((item) => String(item).trim()).filter(Boolean);
  if (terms.length > 100) throw new ToolFailure('forbiddenTerms supports at most 100 terms.', 'MCM_BAD_TERMS');
  return [...new Set(terms)];
}

export async function initProject(baseDir, options = {}) {
  const root = path.resolve(baseDir);
  const existing = await readProject(root);
  if (existing) throw new ToolFailure(`An MCM/ICM project already exists at ${existing.root}.`, 'MCM_PROJECT_EXISTS');
  const problem = validateProblem(options.problem);
  const teamControl = validateTeam(options.teamControl);
  const engine = validateEngine(options.latexEngine) || 'pdflatex';
  const networkMode = validateNetwork(options.networkMode) || 'keywords';
  const forbiddenTerms = cleanTerms(options.forbiddenTerms) || [];
  for (const dir of DIRS) await ensureDir(path.join(root, dir));
  const project = {
    schemaVersion: 1,
    edition: 2027,
    contest: 'MCM/ICM',
    problem: problem || null,
    teamControl: teamControl || '',
    latexEngine: engine,
    networkMode,
    createdAt: todayIso(),
    updatedAt: todayIso(),
    notes: 'Created by mcm-workbench. The official rules always take precedence.',
  };
  await writeJson(path.join(root, '.mcm', 'project.json'), project);
  const privateData = {
    forbiddenTerms,
    note: 'Local-only terms checked by mcm_paper audit. Do not commit this file.',
  };
  await writeJson(path.join(root, '.mcm', 'private.json'), privateData);
  if (!(await fileExists(path.join(root, '.mcm', 'ai-log.jsonl')))) {
    await writeText(path.join(root, '.mcm', 'ai-log.jsonl'), '');
  }
  if (!(await fileExists(path.join(root, 'refs', 'evidence.jsonl')))) {
    await writeText(path.join(root, 'refs', 'evidence.jsonl'), '');
  }
  const gitignore = path.join(root, '.gitignore');
  if (!(await fileExists(gitignore))) {
    await writeText(gitignore, [
      '.mcm/private.json',
      'paper/build/',
      'paper/*.aux',
      'paper/*.log',
      'paper/*.out',
      'paper/*.bbl',
      'paper/*.bcf',
      'paper/*.blg',
      'paper/*.run.xml',
      'paper/*.toc',
      '',
    ].join('\n'));
  }
  const paper = await scaffoldPaper(root, project);
  return {
    ok: true,
    root,
    project,
    created: [
      '.mcm/project.json',
      '.mcm/private.json',
      '.mcm/ai-log.jsonl',
      'refs/evidence.jsonl',
      ...paper.created,
      'paper/config.tex',
    ],
    skipped: paper.skipped,
    message: 'MCM/ICM project initialized. Set the team control number and problem choice before compiling the final paper.',
  };
}

export async function projectStatus(baseDir, now = new Date()) {
  const found = await readProject(baseDir);
  if (!found) {
    return {
      ok: true,
      initialized: false,
      message: 'No MCM/ICM project in this workspace. Run mcm_project action=init.',
    };
  }
  const { root, project } = found;
  const rules = await loadRules(project.edition || 2027);
  const phase = phaseAt(rules, now);
  const deadlines = deadlinesView(rules, now);
  const next = phase.next ? deadlines.find((item) => item.key === phase.next.key) : undefined;
  const aiLog = await readJsonl(path.join(root, '.mcm', 'ai-log.jsonl'));
  const externalLibrary = await readJsonl(path.join(root, 'refs', 'external-library.jsonl'));
  const refsText = await readText(path.join(root, 'paper', 'refs.bib'), '');
  const refsCount = (refsText.match(/^\s*@\w+\s*\{/gm) || []).length;
  const file = async (rel) => (await fileExists(path.join(root, rel)) ? rel : null);
  return {
    ok: true,
    initialized: true,
    root,
    project: {
      edition: project.edition,
      problem: project.problem || null,
      teamControl: project.teamControl || null,
      latexEngine: project.latexEngine || 'pdflatex',
      networkMode: project.networkMode || 'keywords',
      createdAt: project.createdAt,
    },
    phase: { key: phase.key, label: phase.label },
    rules: rulesSummary(rules),
    nextDeadline: next || null,
    deadlines,
    artifacts: {
      paperMainTex: await file('paper/main.tex'),
      mainPdf: await file('paper/build/main.pdf'),
      aiReportTex: await file('paper/ai_use_report.tex'),
      aiReportPdf: await file('paper/build/ai_use_report.pdf'),
      submissionPdf: await file('paper/build/submission.pdf'),
      preflightReport: await file('reports/preflight.json'),
    },
    counts: {
      aiLogEntries: aiLog.length,
      bibEntries: refsCount,
      externalLibraryEntries: externalLibrary.length,
    },
    warnings: [
      ...(project.teamControl ? [] : ['Team control number is not set.']),
      ...(project.problem ? [] : ['Problem choice is not set.']),
    ],
  };
}

export async function setProject(baseDir, options = {}) {
  const { root, project, projectFile } = await requireProject(baseDir);
  const changed = [];
  const problem = validateProblem(options.problem);
  const teamControl = validateTeam(options.teamControl);
  const latexEngine = validateEngine(options.latexEngine);
  const networkMode = validateNetwork(options.networkMode);
  const forbiddenTerms = cleanTerms(options.forbiddenTerms);
  if (problem !== undefined) {
    project.problem = problem;
    changed.push('problem');
  }
  if (teamControl !== undefined) {
    project.teamControl = teamControl;
    changed.push('teamControl');
  }
  if (latexEngine !== undefined) {
    project.latexEngine = latexEngine;
    changed.push('latexEngine');
  }
  if (networkMode !== undefined) {
    project.networkMode = networkMode;
    changed.push('networkMode');
  }
  project.updatedAt = todayIso();
  await writeJson(projectFile, project);
  if (await fileExists(path.join(root, 'paper', 'config.tex'))) {
    await writePaperConfig(root, project);
  }
  if (forbiddenTerms !== undefined) {
    const privateFile = path.join(root, '.mcm', 'private.json');
    const privateData = await readJson(privateFile, {});
    privateData.forbiddenTerms = forbiddenTerms;
    await writeJson(privateFile, privateData);
    changed.push('forbiddenTerms');
  }
  return {
    ok: true,
    changed,
    project: {
      edition: project.edition,
      problem: project.problem,
      teamControl: project.teamControl,
      latexEngine: project.latexEngine,
      networkMode: project.networkMode,
    },
    forbiddenTermCount: (await readJson(path.join(root, '.mcm', 'private.json'), {})).forbiddenTerms?.length || 0,
    message: changed.length ? 'Project settings updated.' : 'No settings were provided.',
  };
}

export async function appendAiLog(baseDir, options = {}) {
  const { root } = await requireProject(baseDir);
  const purpose = String(options.purpose || '').trim();
  if (!purpose) throw new ToolFailure('purpose is required for an AI-use entry.', 'MCM_AI_PURPOSE_REQUIRED');
  const entry = {
    timestamp: todayIso(),
    tool: String(options.tool || 'DeepSeek Harness').trim(),
    model: options.model ? String(options.model).trim() : '',
    purpose,
  };
  for (const key of ['query', 'output', 'verification']) {
    if (options[key] !== undefined && String(options[key]).trim().length > 0) {
      entry[key] = String(options[key]);
    }
  }
  if (options.files !== undefined) {
    const files = Array.isArray(options.files) ? options.files.map(String) : [String(options.files)];
    if (files.length > 0) entry.files = files;
  }
  await appendJsonl(path.join(root, '.mcm', 'ai-log.jsonl'), entry);
  const entries = await readJsonl(path.join(root, '.mcm', 'ai-log.jsonl'));
  return {
    ok: true,
    entries: entries.length,
    entry,
    complete: Boolean(entry.model && entry.query && entry.output),
    message: 'AI-use entry appended. The final report will be generated once with mcm_paper action=ai-report.',
  };
}

async function dataPackInfo() {
  let playbooks = 0;
  let methods = 0;
  let library = 0;
  let pythonTemplates = 0;
  try {
    playbooks = (await readdir(path.join(PLUGIN_ROOT, 'data', 'playbooks'))).filter((name) => name.endsWith('.json')).length;
  } catch {}
  try {
    const data = await readJson(path.join(PLUGIN_ROOT, 'data', 'methods.json'), []);
    methods = Array.isArray(data) ? data.length : 0;
  } catch {}
  try {
    library = (await readJsonl(path.join(PLUGIN_ROOT, 'data', 'library', 'seed-2027.jsonl'))).length;
  } catch {}
  try {
    const manifest = await readJson(path.join(PLUGIN_ROOT, 'templates', 'python', 'manifest.json'), []);
    pythonTemplates = Array.isArray(manifest) ? manifest.length : 0;
  } catch {}
  return { playbooks, methods, library, pythonTemplates };
}

async function pythonPackageInfo() {
  const modules = ['numpy', 'scipy', 'pandas', 'matplotlib', 'sklearn', 'statsmodels', 'networkx'];
  const script = `import importlib.util, json; modules = ${JSON.stringify(modules)}; print(json.dumps({name: importlib.util.find_spec(name) is not None for name in modules}))`;
  const check = await tryProcess('python', ['-c', script], { timeoutMs: 30000 });
  if (!check.ok || !check.result) {
    return { available: false, packages: {}, missing: modules, error: check.error?.message || 'python is unavailable' };
  }
  try {
    const packages = JSON.parse(check.result.stdout.trim());
    const missing = modules.filter((name) => !packages[name]);
    return { available: true, packages, missing, ready: missing.length === 0 };
  } catch (error) {
    return { available: false, packages: {}, missing: modules, error: `could not parse Python module check: ${error.message}` };
  }
}

async function packageFilesPresent() {
  const required = [
    'templates/latex/main.tex',
    'templates/latex/preamble.tex',
    'templates/latex/ai_use_report.tex',
    'templates/latex/ai_use_report_body.tex',
    'templates/latex/refs.bib',
    'data/rules/2027.json',
  ];
  const missing = [];
  for (const rel of required) {
    if (!(await fileExists(path.join(PLUGIN_ROOT, rel)))) missing.push(rel);
  }
  return { ok: missing.length === 0, missing };
}

export async function doctor(baseDir) {
  const found = await readProject(baseDir);
  const project = found?.project;
  const rules = await loadRules(project?.edition || 2027);
  const engine = project?.latexEngine === 'xelatex' ? 'xelatex' : 'pdflatex';
  const commands = [
    ['pdflatex', '--version'],
    ['xelatex', '--version'],
    ['biber', '--version'],
    ['pdfinfo', '-v'],
    ['pdftotext', '-v'],
    ['pdfunite', '-v'],
    ['python', '--version'],
  ];
  const tools = {};
  for (const [name, arg] of commands) {
    const result = await versionOf(name, [arg]);
    tools[name] = {
      available: result.available,
      version: result.version || (result.available ? 'present' : 'missing'),
    };
  }
  const required = new Set([engine, 'biber', 'pdfinfo', 'pdftotext', 'pdfunite']);
  for (const name of required) {
    if (!tools[name]?.available) {
      if (!tools[name]) tools[name] = { available: false, version: 'missing' };
    }
  }
  const data = await dataPackInfo();
  const pythonPackages = await pythonPackageInfo();
  const templates = await packageFilesPresent();
  const missingRequired = [...required].filter((name) => !tools[name]?.available);
  const ready = missingRequired.length === 0 && templates.ok;
  let projectView = null;
  if (found) {
    const status = await projectStatus(baseDir);
    projectView = {
      root: found.root,
      problem: project.problem || null,
      teamControl: project.teamControl || null,
      latexEngine: engine,
      networkMode: project.networkMode || 'keywords',
      aiLogEntries: status.counts.aiLogEntries,
    };
  }
  return {
    ok: true,
    ready,
    engine,
    tools,
    requiredTools: [...required],
    missingRequiredTools: missingRequired,
    dataPack: data,
    pythonPackages,
    templates,
    project: projectView,
    rules: rulesSummary(rules),
    checksPerformed: 'executable discovery, data/template presence, and optional Python module discovery; compile smoke test not run by doctor',
    notes: [
      'Run mcm_paper action=compile to test the actual TeX and biber toolchain on this machine.',
      'The plugin does not need latexmk or Perl; it runs pdflatex/xelatex and biber directly.',
      'For CJK in the main report, set latexEngine=xelatex; ctex/xeCJK, fontspec, unicode-math, and a platform CJK font are required. The AI-use report uses xelatex automatically when it contains CJK.',
      'Python is optional: the eight runnable templates use numpy, scipy, pandas, matplotlib, scikit-learn, statsmodels, and networkx.',
    ],
  };
}

export { formatTime, firstLine, formatBytes, DEFAULT_PROBLEM, DEFAULT_TEAM };
