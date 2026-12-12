import test from 'node:test';
import assert from 'node:assert/strict';
import {BOARDS,benchmarkRows} from '../benchmarks-data.js';
const models = [
  {id:'google/gemini-4-carbon',category:'text',provider:'Google',input:4,output:20},
  {id:'google/gemini-4-neon',category:'text',provider:'Google',input:3,output:15},
  {id:'anthropic/claude-fable-5.3',category:'text',input:1,output:2},
  {id:'qwen/qwen4-max',category:'image',input:0,output:0},
];
test('ranks and benchmark configurations are preserved', () => {
  assert.deepEqual(benchmarkRows(BOARDS.text,models).slice(0,3).map(m=>m.rank),[1,2,3]);
  assert.equal(benchmarkRows(BOARDS.webdev,models,'claude opus')[0].config,'Max');
});
test('prices require matching exact text model and unknown values sort last', () => {
  const rows = benchmarkRows(BOARDS.webdev,models,'','input');
  assert.deepEqual(rows.slice(0,2).map(m=>m.input),[3,4]);
  assert.equal(rows.find(m=>m.name==='Claude Fable 5.2').input,null);
  assert.equal(rows.find(m=>m.name==='Qwen4 Max').input,null);
});
test('search supports provider names and empty results', () => {
  assert.equal(benchmarkRows(BOARDS.vision,models,'not-a-model').length,0);
  assert.ok(benchmarkRows(BOARDS.text,models,'GOOGLE').length > 0);
});
