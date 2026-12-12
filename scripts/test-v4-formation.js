'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const {parseHTML}=require('linkedom'),model=require('../data/v4-formation.json'),math=require('../js/v4-formation-math'),ui=require('../js/v4-formation-ui'),copy=require('../data/v4-formation-copy.json'),builder=require('./build-v4-formation'),X=require('./lib/xssr-catalog');
const ROOT=path.resolve(__dirname,'..'),CORPUS=process.env.TILES_CLIENT_CORPUS||path.resolve(ROOT,'../audit-results/game-observations-20261009/foundation-40'),clone=x=>JSON.parse(JSON.stringify(x));
function filled(){const s=math.emptyInput(model);s.front=['rusty','kiron'];s.back=['lucky','beka','lagnar'];for(const p of model.pets)s.petStates[p.id]={owned:true,trainStage:5};s.heroSkillsUnlocked=true;s.petId='starhorn';return s;}
function dom(locale='en'){const {document,window}=parseHTML('<html><body><div id="host"></div></body></html>');const host=document.querySelector('#host');let changes=0;const api=ui.mount({host,model,copy:copy.locales[locale],locale,numberLocale:locale,onChange:()=>changes++});return {document,window,host,api,changes:()=>changes};}
function choose(d,select,value){for(const o of select.options)o.selected=false;select.querySelector('option[value="'+value+'"]').selected=true;select.dispatchEvent(new d.window.Event('change'));}
test('retained model still reproduces from original CFG, APK constants and prefab bytes alongside explicit new client additions',()=>{
 const result=builder.collect(CORPUS),S=require('./sync-xssr-formation'),supplement=S.additions(model),details=require('../data/xssr-details.json');assert.deepEqual(S.project(result.model),model,'Exact indexed PC hero and combat-pet overlay on independently re-extracted original model');for(const r of result.model.rules)assert.deepEqual(model.rules.find(x=>x.id===r.id),r);assert.deepEqual(model.pets.slice(0,10),result.model.pets);assert(require('./pc-combat-pets').validate(model));assert.equal(result.audit.original.constants['MarchConstant.SURVIVOR_SLOT_MAX'].value,5);
 assert.equal(result.audit.original.positions.length,5);assert.equal(result.audit.summary.rules,70);assert.equal(result.audit.summary.uniqueHeroPetPairs,69);
 for(const file of ['data/hero-pet-relations.json','data/hero-pet-copy.json'])assert.equal(fs.readFileSync(path.join(ROOT,file),'utf8'),cp.execFileSync('git',['show','fe4d8d394b5f4e0624ac8e8be15864e5de5e00b8:'+file],{cwd:ROOT,encoding:'utf8',maxBuffer:16*1024*1024}));
});
test('formation state enforces five fixed slots, base identities, one owned pet, explicit unknowns and safe finite values',()=>{
 const empty=math.emptyInput(model);assert.equal(math.validateInput(empty,model).valid,true);assert.equal(math.analyze(empty,model).complete,false);
 const cases=[s=>s.front.push(null),s=>s.front[0]='not-a-hero',s=>s.front[0]=model.heldHeroIds[0],s=>{s.front[0]='rusty';s.back[0]='rusty';},s=>s.petId='snowball',s=>s.petStates.snowball.trainStage=6,s=>s.petStates.snowball.trainStage=NaN,s=>s.serverAgeDays=Infinity,s=>s.serverAgeDays=-1,s=>s.heroSkillsUnlocked='true',s=>s.petStates.bad={owned:true,trainStage:5},s=>s.extra=true];
 for(const change of cases){const s=clone(empty);change(s);assert.equal(math.validateInput(s,model).valid,false);assert.equal(math.analyze(s,model).liveEligibilityVerified,false);}
 assert.equal(math.validateInput(filled(),model).valid,true);assert.equal(math.analyze(filled(),model).complete,true);assert.equal(math.analyze(filled(),model).liveEligibilityVerified,false);
});
test('retained display coefficients and Ocean wildcard reproduce reviewed compositions without damage predictions',()=>{
 const cases=[[[1,1,1,2,2],1200,0,500],[[1,1,1,1,2],1800,0,500],[[1,1,1,1,1],2500,0,500],[[1,2,3,4,4],400,400,0],[[1,1,4,4,4],1900,600,0],[[4,4,4,4,4],1500,1000,0],[[1,2,3],0,0,0]];
 for(const [ids,h,a,c]of cases){const r=math.factionDisplay(ids,model);assert.deepEqual([r.healthBasisPoints,r.attackBasisPoints,r.counterBasisPoints],[h,a,c]);assert.equal(r.kind,'retained-client-display');}
 for(let mask=0;mask<1024;mask++){let n=mask,ids=[];for(let i=0;i<5;i++){ids.push(n%4+1);n=Math.floor(n/4);}const r=math.factionDisplay(ids,model),counts=[1,2,3].map(f=>ids.filter(x=>x===f).length),o=ids.filter(x=>x===4).length;assert.equal(r.attackBasisPoints,o*200);assert(r.healthBasisPoints>=0);assert.equal(r.counterBasisPoints,Math.max(...counts)>=3&&counts.reduce((a,b)=>a+b,0)>=4&&(counts.includes(4)||counts.includes(5)||counts.includes(3)&&counts.includes(2))?500:0);assert.deepEqual(math.factionDisplay(ids.slice().reverse(),model),r);}
 assert.deepEqual(math.factionComparison([1],[3],model),{leftHits:1,rightHits:0,direction:'left',meaning:'faction-relations-only',liveEligibilityVerified:false});assert.equal(math.factionComparison([4],[1],model).direction,'tie');
});
test('server age and pet training gates preserve unknown states and exact configured thresholds',()=>{
 const s=filled();let a=math.analyze(s,model);assert.equal(a.gates.health.state,'unknown');s.serverAgeDays=6;assert.equal(math.analyze(s,model).gates.counter.state,'below');s.serverAgeDays=7;assert.equal(math.analyze(s,model).gates.counter.state,'met');s.serverAgeDays=20;assert.equal(math.analyze(s,model).gates.health.state,'below');s.serverAgeDays=21;assert.equal(math.analyze(s,model).gates.health.state,'met');s.serverAgeDays=6.5;assert.equal(math.validateInput(s,model).valid,false);
 for(const p of model.pets){assert.deepEqual(p.skills.map(x=>x.unlockStage),[0,2,4,5]);for(let stage=0;stage<=5;stage++){const ss=math.petSkillStates(p,{owned:true,trainStage:stage});assert.deepEqual(ss.map(s=>s.state==='configured-unlocked'),[true,stage>=2,stage>=4,stage>=5]);}assert(math.petSkillStates(p,{owned:true,trainStage:null}).every(s=>s.state==='unknown'));assert(math.petSkillStates(p,{owned:false,trainStage:5}).every(s=>s.state==='unowned'));}
});
test('all 56 new connections cite reviewed Attack-scaling skills and the correct row-specific pet skill',()=>{
 const fresh=model.rules.filter(r=>r.origin==='v4-position-attack');assert.equal(fresh.length,56);assert.equal(new Set(fresh.map(x=>x.heroId)).size,28);assert(!fresh.some(r=>r.heroId==='lagnar'));assert(!model.rules.some(r=>r.heroId==='kiron'&&r.reasonKey==='defense-window'));
 for(const r of fresh){const h=model.heroes.find(h=>h.id===r.heroId),p=model.pets.find(p=>p.id===r.petId);assert.deepEqual(r.heroSkillIds,[h.attackScalingSkillId]);assert.deepEqual(r.petSkillIds,[p.skills[r.requiredRow==='front'?1:0].clientId]);assert(r.conditionKeys.includes('attack-modifier-applies'));assert(r.cautionKeys.includes('modifier-order-unverified'));assert.equal(r.status,'data-based');}
 const s=filled(),a=math.analyze(s,model);assert.equal(a.candidates.filter(c=>c.heroId==='rusty'&&c.petId==='starhorn').length,1);const rusty=a.candidates.find(c=>c.heroId==='rusty'&&c.petId==='starhorn');assert.equal(rusty.grounds.length,2);assert(rusty.grounds.find(g=>g.requiredRow==='back').blockers.includes('wrong-row'));assert(!rusty.grounds.find(g=>g.reasonKey==='max-health-shield').blockers.includes('wrong-row'));
 const kiron=a.candidates.find(c=>c.heroId==='kiron'&&c.petId==='hardhead');assert.equal(kiron.grounds[0].readiness,'conditional');s.petStates.hardhead.trainStage=0;assert(math.analyze(s,model).candidates.find(c=>c.heroId==='kiron'&&c.petId==='hardhead').grounds[0].blockers.includes('pet-skill-locked'));s.heroSkillsUnlocked=null;assert(math.analyze(s,model).candidates.every(c=>c.grounds.every(g=>g.blockers.includes('hero-skills-unknown'))));
});
test('pet experience and whole-stage material ranges exactly sum all retained rows with decimal-safe results',()=>{
 for(const p of model.pets){for(let from=1;from<=100;from++){let expected=0n;for(let to=from;to<=100;to++){const r=math.petGrowth(p.id,from,to,0,0,model);assert.equal(r.experience,expected.toString());if(to<100)expected+=BigInt(p.levelExp[to-1]);}}for(let from=0;from<=5;from++)for(let to=from;to<=5;to++){const actual=math.petGrowth(p.id,1,1,from,to,model),expected={};for(let i=from;i<to;i++)for(const c of p.stages[i].fullStageMaterialCosts)expected[c.itemId]=(expected[c.itemId]||0)+c.quantity;assert.deepEqual(actual.materials,Object.entries(expected).map(([itemId,quantity])=>({itemId:Number(itemId),quantity:String(quantity)})));}}
 for(const args of [['bad',1,2,0,1],['snowball',2,1,0,1],['snowball',1,101,0,1],['snowball',1,2,3,2],['snowball',1,2,0,NaN]])assert.throws(()=>math.petGrowth(...args,model));
});
test('localized copy covers every emitted message, condition and target without exposing raw codes',()=>{
 assert.deepEqual(Object.keys(copy.locales).sort(),require('../data/i18n/locales.json').locales.map(l=>l.code).sort());assert.equal(Object.keys(copy.locales).length,21);
 for(const [locale,c]of Object.entries(copy.locales)){assert.deepEqual(Object.keys(c.ui).sort(),Object.keys(copy.locales.en.ui).sort(),locale);assert.deepEqual(Object.keys(c.messages).sort(),Object.keys(copy.locales.en.messages).sort(),locale);assert.deepEqual(Object.keys(c.targets).sort(),Object.keys(copy.locales.en.targets).sort(),locale);for(const p of model.pets)for(const s of p.skills)assert(c.targets[s.target],locale+':'+s.target);for(const r of model.rules){assert(c.reasons[r.reasonKey]);for(const k of r.conditionKeys)assert(c.conditions[k]);for(const k of r.cautionKeys)assert(c.cautions[k]);}}
});
test('pet growth blank inputs round trip as null and never silently reuse the preceding value',()=>{
 const d=dom();d.api.restore(filled());const input=d.host.querySelector('[data-v4-field="toLevel"]');input.value='';input.dispatchEvent(new d.window.Event('input'));assert.equal(d.api.read().petGrowth.toLevel,null);assert(d.host.querySelector('[data-v4-pet-growth-result]').textContent.includes(copy.locales.en.messages['invalid-growth']));const state=d.api.read();d.api.restore(state);assert.equal(input.value,'');assert(!JSON.stringify(state).includes('NaN'));assert.equal(math.validateInput(state,model).valid,true);input.value='20';input.dispatchEvent(new d.window.Event('input'));assert.equal(d.api.read().petGrowth.toLevel,20);const age=d.host.querySelector('[data-v4-field="age"]');age.value='100';age.dispatchEvent(new d.window.Event('input'));assert.equal(d.api.read().serverAgeDays,100);age.value='';age.dispatchEvent(new d.window.Event('input'));assert.equal(d.api.read().serverAgeDays,null);const from=d.host.querySelector('[data-v4-field="fromLevel"]');from.value='50';from.dispatchEvent(new d.window.Event('input'));assert.equal(d.api.read().petGrowth.fromLevel,null);assert(d.host.querySelector('[data-v4-pet-growth-result]').textContent.includes(copy.locales.en.messages['invalid-growth']));
});
test('DOM restores atomically without callbacks, prevents duplicate selections and rejects held forms',()=>{
 const d=dom(),s=filled();assert.equal(d.api.restore(s),true);assert.deepEqual(d.api.read(),s);assert.equal(d.changes(),0);assert(d.host.querySelector('[data-v4-field="front-0"]').querySelector('option[value="kiron"]').disabled);assert(!d.host.querySelector('option[value="'+model.heldHeroIds[0]+'"]'));
 const invalid=clone(s);invalid.back[0]='rusty';assert.throws(()=>d.api.restore(invalid));assert.deepEqual(d.api.read(),s);assert.equal(d.changes(),0);choose(d,d.host.querySelector('[data-v4-field="front-0"]'),'tony');assert.equal(d.api.read().front[0],'tony');assert.equal(d.changes(),1);d.api.reset();assert.deepEqual(d.api.read(),math.emptyInput(model));assert.equal(d.changes(),1);
});

