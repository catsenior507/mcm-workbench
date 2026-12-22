import path from 'node:path';
import { realpath, stat } from 'node:fs/promises';
import {
  ToolFailure,
  isInside,
  readJson,
  requireProject,
} from './util.js';
import {
  appendAiLog,
  initProject,
  projectStatus,
  setProject,
} from './project.js';
import { getKnowledge, listKnowledge } from './knowledge.js';
import {
  importBibliography,
  searchLiterature,
} from './literature.js';
import {
  importExternalRecords,
  searchExternal,
} from './external.js';
import { scaffoldCodeTemplate } from './code-templates.js';
import {
  auditPaper,
  compilePaper,
  generateAiReport,
  scaffoldPaper,
  writePaperConfig,
} from './paper.js';

export const PANEL_CHANNEL = '/mcm-workbench';

function getWorkspaceRegistry(ctx) {
  const registry = typeof ctx.get === 'function' ? ctx.get('workspaceRegistry') : undefined;
  if (!registry || typeof registry.list !== 'function') {
    throw new ToolFailure('DSH workspace registry is unavailable; the web panel cannot resolve a workspace.', 'MCM_NO_WORKSPACE');
  }
  return registry;
}

async function resolveWorkspace(ctx, input) {
  if (!input || typeof input !== 'string') {
    throw new ToolFailure('The web panel needs the current session workspace path.', 'MCM_NO_CWD');
  }
  let resolved;
  try {
    resolved = await realpath(input);
    const info = await stat(resolved);
    if (!info.isDirectory()) throw new Error('not a directory');
  } catch (error) {
    throw new ToolFailure(`The session workspace is unavailable: ${error.message}`, 'MCM_BAD_WORKSPACE');
  }
  const registry = getWorkspaceRegistry(ctx);
  const matches = [];
  for (const workspace of registry.list()) {
    let workspacePath;
    try {
      workspacePath = await realpath(workspace.path);
    } catch {
      workspacePath = path.resolve(workspace.path);
    }
    if (isInside(workspacePath, resolved)) {
      matches.push({ workspace, workspacePath });
    }
  }
  if (matches.length === 0) {
    throw new ToolFailure('The session path is not inside a registered DSH workspace.', 'MCM_WORKSPACE_NOT_ALLOWED');
  }
  matches.sort((left, right) => right.workspacePath.length - left.workspacePath.length);
  const { workspace } = matches[0];
  return {
    cwd: resolved,
    workspace: {
      id: workspace.id,
      title: workspace.title,
      path: workspacePathOf(workspace),
    },
  };
}

function workspacePathOf(workspace) {
  return workspace.path;
}

function assertNetworkAllowed(project) {
  if (String(project.networkMode || 'keywords') === 'local-only') {
    throw new ToolFailure(
      'External literature requests are disabled by networkMode=local-only for this project.',
      'MCM_NETWORK_DISABLED',
    );
  }
}

async function loadOverview(ctx, payload) {
  const base = await resolveWorkspace(ctx, payload.cwd);
  const status = await projectStatus(base.cwd);
  let preflight = null;
  let forbiddenTerms = [];
  if (status.initialized) {
    preflight = await readJson(path.join(status.root, 'reports', 'preflight.json'), null);
    const privateData = await readJson(path.join(status.root, '.mcm', 'private.json'), {});
    forbiddenTerms = Array.isArray(privateData.forbiddenTerms) ? privateData.forbiddenTerms : [];
  }
  return { ...base, status, preflight, forbiddenTerms };
}

async function citeExternalRecord(root, id) {
  const imported = await importExternalRecords(root, [id]);
  if (imported.errors?.length) {
    throw new ToolFailure(imported.errors.map((item) => item.message).join('; '), 'MCM_EXTERNAL_IMPORT_FAILED');
  }
  let targetId = id;
  if (imported.imported?.length) {
    targetId = imported.imported[0].id;
  } else if (imported.skipped?.length) {
    targetId = imported.skipped[0].duplicateOf || imported.skipped[0].id;
  }
  const bib = await importBibliography(root, [targetId]);
  return { imported, bib, targetId };
}

