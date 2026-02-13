import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import expressiveCode from 'astro-expressive-code';
import { pluginCollapsibleSections } from '@expressive-code/plugin-collapsible-sections';
import rehypeSlug from 'rehype-slug';
import rehypeAutolinkHeadings from 'rehype-autolink-headings';

export default defineConfig({
  site: 'https://example.com',
  srcDir: 'src',
  trailingSlash: 'ignore',
  integrations: [
    expressiveCode({
      themes: ['github-dark'],
      plugins: [pluginCollapsibleSections()]
    }),
    mdx()
  ],
  markdown: {
    syntaxHighlight: false,
    gfm: true,
    rehypePlugins: [
      rehypeSlug,
      [rehypeAutolinkHeadings, { behavior: 'append' }]
    ]
  }
});
