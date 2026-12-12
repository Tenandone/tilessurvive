'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {parseHTML}=require('linkedom');
const {page}=require('./pc-page');
const root=path.resolve(__dirname,'..'),reg=require('../data/i18n/locales.json').locales,M=require('../data/festival-266.json');
const copy=l=>require('../data/festival-266/'+l+'.json'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const winter='events/winter-festival/',season='seasons/golden-voyage/',items='database/items/';
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const stamp=f=>'/'+f+'?v='+crypto.createHash('sha256').update(read(f)).digest('hex').slice(0,12);
const links=l=>'/'+l+'/';
const assets=()=>`<link rel="stylesheet" href="${stamp('css/festival-266.css')}"><script src="${stamp('js/festival-266.js')}" defer></script>`;
const num=(value=0,attr='')=>`<input type="number" min="0" max="1000000000" step="1" inputmode="numeric" required value="${value}" ${attr}>`;
// Multiple rewards link to this page. Only the S5 decoration identifies
// the voyage itself in the published 2.6.600 catalog.
function voyage(l){
 const item=M.items[315];
 assert.equal(item.link,season);
 return {name:copy(l).items[315][0],image:item.image,link:item.link};
}
function meta(l,relative){
 const d=copy(l),t=d.t;
 if(relative===winter)return {title:t.winter+' · '+t.main,description:[t.rules.split(/(?<=[。.!?])\s*/u)[0],t.snow,t.harvest,t.rewards+' · 0–2,100'].join(' '),image:M.items[243].image};
 assert.equal(relative,season);
 return {title:voyage(l).name+' · '+t.season+' · '+t.rewards,description:t.personDesc+' '+t.allyDesc,image:voyage(l).image};
}
function intro(l,relative){
 const d=copy(l),t=d.t,{title,image}=meta(l,relative),url=links(l);
 return `<header class="pc-banner"><img width="80" height="80" src="${image}" alt="${esc(title)}"><div><a href="${url+relative.split('/')[0]}/">${esc(relative===winter?t.event:t.season)}</a> · <a href="${url+items}#collection">${esc(t.items)}</a><h1>${esc(title)}</h1></div></header>`;
}
const prize=(d,rows)=>rows.map(([key,n])=>`<bdi>${esc(d.reward[key])} × ${n}</bdi>`).join(' · ');
const outputs=a=>'<div class="pc-results" aria-live="polite">'+Object.entries(a).map(([key,v])=>`<span>${esc(v)}<output data-value="${key}">—</output></span>`).join('')+'</div>';
function renderWinter(l){
 const d=copy(l),t=d.t,heat=d.reward.at(-1);
 const days=Array.from({length:7},(_,k)=>{
  const tasks=M.missions.filter(m=>m.day===k+1).map(({task,steps})=>{
   const label=n=>esc(t.task[task].replace('{0}',n));
   return `<article class="pc-mission" data-steps="${JSON.stringify(steps)}" data-next="${esc(t.need)}"><label>${label('…')}${num()}</label><output></output>${steps.map(([limit,points])=>`<div class="pc-row" data-limit="${limit}"><b>+${points}</b><span>${label(limit)}</span></div>`).join('')}</article>`;
  }).join('');
  return `<details class="pc-panel"${k===0?' open':''}><summary>${esc(t.day.replace('{0}',k+1))}</summary><div class="pc-boxes">${tasks}</div></details>`;
 }).join('');
 const attacks=M.attacks.map(({type,cost:[ix,n],points})=>{
  const item=d.reward[ix];
  return `<article class="pc-panel" data-plan-266 data-cost="${n}" data-score="${points}"><h3>${esc(t[type])}</h3><p>${esc(item)} × ${n} → +${points} ${esc(t.points)}</p><div class="pc-toolbar"><label>${esc(t.stock)} · ${esc(item)}${num()}</label><label>${esc(t.goals)} · ${esc(t.points)}${num(100,'data-target')}</label><button data-clear type="button">${esc(t.reset)}</button></div>${outputs({attacks:t.attack,points:t.points,spend:t.goals+' · '+item,missing:t.need+' + '+item})}</article>`;
 }).join('');
 return `<article class="pc-fieldguide" data-festival="winter">${intro(l,winter)}<p>${esc(t.rules)}</p><a href="#attacks">${esc(t.snow)} · ${esc(t.harvest)} ↓</a><section data-plan-266><div class="pc-wrap"><h2>${esc(heat)} · ${esc(t.goals)}</h2><div class="pc-toolbar"><label>${esc(t.rewards)}<select data-target>${M.tiers.slice().reverse().map(([points,prizes])=>`<option value="${points}">${points} · ${prizes.map(([ix,n])=>esc(d.reward[ix])+' × '+n).join(' + ')}</option>`).join('')}</select></label><button data-clear type="button">${esc(t.reset)}</button></div>${outputs({points:heat,missing:t.need+' + '+heat})}</div>${days}<details class="pc-wrap" open><summary>${esc(t.rewards)} · ${esc(heat)}</summary>${M.tiers.map(([p,a])=>`<div class="pc-row" data-tier="${p}"><b>${p}</b><span>${prize(d,a)}</span></div>`).join('')}</details></section><h2 id="attacks">${esc(t.attack)} · ${esc(t.points)}</h2>${attacks}<a href="/${l}/tools/event-helper/">${esc(t.event)} · ${esc(t.points)} ↗</a></article>`;
}
function renderSeason(l){
 const d=copy(l),t=d.t;
 const goals=[1,2].map(n=>`<section class="pc-panel"><h2>${esc(n===1?t.personal:t.alliance)} · ${esc(t.rewards)}</h2><p>${esc(n===1?t.personDesc:t.allyDesc)}</p>${M.goals.filter(([kind])=>kind===n).map(([,p,a])=>`<div class="pc-row" data-milestone="${p}"><b>${p}</b><span>${prize(d,a)}</span></div>`).join('')}</section>`).join('');
 const ranks=[2,1].map(n=>`<section class="pc-panel"><h2>${esc(n===1?t.state:t.alliance)} · ${esc(t.rank)}</h2>${M.ranks.filter(([kind])=>kind===n).map(([,lo,hi,p,sets],j)=>`<details data-rank-tier><summary>${n===2?esc(t.ranks[j])+' · ':''}#${lo===hi?lo:lo+'–'+hi} · ${esc(t.points)} ≥ ${p}</summary>${sets.map((a,k)=>a.length?`<div class="pc-row"><b>${esc(t.rewards)} ${k+1}</b><span>${prize(d,a)}</span></div>`:'').join('')}</details>`).join('')}</section>`).join('');
 return `<article class="pc-fieldguide" data-festival="season">${intro(l,season)}<div class="pc-boxes">${goals}</div>${ranks}</article>`;
}
function renderItems(l){
 const d=copy(l),t=d.t,search=JSON.parse(parseHTML(read(l+'/database/items/index.html')).document.getElementById('ts-global-ui').textContent).copy.search;
 const groups=[...new Set(M.items.map(i=>i.group))];
 const cards=M.items.map(({image,group,link},i)=>{
  const [name,desc]=d.items[i];
  const img=image?`<img loading="lazy" width="48" height="48" alt="${esc(name)}" src="${image}">`:'<span class="pc-emblem" aria-hidden="true">◇</span>';
  return `<article class="pc-entry" data-item-class="${group}">${img}<div><small>${esc(t[group])}</small><a href="/${l}/${link}">${esc(name)}</a><p>${esc(desc)}</p></div></article>`;
 }).join('');
 return `<section class="pc-fieldguide pc-wrap" id="collection" data-collection-266><h2>${esc(t.items)} · 2.6.600</h2><div class="pc-toolbar"><label>${esc(search)}<input type="search" autocomplete="off" placeholder="${esc(d.items[316][0]+' · '+d.items[243][0])}"></label><label>${esc(t.items)}<select><option value="">${esc(t.all)}</option>${groups.map(g=>`<option value="${g}">${esc(t[g])}</option>`).join('')}</select></label><button type="button">${esc(t.reset)}</button><output aria-live="polite">${M.items.length}</output></div><div class="pc-boxes">${cards}</div><button hidden type="button" data-more-266>${esc(t.items)} · ${esc(t.all)} ↓</button></section>`;
}
function strip(html){return html.replace(/<!-- TS_PC266_(CONTENT|ASSETS)_BEGIN -->[\s\S]*?<!-- TS_PC266_\1_END -->/g,'');}
function project(input,l,route){
 const relative=route.slice(l.length+2);
 if(![items,winter,season].includes(relative))return input;
 const content=relative===items?renderItems(l):relative===winter?renderWinter(l):renderSeason(l);
 const body='<!-- TS_PC266_CONTENT_BEGIN -->'+content+'<!-- TS_PC266_CONTENT_END -->';
 let html;
 if(relative===items){
  const base=strip(input);
  const h=base.match(/<main\b[^>]*>[\s\S]*?<\/h1>/i);assert(h);
  const where=base.indexOf('</section>',h.index+h[0].length)+10;assert(where>10);
  html=base.slice(0,where)+body+base.slice(where);
 }else html=page({locale:l,relative,body,...meta(l,relative)});
 return html.replace('</head>','<!-- TS_PC266_ASSETS_BEGIN -->'+assets()+'<!-- TS_PC266_ASSETS_END --></head>');
}
function validateOwnership(html,l,route){
 const relative=route.slice(l.length+2);
 if(![items,winter,season].includes(relative))return false;
 const extract=(html,key)=>{const blocks=[...html.matchAll(new RegExp('<!-- TS_PC266_'+key+'_BEGIN -->([\\s\\S]*?)<!-- TS_PC266_'+key+'_END -->','g'))];assert.equal(blocks.length,1,route+' missing or duplicate PC block');return parseHTML('<html><body>'+blocks[0][1]+'</body></html>').document.body.innerHTML;};
 const expected=project(html,l,route);
 for(const k of ['CONTENT','ASSETS'])assert.equal(extract(html,k),extract(expected,k),'Content changed '+route+' '+k);
 if(relative!==items){
  const d=parseHTML(html).document,data=meta(l,relative);
  assert.equal(d.querySelector('title').textContent,data.title+' | TilesSurvive.net');
  assert.equal(d.querySelector('meta[name="description"]').content,data.description);
  assert.equal(d.querySelector('meta[property="og:image"]').content,'https://tilessurvive.net'+data.image);
 }
 return true;
}
function build(){
 let changed=0;
 for(const {code:l}of reg)for(const rel of [items,winter,season]){
  const file=path.join(root,l,rel,'index.html'),before=fs.existsSync(file)?fs.readFileSync(file,'utf8'):'',route='/'+l+'/'+rel;
  const output=project(before,l,route);
  if(before!==output){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,output);changed++;}
 }
 return {changed,items:M.items.length,locales:reg.length};
}
module.exports={assets,build,project,validateOwnership,meta,voyage,copy,items,season,winter};
if(require.main===module)console.log(build());
