'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {parseHTML}=require('linkedom'),B=require('./build-companions-266'),Math266=require('../js/companions-266');
test('14 unique pets and nine behemoth records remain distinct from four public identities',()=>{
 B.validate();assert.deepEqual([...B.model.registry.petIds].sort((a,b)=>a-b),Array.from({length:14},(_,i)=>173800001+i));
 assert.deepEqual(B.model.registry.behemothRows.filter(r=>r.classification==='internal').map(r=>r.clientId),[126000003,126000004]);
 assert.deepEqual(B.model.behemoths.map(x=>x.clientId),[126000006,126000008,126000010,126000011]);
 assert.deepEqual(B.model.pets.filter(p=>p.type===4).map(p=>p.id),['bamboo','puffy']);
 assert.equal(B.model.pets.filter(p=>p.skills.length).flatMap(p=>p.skills).length,12);
 assert.equal(B.model.pets.flatMap(p=>p.skills).flatMap(s=>s.levels).length,27);
});
test('public numbers are exactly reconstructed from the selected PC capture', {skip:!process.env.TILES_PC_266_ROOT},()=>{
 const actual=require('./build-companion-data-266').buildModel(process.env.TILES_PC_266_ROOT);
 assert.deepEqual(JSON.parse(JSON.stringify(actual)),B.model);
 assert(actual.sources.every(s=>s.currentIndexMatch&&/^[a-f0-9]{64}$/.test(s.sha256)));
});
test('new pet costs, skill parameters, unlocks and separate utility behavior stay exact',()=>{
 for(const p of B.model.pets.filter(p=>p.skills.length)){
  assert.equal(p.hatchSeconds,82800);assert.equal(p.training.length,101);assert.equal(p.levels.length,100);
  assert.deepEqual(p.skills.map(s=>s.unlockStage),[0,2,4,5]);assert.deepEqual(p.skills.map(s=>s.levels.length),[6,1,1,1]);
  assert.deepEqual(p.stages.map(s=>s.skillLevels[0]),[1,2,3,4,5,6]);
  assert.equal(p.training.flatMap(s=>s.cost).reduce((n,c)=>n+c.quantity,0),2000);
  assert.deepEqual(p.rewards.map(r=>r.stage),[1,3,5]);assert.equal(p.rewards[0].benefits[302258],.004);assert.equal(p.rewards[2].benefits[302258],.006);assert.deepEqual(p.rewards[1].items.map(x=>[x.clientId,x.quantity]),[[210334,1]]);
  assert.deepEqual(p.color.cost.map(x=>[x.clientId,x.quantity]),[[210555,1]]);
 }
 const [pinchy,puffy,stellar]=B.model.pets.filter(p=>p.skills.length);
 assert.deepEqual(pinchy.skills[0].levels[0].params,['2','1000%','50%','5']);
 assert.deepEqual(puffy.skills.map(s=>s.levels[0].params),[['30%'],['2000'],['20%'],['10%']]);
 assert.deepEqual(stellar.skills[0].levels[0].params,['3','3000%','5%','5']);
 assert.deepEqual(stellar.skills[2].levels[0].params,['50%','3%']);
 assert.equal(puffy.type,4);assert.equal(pinchy.type,1);assert.equal(stellar.type,1);
});
test('EXP and training calculations preserve each profile and reject invalid ranges',()=>{
 for(const p of B.model.pets)for(const mode of ['exp','training']){
  const f=B.petProfile(p,mode,'en'),total=f.costs.reduce((a,b)=>a+b,0);
  assert.deepEqual(Math266.calculate(f,f.min,f.max,0),{required:total,spent:0,maximum:total,missing:total,remaining:0});
  const boundary=f.min+Math.floor((f.max-f.min)/2),left=Math266.calculate(f,f.min,boundary,0),right=Math266.calculate(f,boundary,f.max,0);assert.equal(left.required+right.required,total);assert.equal(right.spent,left.required);
  assert.equal(Math266.calculate(f,f.max,f.max,50).remaining,50);assert.equal(Math266.calculate(f,f.min,f.max,total+20).remaining,20);
  for(const [a,b,h]of [[-1,f.max,0],[f.max,f.min,0],[f.min,f.max+1,0],[f.min+.5,f.max,0],[f.min,f.max,-1],[f.min,f.max,.1],['',f.max,0],[f.min,f.max,'1e3']])assert.equal(Math266.calculate(f,a,b,h),null);
 }
});
test('Frostlight feeding stages are linked to level and star records, not inferred from row counts',()=>{
 const b=B.model.behemoths.find(x=>x.id==='frostlight-sovereign');
 assert.equal(b.levels.length,2000);assert.equal(b.feeding.length,186);assert.equal(b.skills.length,5);assert.equal(b.skills.flatMap(s=>s.levels).length,110);
 assert.deepEqual(b.feeding[0],{stage:0,exp:15000,level:1,starLevel:1,bonuses:{301844:10}});
 assert.deepEqual(b.feeding.at(-1),{stage:185,exp:0,level:2000,starLevel:1110,bonuses:{301844:10}});
 const p={min:0,max:185,costs:b.feeding.slice(0,-1).map(x=>x.exp)};assert.equal(Math266.calculate(p,0,185,0).required,p.costs.reduce((a,b)=>a+b,0));
 assert.deepEqual(b.skills[0].levels.at(-1).params,['500%','30%','3']);assert.deepEqual(b.skills[4].levels.at(-1).params,['10','10%','5']);
 // A defense stack is never silently converted to a shield amount.
 assert(!/shield/i.test(B.skillText(b,b.skills[4],b.skills[4].levels.at(-1),'en')));
});
test('base-level costs include their exact five substeps without double counting and retain the old 1–150 curves',()=>{
 let linked=0;for(const b of B.model.behemoths){assert.equal(b.levels.length,b.configuredLevelLimit);for(const row of b.levels)if(row.steps.length){assert.equal(row.steps.length,5);assert.deepEqual(row.steps.map(x=>x.step),[1,2,3,4,5]);assert.equal(row.steps.reduce((n,x)=>n+x.exp,0),row.exp);linked++;}
  const p=B.beastProfile(b,'en');assert.equal(Math266.calculate(p,1,p.max,0).required,b.levels.slice(1).reduce((n,r)=>n+r.exp,0));
 }
 assert.equal(linked,5800);
 for(const old of require('../data/content-60/behemoth-exp.json').profiles){const current=B.model.behemoths.find(b=>b.id===old.id);for(const row of old.levels)assert.equal(current.levels[row.toLevel-1].exp,row.baseExp);}
});
test('all 21 locales have the same new pages, native media, resolved skill text and language routes',()=>{
 const pages=B.pages();assert.equal(pages.length,105);assert.equal(new Set(pages.map(p=>p.route)).size,105);
 for(const p of pages){
  const file=path.join(B.ROOT,p.route,'index.html'),html=fs.readFileSync(file,'utf8'),d=parseHTML(html).document;assert(B.validateOwnership(html,p.locale,p.route));
  assert.equal(d.querySelectorAll('main h1').length,1);assert.equal(d.querySelector('main h1').textContent,p.title);
  assert.equal(new URL(d.querySelector('link[rel=canonical]').href).pathname,p.route);assert.equal(d.querySelectorAll('link[hreflang]').length,22);
  const owned=d.getElementById('companions-266');assert(!/\{\d+\}|<color|undefined|C:\\|InternalId|Coming Soon|Upcoming/i.test(owned.textContent.replace(/\s+/g,' ')));
  for(const a of owned.querySelectorAll('a[href]'))assert(a.getAttribute('href').startsWith('/'+p.locale+'/'));
  for(const im of owned.querySelectorAll('img[src]'))assert(fs.existsSync(path.join(B.ROOT,im.getAttribute('src'))));
  if(p.entity.type){assert.equal(owned.querySelectorAll('[data-companion-levels] tbody tr').length,100);assert.equal(owned.querySelectorAll('[data-companion-skill-levels] tbody tr').length,9);assert.equal(owned.querySelectorAll('[data-companion-training] tbody tr').length,101);}
 }
});
test('Stellar translation conflict uses one reviewed two-parameter meaning in every locale',()=>{
 const p=B.model.pets.find(p=>p.id==='stellar'),s=p.skills[2],row=s.levels[0];
 for(const {code}of require('../data/i18n/locales.json').locales){const text=B.skillText(p,s,row,code);assert(text.includes('50%')&&text.includes('3%'),code);assert(!/Crit|critical/i.test(text));}
 assert.equal(s.templates.en,"Increases deployed Heroes' Crit by {0}.",'Original conflicting evidence remains retained for audit');
});
test('owned overlays preserve unrelated content and reject changed skills, parameters and duplicate blocks',()=>{
 const before='<!DOCTYPE html><html><head><title>Existing</title></head><body><main><h1>Existing</h1><table><tbody><tr><td>165</td><td>650</td></tr></tbody></table><script>const total = 650;</script><a href="https://www.lootbar.com/retain">LootBar</a></main></body></html>';
 const route='/en/database/pet-system/',out=B.project(before,'en',route);assert(B.validateOwnership(out,'en',route));assert.equal(B.project(out,'en',route),out);
 const d=parseHTML(B.strip(out)).document,original=parseHTML(before).document;assert.equal(d.documentElement.outerHTML,original.documentElement.outerHTML);
 assert.throws(()=>B.validateOwnership(out.replace('data-companion-card="pinchy"','data-companion-card="tampered"'),'en',route),/Altered/);
 assert.throws(()=>B.validateOwnership(out+B.render('en',route),'en',route),/Duplicate/);
});
