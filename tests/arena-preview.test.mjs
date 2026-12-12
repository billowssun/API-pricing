import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('all five Arena snapshots have dates, unique configurations/ranks and valid confidence bands',()=>{
 for(const [name,min] of [['text',200],['webdev',80],['vision',80],['text_to_image',25],['text_to_video',20]]){
  const {date,rows}=JSON.parse(readFileSync(new URL('../eval-data/'+name+'.json',import.meta.url)));
  assert.match(date,/^\d{4}-\d\d-\d\d$/);
  assert.ok(rows.length>=min);
  assert.equal(new Set(rows.map(([n,o,r])=>[n,o,r].join('|'))).size,rows.length);
  for(const r of rows) if(r[3]!=null&&r[4]!=null&&r[5]!=null) assert.ok(r[4]<=r[3]&&r[3]<=r[5]);
 }
});
