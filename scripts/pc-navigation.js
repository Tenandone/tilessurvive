'use strict';
const M=require('../data/festival-266.json'),companions=require('../data/companions-266.json');
const {copy,winter,season,items}=require('./build-seasonal-content');
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function entries(l){
 const d=copy(l),t=d.t,heroes=require('../data/xssr-heroes.json').heroes;
 const c=require('../data/game-updates-copy.json')[l];
 return [
  ...[['gale',316],['vulcan',27]].map(([id,ix])=>['heroes/'+id+'/',heroes.find(i=>i.id===id).names[l].value+' · X-SSR',M.items[ix].image]),
  ['database/exclusive-gear/',c.sections.gear[0]],['calculators/ocean-enhancement/',c.sections.faction[0]],
  [items+'#collection',t.items+' · 2.6.600'],[winter,t.winter],[season,d.items[315][0]],
  ...['pinchy','puffy','stellar'].map(id=>['database/pet-system/'+id+'/',require('./build-companions-266').name(companions.pets.find(i=>i.id===id),l)]),
  ...['frostlight-sovereign','blazing-reaper'].map(id=>['behemoths/'+id+'/',require('./build-companions-266').name(companions.behemoths.find(i=>i.id===id),l)])
 ];
}
function render(l,context){
 const rows=entries(l);
 const visible=({home:[0,1,2,3,4,5,6,7,8,9,10],all:rows.map((_,i)=>i),events:[5,6,2,3,4],gear:[2,3],faction:[0,1,3],pets:[7,8,9],exploration:[10,11],other:[5,6,4]})[context];
 if(!visible)return '';
 return `<div class="pc-discover" data-pc-links="${context}" style="display:flex;flex-wrap:wrap;gap:.55rem;margin-block:.9rem;align-items:stretch">${visible.map(ix=>{
  const [r,name,image]=rows[ix];
  return `<a href="/${l}/${r}" style="display:inline-flex;align-items:center;gap:.5rem;min-width:0;max-width:100%;min-height:44px;padding:.45rem .8rem;border:1px solid #b7d3c6;background:${image?'#dbf0e6':'#f6fbf8'};color:#104738;border-radius:12px;font-weight:700;overflow-wrap:anywhere;text-decoration:none">${image?`<img src="${image}" width="40" height="40" alt="${context==='home'?'':esc(name)}"${context==='home'?' aria-hidden="true"':''} style="object-fit:contain;border-radius:8px">`:''}<span>${esc(name)}</span></a>`;
 }).join('')}</div>`;
}
module.exports={entries,render};
