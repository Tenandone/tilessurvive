'use strict';
// Official announcements supplement retained client tables without converting
// unknown costs or revised skill values into invented numeric data.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {parseHTML}=require('linkedom');
const ROOT=path.resolve(__dirname,'..'),ORIGIN='https://tilessurvive.net';
const model=require('../data/game-updates.json'),copies=require('../data/game-updates-copy.json');
const {locales:metadataBase,petLocales}=require('../data/game-updates-metadata.json');
const Pet=require('./utility-pet');
const PC=require('./pc-navigation');
const isPet=(route,locale)=>route==='/'+locale+'/database/pet-system/';
const locales=require('../data/i18n/locales.json').locales;
const BEGIN='<!-- TS_GAME_UPDATES_BEGIN -->',END='<!-- TS_GAME_UPDATES_END -->';
const routeKinds={
  'updates/':'all','database/exclusive-gear/':'gear','guides/equipment-material-plan/':'gear',
  'heroes/':'faction','database/hero-star/':'faction','database/hero-exp/':'heroExp',
  'behemoths/':'exploration','database/behemoth-cell/':'exploration',
  'database/pet-system/':'pets','guides/pet-training-plan/':'pets',
  'database/turtle-race/':'events','database/alliance-duel/':'events',
  'guides/event-score-plan/':'events','tools/event-helper/':'events','tools/':'events',
  'eras/nuclear-age/':'nuclear','guides/reservoir-raid/':'other',
  'events/':'other','seasons/season-4/':'other'
};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function copy(locale){assert(copies[locale],'Missing update translation '+locale);return copies[locale];}
function kindFor(route){const relative=route.replace(/^\/[a-z-]+\//,'');return routeKinds[relative]||(/^database\/pet-system\/[^/]+\/$/.test(relative)?'pets':null);}
function sourceUrl(version,locale){const source=model.sources[version];assert(source,'Unknown announcement '+version);const lang=source.ids[locale]?locale:'en';return 'https://tilesurvivegame.com/'+(lang==='zh-tw'?'zh-TW':lang)+'/blog/'+source.ids[lang];}
function sectionAnchor(id){return 'game-update-'+id;}
const originalPetCount='class="ts3-directory-stats"><span><strong>7</strong>';
const updatedPetCount='class="ts3-directory-stats"><span><strong data-game-updates-count="">'+Pet.count()+'</strong>';
function strip(html){
 html=html.replace(updatedPetCount,originalPetCount).replace('class="ts3-directory-stats"><span><strong data-game-updates-count="">11</strong>',originalPetCount);
 html=html.replace(/<!-- TS_GAME_UPDATES_BEGIN -->[\s\S]*?<!-- TS_GAME_UPDATES_END -->/g,'');
 if(html.includes('data-game-updates-meta')){
  const route=new URL(parseHTML(html).document.querySelector('link[rel="canonical"]').getAttribute('href')).pathname,locale=route.split('/')[1];assert(isPet(route,locale)||route==='/'+locale+'/updates/','Update metadata on unsupported route');const base=isPet(route,locale)?petLocales:metadataBase;
  html=html.replace(/<(?:title|meta)\b(?=[^>]*\bdata-game-updates-meta="([^"]+)")[^>]*>(?:[^<]*<\/title>)?/g,(_,key)=>{assert(Object.hasOwn(base[locale]||{},key),'Unknown update metadata field');return base[locale][key];});
 }
 return html;
}
function metadata(locale){const c=copy(locale),title=c.title+' | TilesSurvive.net';return {title,description:c.intro,'og:title':title,'og:description':c.intro,'twitter:title':title,'twitter:description':c.intro};}
function projectMetadata(html,locale,route){
 if(isPet(route,locale)){
  assert.equal(html.split(originalPetCount).length,2,'A single original pet directory counter is required');
  html=html.replace(originalPetCount,updatedPetCount);
 }
 if(!isPet(route,locale)&&route!=='/'+locale+'/updates/')return html;for(const [key,value]of Object.entries(isPet(route,locale)?Pet.metadata(locale):metadata(locale))){const tag=key==='title'?'<title data-game-updates-meta="title">'+esc(value)+'</title>':'<meta data-game-updates-meta="'+key+'" '+(key.startsWith('og:')?'property':'name')+'="'+key+'" content="'+esc(value)+'">';const pattern=key==='title'?/<title\b[^>]*>[\s\S]*?<\/title>/i:new RegExp('<meta\\b(?=[^>]*(?:name|property)="'+key+'")[^>]*>','i');html=pattern.test(html)?html.replace(pattern,tag):html.replace('</head>',tag+'</head>');}return html;}
function linkLabel(relative,locale,root=ROOT){const file=path.join(root,locale,relative,'index.html');assert(fs.existsSync(file),'Missing update guide destination '+file);const d=parseHTML(fs.readFileSync(file,'utf8')).document;return d.querySelector('h1')?.textContent?.trim()||copy(locale).related;}
function validatePlanned(){
 const expected=['developer-plans-20261212'];
 assert.deepEqual((model.plannedNotices||[]).map(p=>p.id),expected,'Reviewed planned notice inventory');
 for(const p of model.plannedNotices){
  assert.equal(p.status,'announced-plans-not-confirmed-live');assert.equal(p.date,'2026-12-12');
  assert.equal(p.source,'2026-12-12');assert.equal(p.facts.confirmedReleaseDate,null);assert.equal(p.facts.newClientValues,null);assert.deepEqual(p.facts.newHeroIds,[]);
  assert.equal(p.facts.oceanTradePorts,4);assert(p.facts.oceanTradeStateSeasonProgress);assert(p.facts.pearlClashForceChatAndAssault);assert(p.facts.pawsomeWallsFrozenLaunchersAndSavedProgress);assert(p.facts.gemPopMatch3AndAllianceEnergy);
  const s=model.sources[p.source];assert.deepEqual(s.pinnedBodySha256,{"en":"74c78ac8d27f77919ba16fe398ea2e1e8dc3d95ef71501f55b8a5cf3d4392293","ko":"64e8749df7572e290d2cfee5dd50850d8f0367fafb23e10fefe5ae08f0c9fb7f"});
  for(const {code}of locales){const c=copy(code).plannedNotices?.[p.id];assert(c&&c.title&&c.lead&&Array.isArray(c.paragraphs)&&c.paragraphs.length===4,'Missing planned notice '+code);assert(c.lead.includes(p.date),'Missing publication date '+code);assert(c.paragraphs.every(t=>typeof t==='string'&&t.trim()),'Empty planned text '+code);}
 }
}
function renderPlanned(locale){
 return (model.plannedNotices||[]).map(p=>{const c=copy(locale).plannedNotices[p.id];return '<section class="game-update-plans" data-planned-notice="'+esc(p.id)+'" data-plan-status="'+esc(p.status)+'"><h3 id="game-update-'+esc(p.id)+'">'+esc(c.title)+'</h3><p>'+esc(c.lead)+'</p>'+c.paragraphs.map(t=>'<p>'+esc(t)+'</p>').join('')+'<div class="game-update-links"><a href="'+sourceUrl(p.source,locale)+'" rel="noopener noreferrer">'+esc(copy(locale).source)+' · '+esc(p.date)+'</a></div></section>';}).join('');
}
function render(locale,route,{root=ROOT}={}){
 const kind=kindFor(route);if(!kind)return '';
 const c=copy(locale),sections=model.sections.filter(s=>kind==='all'||s.id===kind);
 const style='<style data-game-updates-owned="style">.game-updates{margin:1.25rem 0;padding:1.1rem;border:1px solid var(--line,#d5dde8);border-radius:14px;background:var(--card,#fff);color:var(--ink,#172638);text-align:start}.game-updates h2{margin:0 0 .65rem}.game-update-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:1rem}.game-update-card{padding:1rem;border:1px solid var(--line,#d5dde8);border-radius:10px;min-width:0}.game-update-card h3{margin:0 0 .6rem}.game-update-card p,.game-updates-note{line-height:1.7}.game-update-links{display:flex;flex-wrap:wrap;gap:.5rem 1rem}.game-updates a{overflow-wrap:anywhere}.game-updates-legacy{padding:.8rem;border-inline-start:4px solid #b7791f;background:#fff6df;color:#49310b}</style>';
 if(kind==='heroExp')return style+'<section class="game-updates" data-game-updates-owned="content" data-game-update-kind="heroExp" aria-labelledby="game-updates-heading"><h2 id="game-updates-heading">'+esc(c.heroExp[0])+'</h2><p class="game-updates-legacy">'+esc(c.heroExp[1])+'</p></section>';
 return style+((kind==='all'||isPet(route,locale))?Pet.style:'')+'<section class="game-updates" data-game-updates-owned="content" data-game-update-kind="'+kind+'" aria-labelledby="game-updates-heading"><h2 id="game-updates-heading">'+esc(kind==='all'?c.title:c.sections[kind][0])+'</h2>'+(kind==='all'?'<p class="game-updates-note">'+esc(c.intro)+'</p>':'') +PC.render(locale,kind)+require('./pc-event-helper').render(locale,route)+(isPet(route,locale)?Pet.profile(locale):'')+'<div class="game-update-grid">'+sections.map(s=>{
  const [title,body]=c.sections[s.id];
  const refs=s.sources.map(v=>'<a href="'+sourceUrl(v,locale)+'" rel="noopener noreferrer">'+esc(c.source)+' · '+esc(v)+'</a>');
  const related=kind==='all'?s.links.filter(relative=>route!==('/'+locale+'/'+relative)).map(relative=>'<a href="/'+locale+'/'+relative+'">'+esc(linkLabel(relative,locale,root))+'</a>'):['<a href="/'+locale+'/updates/#'+sectionAnchor(s.id)+'">'+esc(c.readMore)+'</a>'];
  if(s.id==='pets'&&!isPet(route,locale))related.unshift(Pet.link(locale));
  return '<article class="game-update-card" id="'+sectionAnchor(s.id)+'">'+(kind==='all'?'<h3>'+esc(title)+'</h3>':'') +body.split('\n').map(paragraph=>'<p>'+esc(paragraph)+'</p>').join('')+(['gear','events'].includes(s.id)?'<p class="game-updates-legacy">'+esc(s.id==='gear'?c.legacyGear:c.legacyEvent)+'</p>':'')+'<div class="game-update-links">'+refs.concat(related).join('')+'</div></article>';
 }).join('')+'</div>'+(kind==='all'?renderPlanned(locale)+Pet.catalogue(locale):'')+'</section>';
}
function project(input,locale,route,options={}){
 if(!kindFor(route))return input;
 const html=strip(input),main=html.match(/<main\b[^>]*>[\s\S]*?<\/main>/i);assert(main,'Update owner requires main '+route);
 const h1=main[0].match(/<h1\b[^>]*>[\s\S]*?<\/h1>/i);assert(h1,'Update owner requires H1 '+route);
 // A direct child of main keeps the notice outside independently validated
 // hero, pet and Nuclear Age owners, even when their H1 is nested deeply.
 const relative=route.slice(locale.length+2);
 // Put changed rules before old tables and event controls. Match only
 // complete top-level boundaries; never insert within an independent owner.
 const boundary=isPet(route,locale)?/<section\b[^>]*id="pet-directory"/i:
  relative==='updates/'?/<section\b[^>]*class="home-section section-card"/i:
  relative==='tools/'?/<!-- TS_V4_WORKSPACE_BEGIN -->/:
  relative==='tools/event-helper/'?/<!-- TS_V3_EVENTS_BEGIN -->/:
  /^database\/(?:exclusive-gear|turtle-race|alliance-duel)\/$/.test(relative)?/<div\b[^>]*class="section-stack"/i:
  /^guides\/(?:equipment-material-plan|event-score-plan)\/$/.test(relative)?/<article\b/i:null;
 const offset=boundary?main[0].search(boundary):-1;
 const at=main.index+(offset<0?main[0].lastIndexOf('</main>'):offset);
 return projectMetadata(html.slice(0,at)+BEGIN+render(locale,route,options)+END+html.slice(at),locale,route);
}
function validateOwnership(html,locale,route,{required=false,root=ROOT}={}){
 const matches=[...html.matchAll(/<!-- TS_GAME_UPDATES_BEGIN -->([\s\S]*?)<!-- TS_GAME_UPDATES_END -->/g)];
 if(!matches.length){assert(!required||!kindFor(route),'Missing game updates '+route);assert(!/TS_GAME_UPDATES_|data-game-updates-owned/.test(html),'Orphaned game update owner');return false;}
 assert(kindFor(route),'Update owner on unsupported route '+route);assert.equal(matches.length,1,'Duplicate update owner '+route);
 const normalize=value=>parseHTML('<html><body>'+value+'</body></html>').document.body.innerHTML;
 assert.equal(normalize(matches[0][1]),normalize(render(locale,route,{root})),'Unreviewed update content '+route);
 const d=parseHTML(html).document;assert.equal(d.querySelector('[data-game-updates-owned="content"]').parentElement.tagName,'MAIN','Update notice must remain outside other content owners');
 if(isPet(route,locale)||route==='/'+locale+'/updates/'){
  if(isPet(route,locale)){
   assert.equal(d.querySelectorAll('[data-game-updates-count]').length,1,'Missing or duplicate pet total');
   assert.equal(d.querySelector('.ts3-directory-stats strong[data-game-updates-count]')?.textContent,String(Pet.count()),'Incorrect pet total');
   assert(html.includes(updatedPetCount),'Altered pet counter');
  }
  const expected=isPet(route,locale)?Pet.metadata(locale):metadata(locale),nodes=[...d.querySelectorAll('[data-game-updates-meta]')];assert.equal(nodes.length,Object.keys(expected).length,'Missing/duplicate update metadata');
  for(const [key,value]of Object.entries(expected)){const n=nodes.filter(n=>n.getAttribute('data-game-updates-meta')===key);assert.equal(n.length,1,'Duplicate update metadata '+key);assert.equal(key==='title'?n[0].textContent:n[0].getAttribute('content'),value,'Unreviewed update metadata '+key);}
 }else assert.equal(d.querySelectorAll('[data-game-updates-meta]').length,0,'Update metadata on unrelated page');
 assert(!/TS_GAME_UPDATES_|data-game-updates-owned|data-game-updates-count/.test(strip(html)),'Orphaned update content');return true;
}
function validateAndStrip(html,locale,route,options){validateOwnership(html,locale,route,options);return strip(html);}
function validateModel(){
 const gear=require('../data/exclusive-gear-266.json');assert.equal(gear.version.game,'2.6.600');assert.equal(gear.version.packageBuild,347);assert.equal(gear.profiles.length,26);assert.equal(gear.profiles.reduce((n,p)=>n+p.legacy.length,0),380);
 for(const p of gear.profiles.filter(p=>p.maxStars===10))assert.deepEqual(p.stars.map(s=>s.cumulative),[10,40,70,100,160,220,280,340,400,480,650]);
 validatePlanned();
 Pet.validate(locales.map(l=>l.code));
 assert.deepEqual(Object.keys(copies).sort(),locales.map(l=>l.code).sort(),'Update locale inventory');
 for(const {code}of locales){const c=copy(code);for(const field of ['title','intro','source','related','readMore','legacyGear','legacyEvent'])assert(typeof c[field]==='string'&&c[field].trim(),'Missing localized update '+code+' '+field);assert.deepEqual(Object.keys(c.sections).sort(),model.sections.map(s=>s.id).sort());for(const s of model.sections)assert(c.sections[s.id].length===2&&c.sections[s.id].every(v=>typeof v==='string'&&v.trim()));}
 const caps=require('../data/hero-growth-caps.json');assert.equal(caps.version.game,'2.6.600');assert.equal(caps.version.build,347);assert(Object.values(caps.heroes).length&&Object.values(caps.heroes).every(h=>h.maxLevel===165),'EXP notice requires the verified uniform hero cap');
 for(const {code}of locales){const c=copy(code);assert(Array.isArray(c.heroExp)&&c.heroExp.length===2&&c.heroExp.every(v=>typeof v==='string'&&v.trim()),'Missing localized EXP scope '+code);for(const fact of ['2.6.600','165','1–150','151–165'])assert(c.heroExp[1].includes(fact),'EXP scope fact missing '+code+' '+fact);}
 assert.equal(model.facts.gear.conversionBasis,'cumulative-fragments-spent');assert.equal(model.facts.gear.levelToStarMapping,null);assert.equal(model.facts.gear.starCosts,null);assert.equal(model.facts.events.pointsPerFragment,null);
 return {locales:locales.length,sections:model.sections.length};
}
function pages(root=ROOT){const result=[];for(const {code}of locales){for(const r of Object.keys(routeKinds))result.push(code+'/'+r+'index.html');const petRoot=path.join(root,code,'database/pet-system');for(const d of fs.readdirSync(petRoot,{withFileTypes:true}))if(d.isDirectory()&&fs.existsSync(path.join(petRoot,d.name,'index.html')))result.push(code+'/database/pet-system/'+d.name+'/index.html');}return result;}
function news(locale){
 const c=copy(locale),heroes=require('../data/xssr-heroes.json').heroes,heroCopy=require('../data/xssr-copy.json').locales[locale];
 const hero=id=>{const h=Array.isArray(heroes)?heroes.find(x=>x.id===id):heroes[id],name=h?.names?.[locale]||h?.name?.[locale];return typeof name==='string'?name:name?.value||id[0].toUpperCase()+id.slice(1);};
 return [
  {date:'2026-12-12',title:c.plannedNotices['developer-plans-20261212'].title,excerpt:c.plannedNotices['developer-plans-20261212'].paragraphs[0],anchor:sectionAnchor('developer-plans-20261212'),url:sourceUrl('2026-12-12',locale)},
  {date:'2026-12-04',version:'2.6.600',title:c.sections.gear[0],excerpt:c.sections.gear[1].split('\n')[0],anchor:sectionAnchor('gear'),url:sourceUrl('2.6.600',locale)},
  {date:'2026-11-27',heroId:'vulcan',title:hero('vulcan')+' · X-SSR',excerpt:heroCopy.vulcanOverview,anchor:sectionAnchor('faction'),url:sourceUrl('2026-11-27',locale)},
  {date:'2026-11-19',version:'2.6.500',title:c.sections.exploration[0],excerpt:c.sections.exploration[1],anchor:sectionAnchor('exploration'),url:sourceUrl('2.6.500',locale)}
 ];
}
function searchRecords(locale){const gear=require('./gear-266-copy').copy(locale);return [{url:'/'+locale+'/database/exclusive-gear/',title:gear.title+' | TilesSurvive.net',description:gear.description},{url:'/'+locale+'/updates/',title:metadata(locale).title,description:copy(locale).intro},{url:'/'+locale+'/database/pet-system/',title:Pet.metadata(locale).title,description:Pet.metadata(locale).description}];}
function projectSearch(data){const rows=new Map(locales.flatMap(l=>searchRecords(l.code)).map(r=>[r.url,r]));assert(Array.isArray(data.items),'Search items missing');return {...data,items:data.items.map(row=>rows.has(row.url)?{...row,...rows.get(row.url)}:row)};}
function build({root=ROOT,apply=true}={}){validateModel();let changed=0,searchChanged=0;const targets=pages(root);for(const file of targets){const locale=file.split('/')[0],route='/'+file.replace(/index\.html$/,''),full=path.join(root,file);assert(fs.existsSync(full),'Missing update target '+file);const before=fs.readFileSync(full,'utf8'),after=project(before,locale,route,{root});assert.equal(project(after,locale,route,{root}),after,'Update projection is not deterministic '+route);validateOwnership(after,locale,route,{root,required:true});if(before!==after){changed++;if(apply)fs.writeFileSync(full,after);}}for(const relative of ['data/search-index.json',...locales.map(l=>'data/search/'+l.code+'.json')]){const file=path.join(root,relative),before=fs.readFileSync(file,'utf8'),data=JSON.parse(before),next=projectSearch(data);if(JSON.stringify(data)!==JSON.stringify(next)){searchChanged++;if(apply)fs.writeFileSync(file,JSON.stringify(next,null,relative==='data/search-index.json'?2:undefined)+'\n');}}const result={owner:'game-updates',reviewedOn:model.reviewedOn,pages:targets.length,locales:locales.length,changed,searchChanged,applied:apply};console.log(JSON.stringify(result));return result;}
module.exports={ROOT,model,locales,copy,renderPlanned,validatePlanned,kindFor,sourceUrl,sectionAnchor,strip,render,project,projectMetadata,metadata,validateOwnership,validateAndStrip,validateModel,pages,news,searchRecords,projectSearch,build};
if(require.main===module)build({apply:!process.argv.includes('--check')});
