'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {parseHTML}=require('linkedom'),B=require('./build-hero-pet-pages'),M=require('../data/hero-pet-relations.json'),C=require('../data/hero-pet-copy.json'),R=require('../data/hero-atlas-routes.json');
const V=require('../data/v4-formation.json'),Cards=require('./hero-guide-pet-cards'),Guide=require('../data/hero-guide-copy.json');
const X=require('./lib/xssr-catalog'),Sync=require('./sync-xssr-formation'),Updates=require('./build-game-updates'),Answers=require('./answer-guide-content');
const L=require('./lib/global-localization'),G=require('./build-global-locales'),DE=require('./build-german-50'),CN=require('./build-simplified-chinese');
const S=require('./build-v6-system'),sourceCache=new Map();
const ROOT=path.resolve(__dirname,'..'),codes=L.registry.locales.map(x=>x.code),read=r=>fs.readFileSync(path.join(ROOT,r.slice(1),'index.html'),'utf8');
// Inspect the exact source only after the complete static presentation has been
// validated. This binds normalized art to its authentic source and retains all
// original names, values, URLs and conditions in the existing assertions.
function source(route){if(!sourceCache.has(route)){const html=read(route),locale=route.split('/')[1];S.validateOwnership(html,locale,route);const original=S.strip(html);sourceCache.set(route,Updates.validateAndStrip(original,locale,route,{required:true}));}return sourceCache.get(route);}
const doc=route=>parseHTML(source(route)).document;
// Match the final publication order: validate/remove the later announcement
// and answer owners, regenerate pet cards, then restore answers, announcements
// and presentation in the same order as build-client-release.steps().
const finalProject=(html,locale,route)=>{const PC=require('./build-companions-266');html=PC.validateAndStrip(Answers.validateAndStrip(Updates.validateAndStrip(html,locale,route,{required:true}),locale,route,{required:true}),locale,route);const fresh=/\/(pinchy|stellar)\/$/.test(route);if(fresh)html=B.project(PC.project(html,locale,route),locale);else html=PC.project(Answers.project(B.project(html,locale),locale,route),locale,route);return S.project(require('./build-reader-quality').project(Updates.project(html,locale,route),locale,route),locale,route);};
test('Furiosa purchase-title evidence remains in 18 retained dictionaries and metadata as historical evidence alongside separately verified client gameplay',()=>{const crypto=require('node:crypto'),pub=require('../data/hero-atlas-publication.json'),finding=pub.pending.find(x=>x.id==='furiosa').clientLanguageEvidence;assert.equal(finding.key,'iap_legendaryhero_furiosa_title');assert.equal(finding.sources.length,18);assert.deepEqual(finding.notEvidenceOf,['hero-core-id','skills','rarity','live-release']);for(const s of finding.sources){const file=path.join(process.env.TILES_CLIENT_CORPUS||path.resolve(ROOT,'../audit-results/game-observations-20261009/foundation-40'),'authorized-decryption/decoded-language',s.cohort+'.json'),bytes=fs.readFileSync(file);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),s.jsonSHA256);assert.equal(JSON.parse(bytes)[finding.key],s.value);}assert(!M.heroes.some(h=>h.id==='furiosa'));for(const l of codes){const d=doc('/'+l+'/heroes/');assert(!d.querySelector('[data-atlas-language-finding]'));assert(d.querySelector('[data-atlas-id="furiosa"]'));assert.equal(Number(d.querySelector('[data-atlas-id="furiosa"]').dataset.clientHeroId),25300243);}});
test('all 21 authored translations preserve rule meaning keys and every numeric threshold',()=>{assert(B.validate(M));assert.equal(Object.keys(C.locales).length,21);for(const l of codes)if(l!=='en')for(const group of ['reasons','conditions','cautions'])for(const[k,v]of Object.entries(C.locales[l][group]))assert.notEqual(v,C.locales.en[group][k],l+':'+k+' untranslated prose');});
test('retains 69 original pairs and adds exactly fourteen source-bound pairs without changing the 70 original rules',()=>{
 const retained=JSON.parse(require('node:child_process').execFileSync('git',['show','43b9eb3c:data/v4-formation.json'],{cwd:ROOT,encoding:'utf8',maxBuffer:32e6})),extra=Sync.additions(V);
 const pairs=rules=>new Set(rules.map(r=>r.heroId+'|'+r.petId));
 assert.equal(retained.rules.length,70);assert.equal(pairs(retained.rules).size,69);
 assert.equal(extra.rules.length,14);assert.equal(pairs(extra.rules).size,14);
 assert.deepEqual(V.rules,[...retained.rules,...extra.rules]);
 assert.deepEqual(V.pets.slice(0,10),retained.pets);assert(require('./pc-combat-pets').validate(V));assert.equal(V.rules.length,84);assert.equal(pairs(V.rules).size,83);
 assert.equal(M.pets.length,10);assert.equal(M.pets.reduce((n,p)=>n+p.skills.length,0),40);
});

