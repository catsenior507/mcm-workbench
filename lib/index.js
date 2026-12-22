import path from 'node:path';
import {
  PLUGIN_ROOT,
  ToolFailure,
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
    description: 'Work with the MCM/ICM LaTeX starter, compile with pdflatex and biber, generate the separate Report on Use of AI, and run the 25-page/anonymity/citation PDF audit.',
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
    `Problem: ${result.project.problem || 'not set'}; team control: ${result.project.teamControl || 'not set'}; engine: ${result.project.latexEngine}.`,
  ];
  if (result.nextDeadline) {
    lines.push(`Next deadline: ${result.nextDeadline.label} — ${result.nextDeadline.beijing} Beijing / ${result.nextDeadline.newYork} New York; ${result.nextDeadline.remaining}.`);
    lines.push('Remember: work stops at 2027-02-02 09:00 Beijing; submission closes at 10:00 Beijing.');
  } else {
    lines.push('All 2027 deadlines have passed.');
  }
  lines.push(`AI-use log entries: ${result.counts.aiLogEntries}; bibliography entries: ${result.counts.bibEntries}.`);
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
  lines.push(`Data pack: ${result.dataPack.playbooks} playbooks, ${result.dataPack.methods} method cards, ${result.dataPack.library} seed-library records.`);
  if (!result.templates.ok) lines.push(`Missing package templates: ${result.templates.missing.join(', ')}.`);
  lines.push(...result.notes);
  return lines.join('\n');
}

function setProjectText(result) {
  const lines = [`Project settings changed: ${result.changed.join(', ') || 'none'}.`];
  lines.push(`Now: problem=${result.project.problem || 'not set'}, team=${result.project.teamControl || 'not set'}, engine=${result.project.latexEngine}.`);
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
  if (result.aiReport) lines.push(`AI report: ${result.aiReport.pages ?? 'unknown'} pages (not counted toward 25).`);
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
          description: 'LaTeX engine; default pdflatex. Keep one engine for the final pipeline.',
        },
        networkMode: {
          type: 'string',
          enum: ['keywords', 'local-only'],
          description: 'Network policy for future retrieval adapters. This version uses only the local library.',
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
    description: 'Read the bundled MCM/ICM playbooks and method cards. Use list to discover ids (filter by direction/type/query), then get one id for the full card. The cards are planning guides, not executed code.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        action: {
          type: 'string',
          enum: ['list', 'get'],
          description: 'list returns compact matches; get returns one playbook or method card.',
        },
        id: {
          type: 'string',
          description: 'Playbook id (A–F) or method id, required for get.',
        },
        type: {
          type: 'string',
          enum: ['all', 'playbook', 'method'],
          description: 'Filter for list.',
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
      },
      required: ['action'],
    },
    async handler(args) {
      if (args.action === 'list') {
        const result = await listKnowledge(args);
        return { ...result, text: renderKnowledgeList(result) };
      }
      if (args.action === 'get') {
        if (!args.id) throw new ToolFailure('id is required for mcm_knowledge action=get.', 'MCM_ID_REQUIRED');
        const result = await getKnowledge(args.id);
        return { ...result, text: renderKnowledgeItem(result) };
      }
      throw new ToolFailure(`Unsupported mcm_knowledge action: ${args.action}`, 'MCM_BAD_ACTION');
    },
  });
}

function literatureTool(ctx) {
  return makeToolDefinition(ctx, {
    name: 'mcm_literature',
    description: 'Use the provisional local MCM/ICM seed library. Actions: search (local search by topic), get (full records), bib (add selected entries to paper/refs.bib), evidence (record a claim with a paper id and evidence level). This version makes no external network requests and entries are pending association review.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        action: {
          type: 'string',
          enum: ['search', 'get', 'bib', 'evidence'],
          description: 'search/get are read-only; bib/evidence write inside the project workspace.',
        },
        project: {
          type: 'string',
          description: 'Optional project directory inside the session workspace for bib/evidence.',
        },
        query: {
          type: 'string',
          description: 'Topic or keyword query for search, in Chinese or English.',
        },
        direction: {
          type: 'string',
          description: 'Optional direction filter for search: A, B, C, D, E, F, or X.',
        },
        limit: {
          type: 'integer',
          description: 'Maximum results for search (default 8).',
        },
        ids: {
          type: 'array',
          items: { type: 'string' },
          description: 'Seed-library ids for get or bib.',
        },
        id: {
          type: 'string',
          description: 'A single seed-library id (alias for ids) for get.',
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
          description: 'Seed-library id a claim refers to, for evidence.',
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
          const result = await getLiterature(args.ids || args.id);
          return { ...result, text: renderGet(result) };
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
    description: 'Work with the MCM/ICM LaTeX project. Actions: scaffold (create missing starter files and sync paper/config.tex), compile (pdflatex + biber + pdfunite), audit (25-page limit, headers, anonymity, placeholders, citations, AI report, file size), ai-report (generate the separate report from the AI-use log). This tool never submits.',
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
}
