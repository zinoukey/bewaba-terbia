export interface SeoConfig {
  title: string;
  description: string;
  canonicalPath?: string;
  ogType?: 'website' | 'product' | 'article';
  noIndex?: boolean;
  structuredData?: Record<string, unknown>;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function applySeoMetadata(config: SeoConfig) {
  document.title = config.title;
  upsertMeta('name', 'description', config.description);
  upsertMeta('property', 'og:title', config.title);
  upsertMeta('property', 'og:description', config.description);
  upsertMeta('property', 'og:type', config.ogType ?? 'website');
  upsertMeta('name', 'twitter:title', config.title);
  upsertMeta('name', 'twitter:description', config.description);

  const canonicalUrl = `${window.location.origin}${config.canonicalPath ?? window.location.pathname}`;
  upsertMeta('property', 'og:url', canonicalUrl);

  let canonicalLink = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!canonicalLink) {
    canonicalLink = document.createElement('link');
    canonicalLink.setAttribute('rel', 'canonical');
    document.head.appendChild(canonicalLink);
  }
  canonicalLink.setAttribute('href', canonicalUrl);

  upsertMeta('name', 'robots', config.noIndex ? 'noindex, nofollow' : 'index, follow');

  const existingLd = document.getElementById('bewaba-json-ld');
  if (existingLd) existingLd.remove();

  if (config.structuredData) {
    const script = document.createElement('script');
    script.id = 'bewaba-json-ld';
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(config.structuredData);
    document.head.appendChild(script);
  }
}
