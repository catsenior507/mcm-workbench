import { spawn } from 'node:child_process';
import {
  access,
  appendFile,
  mkdir,
  readFile,
  stat,
  writeFile,
} from 'node:fs/promises';
import { constants as fsConstants, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PLUGIN_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PROJECT_MARKER = path.join('.mcm', 'project.json');
export const PROJECT_DIR = '.mcm';
export const DEFAULT_TEAM = '0000000';
export const DEFAULT_PROBLEM = 'ABCDEF';

export class ToolFailure extends Error {
  constructor(message, code = 'MCM_ERROR') {
    super(message);
    this.name = 'ToolFailure';
    this.code = code;
  }
}

export async function fileExists(file) {
  try {
    await access(file, fsConstants.F_OK);
    return true;
  } catch {
    return false;
  }
}

export function exists(file) {
  return existsSync(file);
}

export async function ensureDir(dir) {
  await mkdir(dir, { recursive: true });
}

export async function readText(file, fallback = '') {
  try {
    return await readFile(file, 'utf8');
  } catch (error) {
    if (error?.code === 'ENOENT') return fallback;
    throw error;
  }
}

export async function readJson(file, fallback = undefined) {
  let text;
  try {
    text = await readFile(file, 'utf8');
  } catch (error) {
    if (error?.code === 'ENOENT') {
      if (fallback !== undefined) return fallback;
      throw new ToolFailure(`Missing JSON file: ${relative(file)}`, 'MCM_MISSING_FILE');
    }
    throw error;
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new ToolFailure(`Invalid JSON in ${relative(file)}: ${error.message}`, 'MCM_BAD_JSON');
  }
}

export async function writeJson(file, value) {
  await ensureDir(path.dirname(file));
  await writeFile(file, JSON.stringify(value, null, 2) + '\n', 'utf8');
}

export async function readJsonl(file) {
  const text = await readText(file, '');
  return text
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .map((line, index) => {
      try {
        return JSON.parse(line);
      } catch (error) {
        throw new ToolFailure(`Invalid JSONL at ${relative(file)}:${index + 1}: ${error.message}`, 'MCM_BAD_JSONL');
      }
    });
}

export async function appendJsonl(file, value) {
  await ensureDir(path.dirname(file));
  await appendFile(file, JSON.stringify(value) + '\n', 'utf8');
}

export async function writeText(file, text) {
  await ensureDir(path.dirname(file));
  await writeFile(file, text, 'utf8');
}

export function relative(file, base = PLUGIN_ROOT) {
  return path.relative(base, file).replaceAll('\\', '/');
}

export function isInside(root, candidate) {
  const rootResolved = path.resolve(root);
  const candidateResolved = path.resolve(candidate);
  if (candidateResolved === rootResolved) return true;
  const prefix = rootResolved.endsWith(path.sep) ? rootResolved : rootResolved + path.sep;
  return process.platform === 'win32'
    ? candidateResolved.toLowerCase().startsWith(prefix.toLowerCase())
    : candidateResolved.startsWith(prefix);
}

export function resolveInside(root, input = '.') {
  const resolved = path.resolve(root, input);
  if (!isInside(root, resolved)) {
    throw new ToolFailure(`Path escapes the session workspace: ${input}`, 'MCM_PATH_ESCAPE');
  }
  return resolved;
}

export function resolveRelative(root, input, fallback = './project.json') {
  return resolveInside(root, input || fallback);
}

export async function findProjectRoot(startDir) {
  let dir = path.resolve(startDir);
  for (;;) {
    if (await fileExists(path.join(dir, PROJECT_MARKER))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
}

export async function readProject(startDir) {
  const root = await findProjectRoot(startDir);
  if (!root) return undefined;
  const project = await readJson(path.join(root, PROJECT_MARKER));
  return { root, project, projectFile: path.join(root, PROJECT_MARKER) };
}

export async function requireProject(startDir) {
  const found = await readProject(startDir);
  if (!found) {
    throw new ToolFailure(
      'No MCM/ICM project was found. Run mcm_project action=init first.',
      'MCM_NO_PROJECT',
    );
  }
  return found;
}

export function findExecutable(command) {
  if (!command) return undefined;
  if (path.isAbsolute(command) || command.includes('/') || command.includes('\\')) {
    return existsSync(command) ? path.resolve(command) : undefined;
  }
  const dirs = String(process.env.PATH || '')
    .split(path.delimiter)
    .map((entry) => entry.trim().replace(/^"(.*)"$/, '$1'))
    .filter(Boolean);
  const extensions = process.platform === 'win32'
    ? String(process.env.PATHEXT || '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean)
    : [''];
  for (const dir of dirs) {
    for (const extension of extensions) {
      const candidate = path.join(dir, command.endsWith(extension) ? command : command + extension);
      if (existsSync(candidate)) return candidate;
    }
  }
  return undefined;
}

export async function runProcess(command, args, options = {}) {
  const {
    cwd = process.cwd(),
    timeoutMs = 120000,
    env = {},
    maxOutputBytes = 4 * 1024 * 1024,
  } = options;
  const executable = findExecutable(command);
  if (!executable) {
    throw new ToolFailure(
      `Executable not found on PATH: ${command}`,
      'MCM_EXECUTABLE_MISSING',
    );
  }
  const startedAt = Date.now();
  return await new Promise((resolve, reject) => {
    const child = spawn(executable, args, {
      cwd,
      env: { ...process.env, ...env },
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let settled = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, Math.max(1000, timeoutMs));
    const collect = (chunk, current) => {
      if (Buffer.byteLength(current, 'utf8') >= maxOutputBytes) return current;
      const next = current + chunk.toString('utf8');
      return next.length > maxOutputBytes ? next.slice(0, maxOutputBytes) : next;
    };
    child.stdout.on('data', (chunk) => {
      stdout = collect(chunk, stdout);
    });
    child.stderr.on('data', (chunk) => {
      stderr = collect(chunk, stderr);
    });
    child.on('error', (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(error);
    });
    child.on('close', (exitCode, signal) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        command,
        executable,
        args,
        cwd,
        exitCode,
        signal,
        timedOut,
        stdout,
        stderr,
        durationMs: Date.now() - startedAt,
      });
    });
  });
}

export async function tryProcess(command, args, options = {}) {
  try {
    const result = await runProcess(command, args, { ...options, timeoutMs: options.timeoutMs ?? 15000 });
    return { ok: result.exitCode === 0 && !result.timedOut, result };
  } catch (error) {
    return { ok: false, error };
  }
}

export function firstLine(text) {
  return String(text || '').split(/\r?\n/).map((line) => line.trim()).find(Boolean) || '';
}

export async function versionOf(command, args = ['--version']) {
  const result = await tryProcess(command, args, { timeoutMs: 12000 });
  if (!result.result) return { available: Boolean(findExecutable(command)), version: '' };
  const text = result.result.stdout.trim() || result.result.stderr.trim();
  return {
    available: Boolean(findExecutable(command)),
    version: firstLine(text),
    exitCode: result.result.exitCode,
  };
}

export function formatTime(value, timeZone = 'Asia/Shanghai') {
  try {
    return new Intl.DateTimeFormat('sv-SE', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(value)).replace(',', '');
  } catch {
    return String(value);
  }
}

export function durationLabel(ms) {
  const abs = Math.abs(ms);
  const days = Math.floor(abs / 86400000);
  const hours = Math.floor((abs % 86400000) / 3600000);
  const minutes = Math.floor((abs % 3600000) / 60000);
  const suffix = ms < 0 ? '前' : '';
  if (days > 0) return `${days} 天 ${hours} 小时${suffix}`;
  if (hours > 0) return `${hours} 小时 ${minutes} 分钟${suffix}`;
  return `${minutes} 分钟${suffix}`;
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes)) return '';
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

export function escapeLatex(text) {
  return String(text ?? '')
    .replaceAll('\\', '\\textbackslash{}')
    .replaceAll('{', '\\{')
    .replaceAll('}', '\\}')
    .replaceAll('$', '\\$')
    .replaceAll('&', '\\&')
    .replaceAll('#', '\\#')
    .replaceAll('^', '\\textasciicircum{}')
    .replaceAll('_', '\\_')
    .replaceAll('%', '\\%')
    .replaceAll('~', '\\textasciitilde{}');
}

export function escapeBib(text) {
  return String(text ?? '')
    .replaceAll('\\', '\\textbackslash{}')
    .replaceAll('{', '\\{')
    .replaceAll('}', '\\}')
    .replaceAll('&', '\\&')
    .replaceAll('%', '\\%')
    .replaceAll('#', '\\#')
    .replaceAll('_', '\\_');
}

export function normalizeText(text) {
  return String(text ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
}

export function toArray(value) {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

export function clampInt(value, fallback, min, max) {
  const number = Number.isFinite(Number(value)) ? Math.trunc(Number(value)) : fallback;
  return Math.min(max, Math.max(min, number));
}

export function todayIso() {
  return new Date().toISOString();
}

export function shortHash(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function readBundledText(relativePath) {
  return readFileSync(path.join(PLUGIN_ROOT, relativePath), 'utf8');
}

export async function statFile(file) {
  try {
    return await stat(file);
  } catch (error) {
    if (error?.code === 'ENOENT') return undefined;
    throw error;
  }
}
