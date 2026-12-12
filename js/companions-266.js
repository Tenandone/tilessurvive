(function(root){
 'use strict';
 function integer(x){if(!['string','number'].includes(typeof x)||typeof x==='string'&&!/^\d+$/.test(x.trim()))return null;const n=Number(x);return Number.isSafeInteger(n)&&n>=0?n:null;}
 function calculate(profile,from,to,owned){
  const a=integer(from),b=integer(to),have=integer(owned);if(a===null||b===null||have===null||a<profile.min||b>profile.max||a>b||!Array.isArray(profile.costs)||profile.costs.length!==profile.max-profile.min)return null;
  if(!profile.costs.every(x=>Number.isSafeInteger(x)&&x>=0))return null;
  const sum=(lo,hi)=>profile.costs.slice(lo-profile.min,hi-profile.min).reduce((n,x)=>n+x,0);
  const required=sum(a,b),spent=sum(profile.min,a),maximum=sum(a,profile.max);
  if(![required,spent,maximum].every(Number.isSafeInteger))return null;
  return {required,spent,maximum,missing:Math.max(0,required-have),remaining:Math.max(0,have-required)};
 }
 function mount(doc){
  for(const form of doc.querySelectorAll('[data-companion-calculator]')){
   const payload=JSON.parse(form.querySelector('[data-companion-calc-data]').textContent),select=form.querySelector('[name=profile]'),from=form.querySelector('[name=from]'),to=form.querySelector('[name=to]'),owned=form.querySelector('[name=owned]');
   const out=form.querySelector('output'),fmt=new Intl.NumberFormat(payload.locale).format;
   function profile(){return payload.profiles[select?Number(select.value):0];}
   function reset(){const p=profile();from.min=to.min=p.min;from.max=to.max=p.max;from.value=p.min;to.value=p.max;update();}
   function update(){const p=profile(),r=calculate(p,from.value,to.value,owned.value);out.textContent=r?payload.labels.map(([key,label])=>label+': '+fmt(r[key])).join(' · ')+' '+p.unit:payload.invalid;}
   form.addEventListener('submit',e=>{e.preventDefault();update();});for(const input of [from,to,owned])input.addEventListener('input',update);select?.addEventListener('change',reset);update();
  }
  for(const box of doc.querySelectorAll('[data-companion-compare]')){
   const p=JSON.parse(box.querySelector('[data-companion-compare-data]').textContent),out=box.querySelector('[data-comparison-result]'),sels=[...box.querySelectorAll('select')],level=box.querySelector('input');
   function update(){const lv=integer(level.value);if(lv===null||lv<1||lv>100){out.textContent=p.invalid;return;}const fmt=new Intl.NumberFormat(p.locale).format;out.replaceChildren();for(const sel of sels){const e=p.entities[Number(sel.value)],row=e.levels[lv-1],el=doc.createElement('p');el.textContent=e.name+' · '+p.labels.map(([key,label])=>label+': '+fmt(key==='power'?row.power:row.benefits[key])).join(' · ');out.append(el);}}
   sels.forEach(s=>s.addEventListener('change',update));level.addEventListener('input',update);update();
  }
  for(const input of doc.querySelectorAll('[data-companion-filter]'))input.addEventListener('input',()=>{const q=input.value.trim().toLocaleLowerCase();for(const card of input.closest('[data-companion-directory]').querySelectorAll('[data-companion-card]'))card.hidden=!card.textContent.toLocaleLowerCase().includes(q);});
 }
 if(typeof module==='object'&&module.exports)module.exports={calculate,integer,mount};if(root.document)mount(root.document);
})(typeof window==='object'?window:globalThis);
