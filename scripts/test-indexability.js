'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const A=require('./audit-indexability');
const origin='https://tilessurvive.net';
const english='This guide explains the verified progression, the distinct material requirements, and the limits of the calculation. Choose a current stage and a target stage to compare the actual resources needed. Values are retained separately for each supported game profile so the reader can check the applicable scope.';
const korean='이 안내는 검증된 성장 구간과 서로 다른 재료 요구량 및 계산 범위를 설명합니다. 현재 단계와 목표 단계를 선택하면 실제로 필요한 자원을 비교할 수 있습니다. 서로 다른 게임 프로필을 섞지 않으며 독자가 적용 범위를 확인하도록 값을 구분합니다. 표의 숫자가 같아도 언어별 설명과 사용 목적을 독립적으로 평가합니다.';
function fixture(t,codes=['en','ko']){
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'tiles-indexability-')),root=path.join(base,'site'),out=path.join(base,'out');fs.mkdirSync(root);
 t.after(()=>{assert(base.startsWith(path.join(os.tmpdir(),'tiles-indexability-')));fs.rmSync(base,{recursive:true,force:true});});
 const write=(file,text)=>{const p=path.join(root,file);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,text);};
 const locales=codes.map(code=>({code,htmlLang:code,hreflang:code,dir:code==='ar'?'rtl':'ltr',aliases:[]}));write('data/i18n/locales.json',JSON.stringify({locales}));write('robots.txt','User-agent: *\nAllow: /\nSitemap: '+origin+'/sitemap.xml\n');
 const urls=[];
 function page(route,options={}){const locale=route.split('/')[1],suffix=route.replace(/^\/[^/]+\//,'/'),canonical=options.canonical??origin+route,alternates=options.alternates??(route==='/'?`<link rel="alternate" hreflang="x-default" href="${origin}/">`:codes.map(l=>`<link rel="alternate" hreflang="${l}" href="${origin}/${l}${suffix}">`).join('')+`<link rel="alternate" hreflang="x-default" href="${origin}/en${suffix}">`),body=options.body??`<p>${locale==='ko'?korean:english}</p>`,title=options.title??route;
  const html=`<!doctype html><html lang="${locale||'en'}"${route==='/'?' data-root-home':''}><head><title>${title}</title><meta name="description" content="Description ${route}"><meta name="viewport" content="width=device-width"><link rel="canonical" href="${canonical}">${alternates}${options.head||''}</head><body><header>Repeated navigation and advertisements</header><main><h1>${options.h1??route}</h1>${body}</main><footer>Repeated footer, consent and affiliate links</footer></body></html>`;
  const file=route==='/'?'index.html':route.replace(/^\//,'')+(route.endsWith('/')?'index.html':'');write(file,html);if(options.sitemap!==false)urls.push(origin+route);return html;
 }
 const sitemap=(extra='')=>write('sitemap.xml','<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(u=>'<url><loc>'+u+'</loc></url>').join('')+extra+'</urlset>');
 return{base,root,out,write,page,sitemap,urls,settings:A.registryFor(root,origin)};
}
function row(result,route){return result.urls.find(r=>r.url===origin+route);}
function codes(record){return record.issues.map(i=>i.code);}

test('robots uses the most specific agent and longest rule, with Allow winning ties',()=>{
 const r=A.parseRobots('User-agent: *\nDisallow: /\nUser-agent: Googlebot\nDisallow: /private/*\nAllow: /private/public/\nDisallow: /same\nAllow: /same\nDisallow: /*?token=*$\n');
 assert.equal(A.robotsAllowed(r,origin+'/normal/').allowed,true);
 assert.equal(A.robotsAllowed(r,origin+'/private/x/').allowed,false);
 assert.equal(A.robotsAllowed(r,origin+'/private/public/a/').allowed,true);
 assert.equal(A.robotsAllowed(r,origin+'/same').allowed,true);
 assert.equal(A.robotsAllowed(r,origin+'/normal/?token=x').allowed,false);
 assert.equal(A.robotsAllowed(r,origin+'/normal/','bingbot').allowed,false);
});

test('strict sitemap XML rejects malformed entities/structure and detects nested cycles',t=>{
 assert.throws(()=>A.xmlWellFormed('<urlset><url></urlset>'),/Unbalanced/);
 assert.throws(()=>A.xmlWellFormed('<urlset><loc>https://a/?x=1&y=2</loc></urlset>'),/ampersand/);
 assert.throws(()=>A.xmlWellFormed('<!DOCTYPE a><urlset/>'),/DTD/);
 const f=fixture(t);f.write('sitemap.xml','<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><sitemap><loc>'+origin+'/sitemap.xml</loc></sitemap></sitemapindex>');
 assert(A.readSitemaps(f.root,origin).issues.some(i=>i.code==='sitemap-cycle'));
});

test('all HTML is inventoried but components, useful data tables and forms are not empty pages',async t=>{
 const f=fixture(t);f.page('/',{body:'<a href="/en/">English</a><a href="/ko/">한국어</a>'});
 for(const l of ['en','ko']){f.page('/'+l+'/',{body:`<a href="/${l}/calc/">Calculator</a>`});f.page('/'+l+'/calc/',{body:'<div class="visually-hidden-seo">Hidden promotional prose should not become visible body evidence.</div><table><tr><th>Stage</th><th>EXP</th></tr><tr><td>1</td><td>200</td></tr></table><form><label>Target <input name="target" value="2"></label><button>Calculate</button></form>'});}
 f.write('components/en/header.html','<nav><a href="/en/">Home</a></nav>');f.write('verification.html','provider-verification: retained-verification-code');f.sitemap();
 const result=await A.audit({root:f.root,out:f.out});assert.equal(result.summary.htmlFiles,7);assert.equal(result.summary.complete,true);assert.equal(result.summary.errors,0);
 const calc=row(result,'/en/calc/');assert.equal(calc.content.tableRows,1);assert.equal(calc.content.forms,1);assert(!codes(calc).includes('content-empty'));assert(codes(calc).includes('hidden-seo-text'));
 const component=result.urls.find(r=>r.file==='components/en/header.html');assert.equal(component.classification,'support');assert.deepEqual(component.issues,[]);assert.equal(calc.httpStatus,null);assert.equal(calc.googleIndexStatus,'unknown');
 assert.equal(result.urls.find(r=>r.file==='verification.html').classification,'fragment');
 assert(fs.readFileSync(path.join(f.out,'urls.csv'),'utf8').startsWith('\uFEFF"url"'));
});

test('graph depths and orphans use anchor hrefs, never sitemap or hreflang entries',async t=>{
 const f=fixture(t);f.page('/',{body:'<a href="/en/">English</a><a href="/ko/">한국어</a>'});
 for(const l of ['en','ko']){f.page('/'+l+'/',{body:`<a href="/${l}/linked/">Read the linked guide</a>`});f.page('/'+l+'/linked/');f.page('/'+l+'/orphan/');}
 f.sitemap();const r=await A.audit({root:f.root,out:f.out});assert.equal(row(r,'/en/linked/').rootDepth,2);assert.equal(row(r,'/en/linked/').localeDepth,1);assert.equal(row(r,'/en/orphan/').incomingLinks,0);assert.equal(row(r,'/en/orphan/').rootDepth,null);assert(codes(row(r,'/en/orphan/')).includes('orphan-html-page'));assert.equal(r.languages.find(l=>l.language==='en').googleIndexed,null);
});

test('canonical, excluded sitemap URLs, missing hrefs, and reciprocity failures are actionable',async t=>{
 const f=fixture(t);f.page('/',{body:'<a href="/en/">English</a>'});f.page('/en/',{body:'<a href="/en/missing/">Broken</a>'});f.page('/ko/',{canonical:origin+'/en/',alternates:`<link rel="alternate" hreflang="ko" href="${origin}/ko/"><link rel="alternate" hreflang="x-default" href="${origin}/en/">`,head:'<meta name="googlebot" content="noindex">'});f.sitemap();
 const r=await A.audit({root:f.root,out:f.out});assert(codes(row(r,'/en/')).includes('internal-target-missing'));assert(codes(row(r,'/ko/')).includes('sitemap-noindex'));assert(codes(row(r,'/ko/')).includes('canonical-cross-language'));assert(codes(row(r,'/en/')).includes('hreflang-return-missing'));assert(codes(row(r,'/en/')).includes('hreflang-target-excluded'));assert.equal(A.exitCode(r,'error'),1);
});

test('identical numbers/structure and chrome do not classify translated data pages as duplicate',async t=>{
 const f=fixture(t,['en','ko','vi']);f.page('/',{body:'<a href="/en/">English</a>'});const table='<table>'+Array.from({length:30},(_,i)=>`<tr><td>${i+1}</td><td>123456</td></tr>`).join('')+'</table>';
 for(const l of ['en','ko','vi']){f.page('/'+l+'/',{body:`<a href="/${l}/numeric/">Data</a><a href="/${l}/guide/">Guide</a>`});f.page('/'+l+'/numeric/',{h1:'Hero 100',body:table});f.page('/'+l+'/guide/',{body:'<p>'+(l==='ko'?korean:english)+'</p>'+table});}f.sitemap();const r=await A.audit({root:f.root,out:f.out});
 for(const l of ['en','ko','vi'])assert(!codes(row(r,'/'+l+'/numeric/')).includes('duplicate-main-content'));
 assert(!codes(row(r,'/ko/guide/')).includes('untranslated-english-prose-review'));assert(codes(row(r,'/vi/guide/')).includes('untranslated-english-prose-review'));
});

test('restart cache is content-bound, partial coverage is explicit, and modified pages reparse',async t=>{
 const f=fixture(t);f.page('/',{body:'<a href="/en/">English</a>'});f.page('/en/');f.page('/ko/');f.sitemap();
 const first=await A.audit({root:f.root,out:f.out,resume:true,maxPages:1});assert.equal(first.summary.complete,false);assert.equal(A.exitCode(first,'none'),2);assert(first.urls.some(r=>r.analysisStatus==='pending'));assert(!first.urls.filter(r=>r.analysisStatus==='pending').some(r=>r.errorCount));
 const second=await A.audit({root:f.root,out:f.out,resume:true});assert.equal(second.summary.complete,true);assert.equal(second.summary.reusedHTML,1);assert.equal(second.summary.parsedHTML,2);
 const previous=path.join(f.base,'previous.json');fs.copyFileSync(path.join(f.out,'audit.json'),previous);fs.appendFileSync(path.join(f.root,'en/index.html'),'<!-- reviewed body change --><a href="/missing-new/">New broken link</a>');
 const third=await A.audit({root:f.root,out:f.out,resume:true,previous});assert.equal(third.summary.parsedHTML,1);assert.equal(third.summary.reusedHTML,2);assert(third.comparison.newIssues.some(i=>i.code==='internal-target-missing'));assert.equal(A.exitCode(third,'new-error'),1);
 const cached=fs.readdirSync(path.join(f.out,'cache')).find(n=>n.endsWith('.json'));fs.writeFileSync(path.join(f.out,'cache',cached),'not json');const repaired=await A.audit({root:f.root,out:f.out,resume:true});assert.equal(repaired.summary.complete,true);
});

test('new global sitemap errors cannot escape the new-error gate and output never writes into site',async t=>{
 const f=fixture(t);f.page('/');f.page('/en/');f.page('/ko/');f.sitemap();const before=await A.audit({root:f.root,out:f.out});const previous=path.join(f.base,'previous.json');fs.writeFileSync(previous,JSON.stringify(before));f.write('sitemap.xml','<urlset><url></urlset>');const after=await A.audit({root:f.root,out:f.out,resume:true,previous});assert(after.comparison.newIssues.some(i=>i.code==='sitemap-xml-invalid'));assert.equal(A.exitCode(after,'new-error'),1);
 await assert.rejects(A.audit({root:f.root,out:path.join(f.root,'reports')}),/outside/);assert.throws(()=>A.args(['--fail-on','new-error']),/previous/);assert.throws(()=>A.args(['--max-pages','0']),/positive/);
});

test('lastmod accepts valid offset timestamps without treating their UTC date as invalid',async t=>{
 const f=fixture(t);f.page('/');f.page('/en/');f.page('/ko/');f.sitemap();let xml=fs.readFileSync(path.join(f.root,'sitemap.xml'),'utf8');xml=xml.replace('</url>','<lastmod>2026-12-13T00:30:00+09:00</lastmod></url>');f.write('sitemap.xml',xml);const r=await A.audit({root:f.root,out:f.out,now:'2026-12-13T01:00:00Z'});assert(!r.urls.some(p=>codes(p).includes('sitemap-lastmod-invalid')));
});

test('intentional alternate aliases have no hreflang obligation and canonical hub aliases resolve',async t=>{
 const f=fixture(t);f.page('/',{body:'<a href="/en/">English</a><a href="/ko/">한국어</a>'});
 for(const l of ['en','ko']){f.page('/'+l+'/',{body:`<a href="/${l}/tools/">Tools</a>`});f.page('/'+l+'/tools/',{body:`<a href="/${l}/calculators/ocean/">Ocean calculator</a><a href="/${l}/tools/event-helper/">Event helper</a>`});f.page('/'+l+'/tools/event-helper/');f.page('/'+l+'/calculators/ocean/');f.page('/'+l+'/calculators/',{canonical:origin+'/'+l+'/tools/',alternates:'',head:`<meta http-equiv="refresh" content="0;url=/${l}/tools/">`,sitemap:false});f.page('/'+l+'/event-helper/',{canonical:origin+'/'+l+'/tools/event-helper/',alternates:'',sitemap:false});}
 f.sitemap();const r=await A.audit({root:f.root,out:f.out});for(const l of ['en','ko']){const alternate=row(r,'/'+l+'/event-helper/');assert.equal(alternate.staticIndexability,'noncanonical');assert(!alternate.issues.some(i=>i.code.startsWith('hreflang')));assert(!codes(row(r,'/'+l+'/calculators/ocean/')).includes('parent-hub-link-missing'));}assert.equal(r.summary.errors,0);
});

test('ignored local-only directories are not treated as deployable HTML in exported trees',async t=>{
 const f=fixture(t);f.write('.gitignore','private-local/\nnode_modules/\n');f.write('private-local/unrelated.html','This local-only file is outside the website inventory.');f.page('/');f.page('/en/');f.page('/ko/');f.sitemap();const r=await A.audit({root:f.root,out:f.out});assert.equal(r.summary.htmlFiles,3);assert(!r.urls.some(p=>p.file?.startsWith('private-local/')));
});

test('retired season redirects are excluded aliases while broken redirect targets remain errors',async t=>{
 const f=fixture(t,['en','zh-tw']);f.page('/',{body:'<a href="/en/">English</a><a href="/zh-tw/">繁體中文</a>'});
 for(const l of ['en','zh-tw']){f.page('/'+l+'/');f.page('/'+l+'/seasons/season-1/');}
 const old='/zh-tw/seasons/season-1-wave-of-fury/',target=origin+'/zh-tw/seasons/season-1/';f.page(old,{canonical:target,alternates:'',head:`<meta http-equiv="refresh" content="0; url=${target}">`,sitemap:false});f.sitemap();
 const before=await A.audit({root:f.root,out:f.out});const alias=row(before,old);assert.equal(alias.staticIndexability,'html-redirect');assert.equal(alias.redirectTarget,target);assert(!alias.issues.some(i=>i.code.startsWith('hreflang')||i.severity==='error'));
 f.page(old,{canonical:target,alternates:'',head:'<meta http-equiv="refresh" content="0;url=/zh-tw/seasons/missing/">',sitemap:false});const after=await A.audit({root:f.root,out:f.out,resume:true});assert(codes(row(after,old)).includes('html-redirect-target-missing'));assert(codes(row(after,old)).includes('html-redirect-canonical-mismatch'));
});

test('hreflang validates the exact canonical URL, not merely a resolvable local file',async t=>{
 const f=fixture(t);f.page('/');f.page('/en/');f.page('/ko/');f.sitemap();
 const html=fs.readFileSync(path.join(f.root,'en/index.html'),'utf8');
 for(const [target,expected] of [
  [origin+'/ko/index.html','hreflang-url-not-canonical-file-route'],
  [origin+'/ko','hreflang-url-not-canonical-file-route'],
  [origin+'/ko/?mode=1','hreflang-url-not-canonical-file-route'],
  ['https://www.tilessurvive.net/ko/','hreflang-origin-mismatch']
 ]){
  f.write('en/index.html',html.replace(`hreflang="ko" href="${origin}/ko/"`,`hreflang="ko" href="${target}"`));
  const r=await A.audit({root:f.root,out:f.out,resume:true}),i=row(r,'/en/').issues.find(i=>i.code===expected);assert(i,target);assert.equal(i.target,target);assert.equal(A.exitCode(r,'error'),1);
 }
 f.write('en/index.html',html);const valid=await A.audit({root:f.root,out:f.out,resume:true});assert.equal(valid.summary.errors,0);
});

test('legacy URL details compare as targets: unchanged errors remain retained and new targets fail',async t=>{
 const f=fixture(t);f.page('/');f.page('/en/',{canonical:origin+'/en/missing-a/'});f.page('/ko/');f.sitemap();
 const original=await A.audit({root:f.root,out:f.out});const legacy=structuredClone(original);legacy.version='indexability-1.0.3';
 for(const r of legacy.urls)for(const i of r.issues)if(i.code.startsWith('canonical-')&&i.detail===i.target)delete i.target;
 const previous=path.join(f.base,'legacy.json');fs.writeFileSync(previous,JSON.stringify(legacy));
 const same=await A.audit({root:f.root,out:f.out,resume:true,previous,failOn:'new-error'});assert.equal(same.comparison.algorithmChanged,true);assert.equal(same.comparison.baselineValidation.valid,true);assert.equal(same.summary.newErrors,0);assert.equal(A.exitCode(same,'new-error'),0);assert.equal(same.summary.reusedHTML,3);
 const html=fs.readFileSync(path.join(f.root,'en/index.html'),'utf8');f.write('en/index.html',html.replace('/en/missing-a/','/en/missing-b/'));
 const changed=await A.audit({root:f.root,out:f.out,resume:true,previous,failOn:'new-error'});const added=changed.comparison.newIssues.find(i=>i.code==='canonical-target-missing');assert.equal(added.target,origin+'/en/missing-b/');assert(changed.comparison.resolvedIssues.some(i=>i.code==='canonical-target-missing'&&i.detail===origin+'/en/missing-a/'));assert.equal(A.exitCode(changed,'new-error'),1);
});

test('new-error requires a complete compatible same-origin baseline and rejects malformed coverage',async t=>{
 const f=fixture(t);f.page('/');f.page('/en/');f.page('/ko/');f.write('archive copy.html','Static verification fragment');f.sitemap();const baseline=await A.audit({root:f.root,out:f.out});assert(baseline.urls.some(r=>r.url===origin+'/archive copy.html'));
 const previous=path.join(f.base,'baseline.json');
 for(const version of ['indexability-1.0.3',A.VERSION]){const valid=structuredClone(baseline);valid.version=version;fs.writeFileSync(previous,JSON.stringify(valid));const r=await A.audit({root:f.root,out:f.out,resume:true,previous,failOn:'new-error'});assert.equal(A.exitCode(r,'new-error'),0);}
 for(const [change,reason] of [
  [r=>r.summary.complete=false,'baseline-incomplete'],
  [r=>r.summary.checkedHTML--,'html-coverage-incomplete'],
  [r=>r.summary.urlRows++,'url-inventory-invalid'],
  [r=>r.origin='https://different.example','origin-mismatch'],
  [r=>r.scope.staticOnly=false,'static-scope-required'],
  [r=>r.version='indexability-0.9.0','analysis-version-incompatible'],
  [r=>r.urls[0].issues=null,'url-row-invalid'],
  [r=>r.urls.find(x=>x.route==='/').url=origin+'/archive%20copy.html','url-row-invalid'],
  [r=>r.urls[0].url='/relative/','url-row-invalid']
 ]){
  const invalid=structuredClone(baseline);change(invalid);fs.writeFileSync(previous,JSON.stringify(invalid));assert(A.validateBaseline(invalid,origin).errors.includes(reason));await assert.rejects(A.audit({root:f.root,out:f.out,resume:true,previous,failOn:'new-error'}),new RegExp(reason));
 }
 assert.equal(A.exitCode(baseline,'new-error'),2);await assert.rejects(A.audit({root:f.root,out:f.out,failOn:'new-error'}),/previous-audit-required/);
 const invalidGate={summary:{complete:true,newErrors:0},comparison:{available:true,baselineValidation:{valid:false}}};assert.equal(A.exitCode(invalidGate,'new-error'),2);
});
