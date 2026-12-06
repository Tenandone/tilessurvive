'use strict';
// Apply editorial titles only where unrelated locale pages inherited an identical title.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname,'..');
const labels = {
  '/nb/contact/':'Kontakt redaksjonen',
  '/de/guides/reservoir-raid/':'Reservoir-Raid – Rollen, Gebäude und Siegbedingungen',
  '/nl/heroes/':'Helden en hun vaardigheden',
  '/de/seasons/season-1/':'Saison I – Turbulente Gezeiten und Schiffswahl',
  '/de/seasons/season-3/':'Planungsleitfaden für Saison III',
  '/de/updates/':'Änderungen an den Spieldaten',
  '/it/privacy/':'Privacy e statistiche di utilizzo',
  '/nl/privacy/':'Privacy en gebruiksstatistieken',
  '/ms/contact/':'Hubungi pasukan editorial',
  '/ms/database/items/':'Cara mendapatkan dan menggunakan item',
  '/ms/privacy/':'Dasar privasi dan analitik',
  '/ms/search/':'Carian panduan dan data permainan',
  '/sv/about/':'Om webbplatsen och dess innehåll',
  '/zh-tw/updates/':'Tiles Survive 資料更新紀錄'
};
for(const slug of ['aegis-monument','artifact-workshop','blessed-healing-stele','comms-outpost','kitchen','lookout-tower','smelter']){
  labels['/ms/buildings/'+slug+'/']=null;
}
function project(html,locale,route) {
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
