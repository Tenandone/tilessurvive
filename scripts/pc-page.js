'use strict';
// Shared multilingual shell for the reviewed PC additions. Only player-facing
// page content and its metadata vary; consent, ads and navigation stay shared.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {parseHTML}=require('linkedom');
const {locales}=require('../data/i18n/locales.json');
const origin='https://tilessurvive.net';
function page({locale,relative,title,searchTitle=title,description,image,body}){
 const info=locales.find(l=>l.code===locale);
 assert(info && /^[a-z0-9-]+\/[a-z0-9/-]+\/$/.test(relative) && title && description && image?.startsWith('/') && body,'Incomplete page '+relative);
 const routes=Object.fromEntries(locales.map(l=>[l.code,'/'+l.code+'/'+relative]));
 const route=routes[locale],url=origin+route;
 const template=fs.readFileSync(path.join(__dirname,'..',locale,'seasons/index.html'),'utf8');
 const base=require('./build-v6-system').strip(require('./answer-guide-content').strip(template))
  .replace(/<!-- TS_NUCLEAR_LINK_ASSETS_BEGIN -->[\s\S]*?<!-- TS_NUCLEAR_LINK_ASSETS_END -->/g,'');
 const d=parseHTML(base).document;
 const section=relative.startsWith('calculators/')?'tools':relative.split('/')[0];
 d.documentElement.setAttribute('data-section',section);
 for(const a of d.querySelectorAll('a[href="/'+locale+'/seasons/"][aria-current]'))a.removeAttribute('aria-current');
 for(const a of d.querySelectorAll('a[href="/'+locale+'/'+section+'/"]'))a.setAttribute('aria-current','page');
 const privacy=d.querySelector('[data-v3-owned="privacy"]')?.outerHTML;
 const crumb=d.querySelector('main .ts3-breadcrumb'),home=crumb?.querySelector('a');
 assert(home&&home.getAttribute('href')==='/'+locale+'/',route+' missing home');
 const ui=require('../data/i18n/ui/'+locale+'.json').copy;
 const pet=relative.startsWith('database/pet-system/');
 const parent=pet?'database/pet-system':section;
 const parentName=pet?require('../data/xssr-detail-copy.json').locales[locale].ui.petDirectory:
  section==='behemoths'?require('../data/festival-266/'+locale+'.json').t.beast:ui[parent];
 assert(parentName,route+' missing breadcrumb');
 const separator=crumb.querySelector('[aria-hidden="true"]');
 const hub=d.createElement('a'),here=d.createElement('span');
 hub.setAttribute('href','/'+locale+'/'+parent+'/');hub.textContent=parentName;
 here.setAttribute('aria-current','page');here.textContent=title;
 crumb.replaceChildren(home,separator,hub,separator.cloneNode(true),here);
 d.querySelector('main').innerHTML=crumb.outerHTML+body+(privacy?'<!-- TS_V3_PRIVACY_BEGIN -->'+privacy+'<!-- TS_V3_PRIVACY_END -->':'');
 d.querySelector('title').textContent=searchTitle+' | TilesSurvive.net';
 d.querySelector('link[rel="canonical"]').href=url;
 const skip=d.querySelector('a.ts-skip');if(skip)skip.href=route+'#main';
 for(const n of d.querySelectorAll('meta[name],meta[property]')){
  const key=n.getAttribute('name')||n.getAttribute('property');
  const value=({description,'og:title':searchTitle,'twitter:title':searchTitle,'og:description':description,'twitter:description':description,'og:url':url,'og:image':origin+image,'twitter:image':origin+image})[key];
  if(value)n.content=value;
 }
 for(const n of d.querySelectorAll('link[rel="alternate"][hreflang]'))n.remove();
 for(const {code,hreflang} of [...locales,{code:'en',hreflang:'x-default'}]){
  d.head.insertAdjacentHTML('beforeend','<link rel="alternate" hreflang="'+hreflang+'" href="'+origin+routes[code]+'">');
 }
 d.getElementById('ts-locale-routes').textContent=JSON.stringify(routes);
 for(const a of d.querySelectorAll('a[hreflang]')){
  const target=routes[a.getAttribute('href').split('/')[1]];assert(target);a.href=target;
 }
 for(const n of d.querySelectorAll('script[type="application/ld+json"]')){
  const value=JSON.parse(n.textContent);
  if(['WebPage','FAQPage','BreadcrumbList','CollectionPage','Article'].includes(value['@type']))n.remove();
 }
 const metadata={'@context':'https://schema.org','@type':'WebPage','@id':url+'#webpage',url,name:searchTitle,description,image:origin+image,inLanguage:info.htmlLang};
 d.head.insertAdjacentHTML('beforeend','<script type="application/ld+json" data-pc-page>'+JSON.stringify(metadata).replace(/</g,'\\u003c')+'</script>');
 return require('./install-adsense').project('<!DOCTYPE html>\n'+d.documentElement.outerHTML+'\n',route.slice(1)+'index.html');
}
module.exports={page};
