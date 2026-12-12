'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),cp=require('node:child_process'),path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const M=require('../data/v4-formation.json'),MathModel=require('../js/v4-formation-math'),X=require('./lib/xssr-catalog'),S=require('./sync-xssr-formation');
const ROOT=path.resolve(__dirname,'..'),BASE=JSON.parse(cp.execFileSync('git',['show','43b9eb3c:data/v4-formation.json'],{cwd:ROOT,encoding:'utf8',maxBuffer:32e6}));
function ready(){const v=MathModel.emptyInput(M);v.front=['furiosa','lava'];v.back=['alita','lucky','rusty'];v.petId='starhorn';v.heroSkillsUnlocked=true;v.serverAgeDays=60;for(const pet of M.pets)v.petStates[pet.id]={owned:true,trainStage:5};return v;}
test('retains all 29 previous calculation heroes and all 70 previous rules exactly',()=>{
 for(const h of BASE.heroes)assert.deepEqual(M.heroes.find(x=>x.id===h.id),h);for(const r of BASE.rules)assert.deepEqual(M.rules.find(x=>x.id===r.id),r);
 assert.equal(M.heroes.length,BASE.heroes.length+X.verifiedHeroes().length);assert.equal(M.rules.length,74);assert.deepEqual(M.factionRules,BASE.factionRules);assert.deepEqual(M.pets,BASE.pets);assert.deepEqual(M.heldHeroIds,BASE.heldHeroIds);
 const input=MathModel.emptyInput(BASE);input.front=['lava','rusty'];input.back=['lucky','tony','maddy'];assert.deepEqual(MathModel.analyze(input,M),MathModel.analyze(input,BASE));
});
test('verified new heroes work in five slots with source-bound faction rules independent of release',()=>{
 const input=ready(),out=MathModel.analyze(input,M);assert(out.valid&&out.complete);assert.equal(out.heroCount,5);assert.equal(out.liveEligibilityVerified,false);
 assert.deepEqual(out.faction,MathModel.factionDisplay([2,1,3,3,1],BASE));assert(!Object.hasOwn(M.heroes.find(h=>h.id==='alita'),'releaseStatus'));
 assert.equal(X.counts().total,33);assert.equal(X.counts().xssr,5);assert.equal(X.heroes().length,39);assert.deepEqual(X.officialHeroes().map(h=>h.id),['vulcan']);assert(M.heroes.some(h=>h.id==='mitch'&&h.sourceVersion.game==='2.6.400'));assert(!M.heroes.some(h=>h.id==='vulcan'));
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
 assert.equal(hero.names.ko.value,detail.names.ko);assert.equal(hero.names.ko.cohort,'retained-client-'+detail.version.game);assert.equal(hero.names.en.cohort,'fresh-registry-fixture');
 for(const h of BASE.heroes)assert.deepEqual(formation.heroes.find(x=>x.id===h.id),h);for(const r of BASE.rules)assert.deepEqual(formation.rules.find(x=>x.id===r.id),r);
 S.sync({root:fixture});for(const id of files)assert.equal(fs.readFileSync(path.join(fixture,'data',id+'.json'),'utf8'),first[id],id+' must be byte-identical after a second pass');
 assert.deepEqual(require('../data/xssr-heroes.json'),cached,'Fixture synchronization must not mutate the cached public registry');
});
