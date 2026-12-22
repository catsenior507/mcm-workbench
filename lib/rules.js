import path from 'node:path';
import { PLUGIN_ROOT, formatTime, readJson, durationLabel } from './util.js';

let cached;

export async function loadRules(edition = 2027) {
  if (cached && cached.edition === edition) return cached;
  const file = path.join(PLUGIN_ROOT, 'data', 'rules', `${edition}.json`);
  const rules = await readJson(file);
  rules.deadlines = [...rules.deadlines].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  cached = rules;
  return rules;
}

export function phaseAt(rules, now = new Date()) {
  const time = now instanceof Date ? now.getTime() : Date.parse(now);
  const at = (key) => rules.deadlines.find((item) => item.key === key);
  const registration = Date.parse(at('registration').at);
  const start = Date.parse(at('start').at);
  const workStop = Date.parse(at('workStop').at);
  const submit = Date.parse(at('submit').at);
  if (time < registration) {
    return { key: 'prep', label: '赛前准备', next: at('registration') };
  }
  if (time < start) {
    return { key: 'waiting', label: '已过报名截止，等待开赛', next: at('start') };
  }
  if (time < workStop) {
    return { key: 'contest', label: '比赛进行中', next: at('workStop') };
  }
  if (time < submit) {
    return { key: 'submission-only', label: '论文修改已截止，仅剩提交', next: at('submit') };
  }
  return { key: 'closed', label: '已过提交截止', next: undefined };
}

export function deadlineView(rules, item, now = new Date()) {
  const target = Date.parse(item.at);
  const remaining = target - (now instanceof Date ? now.getTime() : Date.parse(now));
  return {
    key: item.key,
    label: item.label,
    at: item.at,
    newYork: formatTime(item.at, rules.officialTimezone),
    beijing: formatTime(item.at, rules.displayTimezone),
    remainingMs: remaining,
    remaining: durationLabel(remaining),
  };
}

export function deadlinesView(rules, now = new Date()) {
  return rules.deadlines.map((item) => deadlineView(rules, item, now));
}

export function rulesSummary(rules) {
  return {
    contest: rules.label,
    officialSource: rules.officialSource,
    verifiedAt: rules.verifiedAt,
    mainPageLimit: rules.limits.mainPages,
    fileLimitBytes: rules.limits.fileBytes,
    aiReportTitle: rules.format.aiReport.title,
    aiReportCountsTowardPageLimit: rules.format.aiReport.countsTowardPageLimit,
  };
}
