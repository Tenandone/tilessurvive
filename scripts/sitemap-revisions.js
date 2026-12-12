'use strict';
// Reviewed content dates in the publication timezone. Retain known older
// dates. Never inherit a date from an unrelated page or from the build clock.
// November answer guides, Dec 12 nuclear changes, Dec 13 PC data, season
// navigation and root directory. Add new routes only with their own evidence.
const languages = ["ar","de","en","es","fr","id","it","ja","ko","ms","nb","nl","pl","pt","ru","sv","th","tr","vi","zh-cn","zh-tw"];
const revisions = {
  "2026-11-06": [
    "buildings/aegis-monument/",
    "buildings/artifact-workshop/",
    "buildings/barracks/",
    "buildings/blessed-healing-stele/",
    "buildings/comms-outpost/",
    "buildings/cursed-wound-stele/",
    "buildings/enlistment-office/",
    "buildings/garrison-station/",
    "buildings/greenhouse/",
    "buildings/guardian-of-life-monument/",
    "buildings/hero-academy/",
    "buildings/hospital/",
    "buildings/houses/",
    "buildings/kitchen/",
    "buildings/lab-2/",
    "buildings/lab/",
    "buildings/lookout-tower/",
    "buildings/lumberyard/",
    "buildings/power-plant/",
    "buildings/refinery/",
    "buildings/smelter/",
    "buildings/warbringer-monument/",
    "events/calendar/"
  ],
  "2026-12-12": [
    "eras/nuclear-age/"
  ],
  "2026-12-13": [
    "",
    "behemoths/",
    "behemoths/blazing-reaper/",
    "behemoths/frostlight-sovereign/",
    "behemoths/legend-griffin/",
    "behemoths/marine-drake/",
    "calculators/ocean-enhancement/",
    "database/alliance-duel/",
    "database/behemoth-cell/",
    "database/exclusive-gear/",
    "database/hero-exp/",
    "database/hero-star/",
    "database/items/",
    "database/pet-system/",
    "database/pet-system/buckler/",
    "database/pet-system/chompy/",
    "database/pet-system/dodo/",
    "database/pet-system/fluffy/",
    "database/pet-system/hardhead/",
    "database/pet-system/hopper/",
    "database/pet-system/pinchy/",
    "database/pet-system/puffy/",
    "database/pet-system/shadow/",
    "database/pet-system/snowball/",
    "database/pet-system/snowy/",
    "database/pet-system/starhorn/",
    "database/pet-system/stellar/",
    "database/turtle-race/",
    "events/",
    "events/winter-festival/",
    "guides/equipment-material-plan/",
    "guides/event-score-plan/",
    "guides/hero-upgrade-plan/",
    "guides/pet-training-plan/",
    "guides/reservoir-raid/",
    "guides/season-preparation/",
    "heroes/",
    "heroes/alita/",
    "heroes/beka/",
    "heroes/candy/",
    "heroes/chef-ken/",
    "heroes/dave/",
    "heroes/eva/",
    "heroes/freya/",
    "heroes/furiosa/",
    "heroes/gale/",
    "heroes/ghost/",
    "heroes/jacob/",
    "heroes/kiki/",
    "heroes/kiron/",
    "heroes/knotty/",
    "heroes/lagnar/",
    "heroes/laila/",
    "heroes/lava/",
    "heroes/light/",
    "heroes/lucky/",
    "heroes/maddy/",
    "heroes/mike/",
    "heroes/mitch/",
    "heroes/nikola/",
    "heroes/ray/",
    "heroes/rosie/",
    "heroes/rusty/",
    "heroes/sarge/",
    "heroes/shark/",
    "heroes/tara/",
    "heroes/tarzan/",
    "heroes/tazan/",
    "heroes/tony/",
    "heroes/travis/",
    "heroes/undine/",
    "heroes/vulcan/",
    "seasons/",
    "seasons/golden-voyage/",
    "seasons/season-4/",
    "tools/",
    "tools/event-helper/",
    "updates/"
  ]
};
const dates = new Map([['/','2026-12-13']]);
for (const [date, slugs] of Object.entries(revisions)) {
  for (const lang of languages) for (const slug of slugs) {
    // These spellings are alternate aliases in different locales.
    if (/^heroes\/ta(?:r)?zan\/$/.test(slug) &&
        (slug==='heroes/tarzan/') !== ['ja','ko','ru','zh-tw'].includes(lang)) continue;
    const route = '/' + lang + '/' + slug;
    if (dates.has(route)) throw Error('Duplicate content revision ' + route);
    dates.set(route,date);
  }
}
for (const lang of ['ko','en','es','pt']) dates.set('/'+lang+'/about/','2026-12-13');

function projectSitemap(xml) {
  const origin = 'https://tilessurvive.net';
  return xml.replace(/<url>\s*<loc>([^<]+)<\/loc>[\s\S]*?<\/url>/g, (block,url) => {
    if (!url.startsWith(origin+'/')) return block;
    const date = dates.get(url.slice(origin.length));
    if (!date) return block;
    const old = block.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1];
    if (old && old >= date) return block;
    const tag = '<lastmod>'+date+'</lastmod>';
    return old ? block.replace(/<lastmod>[^<]+<\/lastmod>/,tag) : block.replace('</url>',tag+'</url>');
  });
}
module.exports = {projectSitemap, dateFor: route => dates.get(route)};
