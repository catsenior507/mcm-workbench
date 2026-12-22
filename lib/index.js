import path from 'node:path';
import {
  PLUGIN_ROOT,
  ToolFailure,
  findProjectRoot,
  readBundledText,
  resolveInside,
  requireProject,
} from './util.js';
import {
  appendAiLog,
  doctor,
  initProject,
  projectStatus,
  setProject,
} from './project.js';
import {
  getKnowledge,
  listKnowledge,
  renderKnowledgeItem,
  renderKnowledgeList,
} from './knowledge.js';
import {
  addEvidence,
  getLiterature,
  importBibliography,
  renderEvidence,
  renderGet,
  renderSearch,
  searchLiterature,
} from './literature.js';
import {
  importExternalRecords,
  renderExternalSearch,
  renderImport,
  searchExternal,
} from './external.js';
import { scaffoldCodeTemplate } from './code-templates.js';
import { PANEL_CHANNEL, createPanelRpcHandler } from './panel-api.js';
import {
  auditPaper,
  compilePaper,
  generateAiReport,
  scaffoldPaper,
  writePaperConfig,
} from './paper.js';

export const name = 'mcm-workbench';
export const inject = ['tools'];

const OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: true,
  properties: {
    ok: { type: 'boolean' },
    text: { type: 'string' },
    error: {
      type: 'object',
      additionalProperties: true,
      properties: {
        code: { type: 'string' },
        message: { type: 'string' },
      },
    },
  },
};

const SKILLS = [
  {
    name: 'mcm-contest',
    file: 'mcm-contest.md',
    description: 'End-to-end MCM/ICM contest workflow (美赛): project status, problem choice, direction playbooks, method cards, local literature, computation traceability, AI-use logging, and the final submission gate.',
    whenToUse: 'Use when the user is preparing for or working on the MCM/ICM contest, including 2027 preparation, problem selection, modeling, writing, or final checks.',
  },
  {
    name: 'mcm-research',
    file: 'mcm-research.md',
    description: 'Search the local MCM/ICM seed literature library, distinguish metadata/abstract/full-text evidence, record evidence, and add verified metadata to the BibTeX file.',
    whenToUse: 'Use when the team needs literature, wants to support a claim, or needs to manage references/bibliography for the MCM/ICM paper.',
  },
  {
    name: 'mcm-paper',
    file: 'mcm-paper.md',
    description: 'Work with the MCM/ICM LaTeX starter, compile with pdflatex or xelatex plus biber, generate the separate Report on Use of AI, and run the 25-page/anonymity/citation PDF audit. The AI-use report automatically uses xelatex when it contains CJK; the main report needs latexEngine=xelatex for CJK.',
    whenToUse: 'Use when creating, compiling, auditing, or preparing to submit the MCM/ICM solution paper or AI-use report.',
  },
];

async function currentWorkspace(ctx, exec) {
  const wd = typeof ctx.get === 'function' ? ctx.get('workingDirectory') : undefined;
  if (wd && typeof wd.ensure === 'function' && exec?.agent) {
    try {
      return await wd.ensure(exec.agent, exec.signal);
    } catch {
      // Fall through to the process directory only if the harness has no
      // usable session working directory (for example a unit test).
    }
  }
  return process.cwd();
}

function projectInitText(result) {
  const lines = [
    `Initialized an MCM/ICM project at ${result.root}.`,
    'Created or checked project folders, .mcm/project.json, .mcm/private.json, .mcm/ai-log.jsonl, and the paper starter.',
  ];
  if (result.project.teamControl) lines.push(`Team control number: ${result.project.teamControl}`);
  else lines.push('Team control number: not set yet (use mcm_project action=set before final compile).');
  if (result.project.problem) lines.push(`Problem choice: ${result.project.problem}`);
  else lines.push('Problem choice: not set yet (use mcm_project action=set after choosing the problem).');
  lines.push('Paper starter files were written to paper/. Read the generated template and replace every MCM-TEMPLATE-PLACEHOLDER marker.');
  return lines.join('\n');
}

