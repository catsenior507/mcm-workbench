import path from 'node:path';
import { cp, mkdir, readdir, stat } from 'node:fs/promises';
import {
  PLUGIN_ROOT,
  ToolFailure,
  readJson,
  resolveInside,
} from './util.js';

const PYTHON_DIR = path.join(PLUGIN_ROOT, 'templates', 'python');
const MANIFEST_FILE = path.join(PYTHON_DIR, 'manifest.json');

export async function loadCodeTemplates() {
  const manifest = await readJson(MANIFEST_FILE);
  if (!Array.isArray(manifest)) {
    throw new ToolFailure('templates/python/manifest.json must contain an array.', 'MCM_BAD_TEMPLATE_MANIFEST');
  }
  return manifest.map((item) => ({
    ...item,
    id: String(item.id || item.methodId || ''),
    methodId: String(item.methodId || item.id || ''),
  }));
}

export async function getCodeTemplate(id) {
  const wanted = String(id || '').trim().toLowerCase();
  if (!wanted) return undefined;
  const templates = await loadCodeTemplates();
  return templates.find((item) => String(item.id).toLowerCase() === wanted || String(item.methodId).toLowerCase() === wanted);
}

async function listFiles(root) {
  const files = [];
  async function walk(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        await walk(full);
      } else {
        files.push(path.relative(root, full).replaceAll('\\', '/'));
      }
    }
  }
  await walk(root);
  return files.sort();
}

export async function scaffoldCodeTemplate(root, id, options = {}) {
  const template = await getCodeTemplate(id);
  if (!template) {
    throw new ToolFailure(
      `No runnable Python template is mapped to "${id}". Use mcm_knowledge action=list type=template to see available templates.`,
      'MCM_TEMPLATE_NOT_FOUND',
    );
  }
  const source = path.join(PYTHON_DIR, template.id);
  const sourceInfo = await stat(source).catch(() => undefined);
  if (!sourceInfo?.isDirectory()) {
    throw new ToolFailure(`The packaged template directory is missing: templates/python/${template.id}`, 'MCM_TEMPLATE_MISSING');
  }
  const target = resolveInside(root, options.target || path.join('src', template.id));
  const targetInfo = await stat(target).catch(() => undefined);
  let overwritten = false;
  if (targetInfo && !targetInfo.isDirectory()) {
    throw new ToolFailure(`The template target exists and is not a directory: ${path.relative(root, target)}`, 'MCM_TEMPLATE_TARGET');
  }
  if (targetInfo?.isDirectory()) {
    const entries = await readdir(target);
    if (entries.length > 0 && !options.force) {
      throw new ToolFailure(
        `Template target already exists and is not empty: ${path.relative(root, target).replaceAll('\\', '/')}. `
        + 'Use force:true only if you want to overwrite the starter files.',
        'MCM_TEMPLATE_EXISTS',
      );
    }
    overwritten = entries.length > 0 && Boolean(options.force);
  }
  await mkdir(target, { recursive: true });
  await cp(source, target, {
    recursive: true,
    force: Boolean(options.force),
    filter: (sourcePath) => !['__pycache__', '.DS_Store', 'Thumbs.db'].includes(path.basename(sourcePath)),
  });
  const files = await listFiles(target);
  return {
    ok: true,
    template: {
      id: template.id,
      methodId: template.methodId,
      title: template.title,
      summary: template.summary,
      entrypoint: template.entrypoint,
      dependencies: template.dependencies || [],
      outputs: template.outputs || [],
    },
    target: path.relative(root, target).replaceAll('\\', '/'),
    files,
    overwritten,
    message: `Copied the ${template.title} template to ${path.relative(root, target).replaceAll('\\', '/')}.`,
    note: `From the project root, run: python ${path.relative(root, path.join(target, template.entrypoint || 'main.py')).replaceAll('\\', '/')}`,
  };
}
