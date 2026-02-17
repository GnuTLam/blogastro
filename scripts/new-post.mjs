#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { createInterface } from 'node:readline/promises';

const POSTS_DIR = path.resolve(process.cwd(), 'src/content/posts');

const parseArgs = (argv) => {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const part = argv[i];
    if (!part.startsWith('--')) continue;

    const eq = part.indexOf('=');
    if (eq >= 0) {
      const key = part.slice(2, eq);
      const value = part.slice(eq + 1);
      args[key] = value;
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
  return args;
};

const slugify = (input) =>
  String(input)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim()
    .replace(/['"`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'new-post';

const toBool = (value, fallback) => {
  if (typeof value === 'boolean') return value;
  if (typeof value !== 'string') return fallback;
  const v = value.trim().toLowerCase();
  if (['1', 'true', 'yes', 'y', 'on'].includes(v)) return true;
  if (['0', 'false', 'no', 'n', 'off'].includes(v)) return false;
  return fallback;
};

const ask = async (rl, prompt, fallback = '') => {
  const suffix = fallback ? ` (${fallback})` : '';
  const value = (await rl.question(`${prompt}${suffix}: `)).trim();
  return value || fallback;
};

const escapeDoubleQuotes = (value) => String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"');

const renderPost = (meta) => {
  const lines = [
    '---',
    `title: "${escapeDoubleQuotes(meta.title)}"`,
    `description: "${escapeDoubleQuotes(meta.description)}"`,
    `date: ${meta.date}`,
    `updated: ${meta.updated}`,
    `tags: [${meta.tags.map((tag) => `"${escapeDoubleQuotes(tag)}"`).join(', ')}]`,
    `category: "${escapeDoubleQuotes(meta.category)}"`,
  ];

  if (meta.cover) lines.push(`cover: "${escapeDoubleQuotes(meta.cover)}"`);

  lines.push(`draft: ${meta.draft ? 'true' : 'false'}`);
  lines.push(`pinned: ${meta.pinned ? 'true' : 'false'}`);
  lines.push('---');
  lines.push('');
  lines.push('## Overview');
  lines.push('');
  lines.push('Write your introduction here.');
  lines.push('');
  lines.push('## Main points');
  lines.push('');
  lines.push('- Point 1');
  lines.push('- Point 2');
  lines.push('');
  lines.push('## Conclusion');
  lines.push('');
  lines.push('Wrap up the article and add next steps.');
  lines.push('');

  return `${lines.join('\n')}`;
};

const ensurePostDir = async () => {
  await fs.mkdir(POSTS_DIR, { recursive: true });
};

const fileExists = async (filePath) => {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
};

const main = async () => {
  const args = parseArgs(process.argv.slice(2));
  const dryRun = Boolean(args['dry-run']);
  const interactive = Boolean(process.stdin.isTTY && process.stdout.isTTY);
  const today = new Date().toISOString().slice(0, 10);

  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const title = args.title
      ? String(args.title).trim()
      : interactive
        ? await ask(rl, 'Title')
        : '';
    if (!title) throw new Error('Title is required.');

    const description = args.description
      ? String(args.description).trim()
      : interactive
        ? await ask(rl, 'Description')
        : '';
    if (!description) throw new Error('Description is required.');

    const defaultSlug = slugify(title);
    const slugInput = args.slug
      ? String(args.slug).trim()
      : interactive
        ? await ask(rl, 'Slug', defaultSlug)
        : defaultSlug;
    const slug = slugify(slugInput || defaultSlug);

    const category = args.category
      ? String(args.category).trim()
      : interactive
        ? await ask(rl, 'Category', 'Guides')
        : 'Guides';

    const tagsInput = args.tags
      ? String(args.tags)
      : interactive
        ? await ask(rl, 'Tags (comma separated)', 'astro, blog')
        : 'astro, blog';
    const tags = tagsInput
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);

    const cover = args.cover
      ? String(args.cover).trim()
      : interactive
        ? await ask(rl, 'Cover path (optional, ex: /covers/new-post.jpg)', '')
        : '';

    const draft =
      args.draft !== undefined
        ? toBool(args.draft, true)
        : interactive
          ? toBool(await ask(rl, 'Draft? (true/false)', 'true'), true)
          : true;
    const pinned =
      args.pinned !== undefined
        ? toBool(args.pinned, false)
        : interactive
          ? toBool(await ask(rl, 'Pinned? (true/false)', 'false'), false)
          : false;

    const meta = {
      title,
      description,
      date: today,
      updated: today,
      tags,
      category: category || 'Guides',
      cover: cover || '',
      draft,
      pinned,
    };

    await ensurePostDir();
    const filePath = path.join(POSTS_DIR, `${slug}.mdx`);
    if (await fileExists(filePath)) {
      throw new Error(`File already exists: ${path.relative(process.cwd(), filePath)}`);
    }

    const content = renderPost(meta);
    if (!dryRun) {
      await fs.writeFile(filePath, content, 'utf8');
    }

    console.log('\nPost metadata:');
    console.log(JSON.stringify(meta, null, 2));
    console.log(`\n${dryRun ? '[dry-run] Would create' : 'Created'}: ${path.relative(process.cwd(), filePath)}`);
    console.log('Next: run `npm run dev` and open the new post URL to review.');
  } finally {
    rl.close();
  }
};

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