function projectStatusText(result) {
  if (!result.initialized) return result.message;
  const lines = [
    `Project: ${result.root}`,
    `Phase: ${result.phase.label} (${result.phase.key}).`,
    `Problem: ${result.project.problem || 'not set'}; team control: ${result.project.teamControl || 'not set'}; engine: ${result.project.latexEngine}; network: ${result.project.networkMode}.`,
  ];
  if (result.nextDeadline) {
    lines.push(`Next deadline: ${result.nextDeadline.label} — ${result.nextDeadline.beijing} Beijing / ${result.nextDeadline.newYork} New York; ${result.nextDeadline.remaining}.`);
    lines.push('Remember: work stops at 2027-02-02 09:00 Beijing; submission closes at 10:00 Beijing.');
  } else {
    lines.push('All 2027 deadlines have passed.');
  }
  lines.push(`AI-use log entries: ${result.counts.aiLogEntries}; bibliography entries: ${result.counts.bibEntries}; imported external records: ${result.counts.externalLibraryEntries || 0}.`);
  const artifacts = Object.entries(result.artifacts).filter(([, value]) => value).map(([key, value]) => `${key}=${value}`);
  lines.push(artifacts.length ? `Artifacts present: ${artifacts.join(', ')}.` : 'No compiled paper artifacts yet.');
  if (result.warnings.length) lines.push(`Warnings: ${result.warnings.join(' ')}`);
  return lines.join('\n');
}

function doctorText(result) {
  const lines = [
    `Toolchain ready for ${result.engine}: ${result.ready ? 'yes' : 'no'}.`,
    `Checked: ${result.checksPerformed}.`,
  ];
  if (result.missingRequiredTools.length) {
    lines.push(`Missing required tools: ${result.missingRequiredTools.join(', ')}.`);
  } else {
    lines.push('All required executables were found.');
  }
  const rows = Object.entries(result.tools)
    .filter(([, info]) => info.available)
    .map(([tool, info]) => `${tool}${info.version && info.version !== 'present' ? ` (${info.version})` : ''}`);
  lines.push(`Available: ${rows.join('; ') || 'none'}.`);
  const missingOptional = Object.entries(result.tools)
    .filter(([, info]) => !info.available)
    .map(([tool]) => tool);
  if (missingOptional.length) lines.push(`Not found (optional or missing): ${missingOptional.join(', ')}.`);
  lines.push(`Data pack: ${result.dataPack.playbooks} playbooks, ${result.dataPack.methods} method cards, ${result.dataPack.pythonTemplates || 0} Python templates, ${result.dataPack.library} seed-library records.`);
  if (result.pythonPackages?.available) {
    lines.push(result.pythonPackages.missing.length
      ? `Python template modules missing: ${result.pythonPackages.missing.join(', ')}.`
      : 'Python template modules are available.');
  } else {
    lines.push(`Python module check: ${result.pythonPackages?.error || 'unavailable'}.`);
  }
  if (!result.templates.ok) lines.push(`Missing package templates: ${result.templates.missing.join(', ')}.`);
  lines.push(...result.notes);
  return lines.join('\n');
}

function setProjectText(result) {
  const lines = [`Project settings changed: ${result.changed.join(', ') || 'none'}.`];
  lines.push(`Now: problem=${result.project.problem || 'not set'}, team=${result.project.teamControl || 'not set'}, engine=${result.project.latexEngine}, network=${result.project.networkMode}.`);
  if (result.changed.includes('forbiddenTerms')) lines.push(`Forbidden identity terms configured: ${result.forbiddenTermCount}.`);
  return lines.join('\n');
}

function aiLogText(result) {
  const lines = [`Recorded AI-use entry ${result.entries}.`];
  lines.push(result.complete
    ? 'The entry has model, query, and output fields.'
    : 'This entry is incomplete for a detailed report (missing model, query, and/or output). Add the missing fields if known.');
  lines.push('No report was generated. Generate the consolidated report once at final writing time with mcm_paper action=ai-report.');
  return lines.join('\n');
}

function compileText(result) {
  if (!result.ok) {
    const lines = [`Compile failed at stage ${result.stage || 'unknown'}: ${result.errorMessage || 'unknown error'}.`];
    if (result.timedOut) lines.push('The process timed out.');
    if (result.outputTail) lines.push('', 'Output tail:', result.outputTail.slice(-1800));
    if (result.logTail) lines.push('', 'LaTeX log tail:', result.logTail.slice(-1800));
    return lines.join('\n');
  }
  const lines = [
    `Compile succeeded with ${result.engine}.`,
    `Main report: ${result.main.pages ?? 'unknown'} pages (limit 25).`,
  ];
  if (result.aiReport) {
    lines.push(`AI report: ${result.aiReport.pages ?? 'unknown'} pages (not counted toward 25; engine ${result.aiReport.engine || result.engine}).`);
  }
  else lines.push('AI report was not compiled because paper/ai_use_report.tex was absent.');
  lines.push(`Submission PDF: ${result.submission.path} (${result.submission.pages ?? 'unknown'} pages; merged=${result.submission.merged}).`);
  if (result.submission.namedPath) lines.push(`Named copy: ${result.submission.namedPath}.`);
  if (result.warnings.length) lines.push(`Warnings: ${result.warnings.join(' ')}`);
  return lines.join('\n');
}

