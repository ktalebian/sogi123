import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { load } from "cheerio";

export const ARCHIVE_ORIGIN = "https://sogi123archive.org";
const originalOrigin = "https://www.sogieducation.org";
const originals = fileURLToPath(new URL("../preservation/original-html/", import.meta.url));
const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const groups = ["page", "post", "question", "resource"];
const alternateLanguages = { en: "en-CA", fr: "fr-CA" };

function sourcePath(href) {
  const url = new URL(href);
  if (url.origin !== originalOrigin || url.search || url.hash) {
    throw new Error(`Unexpected source page URL ${href}`);
  }
  return url.pathname.split("/").map(part => encodeURIComponent(decodeURIComponent(part))).join("/");
}

// Original snapshots are named for the SHA-256 of the requested URL. Only the
// exact canonical request is used, since legacy aliases can have identical HTML.
export function getSeoInventory() {
  const pages = new Map();
  for (const name of readdirSync(originals)) {
    if (!name.endsWith(".html")) continue;
    const $ = load(readFileSync(join(originals, name), "utf8"));
    const canonical = $('link[rel="canonical"]').attr("href");
    if (!canonical) continue;
    const body = $("body");
    const group = groups.find(type => body.hasClass(type === "page" ? type : `single-${type}`));
    if (!group) continue;

    const path = sourcePath(canonical);
    // The preservation snapshots retain the fundraising pages removed from the public archive.
    if (path === "/donate/" || path === "/faites-un-don/") continue;
    const digest = createHash("sha256").update(originalOrigin + path).digest("hex");
    if (name !== digest + ".html") continue;
    if (!existsSync(join(dist, decodeURIComponent(path), "index.html"))) {
      throw new Error(`Archived page is missing for ${path}`);
    }
    const language = $("html").attr("lang");
    if (!Object.values(alternateLanguages).includes(language)) {
      throw new Error(`Unknown language on ${path}: ${language}`);
    }
    const alternates = {};
    for (const el of $('link[rel="alternate"][hreflang]').toArray()) {
      const key = alternateLanguages[$(el).attr("hreflang")];
      if (!key) throw new Error(`Unknown language alternate on ${path}`);
      alternates[key] = sourcePath($(el).attr("href"));
    }
    if (Object.keys(alternates).length) alternates["x-default"] = alternates["en-CA"];
    pages.set(path, { path, group, language, alternates });
  }

  for (const { path, language, alternates } of pages.values()) {
    if (!Object.keys(alternates).length) continue;
    if (alternates[language] !== path || !alternates["en-CA"] || !alternates["fr-CA"]) {
      throw new Error(`Incomplete language pair on ${path}`);
    }
    for (const [lang, target] of Object.entries(alternates)) {
      if (lang === "x-default") continue;
      const other = pages.get(target);
      if (other?.language !== lang || other.alternates[language] !== path) {
        throw new Error(`Missing reciprocal ${lang} alternate between ${path} and ${target}`);
      }
    }
  }
  if (!pages.has("/") || !pages.has("/fr-home/")) throw new Error("Missing archive home page");
  return new Map([...pages].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
}

const xml = '<?xml version="1.0" encoding="UTF-8"?>';
const sitemapNs = "http://www.sitemaps.org/schemas/sitemap/0.9";

function getPdfInventory() {
  const byDigest = new Map();
  // WordPress paths contain YYYY/MM. Processing them in ascending order
  // keeps the newest upload of identical bytes, independent of file mtimes.
  const files = readdirSync(dist, { recursive: true }).filter(file => /\.pdf$/i.test(file)).sort();
  for (const file of files) {
    const digest = createHash("sha256").update(readFileSync(join(dist, file))).digest("hex");
    // Several mirrored lesson plans use literal plus signs in their links.
    const path = "/" + file.split(sep).map(part => encodeURIComponent(part).replaceAll("%2B", "+")).join("/");
    byDigest.set(digest, path);
  }
  return [...byDigest.values()].sort().map(path => ({ path, alternates: {} }));
}

function formatUrlSet(pages) {
  const lines = [xml, `<urlset xmlns="${sitemapNs}" xmlns:xhtml="http://www.w3.org/1999/xhtml">`];
  for (const { path, alternates } of pages) {
    lines.push("  <url>", `    <loc>${ARCHIVE_ORIGIN}${path}</loc>`);
    for (const [lang, target] of Object.entries(alternates)) {
      lines.push(`    <xhtml:link rel="alternate" hreflang="${lang}" href="${ARCHIVE_ORIGIN}${target}" />`);
    }
    lines.push("  </url>");
  }
  return [...lines, "</urlset>", ""].join("\n");
}

function formatIndex(types) {
  return [
    xml,
    `<sitemapindex xmlns="${sitemapNs}">`,
    ...types.map(type => `  <sitemap><loc>${ARCHIVE_ORIGIN}/${type}-sitemap.xml</loc></sitemap>`),
    "</sitemapindex>",
    "",
  ].join("\n");
}

export function writeCrawlFiles(inventory, { check = false } = {}) {
  const pages = [...inventory.values()];
  const pdfs = getPdfInventory();
  const files = new Map([
    ["sitemap.xml", formatUrlSet([...pages, ...pdfs])],
    ["sitemap_index.xml", formatIndex([...groups, "pdf"])],
    ["pdf-sitemap.xml", formatUrlSet(pdfs)],
    ["robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${ARCHIVE_ORIGIN}/sitemap.xml\n`],
  ]);
  for (const group of groups) {
    files.set(`${group}-sitemap.xml`, formatUrlSet(pages.filter(page => page.group === group)));
  }
  // Keep the original WordPress sitemap URLs useful without indexing aliases
  // or duplicate category and author listings.
  const legacy = {
    author: "post",
    category: "post",
    "grade-level": "resource",
    "question-category": "question",
    region: "resource",
    "resource-language": "resource",
    "resource-type": "resource",
  };
  for (const [oldName, group] of Object.entries(legacy)) {
    files.set(`${oldName}-sitemap.xml`, formatIndex([group]));
  }
  for (const [name, content] of files) {
    const file = join(dist, name);
    if (existsSync(file) && readFileSync(file, "utf8") === content) continue;
    if (check) throw new Error(`Stale or missing crawl file: dist/${name}`);
    writeFileSync(file, content);
  }
  return pdfs.length;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const pages = getSeoInventory();
  const pdfCount = writeCrawlFiles(pages, { check: process.argv.includes("--check") });
  console.log(`Verified sitemap inventory for ${pages.size} pages and ${pdfCount} distinct PDFs.`);
}