test('verified heroes expose only supported conditional pet links without release labels',()=>{
 for(const h of X.verifiedHeroes()){
  assert(!M.heroes.some(x=>x.id===h.id));assert(V.heroes.some(x=>x.id===h.id));
  const groups=Cards.groupsForHero(h.id),boundPets=[...new Set(V.rules.filter(r=>r.heroId===h.id).map(r=>r.petId))];
  assert.deepEqual(groups.map(g=>g.petId),boundPets);
  for(const l of codes){
   const d=doc('/'+l+'/heroes/'+h.id+'/'),panel=d.querySelector('[data-hero-pet-owned="hero"]');assert(panel);
   assert.equal(panel.querySelectorAll('[data-hp-pair]').length,groups.length);
   assert.equal(!!panel.querySelector('[data-hp-no-evidence]'),groups.length===0);
   if(h.id==='mitch'){assert.deepEqual(groups.map(g=>g.petId),['chompy','stellar']);for(const g of groups)assert(g.rules.every(r=>r.heroSkillIds.every(id=>require('../data/xssr-details.json').heroes.mitch.skills.some(s=>s.clientId===id))));assert(!panel.querySelector('[data-score]'));}
   assert(!panel.querySelector('[data-hp-release]'));
   assert(d.querySelector('a[href="/'+l+'/tools/#v4-formation"]'));
   for(const group of groups){
    const pet=doc('/'+l+'/database/pet-system/'+group.petId+'/'),card=pet.querySelector('[data-hp-pair="'+h.id+'|'+group.petId+'"]');assert(card);
    assert.equal(card.querySelector('h4').textContent,X.record(h.id).names[l].value);
    assert(card.querySelector('a[href="/'+l+'/heroes/'+h.id+'/#hero-pet-connections"]'));
    assert(!card.querySelector('[data-hp-release]'));
   }
  }
 }
});