function auditText(result) {
  const counts = result.checks.reduce((acc, item) => {
    acc[item.status] = (acc[item.status] || 0) + 1;
    return acc;
  }, {});
  const lines = [
    `Audit verdict: ${result.verdict} (ready=${result.ready}).`,
    `Checks: ${counts.pass || 0} pass, ${counts.warn || 0} warn, ${counts.fail || 0} fail.`,
    `Main report pages: ${result.mainPages ?? 'unknown'} / 25; merged PDF pages: ${result.submissionPages ?? 'unknown'}.`,
  ];
  const problems = result.checks.filter((item) => item.status === 'fail' || item.status === 'warn');
  for (const item of problems) lines.push(`- [${item.status.toUpperCase()}] ${item.id}: ${item.message}`);
  if (problems.length === 0) lines.push('All automated checks passed. This is not a substitute for reading the final PDF and checking the official rules.');
  else lines.push('Failures are blocking. Warnings require human review and do not constitute a clean pass.');
  lines.push(`Report: ${result.reportPath} and ${result.markdownPath}.`);
  return lines.join('\n');
}

function makeToolDefinition(ctx, spec) {
  return {
    name: spec.name,
    description: spec.description,
    parameters: spec.parameters,
    output: {
      schema: OUTPUT_SCHEMA,
      render(_args, value) {
        return [{ type: 'text', text: value?.text || (value?.ok === false ? 'Tool call failed.' : JSON.stringify(value)) }];
      },
    },
    async execute(args, exec) {
      try {
        return lossless(await spec.handler(args ?? {}, exec));
      } catch (error) {
        if (error instanceof ToolFailure) {
          return {
            ok: false,
            text: `${spec.name} failed: ${error.message}`,
            error: { code: error.code, message: error.message },
          };
        }
        console.error(`[mcm-workbench] ${spec.name} crashed`, error);
        return {
          ok: false,
          text: `${spec.name} crashed: ${error?.message || String(error)}`,
          error: { code: 'MCM_UNEXPECTED', message: error?.message || String(error) },
        };
      }
    },
  };
}

function lossless(value) {
  if (value === null) return null;
  if (Array.isArray(value)) return value.map(lossless).filter((item) => item !== undefined);
  if (typeof value === 'object') {
    const result = {};
    for (const [key, item] of Object.entries(value)) {
      const cleaned = lossless(item);
      if (cleaned !== undefined) result[key] = cleaned;
    }
    return result;
  }
  if (value === undefined || typeof value === 'function' || typeof value === 'symbol' || typeof value === 'bigint') {
    return undefined;
  }
  return value;
}

