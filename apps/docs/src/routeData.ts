import { defineRouteMiddleware } from '@astrojs/starlight/route-data';
import site from '../../../site.json' with { type: 'json' };

const plain = (s: string) =>
  s
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

// Questions are the h3s under "## Questions"; answers are the paragraphs below them.
function faq(body: string) {
  const out: { q: string; a: string }[] = [];
  const section = body.split(/^## Questions$/m)[1]?.split(/^## /m)[0] ?? '';
  for (const block of section.split(/^### /m).slice(1)) {
    const [q = '', ...rest] = block.split('\n');
    out.push({ q: plain(q), a: plain(rest.join(' ')) });
  }
  return out;
}

const jsonLd = (data: object) => ({
  tag: 'script' as const,
  attrs: { type: 'application/ld+json' },
  content: JSON.stringify(data),
});

export const onRequest = defineRouteMiddleware(({ locals }) => {
  const route = locals.starlightRoute;
  const slug = route.id.replace(/\/?index$/, '');
  if (slug === '404') return;
  const url = `${site.url}${slug}/`;
  const section = slug.startsWith('plugins') ? 'Plugins' : 'Docs';
  const crumbs = [
    ['DevPul', site.url],
    [section, `${site.url}${section.toLowerCase()}/`],
    [route.entry.data.title, url],
  ].filter(([, item], i, all) => i === 0 || item !== all[i - 1]?.[1]);
  route.head.push(
    jsonLd({
      '@context': 'https://schema.org',
      '@type': 'TechArticle',
      headline: route.entry.data.title,
      description: route.entry.data.description,
      url,
      inLanguage: 'en',
      isPartOf: { '@type': 'WebSite', name: 'DevPul', url: site.url },
    }),
    jsonLd({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map(([name, item], i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name,
        item,
      })),
    }),
  );
  const questions = faq(route.entry.body ?? '');
  if (!questions.length) return;
  route.head.push(
    jsonLd({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: questions.map(({ q, a }) => ({
        '@type': 'Question',
        name: q,
        acceptedAnswer: { '@type': 'Answer', text: a },
      })),
    }),
  );
});
