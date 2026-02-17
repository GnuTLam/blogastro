#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { createInterface } from 'node:readline/promises';

const POSTS_DIR = path.resolve(process.cwd(), 'src/content/posts');

const parseArgs = (argv) => {
  const args = {};
  const positionals = [];
  for (let i = 0; i < argv.length; i += 1) {
    const part = argv[i];
    if (!part.startsWith('--')) {
      positionals.push(part);
      continue;
    }

    const eq = part.indexOf('=');
    if (eq >= 0) {
      args[part.slice(2, eq)] = part.slice(eq + 1);
      continue;
    }

    const key = part.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) {
      args[key] = true;
      continue;
    }

    args[key] = next;
    i += 1;
  }

  return { args, positionals };
};

const toBool = (value, fallback = null) => {
  if (typeof value === 'boolean') return value;
  if (typeof value !== 'string') return fallback;
  const v = value.trim().toLowerCase();
  if (['1', 'true', 'yes', 'y', 'on'].includes(v)) return true;
  if (['0', 'false', 'no', 'n', 'off'].includes(v)) return false;
  return fallback;
};

const readPostFiles = async () => {
  const entries = await fs.readdir(POSTS_DIR, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.mdx') && !entry.name.startsWith('_'))
    .map((entry) => ({
      file: entry.name,
      slug: entry.name.replace(/\.mdx$/, ''),
      path: path.join(POSTS_DIR, entry.name),
    }))
    .sort((a, b) => a.slug.localeCompare(b.slug));
};

const extractFrontmatter = (content) => {
  const match = content.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!match) throw new Error('No frontmatter block found.');
  return {
    frontmatter: match[1],
    body: content.slice(match[0].length),
  };
};

const upsertLine = (lines, key, value) => {
  const idx = lines.findIndex((line) => line.startsWith(`${key}:`));
  const nextLine = `${key}: ${value}`;
  if (idx >= 0) lines[idx] = nextLine;
  else lines.push(nextLine);
};

const renderArray = (value) => {
  const parts = String(value)
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean)
    .map((v) => `"${v.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`);
  return `[${parts.join(', ')}]`;
};

const updateFrontmatter = (content, patches) => {
  const { frontmatter, body } = extractFrontmatter(content);
  const lines = frontmatter.split('\n').filter((line) => line.trim().length > 0);

  if (patches.title !== undefined) {
    upsertLine(lines, 'title', `"${String(patches.title).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`);
  }
  if (patches.description !== undefined) {
    upsertLine(lines, 'description', `"${String(patches.description).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`);
  }
  if (patches.date !== undefined) upsertLine(lines, 'date', String(patches.date));
  if (patches.updated !== undefined) upsertLine(lines, 'updated', String(patches.updated));
  if (patches.tags !== undefined) upsertLine(lines, 'tags', renderArray(patches.tags));
  if (patches.category !== undefined) {
    upsertLine(lines, 'category', `"${String(patches.category).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`);
  }
  if (patches.cover !== undefined) {
    if (String(patches.cover).trim()) {
      upsertLine(lines, 'cover', `"${String(patches.cover).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`);
    } else {
      const idx = lines.findIndex((line) => line.startsWith('cover:'));
      if (idx >= 0) lines.splice(idx, 1);
    }
  }
  if (patches.draft !== undefined) upsertLine(lines, 'draft', patches.draft ? 'true' : 'false');
  if (patches.pinned !== undefined) upsertLine(lines, 'pinned', patches.pinned ? 'true' : 'false');

  return `---\n${lines.join('\n')}\n---\n\n${body}`;
};

const ask = async (rl, prompt, fallback = '') => {
  const suffix = fallback ? ` (${fallback})` : '';
  const value = (await rl.question(`${prompt}${suffix}: `)).trim();
  return value || fallback;
};

const today = () => new Date().toISOString().slice(0, 10);

