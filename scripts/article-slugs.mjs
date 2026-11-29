const legacyArticles = ['ocean-readable', 'writable-brain', 'hidden-cost-intelligence', 'body-as-data'];

export function articleSlugs(publication) {
  const pages = legacyArticles.filter(slug => publication.pages.includes(slug + '.html'));
  return new Set([...pages, ...publication.articles.filter(article => article.status === 'published').map(article => article.slug)]);
}
