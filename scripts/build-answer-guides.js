'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const A=require('./answer-guide-content');
const locales=require('../data/i18n/locales.json').locales;
const {projectSitemap}=require('./sitemap-revisions');
function validate({root=A.ROOT,required=true}={}){let pages=0,answers=0;for(const l of locales)for(const g of A.guides(l.code)){const file=path.join(root,g.route,'index.html'),html=fs.readFileSync(file,'utf8');A.validateAndStrip(html,l.code,g.route,{required});if(required){for(const a of g.answers){assert(html.includes('id="'+a.id+'"'),'Missing static answer anchor');}pages++;answers+=g.answers.length;}}return {pages,answers,languages:locales.length};}
function build(){let changed=0,pages=0,answers=0;A.clearCache();for(const l of locales)for(const g of A.guides(l.code)){const file=path.join(A.ROOT,g.route,'index.html'),before=fs.readFileSync(file,'utf8'),after=A.project(before,l.code,g.route);assert.equal(A.project(after,l.code,g.route),after,'Answer projection must be idempotent');A.validateAndStrip(after,l.code,g.route,{required:true});if(before!==after){fs.writeFileSync(file,after);changed++;}pages++;answers+=g.answers.length;}const file=path.join(A.ROOT,'sitemap.xml'),before=fs.readFileSync(file,'utf8'),after=projectSitemap(before);if(before!==after)fs.writeFileSync(file,after);const result={pages,answers,languages:locales.length,changed,sitemapChanged:before!==after};console.log(JSON.stringify(result));return result;}
module.exports={projectSitemap,validate,build};if(require.main===module)build();
