import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://example.com',
  srcDir: 'src',
  trailingSlash: 'ignore',
  markdown: {
    syntaxHighlight: 'shiki',           // hoặc 'prism' | false
    shikiConfig: { theme: 'github-dark' },
    gfm: true,                          // bảng, task list, ...
    // rehypePlugins: [...],            // nếu cần (vd. Mermaid)
    // remarkPlugins: [...],
  },
});