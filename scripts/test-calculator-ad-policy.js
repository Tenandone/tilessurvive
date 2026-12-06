'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {parseHTML} = require('linkedom');
const Ads = require('./install-adsense');
const Reader = require('./build-reader-quality');
const locales = require('../data/i18n/locales.json').locales.map(x => x.code);
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const routes = new Set([...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => new URL(m[1]).pathname));
const regularExclusions = ['about','affiliate-disclosure','contact','privacy','terms','top-up','guides/discount-topup','guides/discount-topup-promotion'];
const calculators = [
  'tools/speedup-calculator','tools/event-helper','events','events/calendar','eras/nuclear-age',
  'heroes/alita','heroes/furiosa','heroes/lava','database/pet-system/chompy','database/pet-system/hopper','database/pet-system/snowy'
];
const localized = list => locales.flatMap(code => list.map(slug => '/' + code + '/' + slug + '/'));

test('sitemap has the existing 169 non-ad pages plus the localized calculator screens, and no accidental exclusions', () => {
  const existing = new Set(['/tiktok-live-match/', ...localized(regularExclusions)]);
  assert.equal(existing.size, 169);
  const expected = new Set([...existing, ...localized(calculators)]);
  const missing = new Set();
  for (const route of routes) {
    const file = route.slice(1) + 'index.html', html = read(file);
    const occurrences = html.split(Ads.SNIPPET).length - 1;
    if (!occurrences) missing.add(route);
    assert.equal(occurrences, expected.has(route) ? 0 : 1, route);
    assert.equal(Ads.excludedPage(html, file), expected.has(route), file);
    if (expected.has(route)) assert.doesNotMatch(html, /adsbygoogle|data-ad-slot/i, route);
  }
  assert.deepEqual(missing, expected);
});

test('new calculator forms or action buttons must be reviewed before publication, including aliases outside the sitemap', () => {
  const aliases = [], redirects = [];
  const interactive = new Set();
  for (const full of Ads.htmlFiles()) {
    const file = path.relative(root, full).replaceAll('\\','/'), html = read(file);
    if (/^[a-z-]+\/event-helper\/index\.html$/.test(file)) aliases.push(file);
    if (/^[a-z-]+\/calculators\/index\.html$/.test(file)) redirects.push(file);
    if (!/<button\b[^>]*(?:submit|calculat|onclick=["']calc\(|data-(?:power|speed)-button)/i.test(html)) continue;
    const doc = parseHTML(html).document;
    const action = [...doc.querySelectorAll('button')].some(button => {
      if (/calculat|onclick=["']calc\(|data-(?:power|speed)-button/i.test(button.outerHTML.split('>')[0])) return true;
      const form = button.closest('form');
      return button.getAttribute('type') === 'submit' && form && !form.closest('dialog') &&
        form.querySelector('input[type="number"],input[type="datetime-local"],select');
    });
    if (!action) continue;
    interactive.add(file);
    assert.equal(Ads.calculatorPage(html, file), true, file);
    assert.doesNotMatch(html, /adsbygoogle|data-ad-slot/i, file);
  }
  assert.deepEqual(interactive, new Set(['makeup/vipcalc.html', ...localized(calculators).map(r => r.slice(1)+'index.html')]));
  assert.equal(aliases.length, 6);
  assert.equal(redirects.length, 6);
  for (const file of [...aliases, ...redirects]) {
    assert.equal(Ads.calculatorPage(read(file), file), true, file);
    assert.doesNotMatch(read(file), /adsbygoogle|data-ad-slot/i, file);
  }
});

test('reader release and installer remove only the official loader from calculator HTML and never add it back', () => {
  for (const route of localized(calculators)) {
    const file = route.slice(1) + 'index.html', html = read(file);
    const incoming = html.replace('</head>', Ads.SNIPPET + '</head>');
    const code = route.split('/')[1];
    assert.equal(Ads.project(incoming, file.replaceAll('/','\\')), html, file);
    assert.equal(Reader.project(incoming, code, route), html, route);
    assert.equal(Ads.project(html, file), html, file);
  }
  const widget = '<html><head>' + Ads.SNIPPET + '</head><body><button data-xssr-calculate></button></body></html>';
  assert.equal(Ads.project(widget, 'de/new-page/index.html'), widget.replace(Ads.SNIPPET, ''));
  assert.throws(() => Ads.project(widget.replace(Ads.PUBLISHER,'ca-pub-other'), 'de/new-page/index.html'), /publisher/);
});
