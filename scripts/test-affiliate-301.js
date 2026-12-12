'use strict';
// Legacy URLs remain inert after the consent-gated shared analytics migration.
// npm run test:affiliate also exercises the active runtime's complete behavior.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {parseHTML}=require('linkedom'),contract=require('../js/analytics-contract');
let checks=0;
for(const locale of contract.locales)for(const file of ['platform-affiliate.js','affiliate-tracking.js']){
 const destination='https://www.lootbar.com/ko/shop/ten/top-up/tiles-survive';
 const {document,Event}=parseHTML('<html lang="'+locale+'"><body><a data-affiliate-placement="test" href="'+destination+'">TEN</a></body></html>');
 const calls=[],listeners=[],original=document.addEventListener.bind(document);
 document.addEventListener=(...args)=>{listeners.push(args[0]);original(...args);};
 const window={gtag:(...args)=>calls.push(args)},location={hostname:'tilessurvive.net',pathname:'/'+locale+'/heroes/lava/'};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js',file),'utf8'),{document,window,location});
 document.querySelector('a').dispatchEvent(new Event('click',{bubbles:true}));
 assert.deepEqual(listeners,[]);assert.deepEqual(calls,[]);assert.equal(document.querySelector('a').href,destination);
 assert.equal(contract.classify(location.pathname).language,locale);assert.equal(contract.classify(location.pathname).page_type,'hero_detail');checks+=5;
}
console.log(JSON.stringify({checks,errors:[],scope:'Retired affiliate URLs: no duplicate listeners or GA events; exact TEN destination and 21-locale current taxonomy preserved.'}));
