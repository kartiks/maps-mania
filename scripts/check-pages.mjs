#!/usr/bin/env node
/**
 * Checks the pages that scripts/build-pages.mjs wrote, the way a search engine reads them:
 * each has one heading, a title and description no other page has, its own address as the
 * canonical one, and links that lead somewhere; and sitemap.xml lists every page.
 *
 *   node scripts/build-pages.mjs && node scripts/check-pages.mjs
 */
import { existsSync, readdirSync } from 'node:fs';
import { SITE, read, root } from './app-config.mjs';

const errors = [], err = m => errors.push(m);
const pages = ['/'];
for (const dir of ['/map/', '/india/', '/country/', '/state/']) {
  const base = new URL('.' + dir, root);
  if (!existsSync(base)) { err(`${dir} is missing: run node scripts/build-pages.mjs first`); continue; }
  if (existsSync(new URL('index.html', base))) pages.push(dir);
  for (const e of readdirSync(base, { withFileTypes: true })) if (e.isDirectory()) pages.push(`${dir}${e.name}/`);
}
const only = (path, html, what, re) => {
  const found = [...html.matchAll(re)].map(m => m[1].trim());
  if (found.length !== 1 || !found[0]) err(`${path}: expected one ${what}, found ${found.length}`);
  return found[0];
};
const seen = { title: new Map(), description: new Map() }, linked = new Set(['/']), onList = new Set(), targets = new Map();
for (const path of pages) {
  const html = read(`.${path}index.html`);
  for (const [what, re] of [['title', /<title>([^<]*)<\/title>/g], ['description', /<meta name="description" content="([^"]*)">/g]]) {
    const text = only(path, html, what, re), other = seen[what].get(text);
    if (other) err(`${path}: same ${what} as ${other}`);
    seen[what].set(text, path);
  }
  only(path, html, 'h1', /<h1[^>]*>([\s\S]*?)<\/h1>/g);
  if (only(path, html, 'canonical address', /<link rel="canonical" href="([^"]*)">/g) !== SITE + path) err(`${path}: canonical address is not its own`);
  if (/^\/(map|india)\/./.test(path) && !/<tbody id="tableBody"><tr>/.test(html)) err(`${path}: its table is empty`);
  if (/noindex/i.test(html)) err(`${path}: asks search engines to leave it out`);
  for (const [, url] of html.matchAll(/ (?:href|src)="(\/[^"?#]*)/g)) {
    if (!targets.has(url)) targets.set(url, path);
    if (url.endsWith('/')) linked.add(url); else if (!/\.\w+$/.test(url)) err(`${path}: links to ${url} without the closing slash, which redirects`);
    if (path === '/map/' || path === '/india/') onList.add(url);
  }
}
for (const [url, from] of targets) {
  if (url.startsWith('/_vercel/')) continue; // served by Vercel itself
  if (!existsSync(new URL('.' + decodeURI(url) + (url.endsWith('/') ? 'index.html' : ''), root))) err(`${from}: links to ${url}, which doesn't exist`);
}
for (const path of pages) {
  if (!linked.has(path)) err(`${path}: no page links to it`);
  if (/^\/(map|india)\/./.test(path) && !onList.has(path)) err(`${path}: missing from the list of maps`);
}

const listed = [...read('sitemap.xml').matchAll(/<loc>([^<]*)<\/loc>/g)].map(m => m[1]), own = new Set(pages.map(p => SITE + p));
for (const url of own) if (!listed.includes(url)) err(`sitemap.xml: ${url} is missing`);
if (new Set(listed).size !== listed.length) err('sitemap.xml: lists a page twice');
for (const url of listed) if (!own.has(url)) err(`sitemap.xml: ${url} has no page`);
const robots = read('robots.txt');
if (!robots.includes(`Sitemap: ${SITE}/sitemap.xml`)) err('robots.txt: does not name the sitemap');
if (/^\s*Disallow:\s*\S/im.test(robots)) err('robots.txt: keeps search engines out of some pages');

if (errors.length) { console.error(errors.slice(0, 40).map(e => `✗ ${e}`).join('\n') + `\n${errors.length} problem(s)`); process.exit(1); }
console.log(`OK — ${pages.length} pages checked: headings, titles, descriptions, addresses, links and sitemap.`);