const main = async () => {
  const { args, positionals } = parseArgs(process.argv.slice(2));
  const dryRun = Boolean(args['dry-run']);
  const canPrompt = Boolean(process.stdin.isTTY && process.stdout.isTTY);
  const hasPatchFlags = [
    'title',
    'description',
    'category',
    'tags',
    'cover',
    'draft',
    'pinned',
    'date',
    'updated',
    'touch',
  ].some((key) => args[key] !== undefined);
  const interactive = args.interactive !== undefined ? toBool(args.interactive, true) : !hasPatchFlags;
  const files = await readPostFiles();
  if (!files.length) throw new Error('No post files found in src/content/posts.');

  const rl = createInterface({ input: process.stdin, output: process.stdout });

  try {
    const slugArg = (args.slug || positionals[0] || '').toString().replace(/\.mdx$/, '').trim();
    let target = files.find((item) => item.slug === slugArg || item.file === slugArg);

    if (!target) {
      if (!(interactive && canPrompt)) {
        throw new Error('Missing --slug in non-interactive mode.');
      }
      console.log('Available posts:');
      files.forEach((item, index) => {
        console.log(`${String(index + 1).padStart(2, ' ')}. ${item.slug}`);
      });
      const selected = await ask(rl, 'Pick by number or slug');
      const byIndex = Number(selected);
      if (Number.isFinite(byIndex) && byIndex >= 1 && byIndex <= files.length) {
        target = files[byIndex - 1];
      } else {
        target = files.find((item) => item.slug === selected.replace(/\.mdx$/, ''));
      }
    }

    if (!target) throw new Error('Post not found.');

    const raw = await fs.readFile(target.path, 'utf8');
    const patches = {};

    const touch = toBool(args.touch, null);
    if (
      touch === true ||
      (touch === null && interactive && canPrompt && (await ask(rl, 'Update `updated` to today? (yes/no)', 'yes')) === 'yes')
    ) {
      patches.updated = today();
    }

    const title = args.title ?? (interactive && canPrompt ? await ask(rl, 'New title (blank to keep)', '') : '');
    if (title) patches.title = title;

    const description =
      args.description ?? (interactive && canPrompt ? await ask(rl, 'New description (blank to keep)', '') : '');
    if (description) patches.description = description;

    const category = args.category ?? (interactive && canPrompt ? await ask(rl, 'New category (blank to keep)', '') : '');
    if (category) patches.category = category;

    const tags = args.tags ?? (interactive && canPrompt ? await ask(rl, 'New tags comma separated (blank to keep)', '') : '');
    if (tags) patches.tags = tags;

    const cover =
      args.cover ?? (interactive && canPrompt ? await ask(rl, 'Cover path (blank keep, type NONE to remove)', '') : '');
    if (cover === 'NONE') patches.cover = '';
    else if (cover) patches.cover = cover;

    const draft = toBool(args.draft, null);
    if (draft !== null) patches.draft = draft;

    const pinned = toBool(args.pinned, null);
    if (pinned !== null) patches.pinned = pinned;

    const date = args.date ? String(args.date) : '';
    if (date) patches.date = date;

    const updated = args.updated ? String(args.updated) : '';
    if (updated) patches.updated = updated;

    if (!Object.keys(patches).length) {
      throw new Error(
        interactive
          ? 'No changes requested. Please provide at least one field to update.'
          : 'No patch flags provided. Add flags such as --touch yes, --title, --tags, ...'
      );
    }

    const next = updateFrontmatter(raw, patches);
    if (!dryRun) {
      await fs.writeFile(target.path, next, 'utf8');
    }

    console.log(`\n${dryRun ? '[dry-run] Would update' : 'Updated'}: ${path.relative(process.cwd(), target.path)}`);
    console.log('Applied changes:');
    console.log(JSON.stringify(patches, null, 2));
    console.log('\nNext: run `npm run dev` to verify TOC/search/categories/tags/archives updates.');
  } finally {
    rl.close();
  }
};

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
