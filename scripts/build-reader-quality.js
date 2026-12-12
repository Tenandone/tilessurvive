'use strict';
// Each excerpt is re-read from its localized, published table. We keep source
// units, row labels, profile names and even missing-value markers verbatim.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {parseHTML}=require('linkedom');
const root=path.resolve(__dirname,'..'),locales=require('../data/i18n/locales.json').locales;
const Ads=require('./install-adsense'),Meta=require('./build-reader-metadata');
const read=(f,base=root)=>fs.readFileSync(path.join(base,f),'utf8');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const text=n=>{
 const requirements=[...n.querySelectorAll('ul.requirements li')];
 if(requirements.length)return requirements.map(node=>text(node)).join(' · ');
 const number=n.querySelector('button[data-kind="resource"][title]');
 if(number)return number.getAttribute('title');
 return n.textContent.trim().replace(/\s+/gu,' ');
};
const ui=l=>require('../data/i18n/ui/'+l+'.json').copy;
const vs=id=>['events/calendar','#vs-'+id+'-base-points table',[1,2,3]];
// Named star boundaries from the hero-specific model, never legacy table rows.
const gear=['database/exclusive-gear','gear266:lava',[0,1,8,10]];
const guides={
 'hero-upgrade-plan':[['database/skill-book','#ts3-data-table-1',[9,10,11]],gear],
 'equipment-material-plan':[['database/gear-exp','#ts3-data-table-0',[1,2,3,4]],gear],
 'building-budget':[['buildings/power-plant','#building-800005 .bs-table',[2,3,4,5],[0,1,2,3,4,5,6]]],
 'research-priority':[['buildings/lab','#building-800012 .bs-table',[1,2,3],[0,1,6,8]],['buildings/lab','.bs-effect-profile table',[1,2,3]]],
 'event-score-plan':[['events/arms-race','table:has([data-hero-rule])',[1,2,3,4,5]]],
 'daily-progress-plan':[['events/daily-missions','.ts40-daily-table',[1,6,7,2,3,10]]],
 'pet-training-plan':[['database/pet-system/dodo','#dodo-growth-example table',[1,2]],['database/pet-system/dodo','#dodo-effects-and-unlocks table',[1,2,3,4],[0,1,2]]],
 'resource-chest-plan': [1,2].map(n=>['database/items','#resource-choice-level-'+n+' table',[1,2,3,4]]),
 'alliance-event-plan':[vs('season-1-day-2'),vs('season-2-cross-day-2')],
 'season-preparation':[vs('season-1-day-3'),vs('season-2-cross-day-3')]
};
const cache=new Map();
function excerpt(l,[route,selector,indices,cols]){
 if(selector.startsWith('gear266:')){
  const G=require('./xssr-gear-content'),c=require('./gear-266-copy').copy(l),p=G.data.profiles.find(p=>p.heroId===selector.slice(8));assert(p,'Unknown guide gear profile');
  const nf=new Intl.NumberFormat(l),label=G.name(p,l)+' · '+p.names[l],rows=indices.map(rank=>{const r=p.stars.find(r=>r.rank===rank);assert(r,'Invalid guide star boundary');return [rank===0?c.activation:nf.format(rank)+' ★',nf.format(r.cost),nf.format(r.cumulative)];});
  const render=(values,head)=>'<tr>'+values.map((s,i)=>'<'+(head||i===0?'th':'td')+'>'+esc(s)+'</'+(head||i===0?'th':'td')+'>').join('')+'</tr>';
  return '<div class="ts-table-wrap" style="max-width:100%;overflow-x:auto;margin-block:1em"><table data-reader-gear266="'+p.heroId+'"><caption><a href="/'+l+'/database/exclusive-gear/#gear-profile-'+p.heroId+'">'+esc(label)+' ↗</a></caption><thead>'+render([c.rank,c.quantity,c.cumulative],true)+'</thead><tbody>'+rows.map(r=>render(r,false)).join('')+'</tbody></table></div>';
 }
 const key=l+'/'+route+'/'+selector+'/'+indices+'/'+cols;
 if(cache.has(key))return cache.get(key);
 const file=l+'/'+route+'/index.html',d=parseHTML(read(file)).document;
 const t=d.querySelector('main '+selector);assert(t,file+' missing '+selector);
 const rows=[...t.querySelectorAll('tbody tr')],cells=n=>[...n.querySelectorAll('th,td')].map(text);
 const headers=cells(t.querySelector('thead tr')),columns=cols||headers.map((_,i)=>i);
 const sample=indices.filter(i=>i<=rows.length).map(i=>cells(rows[i-1]));
 assert(sample.length&&sample.every(r=>columns.every(i=>r[i]&&headers[i])),file+' invalid sample '+selector);
 const title=text(d.querySelector('main h1')),anchor=t.closest('[id]'),caption=t.querySelector('caption')||t.closest('details')?.querySelector('summary')||t.closest('section')?.querySelector('h2');
 const label=caption&&(text(caption).startsWith(title)||route==='events/arms-race')?text(caption):[title,caption&&text(caption)].filter(Boolean).join(' · ');
 const href='/'+l+'/'+route+'/'+(anchor&&anchor.id!=='main'?'#'+anchor.id:'');
 const render=(r,head=false)=>'<tr>'+columns.map((i,j)=>head?'<th scope="col">'+esc(r[i])+'</th>':j?'<td>'+esc(r[i])+'</td>':'<th scope="row">'+esc(r[i])+'</th>').join('')+'</tr>';
 const html='<div class="ts-table-wrap" style="max-width:100%;overflow-x:auto;margin-block:1em" role="region" tabindex="0" aria-label="'+esc(label)+'"><table class="ts40-table"><caption style="text-align:start;padding-block:.5em"><a href="'+esc(href)+'">'+esc(label)+' ↗</a></caption><thead>'+render(headers,true)+'</thead><tbody>'+sample.map(r=>render(r)).join('')+'</tbody></table></div>';
 cache.set(key,html);return html;
}
const marker=/<!-- TS_READER_BEGIN -->[\s\S]*?<!-- TS_READER_END -->/g;
const wrap=s=>'<!-- TS_READER_BEGIN -->'+s+'<!-- TS_READER_END -->';
function reduceLinks(html,l){
 // Collapse only repeated instances of this exact TEN campaign. A primary
 // contextual placement and the independently tracked banner both remain.
 const canonical='https://www.lootbar.com/ko/shop/ten/top-up/tiles-survive';
 const affiliate=/<a\b[^>]*href="https:\/\/www\.lootbar\.com\/ko\/shop\/ten\/top-up\/tiles-survive"[^>]*>[\s\S]*?<\/a>/gi;
 html=html.replace(/<div class="links">(?:(?!<\/div>)[\s\S])*?<\/div>/g,block=>block.includes(canonical)&&!block.includes('href="/')?'':block);
 html=html.replace(affiliate,(tag,i,source)=>{
  if(!tag.includes('data-affiliate-placement="contextual_primary"'))return tag;
  if(tag.includes('hero-link is-primary'))return tag;
  if(tag.includes('class="btn'))return '';
  if(/<p[^>]*>\s*$/.test(source.slice(Math.max(0,i-120),i))&&/^\s*<\/p>/.test(source.slice(i+tag.length)))return '';
  return tag.replace(/^<a\b[^>]*>|<\/a>$/g,'');
 });
 html=html.replace(/<p style="margin:0 0 8px;">\s*<\/p>/g,'');
 const label=wrap('<p class="ts3-disclosure"><a href="/'+l+'/affiliate-disclosure/">'+esc(ui(l).affiliate)+' · LootBar</a></p>');
 html=html.replace(/<div class="hero-links">/,m=>label+m);
 assert.equal((html.match(affiliate)||[]).length,2,l+' unexpected TEN layout');
 assert(html.includes('data-affiliate-placement="contextual_primary"')&&html.includes('data-affiliate-placement="banner_guides_discount-topup'),l+' lost campaign');
 return html;
}
// Reuse the current localized statement from the linked Season IV page.
// The announcement describes rollout by server, never a global maximum.
function seasonText(html,l,slug){
 const source=parseHTML(read(l+'/seasons/season-4/index.html')).document;
 const title=text(source.querySelector('main h1')),description=text(source.querySelector('main .hero-card > p'));
 const d=parseHTML(html).document;
 if(slug==='seasons/'){
  const summary=d.querySelector('main .visually-hidden-seo p');
  assert(summary&&html.includes(summary.outerHTML),l+' season index summary');
  const current=text(summary);
  return current.includes(title)?html:html.replace(summary.outerHTML,'<p>'+esc(current)+' · '+esc(title)+'</p>');
 }
 const intro=d.querySelector('main section[aria-labelledby="introTitle"]');
 const previous=intro.querySelector('[data-season-rollout]')||[...intro.children].find(n=>n.localName==='p'&&/\b3|3[^0-9]/.test(n.textContent));
 assert(previous&&html.includes(previous.outerHTML),l+' season introduction');
 const next='<p data-season-rollout="">'+esc(description)+' <a href="/'+l+'/seasons/season-4/">'+esc(title)+'</a></p>';
 return html.replace(previous.outerHTML,next);
}
function project(html,l,route){
 const file=route.slice(1)+(route.endsWith('/')?'index.html':''),slug=route.slice(l.length+2);
 html=html.replace(marker,'');
 if(Ads.excludedPage(html,file))html=Ads.removeLoader(html,file);
 if(slug==='seasons/'||slug==='guides/beginner-guide/')html=seasonText(html,l,slug);
 if(slug==='search/'){
  const links=['heroes','buildings','guides','tools','events','codes'].map(k=>'<a href="/'+l+'/'+k+'/">'+esc(ui(l)[k])+'</a>').join(' · ');
  html=html.replace(/<meta\b[^>]*name="robots"[^>]*>/i,'<meta name="robots" content="noindex,follow">')
   .replace('</main>',wrap('<nav class="home-section section-card" aria-label="'+esc(ui(l).menu)+'">'+links+'</nav>')+'</main>');
 }
 const plan=guides[slug.match(/^guides\/([^/]+)\/$/)?.[1]];
 if(plan){
  const section=/(<section\b[^>]*id="guide-example"[^>]*>[\s\S]*?)(<\/section>)/;
  assert(section.test(html),route+' missing example');
  html=html.replace(section,(_,start,end)=>start+wrap(plan.map(spec=>excerpt(l,spec)).join(''))+end);
 }
 if(/^guides\/discount-topup(?:-promotion)?\/$/.test(slug))html=reduceLinks(html,l);
 return Meta.project(html,l,route);
}
const searchURL=l=>'https://tilessurvive.net/'+l+'/search/';
function sitemap(xml){
 const omit=new Set(locales.map(l=>searchURL(l.code)));
 return xml.replace(/<url>\s*<loc>([^<]+)<\/loc>[\s\S]*?<\/url>\r?\n?/g,(block,url)=>omit.has(url)?'':block);
}
function run(base,apply){
 cache.clear();let changed=0,pages=0,comparisons=0,excluded=0,links=0;
 function write(file,a,b){if(a===b)return;assert(apply,'Stale reader projection '+file);fs.writeFileSync(path.join(base,file),b);changed++;}
 const xml=read('sitemap.xml',base);write('sitemap.xml',xml,sitemap(xml));
 for(const file of ['404.html',...locales.flatMap(l=>fs.readdirSync(path.join(base,l.code),{recursive:true}).filter(p=>/(^|[\\/])index\.html$/.test(p)).map(p=>l.code+'/'+p.replaceAll('\\','/')))]){
  const locale=file.split('/')[0],route='/'+file.replace(/index\.html$/,''),before=read(file,base);
  const after=project(before,locale,route);write(file,before,after);pages++;
  if(after.includes('<!-- TS_READER_BEGIN -->')&&after.includes('id="guide-example"'))comparisons++;
  if(Ads.excludedPage(after,file)){assert(!after.includes('adsbygoogle.js'),file);excluded++;}
  if(route.includes('/guides/discount-topup'))links+=(after.match(/<a\b[^>]*href="[^"]*lootbar[^"]*"/gi)||[]).length;
  if(!apply)assert((after.match(/<script\b[^>]*src="\/js\/database-22.js/g)||[]).length<=1,file+' duplicate database runtime');
 }
 assert.equal(comparisons,locales.length*Object.keys(guides).length);assert.equal(links,locales.length*4);
 return {pages,changed,comparisons,excluded,links};
}
function build(){const result=run(root,true);result.metadata=Meta.build();console.log(JSON.stringify(result));return result;}
function validate(base=root){return run(base,false);}
module.exports={build,validate,project,sitemap,guides,excerpt};
if(require.main===module)console.log(process.argv.includes('--apply')?build():validate());