export async function runPanelAction(ctx, endpoint, payload = {}) {
  const args = payload && typeof payload === 'object' ? payload : {};
  switch (endpoint) {
    case 'overview':
      return loadOverview(ctx, args);
    case 'project.init': {
      const base = await resolveWorkspace(ctx, args.cwd);
      const created = await initProject(base.cwd, {
        problem: args.problem,
        teamControl: args.teamControl,
        latexEngine: args.latexEngine,
        networkMode: args.networkMode,
        forbiddenTerms: args.forbiddenTerms,
      });
      return { ...created, overview: await loadOverview(ctx, { cwd: base.cwd }) };
    }
    case 'project.set': {
      const base = await resolveWorkspace(ctx, args.cwd);
      const updated = await setProject(base.cwd, {
        problem: args.problem,
        teamControl: args.teamControl,
        latexEngine: args.latexEngine,
        networkMode: args.networkMode,
        forbiddenTerms: args.forbiddenTerms,
      });
      return { ...updated, overview: await loadOverview(ctx, { cwd: base.cwd }) };
    }
    case 'project.aiLog': {
      const base = await resolveWorkspace(ctx, args.cwd);
      const result = await appendAiLog(base.cwd, {
        tool: args.tool,
        model: args.model,
        purpose: args.purpose,
        query: args.query,
        output: args.output,
        verification: args.verification,
        files: args.files,
      });
      return result;
    }
    case 'knowledge.list':
      return listKnowledge({
        type: args.type,
        direction: args.direction,
        query: args.query,
        limit: args.limit,
      });
    case 'knowledge.get':
      return getKnowledge(args.id, { preferredKind: args.kind });
    case 'template.scaffold': {
      const base = await resolveWorkspace(ctx, args.cwd);
      const { root } = await requireProject(base.cwd);
      return scaffoldCodeTemplate(root, args.id, { target: args.target, force: args.force });
    }
    case 'literature.local':
      return searchLiterature({ query: args.query, direction: args.direction, limit: args.limit });
    case 'literature.external': {
      const base = await resolveWorkspace(ctx, args.cwd);
      const { project } = await requireProject(base.cwd);
      assertNetworkAllowed(project);
      return searchExternal({
        query: args.query,
        sources: args.sources,
        limit: args.limit,
        yearFrom: args.yearFrom,
        yearTo: args.yearTo,
      });
    }
    case 'literature.import': {
      const base = await resolveWorkspace(ctx, args.cwd);
      const { root, project } = await requireProject(base.cwd);
      assertNetworkAllowed(project);
      return importExternalRecords(root, args.ids);
    }
    case 'literature.externalCite': {
      const base = await resolveWorkspace(ctx, args.cwd);
      const { root, project } = await requireProject(base.cwd);
      assertNetworkAllowed(project);
      return citeExternalRecord(root, args.id);
    }
    case 'literature.bib': {
      const base = await resolveWorkspace(ctx, args.cwd);
      const { root } = await requireProject(base.cwd);
      return importBibliography(root, args.ids, { path: args.path });
    }
    case 'paper.scaffold': {
      const base = await resolveWorkspace(ctx, args.cwd);
      const { root, project } = await requireProject(base.cwd);
      return scaffoldPaper(root, project);
    }
    case 'paper.compile': {
      const base = await resolveWorkspace(ctx, args.cwd);
      const { root, project } = await requireProject(base.cwd);
      await writePaperConfig(root, project);
      return compilePaper(root, project);
    }
    case 'paper.audit': {
      const base = await resolveWorkspace(ctx, args.cwd);
      const { root, project } = await requireProject(base.cwd);
      return auditPaper(root, project);
    }
    case 'paper.aiReport': {
      const base = await resolveWorkspace(ctx, args.cwd);
      const { root } = await requireProject(base.cwd);
      return generateAiReport(root);
    }
    default:
      throw new ToolFailure(`Unknown MCM Workbench panel endpoint: ${endpoint}`, 'MCM_PANEL_BAD_ENDPOINT');
  }
}

export function createPanelRpcHandler(ctx) {
  return async (endpoint, payload, signal, peer) => {
    if (peer?.principal?.kind !== 'owner') {
      return {
        ok: false,
        error: { code: 'mcm-panel/forbidden', message: 'The MCM panel requires owner access.', details: {} },
      };
    }
    try {
      if (signal?.aborted) throw signal.reason || new Error('aborted');
      const value = await runPanelAction(ctx, endpoint, payload);
      return { ok: true, value };
    } catch (error) {
      return {
        ok: false,
        error: {
          code: error?.code || 'mcm-panel/error',
          message: error?.message || String(error),
          details: {},
        },
      };
    }
  };
}
