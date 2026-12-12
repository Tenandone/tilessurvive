const fs = require("node:fs");
const path = require("node:path");
const {parseHTML} = require("linkedom");

const SOURCE_URL = "https://tilesurvivegame.com/en/list";
const OUTPUT_PATH = path.join(__dirname, "..", "data", "official-updates-detected.json");

function decodeHtml(value) {
  return String(value || "")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function stripTags(value) {
  return decodeHtml(String(value || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
}

function extractUpdates(html) {
  const matches = [];
  const pattern = /href="\/en\/blog\/(\d+)"[^>]*>([\s\S]*?)<\/a>/g;
  const seen = new Set();
  let match;

  while ((match = pattern.exec(html)) !== null) {
    const id = match[1];
    if (seen.has(id)) continue;
    seen.add(id);

    const text = stripTags(match[2]);
    if (!text) continue;

    const dateMatch = text.match(/(\d{2})\/(\d{2})\/(\d{4})/);
    const titleNode=parseHTML('<html><body>'+match[2]+'</body></html>').document.querySelector('.title');
    const title=stripTags(titleNode?.textContent||text).replace(/\d{2}\/\d{2}\/\d{4}/g,'').replace(/^(ANNOUNCEMENTS|GUIDE)\s*/i,'').trim();
    matches.push({
      id: `official-${id}`,
      title,
      publishedLabel: dateMatch ? dateMatch[0] : null,
      publishedAt: dateMatch ? `${dateMatch[3]}-${dateMatch[1]}-${dateMatch[2]}` : null,
      url: `https://tilesurvivegame.com/en/blog/${id}`,
      status: "candidate",
      detectedFrom: SOURCE_URL
    });
  }

  return matches;
}

function coverage(items,model=require('../data/game-updates.json')){
  const sources=Object.values(model.sources),known=new Set(sources.map(s=>'official-'+s.ids.en));
  const since=sources.map(s=>s.date).sort()[0];
  const reviewed=items.filter(item=>known.has(item.id)).map(item=>item.id);
  const missing=items.filter(item=>!known.has(item.id)&&(!item.publishedAt||item.publishedAt>=since));
  return {since,reviewed,missing,missingCount:missing.length};
}

async function main() {
  const response = await fetch(SOURCE_URL, {
    headers: { "user-agent": "TilesSurvive.net update monitor/1.0" }
  });
  if (!response.ok) throw new Error(`Official source returned ${response.status}`);

  const html = await response.text();
  const items = extractUpdates(html);
  if (!items.length) throw new Error("No official update links were detected; parser review required.");

  const payload = {
    source: SOURCE_URL,
    detectedAt: new Date().toISOString(),
    reviewRequired: true,
    note: "Review source identity and factual accuracy before publishing. Release or server availability is not a prerequisite for registering verified content.",
    coverage: coverage(items),
    items
  };

  fs.writeFileSync(OUTPUT_PATH, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  console.log(`Detected ${items.length} official update candidates.`);
  console.log(`Wrote ${path.relative(process.cwd(), OUTPUT_PATH)}`);
}

module.exports={extractUpdates,coverage,main};
if(require.main===module)main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