function projectTool(ctx) {
  return makeToolDefinition(ctx, {
    name: 'mcm_project',
    description: 'Start or inspect the MCM/ICM contest workspace. Actions: init (create project, paper starter, and state), status (phase, deadlines, artifacts), doctor (local toolchain check), set (update problem/team/engine/network/forbidden identity terms), ai-log (append one structured AI-use entry; do not export a report per turn).',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        action: {
          type: 'string',
          enum: ['init', 'status', 'doctor', 'set', 'ai-log'],
          description: 'init creates the workspace; status displays phase and deadlines; doctor checks local tools; set updates project settings; ai-log appends one AI-use entry.',
        },
        project: {
          type: 'string',
          description: 'Optional project directory inside the session workspace. Defaults to the workspace itself; init creates it if needed.',
        },
        problem: {
          type: 'string',
          description: 'Problem choice: A, B, C, D, E, or F.',
        },
        teamControl: {
          type: 'string',
          description: 'Team control number (3–20 digits).',
        },
        latexEngine: {
          type: 'string',
          enum: ['pdflatex', 'xelatex'],
          description: 'LaTeX engine; default pdflatex. Use xelatex for a CJK main report. An AI-use report containing CJK automatically compiles with xelatex.',
        },
        networkMode: {
          type: 'string',
          enum: ['keywords', 'local-only'],
          description: 'Network policy for external literature adapters: keywords sends only the supplied topic-keyword query to OpenAlex/Crossref/arXiv; local-only disables all external requests.',
        },
        forbiddenTerms: {
          type: 'array',
          items: { type: 'string' },
          description: 'Names, school, advisor, or other identifiers to search for in PDF text/metadata during audit.',
        },
        tool: {
          type: 'string',
          description: 'AI tool name for an ai-log entry (default: DeepSeek Harness).',
        },
        model: {
          type: 'string',
          description: 'Model name/version for an ai-log entry, if known.',
        },
        purpose: {
          type: 'string',
          description: 'What the AI was used for (required for ai-log).',
        },
        query: {
          type: 'string',
          description: 'User-visible query/request for the ai-log entry, if known.',
        },
        output: {
          type: 'string',
          description: 'What the AI produced or contributed, for the ai-log entry.',
        },
        verification: {
          type: 'string',
          description: 'What the team checked or corrected, for the ai-log entry.',
        },
        files: {
          type: 'array',
          items: { type: 'string' },
          description: 'Files affected by the AI-assisted work.',
        },
      },
      required: ['action'],
    },
    async handler(args, exec) {
      const cwd = await currentWorkspace(ctx, exec);
      const base = args.project ? resolveInside(cwd, args.project) : cwd;
      switch (args.action) {
        case 'init': {
          const result = await initProject(base, args);
          return { ...result, text: projectInitText(result) };
        }
        case 'status': {
          const result = await projectStatus(base);
          return { ...result, text: projectStatusText(result) };
        }
        case 'doctor': {
          const result = await doctor(base);
          return { ...result, text: doctorText(result) };
        }
        case 'set': {
          const result = await setProject(base, args);
          return { ...result, text: setProjectText(result) };
        }
        case 'ai-log': {
          const result = await appendAiLog(base, args);
          return { ...result, text: aiLogText(result) };
        }
        default:
          throw new ToolFailure(`Unsupported mcm_project action: ${args.action}`, 'MCM_BAD_ACTION');
      }
    },
  });
}

function knowledgeTool(ctx) {
  return makeToolDefinition(ctx, {
    name: 'mcm_knowledge',
    description: 'Read the bundled MCM/ICM playbooks, method cards, and runnable Python templates. Use list to discover ids (filter by type/direction/query), get one id for the full card, and scaffold to copy a template into the project under src/<id>. The cards are planning guides; templates are runnable starters with synthetic data.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        action: {
          type: 'string',
          enum: ['list', 'get', 'scaffold'],
          description: 'list returns compact matches; get returns one playbook/method with template details, or a template card when type=template; scaffold copies a runnable Python template.',
        },
        id: {
          type: 'string',
          description: 'Playbook id (A–F), method id, or template id; required for get/scaffold.',
        },
        type: {
          type: 'string',
          enum: ['all', 'playbook', 'method', 'template'],
          description: 'Filter for list; for get, prefer this kind when a template shares its id with a method entry (use type=template for the template card). all includes playbooks, methods, and templates.',
        },
        direction: {
          type: 'string',
          description: 'Filter for list: A, B, C, D, E, F, or X.',
        },
        query: {
          type: 'string',
          description: 'Filter for list, in Chinese or English.',
        },
        limit: {
          type: 'integer',
          description: 'Maximum results for list (default 50).',
        },
        project: {
          type: 'string',
          description: 'Optional project directory inside the session workspace for scaffold.',
        },
        target: {
          type: 'string',
          description: 'Optional scaffold target directory inside the project (default src/<id>).',
        },
        force: {
          type: 'boolean',
          description: 'For scaffold, allow overwriting an existing non-empty target. Default false.',
        },
      },
      required: ['action'],
    },
    async handler(args, exec) {
      if (args.action === 'list') {
        const result = await listKnowledge(args);
        return { ...result, text: renderKnowledgeList(result) };
      }
      if (args.action === 'get') {
        if (!args.id) throw new ToolFailure('id is required for mcm_knowledge action=get.', 'MCM_ID_REQUIRED');
        const result = await getKnowledge(args.id, {
          preferredKind: args.type && args.type !== 'all' ? args.type : undefined,
        });
        return { ...result, text: renderKnowledgeItem(result) };
      }
      if (args.action === 'scaffold') {
        if (!args.id) throw new ToolFailure('id is required for mcm_knowledge action=scaffold.', 'MCM_ID_REQUIRED');
        const cwd = await currentWorkspace(ctx, exec);
        const base = args.project ? resolveInside(cwd, args.project) : cwd;
        const { root } = await requireProject(base);
        const result = await scaffoldCodeTemplate(root, args.id, { target: args.target, force: args.force });
        const lines = [
          result.message,
          `Files: ${result.files.join(', ')}.`,
          result.overwritten ? 'Existing files were overwritten because force=true.' : 'No existing files were overwritten.',
          result.note,
        ];
        return { ...result, text: lines.join('\n') };
      }
      throw new ToolFailure(`Unsupported mcm_knowledge action: ${args.action}`, 'MCM_BAD_ACTION');
    },
  });
}

