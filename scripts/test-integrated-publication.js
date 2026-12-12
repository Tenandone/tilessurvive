'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {parseHTML} = require('linkedom');
const {consentControl} = require('../js/v5-landing');
const Reader = require('./build-reader-quality');
const locales = require('../data/i18n/locales.json').locales.map(l => l.code);
const read = route => fs.readFileSync(path.join(__dirname, '..', route, 'index.html'), 'utf8');
const documentAt = route => parseHTML(read(route)).document;

test('each season summary and beginner introduction uses the local Season IV announcement with server-specific rollout', () => {
  for (const code of locales) {
    const detail = documentAt(code + '/seasons/season-4');
    const title = detail.querySelector('main h1').textContent.trim();
    const intro = detail.querySelector('main .hero-card > p').textContent.trim().replace(/\s+/g,' ');
    assert(detail.querySelector('a[href="https://tilesurvivegame.com/en/blog/1107"]'),code);
    const paragraph = documentAt(code + '/guides/beginner-guide').querySelector('[data-season-rollout]');
    assert.equal(paragraph.querySelector('a').getAttribute('href'), '/' + code + '/seasons/season-4/');
    assert.equal(paragraph.textContent, intro + ' ' + title);
    const hub = documentAt(code + '/seasons');
    assert.equal(hub.querySelector('main .visually-hidden-seo'),null);
    assert.equal(hub.querySelector('.season-card a[href="/'+code+'/seasons/season-4/"]').closest('article').querySelector('h3').textContent,title);
    const fifth = '/' + code + '/seasons/golden-voyage/';
    assert.equal(hub.querySelectorAll('.season-grid [data-season="5"]').length,1);
    assert.equal(hub.querySelector('.season-grid [data-season="5"] .season-link').getAttribute('href'),fifth);
    assert(documentAt(code + '/guides/season-preparation').querySelector('#guide-example a[href="'+fifth+'"]'));
    for (const slug of ['seasons','guides/beginner-guide']) {
      const html = read(code + '/' + slug);
      assert.equal(Reader.project(html, code, '/' + code + '/' + slug + '/'), html, code + '/' + slug);
    }
  }
});

test('static home never advertises a historical event as live, and excluded privacy pages link to their localized choices', () => {
  for (const code of ['',...locales]) {
    const doc = documentAt(code), lang = code || 'en';
    const copy = require('./common-event-content').copy(lang);
    assert.equal(doc.querySelector('#homeTitle').textContent,copy.title);
    assert.equal(doc.querySelector('[data-common-art]').getAttribute('src'),'/img/v6/world.webp');
    assert.equal(doc.querySelector('[data-common-join]').getAttribute('href'),'/' + (code ? code+'/' : '') + '#v5-news');
    for (const n of doc.querySelectorAll('[data-common-body],[data-common-guide],[data-common-timing],[data-common-schedule]')) assert(n.hidden,lang);
    const control = doc.querySelector('#privacy-choices button');
    assert(control.hidden);
    assert.equal(doc.querySelectorAll('#privacy-choices').length,1);
    if (!code) continue;
    const policy = documentAt(code+'/privacy');
    assert.equal(policy.querySelectorAll('script[src*="adsbygoogle"]').length,0);
    const link = policy.querySelector('main a[href="/'+code+'/#privacy-choices"]');
    assert.equal(link.textContent, control.textContent);
  }
});

test('revocation is available only after a successful applicable TCF signal, then one deliberate activation',()=>{
 const doc=parseHTML('<html><body><div id="privacy-choices"><button hidden>Change choices</button></div></body></html>').document;
 const button=doc.querySelector('button');
 let ready,change,update,called=0;
 const host={location:{hash:''},addEventListener(type,fn){if(type==='hashchange')change=fn;}};
 consentControl(doc,host);
 assert.equal(host.googlefc,undefined);
 host.location.hash='#privacy-choices';change();change();
 assert.equal(host.googlefc.callbackQueue.length,1);
 ready=host.googlefc.callbackQueue[0].CONSENT_API_READY;
 ready();
 assert(button.hidden);
 host.googlefc.callbackQueue={push(job){job.CONSENT_API_READY();}};
 host.googlefc.showRevocationMessage=()=>called++;
 host.__tcfapi=(cmd,version,fn)=>{assert.equal(cmd,'addEventListener');assert.equal(version,0);update=fn;};
 ready();update(null,false);button.click();assert.equal(called,0);
 update({gdprApplies:false},true);assert(button.hidden);
 update({gdprApplies:true},true);assert(!button.hidden);assert.equal(called,0);
 button.click();assert.equal(called,1);
 update({gdprApplies:false},true);button.click();assert.equal(called,1);
});
test('the independent draw screen is not indexed or monetized, even if the installer sees an earlier copy',()=>{
 const file='slot/index.html',html=read('slot'),doc=documentAt('slot');
 const Ads=require('./install-adsense');
 assert.equal(doc.querySelectorAll('meta[name="robots"][content="noindex,follow"]').length,1);
 assert.equal(doc.querySelectorAll('link[rel="canonical"][href="https://tilessurvive.net/slot/"]').length,1);
 assert.equal(doc.querySelectorAll('script[src*="adsbygoogle"]').length,0);
 assert.equal(Ads.project(html,file),html);
 const testCopy='<html><head>'+Ads.SNIPPET+'</head><body></body></html>';
 assert.equal(Ads.project(testCopy,file),testCopy.replace(Ads.SNIPPET,''));
 assert(!fs.readFileSync(path.join(__dirname,'..','sitemap.xml'),'utf8').includes('https://tilessurvive.net/slot/'));
});
