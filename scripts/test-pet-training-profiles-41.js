'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),crypto=require('crypto'),vm=require('vm'),{execFileSync}=require('node:child_process'),{parseHTML}=require('linkedom');
const root=path.resolve(__dirname,'..'),D=require('../data/foundation-40/pet-training-profiles-41.json'),G=require('../data/foundation-40/starhorn-growth.json'),N=require('../data/foundation-40/official-character-locales.json'),M=require('../js/pet-training-profiles-41'),legacy=require('../js/database-22');
const P50=require('./data-presentation-50-test-allowances');
const langs=['ko','en','ja','ru','zh-tw'],ids=['snowball','dodo','buckler','fluffy','hardhead','shadow','starhorn'],base='ebe0cd9f738e1c4e497ad17934139618a40c43f6',sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const imageManifest=require('../data/foundation-40/pet-training-image-assets-41.json'),{imageSize}=require('image-size');
const S=require('./build-v6-system'),HP=require('./build-hero-pet-pages'),P2=require('./build-pets-phase2'),V3=require('./build-v3-platform');
const locales=require('../data/i18n/locales.json').locales,taskStart='c24bf28940a8e2322b71764140e3c687377e12a1';
function sourcePage(l,id=''){
 const route='/'+l+'/database/pet-system/'+(id?id+'/':''),html=fs.readFileSync(path.join(root,route,'index.html'),'utf8');S.validateOwnership(html,l,route);HP.validateOwnership(html,l);
 const d=parseHTML(S.strip(html)).document;
 // Validate complete later-owned content before excluding it from legacy-image comparisons.
 d.querySelectorAll('[data-hero-pet-owned="pets"]').forEach(n=>n.remove());
 for(const n of d.querySelectorAll('[data-pets-phase2-entry]')){assert.equal(n.outerHTML,parseHTML(P2.hubSection(l)).document.querySelector('[data-pets-phase2-entry]').outerHTML);n.remove();}
 return d;
}
const page=l=>sourcePage(l);
function assertAlternates(d,id=''){
 const wanted=locales.map(l=>[l.hreflang.toLowerCase(),'https://tilessurvive.net/'+l.code+'/database/pet-system/'+(id?id+'/':'')]);wanted.push(['x-default','https://tilessurvive.net/en/database/pet-system/'+(id?id+'/':'')]);
 assert.deepEqual([...d.querySelectorAll('link[rel="alternate"][hreflang]')].map(n=>[n.hreflang.toLowerCase(),n.href]).sort(),wanted.sort());
}
test('seven reviewed profiles pin official item labels and exact stage costs',()=>{
 assert.equal(sha(JSON.stringify(D)),'d4fca81b17a8d49bd5e5488e1c49db58ef6867bf63b8d78a4e9f4f16cfc7c779');assert.deepEqual(D.pets.map(p=>p.id),ids);assert.equal(D.calculationScope,'completed-stage-boundaries');assert.deepEqual(D.stageRange,[0,5]);
 for(const p of D.pets){assert.deepEqual(p.names,N.pets.find(n=>n.id===p.id).names);assert.equal(p.maxStage,5);assert.equal(p.trainingRows.length,5);assert.deepEqual(p.trainingRows.map(r=>r.cost),[100,200,400,600,700]);assert.equal(p.trainingRows.reduce((s,r)=>s+r.cost,0),2000);p.trainingRows.forEach((r,i)=>{assert.equal(r.from,i);assert.equal(r.to,i+1);assert.equal(r.steps,20);assert.equal(r.cost,r.stepCost*r.steps);});for(const l of langs)assert(p.resourceNames[l]);}
 assert.equal(new Set(D.pets.map(p=>p.resourceNames.ko)).size,7);
});
test('all 147 stage ranges equal explicit row sums; all Starhorn outputs preserve original arithmetic',()=>{
 let checked=0;for(const p of D.pets)for(let from=0;from<=5;from++)for(let to=from;to<=5;to++){const total=p.trainingRows.filter(r=>r.from>=from&&r.to<=to).reduce((s,r)=>s+r.cost,0);for(const held of [0,25,10000])assert.deepEqual(M.calculate(p,from,to,held),{total,held,shortage:Math.max(0,total-held)});if(p.id==='starhorn')assert.deepEqual(M.calculate(p,from,to,25),legacy.calculate(G.trainingRows,from,to,25));checked++;}assert.equal(checked,147);
});
test('invalid, duplicate and missing transitions never produce a plausible total',()=>{
 const p=D.pets[0];for(const args of [[-1,1],[0,6],[4,3],[0.5,1],[NaN,1],[0,1,-1],[0,1,0.5],[0,1,Number.MAX_SAFE_INTEGER+1],[0,1,Infinity]])assert.equal(M.calculate(p,...args).error,'invalid');assert.equal(M.calculate(null,0,5).error,'invalid');assert.equal(M.calculate({...p,trainingRows:p.trainingRows.slice(1)},0,5).error,'missing');assert.equal(M.calculate({...p,trainingRows:[...p.trainingRows,p.trainingRows[0]]},0,1).error,'missing');
});
test('five pages retain exact original calculator payloads, numeric rows, SEO, images and affiliate links',()=>{
 for(const l of langs){const file=l+'/database/pet-system/index.html',old=parseHTML(execFileSync('git',['show',base+':'+file],{cwd:root,encoding:'utf8',maxBuffer:4e6})).document,d=page(l);assertAlternates(d);
  for(const kind of ['petExp','petTraining']){const sel=`[data-growth-form="${kind}"]`;assert.equal(d.querySelector(sel+' script').textContent,old.querySelector(sel+' script').textContent);for(const name of ['from','to','held'])for(const attr of ['min','max','step','value'])assert.equal(d.querySelector(sel+` [name="${name}"]`).getAttribute(attr),old.querySelector(sel+` [name="${name}"]`).getAttribute(attr));}
  const extract=(doc,sel,attrs)=>[...doc.querySelectorAll(sel)].map(n=>attrs.map(a=>n.getAttribute(a)));assert.deepEqual(extract(d,'link[rel="canonical"]',['rel','href']),extract(old,'link[rel="canonical"]',['rel','href']));assert.deepEqual(extract(d,'main img:not([data-pet-imprint-41])',['src','alt','width','height']),extract(old,'main img',['src','alt','width','height']));assert.equal(d.querySelectorAll('main img').length,old.querySelectorAll('main img').length+7);assert.deepEqual(extract(d,'a[href*="lootbar"]',['href','rel']),extract(old,'a[href*="lootbar"]',['href','rel']));
  const f=d.querySelector('[data-growth-form="petTraining"]'),table=d.getElementById(f.dataset.growthTable);assert.deepEqual([...table.querySelectorAll('tbody tr')].map(x=>x.textContent),[...old.getElementById(f.dataset.growthTable).querySelectorAll('tbody tr')].map(x=>x.textContent));assert.equal(d.querySelectorAll('[data-pet-exp-selector-40]').length,1);assert.equal(d.querySelectorAll('#pet-training-items-41 tbody tr').length,7);assert.equal(d.querySelector('#pet-training-items-41').parentElement.closest('.ts-table-wrap'),null,'Material details must not nest inside the training table scroll region');const scripts=[...d.querySelectorAll('script[src]')].filter(n=>new URL(n.src,'https://tilessurvive.net').pathname==='/js/pet-training-profiles-41.js');assert.equal(scripts.length,1);assert.equal(new URL(scripts[0].src,'https://tilessurvive.net').searchParams.get('v'),sha(fs.readFileSync(path.join(root,'js/pet-training-profiles-41.js'))).slice(0,12));assert.equal(d.querySelectorAll('[id]').length,new Set([...d.querySelectorAll('[id]')].map(x=>x.id)).size);
 }
});
test('exactly seven approved lossless imprint images have safe metadata, real hashes and accessible fixed-size consumers',()=>{
 assert.equal(sha(JSON.stringify(imageManifest)),'4a4fe49dfcc76e3ec4306fee1752ff47905caea4f115bb341fb6c585150e7813');
 assert.deepEqual(Object.keys(imageManifest).sort(),['assets','version']);assert.equal(imageManifest.version,1);assert.deepEqual(imageManifest.assets.map(a=>a.entity),ids);
 assert.deepEqual(fs.readdirSync(path.join(root,'img/game-41/pet-imprints')).sort(),ids.map(id=>id+'.webp').sort());
 for(const a of imageManifest.assets){assert.deepEqual(Object.keys(a).sort(),['bytes','entity','height','id','kind','sha256','src','version','width']);assert.equal(a.id,'pet-imprint:'+a.entity);assert.equal(a.kind,'pet-imprint');assert.equal(a.src,`/img/game-41/pet-imprints/${a.entity}.webp`);assert.equal(a.version,'2.6.200');const raw=fs.readFileSync(path.join(root,a.src)),size=imageSize(raw);assert.equal(raw.length,a.bytes);assert.equal(sha(raw),a.sha256);assert.equal(size.type,'webp');assert.deepEqual([size.width,size.height,a.width,a.height],[128,128,128,128]);}
 for(const lang of langs){const d=page(lang),images=[...d.querySelectorAll('main img[data-pet-imprint-41]')];assert.equal(images.length,7);for(const [i,img] of images.entries()){assert.equal(img.getAttribute('data-pet-imprint-41'),ids[i]);assert.equal(img.src,imageManifest.assets[i].src);assert.equal(img.getAttribute('width'),'32');assert.equal(img.getAttribute('height'),'32');assert.equal(img.getAttribute('alt'),'');assert.equal(img.getAttribute('loading'),'lazy');assert(img.closest('#pet-training-items-41'));assert.equal(img.parentElement.textContent,D.pets[i].resourceNames[lang]);}}
 for(const file of ['data/foundation-40/image-assets.json',...langs.map(l=>`${l}/database/pet-system/starhorn/index.html`)]) {
  let expected=execFileSync('git',['show',base+':'+file],{cwd:root,encoding:'utf8'}).replaceAll('\r\n','\n');
  if(file.endsWith('/starhorn/index.html')) {
   const locale=file.split('/')[0],route='/'+file.replace(/index\.html$/,''),current=fs.readFileSync(path.join(root,file),'utf8');
   S.validateOwnership(current,locale,route);HP.validateOwnership(current,locale);assertAlternates(parseHTML(current).document,'starhorn');
   const approved=execFileSync('git',['show',taskStart+':'+file],{cwd:root,encoding:'utf8',maxBuffer:8e6});
   const answers=require('./answer-guide-content');
   const inherited=HP.project(V3.project(approved,locale,route),locale);
   const projected=S.project(answers.project(inherited,locale,route),locale,route);
   answers.validateAndStrip(S.strip(current),locale,route,{required:true});
   assert.equal(parseHTML(current).document.documentElement.outerHTML,parseHTML(projected).document.documentElement.outerHTML,file+' exact current page outside approved analytics/presentation owners');
  } else P50.equal(fs.readFileSync(path.join(root,file),'utf8'),expected,file);
 }
});
test('actual client keeps shared pet selection, inventory labels and reset behavior synchronized',()=>{
 for(const l of langs){const {document:d,window}=parseHTML(fs.readFileSync(path.join(root,l,'database/pet-system/index.html'),'utf8')),form=d.querySelector('[data-growth-form="petTraining"]'),exp=d.querySelector('[data-growth-form="petExp"]'),select=exp.querySelector('[name="pet"]'),trainingSelect=form.querySelector('[name="pet"]'),formListeners=[],docListeners=[],resetListeners=[],expListeners=[],expResetListeners=[];let selected='starhorn',trainingSelected='starhorn',dispatches=0;
  Object.defineProperty(select,'value',{get:()=>selected,set:x=>selected=x});Object.defineProperty(trainingSelect,'value',{get:()=>trainingSelected,set:x=>trainingSelected=x});form.addEventListener=(type,fn,capture)=>formListeners.push({type,fn,capture});d.addEventListener=(type,fn,capture)=>docListeners.push({type,fn,capture});exp.addEventListener=(type,fn,capture)=>expListeners.push({type,fn,capture});form.querySelector('[data-growth-reset]').addEventListener=(type,fn,capture)=>resetListeners.push({type,fn,capture});
  exp.querySelector('[data-growth-reset]').addEventListener=(type,fn,capture)=>expResetListeners.push({type,fn,capture});
  const context={window,globalThis:window};window.TS_MATH=require('../js/platform-math');vm.runInNewContext(fs.readFileSync(path.join(root,'js/pet-exp-profiles-40.js'),'utf8'),context);vm.runInNewContext(fs.readFileSync(path.join(root,'js/pet-training-profiles-41.js'),'utf8'),context);
  select.dispatchEvent=event=>{assert.equal(event.type,'change');assert(event.bubbles);dispatches++;for(const listener of docListeners.filter(x=>x.type==='change'))listener.fn({target:select});for(const listener of expListeners.filter(x=>x.type==='change'))listener.fn({target:select,stopImmediatePropagation(){}});};
  assert.equal(form.querySelector('output').dataset.result,'2000');assert(formListeners.every(x=>x.capture));assert(docListeners.every(x=>x.capture));assert.deepEqual([...trainingSelect.querySelectorAll('option')].map(o=>[o.value,o.textContent]),D.pets.map(p=>[p.id,p.names[l]]));
  for(const p of D.pets){selected=p.id;docListeners.find(x=>x.type==='change').fn({target:select});assert.equal(trainingSelected,p.id);assert(form.querySelector('output').textContent.includes(p.resourceNames[l]));}
  for(const p of D.pets){trainingSelected=p.id;formListeners.find(x=>x.type==='change').fn({target:trainingSelect,stopImmediatePropagation(){}});assert.equal(selected,p.id);assert.equal(trainingSelected,p.id);assert(form.querySelector('output').textContent.includes(p.resourceNames[l]));if(p.id!=='starhorn'){assert(exp.querySelector('output').textContent.includes(p.names[l]));const rows=require('../data/foundation-40/pet-exp-profiles.json').pets.find(x=>x.id===p.id).expRows,total=rows.filter(r=>r.from>=Number(exp.querySelector('[name=from]').value)&&r.to<=Number(exp.querySelector('[name=to]').value)).reduce((s,r)=>s+r.cost,0);assert.equal(Number(exp.querySelector('output').dataset.result),total);}}
  assert.equal(dispatches,7);selected='dodo';form.querySelector('[name="from"]').value='1';form.querySelector('[name="to"]').value='3';form.querySelector('[name="held"]').value='25';let stopped=false;formListeners[0].fn({target:form,stopImmediatePropagation(){stopped=true}});assert(stopped);assert.equal(form.querySelector('output').dataset.result,'600');assert.equal(form.querySelector('output').dataset.shortage,'575');selected='snowball';docListeners[0].fn({target:select});assert.equal(trainingSelected,'snowball');assert.equal(form.querySelector('[name="from"]').value,'1');assert.equal(form.querySelector('output').dataset.result,'600');
  resetListeners[0].fn({stopImmediatePropagation(){}});assert.equal(selected,'snowball');assert.equal(form.querySelector('output').dataset.result,'2000');selected='dodo';docListeners[0].fn({target:select});assert.equal(trainingSelected,'dodo');assert.equal(expResetListeners.length,2);for(const listener of expResetListeners)listener.fn({target:exp.querySelector('[data-growth-reset]')});assert.equal(selected,'starhorn');assert.equal(trainingSelected,'starhorn');assert(form.querySelector('output').textContent.includes(D.pets.find(p=>p.id==='starhorn').resourceNames[l]));form.querySelector('[name="to"]').value='-1';formListeners[0].fn({stopImmediatePropagation(){}});assert.equal(form.querySelector('output').dataset.result,'invalid');
 }
});
test('public payload has only curated stage data and original calculation modules stay intact',()=>{
 assert(!/C:\\|audit-results|tscfg:|sourceRecord|sourceSha256|Itemlist|PetTrainStep|NameKey/.test(JSON.stringify(D)));for(const file of ['js/database-22.js','js/platform-math.js','js/pet-exp-profiles-40.js','data/foundation-40/pet-exp-profiles.json'])P50.equal(require('./analytics-instrumentation-preservation').strip(file,fs.readFileSync(path.join(root,file),'utf8')),execFileSync('git',['show',base+':'+file],{cwd:root,encoding:'utf8'}),file);
});
