'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),{parseHTML}=require('linkedom');
const owner=require('./build-seasonal-content'),model=require('../data/festival-266.json');
const {progress,attack}=require('../js/festival-266'),score=require('../data/pc-event-scores.json');
const languages=require('../data/i18n/locales.json').locales.map(l=>l.code);
const input=process.env.TILES_PC_266_ROOT;
test('PC snapshot binds every new daily milestone, reward, season tier and event cost to the selected records',{skip:!input},()=>{
 const t=require('./build-xssr-details').createCapture(input).table;
 const items=t('itemlist');assert.equal(items.length,9286);assert.equal(new Set(items.map(i=>i.InternalId)).size,9286);
 const days=t('activity_festival_seven_days_mission_group');
 const tasks=t('activity_festival_seven_days').filter(i=>i.Id.startsWith('activity_festival_seven_days_winter2026_mission_'));
 const grouped=Object.groupBy(tasks,i=>i.Group.internalId);
 assert.deepEqual(Object.entries(grouped).map(([id,a])=>[days.find(r=>r.InternalId===+id).OpenDay,a.map(x=>[Number(x.Param.split('|')[x.TargetParam-1]),x.Score])]),model.missions.map(g=>[g.day,g.steps]));
 for(const item of tasks){assert.equal(item.RewardItem[0].num,item.Score);assert.equal(item.RewardItem[0].i_id,209682);}
 const thresholds=t('activity_festival_seven_days_score_reward').filter(i=>i.Id.includes('winter2026'));
 const goals=t('activity_season_point_achieve').filter(i=>i.Id.includes('s411'));
 const rank=t('activity_season_point_rank').filter(i=>i.Id.includes('s411'));
 const ranks=new Map(),byReward=a=>(a||[]).map(i=>{if(!ranks.has(i.i_id))ranks.set(i.i_id,ranks.size);return [ranks.get(i.i_id),i.num]});
 assert.deepEqual(thresholds.map(i=>[i.ScoreNeed,byReward(i.RewardItem)]),model.tiers);
 const attacks=t('activity_festival_scorerank_attack').filter(r=>['winter2026_scorerank_attack','thanksgiving_2026_attack'].includes(r.Id));
 assert.deepEqual(attacks.map(r=>({type:r.Id.startsWith('winter')?'snow':'harvest',cost:byReward([{i_id:r.AttackItemConsume[0].key,num:r.AttackItemConsume[0].value}])[0],points:r.AttackScore})),model.attacks);
 assert.deepEqual(goals.map(r=>[r.Type,r.Score,byReward(r.ItemReward)]),model.goals);
 assert.deepEqual(rank.map(r=>[r.Type,r.RankMin,r.RankMax,r.Type===1?r.NeedScore:r.NeedPoint,[1,2,3].map(n=>byReward(r['ItemReward_'+n]))]),model.ranks);
 const rawRace=t('activity_racing_car_req'),rawDuel=t('activity_alliance_1v1_duel_task');
 const raceGroups=t('activity_racing_car_group').filter(r=>r.Id.endsWith('custom_pack_exclusive_gear'));
 const fmt=a=>a.map(r=>r.join('|')).sort(),expected=[];
 for(const p of score.profiles)for(const w of p.weeks.length?p.weeks:[''])for(const d of p.days)expected.push([p.type,w,d,p.item,p.rate]);
 const actual=[];
 for(const r of [...rawRace,...rawDuel].filter(i=>['exclusive_gear','item_nuclear_fuel'].includes(i.ParamString))){
  assert.deepEqual([...r.ReqParam],[1]);const material=r.ParamString==='exclusive_gear'?'gear':'fuel';
  if(r.ActivityId)for(const g of raceGroups){
   const d=g.ActivityConfig.findIndex(i=>i.internalId===r.ActivityId.internalId);
   if(d>0)actual.push(['turtle',g.Id.match(/_(\d+(?:_\d+)?)week/)[1].replace('_','–'),d,material,r.RewardScore]);
  }else actual.push(['duel','',+r.Id.match(/day(\d+)/)[1],material,r.RewardScore]);
 }
 assert.deepEqual(fmt(actual),fmt(expected));
});
test('seven separate days, cumulative thresholds, distinct attack economies, stock and input bounds',()=>{
 const groups=model.missions.map(i=>i.steps);
 assert.equal(groups.flat().length,113);assert.equal(groups.length,21);assert.equal(model.tiers.length,33);assert.equal(model.goals.length,45);assert.equal(model.ranks.length,16);
 const stock=groups.map(()=>0);stock[0]=30;
 assert.equal(progress(groups,stock,50).points,40);assert.equal(progress(groups,stock,50).missing,10);
 assert.equal(progress(groups,stock,50).results[0].next,10);
 const all=progress(groups,groups.map(r=>r.at(-1)[0]),2100);assert.equal(all.points,2130);assert.equal(all.missing,0);
 assert.deepEqual(attack(27,101,10,100),{attacks:2,points:200,spend:20,missing:0,remainder:7});
 assert.deepEqual(attack(27,101,10,10),{attacks:2,points:20,spend:110,missing:83,remainder:7});
 for(const bad of [-1,NaN,'',1.1,'x',Infinity,1000000001]){assert.throws(()=>attack(bad,10,10,10));assert.throws(()=>progress(groups,stock,bad));}
});
test('21 published languages have complete catalogues, illustrated routes, tiers and local search',()=>{
 assert.equal(languages.length,21);assert.equal(model.items.length,362);
 for(const x of model.items)if(x.image)assert(fs.existsSync(path.join(root,x.image)),x.image);
 for(const l of languages){
  const d=owner.copy(l);assert.equal(d.items.length,model.items.length);assert.equal(d.reward.length,35);
  for(const text of [d.items,d.reward,d.t.task].flat(2))assert(text&&!/undefined|<color|^\w+_/.test(text)&&(l==='ko'||!/[가-힣]/.test(text)),l+' '+text);
  const search=require('../data/v3-search/'+l+'.json').items;
  for(const rel of [owner.items,owner.winter,owner.season]){
   const route='/'+l+'/'+rel,html=fs.readFileSync(path.join(root,route,'index.html'),'utf8');
   assert(owner.validateOwnership(html,l,route));assert(search.some(i=>i.url===route),route);
   const doc=parseHTML(html).document;
   if(rel===owner.items){
    assert.equal(doc.querySelectorAll('[data-item-class]').length,model.items.length);
    const aliases=new Set(search.find(i=>i.url===route).search.aliases.map(i=>i.value));for(const [name]of d.items)assert(aliases.has(name),name);
   }else if(rel===owner.winter){
    assert.equal(doc.querySelectorAll('[data-limit]').length,113);
    assert.equal(doc.querySelectorAll('[data-tier]').length,33);
   }else assert.equal(doc.querySelectorAll('[data-milestone]').length,45);
  }
 }
});