test('every numerically verified hero page exposes 69 retained and fourteen supplemental pairs with all 84 rule conditions',()=>{
 const numericRoutes=R.heroes.filter(h=>V.heroes.some(x=>x.id===h.id));
 assert.deepEqual(numericRoutes.map(h=>h.id).sort(),V.heroes.map(h=>h.id).sort());
 for(const h of X.officialHeroes())assert(!numericRoutes.some(r=>r.id===h.id),'Unknown numeric data must not become a pairing rule');
 let pages=0,cards=0,grounds=0;
 for(const l of codes)for(const route of numericRoutes){
  const d=doc(route.routes[l]),section=d.querySelector('[data-hero-pet-owned="hero"]'),hero=V.heroes.find(x=>x.id===route.id),groups=Cards.groupsForHero(hero.id);
  assert(section,route.routes[l]);assert.equal(section.dataset.hpHero,hero.id);assert.equal(d.querySelectorAll('#hero-pet-connections').length,1);
  const rendered=[...section.querySelectorAll('[data-hp-rule]')],pairs=[...section.querySelectorAll('[data-hp-pair]')];
  assert.deepEqual(pairs.map(n=>n.dataset.hpPair),groups.map(g=>g.heroId+'|'+g.petId));
  assert.deepEqual(rendered.map(n=>n.dataset.hpRule),groups.flatMap(g=>g.rules.map(r=>r.id)));
  assert.equal(!!section.querySelector('[data-hp-no-evidence]'),!groups.length);
  for(const pair of pairs){const pet=V.pets.find(p=>p.id===pair.dataset.hpPair.split('|')[1]),image=pair.querySelector('img');assert.equal(image.getAttribute('src'),Cards.image(pet.id,l));assert.equal(image.getAttribute('alt'),pet.names[l].value);assert.equal(pair.querySelector('h4').textContent,pet.names[l].value);}
  for(const n of rendered){const rule=V.rules.find(r=>r.id===n.dataset.hpRule);assert.deepEqual([...n.querySelectorAll('[data-hp-condition]')].map(x=>x.dataset.hpCondition),rule.conditionKeys);assert.deepEqual([...n.querySelectorAll('[data-hp-skill-id]')].map(x=>Number(x.dataset.hpSkillId)),[...rule.heroSkillIds,...rule.petSkillIds]);assert(n.querySelector('details'));assert(n.querySelector('.hp-use').textContent.includes(new Intl.NumberFormat(l).format(Cards.requiredStage(rule))));assert(!n.querySelector('meter,progress,[data-score],[data-rank]'));}
  assert(!section.querySelector('[data-hp-fallback],[data-hp-release],.hp-status,.hp-evidence,a[href="/data/hero-pet-relations.json"]'));
  pages++;cards+=pairs.length;grounds+=rendered.length;
 }
 assert.equal(pages,numericRoutes.length*codes.length);assert.equal(cards,83*codes.length);assert.equal(grounds,84*codes.length);
});
test('all twelve combat pets and forty-eight skills keep exact IDs, stages and locale names across 273 image-card reference URLs',()=>{let count=0;for(const l of codes)for(const id of [null,...V.pets.map(p=>p.id)]){const route=`/${l}/database/pet-system/${id?id+'/':''}`,d=doc(route),section=d.querySelector('[data-hero-pet-owned="pets"]');assert(section,route);assert.equal(d.querySelectorAll('#hero-pet-reference').length,1);const expected=id?V.pets.filter(p=>p.id===id):V.pets;assert.deepEqual([...section.querySelectorAll('.hp-pet[data-hp-pet]')].map(n=>Number(n.dataset.hpPet)),expected.map(p=>p.clientId));for(const p of expected){const n=section.querySelector(`.hp-pet[data-hp-pet="${p.clientId}"]`);assert.equal(n.querySelector('h3').textContent,p.names[l].value);assert.equal(n.querySelector('img').getAttribute('src'),Cards.image(p.id,l));for(const skill of p.skills){const s=n.querySelector(`.hp-skill-details [data-hp-skill-id="${skill.clientId}"]`);assert(s.textContent.includes(require('./pet-display-labels').name(skill,l)||skill.names[l].value));assert(s.textContent.endsWith(' '+new Intl.NumberFormat(l).format(skill.unlockStage)));}assert.deepEqual([...n.querySelectorAll('[data-hp-pair]')].map(x=>x.dataset.hpPair),Cards.groupsForPet(p.id).map(g=>g.heroId+'|'+g.petId));if(p.id==='chompy')assert.deepEqual([...n.querySelectorAll('[data-hp-pair]')].map(x=>x.dataset.hpPair),['alita|chompy','mitch|chompy','vulcan|chompy','gale|chompy']);}assert.equal(finalProject(read(route),l,route),read(route),'Idempotent publication '+route);assert.equal(finalProject(finalProject(read(route),l,route),l,route),read(route),'Repeated publication '+route);count++;}assert.equal(count,273);});
test('new panels link only to existing local pages and valid anchors in the same language',()=>{const cached=new Map();for(const l of codes){const urls=[...R.heroes.map(h=>h.routes[l]),`/${l}/database/pet-system/`,...V.pets.map(p=>`/${l}/database/pet-system/${p.id}/`)];for(const route of urls){const d=doc(route);for(const a of d.querySelectorAll('[data-hero-pet-owned] a[href]')){const raw=a.getAttribute('href');if(raw==='/data/hero-pet-relations.json')continue;assert(raw.startsWith('/'+l+'/'),route+' cross-language link '+raw);const u=new URL(raw,'https://tilessurvive.net');const file=path.join(ROOT,u.pathname.slice(1),'index.html');assert(fs.existsSync(file),raw);if(u.hash){if(!cached.has(file))cached.set(file,parseHTML(fs.readFileSync(file,'utf8')).document);assert(cached.get(file).getElementById(u.hash.slice(1)),raw+' missing anchor');}}}}});
test('ordinary, German and Chinese rebuilds preserve owned guide cards without generic translation',()=>{const groups=L.routeGroups();for(const id of ['database/pet-system/','database/pet-system/hopper/']){const g=groups.find(g=>g.id===id);assert(g);const source=read(g.routes.en),t=L.createTranslator('fr',G.catalogFor('fr'));const d=G.localizePage(source,'fr',g,groups,t);assert.deepEqual([...t.missing],[]);const output=G.enhance(d,'fr',g,codes,require('../data/i18n/ui/fr.json'),{preview:false});B.validateOwnership(output,'fr');require('./build-companions-266').validateOwnership(output,'fr',g.routes.fr);assert(parseHTML(output).document.querySelector('[data-hero-pet-owned="pets"]').textContent.includes(Guide.locales.fr.ui.petIntro));const calls=[],de=DE.render(source,v=>{calls.push(v.trim());return v;},id+'index.html');B.validateOwnership(de,'de');require('./build-companions-266').validateOwnership(de,'de',g.routes.de);assert(!calls.includes(Guide.locales.en.ui.petIntro));const cn=CN.localizePage(read(g.routes['zh-tw']),g,groups).html;B.validateOwnership(cn,'zh-cn');require('./build-companions-266').validateOwnership(cn,'zh-cn',g.routes['zh-cn']);assert(parseHTML(cn).document.querySelector('[data-hero-pet-owned="pets"]').textContent.includes(Guide.locales['zh-cn'].ui.petIntro));}});
test('unreviewed changes to pet conditions are rejected before a locale rebuild',()=>{const groups=L.routeGroups(),g=groups.find(g=>g.id==='database/pet-system/'),d=doc(g.routes.en);d.querySelector('[data-hero-pet-owned="pets"] p').textContent='Guaranteed win';assert.throws(()=>G.localizePage(d.toString(),'fr',g,groups,L.createTranslator('fr',G.catalogFor('fr'))),/Unreviewed pet/);});
test('all native locale entry points reject forged companion content before reprojecting it',()=>{
 const groups=L.routeGroups(),g=groups.find(g=>g.id==='database/pet-system/'),alter=locale=>{const d=parseHTML(read(g.routes[locale])).document;d.querySelector('[data-companions-266] h2').textContent='Unverified pet data';return d.toString();};
 assert.throws(()=>G.localizePage(alter('en'),'fr',g,groups,L.createTranslator('fr',G.catalogFor('fr'))),/Altered companion content/);
 assert.throws(()=>DE.render(alter('en'),x=>x,'database/pet-system/index.html'),/Altered companion content/);
 assert.throws(()=>CN.localizePage(alter('zh-tw'),g,groups),/Altered companion content/);
});

test('pet lifecycle refuses altered or missing announcements instead of discarding them',()=>{
 const route='/en/database/pet-system/',html=read(route),d=parseHTML(html).document,notice=d.querySelector('[data-game-updates-owned="content"] p');assert(notice);
 notice.textContent+=' 999';assert.throws(()=>finalProject(d.toString(),'en',route),/Unreviewed update content/);
 assert.throws(()=>finalProject(Updates.strip(html),'en',route),/Missing game updates/);
});
test('pet lifecycle validates the later answer owner before restoring publication order',()=>{
 const route='/en/database/pet-system/snowball/',html=read(route),d=parseHTML(html).document,answer=d.querySelector('[data-answer-guide] p');assert(answer);
 answer.textContent+=' 999';assert.throws(()=>finalProject(d.toString(),'en',route),/Unreviewed answer/);
 assert.throws(()=>finalProject(Answers.strip(html),'en',route),/Missing answers/);
});
