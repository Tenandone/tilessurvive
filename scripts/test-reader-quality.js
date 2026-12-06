'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {parseHTML}=require('linkedom'),Q=require('./build-reader-quality'),Ads=require('./install-adsense');
const locales=require('../data/i18n/locales.json').locales;
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const doc=route=>parseHTML(read(route+'/index.html')).document;
test('search is available in every language and excluded from advertising and indexing',()=>{
 const xml=read('sitemap.xml');
 assert.equal(Q.sitemap(xml),xml);
 for(const {code:l} of locales){
  const file=l+'/search/index.html',html=read(file),d=parseHTML(html).document;
  assert.doesNotMatch(xml,new RegExp('/'+l+'/search/'));
  assert.equal(d.querySelector('meta[name="robots"]').getAttribute('content'),'noindex,follow');
  assert.equal(d.querySelectorAll('main nav.home-section a').length,6);
  assert.equal(d.querySelectorAll('#siteSearchInput').length,1);
  assert.equal(d.querySelectorAll('script[src*="v3-search-core"]').length,1);
  assert.equal(Ads.project(html,file),html);
  assert.equal(Ads.project(html.replace('</head>',Ads.SNIPPET+'</head>'),file),html);
  assert.throws(()=>Ads.project(html.replace('</head>',Ads.SNIPPET.replace(Ads.PUBLISHER,'ca-pub-invalid')+'</head>'),file),/publisher/);
 }
});
test('each TEN guide retains its original tracked primary campaign and localized labeled banner',()=>{
 for(const {code:l} of locales)for(const route of ['discount-topup','discount-topup-promotion']){
  const d=doc(l+'/guides/'+route),links=[...d.querySelectorAll('a[href*="lootbar"]')];
  assert.equal(links.length,2);
  assert(d.querySelector('main .ts3-disclosure a[href="/'+l+'/affiliate-disclosure/"]'));
  assert(d.querySelector('a[data-affiliate-placement="contextual_primary"]'));
  assert(d.querySelector('aside a[data-affiliate-placement^="banner_guides_"]'));
  for(const a of links){
   assert.equal(a.getAttribute('href'),'https://www.lootbar.com/ko/shop/ten/top-up/tiles-survive');
   assert.equal(a.getAttribute('data-affiliate-campaign'),'lootbar');
   assert(a.getAttribute('data-affiliate-variant'));assert.match(a.rel,/sponsored/);
  }
 }
});
test('worked examples retain separate units and exact published numerical checkpoints',()=>{
 const rows=(guide,i)=>[...doc('ko/guides/'+guide).querySelectorAll('#guide-example table')[i].querySelectorAll('tbody tr')].map(n=>[...n.children].map(c=>c.textContent));
 assert.deepEqual(rows('hero-upgrade-plan',0)[1],['10 → 11','90','320']);
 assert.deepEqual(rows('hero-upgrade-plan',1)[0],['1 → 2','5','5']);
 assert.deepEqual(rows('resource-chest-plan',0).map(r=>r[1]),['10,000','10,000','2,000','500']);
 assert.deepEqual(rows('resource-chest-plan',1).map(r=>r[1]),['100,000','100,000','20,000','5,000']);
 assert.equal(rows('daily-progress-plan',0).slice(0,3).reduce((n,r)=>n+Number(r[1]),0),70);
 assert.deepEqual(rows('building-budget',0)[0].slice(2,6),['14,800','14,800','0','0']);
});
test('all 210 guides have accessible static comparisons and working references in their own language',()=>{
 const ids=new Map();
 for(const {code:l} of locales)for(const [guide,plan] of Object.entries(Q.guides)){
  const route=l+'/guides/'+guide+'/',html=read(route+'index.html');
  assert.equal(Q.project(html,l,'/'+route),html);
  const tables=[...parseHTML(html).document.querySelectorAll('#guide-example table')];assert.equal(tables.length,plan.length);
  for(const table of tables){
   assert(table.querySelector('thead th[scope="col"]'));assert(table.querySelector('tbody th[scope="row"]'));
   const url=new URL(table.querySelector('caption a').getAttribute('href'),'https://tilessurvive.net');
   assert(url.pathname.startsWith('/'+l+'/'));const file=url.pathname.slice(1)+'index.html';assert(fs.existsSync(path.join(__dirname,'..',file)));
   if(url.hash){if(!ids.has(file))ids.set(file,new Set([...read(file).matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])));assert(ids.get(file).has(url.hash.slice(1)),url.href);}
  }
 }
});
