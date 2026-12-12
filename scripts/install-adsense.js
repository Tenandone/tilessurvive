'use strict';
// Static head installation only. This does not create ad units or change account settings.
const fs=require('node:fs'),path=require('node:path'),{parseHTML}=require('linkedom');
const ROOT=path.resolve(__dirname,'..');
const PUBLISHER='ca-pub-9189957764761115';
const SRC='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client='+PUBLISHER;
const SNIPPET='<script async src="'+SRC+'" crossorigin="anonymous"></script>';
const excluded=new Set(['node_modules','components','scripts','data','config','img','css','js','management','private','internal','audit-results','test-results','tests','test','fixtures']);
function htmlFiles(root=ROOT){
  const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
    if(entry.isSymbolicLink()||entry.name.startsWith('.')||entry.name.startsWith('_')||excluded.has(entry.name))return[];
    const file=path.join(dir,entry.name);
    return entry.isDirectory()?walk(file):entry.isFile()&&/\.html?$/i.test(entry.name)?[file]:[];
  });
  return walk(root).sort().filter(file=>/<head(?:\s|>)/i.test(fs.readFileSync(file,'utf8')));
}
function inspect(html,label='HTML'){
  if(!/<head(?:\s|>)/i.test(html))return{document:false,installed:false};
  const d=parseHTML(html).document;
  if(!/<\/head\s*>/i.test(html)||!d.head)throw Error(label+': missing closing head');
  const scripts=[...d.querySelectorAll('script[src]')].filter(n=>{
    try{return new URL(n.getAttribute('src'),'https://tilessurvive.net').pathname.endsWith('/adsbygoogle.js');}catch{return false;}
  });
  const declared=[...d.querySelectorAll('[data-ad-client],meta[name="google-adsense-account"]')].map(n=>n.getAttribute('data-ad-client')||n.getAttribute('content'));
  for(const script of scripts){
    const url=new URL(script.getAttribute('src'),'https://tilessurvive.net');
    const clients=[...url.searchParams.getAll('client'),script.getAttribute('data-ad-client')].filter(Boolean);
    if(!clients.length)throw Error(label+': AdSense loader has no publisher');
    declared.push(...clients);
    if(url.origin!=='https://pagead2.googlesyndication.com'||url.pathname!=='/pagead/js/adsbygoogle.js')throw Error(label+': unexpected AdSense loader URL');
  }
  for(const id of declared)if(id!==PUBLISHER)throw Error(label+': unexpected AdSense publisher '+id);
  if(scripts.length>1)throw Error(label+': duplicate AdSense loaders');
  if(scripts.length){
    const script=scripts[0];
    if(!script.closest('head'))throw Error(label+': AdSense loader must be in head');
    if(!script.hasAttribute('async')||script.getAttribute('crossorigin')!=='anonymous')throw Error(label+': AdSense loader must use async and crossorigin=anonymous');
  }
  return{document:true,installed:scripts.length===1};
}
// Only protect pages with explicit calculation/plan actions. Catalogue filters,
// live previews and ordinary data tables keep the normal advertising policy.
// Legacy event-helper copies have no local controls but share a canonical tool.
// Keep route protection when a form is mounted by JS, and detect the same
// widgets on newly published routes before an Auto ads loader can run.
const calculatorRoutes=new Set([
  // Full PC calculator pages inherit the same exclusions. Existing catalogue
  // pages retain their placements when a supplementary widget is embedded.
  'calculators/ocean-enhancement','events/winter-festival',
  'database/pet-system/pinchy','database/pet-system/puffy','database/pet-system/stellar',
  'behemoths/frostlight-sovereign','behemoths/blazing-reaper',
  'tools/speedup-calculator','tools/event-helper','event-helper','calculators',
  'events','events/calendar','eras/nuclear-age','heroes/alita','heroes/furiosa','heroes/lava',
  'database/pet-system/chompy','database/pet-system/hopper','database/pet-system/snowy'
]);
function calculatorPage(html,label){
  const file=label.replaceAll('\\','/').replace(/^\//,'');
  const route=file.match(/^[a-z-]+\/(.+)\/index\.html$/)?.[1];
  return file==='makeup/vipcalc.html'||calculatorRoutes.has(route)
    || /<(?:main|form|section|button)\b[^>]*\s(?:data-(?:speedup-calculator-page|v3-plan-form|nuclear-planner|xssr-calculate|pets-phase2-exp|power-button|speed-button)\b|id=["']speedupCalculate["'])/i.test(html);
}
// Search, legal, transactional and redirect screens are permanent exclusions.
// Keep verification metadata and analytics. Never remove an unknown publisher.
function excludedPage(html,label='HTML'){
  const file=label.replaceAll('\\','/').replace(/^\//,'');
  return calculatorPage(html,file)||file==='404.html'||file==='tiktok-live-match/index.html'||file==='slot/index.html'||/^[a-z-]+\/(?:search|contact|privacy|terms|about|affiliate-disclosure|top-up|guides\/discount-topup(?:-promotion)?)\/index\.html$/.test(file)
    || /<meta\b[^>]*(?:http-equiv=["']refresh["']|\bnoindex\b)/i.test(html);
}
function removeLoader(html,label){
  if(!html.includes('adsbygoogle.js'))return html;
  inspect(html,label);
  const out=html.replace(/[ \t]*<script\b[^>]*\bsrc=["']https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js\?client=ca-pub-9189957764761115["'][^>]*>\s*<\/script>/i,'');
  if(out.includes('adsbygoogle.js'))throw Error(label+': unrecognized loader');
  return out;
}
function project(html,label='HTML'){
  if(excludedPage(html,label))return removeLoader(html,label);
  const status=inspect(html,label);
  if(!status.document||status.installed)return html;
  // Preserve existing GA4, consent, SEO and body markup byte-for-byte.
  const newline=html.includes('\r\n')?'\r\n':'\n';
  const result=html.replace(/<\/head\s*>/i,'  '+SNIPPET+newline+'</head>');
  if(!inspect(result,label).installed)throw Error(label+': installation failed');
  return result;
}
function run({root=ROOT,apply=false,check=false}={}){
  // Validate the complete set before writing any file.
  const plans=htmlFiles(root).map(file=>{
    const before=fs.readFileSync(file,'utf8'),after=project(before,path.relative(root,file));
    return{file,before,after,excluded:excludedPage(before,path.relative(root,file))};
  });
  const missing=plans.filter(p=>p.before!==p.after),excludedCount=plans.filter(p=>p.excluded).length;
  if(apply)for(const p of missing)fs.writeFileSync(p.file,p.after);
  return{publisher:PUBLISHER,pages:plans.length,excluded:excludedCount,installed:plans.filter(p=>(apply?p.after:p.before).includes('adsbygoogle.js')).length,missing:apply?0:missing.length,changed:apply?missing.length:0,mode:apply?'apply':check?'check':'dry-run',pass:!check||missing.length===0};
}
module.exports={PUBLISHER,SRC,SNIPPET,htmlFiles,inspect,calculatorPage,excludedPage,removeLoader,project,run};
if(require.main===module){
  const args=process.argv.slice(2);
  if(args.some(x=>!['--apply','--check'].includes(x))||args.includes('--apply')&&args.includes('--check'))throw Error('Usage: node scripts/install-adsense.js [--apply|--check]');
  const result=run({apply:args.includes('--apply'),check:args.includes('--check')});
  console.log(JSON.stringify(result));if(!result.pass)process.exitCode=1;
}
