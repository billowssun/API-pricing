export const PROVIDERS={openai:'OpenAI',anthropic:'Anthropic',google:'Google',alibaba:'阿里通义',qwen:'阿里通义',moonshot:'Kimi',moonshotai:'Kimi',zai:'智谱', 'z-ai':'智谱',minimax:'MiniMax',deepseek:'DeepSeek',meta:'Meta', 'meta-llama':'Meta',tencent:'腾讯',bytedance:'字节跳动','bytedance-seed':'字节跳动',microsoft:'Microsoft','black-forest-labs':'Black Forest Labs'};
export const BOARDS={
 text:['文本对话','通用问答、写作与对话','chat/text','text'],
 agent:['Agent 任务','现实任务中的完成与交互体验','agent','text'],
 coding:['工程编程','Agent 编程专项，不等同于网页生成','agent/code','text'],
 webdev:['网页开发','按需求生成可交互网页','code/webdev','text'],
 vision:['图像理解','看图、理解并作答','chat/vision','text'],
 text_to_image:['图像生成','用文字生成图像','image/text-to-image','image'],
 text_to_video:['视频生成','用文字生成视频','video/text-to-video','video'],
 speech:['语音目录','语音合成与识别报价，暂无同口径评测',null,'speech'],
};
const aliases={alibaba:'qwen',moonshot:'moonshotai',zai:'z-ai',meta:'meta-llama',xai:'x-ai',bfl:'black-forest-labs',kling:'kwaivgi',recraftai:'recraft', 'google-deepmind':'google'};
const provider=k=>aliases[k]??k;
const norm=s=>String(s??'').toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu,'');
const plain=s=>String(s).replace(/^[^:]+:\s+(?=\S)/,'');
const base=s=>String(s).replace(/\s+\((?:(?:max|xhigh|high|medium|med|low|minimal|persistent|non[- ]reasoning|reasoning|thinking|no[- ]thinking)(?:\s+with\s+fallback)?)\)\s*$/i,'');
// OpenRouter's full-date URL identifies the same October 17 snapshot as its short API ID.
// https://openrouter.ai/deepseek/deepseek-v4.1-flash-20261017
const verifiedAliases=new Map([
 ['deepseek|deepseekv41flash20261017','deepseek/deepseek-v4.1-flash-1017'],
]);
export const amount=v=>Number.isFinite(v)&&v>=0?v:null;
function modelAliases(m){
 const p=m.id.split('/')[0], short=m.id.split('/').slice(1).join('/');
 if(m.id.includes(':')||m.id.startsWith('~')) return [];
 return [...new Set([norm(plain(m.name)),norm(short)])].map(n=>provider(p)+'|'+n);
}
export function joinRows(board,snapshot,catalog,priceSnapshot={},metrics={}){
 const [, , ,cat]=BOARDS[board];
 const compatible=m=>cat==='speech'?m.out.some(v=>v==='speech'||v==='transcription'||v==='audio'):
 cat==='text'?m.out.includes('text')&&(board!=='vision'||m.in?.includes('image')):m.out.includes(cat);
 const prices=new Map((priceSnapshot.models??[]).map(m=>[m.category+'|'+m.id,m]));
 const list=catalog.filter(compatible);
 const match=new Map();
 for(const m of list)for(const k of modelAliases(m))match.set(k,match.has(k)?null:m);
 const byId=new Map(list.map(m=>[m.id,m]));
 const used=new Set();
 function catalogFields(m){
  const p=prices.get(cat+'|'+m.id);
  return {modelId:m.id, input:cat==='text'?amount(m.input):null,output:cat==='text'?amount(m.output):null,
   image:cat==='image'?amount(p?.perImage):null,imageOutput:cat==='image'?amount(m.imageOutput??p?.imageOutput):null,
   video:cat==='video'?amount(p?.perSecond):null,from:p?.from===true,unit:cat==='speech'?p?.unit:null,
   unitPrice:cat==='speech'?amount(p?.unitPrice):null,
   speechIO:cat==='speech'&&m.out.includes('speech')?'语音合成':cat==='speech'?'语音识别':null,
   latency:cat==='text'?amount(metrics[m.id]?.l):null, speed:cat==='text'?amount(metrics[m.id]?.s):null, speedProvider:metrics[m.id]?.p??null, open:m.open===true};
 }
 const results=[];
 for(const [n,o,r,s,lo,hi,v,license] of snapshot?.rows??[]){
  const key=provider(o)+'|'+norm(base(n));
  const knownAlias=verifiedAliases.get(key);
  // Verified aliases point only to the standard, unqualified catalog listing.
  const m=knownAlias?byId.get(knownAlias):match.get(provider(o)+'|'+norm(n))||match.get(key);
  const fields=m?catalogFields(m):{};
  if(m&&knownAlias){
   fields.standardQuote=true;
   // A standard API route isn't the source of measurements for this Arena configuration.
   Object.assign(fields,{latency:null,speed:null,speedProvider:null});
  }
  if(m)used.add(m.id);
  results.push({key:'a:'+o+':'+r+':'+n,name:n,org:PROVIDERS[o]??o,rank:r,score:s,lo,hi,votes:v,license,...fields});
 }
 for(const m of list)if(!used.has(m.id)){
  const o=m.id.split('/')[0];
  results.push({key:'c:'+m.id,name:plain(m.name),org:PROVIDERS[o]??o,created:m.created,...catalogFields(m)});
 }
 return results;
}
export function taskCost(row,input,output){return amount(row.input)==null||amount(row.output)==null?null:(row.input*input+row.output*output)/1e6}
export function orderRows(rows,query,view,sort,cost){
 const q=query.toLowerCase().trim().split(/\s+/).filter(Boolean);
 const field=sort==='score'?r=>r.score:sort==='speed'?r=>r.speed:sort==='cost'?cost:sort==='new'?r=>r.created:r=>r.rank;
 const sign=['score','speed','new'].includes(sort)?-1:1;
 return rows.filter(r=>(view!=='rated'||r.rank!=null)&&q.every(x=>[r.name,r.org,r.modelId].join(' ').toLowerCase().includes(x)))
 .sort((a,b)=>{const v=field(a),w=field(b);return (v==null?w==null?0:1:w==null?-1:(v-w)*sign)||(a.rank??Infinity)-(b.rank??Infinity)||a.name.localeCompare(b.name)});
}
