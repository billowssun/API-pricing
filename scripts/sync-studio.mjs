import { readFile, writeFile, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { joinRows } from '../studio-data.js';
const folder=new URL('../eval-data/',import.meta.url);
const load=async url=>JSON.parse(await readFile(url,'utf8'));
const sync=async(name,value)=>{
 const f=fileURLToPath(new URL(name,folder)),old=await load(f).catch(()=>null);
 if(JSON.stringify(old?.rows)===JSON.stringify(value.rows))return;
 await writeFile(f+'.tmp', JSON.stringify(value)+'\n');await rename(f+'.tmp',f);
};
const price=(p)=>p==null||p===''||!Number.isFinite(Number(p))||Number(p)<0?null:Number((Number(p)*1e6).toPrecision(9));
const api='https://openrouter.ai/api/v1';
const remote=async u=>{const r=await fetch(u,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('OpenRouter '+r.status);return r.json()};
let raw;
if(process.env.STUDIO_CATALOG_FILE)raw=await load(process.env.STUDIO_CATALOG_FILE);
else {
 let offset=0, target=Infinity;const data=[];
 do{
  const p=await remote(api+'/models?output_modalities=all&limit=200&offset='+offset);
  if(!Array.isArray(p.data)||!p.data.length)throw Error('Empty catalog page');
  data.push(...p.data);offset+=p.data.length;
  if(Number.isFinite(p.total_count))target=p.total_count;
  else if(!p.links?.next)target=data.length;
 }while(offset<target&&offset<10000);
 raw={data,total_count:target};
}
if(!Array.isArray(raw.data)||raw.data.length<200||raw.links?.next||typeof raw.total_count==='number'&&raw.total_count!==raw.data.length)throw Error('Incomplete catalog');
const ids=new Set();
const records=raw.data.map(m=>{
 if(typeof m.id!=='string'||typeof m.name!=='string'||ids.has(m.id))throw Error('Invalid or duplicate model ID');
 ids.add(m.id);
 return {id:m.id,name:m.name,out:m.architecture?.output_modalities??[],in:m.architecture?.input_modalities??[],
  created:m.created??0,open:m.is_open_weight===true,input:price(m.pricing?.prompt),output:price(m.pricing?.completion),
  imageOutput:price(m.pricing?.image_output??m.pricing?.image_token)};
}).sort((a,b)=>a.id.localeCompare(b.id));
const prior=await load(new URL('catalog.json',folder)).catch(()=>null);
if(prior&&records.length<prior.rows.length*.85)throw Error('Unexpected catalog shrink');
const date=(process.env.STUDIO_DATE??new Date().toISOString()).slice(0,10);
await sync('catalog.json',{date,rows:records});
const probe=new Set();
for(const task of ['text','agent','coding','webdev','vision']){
 const snap=await load(new URL(task+'.json',folder));
 for(const r of joinRows(task,snap,records)) if(r.rank&&r.rank<=45&&r.modelId)probe.add(r.modelId);
}
const speed={};
const ok=x=>typeof x==='number'&&Number.isFinite(x)&&x>0;
const idsToProbe=[...probe].slice(0,36);
for(let i=0;i<idsToProbe.length;i+=8)await Promise.allSettled(idsToProbe.slice(i,i+8).map(async id=>{
 const url=api+'/models/'+id.split('/').map(encodeURIComponent).join('/')+'/endpoints';
 const endpoints=(await remote(url)).data?.endpoints;
 if(!Array.isArray(endpoints))return;
 const measured=endpoints.filter(x=>ok(x.latency_last_30m?.p50)&&ok(x.throughput_last_30m?.p50)).sort((a,b)=>a.throughput_last_30m.p50-b.throughput_last_30m.p50);
 if(!measured.length)return;
 const m=measured[Math.floor((measured.length-1)/2)];
 speed[id]={l:m.latency_last_30m.p50,s:m.throughput_last_30m.p50,p:m.provider_name};
}));
await sync('metrics.json',{date,rows:Object.fromEntries(Object.entries(speed).sort(([a],[b])=>a.localeCompare(b)))});
console.log('OpenRouter catalog:',records.length,'; exact route snapshots:',Object.keys(speed).length);
