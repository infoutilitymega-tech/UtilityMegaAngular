#!/usr/bin/env node
/**
 * Validate and normalize metadata for all category and tool landing pages.
 * Run: node scripts/seo-generator.js
 */
const fs = require('node:fs');
const path = require('node:path');

const DATA_FILE = path.join(__dirname, '../src/assets/data/tools.json');
const TITLE_LIMIT = 60;
const DESCRIPTION_LIMIT = 160;

function clean(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function truncateAtWord(value, max) {
  const text = clean(value);
  if (text.length <= max) return text;
  const candidate = text.slice(0, max + 1);
  const boundary = candidate.lastIndexOf(' ');
  return (boundary > Math.floor(max * 0.55) ? candidate.slice(0, boundary) : text.slice(0, max))
    .trim()
    .replace(/[,:;–—-]+$/, '');
}

function generateSeoTitle(tool) {
  const prefix = 'Free ';
  const suffix = ' | UtilityMega';
  return prefix + truncateAtWord(tool.name, TITLE_LIMIT - prefix.length - suffix.length) + suffix;
}

function generateMetaDescription(tool) {
  const prefix = `Free ${clean(tool.name)} online. `;
  const suffix = ' No signup required.';
  const source = clean(tool.shortDescription) || 'Get fast results with this simple online utility.';
  return prefix + truncateAtWord(source.replace(/[.!?]+$/, ''), DESCRIPTION_LIMIT - prefix.length - suffix.length) + suffix;
}

function generateKeywords(tool) {
  const existing = Array.isArray(tool.keywords) ? tool.keywords : [];
  const name = clean(tool.name).toLowerCase();
  const category = clean(tool.categoryName).toLowerCase();
  return [...new Set([
    ...existing,
    name,
    `free ${name}`,
    `online ${name}`,
    `${name} tool`,
    `${category} tools`,
    `free online ${category}`,
    `${name} no login`,
  ])].slice(0, 12);
}

function normalize(item, type) {
  const issues = [];
  if (!clean(item.seoTitle) || item.seoTitle.length > TITLE_LIMIT) {
    item.seoTitle = type === 'tool'
      ? generateSeoTitle(item)
      : truncateAtWord(`Free ${clean(item.name)} Tools | UtilityMega`, TITLE_LIMIT);
    issues.push('title');
  }
  if (!clean(item.metaDescription) || item.metaDescription.length > DESCRIPTION_LIMIT) {
    if (type === 'tool') {
      item.metaDescription = generateMetaDescription(item);
    } else {
      const prefix = `Explore free online ${clean(item.name).toLowerCase()}. `;
      const suffix = ' No signup required.';
      item.metaDescription = prefix + truncateAtWord(
        clean(item.shortDescription) || clean(item.description),
        DESCRIPTION_LIMIT - prefix.length - suffix.length
      ) + suffix;
    }
    issues.push('description');
  }
  if (item.jsonLd && typeof item.jsonLd === 'object') {
    item.jsonLd['@context'] = 'https://schema.org';
  } else if (type === 'tool') {
    item.jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: clean(item.name),
      description: clean(item.metaDescription),
      url: clean(item.canonicalUrl),
    };
    issues.push('schema');
  }

  if (type === 'tool' && (!Array.isArray(item.keywords) || item.keywords.length < 8)) {
    item.keywords = generateKeywords(item);
    issues.push('keywords');
  }

  if (item.seoTitle.length > TITLE_LIMIT || item.metaDescription.length > DESCRIPTION_LIMIT) {
    throw new Error(`Unable to normalize metadata for ${item.slug || item.name}`);
  }
  return issues;
}

const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
let titleFixes = 0;
let descriptionFixes = 0;
let keywordFixes = 0;
let schemaFixes = 0;

for (const category of data.categories || []) {
  for (const issue of normalize(category, 'category')) {
    if (issue === 'title') titleFixes++;
    if (issue === 'description') descriptionFixes++;
  }
}
for (const tool of data.tools || []) {
  for (const issue of normalize(tool, 'tool')) {
    if (issue === 'title') titleFixes++;
    if (issue === 'description') descriptionFixes++;
    if (issue === 'keywords') keywordFixes++;
    if (issue === 'schema') schemaFixes++;
  }
}

fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2) + '\n', 'utf8');
console.log(`SEO metadata normalized. Titles: ${titleFixes}; descriptions: ${descriptionFixes}; keyword sets: ${keywordFixes}; schemas: ${schemaFixes}.`);
console.log(`Checked ${(data.categories || []).length} categories and ${(data.tools || []).length} tools.`);
