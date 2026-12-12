'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),cp=require('node:child_process');
const {parseHTML}=require('linkedom'),X=require('./lib/xssr-catalog'),A=require('./build-hero-atlas');
const ROOT=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(ROOT,f),'utf8'),codes=require('../data/i18n/locales.json').locales.map(l=>l.code),R=require('../data/hero-atlas-routes.json'),D=require('../data/hero-atlas-client.json'),M=require('../data/v4-formation.json');
test('retains every client identity, calculation model and trusted pet pairing',()=>{
 const oldAtlas=JSON.parse(cp.execFileSync('git',['show','1b07e46e:data/hero-atlas-client.json'],{cwd:ROOT,encoding:'utf8',maxBuffer:32e6})),identity=h=>Object.fromEntries(['id','clientId','sourceId','identityId','baseClientId','variant','promotion'].map(k=>[k,h[k]]));
 assert.deepEqual(D.heroes.map(identity),oldAtlas.heroes.map(identity),'Current numeric data must preserve every original identity and promotion link');assert.equal(D.version.game,'2.6.600');assert.equal(D.version.build,347);assert(require('./xssr-details-data').validate());
 for(const f of ['data/hero-pet-relations.json','data/v4-economy.json']){
  const original=JSON.parse(cp.execFileSync('git',['show','1b07e46e:'+f],{cwd:ROOT,encoding:'utf8',maxBuffer:32e6}));
  // The reviewed building unification replaced A/B profiles only. Reconstruct
  // that exact projection and retain all non-building data from the old model.
  const expected=f==='data/v4-economy.json'?require('./sync-v4-building-projection').project(original):original;
  assert.deepEqual(JSON.parse(read(f)),expected);
 }
 assert.equal(X.counts().total,new Set(X.heroes().map(h=>h.identityId)).size);assert.equal(X.counts().xssr,require('../data/xssr-heroes.json').heroes.length);assert.equal(D.heroes.length,35);
 const verified=X.heroes().filter(h=>h.variant==='base'&&!h.officialOnly&&Number.isInteger(h.clientId)),identities=heroes=>heroes.map(h=>({id:h.id,clientId:h.clientId})).sort((a,b)=>a.id.localeCompare(b.id));
 assert.deepEqual(identities(M.heroes),identities(verified));for(const h of X.officialHeroes())assert(!M.heroes.some(row=>row.id===h.id),'Unverified numeric identities must not enter the formation model');
 for(const id of ['furiosa','alita']){assert(!D.heroes.some(h=>h.id===id));assert(M.heroes.some(h=>h.id===id));assert.equal(X.record(id).clientId,id==='furiosa'?25300243:25300244);}
 for(const id of ['mitch','vulcan','gale'])assert(X.record(id),'Every documented new hero is catalogued');assert.equal(X.record('vulcan').clientId,25300246);assert.equal(X.record('mitch').clientId,25300245);
});
test('all locales expose every documented X-SSR hero and compare without release status',()=>{
 const source=read('js/hero-atlas.js');for(const locale of codes){
  const {document,Event}=parseHTML('<html><body>'+A.renderHub(locale)+'</body></html>');for(const s of document.querySelectorAll('select'))Object.defineProperty(s,'value',{value:'',writable:true});
  vm.runInNewContext(source,{document,window:{location:new URL('https://tilessurvive.net/'+locale+'/heroes/')},URL,Intl,Map,Set});
  const host=document.querySelector('[data-hero-atlas]');assert(host.hasAttribute('data-atlas-ready'));
  const rarity=host.querySelector('[data-atlas-filter="rarity"]');rarity.value='X-SSR';rarity.dispatchEvent(new Event('change'));
  const visible=[...host.querySelectorAll('.hero-atlas-card')].filter(n=>!n.hidden);assert.deepEqual(visible.map(n=>n.dataset.atlasId).sort(),require('../data/xssr-heroes.json').heroes.map(h=>h.id).sort());
  for(const card of visible.slice(0,3)){const box=card.querySelector('[data-atlas-compare]');box.checked=true;box.dispatchEvent(new Event('change'));}
  assert(!host.querySelector('[data-atlas-field="status"],[data-atlas-release-counts],[data-release]'));assert.equal(host.querySelectorAll('[data-atlas-comparison-table] tbody tr').length,4);
  const q=host.querySelector('[data-atlas-query]');q.value='퓨리오사';q.dispatchEvent(new Event('input'));assert.deepEqual([...host.querySelectorAll('.hero-atlas-card')].filter(n=>!n.hidden).map(n=>n.dataset.atlasId),['furiosa']);
 }
});
test('six source-backed guides provide four skills, ten ranks, sixty-one gear states and exact pet/search bindings across21locales',()=>{
 const localeRegistry=require('../data/i18n/locales.json').locales,G=require('./client-release-gate'),V=require('./xssr-details-data');
 for(const id of Object.keys(require('../data/xssr-details.json').heroes))for(const locale of codes){const r=R.heroes.find(h=>h.id===id),route=r.routes[locale],html=read(route.slice(1)+'index.html'),d=parseHTML(html).document,h=V.record(id);
  G.validateDocument(html,{locale,route,routes:r.routes,registry:localeRegistry});assert.equal(d.querySelector('h1').textContent,X.record(id).names[locale].value);
  assert.equal(d.querySelector('[data-hero-release]'),null);assert.equal(Number(d.querySelector('[data-hero-atlas-owned="xssr"]').dataset.clientHeroId),h.clientId);
  assert.equal(d.querySelectorAll('[data-xssr-skill]').length,4);assert.equal(d.querySelectorAll('[data-xssr-skill] img').length,h.skills.filter(s=>s.icon).length);assert.equal(d.querySelectorAll('[data-xssr-skill-level]').length,4);
  assert.equal(d.querySelectorAll('[data-xssr-table="rank"] tbody tr').length,10);assert.equal(d.querySelectorAll('[data-gear-profile="'+id+'"] tbody tr').length,61);assert.equal(d.querySelectorAll('[data-xssr-table^="skill-cost-"] tbody tr').length,147);assert.equal(d.querySelectorAll('[data-hp-hero="'+h.id+'"] .hp-card img').length,require('./hero-guide-pet-cards').groupsForHero(h.id).length);
  const visible=d.querySelector('[data-xssr-detail]').cloneNode(true);visible.querySelectorAll('script').forEach(n=>n.remove());assert(!/undefined|NaN|\{\d+\}/.test(visible.textContent));for(const img of d.querySelectorAll('[data-hero-atlas-owned="xssr"] img'))assert(fs.existsSync(path.join(ROOT,img.getAttribute('src'))));
  const shard=JSON.parse(read('data/v3-search/'+locale+'.json')),row=shard.items.find(i=>i.url===route);assert.deepEqual(row.search.clientIds,[{kind:'hero',id:h.clientId}]);
 }
});

