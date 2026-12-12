'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {parseHTML} = require('linkedom');
const {locales} = require('../data/i18n/locales.json');
const R = require('./build-reader-quality');
const revisions = require('./sitemap-revisions');
const read = file => fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const origin = 'https://tilessurvive.net';
const xml = read('sitemap.xml');

test('reviewed dates do not leak to new, future, alias, or unrelated pages', () => {
  assert.equal(revisions.projectSitemap(xml),xml);
  for (const {code} of locales) {
    for (const slug of ['heroes/gale','heroes/mitch','heroes/vulcan','seasons','seasons/golden-voyage']) {
      const url = origin + '/' + code + '/' + slug + '/';
      assert(xml.includes('<loc>'+url+'</loc><lastmod>2026-12-13</lastmod>'),url);
    }
  }
  for (const route of ['/en/heroes/new/','/ko/search/','/en/heroes/tarzan/','/ko/heroes/tazan/']) {
    const sample = '<url><loc>'+origin+route+'</loc></url>';
    assert.equal(revisions.projectSitemap(sample),sample);
  }
  const future = '<url><loc>'+origin+'/ja/heroes/gale/</loc><lastmod>2027-01-02</lastmod></url>';
  assert.equal(revisions.projectSitemap(future),future);
});

test('historical season requests have an exact JS-free destination outside the sitemap', () => {
  assert.equal(read(R.retiredSeason),R.seasonRedirect());
  const doc = parseHTML(read(R.retiredSeason)).document;
  const target = '/zh-tw/seasons/season-1/';
  assert.equal(doc.querySelector('[http-equiv="refresh"]').content,'0; url='+target);
  assert.equal(doc.querySelector('a').getAttribute('href'),target);
  assert.equal(doc.querySelector('link[rel="canonical"]').href,origin+target);
  assert(!xml.includes('season-1-wave-of-fury/'));
  assert(xml.includes('<loc>'+origin+target+'</loc>'));
});

test('the 21 season hubs and preparation guides expose PC milestones and working destinations', () => {
  const goals = require('../data/festival-266.json').goals;
  for (const {code} of locales) {
    const href = '/'+code+'/seasons/golden-voyage/';
    const hub = parseHTML(read(code+'/seasons/index.html')).document;
    const card = hub.querySelector('.season-grid [data-season="5"]');
    assert.equal(hub.querySelectorAll('.season-grid .season-card').length,5);
    assert.equal(card.querySelector('a.season-link').getAttribute('href'),href);
    const name = require('../data/festival-266/'+code+'.json').items[315][0];
    assert.equal(card.querySelector('h3').textContent,name);
    assert.equal(card.querySelector('.season-thumb').getAttribute('aria-label'),name);
    assert.equal(card.querySelector('img').getAttribute('src'),require('../data/festival-266.json').items[315].image);
    assert(read(code+'/guides/season-preparation/index.html').includes(name));
    assert(!card.closest('[hidden],.visually-hidden-seo'));
    const fmt = new Intl.NumberFormat(code);
    for (const kind of [1,2]) {
      const points = goals.filter(([k])=>k===kind).map(([,p])=>p);
      assert(card.textContent.includes(fmt.format(Math.min(...points))+'–'+fmt.format(Math.max(...points))));
    }
    assert(read(code+'/guides/season-preparation/index.html').includes('href="'+href+'"'));
    const gear = parseHTML(read(code+'/database/exclusive-gear/index.html')).document;
    assert.equal(gear.querySelector('.ts3-breadcrumb a[href="/'+code+'/database/"]').getAttribute('href'),'/'+code+'/database/');
    const items = read(code+'/database/items/index.html');
    assert(require('./build-v6-system').validateOwnership(items,code,'/'+code+'/database/items/'));
    for (const id of ['game-update-gear','game-updates-heading']) {
      assert.equal(gear.querySelectorAll('#'+id).length,1,code+' '+id);
      assert(!gear.getElementById(id).hasAttribute('data-gear266-legacy-anchor'));
    }
  }
});

test('PC pages have native breadcrumbs, specific metadata and a reachable local parent', () => {
  for (const {code} of locales) for (const entry of require('./pc-routes').approved) {
    const route = code+'/'+entry.path;
    const d = parseHTML(read(route+'index.html')).document;
    const nav = d.querySelector('main .ts3-breadcrumb');
    assert(nav,route);
    const links = [...nav.querySelectorAll('a')].map(n=>n.getAttribute('href'));
    assert.equal(links[0],'/'+code+'/');
    assert.equal(links.length,2);
    assert(links[1].startsWith('/'+code+'/'));
    assert(read(links[1].slice(1)+'index.html').includes('href="/'+route),route);
    if (entry.owner==='scripts/build-companions-266.js') {
      assert(d.title.includes(d.querySelector('main h1').textContent));
      assert(d.title.includes(require('./build-companions-266').ui(code).skills));
      assert(!/[\r\n]/.test(d.querySelector('meta[name="description"]').content));
    }
  }
});

test('retired slugs cannot reappear in the sharing URLs of canonical articles', () => {
  const slugs=['database/legend-gear-star/','seasons/season-1/','seasons/season-2/','seasons/season-3/','heroes/tazan/'];
  for (const {code} of locales) for (const slug of slugs) {
    const route=code+'/'+slug;
    if(!xml.includes('<loc>'+origin+'/'+route+'</loc>'))continue;
    const d=parseHTML(read(route+'index.html').split('</head>')[0]+'</head></html>').document;
    assert.equal(d.querySelector('meta[property="og:url"]').content,origin+'/'+route);
  }
});
