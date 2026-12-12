import {mkdir,readFile,rename,writeFile,unlink,realpath} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {homedir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const origin='https://artificialanalysis.ai/api/v2/language/models';
const finite=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0 ? x : null;
const repo=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
export const defaultSnapshot=path.join(homedir(),'.local','share','api-pricing','aa-private.json');

export function normalize(row){
 const {id,slug,name}=row??{};
 if(!id||typeof name!=='string'||!name.trim()||!slug)throw Error('AA 返回了缺少型号标识的记录');
 const e=row.evaluations??{},p=row.pricing??{},v=row.performance_v3??{};
 return {
  id:String(id),slug:String(slug),name,creator:row.model_creator?.name??'',
  openRouterId:typeof row.openrouter_api_id==='string'?row.openrouter_api_id:null,
  scores:Object.fromEntries(['intelligence','coding','agentic','engineering','economics','legal','healthcare_and_medical','finance_and_accounting','strategy_and_ops'].map(k=>[k,finite(e['artificial_analysis_'+k+'_index'])])),
  cost:finite(row.artificial_analysis_intelligence_index_cost?.cost_per_task?.total_cost),
  firstAnswer:finite(v.mean_time_to_first_answer_token_seconds),speed:finite(v.mean_output_tokens_per_second),
  input:finite(p.price_1m_input_tokens),output:finite(p.price_1m_output_tokens)
 };
}
export async function fetchAA({key,tier='free',fetcher=fetch}){
 if(!key)throw Error('需先设置 AA_API_KEY（不要把密钥写进仓库）');
 if(!['free','pro','commercial'].includes(tier))throw Error('不识别的 AA 套餐');
 const rows=[],seen=new Set();let version,pages,actualTier;
 for(let page=1;page<=100;page++){
  const url=new URL(origin+(tier==='free'?'/free':''));
  url.searchParams.set('page',String(page));
  const res=await fetcher(url,{headers:{'x-api-key':key,accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(20000)});
  if(!res.ok)throw Error('AA API 请求失败：HTTP '+res.status+'（旧快照保留）');
  const data=await res.json(),p=data.pagination;
  if(!Array.isArray(data.data)||!data.data.length||p?.page!==page||!Number.isInteger(p.total_pages)||p.total_pages<page||p.total_pages>100||p.has_more!==(p.total_pages>page))throw Error('AA 分页数据不完整');
  if(page===1){version=data.intelligence_index_version;pages=p.total_pages;actualTier=data.tier;}
  if(!Number.isFinite(version)||version!==data.intelligence_index_version||pages!==p.total_pages||actualTier!==data.tier)throw Error('本次分页的版本或覆盖范围不一致');
  for(const record of data.data){
   const row=normalize(record),k=JSON.stringify([row.id,row.slug,row.name]);
   if(seen.has(k))throw Error('AA 分页出现重复型号档位');
   seen.add(k);rows.push(row);
  }
  if(!p.has_more)return {source:'Artificial Analysis',version,tier:actualTier,updated:new Date().toISOString(),rows};
 }
 throw Error('AA 分页超出上限');
}
export async function safeSnapshot(p){
 const target=path.resolve(p);
 if(target===repo||target.startsWith(repo+path.sep))throw Error('AA 数据只保存在仓库之外');
 const parent=await realpath(path.dirname(target));
 if(parent===repo||parent.startsWith(repo+path.sep))throw Error('AA 数据不能通过链接写回仓库');
 return target;
}
async function main(){
 if(!process.env.AA_API_KEY)throw Error('需先设置 AA_API_KEY（不要把密钥写进仓库）');
 const target=path.resolve(process.env.AA_PRIVATE_SNAPSHOT??defaultSnapshot);
 if(target===repo||target.startsWith(repo+path.sep))throw Error('AA 数据只保存在仓库之外');
 await mkdir(path.dirname(target),{recursive:true,mode:0o700});
 await safeSnapshot(target);
 let old=null;
 try{old=JSON.parse(await readFile(target,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
 const snapshot=await fetchAA({key:process.env.AA_API_KEY,tier:process.env.AA_API_TIER??'free'});
 if(snapshot.rows.length<10&&!old)throw Error('AA 回传型号过少，未写入');
 if(old&&snapshot.rows.length<old.rows.length*0.7)throw Error('AA 回传数量骤降，保留旧快照');
 const tmp=path.join(path.dirname(target),'.aa-'+randomUUID()+'.tmp');
 try{await writeFile(tmp,JSON.stringify(snapshot),{mode:0o600,flag:'wx'});await rename(tmp,target);}
 finally{await unlink(tmp).catch(()=>{});}
 console.log('AA 私用快照已更新：'+snapshot.rows.length+' 条型号配置。未上传到网站。');
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error(e.message);process.exitCode=1});
