import { getCollection } from 'astro:content';

export const prerender = true;

type SearchIndexItem = {
  id: string;
  url: string;
  title: string;
  description: string;
  content: string;
  category: string;
  tags: string[];
  date: string;
  updated: string;
};

const toPlainText = (source: string): string =>
  source
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/!\[[^\]]*]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)]\([^)]*\)/g, ' $1 ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#>*_\-()[\]{}|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export async function GET() {
  const posts = (await getCollection('posts', ({ data }) => !data.draft)).sort((a, b) => {
    const at = (a.data.updated ?? a.data.date).getTime();
    const bt = (b.data.updated ?? b.data.date).getTime();
    return bt - at;
  });

  const payload: SearchIndexItem[] = posts.map((post) => {
    const plainBody = toPlainText(post.body ?? '').slice(0, 2400);
    return {
      id: post.id,
      url: `/posts/${post.id}/`,
      title: post.data.title,
      description: post.data.description,
      content: plainBody,
      category: post.data.category ?? '',
      tags: post.data.tags ?? [],
      date: post.data.date.toISOString(),
      updated: (post.data.updated ?? post.data.date).toISOString(),
    };
  });

  return new Response(JSON.stringify(payload), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=300',
    },
  });
}
