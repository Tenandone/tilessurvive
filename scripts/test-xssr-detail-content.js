'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{parseHTML}=require('linkedom');
const D=require('./xssr-details-data'),R=require('./xssr-detail-content'),Calc=require('../js/xssr-growth-calculator');
test('selected PC hero fragments use bound authentic artwork and Gale has no visible English material fallback',()=>{
 const crypto=require('node:crypto'),P=require('../data/xssr-presentation.json'),copy=require('../data/xssr-detail-copy.json').locales;
 for(const id of ['mitch','vulcan','gale']){const h=D.record(id),item=D.data.items[h.recruitment.cost.itemId],art=item.icon;assert.equal(art.nativeKey,'sp_avatar_survivor_'+id+'_debris');assert.deepEqual(P.heroes[id].fragmentIcon,art);assert.deepEqual(P.byNativeKey[art.nativeKey],art);assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,'..',art.src))).digest('hex'),art.sha256);for(const l of Object.keys(copy)){const d=parseHTML(R.render(h,l)).document,img=d.querySelector('[data-xssr-fragment]');assert.equal(img.getAttribute('src'),art.src);assert.equal(img.getAttribute('alt'),item.names[l]);if(id==='gale'&&!['en','ko','zh-cn'].includes(l))assert.equal(item.names[l],h.names[l]+' · '+copy[l].ui.fragments);}}
});
test('All numerically documented heroes render localized data and only verified images',()=>{
 assert(R.validate());
 for(const locale of Object.keys(require('../data/xssr-detail-copy.json').locales))for(const h of D.heroes()){
  const html=R.render(h,locale),doc=parseHTML(html).document;
  assert.equal(doc.querySelectorAll('[data-xssr-skill]').length,4);
  assert.equal(doc.querySelectorAll('[data-xssr-skill-level]').length,4);
  assert.equal(doc.querySelectorAll('[data-xssr-table="rank"] tbody tr').length,10);
  assert.equal(doc.querySelectorAll('[data-gear-profile="'+h.id+'"] tbody tr').length,61);
  assert.equal(doc.querySelectorAll('[data-hp-pair]').length,require('./hero-guide-pet-cards').groupsForHero(h.id).length);
  assert.equal(doc.querySelectorAll('#hero-pet-connections').length,1);assert(doc.getElementById(h.id+'-pets'));
  assert(doc.querySelector('[data-xssr-universal]'));
  assert(!doc.querySelector('[data-xssr-table="rank"]').textContent.includes('not displayed star'));
  assert.equal(doc.querySelectorAll('[data-xssr-skill] > img').length,h.skills.filter(s=>s.icon?.src).length);
  for(const img of doc.querySelectorAll('img'))assert(fs.existsSync(path.join(__dirname,'..',img.getAttribute('src'))));
  assert(!/\{\d+\}|<color|C:\\Users|Documents\\New project|undefined/.test(html));
 }
});
test('Growth ranges exclude recruitment and already-completed stages',()=>{
 for(const h of D.heroes()){
  const rank=R.calculatorConfig(h,'rank','en');
  assert.equal(Calc.calculate(rank.rows,0,10),3049);
  assert.equal(Calc.calculate(rank.rows,0,1),24);
  assert.equal(Calc.calculate(rank.rows,2,3),165);
  assert.equal(Calc.calculate(rank.rows,10,10),0);
  const gear=require('../data/exclusive-gear-266.json').profiles.find(p=>p.heroId===h.id);assert.equal(gear.states.at(-1).cumulative,650);assert.equal(gear.states[0].cost,10);assert.equal(gear.maxStars,10);
  assert.throws(()=>Calc.calculate(rank.rows,8,7));
  assert.throws(()=>Calc.calculate(rank.rows,-1,1));
  assert.throws(()=>Calc.calculate(rank.rows,0,11));
  assert.throws(()=>Calc.calculate(rank.rows,0.5,1));
 }
});
test('Browser controls update selected skill values and reject reversed growth ranges',()=>{
 const doc=parseHTML(R.render('alita','en')).document;Calc.init(doc);Calc.init(doc);
 const panel=doc.querySelector('[data-xssr-calculator]'),from=panel.querySelector('[data-xssr-from]'),to=panel.querySelector('[data-xssr-to]');
 Object.defineProperty(from,'value',{value:'2',writable:true});Object.defineProperty(to,'value',{value:'3',writable:true});
 panel.querySelector('[data-xssr-calculate]').dispatchEvent(new doc.defaultView.Event('click'));
 assert.match(panel.querySelector('output').textContent,/165/);
 from.value='4';from.dispatchEvent(new doc.defaultView.Event('change'));assert.equal(panel.querySelector('output').getAttribute('data-error'),'true');
 const skill=doc.querySelector('[data-xssr-skill="25401407"]'),selector=skill.querySelector('select');Object.defineProperty(selector,'value',{value:'50'});selector.dispatchEvent(new doc.defaultView.Event('change'));
 assert.match(skill.querySelector('[data-xssr-skill-text]').textContent,/22\.35/);assert(!/22\.35%/.test(skill.textContent));
});
test('Native and authored skill texts retain independently verified numeric units',()=>{
 const alita=D.record('alita'),furiosa=D.record('furiosa'),lava=D.record('lava');
 assert.match(R.skillText(furiosa,furiosa.skills[1],50,'en'),/521\.5%/);
 assert.match(R.skillText(furiosa,furiosa.skills[1],50,'ko'),/968\.5%/);
 assert.match(R.skillText(alita,alita.skills[0],50,'fr'),/149%/);
 assert.match(R.skillText(alita,alita.skills[2],50,'en'),/22\.35(?!%)/);
 assert.match(R.skillText(lava,lava.skills[1],50,'vi'),/1192%/);
 assert.match(R.skillText(lava,lava.skills[2],50,'nb'),/11\.175%/);
});

test('Captured Alita translations replace the old authored-name fallback without false attribution',()=>{
 const c=require('../data/xssr-detail-copy.json'),alita=D.record('alita');
 for(const locale of Object.keys(c.locales)){
  const doc=parseHTML(R.render(alita,locale)).document,notes=[...doc.querySelectorAll('[data-xssr-authored-name]')];assert.equal(notes.length,0);
  for(const skill of alita.skills)assert.equal(doc.querySelector('[data-xssr-skill="'+skill.clientId+'"] h3').textContent,skill.names[locale]);
  for(const id of ['lava','furiosa'])assert.equal(parseHTML(R.render(id,locale)).document.querySelectorAll('[data-xssr-authored-name]').length,0);
 }
});
