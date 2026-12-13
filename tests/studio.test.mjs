import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BOARDS,joinRows,orderRows,taskCost} from '../studio-data.js';
const load=(name)=>JSON.parse(readFileSync(new URL('../eval-data/'+name+'.json',import.meta.url)));
const catalog=load('catalog').rows;
test('all catalog IDs are unique and catalog-only entries do not get fabricated scores',()=>{
 assert.ok(catalog.length>500);
 assert.equal(new Set(catalog.map(x=>x.id)).size,catalog.length);
 const rows=joinRows('text',load('text'),catalog);
 assert.ok(rows.some(r=>r.modelId&&!r.rank));
 assert.equal(rows.filter(r=>r.rank!=null).length,load('text').rows.length);
 assert.ok(orderRows(rows,'','all','rank',()=>null).length>load('text').rows.length);
});
test('published categories preserve record coverage and original order',()=>{
 for(const [k,board] of Object.entries(BOARDS)){
  if(!board[2])continue;
  const snap=load(k),rows=joinRows(k,snap,catalog);
  assert.ok(snap.rows.length>=40);
  assert.equal(rows.filter(r=>r.rank!=null).length,snap.rows.length);
  assert.equal(rows[0].name,snap.rows[0][0]);
 }
});
test('pricing joins only known name variants; does not inherit neighboring model',()=>{
 const a={id:'openai/one', name:'OpenAI: One 6',out:['text'],input:0,output:3}, b={...a,id:'openai/one:batch',input:2};
 const snapshot={rows:[['One 6 (Max)','openai',1,100,99,101,100,'Proprietary'],['One 7','openai',2,98,94,103,100,'Proprietary']]};
 const rows=joinRows('text',snapshot,[a,b]);
 assert.equal(rows[0].modelId,a.id);assert.equal(taskCost(rows[0],10000,2000),0.006);
 assert.equal(taskCost(rows[1],10000,2000),null);
 assert.equal(rows[2].modelId,b.id);
 assert.deepEqual(orderRows(rows,'','rated','cost',r=>taskCost(r,10000,2000)).map(x=>x.rank),[1,2]);
});
