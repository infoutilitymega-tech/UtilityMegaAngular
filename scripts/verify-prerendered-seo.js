#!/usr/bin/env node
'use strict';

/**
 * Verify that every configured prerender URL emits route-specific, crawlable HTML.
 * Run after the Angular build: node scripts/verify-prerendered-seo.js
 */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const BROWSER_DIR = path.resolve(
  process.env.PRERENDER_BROWSER_DIR || path.join(ROOT, 'dist/utilitymega/browser')
);
const ROUTES_FILE = path.join(ROOT, 'prerender-routes.txt');
const DATA_FILE = path.join(ROOT, 'src/assets/data/tools.json');
const SITE = 'https://www.utilitymega.com';

function fail(message) {
  console.error('SEO prerender check failed: ' + message);
  process.exitCode = 1;
}

function decodeHtml(value) {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function getAttribute(tag, name) {
  const match = tag.match(new RegExp('\\b' + name + '="([^"]*)"', 'i'));
  return match ? decodeHtml(match[1]) : '';
}

function readMeta(html, name) {
  const tag = html.match(new RegExp(
    '<meta\\b(?=[^>]*\\bname="' + name + '")[^>]*>',
    'i'
  ));
  return tag ? getAttribute(tag[0], 'content') : '';
}

function canonicalize(value) {
  const url = new URL(value, SITE);
  url.protocol = 'https:';
  if (url.hostname.toLowerCase() === 'utilitymega.com') url.hostname = 'www.utilitymega.com';
  url.search = '';
  url.hash = '';
  return url.toString().replace(/\/$/, '') || SITE;
}

function htmlPath(route) {
  const segments = route.split('/').filter(Boolean);
  const candidates = [
    route === '/' ? path.join(BROWSER_DIR, 'index.html') : path.join(BROWSER_DIR, ...segments, 'index.html'),
    path.join(BROWSER_DIR, ...segments) + '.html',
  ];
  return candidates.find(candidate => fs.existsSync(candidate));
}

function plainText(value) {
  return decodeHtml(value
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<!--([\s\S]*?)-->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
  ).trim();
}

function expectedPages(data) {
  const pages = new Map();
  pages.set('/', {
    title: 'UtilityMega – 100+ Free Online Tools & Calculators',
    description: 'Explore 100+ free online calculators, image tools, developer utilities, SEO tools and converters. Get fast, private results with no account or download.',
    canonical: SITE,
    indexable: true,
  });
  pages.set('/search', {
    title: 'Search Tools | UtilityMega',
    description: 'Search 100+ free online calculators, converters, generators, image tools and developer utilities.',
    canonical: SITE + '/search',
    indexable: false,
  });

  const staticPages = [
    ['/about', SITE + '/about'],
    ['/contact', SITE + '/contact'],
    ['/privacy-policy', SITE + '/privacy-policy'],
    ['/terms-of-use', SITE + '/terms-of-use'],
    ['/sitemap', SITE + '/sitemap'],
  ];
  for (const entry of staticPages) {
    pages.set(entry[0], { canonical: entry[1], indexable: true });
  }
  for (const category of data.categories) {
    pages.set('/' + category.slug, {
      title: category.seoTitle,
      description: category.metaDescription,
      canonical: category.canonicalUrl,
      structuredData: category.jsonLd,
      indexable: true,
    });
  }
  for (const tool of data.tools) {
    pages.set('/' + tool.categorySlug + '/' + tool.slug, {
      title: tool.seoTitle,
      description: tool.metaDescription,
      canonical: tool.canonicalUrl,
      structuredData: tool.jsonLd,
      indexable: true,
    });
  }
  return pages;
}

if (!fs.existsSync(BROWSER_DIR)) {
  fail('browser build directory not found: ' + BROWSER_DIR);
  process.exit(1);
}
if (!fs.existsSync(ROUTES_FILE)) {
  fail('prerender route list not found: ' + ROUTES_FILE);
  process.exit(1);
}

const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
const routes = fs.readFileSync(ROUTES_FILE, 'utf8')
  .split(/\r?\n/)
  .map(value => value.trim())
  .filter(Boolean);
const expected = expectedPages(data);
const titleOwners = new Map();
const canonicalOwners = new Map();
let checked = 0;

for (const route of routes) {
  const page = expected.get(route);
  if (!page) {
    fail('route ' + route + ' is not represented in tools.json or static page configuration');
    continue;
  }

  const file = htmlPath(route);
  if (!file) {
    fail('missing prerendered HTML for ' + route);
    continue;
  }

  const html = fs.readFileSync(file, 'utf8');
  const title = plainText((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
  const description = readMeta(html, 'description');
  const robots = readMeta(html, 'robots');
  const canonicalTag = html.match(/<link\b(?=[^>]*\brel="canonical")[^>]*>/i);
  const canonical = canonicalTag ? getAttribute(canonicalTag[0], 'href') : '';
  const headingMatch = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  const heading = headingMatch ? plainText(headingMatch[1]) : '';

  if (!title) fail(route + ': missing server-rendered <title>');
  if (!description) fail(route + ': missing server-rendered meta description');
  if (!canonical) fail(route + ': missing canonical link');
  if (!heading) fail(route + ': missing server-rendered H1');
  if (page.title && title !== page.title) fail(route + ': title mismatch ("' + title + '")');
  if (page.description && description !== page.description) fail(route + ': meta description mismatch');
  if (page.canonical && canonicalize(canonical) !== canonicalize(page.canonical)) {
    fail(route + ': canonical mismatch (' + canonical + ')');
  }
  if (page.structuredData) {
    const schemaTag = html.match(/<script\\b(?=[^>]*\\bid="json-ld")[^>]*>([\\s\\S]*?)<\\/script>/i);
    if (!schemaTag) {
      fail(route + ': missing server-rendered JSON-LD');
    } else {
      try {
        const renderedSchema = JSON.parse(schemaTag[1]);
        if (renderedSchema['@context'] !== 'https://schema.org') {
          fail(route + ': JSON-LD context must be https://schema.org');
        }
        if (renderedSchema.name !== page.structuredData.name) {
          fail(route + ': JSON-LD name does not match page data');
        }
      } catch (error) {
        fail(route + ': invalid JSON-LD (' + error.message + ')');
      }
    }
  }
  if (title.length > 60 && page.indexable) fail(route + ': title exceeds 60 characters (' + title.length + ')');
  if (description.length > 160 && page.indexable) fail(route + ': description exceeds 160 characters (' + description.length + ')');

  if (route === '/search' && !/noindex/i.test(robots)) fail('/search must be noindex');
  if (page.indexable && /noindex/i.test(robots)) fail(route + ': unexpected noindex directive');

  if (page.indexable && title) {
    const key = title.toLowerCase();
    if (titleOwners.has(key)) fail('duplicate indexable title on ' + route + ' and ' + titleOwners.get(key));
    else titleOwners.set(key, route);
  }
  if (canonical) {
    const key = canonicalize(canonical);
    if (canonicalOwners.has(key)) fail('duplicate canonical on ' + route + ' and ' + canonicalOwners.get(key));
    else canonicalOwners.set(key, route);
  }
  checked++;
}

const sitemapPath = path.join(BROWSER_DIR, 'sitemap.xml');
const robotsPath = path.join(BROWSER_DIR, 'robots.txt');
if (!fs.existsSync(sitemapPath)) fail('sitemap.xml is not published in browser output');
if (!fs.existsSync(robotsPath)) fail('robots.txt is not published in browser output');
if (fs.existsSync(sitemapPath)) {
  const xml = fs.readFileSync(sitemapPath, 'utf8');
  if (!xml.includes('http://www.sitemaps.org/schemas/sitemap/0.9')) {
    fail('sitemap.xml has an invalid sitemap namespace');
  }
  for (const route of ['/about', '/contact', '/privacy-policy', '/terms-of-use']) {
    if (!xml.includes(SITE + route)) fail('sitemap.xml is missing ' + route);
  }
  if ((xml.match(/<url>/g) || []).length < data.tools.length + data.categories.length + 5) {
    fail('sitemap.xml contains fewer URLs than expected');
  }
}
if (fs.existsSync(robotsPath)) {
  const robots = fs.readFileSync(robotsPath, 'utf8');
  if (!robots.includes('Sitemap: ' + SITE + '/sitemap.xml')) {
    fail('robots.txt has a missing or inconsistent sitemap URL');
  }
  if (/Disallow:\s*\/\*\.json/i.test(robots)) {
    fail('robots.txt blocks public JSON data required by prerendered pages');
  }
}

if (process.exitCode) {
  console.error('Checked ' + checked + ' routes; fix the failures above before deploying.');
} else {
  console.log('SEO prerender check passed for ' + checked + ' routes (' +
    data.categories.length + ' categories, ' + data.tools.length + ' tools).');
}
