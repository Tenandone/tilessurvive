'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),cp=require('node:child_process'),path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const M=require('../data/v4-formation.json'),MathModel=require('../js/v4-formation-math'),X=require('./lib/xssr-catalog'),S=require('./sync-xssr-formation');
const ROOT=path.resolve(__dirname,'..'),BASE=JSON.parse(cp.execFileSync('git',['show','43b9eb3c:data/v4-formation.json'],{cwd:ROOT,encoding:'utf8',maxBuffer:32e6}));
function currentHero(old){const h=require('../data/hero-atlas-client.json').heroes.find(h=>h.id===old.id);return{...old,names:h.names,faction:h.factionRaw,type:h.typeRaw,sourceVersion:require('../data/hero-atlas-client.json').version,skills:old.skills.map(s=>({...s,names:h.skills.find(x=>x.clientId===s.clientId)?.names||s.names}))};}
function ready(){const v=MathModel.emptyInput(M);v.front=['furiosa','lava'];v.back=['alita','lucky','rusty'];v.petId='starhorn';v.heroSkillsUnlocked=true;v.serverAgeDays=60;for(const pet of M.pets)v.petStates[pet.id]={owned:true,trainStage:5};return v;}
test('retains all 29 previous calculation heroes and all 70 previous rules exactly',()=>{
 for(const h of BASE.heroes)assert.deepEqual(M.heroes.find(x=>x.id===h.id),currentHero(h));for(const r of BASE.rules)assert.deepEqual(M.rules.find(x=>x.id===r.id),r);
 assert.equal(M.heroes.length,BASE.heroes.length+X.verifiedHeroes().length);assert.equal(M.rules.length,70+S.additions(M).rules.length);assert.deepEqual(M.factionRules,BASE.factionRules);assert.deepEqual(M.pets.slice(0,10),BASE.pets);assert(require('./pc-combat-pets').validate(M));assert.deepEqual(M.heldHeroIds,BASE.heldHeroIds);
 const input=MathModel.emptyInput(M);input.front=['lava','rusty'];input.back=['lucky','tony','maddy'];const oldInput={...input,petStates:Object.fromEntries(BASE.pets.map(p=>[p.id,input.petStates[p.id]]))};assert.deepEqual(MathModel.analyze(input,M),MathModel.analyze(oldInput,BASE));
});
test('verified new heroes work in five slots with source-bound faction rules independent of release',()=>{
 const input=ready(),out=MathModel.analyze(input,M);assert(out.valid&&out.complete);assert.equal(out.heroCount,5);assert.equal(out.liveEligibilityVerified,false);
 assert.deepEqual(out.faction,MathModel.factionDisplay([2,1,3,3,1],BASE));assert(!Object.hasOwn(M.heroes.find(h=>h.id==='alita'),'releaseStatus'));
 assert.equal(X.counts().total,34);assert.equal(X.counts().xssr,6);assert.equal(X.heroes().length,40);assert.deepEqual(X.officialHeroes().map(h=>h.id),[]);assert(M.heroes.some(h=>h.id==='mitch'&&h.sourceVersion.game==='2.6.600'));assert(M.heroes.some(h=>h.id==='vulcan'));assert(M.heroes.some(h=>h.id==='gale'));
 input.front[0]='mitch';assert(MathModel.analyze(input,M).valid);input.front[0]='furiosa';
 input.back[0]='furiosa';assert(MathModel.validateInput(input,M).errors.some(e=>e.code==='duplicate-hero'));
});
test('new pet candidates remain conditional and respond to actual row, training and ownership',()=>{
 let input=ready(),out=MathModel.analyze(input,M),get=(o,h,p)=>o.candidates.find(c=>c.heroId===h&&c.petId===p).grounds[0];
 for(const[h,p]of[['furiosa','fluffy'],['furiosa','hardhead'],['alita','chompy'],['alita','starhorn']])assert.equal(get(out,h,p).readiness,'conditional');
 [input.front[0],input.back[0]]=[input.back[0],input.front[0]];out=MathModel.analyze(input,M);assert(get(out,'furiosa','fluffy').blockers.includes('wrong-row'));assert(get(out,'furiosa','hardhead').blockers.includes('wrong-row'));assert(get(out,'alita','starhorn').blockers.includes('wrong-row'));assert.equal(get(out,'alita','chompy').readiness,'conditional');
 input=ready();input.petStates.hardhead={owned:false,trainStage:5};out=MathModel.analyze(input,M);assert(get(out,'furiosa','hardhead').blockers.includes('pet-not-owned'));
 input.petStates.chompy.trainStage=0;out=MathModel.analyze(input,M);assert(get(out,'alita','chompy').blockers.includes('pet-skill-locked'));
 input.petStates.starhorn.owned=false;assert(MathModel.validateInput(input,M).errors.some(e=>e.code==='pet-not-owned'));
});
test('new rule labels exist in all 21 locales and synchronization is idempotent',()=>{
 for(const f of ['hero-guide-copy','v4-formation-copy']){const copy=require('../data/'+f+'.json');assert.equal(Object.keys(copy.locales).length,21);for(const c of Object.values(copy.locales))for(const r of M.rules.filter(r=>r.origin===S.ORIGIN)){assert(c.reasons[r.reasonKey]);for(const key of r.conditionKeys)assert(c.conditions[key]);}}
 const extra=S.additions(M);assert.deepEqual(extra.heroes,M.heroes.slice(-extra.heroes.length));assert.deepEqual(extra.rules,M.rules.slice(-extra.rules.length));
});
test('PC combat pets keep exact growth and skill gates while utility pets and uncertain Pinchy pairings stay excluded',()=>{
 const PC=require('./pc-combat-pets'),source=require('../data/companions-266.json');assert(PC.validate(M));assert.equal(M.pets.length,12);assert.equal(M.rules.length,84);
 for(const id of PC.ids){const pet=M.pets.find(p=>p.id===id),raw=source.pets.find(p=>p.id===id),g=MathModel.petGrowth(id,1,100,0,5,M);assert.equal(g.experience,raw.levels.slice(0,99).reduce((n,r)=>n+BigInt(r.exp),0n).toString());assert.deepEqual(g.materials,[{itemId:raw.fragment.clientId,quantity:raw.training.flatMap(r=>r.cost).reduce((n,c)=>n+BigInt(c.quantity),0n).toString()}]);assert.deepEqual(pet.stages.map(s=>s.skillLevels),raw.stages.map(s=>s.skillLevels));assert(pet.hatchOptions[0].baseSeconds>0);assert(M.items.some(i=>i.clientId===raw.fragment.clientId));}
 const input=ready();input.back[0]='gale';input.petId='stellar';input.petStates.stellar.trainStage=1;const ground=o=>o.candidates.find(c=>c.heroId==='gale'&&c.petId==='stellar').grounds[0];assert(ground(MathModel.analyze(input,M)).blockers.includes('pet-skill-locked'));input.petStates.stellar.trainStage=2;assert.equal(ground(MathModel.analyze(input,M)).readiness,'conditional');input.heroSkillsUnlocked=false;assert(ground(MathModel.analyze(input,M)).blockers.includes('hero-skills-locked'));assert(M.rules.filter(r=>r.petId==='stellar').every(r=>r.petSkillIds.length===1&&r.petSkillIds[0]===25401444));assert(!M.rules.some(r=>r.petId==='pinchy'));
 for(const id of ['bamboo','puffy']){input.petId=id;assert(!MathModel.validateInput(input,M).valid);}const altered=structuredClone(M);altered.pets.find(p=>p.id==='stellar').stages[2].skillLevels[1]=9;assert.throws(()=>PC.validate(altered));
});
test('all 21 formation UIs can select each new combat pet with real artwork and named growth materials',()=>{
 const {parseHTML}=require('linkedom'),UI=require('../js/v4-formation-ui'),copy=require('../data/v4-formation-copy.json').locales;
 for(const locale of Object.keys(copy))for(const petId of ['pinchy','stellar']){const {document}=parseHTML('<main id="host"></main>'),host=document.querySelector('main');const api=UI.mount({host,model:M,copy:copy[locale],locale,numberLocale:locale});const input=ready();input.petId=petId;api.restore(input);assert(!/undefined|NaN/.test(host.textContent));assert(UI.petImageSrc(petId));}
});
test('new combat pet duplicate fragments reproduce the indexed PC source when the authorized capture is available',{skip:!process.env.TILES_PC_266_ROOT},()=>{
 const capture=require('./build-xssr-details').createCapture(process.env.TILES_PC_266_ROOT),rows=capture.table('pet_base');for(const id of ['pinchy','stellar']){const pet=M.pets.find(p=>p.id===id),raw=rows.find(r=>r.InternalId===pet.clientId);assert(raw);assert.equal(raw.PetType,1);assert.equal(pet.quality,raw.Quality);assert.deepEqual(pet.duplicateMarks,raw.DuplicateFragmentItem.map(r=>({itemId:r.key,quantity:r.value})));}
});
test('synchronization reads and normalizes the current registry in one pass and repeats without drift',t=>{
 const fixture=fs.mkdtempSync(path.join(os.tmpdir(),'tiles-xssr-sync-'));
 t.after(()=>fs.rmSync(fixture,{recursive:true,force:true}));fs.mkdirSync(path.join(fixture,'data'));
 const files=['v4-formation','xssr-heroes','hero-guide-copy','v4-formation-copy'];
 for(const id of files)fs.copyFileSync(path.join(ROOT,'data',id+'.json'),path.join(fixture,'data',id+'.json'));
 const file=path.join(fixture,'data/xssr-heroes.json'),registry=JSON.parse(fs.readFileSync(file,'utf8')),alita=registry.heroes.find(h=>h.id==='alita');
 alita.names.ko={value:'Alita',status:'english-fallback',cohort:'previous-capture'};
 // This source-only provenance change distinguishes the fresh file from the
 // module-cached registry without changing a verified hero name.
 alita.names.en.cohort='fresh-registry-fixture';fs.writeFileSync(file,JSON.stringify(registry));
 const cached=structuredClone(require('../data/xssr-heroes.json'));
 S.sync({root:fixture});
 const first=Object.fromEntries(files.map(id=>[id,fs.readFileSync(path.join(fixture,'data',id+'.json'),'utf8')])),normalized=JSON.parse(first['xssr-heroes']),formation=JSON.parse(first['v4-formation']),hero=formation.heroes.find(h=>h.id==='alita'),detail=require('../data/xssr-details.json').heroes.alita;
 assert.deepEqual(hero.names,normalized.heroes.find(h=>h.id==='alita').names,'The first pass must consume the newly normalized registry');
 assert.equal(hero.names.ko.value,detail.names.ko);assert.equal(hero.names.ko.cohort,'retained-client-'+(detail.version||require('../data/xssr-details.json').version).game);assert.equal(hero.names.en.cohort,'fresh-registry-fixture');
 for(const h of BASE.heroes)assert.deepEqual(formation.heroes.find(x=>x.id===h.id),currentHero(h));for(const r of BASE.rules)assert.deepEqual(formation.rules.find(x=>x.id===r.id),r);
 S.sync({root:fixture});for(const id of files)assert.equal(fs.readFileSync(path.join(fixture,'data',id+'.json'),'utf8'),first[id],id+' must be byte-identical after a second pass');
 assert.deepEqual(require('../data/xssr-heroes.json'),cached,'Fixture synchronization must not mutate the cached public registry');
});
