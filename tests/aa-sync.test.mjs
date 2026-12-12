import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchAA,normalize} from '../scripts/sync-aa.mjs';
const fixture=(i,name)=>({id:'fixture-'+i,slug:'fixture',name,evaluations:{artificial_analysis_intelligence_index:i+20},artificial_analysis_intelligence_index_cost:{cost_per_task:{total_cost:i}}});
const response=(p,total,rows,v=5)=>new Response(JSON.stringify({tier:'free',intelligence_index_version:v,pagination:{page:p,total_pages:total,has_more:p<total},data:rows}));
test('follows all AA pages, keeping reasoning efforts and separate cost',async()=>{
 const pages=[];
 const x=await fetchAA({key:'fixture',fetcher:async(u,o)=>{
  assert.equal(u.hostname,'artificialanalysis.ai');assert.equal(u.pathname,'/api/v2/language/models/free');assert.equal(o.headers['x-api-key'],'fixture');
  const p=Number(u.searchParams.get('page'));pages.push(p);
  return response(p,2,[fixture(p,'Fixture ('+(p===1?'Low':'Max')+')')]);
 }});
 assert.deepEqual(pages,[1,2]);assert.equal(x.rows[1].name,'Fixture (Max)');assert.equal(x.rows[1].scores.intelligence,22);assert.equal(x.rows[1].cost,2);
});
test('rejects partial, repeated and cross-version data',async()=>{
 const call=fetcher=>fetchAA({key:'fixture',fetcher});
 await assert.rejects(call(async()=>response(1,3,[fixture(1,'Test')])),/分页/);
 await assert.rejects(call(async(u)=>{const p=+u.searchParams.get('page');return response(p,2,[fixture(1,'Test')]);}),/重复型号/);
 await assert.rejects(call(async(u)=>{const p=+u.searchParams.get('page');return response(p,2,[fixture(p,'Test')],p+4);}),/版本/);
});
test('not measured stays null rather than zero',()=>{
 const row=normalize({id:'x',slug:'x',name:'Fixture'});
 assert.equal(row.scores.intelligence,null);assert.equal(row.cost,null);assert.equal(row.openRouterId,null);
});
