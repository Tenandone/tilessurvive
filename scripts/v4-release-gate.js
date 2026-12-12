'use strict';
const fs=require('fs'),path=require('path'),cp=require('child_process'),assert=require('assert/strict'),{parseHTML}=require('linkedom');
const V4=require('./v4-workbench-content'),Search=require('./build-v4-search'),BASE='fe4d8d394b5f4e0624ac8e8be15864e5de5e00b8',ROOT=path.resolve(__dirname,'..');
const lf=s=>s.replaceAll('\r\n','\n');
function stripReviewedPresentation(html,locale,route,root=ROOT){html=require('./build-game-updates').validateAndStrip(html,locale,route);html=require('./answer-guide-content').validateAndStrip(html,locale,route);const V6=require('./build-v6-system'),Identity=require('./site-identity');const current=V6.validateOwnership(html,locale,route,{root})?V6.strip(html):html;return Identity.validateOwnership(current,{root})?Identity.strip(current):current;}
function projectReviewedAnswerSurroundings(html,locale,route){
 const Answers=require('./answer-guide-content');if(!Answers.guide(locale,route))return html;
 // The approved answer owner serializes its host document as well as adding
 // delimited blocks. Apply that exact projection to the expected baseline;
 // never normalize the actual document or erase unrelated mutations.
 return Answers.validateAndStrip(Answers.project(html,locale,route),locale,route,{required:true});
}
function baseline(files,root,ref=BASE){const b=cp.execFileSync('git',['cat-file','--batch'],{cwd:root,input:files.map(f=>ref+':'+f).join('\n')+'\n',maxBuffer:100e6});let at=0;return new Map(files.map(f=>{const end=b.indexOf(10,at),m=/^[a-f0-9]+ blob (\d+)$/.exec(b.subarray(at,end).toString());assert(m,'Missing baseline '+f);at=end+1;const s=b.subarray(at,at+Number(m[1])).toString();at+=Number(m[1])+1;return [f,s];}));}
function projectOriginalSearchRow(row,locale,{root=ROOT,atlas=new Map()}={}){
 if(row.url==='/'+locale+'/codes/'){const c=require('./gift-codes-content').copy(locale);return {...row,title:c.title+' | TilesSurvive.net',description:c.intro};}
 if(row.url==='/'+locale+'/top-up/')return {...row,description:require('./ten-benefits-content').summary(locale)};
 const anchor=['lava-skills','lava-growth'].find(id=>row.url==='/'+locale+'/heroes/lava/#'+id),clean=v=>v.replace(/\s+/gu,' ').trim();
 if(!anchor){if(!atlas.has(row.url)&&row.url!=='/'+locale+'/'&&row.url!=='/'+locale+'/updates/'&&row.url!=='/'+locale+'/database/pet-system/'&&row.url!=='/'+locale+'/database/exclusive-gear/')return row;const d=parseHTML(fs.readFileSync(path.join(root,row.url.slice(1),'index.html'),'utf8')).document;return {...row,title:clean(d.querySelector('title').textContent),description:clean(d.querySelector('meta[name="description"]').getAttribute('content'))};}
 const d=parseHTML(fs.readFileSync(path.join(root,locale,'heroes/lava/index.html'),'utf8')).document,section=d.getElementById(anchor);assert(section,'Lava search anchor missing');return {...row,title:clean(section.querySelector('h2').textContent),description:clean(section.querySelector('p').textContent)};
}
function verifyOriginalSearchRows(before,after,locale,options){const originals=new Set(before.map(row=>row.url)),expected=before.map(row=>projectOriginalSearchRow(row,locale,options));assert.deepEqual(after.filter(row=>originals.has(row.url)),expected,locale+' every original search row with exact reviewed owner metadata');}
function validate(root=ROOT){const codes=require(path.join(root,'data/i18n/locales.json')).locales.map(l=>l.code),files=codes.flatMap(c=>Object.keys(V4.routes).map(r=>c+'/'+r+'index.html')),old=baseline([...files,...codes.map(c=>'data/search/'+c+'.json'),'sitemap.xml','robots.txt'],root),atlas=require('./build-hero-atlas-search').atlasRoutes(root);let owners=0;
for(const file of files){const current=fs.readFileSync(path.join(root,file),'utf8'),locale=file.split('/')[0],route='/'+file.replace(/index\.html$/,'');V4.validateOwnership(current,locale,route);const reviewed=stripReviewedPresentation(current,locale,route,root),Era=require(path.join(root,'scripts/build-nuclear-age.js'));if(Era.linkRoutes(locale).includes(route))assert.equal(Era.validateLinks(reviewed,locale,route),true);const surrounding=Era.linkRoutes(locale).includes(route)?Era.stripLinks(reviewed):reviewed;const expected=route.endsWith('/heroes/')?require('./build-hero-atlas').project(require('./build-v3-platform').project(old.get(file),locale,route),locale,route):route.endsWith('/database/pet-system/')?require('./build-hero-pet-pages').project(require('./build-v3-platform').project(old.get(file),locale,route),locale):require('./build-v3-platform').project(old.get(file),locale,route);
// Reconstruct the expected HTML with today's approved loader exclusions.
// The actual page remains untouched and must still match byte for byte.
const answers=projectReviewedAnswerSurroundings(expected,locale,route);
const companionHub=route==='/'+locale+'/database/pet-system/';
const projected=companionHub?require('./build-companions-266').project(answers,locale,route):answers;
const metadata=require('./build-reader-metadata').project(projected,locale,route);
const expectedPage=require('./install-adsense').project(metadata,file);
assert.equal(lf(V4.strip(surrounding)),lf(expectedPage),file+' exact preserved surrounding content');
const d=parseHTML(current).document;assert(d.querySelector('[data-v4-owned]'),file+' owner missing');assert.equal(projectReviewedAnswerSurroundings(V4.project(reviewed,locale,route),locale,route),reviewed,file+' idempotent');if(V4.kindFor(route)==='workspace'){assert.equal(d.querySelectorAll('[role="tab"]').length,3);for(const [key,src]of Object.entries(JSON.parse(d.querySelector('[data-v4-config]').textContent).models))assert(fs.existsSync(path.join(root,src.split('?')[0].slice(1))),key+' model');}owners++;}
assert.equal(lf(fs.readFileSync(path.join(root,'robots.txt'),'utf8')),lf(old.get('robots.txt')),'robots.txt unchanged');
const sitemap=[...fs.readFileSync(path.join(root,'sitemap.xml'),'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);assert.deepEqual(sitemap.slice().sort(),require('./client-release-gate').reviewedSitemap(root).expected.sort(),'Only reviewed official hero sitemap additions');
// Retain every row and its order from the fetched task-start release, including
// earlier reviewed Nuclear Age additions. Owner projections may insert new rows
// before a retained reviewed route; original relative order and exact fields stay fixed.
const retainedSearch=baseline(codes.map(c=>'data/search/'+c+'.json'),root,'e17a3bc21b02fb5612f4a1de3ca1f57fce773585');
let search=0,addedSearchRecords=0,retainedSearchRecords=0;
for(const c of codes){
 const f='data/search/'+c+'.json',before=JSON.parse(retainedSearch.get(f)).items,after=JSON.parse(fs.readFileSync(path.join(root,f),'utf8')).items;retainedSearchRecords+=before.length;
 verifyOriginalSearchRows(before,after,c,{root,atlas});
 const official=[...atlas].filter(([,r])=>r.locale===c&&r.hero.catalogKind==='official-introduction').map(([url])=>{const d=parseHTML(fs.readFileSync(path.join(root,url.slice(1),'index.html'),'utf8')).document,clean=v=>v.replace(/\s+/gu,' ').trim();return {language:c,type:'heroe',title:clean(d.querySelector('title').textContent),description:clean(d.querySelector('meta[name="description"]').getAttribute('content')),url};});
 const prior=new Set(before.map(r=>r.url)),additions=[...Search.records(c),...official,...require('./reviewed-routes').searchRecords(c,root)].filter(r=>!prior.has(r.url));assert.deepEqual(after.filter(row=>!prior.has(row.url)),additions,c+' only reviewed V4 and official hero records');search+=after.length;addedSearchRecords+=additions.length;
}
assert.equal(search,retainedSearchRecords+addedSearchRecords);return {status:'PASS',locales:codes.length,pages:owners,newURLs:require('./client-release-gate').reviewedSitemap(root).added.length,searchRecords:search,addedSearchRecords};}
module.exports={BASE,baseline,stripReviewedPresentation,projectReviewedAnswerSurroundings,projectOriginalSearchRow,verifyOriginalSearchRows,validate};if(require.main===module)console.log(JSON.stringify(validate()));
