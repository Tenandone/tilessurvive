'use strict';
// These are independent rate cards. Never apply a late-stage price to early
// Turtle groups, or sum Alliance and festival points into one target.
const {profiles,text}=require('../data/pc-event-scores.json');
const {copy}=require('./build-seasonal-content');
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function render(l,route){
 const rel=route.slice(l.length+2);
 if(!['tools/event-helper/','database/turtle-race/','database/alliance-duel/'].includes(rel))return '';
 const s=text[l],t=copy(l).t,locale=require('../data/i18n/locales.json').locales.find(x=>x.code===l);
 const format=n=>new Intl.NumberFormat(locale.numberLocale).format(n);
 const cards=profiles.filter(p=>rel.startsWith('tools/')||rel.includes(p.type)).map(({type,item,rate,days,weeks})=>{
  const weeksText=weeks.length?s.week.replace('{0}',weeks.join(' / '))+' · ':'';
  const subtitle=weeksText+t.day.replace('{0}',days.join(' / ')),material=s[item].replace('{0}','1');
  const input=goal=>`<input type="number" inputmode="numeric" min="0" step="1" max="1000000000" required value="${goal?rate:0}"${goal?' data-target':''}>`;
  return `<details class="pc-panel" data-plan-266 data-cost="1" data-score="${rate}"><summary>${esc(s[type])} · ${esc(subtitle)}<br>${esc(material)} → ${format(rate)} ${esc(t.points)}</summary><div class="pc-toolbar"><label>${esc(t.stock)} · ${esc(item==='gear'?t.gear:s.fuel.replace('{0}','…'))}${input(false)}</label><label>${esc(t.goals+' · '+t.points)}${input(true)}</label><button type="button" data-clear>${esc(t.reset)}</button></div><div class="pc-results" aria-live="polite"><span>${esc(t.points)}<output data-value="points">—</output></span><span>${esc(t.goals+' · '+t.items)}<output data-value="spend">—</output></span><span>${esc(t.need+' + '+t.items)}<output data-value="missing">—</output></span></div></details>`;
 }).join('');
 return require('./build-seasonal-content').assets()+`<section class="pc-fieldguide" id="event-266"><h3>2.6.600 · ${esc(t.points)}</h3>${cards}<a href="/${l}/events/winter-festival/">${esc(t.winter)} · ${esc(t.snow)} ↗</a></section>`;
}
module.exports={render};
