'use strict';
(function(){
 const amount=x=>{
  if(typeof x==='string'&&!/^\d+$/.test(x))throw RangeError();
  const n=Number(x);if(!Number.isSafeInteger(n)||n<0||n>1000000000)throw RangeError();return n;
 };
 function attack(balance,goal,cost,score){
  const have=amount(balance),target=amount(goal);
  if(!Number.isSafeInteger(cost)||cost<1||!Number.isSafeInteger(score)||score<1)throw RangeError();
  const attacks=Math.floor(have/cost),used=Math.ceil(target/score)*cost;
  return {attacks,points:attacks*score,spend:used,missing:Math.max(0,used-have),remainder:have-attacks*cost};
 }
 function progress(groups,inputs,target){
  if(groups.length!==inputs.length)throw RangeError();
  const results=groups.map((steps,i)=>{
   const value=amount(inputs[i]),points=steps.reduce((sum,[limit,award])=>sum+(value>=limit?award:0),0);
   return {points,next:(steps.find(([limit])=>limit>value)?.[0]??value)-value};
  });
  const points=results.reduce((sum,r)=>sum+r.points,0);
  return {results,points,missing:Math.max(0,amount(target)-points)};
 }
 if(typeof module==='object'&&module.exports)module.exports={attack,progress};
 if(typeof document==='undefined')return;
 const all=(el,s)=>Array.from(el.querySelectorAll(s));
 const format=new Intl.NumberFormat(document.documentElement.lang);
 function setup(){
  for(const root of all(document,'[data-collection-266]')){
   const query=root.querySelector('input'),select=root.querySelector('select'),rows=all(root,'[data-item-class]');
   const norm=x=>x.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
   const keys=rows.map(row=>norm(row.textContent));
   const more=root.querySelector('[data-more-266]');
   let expanded=false;
   function filter(){
    const search=norm(query.value);
    let count=0;
    rows.forEach((row,i)=>{
     const hit=(!select.value||row.dataset.itemClass===select.value)&&keys[i].includes(search);
     if(hit)count++;
     row.hidden=!hit||(!expanded&&!search&&!select.value&&count>12);
    });
    more.hidden=expanded||!!search||!!select.value||count<=12;
    root.querySelector('output').textContent=(more.hidden?count:12)+' / '+rows.length;
   }
   more.addEventListener('click',()=>{expanded=true;filter();rows[12]?.querySelector('a')?.focus();});
   query.addEventListener('input',filter);select.addEventListener('change',filter);
   root.querySelector('button').addEventListener('click',()=>{expanded=false;query.value=select.value='';filter();query.focus();});
   filter();
  }
  for(const root of all(document,'[data-plan-266]')){
   const fields=all(root,'input'),goal=root.querySelector('[data-target]'),out=all(root,'[data-value]');
   const missions=all(root,'[data-steps]'),groups=missions.map(m=>JSON.parse(m.dataset.steps));
   function render(){
    let valid=true;
    for(const f of fields){
     const ok=f.validity.valid&&/^\d+$/.test(f.value);
     f.setAttribute('aria-invalid',String(!ok));if(!ok)valid=false;
    }
    if(!valid){for(const n of all(root,'output'))n.textContent='—';for(const row of all(root,'[data-met]'))row.removeAttribute('data-met');return;}
    if(missions.length){
     const result=progress(groups,fields.map(f=>f.value),goal.value);
     missions.forEach((el,i)=>{
      const r=result.results[i];el.querySelector('output').textContent='+'+r.points+' · '+el.dataset.next+' +'+format.format(r.next);
      all(el,'[data-limit]').forEach(step=>step.dataset.met=String(step.dataset.limit<=Number(fields[i].value)));
     });
     for(const n of out)n.textContent=format.format(result[n.dataset.value]);
     all(root,'[data-tier]').forEach(row=>{row.dataset.met=String(result.points>=Number(row.dataset.tier));row.classList.toggle('pc-selected',goal.value===row.dataset.tier);});
    }else{
     const result=attack(fields[0].value,goal.value,Number(root.dataset.cost),Number(root.dataset.score));
     for(const n of out)n.textContent=format.format(result[n.dataset.value]);
    }
   }
   root.addEventListener('input',render);root.addEventListener('change',render);
   root.querySelector('[data-clear]')?.addEventListener('click',()=>{for(const f of fields)f.value=f.defaultValue;if(goal.tagName==='SELECT')goal.selectedIndex=0;render();});
   render();
  }
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup,{once:true});else setup();
})();
