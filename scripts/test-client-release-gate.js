'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {parseHTML}=require('linkedom'),G=require('./client-release-gate'),B=require('./build-building-system');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const registry=require('../data/i18n/locales.json').locales,groups=require('./lib/global-localization').routeGroups();
const data=require('../data/hero-atlas-client.json'),publication=require('../data/hero-atlas-publication.json'),routes=require('../data/hero-atlas-routes.json');
const introductions=require('../data/xssr-heroes.json');
const Buildings=require('./build-buildings-unified');
test('reviewed client rows and release decisions remain separate; new or unheld rows fail closed',()=>{
 assert.equal(G.validatePublication(data,publication,routes).held,6);
 const extra=structuredClone(data);extra.heroes.push({...extra.heroes[0],id:'unverified',clientId:999});assert.throws(()=>G.validatePublication(extra,publication,routes),/publication review/);
 const released=structuredClone(publication);released.heldForms.pop();assert.throws(()=>G.validatePublication(data,released,routes),/Promotion release policy/);
 const fabricated=structuredClone(publication);fabricated.newPublished[0].releaseEvidence=['https://example.org/guide'];assert.throws(()=>G.validatePublication(data,fabricated,routes),/official evidence/);
});

test('evidence-backed introductions authorize all localized routes without inventing unknown client data',()=>{
 const extra=G.officialAdditions(data,routes,introductions);assert.deepEqual(extra.map(h=>h.id),['furiosa','alita','mitch','vulcan','gale']);assert.deepEqual(extra.map(h=>h.clientId),[25300243,25300244,25300245,25300246,25300248]);
 assert.equal(G.validatePublication(data,publication,routes,introductions).catalogIdentities,routes.heroes.length);
 assert.equal(G.reviewedSitemap().added.length,extra.length*registry.length+require('./reviewed-routes').routes().length);assert.equal(new Set(G.reviewedSitemap().expected).size,G.reviewedSitemap().expected.length);
 const fake=structuredClone(introductions);fake.heroes.find(h=>h.id==='furiosa').clientId=999;assert.throws(()=>G.officialAdditions(data,routes,fake),/fabricate a client/);
 const releaseIndependent=structuredClone(introductions);for(const h of releaseIndependent.heroes)delete h.release.status;assert.equal(G.officialAdditions(data,routes,releaseIndependent).length,extra.length);
 const unknown=structuredClone(introductions);unknown.heroes.find(h=>h.id==='vulcan').clientId=999;assert.throws(()=>G.officialAdditions(data,routes,unknown),/fabricate a client/);
 const invented=structuredClone(introductions);invented.heroes.find(h=>h.id==='vulcan').skills=[{clientId:123}];assert.throws(()=>G.officialAdditions(data,routes,invented),/Verified hero skill binding changed/);
 const thirdParty=structuredClone(introductions);thirdParty.heroes.find(h=>h.id==='furiosa').release.sources=['https://tilesmania.com/ko/heroes'];assert.throws(()=>G.officialAdditions(data,routes,thirdParty),/official evidence/);
 const wrong=structuredClone(routes);wrong.heroes.find(h=>h.id==='alita').routes.fr='/fr/heroes/furiosa/';assert.throws(()=>G.officialAdditions(data,wrong,introductions),/route shape/);
 const missing=structuredClone(introductions);delete missing.heroes.find(h=>h.id==='alita').names.fr;assert.throws(()=>G.officialAdditions(data,routes,missing),/hero name/);
 const undeclared=structuredClone(routes);undeclared.heroes.push({id:'unreviewed',routes:{}});assert.throws(()=>G.officialAdditions(data,undeclared,introductions),/reviewed identity routes/);
});
test('official introductions cannot enter calculation models or display fabricated client IDs and private paths',()=>{
 const verified=require('./lib/xssr-catalog').verifiedHeroes(),extra=G.officialAdditions(data,routes,introductions);assert.deepEqual(G.validateOfficialIsolation(root),{officialPages:extra.length*registry.length,calculationIdentities:data.heroes.filter(h=>h.variant==='base').length+verified.length,officialGameplayRows:verified.length});
 const formation=structuredClone(require('../data/v4-formation.json'));formation.heroes.push({...formation.heroes[0],id:'furiosa',clientId:null});assert.throws(()=>G.validateOfficialIsolation(root,{formation}),/verified client identities/);
 const relations=structuredClone(require('../data/hero-pet-relations.json'));relations.rules.push({...relations.rules[0],heroId:'alita'});assert.throws(()=>G.validateOfficialIsolation(root,{relations}),/Unsupported pairing/);
 for(const insert of ['<span data-xssr-skill="999999">Invented skill</span>','<p>C:\\Users\\private\\decoded-language</p>'])assert.throws(()=>G.validateOfficialIsolation(root,{readPage:file=>read(file).replace('<h1>',''+insert+'<h1>')}),/verified client skills|Private client/);
});
test('all 21 current home and X-SSR pages retain reciprocal language navigation and exact current-page maps',()=>{
 for(const group of groups.filter(g=>['',...introductions.heroes.map(h=>'heroes/'+h.id+'/')].includes(g.id)))for(const locale of registry){const route=group.routes[locale.code];assert(G.validateDocument(read(route.slice(1)+'index.html'),{locale:locale.code,route,routes:group.routes,registry}));}
});
test('a six-language finalizer regression, stale route map and copied managed TOC all block publication',()=>{
 const group=groups.find(g=>g.id===''),route=group.routes.en,html=read('en/index.html'),options={locale:'en',route,routes:group.routes,registry};
 const d=parseHTML(html).document;[...d.querySelectorAll('link[rel="alternate"][hreflang]')].slice(7).forEach(n=>n.remove());assert.throws(()=>G.validateDocument(d.toString(),options),/complete hreflang/);
 const broken=html.replace('"nb":"/nb/"','"nb":"/en/"');assert.notEqual(broken,html);assert.throws(()=>G.validateDocument(broken,options),/current-page language map/);
 const toc=html.replace('</main>','<nav class="ts3-contents"><a href="#v3-privacy">Optional usage analytics</a></nav></main>');assert.throws(()=>G.validateDocument(toc,options),/legacy TOC/);
});
test('numeric model strings, old table values, executable programs, ads and TEN links cannot drift',()=>{
 const html='<script type="application/json" id="costs">{"cost":"100","time":3}</script><script>window.answer=7;</script><table><tr><td>100</td><td>3</td></tr></table><script src="https://pagead2.googlesyndication.com/adsbygoogle.js"></script><a href="https://www.lootbar.com/ko/shop/ten/top-up/tiles-survive">TEN</a>';
 G.verifyPreserved(html,html,'fixture');
 for(const [a,b]of [['"100"','"101"'],['window.answer=7','window.answer=8'],['<td>100</td>','<td>101</td>'],['adsbygoogle.js','adsbygoogle-removed.js'],['/shop/ten/','/shop/other/']])assert.throws(()=>G.verifyPreserved(html,html.replace(a,b),'fixture'),/protected|numeric table/);
});
test('X-SSR calculator advertising uses the existing exact policy without weakening preserved-page guards',()=>{
 const Atlas=require('./build-hero-atlas'),Ads=require('./install-adsense');
 const withLoader=file=>Ads.removeLoader(read(file),file).replace('</head>',Ads.SNIPPET+'</head>');
 const file='en/heroes/mitch/index.html',route='/en/heroes/mitch/',before=withLoader(file),after=Atlas.project(before,'en',route);
 assert.equal(Ads.inspect(before,file).installed,true);
 assert.equal(Ads.inspect(after,file).installed,false);
 assert(parseHTML(after).document.querySelector('[data-hero-atlas-owned="xssr"][data-client-hero-id="25300245"] [data-xssr-calculator] button[data-xssr-calculate]'));
 assert.equal(Atlas.project(after,'en',route),after,'Calculator policy must survive standalone regeneration');
 assert.doesNotThrow(()=>G.verifyPreserved(before,after,file));
 const changed=after.replace('data-xssr-calculate','data-unverified-calculate');
 assert.notEqual(changed,after);assert.throws(()=>G.verifyPreserved(before,changed,file),/Hero atlas ownership mismatch/);
 for(const id of ['vulcan','gale']){
  const file='en/heroes/'+id+'/index.html',route='/en/heroes/'+id+'/',before=withLoader(file),after=Atlas.project(before,'en',route);
  assert.equal(Ads.inspect(before,file).installed,true);
  assert.equal(Ads.inspect(after,file).installed,false);
  assert(parseHTML(after).document.querySelector('[data-xssr-calculator] button[data-xssr-calculate]'));
  assert.doesNotThrow(()=>G.verifyPreserved(before,after,file));
  assert.throws(()=>G.verifyPreserved(before,after.replace('data-xssr-calculate','data-forged'),file),/Hero atlas ownership mismatch/);
 }
 // A normal hero cannot borrow this policy via an unreviewed control.
 for(const id of ['rusty']){
  const normalFile='en/heroes/'+id+'/index.html',normalRoute='/en/heroes/'+id+'/',normal=Atlas.project(withLoader(normalFile),'en',normalRoute);
  assert.equal(Ads.inspect(normal,normalFile).installed,true,id+' retains its loader');
  assert.doesNotThrow(()=>G.verifyPreserved(normal,normal,normalFile));
  const removed=Ads.removeLoader(normal,normalFile);
  assert.throws(()=>G.verifyPreserved(normal,removed,normalFile),/protected ads/);
  const forged=removed.replace('</main>','<section data-xssr-calculator><button data-xssr-calculate>Unverified</button></section></main>');
  assert.throws(()=>G.verifyPreserved(normal,forged,normalFile),/protected ads/);
 }
 const foreign=Ads.SNIPPET.replace(Ads.PUBLISHER,'ca-pub-1111111111111111');
 assert.throws(()=>Atlas.project(before.replace(Ads.SNIPPET,foreign),'en',route),/unexpected AdSense publisher/);
 assert.throws(()=>G.verifyPreserved(before,after.replace('</head>',foreign+'</head>'),file),/unexpected AdSense publisher/);
 assert.throws(()=>Atlas.project(after.replace('</head>','<meta name="google-adsense-account" content="ca-pub-1111111111111111"></head>'),'en',route),/unexpected AdSense publisher/);
});
test('Aegis keeps exact published bytes while real source changes are regenerated',()=>{
 const html=Buildings.project(read('ko/buildings/aegis-monument/index.html'),'ko','aegis-monument');assert.equal(B.project(html,'ko','aegis-monument'),html);
 const d=parseHTML(html).document;const cfg=d.querySelector('[data-building-system-model]');const model=JSON.parse(cfg.textContent);model.buildings[0].profiles[0].rows[0].resources[0]++;
 cfg.textContent=JSON.stringify(model);const altered=d.toString();const fixed=B.project(altered,'ko','aegis-monument');assert.notEqual(fixed,altered);assert.deepEqual(JSON.parse(parseHTML(fixed).document.querySelector('[data-building-system-model]').textContent),JSON.parse(parseHTML(html).document.querySelector('[data-building-system-model]').textContent));
});
test('building projection never treats a V3 trust paragraph as its own building introduction',()=>{
 const html=Buildings.project(read('ko/buildings/lab/index.html'),'ko','lab'),before=parseHTML(html).document.querySelector('[data-v3-owned="trust"]')?.outerHTML;assert(before);const projected=B.project(html,'ko','lab');assert.equal(parseHTML(projected).document.querySelector('[data-v3-owned="trust"]').outerHTML,before);assert.equal(projected,html);
});
test('existing legacy anchors keep their precise parent and accessibility attributes',()=>{
 const html=Buildings.project(read('ko/buildings/artifact-workshop/index.html'),'ko','artifact-workshop'),d=parseHTML(html).document;assert(d.querySelector('.sheet-heading #ts3-data-table-0'));assert.equal(B.project(html,'ko','artifact-workshop'),html);
});

