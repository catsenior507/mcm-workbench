(function () {
  if (typeof window === 'undefined' || !window.__ModuleLoader__) return;

  window.__ModuleLoader__.load({
    id: '@local/mcm-workbench',
    factory(require) {
      const React = require('react');
      const h = React.createElement;
      const { useCallback, useEffect, useMemo, useRef, useState } = React;
      const NS = 'mcmWorkbench';
      const CHANNEL = '/mcm-workbench';

      const TEXT = {
        'panel.label': ['美赛工作台', 'MCM Workbench'],
        'panel.eyebrow': ['2027 MCM/ICM', '2027 MCM/ICM'],
        'panel.title': ['美赛工作台', 'MCM/ICM Workbench'],
        'panel.subtitle': ['项目、算法模板与交稿面板', 'Project, templates, and submission dashboard'],
        'panel.refresh': ['刷新', 'Refresh'],
        'panel.noSession': ['当前没有活动会话', 'No active session'],
        'panel.noSessionHint': ['打开一个会话后，这里会显示该工作区里的美赛项目。', 'Open a session to show its MCM/ICM project here.'],
        'panel.footer': ['非 COMAP 官方产品；官方规则和 AI 政策始终优先。', 'Unofficial; official COMAP rules and AI policy always prevail.'],
        'tabs.overview': ['概览', 'Overview'],
        'tabs.knowledge': ['知识库', 'Knowledge'],
        'tabs.literature': ['文献', 'Literature'],
        'tabs.paper': ['论文', 'Paper'],
        'common.loading': ['加载中…', 'Loading…'],
        'common.error': ['请求失败', 'Request failed'],
        'common.saved': ['已保存', 'Saved'],
        'common.notSet': ['未设置', 'Not set'],
        'common.search': ['搜索', 'Search'],
        'common.busy': ['处理中…', 'Working…'],
        'common.needProject': ['请先在“概览”中初始化或打开一个项目。', 'Initialize or open a project in Overview first.'],
        'common.noProject': ['这个会话工作区里还没有美赛项目。', 'No MCM/ICM project in this session workspace yet.'],
        'common.itemCount': ['项', 'items'],
        'phase.prep': ['赛前准备', 'Preparation'],
        'phase.waiting': ['已过报名截止，等待开赛', 'Registration closed; waiting for the contest'],
        'phase.contest': ['比赛进行中', 'Contest in progress'],
        'phase.submission-only': ['论文修改已截止，仅剩提交', 'Editing closed; submission only'],
        'phase.closed': ['已过提交截止', 'All deadlines passed'],
        'deadline.registration': ['报名截止', 'Registration closes'],
        'deadline.start': ['开赛', 'Contest opens'],
        'deadline.workStop': ['停止修改论文', 'Work on the paper stops'],
        'deadline.submit': ['提交截止', 'Submission closes'],
        'time.beijing': ['北京时间', 'Beijing'],
        'time.newYork': ['纽约时间', 'New York'],
        'overview.phase': ['当前阶段', 'Phase'],
        'overview.next': ['下一个截止时间', 'Next deadline'],
        'overview.team': ['队号', 'Team control'],
        'overview.problem': ['题号', 'Problem'],
        'overview.engine': ['LaTeX 引擎', 'LaTeX engine'],
        'overview.network': ['网络模式', 'Network'],
        'overview.aiLog': ['AI 使用记录', 'AI-use log'],
        'overview.bib': ['参考文献', 'Bibliography'],
        'overview.external': ['外部记录', 'External records'],
        'overview.deadlines': ['2027 赛程', '2027 deadlines'],
        'overview.settings': ['项目设置', 'Project settings'],
        'overview.settingsHint': ['这些值会写入 paper/config.tex，并影响模板和预检。', 'These values drive paper/config.tex, the templates, and the audit.'],
        'overview.warnings': ['提醒', 'Warnings'],
        'overview.initializeTitle': ['初始化这个工作区', 'Initialize this workspace'],
        'overview.initializeHint': ['创建 .mcm、paper/、refs/、results/ 和 2027 LaTeX 起步文件。', 'Create .mcm, paper/, refs/, results/, and the 2027 LaTeX starter.'],
        'overview.initializing': ['正在初始化…', 'Initializing…'],
        'overview.initialized': ['项目已初始化', 'Project initialized'],
        'overview.saving': ['正在保存…', 'Saving…'],
        'overview.nextNone': ['没有即将到来的截止时间', 'No upcoming deadline'],
        'overview.englishOnly': ['pdfLaTeX 使用拉丁字体，适合英文报告。', 'pdfLaTeX uses Latin fonts and is for the English report.'],
        'overview.xelatexHint': ['主报告包含中文时必须使用 XeLaTeX；需要 ctex/xeCJK 和系统中文字体。', 'Use XeLaTeX when the main report needs Chinese; ctex/xeCJK and a CJK font are required.'],
        'overview.keywordsHint': ['只向 OpenAlex/Crossref/arXiv 发送主题关键词。', 'Only the topic-keyword query is sent to OpenAlex/Crossref/arXiv.'],
        'overview.localOnlyHint': ['禁用全部外部文献请求。', 'All external literature requests are disabled.'],
        'settings.problem': ['题号', 'Problem'],
        'settings.teamControl': ['队号', 'Team control number'],
        'settings.latexEngine': ['LaTeX 引擎', 'LaTeX engine'],
        'settings.networkMode': ['网络模式', 'Network mode'],
        'settings.forbiddenTerms': ['匿名身份词', 'Identity terms to check'],
        'settings.forbiddenTermsHint': ['用逗号分隔，不能出现在最终 PDF 中的姓名或机构名。', 'Comma-separated names or institutions that must not appear in the final PDF.'],
        'settings.teamPlaceholder': ['例如 2618526', 'e.g. 2618526'],
        'settings.forbiddenPlaceholder': ['例如 XX大学、张某', 'e.g. Example University, A. Student'],
        'settings.save': ['保存设置', 'Save settings'],
        'settings.initialize': ['初始化项目', 'Initialize project'],
        'settings.enginePdf': ['pdfLaTeX（英文）', 'pdfLaTeX (English)'],
        'settings.engineXe': ['XeLaTeX（中文 + 数学）', 'XeLaTeX (Chinese + math)'],
        'settings.networkKeywords': ['keywords（推荐）', 'keywords (recommended)'],
        'settings.networkLocal': ['local-only（仅本地）', 'local-only'],
        'settings.problemRequired': ['题号已设置，不能留空；请选择 A–F。', 'A problem choice is already set; choose A–F.'],
        'settings.teamRequired': ['队号已设置，不能留空；如需更正请输入新队号。', 'A team control number is already set; enter a corrected number.'],
        'knowledge.title': ['知识库', 'Knowledge base'],
        'knowledge.hint': ['题向手册、方法卡和可运行 Python 模板。', 'Direction playbooks, method cards, and runnable Python templates.'],
        'knowledge.query': ['搜索', 'Search'],
        'knowledge.queryPlaceholder': ['例如 ODE、公平性、敏感性', 'e.g. ODE, fairness, sensitivity'],
        'knowledge.type': ['类型', 'Type'],
        'knowledge.typeAll': ['手册与方法', 'Playbooks & methods'],
        'knowledge.typePlaybook': ['题向手册', 'Playbooks'],
        'knowledge.typeMethod': ['方法卡', 'Methods'],
        'knowledge.typeTemplate': ['Python 模板', 'Templates'],
        'knowledge.search': ['搜索', 'Search'],
        'knowledge.detail': ['详情', 'Details'],
        'knowledge.select': ['从左侧选择一项查看完整内容。', 'Choose an item on the left to read the full card.'],
        'knowledge.empty': ['没有匹配的结果。', 'Nothing matched this search.'],
        'knowledge.results': ['项结果', 'results'],
        'knowledge.scaffold': ['生成 Python 模板', 'Scaffold Python starter'],
        'knowledge.scaffolding': ['正在生成…', 'Scaffolding…'],
        'knowledge.scaffolded': ['Python 模板已生成。', 'Python starter created.'],
        'knowledge.template': ['可运行 Python 模板', 'Runnable Python template'],
        'knowledge.entryPoint': ['入口', 'Entry point'],
        'knowledge.dependencies': ['依赖', 'Dependencies'],
        'knowledge.outputs': ['输出', 'Outputs'],
        'knowledge.tags': ['标签', 'Tags'],
        'knowledge.method': ['对应方法', 'Method'],
        'knowledge.playbook': ['题向手册', 'Playbook'],
        'knowledge.methodCard': ['方法卡', 'Method card'],
        'knowledge.templateCard': ['模板', 'Template'],
        'knowledge.templateBadge': ['Python', 'Python'],
        'knowledge.error': ['知识库读取失败', 'Could not read the knowledge base'],
        'knowledge.noProjectHint': ['生成模板前请先初始化项目。', 'Initialize a project before scaffolding a template.'],
        'knowledge.summary': ['摘要', 'Summary'],
        'literature.title': ['文献', 'Literature'],
        'literature.hint': ['本地种子库和外部学术索引。外部元数据为未审核状态。', 'Local seed library and external academic indexes. External metadata is unreviewed.'],
        'literature.localTitle': ['本地种子库', 'Local seed library'],
        'literature.localHint': ['审核批次 01，标记为待审核。', 'Review batch 01, marked pending review.'],
        'literature.query': ['检索词', 'Query'],
        'literature.queryPlaceholder': ['例如 公平性、时间序列、ODE', 'e.g. fairness, time series, ODE'],
        'literature.direction': ['方向', 'Direction'],
        'literature.allDirections': ['全部方向', 'All directions'],
        'literature.searchLocal': ['搜索本地', 'Search local'],
        'literature.addBib': ['加入 BibTeX', 'Add BibTeX'],
        'literature.adding': ['正在加入…', 'Adding…'],
        'literature.added': ['已写入 paper/refs.bib。', 'Added to paper/refs.bib.'],
        'literature.cited': ['已写入 paper/refs.bib：', 'Added to paper/refs.bib:'],
        'literature.alreadyInBib': ['已在 paper/refs.bib 中（未重复添加）：', 'Already in paper/refs.bib (not added again):'],
        'literature.noBibChange': ['没有新增或修改 BibTeX 条目。', 'No BibTeX entry was added or changed.'],
        'literature.openSource': ['打开来源页面', 'Open source page'],
        'literature.externalTitle': ['外部学术检索', 'External academic indexes'],
        'literature.externalHint': ['OpenAlex、Crossref、arXiv。结果只包含元数据，使用前需要核对原文。', 'OpenAlex, Crossref, arXiv. Results are metadata-only and must be verified against the source.'],
        'literature.externalQuery': ['英文主题词', 'English topic keywords'],
        'literature.externalQueryPlaceholder': ['例如 fairness in machine learning', 'e.g. fairness in machine learning'],
        'literature.sources': ['来源', 'Sources'],
        'literature.yearFrom': ['起始年份', 'Year from'],
        'literature.yearTo': ['结束年份', 'Year to'],
        'literature.limit': ['数量', 'Limit'],
        'literature.searchExternal': ['检索外部', 'Search external'],
        'literature.searching': ['正在检索…', 'Searching…'],
        'literature.importCite': ['导入并加入 BibTeX', 'Import + BibTeX'],
        'literature.importing': ['正在导入…', 'Working…'],
        'literature.imported': ['已导入并写入 paper/refs.bib。', 'Imported and added to paper/refs.bib.'],
        'literature.localDuplicate': ['与本地种子库重复', 'Local seed duplicate'],
        'literature.review': ['审核状态', 'Review status'],
        'literature.needProject': ['外部检索和写作引用前需要先初始化项目。', 'Initialize a project before external search or citation.'],
        'literature.localOnly': ['当前项目使用 local-only 模式，外部检索已禁用。', 'This project uses local-only mode; external search is disabled.'],
        'literature.keywordsHint': ['外部检索只发送这条主题词查询；请使用英文关键词，不要粘贴题面。', 'Only this topic-keyword query is sent; use English keywords and do not paste the problem statement.'],
        'literature.empty': ['没有匹配的文献。', 'No matching literature.'],
        'literature.localCount': ['条本地记录', 'local records'],
        'literature.externalCount': ['条外部结果', 'external results'],
        'literature.sourceErrors': ['部分来源返回错误', 'Some sources reported errors'],
        'literature.notes': ['来源说明', 'Source notes'],
        'literature.abstract': ['摘要', 'Abstract'],
        'literature.sourcesRequired': ['至少选择一个来源。', 'Choose at least one source.'],
        'review.pending-review': ['待审核', 'pending review'],
        'review.unreviewed': ['未审核', 'unreviewed'],
        'paper.title': ['论文与交稿', 'Paper and submission'],
        'paper.hint': ['编译使用当前引擎；含中文的 AI 报告会自动改用 XeLaTeX。', 'Compilation uses the current engine; an AI report containing Chinese automatically uses XeLaTeX.'],
        'paper.artifacts': ['文件', 'Artifacts'],
        'paper.scaffold': ['补齐 LaTeX 模板', 'Create missing starter files'],
        'paper.scaffolding': ['正在补齐…', 'Creating files…'],
        'paper.aiReport': ['生成 AI 使用报告', 'Generate AI-use report'],
        'paper.generatingAI': ['正在生成 AI 报告…', 'Generating AI report…'],
        'paper.compile': ['编译 PDF', 'Compile PDF'],
        'paper.compiling': ['正在编译…', 'Compiling…'],
        'paper.audit': ['运行预检', 'Run preflight audit'],
        'paper.auditing': ['正在预检…', 'Auditing…'],
        'paper.latest': ['最近操作结果', 'Latest action result'],
        'paper.lastPreflight': ['最近一次预检', 'Last preflight'],
        'paper.noPreflight': ['尚未运行预检。', 'No preflight report yet.'],
        'paper.verdict': ['结论', 'Verdict'],
        'paper.checks': ['检查项', 'Checks'],
        'paper.main': ['主报告', 'Main report'],
        'paper.ai': ['AI 使用报告', 'AI-use report'],
        'paper.submission': ['合并提交版', 'Submission PDF'],
        'paper.pages': ['页', 'pages'],
        'paper.pass': ['通过', 'Pass'],
        'paper.warn': ['提醒', 'Warn'],
        'paper.fail': ['未通过', 'Fail'],
        'paper.engine': ['引擎', 'Engine'],
        'paper.notProduced': ['未生成', 'Not produced'],
        'paper.aiBodyGenerated': ['AI 报告正文已生成。', 'AI-use report body generated.'],
        'paper.aiEntries': ['条 AI 记录', 'AI entries'],
        'paper.compileSuccess': ['编译成功。', 'Compilation succeeded.'],
        'paper.compileFailed': ['编译失败。', 'Compilation failed.'],
        'paper.auditClean': ['全部自动检查通过。', 'All automated checks passed.'],
        'paper.auditWarnings': ['有提醒需要人工复核。', 'Warnings need human review.'],
        'paper.auditFailed': ['有阻塞项未通过。', 'Blocking checks failed.'],
        'paper.created': ['已创建', 'Created'],
        'paper.skipped': ['已跳过', 'Skipped'],
        'paper.log': ['日志', 'Log'],
        'paper.unmerged': ['未合并', 'Not merged'],
        'paper.noChecks': ['没有检查记录。', 'No checks recorded.'],
        'paper.scaffoldDone': ['模板文件已就绪。', 'Starter files are in place.'],
        'paper.aiLogHint': ['AI 使用日志的逐条录入目前通过对话中的 mcm_project action=ai-log 完成；本面板只负责生成报告。', 'Log individual AI uses with mcm_project action=ai-log in the conversation; this panel only generates the report.'],
        'paper.actionFailed': ['操作失败', 'Action failed'],
        'paper.mainPages': ['主报告页数', 'Main pages'],
        'paper.aiPages': ['AI 报告页数', 'AI report pages'],
        'paper.submissionPages': ['提交版页数', 'Submission pages'],
        'paper.merged': ['已合并', 'Merged'],
        'paper.needProject': ['请先初始化项目。', 'Initialize a project first.'],
        'paper.report': ['报告', 'Report'],
        'verdict.pass': ['通过', 'pass'],
        'verdict.warn': ['有提醒', 'warn'],
        'verdict.fail': ['未通过', 'fail'],
        'field.officialLabel': ['官方名称', 'Official label'],
        'field.officialFocus': ['官方关注点', 'Official focus'],
        'field.recentProblems': ['近年赛题', 'Recent problems'],
        'field.fingerprints': ['题型指纹', 'Problem fingerprints'],
        'field.modelFamilies': ['模型家族', 'Model families'],
        'field.dataNeeds': ['数据需求', 'Data needs'],
        'field.validation': ['验证', 'Validation'],
        'field.deliverables': ['交付物', 'Deliverables'],
        'field.pitfalls': ['常见错误', 'Pitfalls'],
        'field.seedRefs': ['种子文献', 'Seed references'],
        'field.timePlan': ['时间安排', 'Time plan'],
        'field.whenToUse': ['适用场景', 'Use when'],
        'field.avoidWhen': ['不适用场景', 'Avoid when'],
        'field.assumptions': ['假设', 'Assumptions'],
        'field.inputs': ['输入', 'Inputs'],
        'field.outputs': ['输出', 'Outputs'],
        'field.mathIdea': ['数学思路', 'Mathematical idea'],
        'field.implementation': ['实现', 'Implementation'],
        'field.sensitivity': ['敏感性 / 稳健性', 'Sensitivity / robustness'],
        'field.compute': ['算力', 'Compute'],
        'field.refs': ['参考文献', 'References'],
        'field.tags': ['标签', 'Tags'],
      };

      const zh = {};
      const en = {};
      for (const [key, values] of Object.entries(TEXT)) {
        zh[key] = values[0];
        en[key] = values[1];
      }

      const CSS = `
.mcm-root { height: 100%; overflow: auto; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font-family: inherit; font-size: 14px; line-height: 1.45; }
.mcm-root *, .mcm-root *::before, .mcm-root *::after { box-sizing: border-box; }
.mcm-page { max-width: 1180px; margin: 0 auto; padding: calc(var(--dsh-frame-top-clearance, 0px) + 26px) 32px 64px; }
.mcm-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-bottom: 22px; }
.mcm-header-main { min-width: 0; }
.mcm-eyebrow { color: var(--dsw-alias-brand-primary); font-size: 11px; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; }
.mcm-title { margin: 4px 0 6px; font-size: 30px; line-height: 1.15; letter-spacing: -0.02em; font-weight: 650; }
.mcm-subtitle { color: var(--dsw-alias-label-secondary); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: min(70vw, 760px); }
.mcm-tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--dsw-alias-border-l1); margin-bottom: 20px; overflow-x: auto; }
.mcm-tab { border: 0; border-bottom: 2px solid transparent; background: transparent; color: var(--dsw-alias-label-secondary); padding: 10px 14px; font: inherit; cursor: pointer; white-space: nowrap; }
.mcm-tab:hover { color: var(--dsw-alias-label-primary); }
.mcm-tab[aria-selected="true"] { color: var(--dsw-alias-label-primary); border-bottom-color: var(--dsw-alias-brand-primary); font-weight: 600; }
.mcm-tab:focus-visible, .mcm-button:focus-visible, .mcm-item:focus-visible, .mcm-input:focus-visible, .mcm-select:focus-visible, .mcm-textarea:focus-visible, .mcm-link:focus-visible, .mcm-root summary:focus-visible { outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: 2px; }
.mcm-stack { display: flex; flex-direction: column; gap: 16px; }
.mcm-card { background: var(--dsw-alias-bg-layer-1); border: var(--dsh-hairline-width, 0.5px) solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-lg); padding: 18px; min-width: 0; }
.mcm-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-bottom: 14px; }
.mcm-card-title { margin: 0; font-size: 17px; font-weight: 650; }
.mcm-card-subtitle { margin: 4px 0 0; color: var(--dsw-alias-label-secondary); font-size: 12px; }
.mcm-card-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.mcm-button { appearance: none; border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); border-radius: var(--dsw-radius-md); padding: 7px 12px; font: inherit; font-size: 13px; cursor: pointer; white-space: nowrap; }
.mcm-button:hover:not(:disabled) { border-color: var(--dsw-alias-brand-primary); }
.mcm-button:disabled { opacity: 0.55; cursor: not-allowed; }
.mcm-button--primary { background: var(--dsw-alias-button-primary-fill); border-color: var(--dsw-alias-button-primary-fill); color: var(--dsw-alias-label-primary-foreground); }
.mcm-button--primary:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover); border-color: var(--dsw-alias-button-primary-hover); }
.mcm-grid { display: grid; gap: 10px; }
.mcm-grid--stats { grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); }
.mcm-stat { background: var(--dsw-alias-bg-layer-2); border: 1px solid var(--dsw-alias-border-l1); border-radius: var(--dsw-radius-md); padding: 11px 12px; min-width: 0; }
.mcm-stat-label { color: var(--dsw-alias-label-secondary); font-size: 11px; margin-bottom: 4px; }
.mcm-stat-value { font-size: 17px; font-weight: 650; line-height: 1.25; overflow-wrap: anywhere; }
.mcm-stat-hint { color: var(--dsw-alias-label-secondary); font-size: 11px; margin-top: 4px; }
.mcm-muted { color: var(--dsw-alias-label-secondary); }
.mcm-link { color: var(--dsw-alias-brand-primary); text-decoration: underline; text-underline-offset: 2px; }
.mcm-small { font-size: 12px; }
.mcm-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; overflow-wrap: anywhere; }
.mcm-pill { display: inline-flex; align-items: center; border: 1px solid var(--dsw-alias-border-l2); border-radius: 999px; padding: 1px 8px; font-size: 11px; line-height: 1.6; color: var(--dsw-alias-label-secondary); background: var(--dsw-alias-bg-layer-2); white-space: nowrap; margin: 0 6px 6px 0; }
.mcm-pill--ok { color: var(--dsw-alias-label-primary); border-color: var(--dsw-alias-state-success-primary); background: var(--dsw-alias-state-success-tertiary); }
.mcm-pill--warn { color: var(--dsw-alias-label-primary); border-color: var(--dsw-alias-state-warn-label); background: var(--dsw-alias-state-warn-tertiary); }
.mcm-pill--fail { color: var(--dsw-alias-label-primary); border-color: var(--dsw-alias-state-error-primary); }
.mcm-pill--info { color: var(--dsw-alias-label-primary); border-color: var(--dsw-alias-brand-primary); }
.mcm-banner { border: 1px solid var(--dsw-alias-border-l2); border-left: 3px solid var(--dsw-alias-brand-primary); border-radius: var(--dsw-radius-md); padding: 10px 13px; background: var(--dsw-alias-bg-layer-2); }
.mcm-banner--error { border-left-color: var(--dsw-alias-state-error-primary); }
.mcm-banner--warn { border-left-color: var(--dsw-alias-state-warn-primary); }
.mcm-banner--ok { border-left-color: var(--dsw-alias-state-success-primary); }
.mcm-banner ul { margin: 6px 0 0; padding-left: 18px; }
.mcm-row { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
.mcm-searchbar { display: flex; gap: 8px; align-items: flex-end; flex-wrap: wrap; margin-bottom: 14px; }
.mcm-field { display: flex; flex-direction: column; gap: 4px; min-width: 150px; flex: 1 1 180px; }
.mcm-field--wide { flex-basis: 100%; }
.mcm-field-label { font-size: 12px; color: var(--dsw-alias-label-secondary); }
.mcm-field-hint { font-size: 11px; color: var(--dsw-alias-label-secondary); }
.mcm-input, .mcm-select, .mcm-textarea { width: 100%; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); border: var(--dsh-hairline-width, 0.5px) solid var(--dsw-alias-border-l4); border-radius: var(--dsw-radius-md); padding: 7px 9px; font: inherit; font-size: 13px; min-height: 34px; }
.mcm-textarea { resize: vertical; min-height: 74px; }
.mcm-input::placeholder, .mcm-textarea::placeholder { color: var(--dsw-alias-label-secondary); opacity: 0.7; }
.mcm-input:focus, .mcm-select:focus, .mcm-textarea:focus { border-color: var(--dsw-alias-state-business-primary); }
.mcm-form { display: flex; flex-direction: column; gap: 13px; }
.mcm-form-grid { display: flex; flex-wrap: wrap; gap: 12px; }
.mcm-form-actions { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
.mcm-deadline { display: flex; justify-content: space-between; gap: 16px; padding: 9px 0; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.mcm-deadline:last-child { border-bottom: 0; padding-bottom: 0; }
.mcm-deadline.is-next strong { color: var(--dsw-alias-brand-primary); }
.mcm-split { display: grid; grid-template-columns: minmax(250px, 340px) minmax(0, 1fr); gap: 16px; align-items: start; }
.mcm-list-pane { max-height: min(68vh, 720px); overflow: auto; padding-right: 4px; }
.mcm-item { display: block; width: 100%; text-align: left; font: inherit; color: inherit; background: transparent; border: 1px solid transparent; border-radius: var(--dsw-radius-md); padding: 9px 10px; cursor: pointer; margin-bottom: 4px; }
.mcm-item:hover { background: var(--dsw-alias-bg-layer-2); }
.mcm-item.is-selected { background: var(--dsw-alias-bg-layer-2); border-color: var(--dsw-alias-brand-primary); }
.mcm-item-title { font-weight: 600; overflow-wrap: anywhere; }
.mcm-item-meta { color: var(--dsw-alias-label-secondary); font-size: 11px; margin-top: 3px; overflow-wrap: anywhere; }
.mcm-detail-title { margin: 0 0 6px; font-size: 22px; line-height: 1.25; overflow-wrap: anywhere; }
.mcm-detail-summary { color: var(--dsw-alias-label-secondary); margin: 0 0 14px; overflow-wrap: anywhere; }
.mcm-field-block { margin: 12px 0; }
.mcm-field-block-label { font-size: 12px; font-weight: 600; margin-bottom: 4px; color: var(--dsw-alias-label-secondary); }
.mcm-field-block ul { margin: 0; padding-left: 20px; }
.mcm-field-block li { margin: 3px 0; overflow-wrap: anywhere; }
.mcm-abstract { white-space: pre-wrap; overflow-wrap: anywhere; color: var(--dsw-alias-label-secondary); font-size: 12px; }
.mcm-empty { color: var(--dsw-alias-label-secondary); padding: 26px 8px; }
.mcm-pre { background: var(--dsw-alias-bg-layer-2); border: 1px solid var(--dsw-alias-border-l1); border-radius: var(--dsw-radius-sm); padding: 10px; white-space: pre-wrap; overflow-wrap: anywhere; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11px; max-height: 260px; overflow: auto; }
.mcm-details { margin-top: 12px; }
.mcm-details > summary { cursor: pointer; color: var(--dsw-alias-label-secondary); }
.mcm-checkrow { display: flex; gap: 8px; align-items: flex-start; padding: 7px 0; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.mcm-checkrow:last-child { border-bottom: 0; }
.mcm-checkrow-body { min-width: 0; font-size: 12px; }
.mcm-checkrow-id { color: var(--dsw-alias-label-secondary); font-size: 11px; overflow-wrap: anywhere; }
.mcm-result { padding: 11px 0; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.mcm-result:last-child { border-bottom: 0; padding-bottom: 0; }
.mcm-result-title { font-weight: 600; overflow-wrap: anywhere; }
.mcm-result-meta { color: var(--dsw-alias-label-secondary); font-size: 11px; margin: 3px 0 6px; overflow-wrap: anywhere; }
.mcm-result-sub { color: var(--dsw-alias-label-secondary); font-size: 12px; margin-bottom: 6px; overflow-wrap: anywhere; }
.mcm-actions-row { display: flex; gap: 8px; flex-wrap: wrap; }
.mcm-artifact-row { display: flex; gap: 10px; justify-content: space-between; padding: 7px 0; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.mcm-artifact-row:last-child { border-bottom: 0; }
.mcm-footer { color: var(--dsw-alias-label-secondary); font-size: 11px; margin-top: 28px; }
.mcm-divider { height: 1px; background: var(--dsw-alias-border-l1); margin: 14px 0; }
@media (max-width: 860px) {
  .mcm-page { padding: calc(var(--dsh-frame-top-clearance, 0px) + 18px) 18px 48px; }
  .mcm-title { font-size: 24px; }
  .mcm-split { grid-template-columns: 1fr; }
  .mcm-list-pane { max-height: 42vh; }
  .mcm-card { padding: 14px; }
}
`;

      function Icon({ size = 20 }) {
        return h('svg', { width: size, height: size, viewBox: '0 0 36 36', fill: 'none', 'aria-hidden': 'true', focusable: 'false' },
          h('path', { d: 'M5 9.5C9.2 7.5 13.4 7.5 17.3 9.7V27.7C13.4 25.5 9.2 25.5 5 27.5Z', stroke: 'currentColor', strokeWidth: 2.4, strokeLinejoin: 'round' }),
          h('path', { d: 'M31 9.5C26.8 7.5 22.6 7.5 18.7 9.7V27.7C22.6 25.5 26.8 25.5 31 27.5Z', stroke: 'currentColor', strokeWidth: 2.4, strokeLinejoin: 'round' }),
          h('path', { d: 'M18 9.7V27.7', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' }),
          h('path', { d: 'M22.1 14.4H27.9M22.1 14.4L26.2 18.7L22.1 23H27.9', style: { stroke: 'var(--dsw-alias-brand-primary)' }, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }),
        );
      }

      function Pill({ children, tone = 'neutral' }) {
        return h('span', { className: `mcm-pill${tone && tone !== 'neutral' ? ` mcm-pill--${tone}` : ''}` }, children);
      }

      function Button({ children, onClick, primary, disabled, busy, title, ariaLabel, type = 'button' }) {
        return h('button', {
          type,
          className: `mcm-button${primary ? ' mcm-button--primary' : ''}`,
          onClick,
          disabled: Boolean(disabled || busy),
          title,
          'aria-label': ariaLabel,
          'aria-busy': busy ? 'true' : undefined,
        }, children);
      }

      function Card({ title, subtitle, actions, children }) {
        return h('section', { className: 'mcm-card' },
          (title || subtitle || actions) ? h('div', { className: 'mcm-card-head' },
            h('div', null,
              title ? h('h2', { className: 'mcm-card-title' }, title) : null,
              subtitle ? h('p', { className: 'mcm-card-subtitle' }, subtitle) : null,
            ),
            actions ? h('div', { className: 'mcm-card-actions' }, actions) : null,
          ) : null,
          children,
        );
      }

      function Banner({ tone = 'info', children }) {
        const role = tone === 'error' ? 'alert' : (tone === 'ok' || tone === 'warn') ? 'status' : undefined;
        return h('div', { className: `mcm-banner${tone && tone !== 'info' ? ` mcm-banner--${tone}` : ''}`, role }, children);
      }

      function Field({ label, hint, wide, children }) {
        return h('label', { className: `mcm-field${wide ? ' mcm-field--wide' : ''}` },
          h('span', { className: 'mcm-field-label' }, label),
          children,
          hint ? h('span', { className: 'mcm-field-hint' }, hint) : null,
        );
      }

      function Stat({ label, value, hint }) {
        return h('div', { className: 'mcm-stat' },
          h('div', { className: 'mcm-stat-label' }, label),
          h('div', { className: 'mcm-stat-value' }, value),
          hint ? h('div', { className: 'mcm-stat-hint' }, hint) : null,
        );
      }

      function relativeTime(at) {
        const ms = Date.parse(at) - Date.now();
        if (!Number.isFinite(ms)) return '';
        const abs = Math.abs(ms);
        let unit = 'minute';
        let divisor = 60000;
        if (abs >= 86400000) {
          unit = 'day';
          divisor = 86400000;
        } else if (abs >= 3600000) {
          unit = 'hour';
          divisor = 3600000;
        }
        const value = Math.round(ms / divisor);
        const locale = (typeof document !== 'undefined' && document.documentElement.lang)
          || (typeof navigator !== 'undefined' && navigator.language)
          || 'en';
        try {
          return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(value, unit);
        } catch {
          return value >= 0 ? `in ${value} ${unit}s` : `${Math.abs(value)} ${unit}s ago`;
        }
      }

      function formatAuthors(authors) {
        if (typeof authors === 'string' && authors.trim()) return authors.trim();
        if (!Array.isArray(authors) || authors.length === 0) return '';
        return authors.length > 4 ? `${authors.slice(0, 4).join(', ')} et al.` : authors.join(', ');
      }

      function truncate(text, max) {
        const value = String(text || '').trim();
        return value.length > max ? `${value.slice(0, max).trimEnd()}…` : value;
      }

      function translated(t, key, fallback) {
        const value = t(key);
        return value === key ? (fallback || key) : value;
      }

      function reviewLabel(t, status) {
        return translated(t, `review.${status}`, status);
      }

      function FieldValue({ value }) {
        if (Array.isArray(value)) {
          if (value.length === 0) return null;
          return h('ul', null, value.map((item, index) => h('li', { key: index }, String(item))));
        }
        if (value === undefined || value === null || value === '') return null;
        return h('div', null, String(value));
      }

      function ProjectForm({ mode, overview, call, t, refresh }) {
        const status = overview?.status;
        const project = status?.project;
        const initialTerms = (overview?.forbiddenTerms || []).join(', ');
        const showBlankProblem = mode === 'init' || !project?.problem;
        const [problem, setProblem] = useState(project?.problem || '');
        const [teamControl, setTeamControl] = useState(project?.teamControl || '');
        const [latexEngine, setLatexEngine] = useState(project?.latexEngine || 'pdflatex');
        const [networkMode, setNetworkMode] = useState(project?.networkMode || 'keywords');
        const [forbiddenTerms, setForbiddenTerms] = useState(initialTerms);
        const [busy, setBusy] = useState(false);
        const [error, setError] = useState('');
        const [saved, setSaved] = useState('');

        useEffect(() => {
          setProblem(project?.problem || '');
          setTeamControl(project?.teamControl || '');
          setLatexEngine(project?.latexEngine || 'pdflatex');
          setNetworkMode(project?.networkMode || 'keywords');
          setForbiddenTerms(initialTerms);
        }, [project?.problem, project?.teamControl, project?.latexEngine, project?.networkMode, initialTerms]);

        const submit = async (event) => {
          event.preventDefault();
          if (mode === 'set' && project?.problem && !problem) {
            setSaved('');
            setError(t('settings.problemRequired'));
            return;
          }
          if (mode === 'set' && project?.teamControl && !teamControl.trim()) {
            setSaved('');
            setError(t('settings.teamRequired'));
            return;
          }
          setBusy(true);
          setError('');
          setSaved('');
          try {
            const terms = forbiddenTerms.split(/[,，;；\n]+/).map((item) => item.trim()).filter(Boolean);
            await call(mode === 'init' ? 'project.init' : 'project.set', {
              cwd: overview.cwd,
              problem: problem || undefined,
              teamControl: teamControl.trim() || undefined,
              latexEngine,
              networkMode,
              forbiddenTerms: terms,
            });
            setSaved(mode === 'init' ? t('overview.initialized') : t('common.saved'));
            refresh();
          } catch (err) {
            setError(err?.message || String(err));
          } finally {
            setBusy(false);
          }
        };

        return h('form', { className: 'mcm-form', onSubmit: submit },
          h('div', { className: 'mcm-form-grid' },
            h(Field, { label: t('settings.problem') },
              h('select', { className: 'mcm-select', value: problem, onChange: (event) => setProblem(event.target.value) },
                showBlankProblem ? h('option', { value: '' }, t('common.notSet')) : null,
                ['A', 'B', 'C', 'D', 'E', 'F'].map((letter) => h('option', { key: letter, value: letter }, letter)),
              ),
            ),
            h(Field, { label: t('settings.teamControl') },
              h('input', {
                className: 'mcm-input',
                value: teamControl,
                maxLength: 20,
                placeholder: t('settings.teamPlaceholder'),
                required: mode === 'set' && Boolean(project?.teamControl),
                onChange: (event) => setTeamControl(event.target.value),
              }),
            ),
            h(Field, { label: t('settings.latexEngine') },
              h('select', { className: 'mcm-select', value: latexEngine, onChange: (event) => setLatexEngine(event.target.value) },
                h('option', { value: 'pdflatex' }, t('settings.enginePdf')),
                h('option', { value: 'xelatex' }, t('settings.engineXe')),
              ),
            ),
            h(Field, { label: t('settings.networkMode') },
              h('select', { className: 'mcm-select', value: networkMode, onChange: (event) => setNetworkMode(event.target.value) },
                h('option', { value: 'keywords' }, t('settings.networkKeywords')),
                h('option', { value: 'local-only' }, t('settings.networkLocal')),
              ),
            ),
            h(Field, { label: t('settings.forbiddenTerms'), hint: t('settings.forbiddenTermsHint'), wide: true },
              h('input', { className: 'mcm-input', value: forbiddenTerms, placeholder: t('settings.forbiddenPlaceholder'), onChange: (event) => setForbiddenTerms(event.target.value) }),
            ),
          ),
          h('div', { className: 'mcm-small mcm-muted' },
            t('overview.englishOnly'), ' ', t('overview.xelatexHint'),
          ),
          h('div', { className: 'mcm-form-actions' },
            h(Button, { primary: true, busy, onClick: submit, disabled: busy },
              busy ? (mode === 'init' ? t('overview.initializing') : t('overview.saving')) : (mode === 'init' ? t('settings.initialize') : t('settings.save')),
            ),
            saved ? h('span', { className: 'mcm-small mcm-muted' }, saved) : null,
          ),
          error ? h(Banner, { tone: 'error' }, error) : null,
        );
      }

      function OverviewTab({ overview, cwd, loading, error, call, t, refresh }) {
        if (!cwd) {
          return h(Card, { title: t('panel.noSession'), subtitle: t('panel.noSessionHint') });
        }
        if (!overview) {
          if (loading) return h('div', { className: 'mcm-empty' }, t('common.loading'));
          if (error) return h(Banner, { tone: 'error' }, error);
          return h('div', { className: 'mcm-empty' }, t('common.loading'));
        }
        const status = overview.status;
        if (!status.initialized) {
          return h('div', { className: 'mcm-stack' },
            error ? h(Banner, { tone: 'error' }, error) : null,
            h(Card, { title: t('overview.initializeTitle'), subtitle: t('overview.initializeHint') },
              h(ProjectForm, { mode: 'init', overview, call, t, refresh }),
            ),
          );
        }
        const project = status.project || {};
        const next = status.nextDeadline;
        const stats = [
          { label: t('overview.phase'), value: t(`phase.${status.phase.key}`) },
          { label: t('overview.next'), value: next ? t(`deadline.${next.key}`) : t('overview.nextNone'), hint: next ? `${next.beijing} · ${relativeTime(next.at)}` : '' },
          { label: t('overview.team'), value: project.teamControl || t('common.notSet') },
          { label: t('overview.problem'), value: project.problem || t('common.notSet') },
          { label: t('overview.engine'), value: project.latexEngine || t('common.notSet') },
          { label: t('overview.network'), value: project.networkMode || t('common.notSet') },
          { label: t('overview.aiLog'), value: String(status.counts?.aiLogEntries ?? 0) },
          { label: t('overview.bib'), value: String(status.counts?.bibEntries ?? 0) },
          { label: t('overview.external'), value: String(status.counts?.externalLibraryEntries ?? 0) },
        ];
        return h('div', { className: 'mcm-stack' },
          error ? h(Banner, { tone: 'error' }, error) : null,
          status.warnings?.length ? h(Banner, { tone: 'warn' },
            h('strong', null, t('overview.warnings')),
            h('ul', null, status.warnings.map((warning) => h('li', { key: warning }, warning))),
          ) : null,
          h('div', { className: 'mcm-grid mcm-grid--stats' },
            stats.map((item) => h(Stat, { key: item.label, label: item.label, value: item.value, hint: item.hint })),
          ),
          h(Card, { title: t('overview.deadlines') },
            status.deadlines.map((deadline) => {
              const isNext = next?.key === deadline.key;
              return h('div', { key: deadline.key, className: `mcm-deadline${isNext ? ' is-next' : ''}` },
                h('div', null,
                  h('strong', null, t(`deadline.${deadline.key}`)),
                  h('div', { className: 'mcm-small mcm-muted' }, `${t('time.beijing')}: ${deadline.beijing} · ${t('time.newYork')}: ${deadline.newYork}`),
                ),
                h('div', { className: 'mcm-small mcm-muted' }, relativeTime(deadline.at)),
              );
            }),
          ),
          h(Card, { title: t('overview.settings'), subtitle: t('overview.settingsHint') },
            h(ProjectForm, { mode: 'set', overview, call, t, refresh }),
          ),
        );
      }

      const KNOWLEDGE_FIELDS = {
        playbook: [
          ['officialLabel', 'field.officialLabel'],
          ['officialFocus', 'field.officialFocus'],
          ['recentProblems', 'field.recentProblems'],
          ['fingerprints', 'field.fingerprints'],
          ['modelFamilies', 'field.modelFamilies'],
          ['dataNeeds', 'field.dataNeeds'],
          ['validation', 'field.validation'],
          ['deliverables', 'field.deliverables'],
          ['pitfalls', 'field.pitfalls'],
          ['seedRefs', 'field.seedRefs'],
          ['timePlan', 'field.timePlan'],
        ],
        method: [
          ['whenToUse', 'field.whenToUse'],
          ['avoidWhen', 'field.avoidWhen'],
          ['assumptions', 'field.assumptions'],
          ['inputs', 'field.inputs'],
          ['outputs', 'field.outputs'],
          ['mathIdea', 'field.mathIdea'],
          ['implementation', 'field.implementation'],
          ['validation', 'field.validation'],
          ['sensitivity', 'field.sensitivity'],
          ['compute', 'field.compute'],
          ['pitfalls', 'field.pitfalls'],
          ['refs', 'field.refs'],
        ],
        template: [
          ['methodId', 'knowledge.method'],
          ['entrypoint', 'knowledge.entryPoint'],
          ['dependencies', 'knowledge.dependencies'],
          ['outputs', 'knowledge.outputs'],
          ['tags', 'knowledge.tags'],
        ],
      };

      function knowledgeKindLabel(kind, t) {
        if (kind === 'playbook') return t('knowledge.playbook');
        if (kind === 'template') return t('knowledge.templateCard');
        return t('knowledge.methodCard');
      }

      function DetailFields({ result, t }) {
        const fields = KNOWLEDGE_FIELDS[result.kind] || [];
        return h('div', null,
          fields.map(([key, labelKey]) => {
            const value = result.item?.[key];
            if (value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)) return null;
            return h('div', { className: 'mcm-field-block', key },
              h('div', { className: 'mcm-field-block-label' }, t(labelKey)),
              h(FieldValue, { value }),
            );
          }),
        );
      }

      function KnowledgeTemplateBlock({ template, t, hasProject, onScaffold, busy, message, error, showFields = true }) {
        if (!template) return null;
        return h('div', null,
          h('div', { className: 'mcm-divider' }),
          h('h3', { className: 'mcm-card-title' }, t('knowledge.template')),
          showFields ? h('div', { className: 'mcm-field-block' },
            h('div', { className: 'mcm-field-block-label' }, t('knowledge.entryPoint')),
            h('div', { className: 'mcm-small mcm-mono' }, template.entrypoint || t('common.notSet')),
          ) : null,
          showFields ? h('div', { className: 'mcm-field-block' },
            h('div', { className: 'mcm-field-block-label' }, t('knowledge.dependencies')),
            h(FieldValue, { value: template.dependencies || [] }),
          ) : null,
          showFields ? h('div', { className: 'mcm-field-block' },
            h('div', { className: 'mcm-field-block-label' }, t('knowledge.outputs')),
            h(FieldValue, { value: template.outputs || [] }),
          ) : null,
          h('div', { className: 'mcm-actions-row' },
            h(Button, { primary: true, busy, disabled: !hasProject, onClick: onScaffold },
              busy ? t('knowledge.scaffolding') : t('knowledge.scaffold'),
            ),
          ),
          !hasProject ? h('div', { className: 'mcm-small mcm-muted' }, t('knowledge.noProjectHint')) : null,
          error ? h(Banner, { tone: 'error' }, error) : message ? h(Banner, { tone: 'ok' }, message) : null,
        );
      }

      function KnowledgeTab({ call, t, hasProject, cwd }) {
        const [query, setQuery] = useState('');
        const [type, setType] = useState('all');
        const [searchTick, setSearchTick] = useState(0);
        const [result, setResult] = useState(null);
        const [loading, setLoading] = useState(true);
        const [error, setError] = useState('');
        const [selectedId, setSelectedId] = useState('');
        const [detail, setDetail] = useState(null);
        const [detailLoading, setDetailLoading] = useState(false);
        const [scaffoldBusy, setScaffoldBusy] = useState(false);
        const [scaffoldMessage, setScaffoldMessage] = useState('');
        const [scaffoldError, setScaffoldError] = useState('');
        const callRef = useRef(call);
        const queryRef = useRef(query);
        const detailRequest = useRef(0);
        callRef.current = call;
        queryRef.current = query;

        useEffect(() => {
          let cancelled = false;
          setLoading(true);
          setError('');
          setResult(null);
          callRef.current('knowledge.list', { type, query: queryRef.current, limit: 100 })
            .then((data) => {
              if (cancelled) return;
              const items = Array.isArray(data.items) ? data.items : [];
              const methodIds = new Set(items.filter((item) => item.kind === 'method').map((item) => item.id));
              const visible = items.filter((item) => !(item.kind === 'template' && methodIds.has(item.id)));
              setResult({ ...data, items: visible, count: visible.length, total: visible.length });
            })
            .catch((err) => {
              if (!cancelled) setError(err?.message || String(err));
            })
            .finally(() => {
              if (!cancelled) setLoading(false);
            });
          return () => { cancelled = true; };
        }, [type, searchTick]);

        const openDetail = async (id, kind) => {
          const request = ++detailRequest.current;
          setSelectedId(id);
          setDetail(null);
          setScaffoldMessage('');
          setScaffoldError('');
          setDetailLoading(true);
          setError('');
          try {
            const data = await callRef.current('knowledge.get', { id, kind });
            if (request === detailRequest.current) setDetail(data);
          } catch (err) {
            if (request === detailRequest.current) setError(err?.message || String(err));
          } finally {
            if (request === detailRequest.current) setDetailLoading(false);
          }
        };

        const scaffold = async () => {
          const template = detail?.template;
          if (!template || !cwd) return;
          setScaffoldBusy(true);
          setScaffoldMessage('');
          setScaffoldError('');
          try {
            const data = await callRef.current('template.scaffold', { cwd, id: template.id });
            setScaffoldMessage(`${t('knowledge.scaffolded')} ${data?.target || template.id}`);
          } catch (err) {
            setScaffoldError(err?.message || String(err));
          } finally {
            setScaffoldBusy(false);
          }
        };

        const items = result?.items || [];
        return h(Card, { title: t('knowledge.title'), subtitle: t('knowledge.hint') },
          h('form', {
            className: 'mcm-searchbar',
            onSubmit: (event) => {
              event.preventDefault();
              detailRequest.current += 1;
              setSearchTick((value) => value + 1);
              setSelectedId('');
              setDetail(null);
              setDetailLoading(false);
              setScaffoldMessage('');
              setScaffoldError('');
            },
          },
            h(Field, { label: t('knowledge.query') },
              h('input', {
                className: 'mcm-input',
                value: query,
                placeholder: t('knowledge.queryPlaceholder'),
                onChange: (event) => setQuery(event.target.value),
              }),
            ),
            h(Field, { label: t('knowledge.type') },
              h('select', {
                className: 'mcm-select',
                value: type,
                onChange: (event) => {
                  detailRequest.current += 1;
                  setType(event.target.value);
                  setSelectedId('');
                  setDetail(null);
                  setDetailLoading(false);
                  setScaffoldMessage('');
                  setScaffoldError('');
                },
              },
                h('option', { value: 'all' }, t('knowledge.typeAll')),
                h('option', { value: 'playbook' }, t('knowledge.typePlaybook')),
                h('option', { value: 'method' }, t('knowledge.typeMethod')),
                h('option', { value: 'template' }, t('knowledge.typeTemplate')),
              ),
            ),
            h(Button, { primary: true, type: 'submit' }, t('knowledge.search')),
          ),
          result ? h('div', { className: 'mcm-small mcm-muted', style: { marginBottom: '10px' } }, `${result.total} ${t('knowledge.results')}`) : null,
          error ? h(Banner, { tone: 'error' }, error) : null,
          h('div', { className: 'mcm-split' },
            h('div', { className: 'mcm-list-pane' },
              loading ? h('div', { className: 'mcm-empty' }, t('common.loading'))
                : (error && !result) ? null
                  : items.length === 0 ? h('div', { className: 'mcm-empty' }, t('knowledge.empty'))
                  : items.map((item) => h('button', {
                    key: `${item.kind}:${item.id}`,
                    type: 'button',
                    className: `mcm-item${selectedId === item.id ? ' is-selected' : ''}`,
                    'aria-pressed': selectedId === item.id,
                    onClick: () => { void openDetail(item.id, item.kind); },
                  },
                    h('div', { className: 'mcm-item-title' }, `${item.id} · ${item.title}`),
                    h('div', { className: 'mcm-item-meta' },
                      `${knowledgeKindLabel(item.kind, t)}${item.direction ? ` · ${item.direction}` : ''}${item.hasTemplate ? ` · ${t('knowledge.templateBadge')}` : ''}`,
                    ),
                  )),
            ),
            h('div', { className: 'mcm-card', style: { minHeight: '220px' } },
              detailLoading ? h('div', { className: 'mcm-empty' }, t('common.loading'))
                : !detail ? h('div', { className: 'mcm-empty' }, t('knowledge.select'))
                  : h('div', null,
                    h('div', { className: 'mcm-row' },
                      h(Pill, { tone: 'info' }, knowledgeKindLabel(detail.kind, t)),
                      detail.item?.direction ? h(Pill, null, detail.item.direction) : null,
                    ),
                    h('h2', { className: 'mcm-detail-title' }, `${detail.id} · ${detail.item?.title || ''}`),
                    detail.item?.summary ? h('p', { className: 'mcm-detail-summary' }, detail.item.summary) : null,
                    h(DetailFields, { result: detail, t }),
                    h(KnowledgeTemplateBlock, {
                      template: detail.template,
                      t,
                      hasProject,
                      onScaffold: () => { void scaffold(); },
                      busy: scaffoldBusy,
                      message: scaffoldMessage,
                      error: scaffoldError,
                      showFields: detail.kind !== 'template',
                    }),
                  ),
            ),
          ),
        );
      }

      const SOURCE_IDS = [
        ['openalex', 'OpenAlex'],
        ['crossref', 'Crossref'],
        ['arxiv', 'arXiv'],
      ];

      function LiteratureTab({ call, t, overview, refresh }) {
        const hasProject = Boolean(overview?.status?.initialized);
        const networkMode = overview?.status?.project?.networkMode || 'keywords';
        const externalEnabled = hasProject && networkMode !== 'local-only';
        const callRef = useRef(call);
        callRef.current = call;

        const [localQuery, setLocalQuery] = useState('');
        const [direction, setDirection] = useState('');
        const [localTick, setLocalTick] = useState(0);
        const [localResult, setLocalResult] = useState(null);
        const [localLoading, setLocalLoading] = useState(true);
        const [localError, setLocalError] = useState('');
        const [localMessage, setLocalMessage] = useState('');
        const [localAddingId, setLocalAddingId] = useState('');
        const localQueryRef = useRef(localQuery);
        const directionRef = useRef(direction);
        localQueryRef.current = localQuery;
        directionRef.current = direction;

        useEffect(() => {
          let cancelled = false;
          setLocalLoading(true);
          setLocalError('');
          setLocalResult(null);
          callRef.current('literature.local', {
            query: localQueryRef.current,
            direction: directionRef.current || undefined,
            limit: 50,
          })
            .then((data) => {
              if (!cancelled) setLocalResult(data);
            })
            .catch((err) => {
              if (!cancelled) setLocalError(err?.message || String(err));
            })
            .finally(() => {
              if (!cancelled) setLocalLoading(false);
            });
          return () => { cancelled = true; };
        }, [localTick]);

        const addLocalBib = async (id) => {
          if (!hasProject) return;
          setLocalAddingId(id);
          setLocalError('');
          setLocalMessage('');
          try {
            const data = await callRef.current('literature.bib', { cwd: overview.cwd, ids: [id] });
            const added = Array.isArray(data.added) ? data.added : [];
            const skipped = Array.isArray(data.skipped) ? data.skipped : [];
            if (added.length) setLocalMessage(`${t('literature.added')} (${added.join(', ')})`);
            else if (skipped.length) setLocalMessage(`${t('literature.alreadyInBib')} ${skipped.join(', ')}`);
            else setLocalMessage(t('literature.noBibChange'));
            refresh?.();
          } catch (err) {
            setLocalError(err?.message || String(err));
          } finally {
            setLocalAddingId('');
          }
        };

        const [externalQuery, setExternalQuery] = useState('');
        const [sources, setSources] = useState({ openalex: true, crossref: true, arxiv: true });
        const [yearFrom, setYearFrom] = useState('');
        const [yearTo, setYearTo] = useState('');
        const [limit, setLimit] = useState('8');
        const [externalBusy, setExternalBusy] = useState(false);
        const [externalResult, setExternalResult] = useState(null);
        const [externalError, setExternalError] = useState('');
        const [externalMessage, setExternalMessage] = useState('');
        const [citingId, setCitingId] = useState('');
        const sourceList = SOURCE_IDS.filter(([id]) => sources[id]).map(([id]) => id);

        const runExternal = async (event) => {
          event.preventDefault();
          if (!externalEnabled || !externalQuery.trim() || sourceList.length === 0) return;
          setExternalBusy(true);
          setExternalError('');
          setExternalMessage('');
          setExternalResult(null);
          try {
            const data = await callRef.current('literature.external', {
              cwd: overview.cwd,
              query: externalQuery.trim(),
              sources: sourceList,
              limit: Number(limit) || undefined,
              yearFrom: yearFrom.trim() ? Number(yearFrom) : undefined,
              yearTo: yearTo.trim() ? Number(yearTo) : undefined,
            });
            setExternalResult(data);
          } catch (err) {
            setExternalError(err?.message || String(err));
          } finally {
            setExternalBusy(false);
          }
        };

        const citeExternal = async (id) => {
          if (!hasProject) return;
          setCitingId(id);
          setExternalError('');
          setExternalMessage('');
          try {
            const data = await callRef.current('literature.externalCite', { cwd: overview.cwd, id });
            const added = Array.isArray(data.bib?.added) ? data.bib.added : [];
            const skipped = Array.isArray(data.bib?.skipped) ? data.bib.skipped : [];
            if (added.length) setExternalMessage(`${t('literature.cited')} ${added.join(', ')}`);
            else if (skipped.length) setExternalMessage(`${t('literature.alreadyInBib')} ${skipped.join(', ')}`);
            else setExternalMessage(t('literature.noBibChange'));
            refresh?.();
          } catch (err) {
            setExternalError(err?.message || String(err));
          } finally {
            setCitingId('');
          }
        };

        const localItems = localResult?.results || [];
        const externalItems = externalResult?.results || [];
        return h('div', { className: 'mcm-stack' },
          overview && !hasProject ? h(Banner, { tone: 'warn' }, t('literature.needProject')) : null,
          h(Card, { title: t('literature.localTitle'), subtitle: t('literature.localHint') },
            h('form', {
              className: 'mcm-searchbar',
              onSubmit: (event) => {
                event.preventDefault();
                setLocalError('');
                setLocalMessage('');
                setLocalTick((value) => value + 1);
              },
            },
              h(Field, { label: t('literature.query') },
                h('input', {
                  className: 'mcm-input',
                  value: localQuery,
                  placeholder: t('literature.queryPlaceholder'),
                  onChange: (event) => setLocalQuery(event.target.value),
                }),
              ),
              h(Field, { label: t('literature.direction') },
                h('select', { className: 'mcm-select', value: direction, onChange: (event) => setDirection(event.target.value) },
                  h('option', { value: '' }, t('literature.allDirections')),
                  ['A', 'B', 'C', 'D', 'E', 'F', 'X'].map((letter) => h('option', { key: letter, value: letter }, letter)),
                ),
              ),
              h(Button, { primary: true, type: 'submit' }, t('literature.searchLocal')),
            ),
            localResult ? h('div', { className: 'mcm-small mcm-muted', style: { marginBottom: '10px' } }, `${localResult.total} ${t('literature.localCount')}`) : null,
            localError ? h(Banner, { tone: 'error' }, localError) : null,
            localMessage ? h(Banner, { tone: 'ok' }, localMessage) : null,
            localLoading ? h('div', { className: 'mcm-empty' }, t('common.loading'))
              : (localError && !localResult) ? null
                : localItems.length === 0 ? h('div', { className: 'mcm-empty' }, t('literature.empty'))
                : localItems.map((entry) => h('div', { className: 'mcm-result', key: entry.id },
                  h('div', { className: 'mcm-result-title' }, entry.title),
                  h('div', { className: 'mcm-result-meta' },
                    [formatAuthors(entry.authors), entry.year, entry.venue, entry.id].filter(Boolean).join(' · '),
                  ),
                  entry.rationale ? h('div', { className: 'mcm-result-sub' }, entry.rationale) : null,
                  h('div', { className: 'mcm-row', style: { marginBottom: '8px' } },
                    h(Pill, { tone: 'warn' }, reviewLabel(t, entry.reviewStatus)),
                    entry.direction ? h(Pill, { tone: 'info' }, entry.direction) : null,
                    entry.tags?.length ? h('span', { className: 'mcm-small mcm-muted' }, entry.tags.join(' · ')) : null,
                  ),
                  h('div', { className: 'mcm-actions-row' },
                    h(Button, {
                      busy: localAddingId === entry.id,
                      disabled: !hasProject || Boolean(localAddingId && localAddingId !== entry.id),
                      onClick: () => { void addLocalBib(entry.id); },
                    }, localAddingId === entry.id ? t('literature.adding') : t('literature.addBib')),
                  ),
                )),
          ),
          h(Card, { title: t('literature.externalTitle'), subtitle: t('literature.externalHint') },
            h('form', { className: 'mcm-searchbar', onSubmit: runExternal },
              h(Field, { label: t('literature.externalQuery') },
                h('input', {
                  className: 'mcm-input',
                  value: externalQuery,
                  placeholder: t('literature.externalQueryPlaceholder'),
                  onChange: (event) => setExternalQuery(event.target.value),
                }),
              ),
              h('div', { className: 'mcm-field', role: 'group', 'aria-labelledby': 'mcm-literature-sources' },
                h('span', { className: 'mcm-field-label', id: 'mcm-literature-sources' }, t('literature.sources')),
                h('div', { className: 'mcm-row', style: { minHeight: '34px' } },
                  SOURCE_IDS.map(([id, label]) => h('label', {
                    key: id,
                    className: 'mcm-small',
                    style: { display: 'inline-flex', alignItems: 'center', gap: '4px' },
                  },
                    h('input', {
                      type: 'checkbox',
                      checked: Boolean(sources[id]),
                      onChange: (event) => setSources((previous) => ({ ...previous, [id]: event.target.checked })),
                    }),
                    label,
                  )),
                ),
              ),
              h(Field, { label: t('literature.yearFrom') },
                h('input', { className: 'mcm-input', type: 'number', value: yearFrom, min: 1900, max: 2100, onChange: (event) => setYearFrom(event.target.value) }),
              ),
              h(Field, { label: t('literature.yearTo') },
                h('input', { className: 'mcm-input', type: 'number', value: yearTo, min: 1900, max: 2100, onChange: (event) => setYearTo(event.target.value) }),
              ),
              h(Field, { label: t('literature.limit') },
                h('input', { className: 'mcm-input', type: 'number', value: limit, min: 1, max: 20, onChange: (event) => setLimit(event.target.value) }),
              ),
              h(Button, {
                primary: true,
                type: 'submit',
                busy: externalBusy,
                disabled: !externalEnabled || !externalQuery.trim() || sourceList.length === 0,
              }, externalBusy ? t('literature.searching') : t('literature.searchExternal')),
            ),
            h('div', { className: 'mcm-small mcm-muted', style: { marginBottom: '10px' } }, t('literature.keywordsHint')),
            sourceList.length === 0 ? h('div', { className: 'mcm-small mcm-muted' }, t('literature.sourcesRequired')) : null,
            hasProject && networkMode === 'local-only' ? h(Banner, { tone: 'warn' }, t('literature.localOnly')) : null,
            externalError ? h(Banner, { tone: 'error' }, externalError) : null,
            externalMessage ? h(Banner, { tone: 'ok' }, externalMessage) : null,
            externalResult?.errors?.length ? h(Banner, { tone: 'warn' },
              h('strong', null, t('literature.sourceErrors')),
              h('ul', null, externalResult.errors.map((item) => h('li', { key: `${item.source}:${item.message}` }, `${item.source}: ${item.message}`))),
            ) : null,
            externalResult ? h('div', { className: 'mcm-small mcm-muted', style: { marginBottom: '10px' } }, `${externalResult.shown} ${t('literature.externalCount')}`) : null,
            externalResult?.notes?.length ? h('details', { className: 'mcm-details' },
              h('summary', null, t('literature.notes')),
              h('div', { className: 'mcm-small mcm-muted' },
                externalResult.notes.map((item) => h('div', { key: `${item.source}:${item.note}` }, `${item.source}: ${item.note}`)),
              ),
            ) : null,
            externalResult
              ? externalItems.length === 0
                ? (externalResult.errors?.length ? null : h('div', { className: 'mcm-empty' }, t('literature.empty')))
                : externalItems.map((entry) => {
                  const sourceUrl = typeof entry.url === 'string' && /^https?:\/\//i.test(entry.url) ? entry.url : '';
                  return h('div', { className: 'mcm-result', key: entry.id },
                    h('div', { className: 'mcm-result-title' }, entry.title),
                    h('div', { className: 'mcm-result-meta' },
                      [formatAuthors(entry.authors), entry.year, entry.venue, entry.source, entry.id].filter(Boolean).join(' · '),
                    ),
                    entry.abstract ? h('p', { className: 'mcm-abstract' }, truncate(entry.abstract, 460)) : null,
                    h('div', { className: 'mcm-row', style: { margin: '8px 0' } },
                      h(Pill, { tone: 'warn' }, reviewLabel(t, entry.reviewStatus)),
                      entry.localSeedId ? h(Pill, { tone: 'info' }, t('literature.localDuplicate')) : null,
                      entry.doi ? h('span', { className: 'mcm-small mcm-muted' }, `DOI: ${entry.doi}`) : null,
                      entry.arxiv ? h('span', { className: 'mcm-small mcm-muted' }, `arXiv: ${entry.arxiv}`) : null,
                      sourceUrl ? h('a', {
                        className: 'mcm-small mcm-link',
                        href: sourceUrl,
                        target: '_blank',
                        rel: 'noopener noreferrer',
                        title: sourceUrl,
                      }, t('literature.openSource')) : null,
                    ),
                    h('div', { className: 'mcm-actions-row' },
                      h(Button, {
                        primary: true,
                        busy: citingId === entry.id,
                        disabled: !hasProject || Boolean(citingId && citingId !== entry.id),
                        onClick: () => { void citeExternal(entry.id); },
                      }, citingId === entry.id ? t('literature.importing') : t('literature.importCite')),
                    ),
                  );
                })
              : null,
          ),
        );
      }

      function formatTimestamp(value) {
        if (!value) return '';
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return String(value);
        return date.toLocaleString();
      }

      function statusTone(value) {
        return value === 'pass' ? 'ok' : value === 'warn' ? 'warn' : 'fail';
      }

      function VerdictBadge({ verdict, t }) {
        return h(Pill, { tone: statusTone(verdict) }, translated(t, `verdict.${verdict}`, verdict));
      }

      function CheckList({ checks, t }) {
        if (!Array.isArray(checks) || checks.length === 0) return null;
        return h('div', null, checks.map((item) => h('div', { className: 'mcm-checkrow', key: item.id },
          h(Pill, { tone: statusTone(item.status) }, t(`paper.${item.status}`)),
          h('div', { className: 'mcm-checkrow-body' },
            h('div', { className: 'mcm-checkrow-id' }, item.id),
            h('div', null, item.message),
          ),
        )));
      }

      function PaperActionResult({ result, t }) {
        const { endpoint, data } = result;
        if (endpoint === 'paper.compile') {
          if (!data.ok) {
            const log = data.logTail || data.outputTail || '';
            return h('div', { className: 'mcm-stack' },
              h(Banner, { tone: 'error' },
                `${t('paper.compileFailed')} ${data.engine || ''}${data.stage ? ` · ${data.stage}` : ''}`,
                data.errorMessage ? ` · ${data.errorMessage}` : '',
              ),
              log ? h('details', { className: 'mcm-details' },
                h('summary', null, t('paper.log')),
                h('pre', { className: 'mcm-pre' }, truncate(log, 5000)),
              ) : null,
            );
          }
          const ai = data.aiReport;
          return h('div', { className: 'mcm-stack' },
            h(Banner, { tone: 'ok' }, t('paper.compileSuccess')),
            h('div', { className: 'mcm-grid mcm-grid--stats' },
              h(Stat, { label: t('paper.mainPages'), value: String(data.main?.pages ?? '—') }),
              h(Stat, { label: t('paper.aiPages'), value: ai ? String(ai.pages ?? '—') : t('paper.notProduced'), hint: ai?.engine || '' }),
              h(Stat, { label: t('paper.submissionPages'), value: String(data.submission?.pages ?? '—'), hint: data.submission?.merged ? t('paper.merged') : t('paper.unmerged') }),
              h(Stat, { label: t('paper.engine'), value: data.engine || t('common.notSet') }),
            ),
            data.warnings?.length ? h(Banner, { tone: 'warn' },
              h('ul', null, data.warnings.map((warning) => h('li', { key: warning }, warning))),
            ) : null,
          );
        }
        if (endpoint === 'paper.audit') {
          const message = data.verdict === 'pass' ? t('paper.auditClean')
            : data.verdict === 'warn' ? t('paper.auditWarnings') : t('paper.auditFailed');
          return h('div', { className: 'mcm-stack' },
            h(Banner, { tone: statusTone(data.verdict) }, message),
            h('div', { className: 'mcm-row' },
              h(VerdictBadge, { verdict: data.verdict, t }),
              h('span', { className: 'mcm-small mcm-muted' },
                `${t('paper.mainPages')}: ${data.mainPages ?? '—'} · ${t('paper.checks')}: ${data.checks?.length ?? 0}`,
              ),
            ),
          );
        }
        if (endpoint === 'paper.aiReport') {
          return h('div', { className: 'mcm-stack' },
            h(Banner, { tone: data.warning ? 'warn' : 'ok' }, t('paper.aiBodyGenerated')),
            h('div', { className: 'mcm-small mcm-muted' }, `${data.entries ?? 0} ${t('paper.aiEntries')}`),
            data.warning ? h('div', { className: 'mcm-small mcm-muted' }, data.warning) : null,
          );
        }
        if (endpoint === 'paper.scaffold') {
          const created = Array.isArray(data.created) ? data.created : [];
          const skipped = Array.isArray(data.skipped) ? data.skipped : [];
          return h('div', { className: 'mcm-stack' },
            h(Banner, { tone: 'ok' }, t('paper.scaffoldDone')),
            created.length ? h('div', { className: 'mcm-small mcm-muted' }, `${t('paper.created')}: ${created.join(', ')}`) : null,
            skipped.length ? h('div', { className: 'mcm-small mcm-muted' }, `${t('paper.skipped')}: ${skipped.join(', ')}`) : null,
          );
        }
        return h('pre', { className: 'mcm-pre' }, JSON.stringify(data, null, 2));
      }

      function PaperTab({ overview, cwd, loading, error, call, t, refresh }) {
        const callRef = useRef(call);
        callRef.current = call;
        const [busy, setBusy] = useState('');
        const [last, setLast] = useState(null);
        const [actionError, setActionError] = useState('');

        if (!cwd) {
          return h(Card, { title: t('paper.title'), subtitle: t('panel.noSessionHint') });
        }
        if (!overview) {
          if (error) return h(Card, { title: t('paper.title') }, h(Banner, { tone: 'error' }, error));
          return h(Card, { title: t('paper.title') }, h('div', { className: 'mcm-empty' }, loading ? t('common.loading') : t('common.noProject')));
        }
        const status = overview.status;
        if (!status.initialized) {
          return h(Card, { title: t('paper.title'), subtitle: t('paper.needProject') });
        }
        const project = status.project || {};
        const preflight = overview.preflight;
        const artifacts = status.artifacts || {};
        const actionDefs = [
          ['paper.scaffold', 'paper.scaffold', 'paper.scaffolding', false],
          ['paper.aiReport', 'paper.aiReport', 'paper.generatingAI', false],
          ['paper.compile', 'paper.compile', 'paper.compiling', true],
          ['paper.audit', 'paper.audit', 'paper.auditing', false],
        ];

        const runAction = async (endpoint) => {
          if (busy) return;
          setBusy(endpoint);
          setActionError('');
          setLast(null);
          try {
            const data = await callRef.current(endpoint, { cwd: overview.cwd });
            setLast({ endpoint, data });
            refresh?.();
          } catch (err) {
            setActionError(err?.message || String(err));
          } finally {
            setBusy('');
          }
        };

        const artifactRows = [
          ['mainPdf', t('paper.main')],
          ['aiReportPdf', t('paper.ai')],
          ['submissionPdf', t('paper.submission')],
          ['preflightReport', t('paper.report')],
        ];
        return h('div', { className: 'mcm-stack' },
          h(Card, {
            title: t('paper.title'),
            subtitle: t('paper.hint'),
            actions: actionDefs.map(([endpoint, labelKey, busyKey, primary]) => h(Button, {
              key: endpoint,
              primary,
              busy: busy === endpoint,
              disabled: Boolean(busy && busy !== endpoint),
              onClick: () => { void runAction(endpoint); },
            }, busy === endpoint ? t(busyKey) : t(labelKey))),
          },
            h('div', { className: 'mcm-small mcm-muted' },
              `${t('overview.engine')}: ${project.latexEngine || t('common.notSet')} · ${t('overview.team')}: ${project.teamControl || t('common.notSet')} · ${t('overview.problem')}: ${project.problem || t('common.notSet')}`,
            ),
            h('div', { className: 'mcm-small mcm-muted', style: { marginTop: '8px' } }, t('paper.aiLogHint')),
            actionError ? h('div', { style: { marginTop: '12px' } }, h(Banner, { tone: 'error' }, `${t('paper.actionFailed')}: ${actionError}`)) : null,
          ),
          last ? h(Card, { title: t('paper.latest') }, h(PaperActionResult, { result: last, t })) : null,
          h(Card, { title: t('paper.lastPreflight') },
            preflight
              ? h('div', { className: 'mcm-stack' },
                h('div', { className: 'mcm-row' },
                  h(VerdictBadge, { verdict: preflight.verdict, t }),
                  h('span', { className: 'mcm-small mcm-muted' },
                    `${t('paper.mainPages')}: ${preflight.mainPages ?? '—'} · ${t('paper.submissionPages')}: ${preflight.submissionPages ?? '—'}`,
                  ),
                ),
                preflight.generatedAt ? h('div', { className: 'mcm-small mcm-muted' }, formatTimestamp(preflight.generatedAt)) : null,
                h('details', {
                  className: 'mcm-details',
                  open: preflight.verdict === 'fail' ? true : undefined,
                },
                  h('summary', null, `${t('paper.checks')} (${preflight.checks?.length ?? 0})`),
                  preflight.checks?.length ? h(CheckList, { checks: preflight.checks, t }) : h('div', { className: 'mcm-empty' }, t('paper.noChecks')),
                ),
              )
              : h('div', { className: 'mcm-empty' }, t('paper.noPreflight')),
          ),
          h(Card, { title: t('paper.artifacts') },
            artifactRows.map(([key, label]) => h('div', { className: 'mcm-artifact-row', key },
              h('span', null, label),
              h('span', { className: `mcm-small ${artifacts[key] ? 'mcm-mono' : 'mcm-muted'}` }, artifacts[key] || t('paper.notProduced')),
            )),
          ),
        );
      }

      function MCMWorkbenchPanel(props) {
        const call = props.call;
        const t = typeof props.t === 'function' ? props.t : (key) => en[key] || key;
        const useSessions = typeof props.useSessions === 'function' ? props.useSessions : (() => undefined);
        const sessionState = useSessions((state) => state);
        const cwd = useMemo(() => {
          if (!sessionState) return '';
          const rows = sessionState.ids.map((id) => sessionState.byId[id]).filter(Boolean);
          let main = rows.find((row) => (row.retainedBy?.mainView ?? 0) > 0);
          const seen = new Set();
          while (main && (main.origin === 'subagent' || main.origin === 'side') && main.parentId && !seen.has(main.id)) {
            seen.add(main.id);
            const parent = sessionState.byId[main.parentId];
            if (!parent) break;
            main = parent;
          }
          return main?.cwd || '';
        }, [sessionState]);
        const [tab, setTab] = useState('overview');
        const [overview, setOverview] = useState(null);
        const [overviewForCwd, setOverviewForCwd] = useState('');
        const [loading, setLoading] = useState(false);
        const [error, setError] = useState('');
        const [errorForCwd, setErrorForCwd] = useState('');
        const [tick, setTick] = useState(0);
        const callRef = useRef(call);
        const lastCwd = useRef('');
        callRef.current = call;

        useEffect(() => {
          if (!cwd) {
            setOverview(null);
            setOverviewForCwd('');
            setLoading(false);
            setError('');
            setErrorForCwd('');
            return undefined;
          }
          if (lastCwd.current !== cwd) {
            setOverview(null);
            lastCwd.current = cwd;
          }
          const controller = new AbortController();
          setLoading(true);
          setError('');
          setErrorForCwd(cwd);
          callRef.current('overview', { cwd }, controller.signal)
            .then((data) => {
              if (!controller.signal.aborted) {
                setOverview(data);
                setOverviewForCwd(cwd);
              }
            })
            .catch((err) => {
              if (!controller.signal.aborted) {
                setError(err?.message || String(err));
                setErrorForCwd(cwd);
              }
            })
            .finally(() => {
              if (!controller.signal.aborted) setLoading(false);
            });
          return () => controller.abort();
        }, [cwd, tick]);

        const refresh = useCallback(() => setTick((value) => value + 1), []);
        const tabs = [
          ['overview', 'tabs.overview'],
          ['knowledge', 'tabs.knowledge'],
          ['literature', 'tabs.literature'],
          ['paper', 'tabs.paper'],
        ];
        const handleTabKeyDown = (event, index) => {
          let nextIndex = index;
          if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
          else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
          else if (event.key === 'Home') nextIndex = 0;
          else if (event.key === 'End') nextIndex = tabs.length - 1;
          else return;
          event.preventDefault();
          const nextId = tabs[nextIndex][0];
          setTab(nextId);
          if (typeof document !== 'undefined') document.getElementById(`mcm-tab-${nextId}`)?.focus();
        };
        const displayOverview = cwd && overviewForCwd === cwd ? overview : null;
        const visibleError = errorForCwd === cwd ? error : '';
        const effectiveLoading = loading || Boolean(cwd && !displayOverview && !visibleError);
        const projectPath = displayOverview?.status?.root || displayOverview?.cwd || cwd;
        const hasProject = Boolean(displayOverview?.status?.initialized);

        return h('div', { className: 'mcm-root' },
          h('style', null, CSS),
          h('div', { className: 'mcm-page' },
            h('header', { className: 'mcm-header' },
              h('div', { className: 'mcm-header-main' },
                h('div', { className: 'mcm-eyebrow' }, t('panel.eyebrow')),
                h('h1', { className: 'mcm-title' }, t('panel.title')),
                h('div', { className: 'mcm-subtitle', title: projectPath }, projectPath || t('panel.subtitle')),
              ),
              h(Button, { onClick: refresh, busy: effectiveLoading, ariaLabel: t('panel.refresh') }, t('panel.refresh')),
            ),
            visibleError && tab !== 'overview' && (tab !== 'paper' || Boolean(displayOverview))
              ? h(Banner, { tone: 'error' }, visibleError)
              : null,
            h('div', { className: 'mcm-tabs', role: 'tablist', 'aria-label': t('panel.title') },
              tabs.map(([id, key], index) => h('button', {
                key: id,
                type: 'button',
                role: 'tab',
                id: `mcm-tab-${id}`,
                'aria-controls': `mcm-panel-${id}`,
                'aria-selected': tab === id,
                tabIndex: tab === id ? 0 : -1,
                className: 'mcm-tab',
                onClick: () => setTab(id),
                onKeyDown: (event) => handleTabKeyDown(event, index),
              }, t(key))),
            ),
            [
              {
                id: 'overview',
                content: h(OverviewTab, {
                  key: cwd || 'overview',
                  overview: displayOverview,
                  cwd,
                  loading: effectiveLoading,
                  error: visibleError,
                  call,
                  t,
                  refresh,
                }),
              },
              {
                id: 'knowledge',
                content: h(KnowledgeTab, {
                  key: cwd || 'knowledge',
                  call,
                  t,
                  hasProject: hasProject && Boolean(cwd),
                  cwd,
                }),
              },
              {
                id: 'literature',
                content: h(LiteratureTab, {
                  key: cwd || 'literature',
                  call,
                  t,
                  overview: displayOverview,
                  refresh,
                }),
              },
              {
                id: 'paper',
                content: h(PaperTab, {
                  key: cwd || 'paper',
                  overview: displayOverview,
                  cwd,
                  loading: effectiveLoading,
                  error: visibleError,
                  call,
                  t,
                  refresh,
                }),
              },
            ].map((panel) => h('div', {
              key: panel.id,
              role: 'tabpanel',
              id: `mcm-panel-${panel.id}`,
              'aria-labelledby': `mcm-tab-${panel.id}`,
              hidden: tab !== panel.id,
              tabIndex: 0,
            }, panel.content)),
            h('div', { className: 'mcm-footer' }, t('panel.footer')),
          ),
        );
      }

      function PanelIcon({ size = 20 }) {
        return h(Icon, { size });
      }

      function apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'mcm-workbench: client dictionary');
        const t = ctx.locale.bind(NS);
        const call = async (endpoint, payload, signal) => {
          const result = await ctx.connection.rpc.call(CHANNEL, endpoint, payload, signal);
          if (!result.ok) {
            const error = new Error(result.error?.message || `MCM panel request failed: ${endpoint}`);
            error.code = result.error?.code;
            throw error;
          }
          return result.value;
        };
        const face = () => ({ call });

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: 'mcm-workbench',
          locale: NS,
          inject: face,
        }, MCMWorkbenchPanel));

        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: 'mcm-workbench',
          order: 10,
          label: () => t('panel.label'),
          locale: NS,
        }, PanelIcon));
      }

      return {
        inject: ['slots', 'locale', 'connection'],
        apply,
      };
    },
  });
})();
