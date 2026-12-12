'use strict';
// Add independently verified capabilities without replacing the retained model.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..'),D=require('../data/xssr-details.json'),C=require('../data/xssr-heroes.json'),R=require('../data/hero-atlas-routes.json'),G=require('../data/hero-guide-copy.json');
const ORIGIN='xssr-client-2.6.600';
const FRONT_HEAL={en:'The pet heals front-row allies at the start of battle.',ko:'전투 시작 시 펫이 전방 아군을 치유합니다.',ja:'戦闘開始時にペットが前列の味方を回復します。','zh-tw':'戰鬥開始時，寵物會治療前排友方。',de:'Das Haustier heilt zu Kampfbeginn Verbündete in der vorderen Reihe.',ru:'В начале боя питомец исцеляет союзников в переднем ряду.','zh-cn':'战斗开始时，宠物会治疗前排友方。',ar:'يشفي الأليف حلفاء الصف الأمامي في بداية المعركة.',nl:'Het huisdier geneest bondgenoten op de voorste rij aan het begin van het gevecht.',fr:'Le familier soigne les alliés de première ligne au début du combat.',id:'Pet menyembuhkan sekutu baris depan pada awal pertempuran.',it:'L’animale cura gli alleati in prima fila all’inizio della battaglia.',pl:'Zwierzak leczy sojuszników w przednim rzędzie na początku bitwy.',pt:'O pet cura os aliados da linha da frente no início da batalha.',es:'La mascota cura a los aliados de la primera fila al comenzar la batalla.',sv:'Husdjuret helar allierade i främre raden när striden börjar.',th:'สัตว์เลี้ยงจะฟื้นฟูพลังชีวิตให้พันธมิตรแถวหน้าเมื่อเริ่มการต่อสู้',tr:'Evcil hayvan savaşın başında ön sıradaki müttefikleri iyileştirir.',vi:'Thú cưng hồi máu cho đồng minh hàng trước khi trận chiến bắt đầu.',ms:'Haiwan peliharaan memulihkan sekutu barisan hadapan pada awal pertempuran.',nb:'Kjæledyret helbreder allierte på fremste rad ved kampstart.'};
function wrappedNames(values,slot){return Object.fromEntries(Object.keys(G.locales).map(locale=>{assert(values[locale],'Missing localized skill name');return[locale,{value:values[locale],status:'reviewed-localization'}];}));}
function normalizedRegistry(registry){
 registry=structuredClone(registry);
 for(const h of registry.heroes){const d=D.heroes[h.id];if(!d)continue;h.clientId=d.clientId;h.typeRaw=d.typeRaw;h.professionRaw=d.professionRaw;h.factionRaw=d.factionRaw;h.skills=d.skills.map(s=>({clientId:s.clientId}));h.clientVersion=(d.version||D.version).game;if(d.portrait)h.portrait={...d.portrait,kind:'client-portrait'};if(h.id==='alita')h.names.ko={value:d.names.ko,status:'client-official',cohort:'retained-client-'+h.clientVersion};}
 return registry;
}
function additions(model,registry=normalizedRegistry(C)){
 const ids=Object.keys(D.heroes).filter(id=>!require('../data/hero-atlas-client.json').heroes.some(h=>h.id===id));
 const heroes=ids.map(id=>{const h=D.heroes[id],record=registry.heroes.find(x=>x.id===id);assert(h.capabilities.formationPlanning&&h.capabilities.factionCounting);const scaling=h.skills.find(s=>/Attack|공격력/.test(s.descriptionTemplates.en||s.descriptionTemplates.ko||''));return{id,identityId:id,clientId:h.clientId,names:record.names,routes:R.heroes.find(r=>r.id===id).routes,faction:h.factionRaw,type:h.typeRaw,attackScalingSkillId:scaling?.clientId||null,skills:h.skills.map(s=>({clientId:s.clientId,sourceId:s.sourceId,names:wrappedNames(s.names,s.slot),slot:s.slot})),clientCapabilities:h.capabilities,sourceVersion:h.version||D.version,evidenceRefs:h.evidenceRefs};});
 const cautions=['not-official-pairing','no-performance-estimate','current-rules-unverified','modifier-order-unverified'];
 function rule(heroId,petId,suffix,reasonKey,heroSkillIds,petSkillIds,requiredRow,conditionKeys){const hero=heroes.find(h=>h.id===heroId),pet=model.pets.find(p=>p.id===petId);assert(hero&&pet);for(const id of heroSkillIds)assert(hero.skills.some(s=>s.clientId===id));for(const id of petSkillIds)assert(pet.skills.some(s=>s.clientId===id));return{id:heroId+'-'+petId+'-'+suffix,heroId,petId,origin:ORIGIN,status:'data-based',mode:'squad',reasonKey,requiredRow,conditionKeys,cautionKeys:cautions,heroSkillIds,petSkillIds,alternatePetIds:[],evidenceRefs:[...heroSkillIds,...petSkillIds].map(id=>'survivor_skill_type:'+id)};}
 const rules=[
  rule('furiosa','fluffy','front-healing','front-row-healing',[25401399],[25401367],'front',['hero-deployed','hero-in-front','hero-skill-unlocked','pet-skill-unlocked','temporary-window']),
  rule('furiosa','hardhead','front-attack','position-attack-scaling',[25401397],[25401372],'front',['hero-skill-unlocked','pet-skill-unlocked','attack-modifier-applies','hero-in-front']),
  rule('alita','chompy','deployed-attack','position-attack-scaling',[25401405],[25401394],null,['hero-deployed','hero-skill-unlocked','pet-skill-unlocked','attack-modifier-applies']),
  rule('alita','starhorn','back-attack','position-attack-scaling',[25401405],[25401379],'back',['hero-skill-unlocked','pet-skill-unlocked','attack-modifier-applies','hero-in-back','temporary-window']),
  ...['mitch','vulcan','gale'].map(id=>rule(id,'chompy','deployed-attack','position-attack-scaling',[heroes.find(h=>h.id===id).attackScalingSkillId],[25401394],null,['hero-deployed','hero-skill-unlocked','pet-skill-unlocked','attack-modifier-applies'])),
  ...['vulcan','gale'].map(id=>rule(id,'starhorn','back-attack','position-attack-scaling',[heroes.find(h=>h.id===id).attackScalingSkillId],[25401379],'back',['hero-skill-unlocked','pet-skill-unlocked','attack-modifier-applies','hero-in-back','temporary-window'])),
  ...heroes.filter(h=>h.attackScalingSkillId).map(h=>rule(h.id,'stellar','deployed-attack','position-attack-scaling',[h.attackScalingSkillId],[25401444],null,['hero-deployed','hero-skill-unlocked','pet-skill-unlocked','attack-modifier-applies']))
 ];
 return{heroes,rules};
}
function project(input,registry=normalizedRegistry(C)){
 const model=require('./pc-combat-pets').project(input),extra=additions(model,registry),ids=new Set(extra.heroes.map(h=>h.id));
 const atlas=require('../data/hero-atlas-client.json'),originalHeroes=model.heroes.filter(h=>!ids.has(h.id)).map(h=>{const current=atlas.heroes.find(a=>a.id===h.id);assert(current,'Missing current hero binding');return {...h,names:current.names,faction:current.factionRaw,type:current.typeRaw,sourceVersion:atlas.version,skills:h.skills.map(s=>({...s,names:current.skills.find(n=>n.clientId===s.clientId)?.names||s.names}))};}),originalRules=model.rules.filter(r=>!['xssr-client-2.6.300',ORIGIN].includes(r.origin));
 model.heroes=[...originalHeroes,...extra.heroes];model.rules=[...originalRules,...extra.rules];model.supplementalSources=[...new Set(extra.heroes.map(h=>h.sourceVersion.game))].map(game=>({id:'xssr-details-'+game,version:extra.heroes.find(h=>h.sourceVersion.game===game).sourceVersion,heroIds:extra.heroes.filter(h=>h.sourceVersion.game===game).map(h=>h.id)}));
 return model;
}
function sync({root=ROOT}={}){
 const registry=normalizedRegistry(JSON.parse(fs.readFileSync(path.join(root,'data/xssr-heroes.json')))),file=path.join(root,'data/v4-formation.json'),model=project(JSON.parse(fs.readFileSync(file)),registry),extra=additions(model,registry);
 fs.writeFileSync(file,JSON.stringify(model)+'\n');
 for(const relative of ['data/v4-formation-copy.json','data/hero-guide-copy.json']){const target=path.join(root,relative),copy=JSON.parse(fs.readFileSync(target));for(const [locale,value]of Object.entries(copy.locales)){assert(FRONT_HEAL[locale]);value.reasons['front-row-healing']=FRONT_HEAL[locale];}fs.writeFileSync(target,JSON.stringify(copy,null,2)+'\n');}
 fs.writeFileSync(path.join(root,'data/xssr-heroes.json'),JSON.stringify(registry,null,2)+'\n');return{heroes:model.heroes.length,rules:model.rules.length,added:extra.heroes.map(h=>h.id),retainedHeroes:model.heroes.length-extra.heroes.length,retainedRules:model.rules.length-extra.rules.length};
}
module.exports={additions,sync,project,ORIGIN};if(require.main===module)console.log(JSON.stringify(sync()));
