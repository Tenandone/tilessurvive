'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{parseHTML}=require('linkedom');
const U=require('./build-game-updates'),M=require('./check-official-updates');
test('Bamboo growth, handbook, icons and localized item references stay source bound',()=>{
 const pet=require('../data/utility-pet.json'),items=require('../data/items-26400.json');
 const crypto=require('node:crypto');
 assert.deepEqual(U.model.facts.pets.newPetIds,[173800011]);
 assert.equal(U.model.facts.pets.utilityPetsCanDeploy,false);
 assert.equal(pet.training.reduce((sum,row)=>sum+row.steps,0),100);
 assert.equal(pet.training.reduce((sum,row)=>sum+row.marks,0),2000);
 assert.equal(Object.keys(pet.icons).length,6);
 for(const [id,icon]of Object.entries(pet.icons)){
  assert(pet.provenance.itemIds.includes(Number(id)));
  const bytes=fs.readFileSync(path.join(U.ROOT,icon.src));
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),icon.sha256);
  assert.equal(bytes.readUInt32BE(16),icon.width);assert.equal(bytes.readUInt32BE(20),icon.height);
 }
 for(const {code}of U.locales){
  const route='/'+code+'/database/pet-system/',input=fs.readFileSync(path.join(U.ROOT,route,'index.html'),'utf8');
  const page=U.project(input,code,route),d=parseHTML(page).document,c=pet.locales[code];
  assert.equal(U.project(page,code,route),page);assert.equal(U.strip(page),U.strip(input));
  const petCount=require('./utility-pet').count();
  assert.equal(d.querySelector('.ts3-directory-stats strong').textContent,String(petCount));
  assert.throws(()=>U.validateOwnership(page.replace('data-game-updates-count="">'+petCount,'data-game-updates-count="">'+(petCount+1)),code,route),/pet total/);
  assert.equal(d.querySelectorAll('#bamboo [data-utility-skill]').length,4);
  assert.equal(d.querySelectorAll('#bamboo [data-pet-handbook] li').length,3);
  assert.equal(d.querySelectorAll('#bamboo tbody tr').length,105);
  assert(d.querySelector('#bamboo').textContent.includes(c.handbook.extraEffect));
  assert(d.querySelector('meta[name=description]').content.includes(c.name));
  assert.throws(()=>U.validateOwnership(page.replace('data-utility-skill="1"','data-utility-skill="99"'),code,route),/Unreviewed update content/);
  const updates=parseHTML(U.render(code,'/'+code+'/updates/')).document;
  for(const item of items[code])assert(updates.querySelector('#items-26400').textContent.includes(item.name));
 }
});