test('new copy has complete translations and identical template keys',()=>{
 const copy=require('../data/xssr-copy.json').locales,keys=v=>Object.keys(v).sort();assert.deepEqual(keys(copy),codes.slice().sort());for(const locale of codes){assert.deepEqual(keys(copy[locale]),keys(copy.en));for(const [k,v]of Object.entries(copy.en)){if(typeof v==='object'){assert.deepEqual(keys(copy[locale][k]),keys(v));for(const text of Object.values(copy[locale][k]))assert(typeof text==='string'&&text.trim());}else{assert(copy[locale][k]?.trim());assert.deepEqual((copy[locale][k].match(/\{\w+\}/g)||[]).sort(),(v.match(/\{\w+\}/g)||[]).sort(),locale+':'+k);}}}
});

test('official-only hero data publishes meaningful localized pages without invented IDs, artwork or numeric results',()=>{
 const catalog=require('../data/xssr-heroes.json'),copy=require('../data/xssr-official-copy.json').locales;
 assert.deepEqual(Object.keys(copy).sort(),codes.slice().sort());
 for(const locale of codes){
  assert.deepEqual(Object.keys(copy[locale]).sort(),Object.keys(copy.en).sort());
  for(const text of Object.values(copy[locale]))assert(typeof text==='string'&&text.trim());
  for(const hero of X.officialHeroes()){
   const record=catalog.heroes.find(h=>h.id===hero.id),html=A.renderOfficial(hero,locale),d=parseHTML(html).document;
   assert.equal(record.clientId,null);assert.equal(record.portrait,null);assert.equal(record.skills.length,0);
   assert.equal(d.querySelector('h1').textContent,record.names[locale].value);
   assert.equal(d.querySelectorAll('[data-official-effect]').length,record.effects.length);
   assert(!d.querySelector('[data-client-hero-id],[data-xssr-calculator],[data-hero-release]'));
   assert(!/undefined|NaN/.test(html));assert(html.includes(copy[locale].numbers));assert(html.includes(copy[locale].advice));
   for(const url of record.evidence.sources)assert(html.includes(url));
   const page=parseHTML(read(R.heroes.find(r=>r.id===hero.id).routes[locale].slice(1)+'index.html')).document;
   for(const node of page.querySelectorAll('meta[property="og:image"],meta[name="twitter:image"]'))assert.equal(node.content,'https://tilessurvive.net/icons/icon-512.png','Unknown hero artwork must not inherit another hero');
  }
 }
});

test('every verified base and promoted form exposes its exact versioned level cap in all locales',()=>{
 const caps=require('../data/hero-growth-caps.json'),heroes=X.heroes().filter(h=>caps.heroes[h.clientId]);
 assert.equal(heroes.length,Object.keys(caps.heroes).length,'Every verified cap is linked to the atlas');
 for(const locale of codes){const pages=new Map();for(const h of heroes){
  const route=R.heroes.find(r=>r.id===h.identityId).routes[locale];
  if(!pages.has(route))pages.set(route,parseHTML(read(route.slice(1)+'index.html')).document);
  const nodes=pages.get(route).querySelectorAll('[data-hero-level-cap="'+h.clientId+'"]'),source=caps.heroes[h.clientId];
  assert.equal(nodes.length,1,h.id+':'+locale+' one exact form cap');
  assert.equal(nodes[0].querySelector('strong').textContent,new Intl.NumberFormat(locale).format(source.maxLevel));
  assert(nodes[0].textContent.includes(caps.version.game));
 }}
});