function literatureTool(ctx) {
  function ensureNetworkAllowed(project) {
    if (String(project.networkMode || 'keywords') === 'local-only') {
      throw new ToolFailure(
        'External literature requests are disabled by networkMode=local-only for this project. '
        + 'Use the local library, or set networkMode=keywords with mcm_project action=set after confirming that only topic keywords should be sent.',
        'MCM_NETWORK_DISABLED',
      );
    }
  }
  return makeToolDefinition(ctx, {
    name: 'mcm_literature',
    description: 'Use the provisional local MCM/ICM seed library and external academic indexes. Actions: search (local search by topic), external (search OpenAlex/Crossref/arXiv using topic keywords), import (store selected external ids in refs/external-library.jsonl), get, bib (add selected entries to paper/refs.bib), evidence. External search requires a project with networkMode=keywords. External metadata is unreviewed; no general web search is used.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        action: {
          type: 'string',
          enum: ['search', 'external', 'import', 'get', 'bib', 'evidence'],
          description: 'search/get/external are read-only; import/bib/evidence write inside the project workspace. External search sends only the query words.',
        },
        project: {
          type: 'string',
          description: 'Optional project directory inside the session workspace for network, import, bib, or evidence actions.',
        },
        query: {
          type: 'string',
          description: 'Topic or keyword query. Local search accepts Chinese or English; external search expects short English topic keywords (at most 300 characters).',
        },
        direction: {
          type: 'string',
          description: 'Optional direction filter for search: A, B, C, D, E, F, or X.',
        },
        limit: {
          type: 'integer',
          description: 'Maximum results for search or external (default 8, external max 20). External returns at most this many merged results.',
        },
        ids: {
          type: 'array',
          items: { type: 'string' },
          description: 'Library ids for get/bib, or external ids (oa:..., cr:..., ax:...) for import.',
        },
        id: {
          type: 'string',
          description: 'A single library or external id (alias for ids) for get.',
        },
        path: {
          type: 'string',
          description: 'Optional bibliography path inside the project for bib (default paper/refs.bib).',
        },
        claim: {
          type: 'string',
          description: 'The claim to record for evidence.',
        },
        paperId: {
          type: 'string',
          description: 'Local or imported external id a claim refers to, for evidence.',
        },
        quote: {
          type: 'string',
          description: 'Quoted passage or precise description of support, for evidence.',
        },
        locator: {
          type: 'string',
          description: 'Section, page, or figure locator for evidence.',
        },
        evidenceLevel: {
          type: 'string',
          enum: ['fulltext', 'abstract-only', 'metadata-only', 'unverified'],
          description: 'How closely the claim was checked against the source.',
        },
        usedIn: {
          type: 'string',
          description: 'Which paper section or argument uses this claim.',
        },
        sources: {
          type: 'array',
          items: {
            type: 'string',
            enum: ['openalex', 'crossref', 'arxiv'],
          },
          description: 'External sources to query. Defaults to all three.',
        },
        yearFrom: {
          type: 'integer',
          description: 'Optional earliest publication year for external search.',
        },
        yearTo: {
          type: 'integer',
          description: 'Optional latest publication year for external search.',
        },
      },
      required: ['action'],
    },
    async handler(args, exec) {
      const cwd = await currentWorkspace(ctx, exec);
      const base = args.project ? resolveInside(cwd, args.project) : cwd;
      switch (args.action) {
        case 'search': {
          const result = await searchLiterature(args);
          return { ...result, text: renderSearch(result) };
        }
        case 'get': {
          const root = await findProjectRoot(base);
          const result = await getLiterature(args.ids || args.id, root);
          return { ...result, text: renderGet(result) };
        }
        case 'external': {
          const { project } = await requireProject(base);
          ensureNetworkAllowed(project);
          const result = await searchExternal(args);
          return { ...result, text: renderExternalSearch(result) };
        }
        case 'import': {
          const { root, project } = await requireProject(base);
          ensureNetworkAllowed(project);
          const result = await importExternalRecords(root, args.ids);
          return { ...result, text: renderImport(result) };
        }
        case 'bib': {
          const { root } = await requireProject(base);
          const result = await importBibliography(root, args.ids, { path: args.path });
          return {
            ...result,
            text: `${result.message} Target: ${result.path}. Added: ${result.added.join(', ') || 'none'}${result.skipped.length ? `; already present: ${result.skipped.join(', ')}` : ''}.`,
          };
        }
        case 'evidence': {
          const { root } = await requireProject(base);
          const result = await addEvidence(root, args);
          return { ...result, text: renderEvidence(result) };
        }
        default:
          throw new ToolFailure(`Unsupported mcm_literature action: ${args.action}`, 'MCM_BAD_ACTION');
      }
    },
  });
}

