'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {parseHTML}=require('linkedom'),P=require('./build-analytics-privacy'),G=require('./client-release-gate');
const ROOT=path.resolve(__dirname,'..'),codes=require('../data/i18n/locales.json').locales.map(l=>l.code);
test('all21 policies share one measurement model and the user-confirmed public contact',()=>{
 assert.deepEqual(P.validate(),{locales:21,sections:7});
 for(const locale of codes){const html=P.render(locale),d=parseHTML(html).document;assert.equal(d.querySelectorAll('section').length,7);assert.equal(d.querySelectorAll('[data-analytics-stop]').length,1);assert.equal(d.querySelectorAll('[data-analytics-resume]').length,1);assert.equal(d.querySelector('a[href^="mailto:"]').href,'mailto:ant79798@gmail.com');assert(html.includes('G-Z2MJ6TXZHK'));assert(!/data-v3-consent|data-v3-consent-allow|data-v3-consent-deny/.test(html));}
});
test('analytics choices distinguish opt-in, refusal, no selection and blocked storage in all locales',()=>{
 const data=require('../data/analytics-privacy-copy.json');
 for(const locale of codes){
  const copy=data.locales[locale],d=parseHTML(P.render(locale)).document;
  const section=d.querySelector('#article-section-4').closest('section');
  assert.equal(section.querySelector('[data-analytics-stop]').textContent,copy.stop);
  assert.equal(section.querySelector('[data-analytics-resume]').textContent,copy.resume);
  const status=section.querySelector('[data-analytics-status][role="status"]');
  for(const state of ['active','stopped','pending','blocked'])assert.equal(status.getAttribute('data-'+state),copy[state],locale+' '+state);
  for(const term of ['GA4','Google'])assert(copy.bannerBody.includes(term),locale+' '+term);
  for(const term of ['GA4','_ga*','180'])assert(copy.sections[1].body.includes(term),locale+' cookie terms');
  for(const term of ['GPC','DNT','180','Google'])assert(copy.sections[3].body.includes(term),locale+' consent terms');
 }
 for(const key of ['pending','blocked','bannerTitle','bannerBody','settings']){
  const broken=structuredClone(data);delete broken.locales.ko[key];assert.throws(()=>P.validate(broken));
 }
});
test('privacy projection preserves SEO, ads, verification, site chrome and is idempotent',()=>{
 for(const locale of codes){const before=fs.readFileSync(path.join(ROOT,locale,'privacy/index.html'),'utf8'),after=P.project(before,locale),a=parseHTML(before).document,b=parseHTML(after).document;
  assert.equal(P.project(after,locale),after);assert(P.validateOwnership(after,locale));
  for(const selector of ['link[rel="canonical"]','script#ts-website-schema','script#ts-org-schema','script#ts-locale-routes','header.ts-header','footer.ts-footer'])assert.equal(b.querySelector(selector)?.outerHTML,a.querySelector(selector)?.outerHTML,locale+' '+selector);
  assert.deepEqual([...b.querySelectorAll('link[hreflang]')].map(x=>x.outerHTML),[...a.querySelectorAll('link[hreflang]')].map(x=>x.outerHTML));
  assert.deepEqual(G.preservedContent(after).ads,G.preservedContent(before).ads);
  assert.deepEqual([...b.querySelectorAll('meta[name="google-site-verification"]')].map(x=>x.content),[...a.querySelectorAll('meta[name="google-site-verification"]')].map(x=>x.content));
 }
});
test('current release pipeline regenerates policies before final publication guards',()=>{
 const steps=require('./build-client-release').steps();assert.equal(steps.filter(x=>x==='scripts/build-analytics-privacy.js').length,1);assert(steps.indexOf('scripts/build-analytics-privacy.js')>steps.indexOf('scripts/build-v3-platform.js'));assert(steps.indexOf('scripts/build-analytics-privacy.js')<steps.indexOf('scripts/build-site-identity.js'));
});
test('policy ownership rejects duplicated or added content and stale stylesheets',()=>{
 const page=P.project(fs.readFileSync(path.join(ROOT,'ko/privacy/index.html'),'utf8'),'ko');
 for(const altered of [page.replace('</main>',P.render('ko')+'</main>'),page.replace('</main>','<p>unreviewed policy</p></main>'),page.replace(/analytics-policy\.css\?v=[a-f0-9]+/,'analytics-policy.css?v=stale'),page.replace('</head>','<link data-analytics-policy-asset rel="stylesheet" href="/css/analytics-policy.css"></head>')])assert.throws(()=>P.validateOwnership(altered,'ko'));
});
test('ad choices, storage and affiliate notices are served in every locale',()=>{
 const data=require('../data/analytics-privacy-copy.json');
 for(const locale of codes){
  const c=data.locales[locale],d=parseHTML(P.render(locale)).document;
  for(const host of ['myadcenter.google.com','www.aboutads.info','policies.google.com','support.google.com']){
   assert(d.querySelector('a[href^="https://'+host+'/"]'),locale+' '+host);
  }
  for(const text of [c.affiliate,c.sections[4].storage,'AdSense','YourAdChoices','localStorage','GA4'])assert(d.querySelector('article').textContent.includes(text),locale+' privacy details');
  assert(!d.querySelector('article').textContent.includes('CMP'),locale+' no unverified consent claims');
 }
});
test('information pages replace repeated introductions without altering the surrounding page',()=>{
 for(const locale of codes)for(const slug of P.infoPages){
  const source=fs.readFileSync(path.join(ROOT,locale,slug,'index.html'),'utf8');
  const after=P.projectInfo(source,locale,slug),d=parseHTML(after).document;
  assert.equal(P.projectInfo(after,locale,slug),after);
  const info=d.querySelectorAll('[data-site-info="'+slug+'"]');
  assert.equal(info.length,1);
  assert.notEqual(info[0].textContent,d.querySelector('.hero-card p')?.textContent);
  if(slug==='contact'||slug==='about')assert(info[0].querySelector('a[href="mailto:ant79798@gmail.com"]'));
  if(slug==='contact')assert(info[0].querySelector('a[href="/'+locale+'/privacy/"]'));
  assert.deepEqual(G.preservedContent(after).ads,G.preservedContent(source).ads);
  const old=parseHTML(source).document;
  for(const selector of ['link[rel="canonical"]','title','meta[name="description"]','h1','header.ts-header','footer.ts-footer'])assert.equal(d.querySelector(selector)?.textContent,old.querySelector(selector)?.textContent,locale+' '+selector);
 }
});
