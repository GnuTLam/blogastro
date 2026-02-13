import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://example.com',
  srcDir: 'src',
  trailingSlash: 'ignore',
  markdown: {
    syntaxHighlight: {
      type: 'shiki',
      excludeLangs: ['mermaid', 'math']
    },
    shikiConfig: { theme: 'github-dark' },
    gfm: true
  }
});
