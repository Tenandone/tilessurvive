'use strict';
// Editorial display labels only. Retained client names/statuses remain evidence
// in v4-formation.json; these translations never replace that authority.
const assert=require('node:assert/strict'),M=require('../data/v4-formation.json');
const locales=['ar','vi','nb'],ids=['snowball','dodo','buckler','fluffy','hardhead','shadow','starhorn','snowy','hopper','chompy'];
const pets=ids.map(id=>{const pet=M.pets.find(p=>p.id===id);assert(pet);return pet;});
const dictionaries={},bindings={};
for(const locale of locales){
 const exact=require('../data/i18n/messages/'+locale+'.json').exact,labels={},sources={};
 for(const pet of pets)for(const skill of pet.skills){
  const english=skill.names.en.value,retained=skill.names[locale];
  assert.equal(retained.status,'english-fallback');assert.equal(retained.value,english);
  const composite=pet.names.en.value+' · '+english,key=Object.hasOwn(exact,english)?english:composite;
  const translated=exact[key];assert(typeof translated==='string'&&translated.trim(),'Missing pet display translation '+locale+':'+skill.clientId);
  const value=key===english?translated:translated.split(' · ').at(-1);
  assert(value.trim()&&value!==english,'Untranslated pet display label '+locale+':'+skill.clientId);
  assert(!Object.hasOwn(labels,skill.clientId),'Duplicate pet skill display ID');
  labels[skill.clientId]=value;sources[skill.clientId]=Object.freeze({petId:pet.id,sourceKey:key,value});
 }
 assert.equal(Object.keys(labels).length,40);
 dictionaries[locale]=Object.freeze(labels);bindings[locale]=Object.freeze(sources);
}
const empty=Object.freeze({});
function dictionary(locale){return dictionaries[locale]||empty;}
function name(entity,locale){return dictionary(locale)[entity?.clientId];}
module.exports={locales:Object.freeze(locales),dictionary,name,bindings:Object.freeze(bindings)};
