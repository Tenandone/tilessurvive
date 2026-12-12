'use strict';
// Read-only postconditions for the retained 21-language release. A successful
// historical six-language build is deliberately not a publication decision.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),cp=require('node:child_process');
const {parseHTML}=require('linkedom');
const ROOT=path.resolve(__dirname,'..'),ORIGIN='https://tilessurvive.net';
const Identity=require('./site-identity'),Reviewed=require('./reviewed-routes'),Analytics=require('./analytics-invariants');
const BASELINE='6549f506e5ea7eec36c9598d850dbc630a54791a';
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const read=(root,file)=>fs.readFileSync(path.join(root,file),'utf8');
const json=(root,file)=>JSON.parse(read(root,file));
const urls=xml=>[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
function walk(root,relative){const dir=path.join(root,relative);return fs.existsSync(dir)?fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(root,path.posix.join(relative,e.name)):[path.posix.join(relative,e.name)]):[];}
function publicFiles(root=ROOT){const codes=json(root,'data/i18n/locales.json').locales.map(x=>x.code);return [...new Set([...codes.flatMap(c=>walk(root,c).filter(f=>f.endsWith('.html'))),...Identity.standaloneFiles(root),...(fs.existsSync(path.join(root,'data/site-identity.json'))?Identity.protectedFiles(root):[]),...walk(root,'data').filter(f=>/\.(json|js)$/.test(f)),...['js','css'].flatMap(dir=>walk(root,dir).filter(f=>/\.(js|css)$/.test(f))),...['index.html','tiktok-live-match/index.html','sitemap.xml','robots.txt'].filter(f=>fs.existsSync(path.join(root,f)))])].sort();}
function snapshot(root=ROOT,backup){const files={};for(const file of publicFiles(root)){const bytes=fs.readFileSync(path.join(root,file));files[file]=sha(bytes);if(backup){const to=path.join(backup,file);fs.mkdirSync(path.dirname(to),{recursive:true});fs.writeFileSync(to,bytes);}}return {schemaVersion:1,files,sitemapText:read(root,'sitemap.xml')};}
// Only the exact locale payloads validated by build-root-home are derived files.
const immutable=(file,rootHomeData)=>['robots.txt','sitemap.xml','favicon.ico','favicon-96x96.png','apple-touch-icon.png','icons/icon-192.png','icons/icon-512.png','img/brand/tiles-survive-app-2.6.400.webp'].includes(file)||/^(?:google|naver)[a-z0-9]+\.html$/.test(file)||/^(?:js|css)\//.test(file)||file.startsWith('data/')&&!rootHomeData.has(file)&&!/^data\/(?:search\/|v3-search\/|search-index\.json$)/.test(file);
function verifyStableFiles(root,before){const rootHomeData=new Set(json(root,'data/i18n/locales.json').locales.filter(l=>l.status==='published'&&l.code!=='en').map(l=>'data/root-home/'+l.code+'.json'));for(const [file,hash]of Object.entries(before.files))if(immutable(file,rootHomeData)){const current=fs.readFileSync(path.join(root,file));if(file==='sitemap.xml'&&sha(current)!==hash){assert.equal(sha(current),sha(require('./build-answer-guides').projectSitemap(before.sitemapText||'')),'Only reviewed answer lastmod changes are allowed');}else assert.equal(sha(current),hash,'Immutable release input changed: '+file);}for(const file of publicFiles(root))if(immutable(file,rootHomeData))assert(Object.hasOwn(before.files,file),'Unvalidated new public input: '+file);}
// Public introductions are reviewed separately from retained client records.
// The registry authorizes routes and release labels, never calculator inputs.
function officialRegistry(root=ROOT){return json(root,'data/xssr-heroes.json');}
function officialAdditions(data,routes,registry=officialRegistry(),locales=json(ROOT,'data/i18n/locales.json').locales){
 assert.equal(registry.schemaVersion,1,'Unsupported official hero registry');
 assert(Array.isArray(registry.heroes),'Missing official hero registry');
 const ids=new Set(),retained=new Map(data.heroes.filter(h=>h.variant==='base').map(h=>[h.id,h]));
 for(const h of registry.heroes){
  assert(/^[a-z][a-z0-9-]*$/.test(h.id)&&!ids.has(h.id),'Invalid or duplicate official hero identity');ids.add(h.id);
  assert.equal(h.rarity,'X-SSR','Unreviewed official rarity');
  const sources=h.release?.sources||[],captured=require('./xssr-details-data').record(h.id);
  assert(sources.length?sources.every(u=>{try{const source=new URL(u);return source.protocol==='https:'&&(source.hostname==='tilesurvivegame.com'||['x.com','twitter.com'].includes(source.hostname)&&/^\/TilesSurvive\/status\/\d+\/?$/i.test(source.pathname));}catch{return false;}}):captured?.evidenceRefs?.length&&Number.isSafeInteger(captured.clientId),'Hero lacks verified client or official evidence');
  for(const l of locales){const n=h.names?.[l.code];assert(n&&typeof n.value==='string'&&n.value.trim(),'Missing official/fallback hero name '+h.id+':'+l.code);if(n.status==='english-fallback')assert.equal(n.value,h.names.en.value,'Fallback must preserve English name');}
  if(retained.has(h.id))assert.equal(h.clientId,retained.get(h.id).clientId,'Official registry changed retained client identity');
  else {const verified=require('./xssr-details-data').record(h.id);if(verified){assert.equal(h.clientId,verified.clientId,'Public introduction cannot fabricate a client identity');assert.deepEqual(h.skills.map(s=>s.clientId),verified.skills.map(s=>s.clientId),'Verified hero skill binding changed');}else{assert.equal(h.clientId,null,'Public introduction cannot fabricate a client identity');assert.deepEqual(h.skills,[],'Official descriptions cannot fabricate client skill bindings');assert(!h.capabilities?.numericSkills&&!h.capabilities?.rankCosts&&!h.capabilities?.gearCosts,'Unknown numeric data cannot authorize calculations');}}
 }
 const additions=registry.heroes.filter(h=>!retained.has(h.id));
 assert.equal(routes.heroes.length,retained.size+additions.length,'Only reviewed identity routes may be published');
 assert.equal(new Set(routes.heroes.map(h=>h.id)).size,routes.heroes.length,'Duplicate hero route identity');
 for(const h of additions){const entry=routes.heroes.find(r=>r.id===h.id);assert(entry,'Missing reviewed official hero route');assert.deepEqual(Object.keys(entry.routes).sort(),locales.map(l=>l.code).sort(),'Official hero requires all locales');for(const l of locales)assert.equal(entry.routes[l.code],'/'+l.code+'/heroes/'+h.id+'/','Unreviewed official route shape');}
 return additions;
}
function reviewedSitemap(root=ROOT){
 const data=json(root,'data/hero-atlas-client.json'),routes=json(root,'data/hero-atlas-routes.json'),locales=json(root,'data/i18n/locales.json').locales;
 const additions=officialAdditions(data,routes,officialRegistry(root),locales),baseline=urls(cp.execFileSync('git',['show',BASELINE+':sitemap.xml'],{cwd:root,encoding:'utf8'}));
 const added=[...additions.flatMap(h=>locales.map(l=>ORIGIN+routes.heroes.find(r=>r.id===h.id).routes[l.code])),...Reviewed.routes(root).map(r=>ORIGIN+r.route)];assert(added.every(u=>!baseline.includes(u)),'Official additions overlap retained sitemap');return {baseline,added,expected:[...baseline,...added].filter(url=>!locales.some(l=>url===ORIGIN+'/'+l.code+'/search/'))};
}
function validateOfficialIsolation(root=ROOT,overrides={}){
 const data=json(root,'data/hero-atlas-client.json'),routes=json(root,'data/hero-atlas-routes.json'),registry=officialRegistry(root),locales=json(root,'data/i18n/locales.json').locales,additions=officialAdditions(data,routes,registry,locales);
 const details=json(root,'data/xssr-details.json');assert.match(details.version.game,/^\d+\.\d+\.\d+$/);assert(Number.isSafeInteger(details.version.build)&&details.version.build>0);require('./xssr-details-data').validate();
 const verifiedAdditions=additions.filter(h=>details.heroes[h.id]),formation=overrides.formation||json(root,'data/v4-formation.json'),relations=overrides.relations||json(root,'data/hero-pet-relations.json'),retained=new Map(data.heroes.filter(h=>h.variant==='base').map(h=>[h.id,h.clientId]).concat(verifiedAdditions.map(h=>[h.id,details.heroes[h.id].clientId])));
 assert.deepEqual(formation.heroes.map(h=>h.id).sort(),[...retained.keys()].sort(),'Formation must contain only verified client identities');
 for(const h of formation.heroes)assert.equal(h.clientId,retained.get(h.id),'Formation client identity differs from retained source');
 require('./pc-combat-pets').validate(formation);
 for(const h of additions){assert(!relations.heroes.some(r=>r.id===h.id),'Supplemental heroes must keep their own reviewed source');assert(!relations.rules.some(r=>r.heroId===h.id),'Unsupported pairing in legacy source');for(const r of formation.rules.filter(r=>r.heroId===h.id)){assert(details.heroes[h.id]&&r.heroSkillIds.every(id=>details.heroes[h.id].skills.some(s=>s.clientId===id)),'Unsupported hero skill in pairing');const pet=formation.pets.find(p=>p.id===r.petId);assert(pet&&r.petSkillIds.every(id=>pet.skills.some(s=>s.clientId===id)),'Unsupported pet skill in pairing');}}
 const expectedSupplement=require('./sync-xssr-formation').additions(formation).rules;assert.deepEqual(formation.rules.filter(r=>additions.some(h=>h.id===r.heroId)),expectedSupplement,'Only source-derived supplemental pet rules may enter calculations');
 const privatePattern=/(?:[A-Z]:[\\/](?:Users|workspace)|authorized-decryption|decoded-language|normalized-complete-v1|raw-template-and-bindings)/i;
 for(const file of ['data/xssr-heroes.json','data/xssr-copy.json','data/xssr-lava-growth.json','data/xssr-details.json','data/hero-growth-profiles.json'])if(fs.existsSync(path.join(root,file)))assert(!privatePattern.test(read(root,file)),'Private client material in public X-SSR data');
 let pages=0;if(!overrides.inputsOnly)for(const h of additions)for(const l of locales){const route=routes.heroes.find(r=>r.id===h.id).routes[l.code],html=(overrides.readPage||((file)=>read(root,file)))(route.slice(1)+'index.html'),d=parseHTML(html).document,verified=details.heroes[h.id],owner=d.querySelector('[data-hero-atlas-owned="'+(verified?'xssr':'announcement')+'"]');
  assert(owner&&owner.getAttribute('data-hero-id')===h.id,'Hero requires its reviewed data-backed page owner');
  if(verified){assert.equal(Number(owner.getAttribute('data-client-hero-id')),verified.clientId);assert.deepEqual([...owner.querySelectorAll('[data-xssr-skill]')].map(n=>Number(n.getAttribute('data-xssr-skill'))),verified.skills.map(s=>s.clientId),'Page must display only verified client skills');}
  else {assert(!owner.hasAttribute('data-client-hero-id'),'Official-only page cannot claim a client ID');assert.equal(owner.querySelectorAll('[data-xssr-skill], [data-xssr-calculator]').length,0,'Unknown values must not enter a numeric calculator');}
  assert.equal(owner.querySelectorAll('[data-hero-release]').length,0,'Release status must not gate hero content');
  assert(!privatePattern.test(html),'Private client filesystem path or raw audit material on an official hero page');pages++;
 }
 return {officialPages:pages,calculationIdentities:formation.heroes.length,officialGameplayRows:verifiedAdditions.length};
}
function validatePublication(data,publication,routes,registry=officialRegistry()){
 assert.equal(data.heroes.length,35,'A new client row requires an explicit publication review');
 assert.equal(new Set(data.heroes.map(h=>h.clientId)).size,35,'Duplicate client identity');
 const additions=officialAdditions(data,routes,registry);
 assert.deepEqual([...publication.heldForms].sort(),['chef-ken-promoted','freya-promoted','eva-promoted','travis-promoted','lucky-promoted','sarge-promoted'].sort(),'Promotion release policy changed without review');
 assert.deepEqual(publication.newPublished.map(h=>h.id),['lava'],'New release needs evidence and route review');
 for(const p of publication.newPublished){assert(data.heroes.some(h=>h.id===p.id&&h.clientId===p.clientId));assert(p.releaseEvidence?.length&&p.releaseEvidence.every(u=>new URL(u).hostname==='tilesurvivegame.com'),'New release lacks official evidence');}
 for(const h of data.heroes){assert(h.sourceId&&h.nameKey,'Missing source identity');if(h.variant==='promoted')assert(publication.heldForms.includes(h.id),'Unreviewed promoted form');else assert(routes.heroes.some(r=>r.id===h.id),'Unreviewed base identity');}
 for(const id of ['furiosa','alita'])assert(!data.heroes.some(h=>h.id===id),'Missing core data cannot become a fabricated client row');
 return {forms:35,identities:29,officialIntroductions:additions.length,catalogIdentities:29+additions.length,held:6};
}
function validateDocument(html,{locale,route,routes,registry}){
 const head=parseHTML(html.match(/<head\b[^>]*>[\s\S]*?<\/head>/i)?.[0]||'').document;
 assert.equal(head.querySelector('link[rel="canonical"]')?.getAttribute('href'),ORIGIN+route,route+' canonical');
 assert.equal(/noindex/i.test(head.querySelector('meta[name="robots"]')?.getAttribute('content')||''),route==='/'+locale+'/search/',route+' indexability');
 const lang=html.match(/<html\b[^>]*\blang=["']([^"']+)["']/i)?.[1];
 const l=registry.find(x=>x.code===locale);assert([l.code,l.htmlLang,l.numberLocale].some(x=>x?.toLowerCase()===lang?.toLowerCase()),route+' document language');
 const alternatives=[...head.querySelectorAll('link[rel="alternate"][hreflang]')];assert.equal(alternatives.length,registry.length+1,route+' complete hreflang');
 for(const other of registry){const found=alternatives.filter(n=>n.getAttribute('hreflang').toLowerCase()===other.hreflang.toLowerCase());assert.equal(found.length,1,route+' unique hreflang '+other.code);assert.equal(found[0].getAttribute('href'),ORIGIN+routes[other.code],route+' equivalent destination');}
 assert.equal(alternatives.find(n=>n.getAttribute('hreflang')==='x-default')?.getAttribute('href'),ORIGIN+(routes.en==='/en/'?'/':routes.en),route+' x-default');
 const payload=JSON.parse(head.getElementById('ts-locale-routes')?.textContent||'null');assert.deepEqual(payload,routes,route+' current-page language map');
 const ui=JSON.parse(head.getElementById('ts-global-ui')?.textContent||'null');assert.equal(ui?.locale,locale,route+' UI locale');const required=Object.keys(require('../data/i18n/ui/en.json').copy);assert.deepEqual(Object.keys(ui.copy||{}).sort(),required.sort(),route+' UI key inventory');assert(Object.values(ui.copy).every(x=>typeof x==='string'&&x.trim()),route+' complete UI');assert(ui.affiliate?.length===4&&ui.affiliate.every(x=>typeof x==='string'&&x.trim()),route+' affiliate UI');
 const menus=[...html.matchAll(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi)].map(m=>m[0]).filter(s=>/hreflang=/.test(s));assert(menus.length,route+' static language navigation');
 for(const menu of menus){const links=[...parseHTML(menu).document.querySelectorAll('a[hreflang]')];assert.equal(links.length,registry.length,route+' language menu count');for(const other of registry)assert(links.some(a=>a.getAttribute('href')===routes[other.code]),route+' language menu destination '+other.code);}
 // Later owners supply their own navigation. Legacy TOCs must not copy their
 // headings into unowned text which the global translator cannot classify.
 for(const nav of [...html.matchAll(/<nav\b[^>]*class=["'][^"']*ts3-contents[^"']*["'][^>]*>[\s\S]*?<\/nav>/gi)])assert(!/href=["'][^"']*#(?:v3-|v4-|growth-plan|hero-atlas|hero-pet)/.test(nav[0]),route+' legacy TOC captured a managed owner');
 return true;
}
function preservedContent(html){
 const programs=[],models=[],tables=[];
 for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
  const attrs=m[1],id=attrs.match(/\bid=["']([^"']+)["']/)?.[1];
  if(/\bsrc=/.test(attrs))continue;
  if(/application\/json/.test(attrs)){if(['ts-global-ui','ts-locale-routes'].includes(id)||/data-(?:v3-|hero-pet)/.test(attrs))continue;models.push(sha(m[2]));}
  else if(!/application\/ld\+json/.test(attrs)&&!/data-(?:v3-|hero-pet)/.test(attrs))programs.push(sha(m[2]));
 }
 for(const m of html.matchAll(/<table\b[^>]*>[\s\S]*?<\/table>/gi)){const values=m[0].replace(/<[^>]*>/g,' ').match(/\d+(?:[.,]\d+)*(?:%|[KMB])?/g)||[];if(values.length)tables.push(sha(JSON.stringify(values)));}
 const ads=[...html.matchAll(/<script\b[^>]*>[\s\S]*?<\/script>/gi)].map(m=>m[0]).filter(s=>/adsbygoogle|googlesyndication|fundingchoices|__tcfapi|__gpp/i.test(s));
 const ten=[...html.matchAll(/<a\b[^>]*href=["']([^"']*lootbar[^"']*)["'][^>]*>/gi)].map(m=>m[1]);
 return {programs,models,tables,ads,ten};
}
function verifyPreserved(before,after,file){
 Analytics.preserved(before,after);
 const answerLocale=file.split('/')[0],answerRoute='/'+file.replace(/index\.html$/,'');
 const Updates=require('./build-game-updates');after=Updates.validateAndStrip(after,answerLocale,answerRoute);before=Updates.strip(before);
 after=require('./answer-guide-content').validateAndStrip(after,answerLocale,answerRoute);before=require('./answer-guide-content').strip(before);
 const System=require('./build-v6-system');before=Identity.strip(System.strip(before));after=Identity.strip(System.strip(after));
 const locale=file.split('/')[0],route='/'+file.replace(/index\.html$/,'');
 const Atlas=require('./build-hero-atlas');if(Atlas.isOwnedRoute(route)){Atlas.validateOwnership(after,locale,route);before=Atlas.project(before,locale,route);}
 if(route==='/'+locale+'/eras/nuclear-age/'){const Nuclear=require('./build-nuclear-age');Nuclear.validateOwnership(after,locale,route);before=Nuclear.project(before,locale,route);}
 const Buildings=require('./build-buildings-unified');
 if(Buildings.pages.includes(file)){
  // Only the registered building sheet and original-effect projection may
  // replace retained A/B output. Everything else still enters the same
  // protected program/model/table/ad/TEN comparisons below.
  Buildings.validateOwnership(after,locale,file.split('/')[2]);
  before=Buildings.project(before,locale,file.split('/')[2]);
 }
 if(/^[a-z-]+\/index\.html$/.test(file)&&after.includes('data-v5-home')){
  const V5=require('./build-v5-landing');V5.validateOwnership(after,locale);
  assert.equal(parseHTML(after).document.querySelector('main').innerHTML,parseHTML(System.strip(V5.project(before,locale))).document.querySelector('main').innerHTML,file+' exact reviewed landing replacement');
  assert.deepEqual(preservedContent(before).ads,preservedContent(after).ads,file+' protected ads');return;
 }
 if(/^[a-z-]+\/codes\/index\.html$/.test(file)&&after.includes('data-gift-owned')){
  const Gift=require('./build-gift-codes'),V3=require('./build-v3-platform');Gift.validateOwnership(after,locale);
  const expected=Gift.project(V3.project(before,locale,route),locale);
  assert.equal(parseHTML(after).document.querySelector('main').innerHTML,parseHTML(expected).document.querySelector('main').innerHTML,file+' exact reviewed gift-code replacement');
  const a=preservedContent(expected),b=preservedContent(after);for(const key of ['programs','models','ads','ten'])assert.deepEqual(b[key],a[key],file+' protected '+key);
  assert.deepEqual(preservedContent(before).ads,b.ads,file+' protected pre-update ads');return;
 }
 if(/^[a-z-]+\/top-up\/index\.html$/.test(file)){
  const V3=require('./build-v3-platform'),expected=V3.project(before,locale,route);V3.validateOwnership(after,locale,route);
  assert.equal(parseHTML(after).document.querySelector('main').innerHTML,parseHTML(expected).document.querySelector('main').innerHTML,file+' exact reviewed TEN replacement');
  const a=preservedContent(expected),b=preservedContent(after);for(const key of ['programs','models','ads','ten'])assert.deepEqual(b[key],a[key],file+' protected '+key);
  assert.deepEqual(preservedContent(before).ads,b.ads,file+' protected pre-update ads');return;
 }
 const V4=require('./v4-workbench-content');if(V4.kindFor(route)){V4.validateOwnership(after,locale,route);before=V4.strip(before);after=V4.strip(after);}
 const a=preservedContent(before),b=preservedContent(after);for(const key of ['programs','models','ads','ten'])assert.deepEqual(b[key],a[key],file+' protected '+key);let at=0;for(const value of a.tables){at=b.tables.indexOf(value,at);assert(at>=0,file+' original numeric table removed or changed');at++;}
}
function hook(root=ROOT){const script='scripts/build-hero-pet-pages.js',data='data/hero-pet-relations.json',hasScript=fs.existsSync(path.join(root,script)),hasData=fs.existsSync(path.join(root,data));assert.equal(hasScript,hasData,'Hero/pet renderer and validated data must enter the release together');if(!hasScript)return null;const owner=require(path.join(root,script));assert.equal(typeof owner.validate,'function','Hero/pet model validator is required');assert.equal(typeof owner.project,'function','Hero/pet pure projection is required');owner.validate(json(root,data));return script;}
function validateBuildings(root=ROOT,{readPage=file=>read(root,file)}={}){
 const owner=require(path.join(root,'scripts/build-buildings-unified')),registry=require(path.join(root,'scripts/building-data-registry')),codes=json(root,'data/i18n/locales.json').locales.map(l=>l.code);
 for(const key of ['project','validateOwnership'])assert.equal(typeof owner[key],'function','Missing unified building owner '+key);
 assert.deepEqual([...owner.codes].sort(),[...codes].sort(),'Unified building locale inventory changed');
 assert.deepEqual([...owner.slugs].sort(),[...registry.slugs].sort(),'Unified building route inventory changed');
 const expected=codes.flatMap(locale=>registry.slugs.map(slug=>`${locale}/buildings/${slug}/index.html`));
 assert.equal(new Set(owner.pages).size,owner.pages.length,'Duplicate unified building publication page');
 assert.deepEqual([...owner.pages].sort(),[...expected].sort(),'Unified building publication coverage changed');
 for(const file of expected){const [locale,,slug]=file.split('/');assert.equal(owner.validateOwnership(readPage(file),locale,slug),true,file+' unified building ownership');}
 return {locales:codes.length,routes:registry.slugs.length,pages:expected.length,buildingIds:registry.model.buildings.length};
}
function validateInputs(root=ROOT){
 const locales=json(root,'data/i18n/locales.json').locales;assert.equal(locales.length,21,'The published locale set must not shrink');
 const publication=validatePublication(json(root,'data/hero-atlas-client.json'),json(root,'data/hero-atlas-publication.json'),json(root,'data/hero-atlas-routes.json'),officialRegistry(root));
 Identity.validateAssets(root);hook(root);const isolation=validateOfficialIsolation(root,{inputsOnly:true});
 const updates=require('./build-game-updates').validateModel();
 return {status:'PASS',phase:'source-inputs',publication,isolation,updates};
}
function validate(root=ROOT,{before,backup,allowUnprojectedIdentity=false}={}){
 if(!allowUnprojectedIdentity)require('./build-reader-quality').validate(root);
 const identity=Identity.validate(root,{required:!allowUnprojectedIdentity}),reviewedRoutes=Reviewed.validate(root);
 const buildingsUnified=validateBuildings(root),growthBuildings=require(path.join(root,'scripts/sync-v4-building-projection')).validate(undefined,{root});
 for(const file of Identity.standaloneFiles(root)){const html=read(root,file);Analytics.signature(html);if(before&&backup&&before.files[file])Analytics.preserved(read(backup,file),html);}
 const registry=json(root,'data/i18n/locales.json').locales;
 const policy=require(path.join(root,'scripts/build-analytics-privacy'));policy.validate();for(const l of registry)policy.validateOwnership(read(root,l.code+'/privacy/index.html'),l.code);
 assert.equal(registry.length,21,'The published locale set must not shrink');
 const model=validatePublication(json(root,'data/hero-atlas-client.json'),json(root,'data/hero-atlas-publication.json'),json(root,'data/hero-atlas-routes.json'),officialRegistry(root));hook(root);const isolation=validateOfficialIsolation(root);
 const expected=reviewedSitemap(root).expected;const actual=urls(read(root,'sitemap.xml'));assert.equal(new Set(actual).size,actual.length,'Duplicate sitemap URL');assert.deepEqual([...actual].sort(),[...expected].sort(),'Retained sitemap plus reviewed official introductions only');
 const expectedSet=new Set(expected);for(const file of publicFiles(root).filter(f=>f.endsWith('.html'))){const html=read(root,file),head=parseHTML(html.match(/<head\b[^>]*>[\s\S]*?<\/head>/i)?.[0]||'').document,canonical=head.querySelector('link[rel="canonical"]')?.getAttribute('href'),own=ORIGIN+'/'+file.replace(/index\.html$/,'');if(canonical===own&&!/noindex/i.test(head.querySelector('meta[name="robots"]')?.getAttribute('content')||''))assert(expectedSet.has(own),'Unreviewed canonical route from a legacy builder: '+own);}
 const groups=require(path.join(root,'scripts/lib/global-localization')).routeGroups(root);assert.equal(groups.length,121+model.officialIntroductions+reviewedRoutes.routeGroups,'Canonical route inventory changed');let pages=0;
 for(const group of groups)for(const l of registry){const route=group.routes[l.code];assert(route,'Missing locale counterpart '+group.id+'/'+l.code);const file=route.slice(1)+'index.html',html=read(root,file);validateDocument(html,{locale:l.code,route,routes:group.routes,registry});if(before&&backup&&before.files[file])verifyPreserved(read(backup,file),html,file);pages++;}
 const index=json(root,'data/search-index.json');assert.equal(index.itemCount,index.items.length);assert.equal(new Set(index.items.map(i=>i.url)).size,index.items.length);const indexed=new Set(index.items.map(i=>i.url));
 for(const l of registry){const raw=json(root,'data/search/'+l.code+'.json'),derived=json(root,'data/v3-search/'+l.code+'.json');assert.equal(raw.items.length,raw.itemCount);assert.equal(derived.items.length,raw.itemCount);assert.deepEqual(derived.items.map(({search,...item})=>item),raw.items,l.code+' search source preservation');for(const item of raw.items){assert(indexed.has(item.url),'Missing aggregate record');assert(item.url.startsWith('/'+l.code+'/'),'Cross-language search record');}}
 const answerGuides=require('./build-answer-guides').validate({root,required:!allowUnprojectedIdentity});
 const Updates=require('./build-game-updates');for(const file of Updates.pages(root)){const locale=file.split('/')[0],route='/'+file.replace(/index\.html$/,'');Updates.validateOwnership(read(root,file),locale,route,{root,required:true});}
 if(!allowUnprojectedIdentity)require('./build-root-home').validate(root);
 if(before)verifyStableFiles(root,before);
 return {status:'PASS',locales:registry.length,canonicalPages:pages,sitemapURLs:actual.length,routeGroups:groups.length,searchRecords:index.itemCount,...model,...isolation,siteIdentity:identity,reviewedRoutes,buildingsUnified,growthBuildings,answerGuides};
}
module.exports={ROOT,BASELINE,officialRegistry,officialAdditions,reviewedSitemap,validateOfficialIsolation,publicFiles,snapshot,validatePublication,validateDocument,preservedContent,verifyPreserved,verifyStableFiles,hook,validateBuildings,validateInputs,validate};
if(require.main===module)console.log(JSON.stringify(validate()));
