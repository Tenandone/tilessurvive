#!/usr/bin/env node
'use strict';

/** Offline, read-only SEO inventory. Network/rendering/GSC evidence is deliberately
 * unknown here. Reports and restart caches must be written outside the site root.
 * node scripts/audit-indexability.js --root . --out <private-directory> --resume
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const cp = require('node:child_process');
const {parseHTML, DOMParser} = require('linkedom');
const VERSION = 'indexability-1.0.4';
// This revision changes cross-document analysis, not the cached HTML parser.
const PARSE_VERSION = 'indexability-1.0.3';
const COMPARABLE_VERSIONS = new Set(['indexability-1.0.3', VERSION]);
const DETAIL_TARGET_CODES = new Set(['canonical-invalid','canonical-not-absolute-https','canonical-origin-mismatch','canonical-state-url','canonical-target-missing','canonical-cross-language','canonical-not-self','hreflang-url-invalid','html-redirect-invalid','sitemap-url-not-canonical-file-route']);
const ORIGIN = 'https://tilessurvive.net';
const SKIP = new Set(['.git', 'node_modules', '.cache', 'test-results', 'playwright-report']);
const CHROME = 'script,style,noscript,template,nav,footer,aside,[role="navigation"],.ts-header,.site-header,.ts-footer,.site-footer,.breadcrumb,.breadcrumbs,.ts-toc,.ts3-contents,.ts3-character-sections,.visually-hidden-seo,.seo-hidden,[data-seo-hidden],.adsbygoogle,[data-ad-slot],[data-adsense],.lootbar-banner,[data-affiliate-banner],.affiliate-disclosure';
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const clean = value => String(value || '').replace(/[\u200b\u200c\u200d\uFEFF]/g, '').replace(/\s+/gu, ' ').trim();
const lower = value => clean(value).toLocaleLowerCase('en');
const unique = values => [...new Set(values)];
function inside(root, file) { const rel = path.relative(root, file); return rel === '' || (!rel.startsWith('..' + path.sep) && rel !== '..' && !path.isAbsolute(rel)); }
function atomic(file, value) { fs.mkdirSync(path.dirname(file), {recursive: true}); const temp = file + '.tmp-' + process.pid; fs.writeFileSync(temp, value); fs.renameSync(temp, file); }
function save(file, value) { atomic(file, JSON.stringify(value, null, 2) + '\n'); }
function issueTarget(value) { return value.target || (DETAIL_TARGET_CODES.has(value.code) ? value.detail : '') || ''; }
function issue(code, severity, detail, target) { const value={code,severity,...(detail?{detail}:{}),...(target?{target}:{})};const normalized=issueTarget(value);if(normalized)value.target=normalized;return value; }
function add(row, code, severity, detail, target) { const value=issue(code,severity,detail,target);if (!row.issues.some(x => x.code === code && issueTarget(x) === issueTarget(value) && x.detail === detail)) row.issues.push(value); }
function walkHTML(root) {
  // A working checkout can contain ignored private files which are not deployed.
  // Never read those as site documents. New nonignored generated pages are included.
  try {
    const gitRoot=cp.execFileSync('git',['-C',root,'rev-parse','--show-toplevel'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();
    if(path.resolve(gitRoot).toLowerCase()===path.resolve(root).toLowerCase())return cp.execFileSync('git',['-C',root,'ls-files','--cached','--others','--exclude-standard','-z'],{encoding:'utf8',maxBuffer:32e6}).split('\0').filter(f=>/\.html?$/i.test(f)&&!f.split('/').some(x=>SKIP.has(x))&&fs.existsSync(path.join(root,f))&&!fs.lstatSync(path.join(root,f)).isSymbolicLink()).sort();
  } catch { /* An exported static site need not contain Git metadata. */ }
  const found = [];
  const ignoreFile=path.join(root,'.gitignore');
  const ignoredDirectories=fs.existsSync(ignoreFile)?fs.readFileSync(ignoreFile,'utf8').split(/\r?\n/).map(s=>s.trim()).filter(s=>/^\/?[\w.-]+\/$/.test(s)).map(s=>s.replace(/^\//,'').replace(/\/$/,'')):[];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true}).sort((a,b) => a.name.localeCompare(b.name))) {
      if (SKIP.has(entry.name) || entry.isSymbolicLink() || entry.isDirectory()&&ignoredDirectories.includes(entry.name)) continue;
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (/\.html?$/i.test(entry.name)) found.push(path.relative(root, file).replaceAll('\\', '/'));
    }
  }
  walk(root); return found;
}
function routeFor(file) { return '/' + file.replace(/(?:^|\/)index\.html?$/i, match => match.startsWith('/') ? '/' : ''); }
function parseURL(value, base) {
  if (typeof value !== 'string' || !value.trim() || /[\u0000-\u001f\\]/u.test(value)) return null;
  try { const u = new URL(value, base); return /^https?:$/.test(u.protocol) && !u.username && !u.password ? u : null; } catch { return null; }
}
function localFile(root, url, origin) {
  const u = typeof url === 'string' ? parseURL(url, origin) : url;
  if (!u || u.hostname.replace(/^www\./, '') !== new URL(origin).hostname.replace(/^www\./, '')) return null;
  let pathname; try { pathname = decodeURIComponent(u.pathname); } catch { return null; }
  if (pathname.includes('\0') || pathname.includes('\\')) return null;
  const file = path.resolve(root, '.' + pathname);
  if (!inside(root, file)) return null;
  const candidates = pathname.endsWith('/') ? [path.join(file, 'index.html'), path.join(file, 'index.htm')] : [file, path.join(file, 'index.html'), path.join(file, 'index.htm')];
  for (const candidate of candidates) if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return path.relative(root, candidate).replaceAll('\\', '/');
  return null;
}
function registryFor(root, origin) {
  const file = path.join(root, 'data/i18n/locales.json');
  const data = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {locales: []};
  const locales = data.locales || [], aliases = {};
  for (const l of locales) for (const key of [l.code,l.htmlLang,l.hreflang,...(l.aliases || [])]) if (key) aliases[key.toLowerCase().replaceAll('_','-')] = l.code;
  return {origin, locales, aliases, codes: locales.map(l => l.code)};
}
function localeFor(url, settings) { const code = new URL(url).pathname.split('/')[1]; return settings.codes.includes(code) ? code : null; }
function normalizeLocale(value, settings) { return settings.aliases[String(value || '').toLowerCase().replaceAll('_','-')] || null; }
function xmlWellFormed(text) {
  // Sitemaps need only XML elements/text; reject declarations that could load entities.
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw new Error('DTD/entity declarations are unsupported');
  if (/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-f]+;)/i.test(text)) throw new Error('Unescaped XML ampersand');
  const stack = []; let roots = 0, end = 0;
  const tokens = /<!--[^]*?-->|<\?[^]*?\?>|<!\[CDATA\[[^]*?\]\]>|<\/?[A-Za-z_][^>]*>/g;
  for (const m of text.matchAll(tokens)) {
    if (text.slice(end, m.index).includes('<')) throw new Error('Malformed XML tag');
    if (!stack.length && clean(text.slice(end,m.index))) throw new Error('Text outside XML root');
    end = m.index + m[0].length;
    if (/^<\?|^<!--|^<!\[CDATA/.test(m[0])) continue;
    const name = /^<\/?([^\s/>]+)/.exec(m[0])[1];
    if (m[0].startsWith('</')) { if (stack.pop() !== name) throw new Error('Unbalanced XML element: ' + name); }
    else { if (!stack.length) roots++; if (!/\/\s*>$/.test(m[0])) stack.push(name); }
  }
  if (stack.length || roots !== 1 || clean(text.slice(end))) throw new Error('Incomplete or multiple XML roots');
}
function readSitemaps(root, origin) {
  const result = {files: [], entries: [], issues: []}, visited = new Set();
  function read(file, trail) {
    if (trail.includes(file)) { result.issues.push(issue('sitemap-cycle','error',file)); return; }
    if (visited.has(file)) return; visited.add(file);
    const absolute = path.resolve(root,file);
    if (!inside(root,absolute) || !fs.existsSync(absolute)) { result.issues.push(issue('sitemap-file-missing','error',file)); return; }
    const text = fs.readFileSync(absolute,'utf8'); result.files.push({file,sha256:hash(text)});
    try { xmlWellFormed(text); } catch (e) { result.issues.push(issue('sitemap-xml-invalid','error',file+': '+e.message)); return; }
    const doc = new DOMParser().parseFromString(text,'application/xml'), tag = doc.documentElement?.localName;
    if (!['urlset','sitemapindex'].includes(tag)) { result.issues.push(issue('sitemap-root-invalid','error',file)); return; }
    if (doc.documentElement.getAttribute('xmlns') !== 'http://www.sitemaps.org/schemas/sitemap/0.9') result.issues.push(issue('sitemap-namespace-invalid','error',file));
    for (const node of [...doc.documentElement.children]) {
      const locs = [...node.children].filter(n => n.localName === 'loc');
      if (locs.length !== 1 || !clean(locs[0]?.textContent)) { result.issues.push(issue('sitemap-loc-invalid','error',file)); continue; }
      const raw = clean(locs[0].textContent), url = parseURL(raw,origin);
      if (!url || !/^https?:\/\//i.test(raw)) { result.issues.push(issue('sitemap-url-invalid','error',raw)); continue; }
      if (url.origin !== origin || url.protocol !== 'https:') result.issues.push(issue('sitemap-origin-mismatch','error',raw));
      if (url.hash || url.search) result.issues.push(issue('sitemap-state-url','error',raw));
      if (tag === 'sitemapindex') {
        if (url.origin !== origin) continue;
        let next; try { next = decodeURIComponent(url.pathname).replace(/^\//,''); } catch { continue; }
        read(next,[...trail,file]);
      } else {
        if (node.localName !== 'url') { result.issues.push(issue('sitemap-entry-invalid','error',file)); continue; }
        const mods = [...node.children].filter(n => n.localName === 'lastmod');
        result.entries.push({url:url.href,file,lastmod:mods[0]?clean(mods[0].textContent):null,lastmodCount:mods.length});
      }
    }
  }
  read('sitemap.xml',[]);
  const counts = new Map(); for (const entry of result.entries) counts.set(entry.url,(counts.get(entry.url)||0)+1);
  for (const [url,count] of counts) if (count>1) result.issues.push(issue('sitemap-duplicate-url','error',String(count),url));
  return result;
}
function parseRobots(text) {
  const groups = [], sitemaps = []; let group = null, rulesStarted = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/,'').trim(), colon = line.indexOf(':'); if (colon<0) continue;
    const key = line.slice(0,colon).trim().toLowerCase(), value = line.slice(colon+1).trim();
    if (key==='sitemap') { sitemaps.push(value); continue; }
    if (key==='user-agent') {
      if (!group || rulesStarted) { group={agents:[],rules:[]}; groups.push(group); rulesStarted=false; }
      group.agents.push(value.toLowerCase());
    } else if (group && ['allow','disallow'].includes(key)) { rulesStarted=true; if(value) group.rules.push({allow:key==='allow',pattern:value}); }
  }
  return {groups,sitemaps};
}
function robotsAllowed(robots, url, agent='googlebot') {
  const scores = robots.groups.map(g => ({g,score:Math.max(-1,...g.agents.map(a=>a==='*'?0:agent.toLowerCase().includes(a)?a.length:-1))}));
  const best = Math.max(-1,...scores.map(x=>x.score)); let chosen=null;
  const u = new URL(url), target = u.pathname+u.search;
  for (const {g,score} of scores) if (score===best && score>=0) for (const rule of g.rules) {
    const end = rule.pattern.endsWith('$'), body = end?rule.pattern.slice(0,-1):rule.pattern;
    const regex = new RegExp('^'+body.split('*').map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('.*')+(end?'$':''));
    if (!regex.test(target)) continue;
    const length = body.replaceAll('*','').length;
    if (!chosen || length>chosen.length || length===chosen.length && rule.allow) chosen={...rule,length};
  }
  return {allowed:!chosen || chosen.allow,rule:chosen?.pattern||null};
}
function textOf(node) {
  const parts=[]; function visit(n) { if(n.nodeType===3) parts.push(n.textContent); else for(const child of n.childNodes||[]) visit(child); } visit(node); return clean(parts.join(' '));
}
function parseDocument(html, file, settings) {
  const route = routeFor(file), url = settings.origin+route;
  let doc = parseHTML(html).document;
  // Search engine verification files can have .html names but contain plain text.
  if(!doc.documentElement){doc=parseHTML('<html><head></head><body></body></html>').document;doc.body.textContent=html;}
  const documentLike = /<(?:html|head|body)\b|<!doctype\s+html/i.test(html), support = /^(?:scripts|tests?|fixtures|components|\.github)\//.test(file);
  const classification = support?'support':documentLike?'document':'fragment';
  const meta = name => [...doc.querySelectorAll('meta[name]')].filter(n=>lower(n.getAttribute('name'))===name).map(n=>clean(n.getAttribute('content')));
  const canonicalRaw = [...doc.querySelectorAll('link[rel]')].filter(n=>lower(n.getAttribute('rel')).split(' ').includes('canonical')).map(n=>n.getAttribute('href')||'');
  const alternates = [...doc.querySelectorAll('link[hreflang][href]')].filter(n=>lower(n.getAttribute('rel')).split(' ').includes('alternate')).map(n=>({lang:lower(n.getAttribute('hreflang')),href:n.getAttribute('href')}));
  const robots = unique([...meta('robots'),...meta('googlebot')].flatMap(v=>lower(v).split(/[\s,]+/)).filter(Boolean));
  const ids = [...doc.querySelectorAll('[id],a[name]')].flatMap(n=>[n.id,n.getAttribute('name')].filter(Boolean));
  const links = new Map(); let jsNavigationControls=0;
  for (const a of doc.querySelectorAll('a,area')) {
    const href=a.getAttribute('href');
    if(href===null) { if(/location|window\.open/.test(a.getAttribute('onclick')||'')) jsNavigationControls++; continue; }
    const raw=href.trim(), resolved=parseURL(raw,url), rel=lower(a.getAttribute('rel')).split(' ');
    const languageSwitch=!!a.getAttribute('hreflang') || !!a.closest('[data-root-locale],.language-switcher,.lang-switcher,.locale-switcher,.language-links');
    const entry={href:raw,url:resolved?.href||null,nofollow:rel.includes('nofollow'),languageSwitch,download:a.hasAttribute('download'),text:clean(a.textContent).slice(0,100)};
    const key=entry.url||raw; const previous=links.get(key);
    // Keep a normal contextual occurrence if the same URL also occurs in a switcher.
    if(!previous || previous.languageSwitch&&!languageSwitch || previous.nofollow&&!entry.nofollow) links.set(key,entry);
  }
  for(const button of doc.querySelectorAll('button,[role="button"]')) if(button.hasAttribute('data-href')||button.hasAttribute('data-url')||/location|window\.open/.test(button.getAttribute('onclick')||'')) jsNavigationControls++;
  const jsonld=[]; for(const node of doc.querySelectorAll('script[type="application/ld+json"]')) {
    try { const data=JSON.parse(node.textContent); jsonld.push({valid:true,hash:hash(JSON.stringify(data)),hasContext:!!data?.['@context'],hasType:!!data?.['@type']||Array.isArray(data?.['@graph'])||Array.isArray(data)}); }
    catch(e) { jsonld.push({valid:false,error:e.message.slice(0,200)}); }
  }
  const main=doc.querySelector('main')||doc.querySelector('[role="main"]')||doc.body;
  const hiddenSEO=[...doc.querySelectorAll('.visually-hidden-seo,.seo-hidden,[data-seo-hidden]')].map(n=>clean(n.textContent)).filter(Boolean);
  const content = main?.cloneNode(true);
  let full='', prose='', paragraphs='', tableRows=0, forms=0, meaningfulImages=0, cards=0, internalContentLinks=0;
  if(content) {
    for(const n of content.querySelectorAll(CHROME)) n.remove();
    for(const n of content.querySelectorAll('[hidden],[aria-hidden="true"]')) n.remove();
    for(const n of content.querySelectorAll('[style]')) if(/(?:display\s*:\s*none|visibility\s*:\s*hidden)/i.test(n.getAttribute('style'))) n.remove();
    tableRows=[...content.querySelectorAll('tr')].filter(n=>n.querySelector('td')).length;
    forms=[...content.querySelectorAll('form')].filter(n=>n.querySelector('input,select,textarea') && (clean(n.textContent).length>8||n.querySelector('label,[aria-label]'))).length;
    meaningfulImages=[...content.querySelectorAll('img[alt]')].filter(n=>clean(n.getAttribute('alt')).length>2).length;
    cards=[...content.querySelectorAll('article,[data-companion-card],.hero-item,.hero-atlas-card')].filter(n=>clean(n.textContent).length>8).length;
    internalContentLinks=[...content.querySelectorAll('a[href]')].filter(n=>{const href=n.getAttribute('href'),target=parseURL(href,url);return href&&!href.startsWith('#')&&target?.origin===settings.origin&&(clean(n.textContent).length>1||n.querySelector('img[alt]'));}).length;
    full=textOf(content);
    for(const n of content.querySelectorAll('table,form,select,input,textarea,button,output,svg')) n.remove();
    prose=textOf(content);
    paragraphs=clean([...content.querySelectorAll('p,li')].map(textOf).join(' '));
  }
  const letters=prose.match(/\p{L}/gu)||[], paragraphLetters=paragraphs.match(/\p{L}/gu)||[];
  const structural = {main:!!doc.querySelector('main,[role="main"]'),textChars:full.length,proseChars:prose.length,proseLetters:letters.length,paragraphLetters:paragraphLetters.length,tableRows,forms,meaningfulImages,cards,internalContentLinks,images:main?.querySelectorAll('img').length||0,imagesWithoutDimensions:[...(main?.querySelectorAll('img')||[])].filter(n=>!n.hasAttribute('width')||!n.hasAttribute('height')).length,scriptCount:doc.querySelectorAll('script[src]').length,jsNavigationControls};
  return {file,url,route,classification,language:localeFor(url,settings),htmlLang:doc.documentElement?.getAttribute('lang')||null,dir:doc.documentElement?.getAttribute('dir')||null,title:[...doc.querySelectorAll('title')].map(n=>clean(n.textContent)),description:meta('description'),h1:[...doc.querySelectorAll('h1')].filter(n=>!n.closest('.visually-hidden-seo,.seo-hidden,[data-seo-hidden]')).map(n=>clean(n.textContent)),canonicalRaw,alternates,robots,viewport:meta('viewport'),refresh:[...doc.querySelectorAll('meta[http-equiv]')].filter(n=>lower(n.getAttribute('http-equiv'))==='refresh').map(n=>n.getAttribute('content')||''),ids:unique(ids),duplicateIds:unique(ids.filter((id,i)=>ids.indexOf(id)!==i)),links:[...links.values()],jsonld,hiddenSEO:{blocks:hiddenSEO.length,chars:hiddenSEO.join(' ').length},content:structural,bodyHash:full?hash(lower(full)):null,proseHash:prose?hash(lower(prose)):null,paragraphHash:paragraphs?hash(lower(paragraphs)):null,proseSample:prose.slice(0,6000),rootDynamic:doc.documentElement?.hasAttribute('data-root-home')||false};
}
function bfs(graph, start, allowed=()=>true) {
  const depth=new Map(); if(!graph.has(start))return depth; const queue=[start];depth.set(start,0);
  for(let i=0;i<queue.length;i++)for(const next of graph.get(queue[i])||[])if(!depth.has(next)&&allowed(next)){depth.set(next,depth.get(queue[i])+1);queue.push(next);}
  return depth;
}
function validLastmod(value) { if(!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(value))return false; const d=new Date(value),day=new Date(value.slice(0,10)+'T00:00:00Z');return Number.isFinite(+d)&&Number.isFinite(+day)&&day.toISOString().slice(0,10)===value.slice(0,10); }
function analyze(records, inventory, sitemap, robots, settings, root, now=new Date()) {
  const byFile=new Map(records.map(r=>[r.file,r])), byURL=new Map(records.map(r=>[r.url,r])), mapEntries=new Map();
  const resolvedFiles=new Map();
  const resolveFile=value=>{const u=typeof value==='string'?parseURL(value,settings.origin):value;if(!u)return null;const key=u.origin+u.pathname;if(!resolvedFiles.has(key))resolvedFiles.set(key,localFile(root,u,settings.origin));return resolvedFiles.get(key);};
  const rows=records.map(record=>({...record,issues:[],analysisStatus:'checked',inSitemap:false,googleIndexStatus:'unknown',httpStatus:null,xRobotsTag:null,renderedBodyStatus:'not-measured',mobileRendering:'not-measured',coreWebVitals:'not-measured'}));
  const rowByURL=new Map(rows.map(r=>[r.url,r])), rowByFile=new Map(rows.map(r=>[r.file,r]));
  for(const e of sitemap.entries) { if(!mapEntries.has(e.url))mapEntries.set(e.url,[]);mapEntries.get(e.url).push(e); }
  for(const file of inventory)if(!byFile.has(file)){const row={file,url:settings.origin+routeFor(file),route:routeFor(file),language:localeFor(settings.origin+routeFor(file),settings),classification:'pending',analysisStatus:'pending',issues:[],googleIndexStatus:'unknown',httpStatus:null,inSitemap:mapEntries.has(settings.origin+routeFor(file))};rows.push(row);rowByURL.set(row.url,row);rowByFile.set(file,row);}
  for(const [url,entries]of mapEntries){let row=rowByURL.get(url);if(!row){const file=resolveFile(url);row={url,file,route:new URL(url).pathname,language:localeFor(url,settings),classification:file?'url-alias':'missing',analysisStatus:file&&byFile.has(file)?'checked':'pending',issues:[],googleIndexStatus:'unknown',httpStatus:null,inSitemap:true};rows.push(row);rowByURL.set(url,row);if(!file)add(row,'sitemap-target-missing','error','No local file');else add(row,'sitemap-url-not-canonical-file-route','error',settings.origin+routeFor(file));}row.inSitemap=true;row.sitemapOccurrences=entries.length;row.lastmod=entries.map(e=>e.lastmod).filter(Boolean);if(entries.length>1)add(row,'sitemap-duplicate-url','error',String(entries.length));for(const e of entries){if(e.lastmodCount>1)add(row,'sitemap-lastmod-duplicate','error');if(e.lastmod&&!validLastmod(e.lastmod))add(row,'sitemap-lastmod-invalid','warning',e.lastmod);else if(e.lastmod&&+new Date(e.lastmod)>+now+86400000)add(row,'sitemap-lastmod-future','warning',e.lastmod);}}
  const graph=new Map(),incoming=new Map(),linkIssues=[];
  const inventorySet=new Set(inventory);
  for(const row of rows){
    if(row.analysisStatus!=='checked'||row.classification!=='document')continue;
    const directives=row.robots||[], blocked=robotsAllowed(robots,row.url);
    row.noindex=directives.includes('noindex')||directives.includes('none');row.nofollow=directives.includes('nofollow')||directives.includes('none');row.robotsAllowed=blocked.allowed;row.robotsRule=blocked.rule;
    const canonical=row.canonicalRaw.length===1?parseURL(row.canonicalRaw[0],row.url):null;row.canonical=canonical?.href||null;row.canonicalSelf=!!canonical&&canonical.href===row.url;
    row.staticIndexability=row.noindex?'excluded-noindex':!blocked.allowed?'blocked-robots':row.refresh.length?'html-redirect':canonical&&!row.canonicalSelf?'noncanonical':'eligible';
    if(row.inSitemap&&row.noindex)add(row,'sitemap-noindex','error');else if(row.noindex)add(row,'intentional-noindex','info');
    if(!blocked.allowed)add(row,'robots-blocked',row.inSitemap?'error':'info',blocked.rule);
    if(row.inSitemap&&row.refresh.length)add(row,'sitemap-html-redirect','error',row.refresh.join('; '));
    if(row.nofollow)add(row,'meta-nofollow','warning');
    const wanted=!row.noindex&&!row.refresh.length;
    if(wanted||row.inSitemap){
      if(row.canonicalRaw.length!==1)add(row,row.canonicalRaw.length?'canonical-multiple':'canonical-missing','error',String(row.canonicalRaw.length));
      else if(!canonical)add(row,'canonical-invalid','error',row.canonicalRaw[0]);
      else {if(!/^https:\/\//i.test(row.canonicalRaw[0]))add(row,'canonical-not-absolute-https','error',row.canonicalRaw[0]);if(canonical.origin!==settings.origin)add(row,'canonical-origin-mismatch','error',canonical.href);if(canonical.search||canonical.hash)add(row,'canonical-state-url','error',canonical.href);const target=resolveFile(canonical);if(canonical.origin===settings.origin&&!target)add(row,'canonical-target-missing','error',canonical.href);const lang=localeFor(canonical.href,settings);if(row.language&&lang&&lang!==row.language)add(row,'canonical-cross-language','error',canonical.href);if(!row.canonicalSelf)add(row,'canonical-not-self',row.inSitemap?'error':'info',canonical.href);}
      if(row.title.length!==1||!row.title[0])add(row,row.title.length>1?'title-multiple':'title-missing','error');
      if(row.description.length!==1||!row.description[0])add(row,row.description.length>1?'description-multiple':'description-missing','warning');
      if(row.h1.length!==1||!row.h1[0])add(row,row.h1.length>1?'h1-multiple':'h1-missing','warning',String(row.h1.length));
      if(!row.viewport.length)add(row,'viewport-missing','warning');
      if(row.language&&normalizeLocale(row.htmlLang,settings)!==row.language)add(row,'html-language-mismatch','error',row.htmlLang||'(missing)');
      const locale=settings.locales.find(l=>l.code===row.language);if(locale?.dir==='rtl'&&row.dir!=='rtl')add(row,'rtl-direction-missing','warning');
      if(!row.inSitemap&&row.canonicalSelf)add(row,'sitemap-eligible-url-missing','warning');
      const c=row.content,substantive=c.tableRows>0||c.forms>0||c.cards>0||c.internalContentLinks>0;
      if(c.textChars<20&&!substantive&&c.meaningfulImages===0)add(row,'content-empty','error','No substantive text, data rows, usable form or named image');
      else if(c.proseLetters<80&&!substantive)add(row,'content-sparse-review','warning','Low static prose; not a Google soft-404 determination');
      if(!c.main)add(row,'main-landmark-missing','warning');
      if(c.textChars<120&&c.scriptCount>0)add(row,'static-render-review','info','Interactive/runtime content requires a separate rendered check');
      if(c.imagesWithoutDimensions)add(row,'image-dimensions-review','info',String(c.imagesWithoutDimensions));
      if(c.jsNavigationControls)add(row,'script-navigation-review','warning',String(c.jsNavigationControls)+' explicit script navigation controls');
      if(row.hiddenSEO.chars)add(row,'hidden-seo-text','warning',String(row.hiddenSEO.chars)+' chars in explicitly SEO-hidden containers');
      if(row.duplicateIds.length)add(row,'duplicate-html-id','warning',row.duplicateIds.slice(0,8).join(', '));
      for(const ld of row.jsonld)if(!ld.valid)add(row,'jsonld-invalid','error',ld.error);else if(!ld.hasContext||!ld.hasType)add(row,'jsonld-shape-review','warning');
    }
    graph.set(row.url,new Set());
    for(const link of row.links){
      if(!link.href||/^(?:mailto:|tel:|javascript:|data:|blob:)/i.test(link.href))continue;
      if(!link.url){const item={source:row.url,target:link.href,code:'internal-url-invalid',severity:'warning'};linkIssues.push(item);add(row,item.code,item.severity,undefined,item.target);continue;}
      const u=new URL(link.url);if(u.hostname.replace(/^www\./,'')!==new URL(settings.origin).hostname.replace(/^www\./,''))continue;
      const file=resolveFile(u);
      if(!file){const item={source:row.url,target:link.url,code:'internal-target-missing',severity:'error'};linkIssues.push(item);add(row,item.code,item.severity,undefined,item.target);continue;}
      if(!inventorySet.has(file)){if(/\.html?$/i.test(file)){linkIssues.push({source:row.url,target:link.url,code:'internal-target-not-in-published-inventory',severity:'error'});add(row,'internal-target-not-in-published-inventory','error',undefined,link.url);}continue;}
      const target=settings.origin+routeFor(file),targetRow=rowByFile.get(file);
      if(target!==row.url){graph.get(row.url).add(target);if(!incoming.has(target))incoming.set(target,new Set());incoming.get(target).add(row.url);}
      if((u.origin+u.pathname)!==target||u.search){linkIssues.push({source:row.url,target:link.url,code:'internal-url-variant',severity:'info',canonicalRoute:target});}
      const lang=localeFor(target,settings);if(row.language&&lang&&lang!==row.language&&!link.languageSwitch){const item={source:row.url,target:link.url,code:'internal-cross-language',severity:'warning'};linkIssues.push(item);add(row,item.code,item.severity,undefined,item.target);}
      if(u.hash&&u.hash!=='#'&&targetRow?.ids){let id;try{id=decodeURIComponent(u.hash.slice(1));}catch{id=u.hash.slice(1);}if(!targetRow.ids.includes(id)&&!/^v4=|^:~:text=/.test(id)){const runtime=targetRow.content?.scriptCount>0;linkIssues.push({source:row.url,target:link.url,code:runtime?'anchor-runtime-unverified':'anchor-missing',severity:runtime?'info':'warning'});if(!runtime)add(row,'anchor-missing','warning',undefined,link.url);}}
    }
  }
  const alternatesFor = row => row.alternates.map(a=>({...a,code:a.lang==='x-default'?'x-default':normalizeLocale(a.lang,settings),url:parseURL(a.href,row.url)?.href||null}));
  for(const row of rows){if(row.classification!=='document'||row.analysisStatus!=='checked'||row.staticIndexability!=='eligible')continue;const alts=alternatesFor(row),neutral=row.rootDynamic||row.route==='/'&&alts.some(a=>a.code==='x-default'&&a.url===row.url);row.hreflangCount=alts.length;
    if(!alts.length&&row.language)add(row,'hreflang-missing','error');
    if(alts.length&&!alts.some(a=>a.code==='x-default'))add(row,'hreflang-x-default-missing','warning');
    if(row.language&&!neutral&&!alts.some(a=>a.code===row.language&&a.url===row.url))add(row,'hreflang-self-missing','error');
    const seen=new Set();for(const a of alts){
      if(!a.code)add(row,'hreflang-language-invalid','error',a.lang,a.href);
      if(seen.has(a.lang))add(row,'hreflang-duplicate-language','error',a.lang);seen.add(a.lang);
      if(!a.url||!/^https:\/\//i.test(a.href)){add(row,'hreflang-url-invalid','error',a.href);continue;}
      if(new URL(a.url).origin!==settings.origin){add(row,'hreflang-origin-mismatch','error',a.lang,a.url);continue;}
      const file=resolveFile(a.url),target=rowByFile.get(file);
      if(!file){add(row,'hreflang-target-missing','error',a.lang,a.url);continue;}
      if(!inventorySet.has(file)){add(row,'hreflang-target-not-published','error',a.lang,a.url);continue;}
      if(a.url!==target?.url)add(row,'hreflang-url-not-canonical-file-route','error',settings.origin+routeFor(file),a.url);
      if(a.code!=='x-default'&&a.code&&localeFor(a.url,settings)&&localeFor(a.url,settings)!==a.code)add(row,'hreflang-target-language-mismatch','error',a.lang,a.url);
      if(target?.analysisStatus!=='checked')continue;
      if(target.classification!=='document'){add(row,'hreflang-target-not-document','error',a.lang,a.url);continue;}
      if(target.noindex||target.robotsAllowed===false||target.refresh.length)add(row,'hreflang-target-excluded','error',a.lang,a.url);
      if(!target.canonical||target.canonical!==a.url)add(row,'hreflang-target-noncanonical','error',a.lang,a.url);
      if(row.language&&a.code!=='x-default'&&!neutral&&!target.alternates?.some(back=>normalizeLocale(back.lang,settings)===row.language&&parseURL(back.href,target.url)?.href===row.url))add(row,'hreflang-return-missing','error',a.lang,a.url);
    }
    if(row.language){const missing=settings.codes.filter(code=>!alts.some(a=>a.code===code));if(missing.length)add(row,'hreflang-language-coverage','warning',missing.join(', '));}
  }
  // Alternate documents and HTML redirects may intentionally omit hreflang.
  // Their canonical destination must still exist and remain indexable.
  for(const row of rows){if(row.classification!=='document'||row.analysisStatus!=='checked')continue;
    if(row.refresh.length){
      if(row.refresh.length>1)add(row,'html-redirect-multiple','error');
      const match=/^\s*\d+(?:\.\d+)?\s*;\s*url\s*=\s*(.*?)\s*$/i.exec(row.refresh[0]);
      if(!match)add(row,'html-refresh-target-unresolved','warning',row.refresh[0]);
      else {const destination=parseURL(match[1].replace(/^(['"])(.*)\1$/,'$2'),row.url);row.redirectTarget=destination?.href||null;
        if(!destination)add(row,'html-redirect-invalid','error',row.refresh[0]);
        else if(destination.origin!==settings.origin)add(row,'html-redirect-external','warning',undefined,destination.href);
        else {const targetFile=resolveFile(destination),target=rowByFile.get(targetFile);
          if(!targetFile||/\.html?$/i.test(targetFile)&&!inventorySet.has(targetFile))add(row,'html-redirect-target-missing','error',undefined,destination.href);
          if(destination.href===row.url)add(row,'html-redirect-self','error');
          if(target?.noindex||target?.robotsAllowed===false)add(row,'html-redirect-target-excluded','error',undefined,destination.href);
          if(row.canonical&&row.canonical!==destination.href)add(row,'html-redirect-canonical-mismatch','error',undefined,destination.href);
        }
      }
    }
    if(!row.canonical||row.canonicalSelf)continue;
    const targetFile=resolveFile(row.canonical),target=rowByFile.get(targetFile);row.alternateTarget=row.canonical;
    if(new URL(row.canonical).origin===settings.origin&&(!targetFile||/\.html?$/i.test(targetFile)&&!inventorySet.has(targetFile)))add(row,'canonical-target-missing','error',row.canonical);
    if(target?.noindex||target?.robotsAllowed===false)add(row,'canonical-target-excluded','error',undefined,row.canonical);
    const seen=new Set([row.url]);let next=row;while(next?.canonical&&!next.canonicalSelf){if(seen.has(next.canonical)){add(row,'canonical-cycle','error',undefined,next.canonical);break;}seen.add(next.canonical);next=rowByURL.get(next.canonical);}if(target?.canonical&&!target.canonicalSelf)add(row,'canonical-chain','warning',undefined,row.canonical);
  }
  const depths=bfs(graph,settings.origin+'/'), localeDepths=new Map(settings.codes.map(l=>[l,bfs(graph,settings.origin+'/'+l+'/',url=>localeFor(url,settings)===l)]));
  for(const row of rows){row.incomingLinks=incoming.get(row.url)?.size||0;row.rootDepth=depths.get(row.url)??null;row.localeDepth=row.language?localeDepths.get(row.language)?.get(row.url)??null:null;if(row.classification!=='document'||row.analysisStatus!=='checked'||row.staticIndexability!=='eligible')continue;if(row.route!=='/'&&row.incomingLinks===0)add(row,'orphan-html-page','warning','No incoming anchor href from another HTML document');else if(row.route!=='/'&&row.incomingLinks<2)add(row,'low-incoming-links','info',String(row.incomingLinks));if(row.rootDepth===null)add(row,'root-unreachable','warning');if(row.language&&row.localeDepth===null)add(row,'locale-home-unreachable','warning');if(row.rootDepth>4)add(row,'deep-click-distance','info',String(row.rootDepth));const parts=row.route.split('/').filter(Boolean);if(parts.length>2&&row.route.endsWith('/')){let parent=settings.origin+'/'+parts.slice(0,-1).join('/')+'/';const seenHubs=new Set();while(rowByURL.get(parent)?.canonical&&!rowByURL.get(parent).canonicalSelf&&!seenHubs.has(parent)){seenHubs.add(parent);parent=rowByURL.get(parent).canonical;}if(graph.has(parent)&&!graph.get(parent).has(row.url)){row.parentHub=parent;add(row,'parent-hub-link-missing','warning',undefined,parent);}}}
  const duplicates={titles:[],descriptions:[],bodies:[],sharedProse:[]};
  function groups(field, eligible){const grouped=new Map();for(const row of rows.filter(eligible)){const value=field(row);if(!value)continue;if(!grouped.has(value))grouped.set(value,[]);grouped.get(value).push(row);}return [...grouped].filter(([,v])=>v.length>1);}
  const eligible=r=>r.classification==='document'&&r.analysisStatus==='checked'&&r.staticIndexability==='eligible'&&!r.rootDynamic;
  for(const [name,field,code] of [['titles',r=>lower(r.title[0]),'duplicate-title'],['descriptions',r=>lower(r.description[0]),'duplicate-description'],['bodies',r=>r.content.paragraphLetters>=200?r.bodyHash:null,'duplicate-main-content']])for(const [value,group] of groups(field,eligible)){duplicates[name].push({value,urls:group.map(r=>r.url)});for(const row of group){const sameLocale=group.filter(r=>r.language===row.language).length>1;add(row,code,name==='bodies'||sameLocale?'warning':'info',String(group.length)+' URLs; '+(sameLocale?'same language':'cross-language, may be proper names'));}}
  for(const [value,group]of groups(r=>r.content.paragraphLetters>=200?r.paragraphHash:null,eligible)){if(new Set(group.map(r=>r.bodyHash)).size>1){duplicates.sharedProse.push({hash:value,urls:group.map(r=>r.url)});for(const row of group)add(row,'shared-prose-template','info','Matching narrative; different complete data/body is not classified as duplicate content');}}
  for(const row of rows.filter(eligible)){if(!row.language||row.language==='en'||row.content.paragraphLetters<200)continue;const english=rowByURL.get(settings.origin+row.route.replace(/^\/[^/]+\//,'/en/'));if(english?.paragraphHash&&row.paragraphHash===english.paragraphHash&&english.content.paragraphLetters>=200)add(row,'untranslated-english-prose-review','warning','Exact English narrative after removing chrome, tables and forms; review required');}
  for(const row of rows){row.errorCount=row.issues.filter(i=>i.severity==='error').length;row.warningCount=row.issues.filter(i=>i.severity==='warning').length;row.infoCount=row.issues.filter(i=>i.severity==='info').length;row.staticIndexability??=row.analysisStatus==='pending'?'unknown-incomplete':'not-document';}
  return {rows,linkIssues,duplicates,graph:{nodes:graph.size,edges:[...graph.values()].reduce((n,s)=>n+s.size,0),root:settings.origin+'/',method:'HTML a/area href only; not sitemap/hreflang-head edges; click distance, not Google crawl depth'}};
}
function validateBaseline(previous, origin=ORIGIN) {
  const errors=[];
  if(!previous)return {valid:false,errors:['previous-audit-required'],compatibleVersions:[...COMPARABLE_VERSIONS]};
  if(previous.schemaVersion!==1)errors.push('schema-incompatible');
  if(!COMPARABLE_VERSIONS.has(previous.version))errors.push('analysis-version-incompatible');
  if(previous.origin!==origin)errors.push('origin-mismatch');
  if(previous.scope?.staticOnly!==true)errors.push('static-scope-required');
  const summary=previous.summary;
  if(summary?.complete!==true)errors.push('baseline-incomplete');
  if(!Number.isSafeInteger(summary?.htmlFiles)||summary.htmlFiles<0||summary.checkedHTML!==summary.htmlFiles)errors.push('html-coverage-incomplete');
  if(!Array.isArray(previous.urls)||summary?.urlRows!==previous.urls.length)errors.push('url-inventory-invalid');
  else {const urls=new Set();for(const row of previous.urls){const u=parseURL(row?.url,origin);
    // Historical all-HTML inventories include fragments with literal spaces in
    // their filenames. Accept those absolute URLs, but detect duplicate encoded
    // forms and still reject relative URLs, a different origin or invalid rows.
    if(!u||!/^https:\/\//i.test(row.url)||row.url!==row.url.trim()||u.origin!==origin||urls.has(u.href)||!Array.isArray(row.issues)||row.issues.some(i=>!i||typeof i.code!=='string'||!['error','warning','info'].includes(i.severity))){errors.push('url-row-invalid');break;}urls.add(u.href);
  }}
  return {valid:errors.length===0,errors,compatibleVersions:[...COMPARABLE_VERSIONS]};
}
function compare(previous, current, globalIssues=[], origin=ORIGIN) {
  const old=new Map((previous?.urls||[]).map(r=>[r.url,r])),now=new Map(current.map(r=>[r.url,r]));
  const result={available:!!previous,previousVersion:previous?.version||null,currentVersion:VERSION,algorithmChanged:!!previous&&previous.version!==VERSION,baselineComplete:previous?.summary?.complete??null,baselineValidation:validateBaseline(previous,origin),addedURLs:[],removedURLs:[],changedURLs:[],newIssues:[],resolvedIssues:[],retainedErrors:0};
  // Normalize 1.0.3's URL-bearing detail fields before comparison. Existing
  // targets remain retained; a different broken target becomes a new issue.
  const key=i=>[i.code,i.severity,issueTarget(i)].join('|');
  for(const [url,row]of now){const before=old.get(url);if(!before){result.addedURLs.push(url);for(const i of row.issues)result.newIssues.push({url,...i});continue;}const a=new Map(before.issues.map(i=>[key(i),i])),b=new Map(row.issues.map(i=>[key(i),i]));for(const [k,i]of b)if(!a.has(k))result.newIssues.push({url,...i});else if(i.severity==='error')result.retainedErrors++;for(const [k,i]of a)if(!b.has(k))result.resolvedIssues.push({url,...i});if(before.sourceHash!==row.sourceHash||before.canonical!==row.canonical||before.staticIndexability!==row.staticIndexability||before.rootDepth!==row.rootDepth||a.size!==b.size||[...a.keys()].some(k=>!b.has(k)))result.changedURLs.push(url);}
  for(const url of old.keys())if(!now.has(url))result.removedURLs.push(url);
  const oldGlobal=new Map((previous?.globalIssues||[]).map(i=>[key(i)+'|'+(i.detail||''),i])),newGlobal=new Map(globalIssues.map(i=>[key(i)+'|'+(i.detail||''),i]));
  for(const [k,i]of newGlobal)if(!oldGlobal.has(k))result.newIssues.push({url:null,...i});else if(i.severity==='error')result.retainedErrors++;
  for(const [k,i]of oldGlobal)if(!newGlobal.has(k))result.resolvedIssues.push({url:null,...i});return result;
}
function csv(rows,fields){const cell=v=>'"'+String(v??'').replaceAll('"','""')+'"';return '\uFEFF'+[fields.map(cell).join(','),...rows.map(row=>fields.map(f=>cell(Array.isArray(row[f])?row[f].join(' | '):row[f])).join(','))].join('\r\n')+'\r\n';}
function languageSummary(rows,settings){return [...settings.codes,'(root/other)'].map(code=>{const selected=rows.filter(r=>(r.language||'(root/other)')===code&&['document','pending','missing','url-alias'].includes(r.classification)),has=(r,re)=>r.issues.some(i=>re.test(i.code));return {language:code,htmlURLs:selected.length,sitemapURLs:selected.filter(r=>r.inSitemap).length,googleIndexed:null,googleNotIndexed:null,indexStatusUnknown:selected.length,staticallyEligible:selected.filter(r=>r.staticIndexability==='eligible').length,duplicateContent:selected.filter(r=>has(r,/^duplicate-main-content$/)).length,translationReview:selected.filter(r=>has(r,/^untranslated/)).length,canonicalErrors:selected.filter(r=>r.issues.some(i=>i.severity==='error'&&i.code.startsWith('canonical'))).length,hreflangErrors:selected.filter(r=>r.issues.some(i=>i.severity==='error'&&i.code.startsWith('hreflang'))).length,internalLinkIssues:selected.filter(r=>has(r,/^internal-target-missing$|orphan-html|unreachable|parent-hub/)).length,qualityReview:selected.filter(r=>has(r,/content-empty|content-sparse|hidden-seo|duplicate-main|untranslated/)).length,needsReview:selected.filter(r=>r.errorCount||r.warningCount).length};});}
async function audit(options){
  const root=path.resolve(options.root||path.join(__dirname,'..'));if(!options.out)throw new Error('--out is required (private directory outside the site)');const out=path.resolve(options.out);if(inside(root,out))throw new Error('Audit output must be outside the public site root');fs.mkdirSync(out,{recursive:true});
  const origin=(options.origin||ORIGIN).replace(/\/$/,'');if(new URL(origin).protocol!=='https:')throw new Error('Expected canonical origin must use HTTPS');
  let previous=null;if(options.previous){let p=path.resolve(options.previous);if(fs.statSync(p).isDirectory())p=path.join(p,'audit.json');previous=JSON.parse(fs.readFileSync(p,'utf8'));if(previous.schemaVersion!==1)throw new Error('Unsupported previous audit schema');}
  const baselineValidation=validateBaseline(previous,origin);
  if(options.failOn==='new-error'&&!baselineValidation.valid)throw new Error('Invalid new-error baseline: '+baselineValidation.errors.join(', '));
  const settings=registryFor(root,origin),inventory=walkHTML(root),sitemap=readSitemaps(root,origin),robotsFile=path.join(root,'robots.txt'),robotsText=fs.existsSync(robotsFile)?fs.readFileSync(robotsFile,'utf8'):'',robots=parseRobots(robotsText),startedAt=new Date().toISOString();
  const globalIssues=[...sitemap.issues];if(!fs.existsSync(robotsFile))globalIssues.push(issue('robots-file-missing','warning'));if(!robots.sitemaps.includes(origin+'/sitemap.xml'))globalIssues.push(issue('robots-sitemap-reference-missing','warning'));
  const cache=path.resolve(options.cache||path.join(out,'cache'));if(inside(root,cache))throw new Error('Cache must be outside the public site root');fs.mkdirSync(cache,{recursive:true});const configHash=hash(JSON.stringify({version:PARSE_VERSION,settings})),records=[],failures=[];let parsed=0,reused=0,stopped=false,receivedSignal=false;
  const stop=()=>{receivedSignal=true;};process.on('SIGINT',stop);process.on('SIGTERM',stop);
  const checkpoint=()=>save(path.join(out,'checkpoint.json'),{schemaVersion:1,version:VERSION,root,origin,startedAt,updatedAt:new Date().toISOString(),state:stopped?'partial':'running',totalHTML:inventory.length,processed:records.length,parsed,reused,failed:failures,pending:inventory.filter(f=>!records.some(r=>r.file===f)),cache,configHash});
  try{for(const file of inventory){if(receivedSignal){stopped=true;break;}const bytes=fs.readFileSync(path.join(root,file)),sourceHash=hash(bytes),key=hash(configHash+'\0'+file+'\0'+sourceHash),cached=path.join(cache,key+'.json');let record;
    if(options.resume&&fs.existsSync(cached)){try{const c=JSON.parse(fs.readFileSync(cached,'utf8'));if(c.key===key&&c.record.sourceHash===sourceHash){record=c.record;reused++;}}catch{/* Invalid cache is reparsed, never trusted. */}}
    if(!record){if(options.maxPages&&parsed>=options.maxPages){stopped=true;break;}try{record={...parseDocument(bytes.toString('utf8'),file,settings),sourceHash,bytes:bytes.length};save(cached,{key,record});parsed++;}catch(error){failures.push({file,error:error.message});globalIssues.push(issue('html-parse-failed','error',file+': '+error.message));continue;}}
    records.push(record);if(records.length%25===0){checkpoint();if(options.progress)process.stdout.write(JSON.stringify({phase:'parse',checked:records.length,total:inventory.length,parsed,reused})+'\n');}if(records.length%8===0)await new Promise(resolve=>setImmediate(resolve));
  }}finally{process.removeListener('SIGINT',stop);process.removeListener('SIGTERM',stop);}
  const analyzed=analyze(records,inventory,sitemap,robots,settings,root,options.now?new Date(options.now):new Date());
  const comparison=compare(previous,analyzed.rows,globalIssues,origin),languages=languageSummary(analyzed.rows,settings),complete=!stopped&&records.length===inventory.length&&!failures.length;
  const counts={};for(const i of [...globalIssues,...analyzed.rows.flatMap(r=>r.issues)])counts[i.code]=(counts[i.code]||0)+1;
  const summary={complete,htmlFiles:inventory.length,checkedHTML:records.length,parsedHTML:parsed,reusedHTML:reused,sitemapEntries:sitemap.entries.length,sitemapUnique:new Set(sitemap.entries.map(e=>e.url)).size,urlRows:analyzed.rows.length,documents:analyzed.rows.filter(r=>r.classification==='document').length,fragments:analyzed.rows.filter(r=>['fragment','support'].includes(r.classification)).length,errors:globalIssues.filter(i=>i.severity==='error').length+analyzed.rows.reduce((n,r)=>n+r.errorCount,0),warnings:globalIssues.filter(i=>i.severity==='warning').length+analyzed.rows.reduce((n,r)=>n+r.warningCount,0),newErrors:comparison.newIssues.filter(i=>i.severity==='error').length,googleIndexed:null,googleNotIndexed:null,issueCounts:counts};
  const result={schemaVersion:1,version:VERSION,root,origin,startedAt,finishedAt:new Date().toISOString(),scope:{staticOnly:true,googleIndexStatus:'unknown',http:'not measured',xRobotsTag:'not measured',redirectChains:'not measured',rendering:'not measured',coreWebVitals:'not measured',contentComparison:'Visible main text after chrome removal; numeric/table equality alone is not duplicate-content evidence',cache:'Content SHA-256 + relative path + configuration/version; graph and cross-page checks rebuilt on every execution'},summary,sitemap:{files:sitemap.files,entries:sitemap.entries},robots:{sha256:hash(robotsText),...robots},globalIssues,languages,graph:analyzed.graph,duplicates:analyzed.duplicates,comparison,urls:analyzed.rows};
  save(path.join(out,'audit.json'),result);save(path.join(out,'comparison.json'),comparison);save(path.join(out,'duplicates.json'),analyzed.duplicates);save(path.join(out,'link-issues.json'),analyzed.linkIssues);
  const flat=analyzed.rows.map(r=>({url:r.url,file:r.file,language:r.language,classification:r.classification,analysisStatus:r.analysisStatus,inSitemap:r.inSitemap,sitemapOccurrences:r.sitemapOccurrences||0,httpStatus:null,googleIndexStatus:'unknown',staticIndexability:r.staticIndexability,robotsAllowed:r.robotsAllowed,noindex:r.noindex,nofollow:r.nofollow,canonical:r.canonical,title:r.title?.join(' | '),description:r.description?.join(' | '),h1Count:r.h1?.length,textChars:r.content?.textChars,proseLetters:r.content?.proseLetters,tableRows:r.content?.tableRows,usableForms:r.content?.forms,incomingLinks:r.incomingLinks,rootDepth:r.rootDepth,localeDepth:r.localeDepth,sourceHash:r.sourceHash,errors:r.issues.filter(i=>i.severity==='error').map(i=>i.code),warnings:r.issues.filter(i=>i.severity==='warning').map(i=>i.code),info:r.issues.filter(i=>i.severity==='info').map(i=>i.code)}));
  atomic(path.join(out,'urls.csv'),csv(flat,Object.keys(flat[0]||{url:''})));atomic(path.join(out,'languages.csv'),csv(languages,Object.keys(languages[0]||{language:''})));atomic(path.join(out,'link-issues.csv'),csv(analyzed.linkIssues,['source','target','code','severity','canonicalRoute']));
  checkpoint();save(path.join(out,'checkpoint.json'),{schemaVersion:1,version:VERSION,root,origin,startedAt,finishedAt:result.finishedAt,state:complete?'complete':'partial',totalHTML:inventory.length,processed:records.length,parsed,reused,failed:failures,pending:inventory.filter(f=>!records.some(r=>r.file===f)),cache,configHash});
  return result;
}
function args(argv){const o={root:path.join(__dirname,'..'),failOn:'error',progress:true};for(let i=0;i<argv.length;i++){const a=argv[i];if(a==='--resume')o.resume=true;else if(a==='--quiet')o.progress=false;else if(['--root','--out','--origin','--previous','--cache','--max-pages','--fail-on'].includes(a)){if(!argv[i+1]||argv[i+1].startsWith('--'))throw new Error('Missing value for '+a);const v=argv[++i];o[{'--max-pages':'maxPages','--fail-on':'failOn'}[a]||a.slice(2)]=v;}else if(a==='--help')o.help=true;else throw new Error('Unknown argument '+a);}if(o.maxPages!==undefined){o.maxPages=Number(o.maxPages);if(!Number.isSafeInteger(o.maxPages)||o.maxPages<1)throw new Error('--max-pages must be a positive integer');}if(!['error','new-error','none'].includes(o.failOn))throw new Error('Invalid --fail-on');if(o.failOn==='new-error'&&!o.previous)throw new Error('--fail-on new-error requires --previous');return o;}
function exitCode(result,failOn){if(!result.summary.complete)return 2;if(failOn==='none')return 0;if(failOn==='new-error'){if(!result.comparison?.available||!result.comparison.baselineValidation?.valid)return 2;return result.summary.newErrors?1:0;}return result.summary.errors?1:0;}
module.exports={VERSION,PARSE_VERSION,audit,args,exitCode,parseDocument,analyze,parseRobots,robotsAllowed,readSitemaps,xmlWellFormed,localFile,routeFor,bfs,compare,validateBaseline,csv,registryFor};
if(require.main===module){(async()=>{const options=args(process.argv.slice(2));if(options.help){console.log('node scripts/audit-indexability.js --root <site> --out <private-dir> [--resume] [--cache <private-dir>] [--previous <audit.json>] [--max-pages N] [--fail-on error|new-error|none] [--quiet]\nOffline only. Exit 0: requested gate passed; 1: errors; 2: incomplete/fatal. HTTP, Google indexing and rendered/CWV status remain unknown.');return;}const result=await audit(options);console.log(JSON.stringify({out:path.resolve(options.out),...result.summary}));process.exitCode=exitCode(result,options.failOn);})().catch(error=>{console.error(error.stack);process.exitCode=2;});}
