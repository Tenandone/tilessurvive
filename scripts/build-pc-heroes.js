'use strict';
// Explicit private inputs rebuild the selected public hero models. Normal site
// builds consume the checked-in selections and do not require game files.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const B=require('./build-xssr-details'),S=require('./build-xssr-skill-values'),A=require('./build-hero-atlas-client'),Caps=require('./build-hero-growth-caps');
const ROOT=path.resolve(__dirname,'..'),IDS=['lava','furiosa','alita','mitch','vulcan','gale'];
const LOCALES=require('../data/i18n/locales.json').locales.map(x=>x.code),Gale=require('../data/xssr-266-copy.json'),Fallback=require('../data/xssr-266-fallback.json');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function build({source,media,root=ROOT,audit}={}){
 assert(source&&media,'Explicit PC snapshot and selected media manifest required');
 const read=f=>JSON.parse(fs.readFileSync(path.join(root,f))),write=(f,v)=>fs.writeFileSync(path.join(root,f),JSON.stringify(v,null,2)+'\n');
 const capture=B.createCapture(source);assert.equal(capture.version.game,'2.6.600');assert.equal(capture.version.build,347);capture.version.reviewedOn='2026-12-12';
 const languages=B.readLanguages(path.join(source,'builder-language')),result=B.makeDetails(capture,languages,IDS),values=S.buildSkillValues(capture,languages,IDS),caps=Caps.build(capture);
 B.bindSkillValues(result.details,values);assert.equal(Object.keys(values.skills).length,24);assert.equal(values.joins.length,2580);
 const prior=read('data/xssr-details.json'),atlasPrior=read('data/hero-atlas-client.json'),registry=read('data/xssr-heroes.json'),routes=read('data/hero-atlas-routes.json'),presentation=read('data/xssr-presentation.json'),copy=read('data/xssr-detail-copy.json'),overview=read('data/xssr-copy.json'),publication=read('data/hero-atlas-publication.json');
 const allAtlas=A.buildPc(source),retainedIds=new Set(atlasPrior.heroes.map(h=>h.id));assert.equal(retainedIds.size,35);assert.equal(allAtlas.heroes.length,40);
 const atlas={...allAtlas,heroes:allAtlas.heroes.filter(h=>retainedIds.has(h.id)),scope:'35 retained forms = 29 identities and 6 promoted forms, refreshed from PC 2.6.600.347; five additional identities are bound through the X-SSR registry.',unavailable:[]};
 assert.equal(atlas.heroes.length,35);
 const selected=JSON.parse(fs.readFileSync(media)),mediaDirectory=path.dirname(media);assert.equal(selected.sourceVersion,'PC base package 2.6.600.347');assert.deepEqual(selected.errors,[]);assert.deepEqual(selected.missingKeys,[]);
 const byKey=new Map();
 for(const entry of selected.images){const existing=byKey.get(entry.nativeKey);if(existing)assert.equal(existing.sha256,entry.sha256);else byKey.set(entry.nativeKey,entry);}
 function asset(key){
  const entry=byKey.get(key);if(!entry)return presentation.byNativeKey[key]||null;
  const sourceFile=path.resolve(mediaDirectory,entry.path),relative=path.relative(mediaDirectory,sourceFile);assert(relative&&!relative.startsWith('..')&&!path.isAbsolute(relative));const bytes=fs.readFileSync(sourceFile);assert.equal(sha(bytes),entry.sha256);assert.equal(bytes.readUInt32BE(16),entry.width);assert.equal(bytes.readUInt32BE(20),entry.height);
  const src='/img/game-26600/heroes/'+key+'.png',target=path.join(root,src.slice(1));fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,bytes);
  const bundle=selected.bundles.find(b=>b.id===entry.asset.bundleId);assert(bundle?.sha256);const value={src,width:entry.width,height:entry.height,sha256:entry.sha256,nativeKey:key,extractedSourceSHA256:entry.sha256,retainedExisting:false,version:capture.version,sourceBundleSHA256:bundle.sha256};presentation.byNativeKey[key]=value;return value;
 }
 const authored=(value)=>({value,status:'authored-localization'});
 for(const id of IDS){
  const h=result.details.heroes[id],old=prior.heroes[id];let catalog=registry.heroes.find(x=>x.id===id);
  if(!catalog){catalog={id,rarity:'X-SSR',names:{},evidence:{kind:'verified-client',reviewedOn:'2026-12-12',sources:[]},release:{status:'documented',asOf:'2026-12-12'}};registry.heroes.push(catalog);}
  for(const locale of LOCALES){
   const native=languages.languages[locale]?.[h.nameKey];h.names[locale]=native||(id==='gale'?Gale[locale].name:Fallback[locale]?.heroNames[id]||catalog.names[locale]?.value||h.names.en);
   catalog.names[locale]=native?{value:native,status:'client-official',cohort:'pc-2.6.600.347'}:authored(h.names[locale]);
   copy.locales[locale].skillNames??={};copy.locales[locale].skillTemplates??={};
   if(id==='gale'){
    overview.locales[locale].galeOverview=Gale[locale].overview;
    copy.locales[locale].skillNames.gale=h.skills.map(s=>languages.languages[locale]?.[s.nameKey]||Gale[locale].names[s.slot]);
    copy.locales[locale].skillTemplates.gale=h.skills.map(s=>languages.languages[locale]?.[s.descriptionKey]||Gale[locale].templates[s.slot]);
   }
   if(Fallback[locale]){
    if(Fallback[locale].skillNames[id])copy.locales[locale].skillNames[id]=Fallback[locale].skillNames[id];
    if(id==='vulcan')copy.locales[locale].skillTemplates.vulcan=Fallback[locale].vulcanTemplates;
   }
   for(const s of h.skills){
    if(!languages.languages[locale]?.[s.nameKey])s.names[locale]=copy.locales[locale].skillNames[id]?.[s.slot]||s.names[locale];
    if(!languages.languages[locale]?.[s.descriptionKey])s.descriptionTemplates[locale]=id==='alita'?copy.locales[locale].alitaTemplates[s.slot]:copy.locales[locale].skillTemplates[id]?.[s.slot]||s.descriptionTemplates[locale];
   }
  }
  h.portrait=asset(h.imageKeys.full)||asset(h.imageKeys.portrait)||old?.portrait||null;h.thumbnail=asset(h.imageKeys.thumbnail)||old?.thumbnail||null;assert(h.portrait,'A reviewed hero portrait is required '+id);
  for(const s of h.skills)s.icon=asset(s.iconKey)||old?.skills.find(x=>x.iconKey===s.iconKey)?.icon||null;
  h.exclusiveGear.icon=asset(h.exclusiveGear.iconKey)||old?.exclusiveGear.icon||null;h.exclusiveGear.skillIcon=asset(h.exclusiveGear.skillIconKey)||old?.exclusiveGear.skillIcon||null;
  const fragment=result.details.items[h.recruitment.cost.itemId],rawFragment=capture.table('itemlist').find(i=>i.InternalId===fragment.clientId);assert(rawFragment?.ImageCentral);fragment.icon=asset(rawFragment.ImageCentral);
  if(id==='gale')for(const locale of LOCALES)if(!languages.languages[locale]?.[rawFragment.Name])fragment.names[locale]=h.names[locale]+' · '+copy.locales[locale].ui.fragments;
  Object.assign(catalog,{clientId:h.clientId,factionRaw:h.factionRaw,typeRaw:h.typeRaw,professionRaw:h.professionRaw,skills:h.skills.map(s=>({clientId:s.clientId})),portrait:{...h.portrait,kind:'client-portrait'},clientVersion:capture.version.game,capabilities:{identity:true,faction:true,skills:true,growth:true,exclusiveGear:true}});
  catalog.release={...catalog.release,status:'documented',asOf:'2026-12-12'};catalog.evidence={...catalog.evidence,kind:'verified-client',reviewedOn:'2026-12-12'};
  presentation.heroes[id]={version:capture.version,portrait:h.portrait,squadPortrait:asset(h.imageKeys.portrait)||h.portrait,thumbnail:h.thumbnail,skills:Object.fromEntries(h.skills.filter(s=>s.icon).map(s=>[s.clientId,s.icon])),gearIcon:h.exclusiveGear.icon,gearSkillIcon:h.exclusiveGear.skillIcon,fragmentIcon:fragment.icon};
  let route=routes.heroes.find(r=>r.id===id);if(!route){route={id,routes:Object.fromEntries(LOCALES.map(l=>[l,'/'+l+'/heroes/'+id+'/'])),images:{}};routes.heroes.push(route);}route.clientId=h.clientId;route.images=Object.fromEntries(LOCALES.map(l=>[l,h.portrait]));
 }
 result.details.localePolicy={siteLocales:LOCALES,missingLocalizedText:'Reviewed editorial translation, stored explicitly; hero proper names may retain their original spelling.',missingValues:null};
 const materials={ar:{manual:'دليل مهارة البطل',universal:'شظية X-SSR عامة'},vi:{manual:'Sách Kỹ Năng Anh Hùng',universal:'Mảnh X-SSR Đa Dụng'},nb:{manual:'Heltens ferdighetsmanual',universal:'Universelt X-SSR-fragment'}};
 for(const [locale,names]of Object.entries(materials)){
  result.details.items[201725].names[locale]=names.manual;result.details.items[202060].names[locale]=names.universal;
  for(const h of Object.values(result.details.heroes))result.details.items[h.recruitment.cost.itemId].names[locale]=h.names[locale]+' · '+copy.locales[locale].ui.fragments;
 }
 publication.supplementalClient={...publication.supplementalClient,...capture.version};
 for(const id of IDS.filter(id=>id!=='lava')){let row=publication.pending.find(h=>h.id===id);if(!row){row={id,sourceName:result.details.heroes[id].names.en,sources:[]};publication.pending.push(row);}Object.assign(row,{status:'verified-client-data',clientId:result.details.heroes[id].clientId,clientData:'data/xssr-details.json'});}
 for(const h of atlas.heroes)if(IDS.includes(h.id)){const r=registry.heroes.find(x=>x.id===h.id);h.names=r.names;for(const s of h.skills){const d=result.details.heroes[h.id].skills.find(x=>x.clientId===s.clientId);if(d)s.names=Object.fromEntries(LOCALES.map(l=>[l,{value:d.names[l],status:languages.languages[l]?.[d.nameKey]?'client-official':'authored-localization'}]));}}
 const editorial=read('data/hero-atlas-editorial-names.json');atlas.localePolicy.englishFallbackLocales=[];atlas.localePolicy.editorialLocales=['ar','vi','nb'];
 for(const h of atlas.heroes)for(const locale of ['ar','vi','nb']){
  if(h.names[locale]?.status==='english-fallback')h.names[locale]={value:h.names[locale].value,status:'authored-proper-name'};
  for(const skill of h.skills){const text=editorial[skill.nameKey]?.[locale]||copy.locales[locale].skillNames[h.id]?.[skill.skillNo];assert(text,'Missing reviewed skill translation '+skill.nameKey+':'+locale);skill.names[locale]={value:text,status:'authored-localization'};}
 }
 const atlasCopy=read('data/hero-atlas-copy.json');atlasCopy.locales.ko.lead='진영, 등급, 직업별로 영웅을 찾고 비교해 보세요.';
 const change={version:capture.version,indexSHA256:capture.indexSHA256,identities:34,promoted:6,xssr:6,skills:24,skillLevelRows:Object.values(values.skills).reduce((n,s)=>n+Object.keys(s.levels).length,0),parameters:values.joins.length,heroes:IDS.map(id=>({id,before:prior.heroes[id]||null,after:result.details.heroes[id]})),atlasBeforeVersion:atlasPrior.version};
 if(audit){fs.mkdirSync(path.dirname(audit),{recursive:true});fs.writeFileSync(audit,JSON.stringify(change,null,2)+'\n');}
 for(const [file,value] of Object.entries({'xssr-details':result.details,'xssr-skill-values':values,'hero-growth-profiles':result.profiles,'hero-growth-caps':caps,'hero-atlas-client':atlas,'xssr-heroes':registry,'hero-atlas-publication':publication,'hero-atlas-routes':routes,'xssr-presentation':presentation,'xssr-detail-copy':copy,'xssr-copy':overview,'hero-atlas-copy':atlasCopy}))write('data/'+file+'.json',value);
 return{version:capture.version,identities:34,promoted:6,xssr:6,skillLevelRows:change.skillLevelRows,parameters:change.parameters};
}
module.exports={build};
if(require.main===module){const args=process.argv.slice(2),get=(flag)=>args.includes(flag)?args[args.indexOf(flag)+1]:undefined;console.log(JSON.stringify(build({source:get('--source')||process.env.TILES_PC_266_ROOT,media:get('--media')||process.env.TILES_PC_266_MEDIA,audit:get('--audit')})));}