test('all 462 registered building pages require the exact unified owner, not merely a matching route count',()=>{
 const seen=[];
 assert.deepEqual(G.validateBuildings(root,{readPage:file=>{seen.push(file);const [locale,,slug]=file.split('/');return Buildings.project(read(file),locale,slug);}}),{locales:21,routes:22,pages:462,buildingIds:29});
 assert.deepEqual([...seen].sort(),[...Buildings.pages].sort());
 const saved=Buildings.pages;try{Buildings.pages=saved.slice(1);assert.throws(()=>G.validateBuildings(root),/publication coverage/);}finally{Buildings.pages=saved;}
 const first=Buildings.pages[0];
 assert.throws(()=>G.validateBuildings(root,{readPage:file=>{const [locale,,slug]=file.split('/'),html=Buildings.project(read(file),locale,slug);return file===first?html.replace('data-building-system="'+slug+'"','data-building-system="unreviewed"'):html;}}),/unreviewed|Expected|hospital|power-plant|strictly equal/);
});

test('building migration normalizes only registered before sheets while retaining numeric, program, ad and TEN guards',()=>{
 const file='en/buildings/hospital/index.html',d=parseHTML(read(file)).document,cfgBefore=B.config('en','hospital');
 // Explicit legacy input keeps the allowance test meaningful after publication
 // has already migrated the real page. Never mutate a public file.
 cfgBefore.buildings[0].profiles=structuredClone(B.model.buildings.find(b=>b.id===800010).profiles);
 const template=d.createElement('template');template.innerHTML=B.sheetFromConfig(cfgBefore);d.querySelector('[data-building-system]').replaceWith(template.content);
 const extra='<script type="application/json" id="unowned-fixture">{"cost":"420"}</script><script>window.unownedFixture=420;</script><table data-unowned-fixture><tr><td>420</td></tr></table><script src="https://pagead2.googlesyndication.com/adsbygoogle-fixture.js"></script><a href="https://www.lootbar.com/en/shop/ten/fixture">TEN fixture</a>',before=d.toString().replace('</main>',extra+'</main>'),after=Buildings.project(before,'en','hospital');
 assert.doesNotThrow(()=>G.verifyPreserved(before,after,file));
 for(const [a,b]of [['"cost":"420"','"cost":"421"'],['window.unownedFixture=420','window.unownedFixture=421'],['<td>420</td>','<td>421</td>'],['adsbygoogle-fixture.js','adsbygoogle-removed.js'],['/shop/ten/fixture','/shop/other/fixture']])assert.throws(()=>G.verifyPreserved(before,after.replace(a,b),file),/protected|numeric table/);
 const tampered=parseHTML(after).document,model=tampered.querySelector('[data-building-system-model]'),cfg=JSON.parse(model.textContent);cfg.buildings[0].profiles[0].rows[1].resources[0]++;model.textContent=JSON.stringify(cfg);assert.throws(()=>G.verifyPreserved(before,tampered.toString(),file),/A numeric values changed|unified building owner/);
 const injected=after.replace('<div class="sheet-heading">','<p>Unreviewed building claim</p><div class="sheet-heading">');assert.notEqual(injected,after);assert.throws(()=>G.verifyPreserved(before,injected,file),/unified building owner/);
 const unregistered='en/buildings/hospital-unregistered/index.html',answers=require('./answer-guide-content');
 assert.throws(()=>G.verifyPreserved(before,after,unregistered),/Answer owner on unsupported route/);
 assert.throws(()=>G.verifyPreserved(answers.strip(before),answers.strip(after),unregistered),/protected models|numeric table/,'Unregistered routes cannot borrow the building migration allowance');
});