test('official update coverage separates reviewed facts from newly discovered notices',()=>{
 const html='<a href="/en/blog/1298"><span>ANNOUNCEMENTS</span><span>12/04/2026</span><div class="title"><span>12/04/2026</span><span>v2.6.600 Patch Notes</span></div><p>Body</p></a>'+
 '<a href="/en/blog/9999"><span>12/12/2026</span><div class="title">New hero</div></a>'+
 '<a href="/en/blog/1206"><span>10/22/2026</span><div class="title">Earlier notice</div></a>';
 const items=M.extractUpdates(html),result=M.coverage(items);
 assert.equal(items[0].title,'v2.6.600 Patch Notes');assert.equal(items[0].publishedAt,'2026-12-04');
 assert.deepEqual(result.reviewed,['official-1298']);assert.deepEqual(result.missing.map(x=>x.id),['official-9999']);
 assert.equal(M.extractUpdates(html+html).length,3,'Repeated mobile links must not duplicate notices');
 assert.equal(M.coverage([{id:'official-new',publishedAt:null}]).missingCount,1,'Undated items must remain reviewable');
});
test('all registered locales carry the same verified update facts without inventing missing costs',()=>{
 assert.deepEqual(U.validateModel(),{locales:21,sections:7});
 assert.equal(U.model.facts.gear.xssrAdditionalEffectStar,10);assert.equal(U.model.facts.gear.starCosts,null,'Not supplied by announcement');
 const g=require('../data/exclusive-gear-266.json');assert.equal(g.profiles.length,26);assert.equal(g.profiles.filter(p=>p.maxStars===10).length,6);assert.equal(g.profiles.reduce((n,p)=>n+p.states.length,0),1346);
 assert.equal(U.model.facts.gear.levelToStarMapping,null);assert.equal(U.model.facts.gear.newSkillValues,null);
 assert.equal(U.model.facts.exploration.maximumStage,1100);assert.equal(U.model.facts.exploration.skillValues,null);
 assert.equal(U.model.facts.events.pointsPerFragment,null);
 for(const {code}of U.locales){const rows=U.news(code);assert.equal(rows.length,4);assert(rows.every(r=>typeof r.title==='string'&&!r.title.includes('[object Object]')&&typeof r.excerpt==='string'&&r.excerpt));assert.deepEqual(rows.map(r=>r.date),[...rows.map(r=>r.date)].sort().reverse());}
});
test('update projection preserves retained programs and tables, is repeatable and rejects edited claims',()=>{
 const fixture='<html><head><title>Fixture</title></head><body><main><h1>Retained page</h1><table><tr><td>180</td><td>5</td></tr></table><script>function total(n){return n*60;}</script><a href="https://www.lootbar.com/keep">TEN</a></main></body></html>';
 for(const {code}of U.locales){const route='/'+code+'/tools/',out=U.project(fixture,code,route);assert.equal(U.project(out,code,route),out);assert.equal(U.strip(out),fixture);assert.equal(U.validateOwnership(out,code,route,{required:true}),true);assert(out.includes(U.copy(code).legacyEvent));assert.throws(()=>U.validateOwnership(out.replace(U.copy(code).sections.events[1].split('\n')[0],'Altered point rate: 0'),code,route),/Unreviewed/);assert.throws(()=>U.validateOwnership(out+out,code,route),/Duplicate/);}
});
test('all update links stay in the matching locale or point to the reviewed official article',()=>{
 for(const {code}of U.locales){const html=U.render(code,'/'+code+'/updates/'),d=parseHTML(html).document;
  assert.equal(d.querySelectorAll('.game-update-card').length,7);
  for(const a of d.querySelectorAll('a')){const href=a.getAttribute('href');if(href.startsWith('/')){assert(href.startsWith('/'+code+'/'));const [route,fragment]=href.split('#'),file=path.join(U.ROOT,route,'index.html');assert(fs.existsSync(file),href);if(fragment)assert(parseHTML(fs.readFileSync(file,'utf8')).document.getElementById(fragment),href);}else assert(/^https:\/\/tilesurvivegame\.com\/(?:en|ko|ja|zh-TW|de|ru|fr)\/blog\/\d+$/.test(href));}
 }
});

test('hero EXP notices distinguish the verified cap from the retained table without extending its numbers',()=>{
 const caps=require('../data/hero-growth-caps.json');assert.equal(caps.version.game,'2.6.600');assert.equal(caps.version.build,347);assert(Object.values(caps.heroes).every(h=>h.maxLevel===165));
 const fixture='<html><head><title>EXP</title></head><body><main><h1>Hero EXP</h1><table><tr><td>1</td><td>150</td><td>43.32M</td></tr></table><script type="application/json">{"maximum":150,"total":43320000}</script></main></body></html>';
 for(const {code}of U.locales){const route='/'+code+'/database/hero-exp/',out=U.project(fixture,code,route),d=parseHTML(out).document,notice=d.querySelector('[data-game-update-kind="heroExp"]');assert(U.pages().includes(code+'/database/hero-exp/index.html'));assert.equal(U.kindFor(route),'heroExp');assert.equal(U.strip(out),fixture,'Existing EXP numbers and programs must remain exact');assert.equal(U.project(out,code,route),out);assert(U.validateOwnership(out,code,route,{required:true}));assert.equal(notice.parentElement.tagName,'MAIN');assert.equal(notice.nextElementSibling,null,'Scope notice stays at the end of main outside existing owners');assert.equal(d.querySelector('main h1').textContent,'Hero EXP');assert.equal(notice.querySelector('h2').textContent,U.copy(code).heroExp[0]);assert.equal(notice.querySelector('p').textContent,U.copy(code).heroExp[1]);assert.equal(notice.querySelector('a'),null,'An announcement must not be cited for a client-only cap');assert.throws(()=>U.validateOwnership(out.replace(U.copy(code).heroExp[1],U.copy(code).heroExp[1].replace('165','999')),code,route),/Unreviewed/);}
});
