import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { Category, Tool } from '../models/tool.model';

const SITE_URL = 'https://www.utilitymega.com';

interface MetaOptions {
  title: string;
  description: string;
  url: string;
  image?: string;
  robots?: string;
}

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly document = inject(DOCUMENT);
  private readonly meta = inject(Meta);
  private readonly title = inject(Title);
  private readonly defaultImage = `${SITE_URL}/assets/og-default.png`;

  updateMeta(opts: MetaOptions): void {
    const image = opts.image ?? this.defaultImage;

    this.title.setTitle(opts.title);
    this.meta.updateTag({ name: 'description', content: opts.description });
    this.meta.updateTag({
      name: 'robots',
      content: opts.robots ?? 'index, follow, max-image-preview:large',
    });

    this.meta.updateTag({ property: 'og:title', content: opts.title });
    this.meta.updateTag({ property: 'og:description', content: opts.description });
    this.meta.updateTag({ property: 'og:url', content: this.canonicalUrl(opts.url) });
    this.meta.updateTag({ property: 'og:image', content: image });
    this.meta.updateTag({ property: 'og:type', content: 'website' });
    this.meta.updateTag({ property: 'og:site_name', content: 'UtilityMega' });

    this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
    this.meta.updateTag({ name: 'twitter:title', content: opts.title });
    this.meta.updateTag({ name: 'twitter:description', content: opts.description });
    this.meta.updateTag({ name: 'twitter:image', content: image });

    this.setCanonical(opts.url);
  }

  setHomeMeta(): void {
    this.updateMeta({
      title: 'UtilityMega – 100+ Free Online Tools & Calculators',
      description:
        'Explore 100+ free online calculators, image tools, developer utilities, SEO tools and converters. Get fast, private results with no account or download.',
      url: SITE_URL,
    });

    this.injectJsonLd(
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'UtilityMega',
        url: SITE_URL,
        potentialAction: {
          '@type': 'SearchAction',
          target: `${SITE_URL}/search?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
      'website-schema'
    );
    this.removeJsonLd('faq-schema');
    this.removeJsonLd('json-ld');
  }

  setCategoryMeta(cat: Category): void {
    this.updateMeta({
      title: cat.seoTitle,
      description: cat.metaDescription,
      url: cat.canonicalUrl,
    });
    this.injectJsonLd(cat.jsonLd, 'json-ld');
    this.removeJsonLd('faq-schema');
  }

  setToolMeta(tool: Tool): void {
    this.updateMeta({
      title: tool.seoTitle,
      description: tool.metaDescription,
      url: tool.canonicalUrl,
    });

    this.injectJsonLd(tool.jsonLd, 'json-ld');
    if (tool.faqSchema) {
      this.injectJsonLd(tool.faqSchema, 'faq-schema');
    } else {
      this.removeJsonLd('faq-schema');
    }
  }

  setSearchMeta(query?: string): void {
    const cleanQuery = query?.trim();
    const title = cleanQuery
      ? `${cleanQuery} - Search Tools | UtilityMega`
      : 'Search Tools | UtilityMega';
    const description = cleanQuery
      ? `Find "${cleanQuery}" and related utilities on UtilityMega. Search 100+ free online tools.`
      : 'Search 100+ free online calculators, converters, generators, image tools and developer utilities.';

    this.updateMeta({
      title,
      description,
      // Search result URLs are user-generated and should not create indexable duplicate pages.
      url: `${SITE_URL}/search`,
      robots: 'noindex, follow',
    });
    this.removeJsonLd('json-ld');
    this.removeJsonLd('faq-schema');
  }

  setNotFoundMeta(title: string, description: string): void {
    this.title.setTitle(title);
    this.meta.updateTag({ name: 'description', content: description });
    this.meta.updateTag({ name: 'robots', content: 'noindex, follow' });
    this.document.head.querySelector('link[rel="canonical"]')?.remove();
    this.removeJsonLd('json-ld');
    this.removeJsonLd('faq-schema');
  }

  private canonicalUrl(url: string): string {
    const canonical = new URL(url, SITE_URL);
    canonical.protocol = 'https:';
    if (canonical.hostname.toLowerCase() === 'utilitymega.com') {
      canonical.hostname = 'www.utilitymega.com';
    }
    canonical.search = '';
    canonical.hash = '';
    return canonical.toString();
  }

  private setCanonical(url: string): void {
    const href = this.canonicalUrl(url);
    let link = this.document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');

    if (!link) {
      link = this.document.createElement('link');
      link.setAttribute('rel', 'canonical');
      this.document.head.appendChild(link);
    }

    link.setAttribute('href', href);
  }

  private injectJsonLd(data: object, id: string): void {
    let script = this.document.getElementById(id) as HTMLScriptElement | null;
    if (!script) {
      script = this.document.createElement('script');
      script.id = id;
      script.type = 'application/ld+json';
      this.document.head.appendChild(script);
    }

    script.textContent = JSON.stringify(data);
  }

  private removeJsonLd(id: string): void {
    this.document.getElementById(id)?.remove();
  }
}