test('verified X-SSR client heroes are selectable in all locales while official-only heroes remain discoverable without numeric input',()=>{
 const workbench=require('./v4-workbench-content'),verified=X.verifiedHeroes(),official=X.officialHeroes();
 for(const locale of Object.keys(copy.locales)){
  const config=JSON.parse(parseHTML(workbench.render(locale)).document.querySelector('[data-v4-config]').textContent),{document,window}=parseHTML('<div id="host"></div>'),host=document.querySelector('#host');
  const api=ui.mount({host,model,copy:config.formationCopy,locale});assert.deepEqual(config.formationCopy.xssr.heroes.map(h=>h.id),official.map(h=>h.id));
  for(const {id} of verified){assert(model.heroes.some(x=>x.id===id));assert.equal(host.querySelectorAll('option[value="'+id+'"]').length,5);const option=host.querySelector('[data-v4-field="front-0"] option[value="'+id+'"]');assert(!option.disabled);const attempted=filled();attempted.front[0]=id;assert.equal(math.validateInput(attempted,model).valid,true);assert(api.restore(attempted));assert.equal(api.read().front[0],id);if(model.rules.some(r=>r.heroId===id))assert(host.querySelector('a[href="/'+locale+'/heroes/'+id+'/"]'));else assert.equal(host.querySelectorAll('[data-v4-candidate^="'+id+'|"]').length,0,'No inferred pet pairing');assert(!Object.hasOwn(model.heroes.find(h=>h.id===id),'releaseStatus'));api.reset();}
  const s=host.querySelector('[data-v4-field="front-0"]');for(const o of s.options)o.selected=false;s.querySelector('option[value="furiosa"]').selected=true;s.dispatchEvent(new window.Event('change'));assert.equal(api.read().front[0],'furiosa');
  for(const {id} of official){assert(!model.heroes.some(h=>h.id===id));assert(host.querySelector('[data-v4-official-heroes] a[href="/'+locale+'/heroes/'+id+'/"]'));const options=[...host.querySelectorAll('option[value="'+id+'"]')];assert.equal(options.length,5);assert(options.every(o=>o.disabled&&o.hasAttribute('data-v4-official-only')));const attempted=filled();attempted.front[0]=id;assert.equal(math.validateInput(attempted,model).valid,false);assert.throws(()=>api.restore(attempted));const saved=api.read();for(const o of s.options)o.selected=false;s.querySelector('option[value="'+id+'"]').selected=true;s.dispatchEvent(new window.Event('change'));assert.deepEqual(api.read(),saved,'Programmatic selection cannot bypass unknown client data');}
  api.restore(filled());api.render();assert.equal(host.querySelectorAll('[data-v4-official-only]').length,official.length*5);assert([...host.querySelectorAll('[data-v4-official-only]')].every(o=>o.disabled));
 }
});
test('DOM pet ownership gates deployment; state changes are reflected without activating locked skills',()=>{
 const d=dom(),sel=d.host.querySelector('[data-v4-field="pet"]'),cb=d.host.querySelector('[data-v4-owned="starhorn"]');assert(sel.querySelector('option[value="starhorn"]').disabled);cb.checked=true;cb.dispatchEvent(new d.window.Event('change'));assert(!sel.querySelector('option[value="starhorn"]').disabled);choose(d,sel,'starhorn');assert.equal(d.api.read().petId,'starhorn');assert(d.host.textContent.includes(copy.locales.en.messages['skill-learned-unverified']));cb.checked=false;cb.dispatchEvent(new d.window.Event('change'));assert.equal(d.api.read().petId,null);
});
test('DOM grouping, source-safe text, localized detail URLs and whole-stage calculator remain reviewable',()=>{
 for(const locale of Object.keys(copy.locales)){const d=dom(locale);assert(d.api.restore(filled()));assert.equal(d.host.querySelectorAll('[data-v4-candidate="rusty|starhorn"]').length,1);for(const a of d.host.querySelectorAll('a')){assert(a.getAttribute('href').startsWith('/'+locale+'/'));assert(fs.existsSync(path.join(ROOT,a.getAttribute('href'),'index.html')));}assert(!d.host.textContent.includes('undefined'));assert(!d.host.querySelector('script'));assert(d.host.querySelector('[data-v4-pet-growth-result]').textContent.includes(copy.locales[locale].ui.experience));}
 const {document}=parseHTML('<div id="x"></div>'),tampered=clone(model);tampered.heroes[0].names.en.value='<img src=x onerror=alert(1)>';ui.mount({host:document.querySelector('#x'),model:tampered,copy:copy.locales.en,locale:'en'});assert(!document.querySelector('img'));
});
test('120 editorial pet skill labels bind exact locale catalog entries while retaining English fallback evidence',()=>{
 const Display=require('./pet-display-labels'),before=JSON.stringify(model),workbench=require('./v4-workbench-content');let count=0;
 for(const locale of Object.keys(copy.locales)){
  const config=JSON.parse(parseHTML(workbench.render(locale)).document.querySelector('[data-v4-config]').textContent);
  if(!Display.locales.includes(locale)){assert.deepEqual(Display.dictionary(locale),{});assert(!Object.hasOwn(config.formationCopy,'petSkillDisplayNames'));continue;}
  const exact=require('../data/i18n/messages/'+locale+'.json').exact;
  assert.equal(Object.keys(Display.dictionary(locale)).length,40);assert.deepEqual(config.formationCopy.petSkillDisplayNames,Display.dictionary(locale));
  for(const pet of model.pets.slice(0,10))for(const skill of pet.skills){
   const binding=Display.bindings[locale][skill.clientId],label=Display.name(skill,locale);
   assert.equal(binding.petId,pet.id);assert([skill.names.en.value,pet.names.en.value+' · '+skill.names.en.value].includes(binding.sourceKey));
   assert.equal(label,binding.sourceKey===skill.names.en.value?exact[binding.sourceKey]:exact[binding.sourceKey].split(' · ').at(-1));
   assert.notEqual(label,skill.names.en.value);assert.deepEqual(skill.names[locale],{value:skill.names.en.value,status:'english-fallback'});count++;
  }
  for(const pet of model.pets.slice(10))for(const skill of pet.skills)assert.equal(Display.name(skill,locale),undefined,'Current client additions use their own localized names');
 }
 assert.equal(count,120);assert.equal(JSON.stringify(model),before,'Display projection never mutates original evidence or calculations');
});
test('120 localized pet labels appear in formation, directory, hero cards and answer tables without changing numeric state',()=>{
 const Display=require('./pet-display-labels'),Cards=require('./hero-guide-pet-cards'),Answers=require('./answer-guides/pet'),workbench=require('./v4-workbench-content'),before=JSON.stringify(model);let count=0;
 for(const locale of Display.locales){
  const config=JSON.parse(parseHTML(workbench.render(locale)).document.querySelector('[data-v4-config]').textContent),{document}=parseHTML('<div id="host"></div>'),host=document.querySelector('#host');
  const api=ui.mount({host,model,copy:config.formationCopy,locale}),directory=parseHTML(Cards.renderPets(locale)).document,answers=Answers.guides(locale);
  for(const pet of model.pets.slice(0,10)){
   const state=filled();state.petId=pet.id;const numeric=math.analyze(state,model);api.restore(state);assert.deepEqual(api.read(),state);assert.deepEqual(math.analyze(api.read(),model),numeric);
   const headings=[...host.querySelectorAll('.v4-skill h4')].map(n=>n.textContent),answer=answers.find(g=>g.targetId===pet.id).answers[0];
   for(const [i,skill]of pet.skills.entries()){
    const label=Display.name(skill,locale),node=directory.querySelector('.hp-skill-details [data-hp-skill-id="'+skill.clientId+'"]');
    assert.equal(headings[i],label);assert.equal(node.textContent,label+' · '+Cards.copy(locale).ui.unlockStage+' '+new Intl.NumberFormat(locale).format(skill.unlockStage));assert.equal(answer.table.rows[i][0],label);count++;
   }
  }
  for(const id of ['gale','vulcan','mitch'])for(const node of parseHTML(Cards.renderHero(id,locale)).document.querySelectorAll('[data-hp-skill-id]')){
   const label=Display.dictionary(locale)[node.dataset.hpSkillId];if(label)assert(node.textContent.startsWith(label+' '));
  }
 }
 assert.equal(count,120);assert.equal(JSON.stringify(model),before);
});
