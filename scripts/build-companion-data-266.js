'use strict';
// Reproducible, selected public projection. Original files never enter the site.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createCapture,readLanguages}=require('./build-xssr-details');
const {parseModifiers,formatParameter}=require('./build-xssr-skill-values');
const codes=require('../data/i18n/locales.json').locales.map(x=>x.code);
const oldPets=require('../data/hero-pet-relations.json').pets;
const petSlugs={173800012:'pinchy',173800013:'puffy',173800014:'stellar',173800011:'bamboo',...Object.fromEntries(oldPets.map(p=>[p.clientId,p.id]))};
const beastSlugs={126000006:'legend-griffin',126000008:'marine-drake',126000010:'blazing-reaper',126000011:'frostlight-sovereign'};
const clean=s=>String(s??'').replace(/<[^>]*>/g,'').replace(/\\n/g,'\n').trim();
function buildModel(source){
 assert(source,'TILES_PC_266_ROOT is required for source reconstruction');
 const c=createCapture(source),L=readLanguages(path.join(source,'builder-language')).languages;
 assert.equal(c.version.game,'2.6.600');assert.equal(c.version.build,347);
 const localized=key=>Object.fromEntries(Object.keys(L).map(l=>[l,clean(L[l][key])]));
 const tables={};const table=n=>tables[n]||(tables[n]=c.table(n));
 const byId=(n,id)=>table(n).find(x=>x.InternalId===id);
 const tied=(n,id,field='PetId')=>table(n).filter(x=>x[field]?.internalId===id);
 const effectTables={pve_effect:'pve_new_effect',pve_buff:'pve_new_buff'},effectFields={effect_param2:'EffectParam2',effect_param3:'EffectParam3',time:'Time',param1:'Param1',param2:'Param2',param3:'Param3'};
 const joins=[];
 function params(skill,level){
  const modifiers=parseModifiers(level);
  return skill.PveSkillParam.split(',').map((descriptor,slot)=>{
   const d=descriptor.split('|');let row,field,base,multiplier=1,addend=0,sourceTable;
   if(d[0]==='0'){
    assert.equal(d[3],'0','Account-dependent parameter cannot be projected');
    const m=modifiers[Number(d[2])];assert(m,'Missing level modifier');sourceTable=effectTables[m.table];row=table(sourceTable).find(x=>x.Id===m.id);assert(row);field=effectFields[m.field];base=Array.isArray(row[field])?row[field][m.index]:row[field];multiplier=m.multiplier;addend=m.addend;
   }else{
    assert.equal(d[0],'1');assert.equal(d.length,5);
    sourceTable=({PveSkill:'pve_new_skill',PveEffect:'pve_new_effect'})[d[2]];assert(sourceTable,'Unreviewed direct descriptor');row=table(sourceTable).find(x=>x.Id===d[4]);field=d[3];assert(row&&['EffectiveSurvivor','EffectParam2'].includes(field));base=row[field];
   }
   assert(Number.isFinite(base),'Unresolved numeric parameter');const value=base*multiplier+addend;
   joins.push({skillId:skill.InternalId,level:level.Level,slot,table:sourceTable,rowId:row.InternalId,field,base,multiplier,addend,format:d[1]});
   return formatParameter(value,d[1]);
  });
 }
 const benefitValues=arr=>Object.fromEntries((arr||[]).map(x=>[x.benefit_id,x.benefit_value]));
 const petBases=table('pet_base');assert.equal(petBases.length,14);
 const pets=petBases.map(p=>{
  const shape=byId('pet_shape',p.DefaultShapeId.internalId),stages=tied('pet_train_stage',p.InternalId).sort((a,b)=>a.TrainStage-b.TrainStage);
  const levels=tied('pet_level',p.InternalId).sort((a,b)=>a.Level-b.Level).map(x=>({level:x.Level,exp:x.LevelExp,power:x.LevelPower,benefits:benefitValues(x.LevelBenefit)}));
  const steps=tied('pet_train_step',p.InternalId).sort((a,b)=>a.Order-b.Order).map(x=>({stage:byId('pet_train_stage',x.TrainStage.internalId).TrainStage,step:x.TrainStep,order:x.Order,cost:(x.FragmentCost||[]).map(v=>({itemId:v.key,quantity:v.value})),power:x.StepPower,benefits:benefitValues(x.StepBenefit)}));
  const item=byId('itemlist',p.DuplicateFragmentItem[0].key);
  const result={id:petSlugs[p.InternalId],clientId:p.InternalId,names:localized(shape.ShapeNameKey),description:localized(p.PetDesc2||shape.ShapeDescKey),type:p.PetType,typeNames:localized(p.PetTypeTitle),maximumLevel:p.PetLevelMax,maximumStage:p.PetTrainStageMax,skillIds:p.PetSkill.map(x=>x.key),portraitKey:shape.ShapePortraitRes,iconKey:shape.ShapeIconRes,levels,training:steps,stages:stages.map(x=>({stage:x.TrainStage,skillLevels:x.SkillLevelMax,conversion:x.ConvertRate/10000})),fragment:{clientId:item.InternalId,names:localized(item.Name)},skills:[]};
  if(p.InternalId>=173800012){
   result.skills=p.PetSkill.map((binding,slot)=>{
    const sk=byId('survivor_skill_type',binding.key),rows=tied('survivor_skill_main',sk.InternalId,'SkillType').sort((a,b)=>a.Level-b.Level);
    return {clientId:sk.InternalId,slot:slot+1,names:localized(sk.Name),templates:localized(sk.DescriptionSquad),imageKey:sk.Icon,unlockStage:stages.find(x=>x.SkillLevelMax[slot]>0).TrainStage,levels:rows.map(row=>({level:row.Level,params:params(sk,row),trainingStage:stages.find(s=>s.SkillLevelMax[slot]>=row.Level).TrainStage}))};
   });
   const pool=table('pet_hatch_pool').find(x=>x.PetWeight?.some(w=>w.key===p.InternalId));assert(pool&&pool.PetWeight.length===1);
   const egg=table('pet_egg').find(x=>x.PoolId.internalId===pool.InternalId);assert(egg);result.hatchSeconds=egg.HatchSeconds;
   result.rewards=tied('pet_handbook_reward',p.InternalId).map(x=>({stage:x.TrainStage,benefits:benefitValues(x.Benefit),items:(x.Reward||[]).map(v=>({clientId:v.i_id,quantity:v.num,names:localized(byId('itemlist',v.i_id).Name)}))}));
   const color=byId('pet_shape',p.ColorShapeId.internalId);result.color={portraitKey:color.ShapePortraitRes,power:color.ShapePower,benefits:benefitValues(color.ShapeBenefit),extra:benefitValues(color.ShapeExtraBenefit),extraTemplates:localized(color.ShapeExtraBenefitText),extraParams:(color.ShapeExtraBenefitValue||'').split(','),cost:(color.ShapeUnlockCommonCost||[]).map(x=>({clientId:x.key,quantity:x.value,names:localized(byId('itemlist',x.key).Name)}))};
  }
  if(!result.rewards)result.rewards=tied('pet_handbook_reward',p.InternalId).map(x=>({stage:x.TrainStage,benefits:benefitValues(x.Benefit),items:(x.Reward||[]).map(v=>({clientId:v.i_id,quantity:v.num,names:localized(byId('itemlist',v.i_id).Name)}))}));
  if(!result.color&&p.ColorShapeId.internalId){const color=byId('pet_shape',p.ColorShapeId.internalId);result.color={portraitKey:color.ShapePortraitRes,power:color.ShapePower,benefits:benefitValues(color.ShapeBenefit),extra:benefitValues(color.ShapeExtraBenefit),extraTemplates:localized(color.ShapeExtraBenefitText),extraParams:(color.ShapeExtraBenefitValue||'').split(','),cost:(color.ShapeUnlockCommonCost||[]).map(x=>({clientId:x.key,quantity:x.value,names:localized(byId('itemlist',x.key).Name)}))};}
  return result;
 });
 const beastBases=table('behemoth_base');assert.equal(beastBases.length,9);
 const beasts=beastBases.filter(x=>beastSlugs[x.InternalId]).map(b=>{
  const levels=tied('behemoth_level',b.InternalId,'BehemothId').sort((a,b)=>a.BehemothLevel-b.BehemothLevel);
  const stages=tied('behemoth_only_level',b.InternalId,'BehemothId').sort((a,b)=>a.Stage-b.Stage);
  const groups=tied('behemoth_skill_group',b.InternalId,'BehemothId');
  const materialIds=[...new Set(stages.flatMap(x=>[...(x.FixedMaterials||[]).map(x=>x.internalId),...(x.MaterialLibrary||[]).map(x=>x.key)]))];
  const materials=materialIds.map(id=>{const m=byId('behemoth_only_level_material',id);return {clientId:id,type:m.MaterialType,minimum:m.SmallestNumber,maximum:m.MaximumNumber,items:(m.Material||[]).map(x=>({clientId:x.key,ratio:x.value,names:localized(byId('itemlist',x.key).Name)})),resources:m.Material_2||[]};});
  return {id:beastSlugs[b.InternalId],clientId:b.InternalId,names:localized(b.ArticleName),description:localized(b.InternalId===126000011?'behemoth_ice_phoenix_description':b.BehemothUnlockDescription),portraitKey:b.BehemothBackgroundBig,configuredLevelLimit:b.BehemothLevelMax,levels:levels.map(x=>({level:x.BehemothLevel,exp:x.BehemothLevelUp,power:x.BehemothLevelPower,steps:(x.LevelStage||[]).map(r=>{const s=byId('behemoth_level_stage',r.internalId);return {step:s.BehemothLevel,exp:s.BehemothLevelUp};})})),feeding:stages.map(x=>({stage:x.Stage,exp:x.LevelUpExp,level:byId('behemoth_level',x.LevelReference.internalId).BehemothLevel,starLevel:byId('behemoth_star_level',x.StarRatingCitation.internalId).BehemothStarLevelTotal,bonuses:benefitValues(x.Benefits)})),materials,skills:groups.map(g=>({clientId:g.InternalId,names:localized(g.Name),imageKey:g.Image,levels:table('behemoth_skill_main').filter(x=>x.Group?.internalId===g.InternalId&&x.SeDescription&&x.SeCurTotalSkillDescriptionParam).sort((a,b)=>a.Level-b.Level).map(x=>({level:x.Level,templates:localized(x.SeDescription),params:x.SeCurTotalSkillDescriptionParam.split(',')}))})).filter(x=>x.levels.length)};
 });
 const benefits=Object.fromEntries(table('benefits').filter(x=>[301844,302227,302228,302229,302258,302259,302263,302269].includes(x.InternalId)).map(x=>[x.InternalId,{type:x.Type,names:localized(x.LocKey)}]));
 return {schemaVersion:1,version:{game:'2.6.600',build:347},indexSHA256:c.indexSHA256,sources:c.sources,registry:{petIds:pets.map(x=>x.clientId),behemothRows:beastBases.map(x=>({clientId:x.InternalId,identity:beastSlugs[x.InternalId]||null,classification:beastSlugs[x.InternalId]?'public-identity':[126000003,126000004].includes(x.InternalId)?'internal':x.InternalId===126000009?'duplicate-profile':'legacy-profile'}))},pets,behemoths:beasts,benefits,parameterJoins:joins};
}
if(require.main===module){const model=buildModel(process.env.TILES_PC_266_ROOT);fs.writeFileSync(path.join(__dirname,'../data/companions-266.json'),JSON.stringify(model)+'\n');console.log(JSON.stringify({pets:model.pets.length,behemoths:model.behemoths.length,petLevels:model.pets.reduce((n,p)=>n+p.levels.length,0),newSkills:model.pets.reduce((n,p)=>n+p.skills.length,0)}));}
module.exports={buildModel,clean,petSlugs,beastSlugs};
