// Runs after `vite build`. Renders the landing page to HTML and writes it, plus JSON-LD
// structured data, into build/index.html. Crawlers that don't run JavaScript (most AI
// crawlers) then see the real page instead of an empty <div id="root">.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ssrDir = path.join(root, 'build-ssr');
const indexPath = path.join(root, 'build', 'index.html');

const { render, FAQ, SITE_URL } = await import(pathToFileURL(path.join(ssrDir, 'entry-server.js')).href);

let html = fs.readFileSync(indexPath, 'utf8');
const description = html.match(/<meta\s+name="description"\s+content="([^"]+)"/)?.[1];

const structuredData = [
  {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'VinSpin',
    url: SITE_URL,
    description,
    image: `${SITE_URL}og-image.png`,
    applicationCategory: 'MultimediaApplication',
    operatingSystem: 'Any (runs in a web browser)',
    browserRequirements: 'Requires JavaScript. Video export works best in Chrome or Safari.',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'GBP' },
  },
  {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  },
];

// `<` is escaped so text can never close the script element early.
const jsonLd = `<script type="application/ld+json">${JSON.stringify(structuredData).replace(/</g, '\\u003c')}</script>`;

function replaceOnce(placeholder, value) {
  if (!html.includes(placeholder)) throw new Error(`prerender: ${placeholder} not found in build/index.html`);
  html = html.replace(placeholder, () => value);
}

replaceOnce('<!--app-head-->', jsonLd);
replaceOnce('<!--app-html-->', render());

fs.writeFileSync(indexPath, html);
fs.rmSync(ssrDir, { recursive: true, force: true });
console.log('prerender: wrote landing page and structured data to build/index.html');
