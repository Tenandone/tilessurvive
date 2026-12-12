'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {parseHTML}=require('linkedom');
const ROOT=path.resolve(__dirname,'..'),ORIGIN='https://tilessurvive.net';
const definitions=[
 ['calculators/ocean-enhancement/','build-266-gear','ocean-enhancement'],
 ['database/pet-system/pinchy/','build-companions-266','companions-266'],
 ['database/pet-system/puffy/','build-companions-266','companions-266'],
 ['database/pet-system/stellar/','build-companions-266','companions-266'],
 ['behemoths/blazing-reaper/','build-companions-266','companions-266'],
 ['behemoths/frostlight-sovereign/','build-companions-266','companions-266'],
 ['events/winter-festival/','build-seasonal-content','festival-266'],
 ['seasons/golden-voyage/','build-seasonal-content','festival-266']
];
const approved=definitions.map(([relative,owner,model])=>({id:relative.split('/').at(-2),path:relative,owner:'scripts/'+owner+'.js',model:'data/'+model+'.json',clientVersion:'2.6.600',clientBuild:347}));
function validateSource(e,root){
 const p=JSON.parse(fs.readFileSync(path.join(root,e.model),'utf8'));
 assert.equal(p.version.game||p.version,e.clientVersion);
 assert.equal(p.version.packageBuild||p.version.build||p.build,e.clientBuild);
 const owner=require(path.join(root,e.owner));
 for(const n of ['build','project','validateOwnership'])assert.equal(typeof owner[n],'function',e.owner+' '+n);
}
function record(e,locale,root=ROOT){
 const url='/'+locale+'/'+e.path;
 const head=fs.readFileSync(path.join(root,url,'index.html'),'utf8').split('</head>')[0];
 const d=parseHTML(head+'</head></html>').document;
 assert.equal(d.querySelector('link[rel="canonical"]')?.href,ORIGIN+url);
 const title=d.querySelector('title')?.textContent,description=d.querySelector('meta[name="description"]')?.content;
 assert(title&&description,'PC metadata '+url);
 return {language:locale,type:'guide',title,description,url};
}
function build(){
 const codes=require('../data/i18n/locales.json').locales.map(l=>l.code);
 const byCode=new Map(codes.map(l=>[l,approved.map(e=>record(e,l))]));
 const urls=new Set([...byCode.values()].flat().map(i=>i.url));
 assert.equal(urls.size,codes.length*approved.length);
 for(const code of [...codes,'']){
  const file=path.join(ROOT,code?'data/search/'+code+'.json':'data/search-index.json');
  const d=JSON.parse(fs.readFileSync(file,'utf8'));
  const rows=code?byCode.get(code):[...byCode.values()].flat();
  d.items=d.items.filter(r=>!urls.has(r.url)).concat(rows);
  d.itemCount=d.items.length;
  const original=fs.readFileSync(file,'utf8'),out=JSON.stringify(d,null,code?undefined:2)+'\n';
  if(original!==out)fs.writeFileSync(file,out);
 }
 const file=path.join(ROOT,'sitemap.xml'),before=fs.readFileSync(file,'utf8');
 const prior=new Set([...before.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]));
 const missing=[...urls].map(r=>ORIGIN+r).filter(url=>!prior.has(url));
 const merged=missing.length?before.replace('</urlset>',missing.map(url=>'<url><loc>'+url+'</loc></url>').join('\n')+'\n</urlset>'):before;
 const after=require('./sitemap-revisions').projectSitemap(merged);
 if(after!==before)fs.writeFileSync(file,after);
 return {urls:urls.size,sitemapAdded:missing.length};
}
module.exports={approved,validateSource,record,build};
if(require.main===module)console.log(build());
