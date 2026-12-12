'use strict';
// A utility pet has no battle slots. Keep its growth tables separate from
// combat formations and from the seven original directory entries.
const assert = require('node:assert/strict');
const pet = require('../data/utility-pet.json');
const items = require('../data/items-26400.json');
const ui = require('../data/xssr-detail-copy.json').locales;
function count() {
  const model=require('../data/companions-266.json');
  const ids=model.pets.map(p=>p.clientId);
  assert.equal(new Set(ids).size,ids.length,'Duplicate pet identity');
  assert.deepEqual(ids,model.registry.petIds,'Pet registry differs from verified profiles');
  return ids.length;
}
const esc = value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
function metadata(locale) {
  const c=pet.locales[locale], title=pet.directory[locale]+' · '+count()+' | TilesSurvive.net';
  const description=(c.name+' · '+c.type+' — '+c.description+' '+c.skills[0].effect.split(/[.。]/)[0]+'.').replace(/\s+/gu,' ').trim();
  return {title,description,'og:title':title,'og:description':description};
}
function validate(codes) {
  assert.deepEqual(Object.keys(pet.locales).sort(),[...codes].sort());
  assert.deepEqual(Object.keys(items).sort(),[...codes].sort());
  assert.deepEqual(pet.version,{game:'2.6.400',build:1546});
  assert.equal(pet.provenance.pet,173800011);
  assert.deepEqual(pet.provenance.itemIds,[210616,210617,210636,210655,210656,210657,210658,210659,210660,210664,210665,210666,210667,210696,210697,210698,210699,210700,210701,210702,210703,210704,210705,210706,210707,210729,210730,210731,210732,210887,210888,210889,210890,210891,210892,210893,210894]);
  assert.deepEqual(pet.provenance.itemCatalogueCohorts,[{"version":{"game":"2.6.400","build":1546},"indexSHA256":"be9a0a4e51fc7b79456695f571a8a8799af2543891136a019b66a1a4451f09bc","itemTableSHA256":"94949537395a907e35a8e9b60e5e3a9ff399d3fe6e8d5b022f6e951269bb2157","itemIds":[210616,210617,210636,210655,210656,210657,210658,210659,210660,210664,210665,210666,210667,210696,210697,210698,210699,210700,210701,210702,210703,210704,210705,210706,210707]},{"version":{"game":"2.6.400","build":1546},"capturedAt":"2026-12-12","indexSHA256":"2cdf370be9390b6a78d8340f552b49adf4f111d22955c916fc15b0dd370d6f9b","itemTableSHA256":"c0987e072bcc5c29e949ce7a934718d66e796a9cb6753043f1e39efe518f8e82","itemIds":[210729,210730,210731,210732,210887,210888,210889,210890,210891,210892,210893,210894],"nativeLocales":["en","ko","ja","zh-tw","de","ru","zh-cn","nl","fr","id","it","pl","pt","es","sv","th","tr","ms"],"siteTranslationLocales":["ar","vi","nb"]}]);
  assert.deepEqual(pet.unlockStages,[0,2,4,5]);
  assert.deepEqual(pet.training.map(t=>t.marks),[100,200,400,600,700,0]);
  assert.equal(pet.levels.length,100);
  pet.levels.forEach((v,i)=>assert(v.level===i+1&&v.exp>=0&&v.power>0));
  assert.deepEqual(pet.rewards,[{stage:1,defense:0.004},{stage:3,egg:1},{stage:5,defense:0.006}]);
  assert.deepEqual(pet.transform,{power:10000,stone:1,attack:450,defense:90,hp:30000,feeding:0.05});
  assert.equal(pet.cooldownHours,24);
  assert.equal(pet.hatchHours,23);
  for (const code of codes) {
    const c=pet.locales[code];
    assert.equal(c.skills.length,4);
    assert.equal(items[code].length,37);
    const strings=[...Object.values(c.handbook).filter(v=>typeof v==='string'),...Object.values(c.handbook.stageTitles),c.name,c.type,c.story,c.description,c.egg,c.mark,c.stage,c.items,c.hatch,...c.skills.flatMap(s=>[s.name,s.effect]),...items[code].flatMap(i=>[i.name,i.description])];
    assert(strings.every(v=>typeof v==='string'&&v.trim()&&!/[<>]|\{\d+\}|undefined|\uFFFD/.test(v)),'Invalid localized pet or item '+code);
  }
}
function table(head,rows) {
  return '<div class="utility-scroll"><table><thead><tr>'+head.map(t=>'<th scope="col">'+esc(t)+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map(row=>'<tr>'+row.map((v,i)=>i?'<td>'+esc(v)+'</td>':'<th scope="row">'+esc(v)+'</th>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
function handbook(locale) {
  const c=pet.locales[locale].handbook,u=ui[locale].ui,t=pet.transform;
  const n=new Intl.NumberFormat(locale).format,percent=new Intl.NumberFormat(locale,{style:'percent',maximumFractionDigits:1}).format;
  const rewards=pet.rewards.map(r=>'<li>'+esc(c.stageTitles[r.stage])+' · '+(r.egg?esc(c.eggName)+' × '+n(r.egg):esc(c.defenseName)+' +'+esc(percent(r.defense)))+'</li>').join('');
  const values=[[c.attackName,t.attack],[c.defenseStatName,t.defense],[c.healthName,t.hp],[u.power,t.power]].map(([key,value])=>esc(key)+' +'+n(value)).join(' · ');
  return '<details data-pet-handbook><summary>'+esc(c.trainingRewardsTitle)+' · '+esc(c.transformTitle)+'</summary><ul>'+rewards+'</ul><p>'+esc(c.eggName)+' — '+esc(c.eggDescription)+'</p><h4>'+esc(c.transformTitle)+' · '+esc(c.stoneName)+' × '+n(t.stone)+'</h4><p>'+esc(c.extraEffect)+'</p><p>'+values+'</p></details>';
}
function profile(locale) {
  const c=pet.locales[locale],u=ui[locale].ui,n=new Intl.NumberFormat(locale).format;
  const hours=new Intl.NumberFormat(locale,{style:'unit',unit:'hour',unitDisplay:'long'}).format(pet.hatchHours);
  const skills=c.skills.map((s,i)=>'<article data-utility-skill="'+i+'"><small>'+esc(c.stage)+' '+n(pet.unlockStages[i])+'</small><h4>'+esc(s.name)+'</h4><p>'+esc(s.effect)+'</p></article>').join('');
  const training=pet.training.filter(t=>t.steps).map(t=>[n(t.stage)+' → '+n(t.stage+1),n(t.steps)+' × '+n(t.marksPerStep),n(t.marks)]);
  const levels=pet.levels.map(v=>[n(v.level),v.exp?n(v.exp):'—',n(v.power)]);
  return '<section id="bamboo" class="utility-profile"><h3>'+esc(c.name)+' · '+esc(c.type)+'</h3><p>'+esc(c.description)+'</p><p>'+esc(c.story)+'</p>'+
    '<p><strong>'+esc(c.egg)+'</strong> · '+esc(c.hatch)+' '+esc(hours)+' · '+esc(u.finalLevel)+' '+n(pet.levels.length)+'</p>'+
    '<div class="utility-skills">'+skills+'</div>'+handbook(locale)+'<details><summary>'+esc(c.mark)+' · '+esc(u.stepCosts)+'</summary>'+table([c.stage,u.quantity,u.total],training)+'</details>'+
    '<details><summary>'+esc(u.level)+' 1–100 · EXP · '+esc(u.power)+'</summary>'+table([u.level,'EXP',u.power],levels)+'</details><small>v'+pet.version.game+' · '+pet.version.build+'</small></section>';
}
function catalogue(locale) {
  const unique=new Map();
  items[locale].forEach((row,i)=>unique.set(JSON.stringify(row),{...row,icon:pet.icons[pet.provenance.itemIds[i]]}));
  return '<details id="items-26400"><summary>'+esc(pet.locales[locale].items)+' · 2.6.400</summary><dl>'+
    [...unique.values()].map(row=>'<dt>'+(row.icon?'<img src="'+esc(row.icon.src)+'" width="48" height="48" alt="" loading="lazy" style="vertical-align:middle;margin-inline-end:.5rem">':'')+esc(row.name)+'</dt><dd>'+esc(row.description)+'</dd>').join('')+'</dl></details>';
}
function link(locale) {
  return '<a href="/'+locale+'/database/pet-system/#bamboo">'+esc(pet.locales[locale].name)+' · '+esc(pet.locales[locale].type)+'</a>';
}
const style='<style>.game-updates .utility-profile{margin-bottom:1rem;scroll-margin-top:6rem}.game-updates .utility-profile h3{font-size:1.45rem}.game-updates .utility-skills{display:grid;gap:.7rem;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr))}.game-updates .utility-skills article{padding:1rem;border-radius:.7rem;background:#eef6f0;color:#1b3e32;overflow-wrap:anywhere}.game-updates .utility-skills h4{margin:.3rem 0;font-size:1.1rem}.game-updates .utility-skills p{margin:0;line-height:1.6}.game-updates details{margin:.7rem 0;border-block-start:1px solid #ccd9d3;overflow-wrap:anywhere}.game-updates summary{cursor:pointer;padding:.75rem 0;font-weight:700}.game-updates .utility-scroll{max-height:25rem;overflow:auto}.game-updates table{width:100%;text-align:start}.game-updates :is(td,th){padding:.55rem;text-align:start}.game-updates dt{font-weight:700}.game-updates dd{margin:0 0 .7rem}</style>';
module.exports={profile,catalogue,metadata,validate,link,style,count};