function paperTool(ctx) {
  return makeToolDefinition(ctx, {
    name: 'mcm_paper',
    description: 'Work with the MCM/ICM LaTeX project. Actions: scaffold (create missing starter files and sync paper/config.tex), compile (pdflatex/xelatex + biber + pdfunite; an AI-use report containing CJK automatically uses xelatex), audit (25-page limit, headers, anonymity, placeholders, citations, AI report, file size), ai-report (generate the separate report from the AI-use log). This tool never submits.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        action: {
          type: 'string',
          enum: ['scaffold', 'compile', 'audit', 'ai-report'],
          description: 'Paper action. Run compile before audit; run ai-report once at final writing time.',
        },
        project: {
          type: 'string',
          description: 'Optional project directory inside the session workspace.',
        },
      },
      required: ['action'],
    },
    async handler(args, exec) {
      const cwd = await currentWorkspace(ctx, exec);
      const base = args.project ? resolveInside(cwd, args.project) : cwd;
      const { root, project } = await requireProject(base);
      switch (args.action) {
        case 'scaffold': {
          const result = await scaffoldPaper(root, project);
          const lines = [
            'Paper scaffold checked.',
            `Created: ${result.created.join(', ') || 'none'}.`,
            `Already present (left untouched): ${result.skipped.join(', ') || 'none'}.`,
            'paper/config.tex was regenerated from the project settings.',
          ];
          return { ...result, ok: true, text: lines.join('\n') };
        }
        case 'compile': {
          await writePaperConfig(root, project);
          const result = await compilePaper(root, project);
          return { ...result, text: compileText(result) };
        }
        case 'audit': {
          const result = await auditPaper(root, project);
          return { ...result, text: auditText(result) };
        }
        case 'ai-report': {
          const result = await generateAiReport(root);
          const lines = [`AI-use report body generated from ${result.entries} logged entry(ies): ${result.path}.`];
          if (result.warning) lines.push(result.warning);
          lines.push('The report is compiled as a separate document and appended after the main PDF; it is not counted toward the 25-page limit.');
          return { ...result, text: lines.join('\n') };
        }
        default:
          throw new ToolFailure(`Unsupported mcm_paper action: ${args.action}`, 'MCM_BAD_ACTION');
      }
    },
  });
}

export function apply(ctx) {
  const tools = [
    projectTool(ctx),
    knowledgeTool(ctx),
    literatureTool(ctx),
    paperTool(ctx),
  ];
  for (const tool of tools) {
    const dispose = ctx.tools.register(tool);
    ctx.effect(() => () => dispose(), `mcm-workbench.${tool.name}`);
  }
  const skills = typeof ctx.get === 'function' ? ctx.get('skills') : undefined;
  if (skills && typeof skills.register === 'function') {
    for (const item of SKILLS) {
      const content = readBundledText(path.join('skills', item.file));
      const dispose = skills.register({
        name: item.name,
        description: item.description,
        whenToUse: item.whenToUse,
        content,
        resourceBase: { kind: 'directory', path: PLUGIN_ROOT },
      });
      ctx.effect(() => () => dispose(), `mcm-workbench.skill.${item.name}`);
    }
  }
  if (typeof ctx.inject === 'function') {
    ctx.inject(['connection'], (connectionCtx) => {
      const handler = createPanelRpcHandler(connectionCtx);
      connectionCtx.effect(
        () => connectionCtx.connection.rpc.handle(PANEL_CHANNEL, handler),
        'mcm-workbench: web panel rpc',
      );
    });
  }
}
