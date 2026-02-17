# Post Authoring Workflow (Create + Edit)

This project uses Astro Content Collections with MDX files in:

- `src/content/posts/*.mdx`

A post URL is generated from the file name:

- `src/content/posts/hello-world.mdx` -> `/posts/hello-world/`

## 1. Create a new post

### Option A: interactive command (recommended)

```bash
npm run new:post
```

The command asks for:

- title
- description
- slug
- category
- tags
- cover path (optional)
- draft
- pinned

Then it creates a new MDX file in `src/content/posts/`.

### Option B: command with flags

```bash
npm run new:post -- \
  --title "My New Post" \
  --description "Short summary" \
  --slug "my-new-post" \
  --category "Guides" \
  --tags "astro,mdx,blog" \
  --cover "/covers/my-new-post.jpg" \
  --draft true \
  --pinned false
```

### Dry-run mode

```bash
npm run new:post -- --dry-run
```

## 2. Edit an existing post

### Option A: interactive command

```bash
npm run edit:post
```

If you do not pass a slug, it lists posts and asks you to pick one.

### Option B: edit by slug + flags

```bash
npm run edit:post -- --slug hello-world --touch yes --tags "astro,chirpy,ux"
```

Useful flags:

- `--slug <slug>`
- `--touch yes|no` (set `updated` to today)
- `--title "..."`
- `--description "..."`
- `--category "..."`
- `--tags "a,b,c"`
- `--cover "/covers/new.jpg"`
- `--cover NONE` (remove cover line)
- `--draft true|false`
- `--pinned true|false`
- `--date YYYY-MM-DD`
- `--updated YYYY-MM-DD`

Dry-run:

```bash
npm run edit:post -- --slug hello-world --touch yes --dry-run
```

## 3. Why TOC/Search/Categories/Tags/Archives update automatically

### TOC

- Runtime TOC is generated from headings in the post content (`h2`, `h3`).
- File: `src/scripts/blog/toc.ts`

### Search

- Build-time endpoint `src/pages/search-index.json.ts` indexes all non-draft posts.
- Runtime UI reads that index.
- File: `src/scripts/blog/search.ts`

### Categories

- Pages read `post.data.category` from collection and regroup on each build/dev refresh.
- Files:
  - `src/pages/categories/index.astro`
  - `src/pages/categories/[category].astro`

### Tags

- Pages read `post.data.tags` from collection and regroup on each build/dev refresh.
- Files:
  - `src/pages/tags/index.astro`
  - `src/pages/tags/[tag].astro`

### Archives

- Page groups posts by date from collection.
- File: `src/pages/archives.astro`

## 4. Author checklist before publish

1. Set required frontmatter fields (`title`, `description`, `date`).
2. Keep `draft: true` while writing.
3. Add `updated` when editing old posts.
4. Use `##`/`###` headings if you want TOC sections.
5. Verify cover/image paths exist under `public/`.
6. Run:

```bash
npm run build
```

7. Set `draft: false` only when ready to publish.
