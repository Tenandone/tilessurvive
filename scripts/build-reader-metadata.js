'use strict';
// Apply editorial titles only where unrelated locale pages inherited an identical title.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname,'..');
const labels = {
  '/id/seasons/season-2/':'Kebangkitan Naga – Bangunan dan hadiah Musim II',
  '/ms/seasons/season-2/':'Kebangkitan Naga – Gen naga dan ganjaran Musim II',
  '/nb/contact/':'Kontakt redaksjonen',
  '/de/guides/reservoir-raid/':'Reservoir-Raid – Rollen, Gebäude und Siegbedingungen',
  '/nl/heroes/':'Helden en hun vaardigheden',
  '/de/seasons/season-1/':'Saison I – Turbulente Gezeiten und Schiffswahl',
  '/de/seasons/season-3/':'Planungsleitfaden für Saison III',
  '/it/privacy/':'Privacy e statistiche di utilizzo',
  '/nl/privacy/':'Privacy en gebruiksstatistieken',
  '/ms/contact/':'Hubungi pasukan editorial',
  '/ms/database/items/':'Cara mendapatkan dan menggunakan item',
  '/ms/privacy/':'Dasar privasi dan analitik',
  '/ms/search/':'Carian panduan dan data permainan',
  '/sv/about/':'Om webbplatsen och dess innehåll',
};
for(const slug of ['aegis-monument','artifact-workshop','blessed-healing-stele','comms-outpost','kitchen','lookout-tower','smelter']){
  labels['/ms/buildings/'+slug+'/']=null;
}
function project(html,locale,route) {
  // Retired paths survived in sharing metadata on older locale editions.
  // Only align self-canonical pages. Keep redirects and aliases untouched.
  const own='https://tilessurvive.net'+route;
  if (html.includes('property="og:url"') && html.match(/<link\b(?=[^>]*rel="canonical")[^>]*href="([^"]+)"/i)?.[1]===own) {
    html=html.replace(/<meta\b(?=[^>]*property="og:url")[^>]*>/gi, tag=>
      tag.replace(/content="https:\/\/tilessurvive\.net\/[^"]*"/,'content="'+own+'"'));
  }
  if(!Object.hasOwn(labels,route))return html;
  const heading=html.match(/<h1\b[^>]*>([^<>]+)<\/h1>/i)?.[1];
  const label=labels[route] ?? (heading && heading+' – Fungsi dan naik taraf');
  assert(label && route.startsWith('/'+locale+'/'),route);
  const title=label+' | TilesSurvive.net';
  return html.replace(/(<title\b[^>]*>)[^<]*<\/title>/i,(_,open)=>open+title+'</title>')
    .replace(/<meta\b(?=[^>]*(?:name="twitter:title"|property="og:title"))[^>]*>/gi,
      tag=>tag.replace(/content="[^"]*"/,'content="'+title+'"'));
}
function build() {
  let changed=0;
  for(const route of Object.keys(labels)){
    const file=path.join(root,route.slice(1),'index.html');
    const before=fs.readFileSync(file,'utf8');
    const after=project(before,route.split('/')[1],route);
    if(after!==before){fs.writeFileSync(file,after);changed++;}
  }
  return {changed};
}
module.exports={project,build};
if(require.main===module)console.log(build());
