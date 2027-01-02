import {BOARDS,joinRows,orderRows,taskCost} from './studio-data.js';
import {buttonText,currency,loadRate,rateNote,toggleCurrency} from './currency.js';
let hasRate=false;
const $=id=>document.getElementById(id);
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n};
const svg=(tag,attr,txt)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attr))n.setAttribute(k,v);if(txt!=null)n.textContent=txt;return n};
const num=(n,d=1)=>n==null?'—':new Intl.NumberFormat('zh-CN',{maximumFractionDigits:d}).format(n);
const money=x=>x==null?'—':currency.sign+(x===0?'0':Number((x*currency.rate).toPrecision(4)));
const get=async(path)=>{const r=await fetch(path,{signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error(path);return r.json()};
const buttons=(target,entries,current,cb)=>{const active=document.activeElement,here=target.contains(active),key=active?.dataset?.key;
 target.replaceChildren(...entries.map(([id,name])=>{let b=el('button',null,name);b.type='button';b.dataset.key=id;b.setAttribute('aria-pressed',String(id===current));b.onclick=()=>cb(id);return b}));if(here&&key){[...target.children].find(b=>b.dataset.key===key)?.focus({preventScroll:true})}};
const source=(text,url)=>{const a=el('a',null,text);a.href=url;return a};
const rawHash=()=>location.hash.slice(1);
let task=Object.hasOwn(BOARDS,rawHash())?rawHash():'text', view='all', sort='rank', mode='cost', page=1;
let catalog={rows:[]},prices={},boards={},metrics={rows:{}},rows=[],picks=[],lastMessage='', dataIssue=false, layoutWidth=0;
const pageSize=24;
const cat=()=>BOARDS[task][3];
const size=id=>Math.min(1e7,Math.max(0,Number($(id).value)||0));
const cost=r=>taskCost(r,size('input-units'),size('output-units'));
const picked=r=>picks.includes(r.key);
const primary=r=>cat()==='text'?cost(r):cat()==='image'?r.image:cat()==='video'?r.video:r.unitPrice;
const valid=n=>Number.isFinite(n);
function quote(r){
 if(cat()==='text')return (r.input!=null||r.output!=null)?money(r.input)+' / '+money(r.output):'暂无报价';
 if(cat()==='video'&&r.video!=null)return (r.from?'起价 ':'')+money(r.video)+' / 秒';
 if(cat()==='image')return r.image!=null?money(r.image)+' / 张':r.imageOutput!=null?money(r.imageOutput)+' / 百万图像 Token':'暂无同口径报价';
 return r.unitPrice!=null?money(r.unitPrice)+' / '+r.unit:'暂无同口径报价';
}
function setTask(key,write=true){task=key;view='all';sort='rank';mode=cat()==='text'?'cost':'score';page=1;picks=[];lastMessage='';$('query').value='';if(write)history.replaceState(null,'','#'+task);reload();render()}
function reload(){rows=joinRows(task,boards[task],catalog.rows??[],prices,metrics.rows??{})}
function select(r,target){
 const old=picks.indexOf(r.key);
 if(old>=0){picks.splice(old,1);lastMessage=''}
 else if(picks.length<4){picks.push(r.key);lastMessage=''}
 else{lastMessage='最多对比四款，先移除一款再添加。';$('compare-note').textContent=lastMessage;return}
 render();
 if(target==='chart'&&old<0) $('compare-title').setAttribute('data-latest',r.name);
 if(target==='row')[...$('rows').querySelectorAll('button')].find(b=>b.dataset.row===r.key)?.focus({preventScroll:true});
}
const chartModes=()=>cat()==='text'?[['cost','能力 × 成本'],['score','能力分布'],...(rows.some(r=>valid(r.score)&&r.speed>0)?[['speed','能力 × 速度']]:[])]:[['score','能力分布']];
function renderHeader(){
 buttons($('tasks'),Object.entries(BOARDS).map(([k,v])=>[k,v[0]]),task,setTask);
 const count=rows.filter(r=>r.rank!=null).length,snap=boards[task],first=BOARDS[task];
 $('sources').replaceChildren(el('span','meta-point',first[1]),el('span',null,'候选配置 '+num(rows.length,0)+' 条 · 已评测 '+num(count,0)+' 条'));
 if(snap&&first[2]) $('sources').append(source('Arena '+snap.date+' ↗','https://arena.ai/leaderboard/'+first[2]));
 else if(first[2]) $('sources').append(el('span','status-error','评测暂不可用，目录仍可查看'));
 if(catalog.date) $('sources').append(source('OpenRouter 报价 '+catalog.date+' ↗','https://openrouter.ai/models'));
 if(!rows.some(r=>valid(r.speed))&&cat()==='text')$('sources').append(el('span',null,'暂无可比速度样本'));
 if(hasRate){const b=el('button','fx',buttonText());b.type='button';b.onclick=()=>{toggleCurrency();render()};$('sources').append(b);if(rateNote())$('sources').append(el('span',null,rateNote()))}
 if(dataIssue) $('sources').append(el('span','status-error','部分数据未加载'));
 $('budget').hidden=cat()!=='text';$('budget-label').textContent=num(size('input-units'),0)+' 输入 / '+num(size('output-units'),0)+' 输出';
 buttons($('chart-modes'),chartModes(),mode,id=>{mode=id;renderHeader();renderChart()});
 buttons($('views'),[['all','全部候选'],['rated','仅已评测']],view,id=>{view=id;page=1;render()});
 $('views').hidden=!first[2];
 const opts=cat()==='text'?[['rank','榜单优先'],['score','能力分'],['cost','低成本'],...(rows.some(r=>valid(r.speed))?[['speed','输出速度']]:[]),['new','新收录']]:[['rank','榜单优先'],['score','能力分'],['new','新收录']];
 const s=$('sort');if(s.dataset.task!==task){s.replaceChildren(...opts.map(([id,n])=>new Option(n,id)));s.dataset.task=task}s.value=sort;
}
function plotEmpty(msg){$('chart').replaceChildren(el('p','chart-empty',msg))}
function nice(lo,hi,maxTicks=4){const rough=(hi-lo)/Math.max(2,maxTicks);const scale=10**Math.floor(Math.log10(rough||1));const step=[1,2,2.5,5,10].map(x=>x*scale).find(x=>x>=rough)||scale;return {l:Math.floor(lo/step)*step,h:Math.ceil(hi/step)*step,step}}
function renderChart(){
 const rated=rows.filter(r=>valid(r.score)), choices=rows.filter(picked), area=$('chart');
 $('plot-note').textContent=mode==='cost'?'同一用途、同一用量，越靠左越省，越靠上得分越高。':mode==='speed'?'右侧输出更快，上方分数更高。速度只比较有公开路由样本的型号。':'同一任务内看分数和置信区间；区间重叠时，不必把小差距当成确定差距。';
 if(!rated.length){$('plot-note').textContent='当前用途没有可用的同口径评测。';plotEmpty('下方仍可搜索模型、比较已有的 API 报价。');return}
 if(mode==='score'){
  const sr=[...choices.filter(r=>valid(r.score)),...rated.filter(r=>!picked(r)).slice(0,11)].slice(0,Math.max(11,choices.length));
  const spread=sr.flatMap(r=>[r.score,r.lo,r.hi]).filter(valid);const d=nice(Math.min(...spread),Math.max(...spread),3);const a=el('div','ruler-list');
  const scale=el('div','ruler-scale');scale.append(el('span',null,num(d.l,0)+' 分'),el('span',null,'点：评分 · 线：置信区间'),el('span',null,num(d.h,0)+' 分'));a.append(scale);
  const x=v=>8+(v-d.l)*284/Math.max(1,d.h-d.l);
  for(const r of sr){
   const b=el('button','ruler');b.type='button';b.setAttribute('aria-pressed',String(picked(r)));b.onclick=()=>select(r,'chart');
   const s=svg('svg',{viewBox:'0 0 300 21',preserveAspectRatio:'none','aria-hidden':'true'});
   for(const px of [8,79,150,221,292])s.append(svg('line',{class:'gridline',x1:px,x2:px,y1:1,y2:20}));
   if(valid(r.lo)&&valid(r.hi))s.append(svg('line',{class:'interval',x1:x(r.lo),x2:x(r.hi),y1:11,y2:11}));
   s.append(svg('circle',{class:'dot'+(picked(r)?' hit':''),cx:x(r.score),cy:11,r:4.5}));
   b.append(el('span',null,r.name),s,el('span','value',num(r.score)));a.append(b);
  }
  area.replaceChildren(a);return;
 }
 const pos=mode==='speed'?r=>r.speed:cost;
 const pool=rated.filter(r=>valid(pos(r))&&pos(r)>0);
 const coverage=num(pool.length,0)+' / '+num(rated.length,0)+' 条已评分配置可上图';
 if(pool.length<2){plotEmpty(coverage+'。可比样本太少，可切换到「能力分布」。');return}
 const W=layoutWidth<580?356:780,H=layoutWidth<580?255:298,left=44,right=W-17,top=17,bottom=H-49;
 const rawXs=pool.map(r=>mode==='speed'?pos(r):Math.log10(pos(r))), rawYs=pool.map(r=>r.score);
 const xd=mode==='speed'?nice(Math.min(...rawXs),Math.max(...rawXs),4):{l:Math.floor(Math.min(...rawXs)),h:Math.ceil(Math.max(...rawXs)),step:1};
 const yd=nice(Math.min(...rawYs),Math.max(...rawYs),4);const root=svg('svg',{viewBox:'0 0 '+W+' '+H,role:'group','aria-label':mode==='speed'?'Arena 分与输出速度':'Arena 分与每任务估算成本'});
 const x=v=>left+(v-xd.l)*(right-left)/Math.max(1,xd.h-xd.l),y=v=>bottom-(v-yd.l)*(bottom-top)/Math.max(1,yd.h-yd.l);
 const xStep=mode==='speed'?xd.step:Math.max(1,Math.ceil((xd.h-xd.l)/(W<500?4:7)));
 for(let v=xd.l;v<=xd.h+xStep/1000;v+=xStep){const a=x(v);root.append(svg('line',{class:'gridline',x1:a,x2:a,y1:top,y2:bottom}),svg('text',{class:'svg-tick',x:a,y:bottom+16,'text-anchor':'middle'},mode==='speed'?num(v,0):money(10**v)))}
 for(let v=yd.l;v<=yd.h+yd.step/1000;v+=yd.step){const a=y(v);root.append(svg('line',{class:'gridline',x1:left,x2:right,y1:a,y2:a}),svg('text',{class:'svg-tick',x:left-7,y:a+4,'text-anchor':'end'},num(v,0)))}
 root.append(svg('path',{class:'axis',d:'M '+left+' '+top+' V '+bottom+' H '+right,fill:'none'}),svg('text',{class:'svg-label',x:left,y:10},'Arena 分'),svg('text',{class:'svg-label',x:(left+right)/2,y:H-7,'text-anchor':'middle'},mode==='speed'?'输出速度（Token/s）':'每任务估算成本（美元 · 对数）'));
 const points=[...pool.filter(r=>!picked(r)),...pool.filter(picked)];
 const byPrice=[...pool].sort((a,b)=>pos(a)-pos(b));
 const guides=new Map();
 if(!choices.length&&mode==='cost'&&byPrice.length>=9){
  const cuts=[0,Math.floor(byPrice.length/3),Math.floor(byPrice.length*2/3),byPrice.length];
  for(let i=0;i<3;i++){
   const r=byPrice.slice(cuts[i],cuts[i+1]).sort((a,b)=>b.score-a.score||pos(a)-pos(b))[0];
   guides.set(r.key,{r,i:i+1,label:['低价段','中价段','高价段'][i]});
  }
 }
 points.forEach(r=>{
  const px=x(mode==='speed'?pos(r):Math.log10(pos(r))), py=y(r.score);
  const guide=guides.get(r.key);
  const group=svg('g',{role:'button',tabindex:picked(r)||guide?0:-1,'aria-label':r.name+'，'+num(r.score)+' 分，'+(mode==='speed'?num(pos(r))+' Token/s':money(pos(r)))});
  group.append(svg('title',{},r.name+' · '+num(r.score)+' 分 · '+(mode==='speed'?num(pos(r))+' Token/s':money(pos(r))+(r.standardQuote?'（标准路由估算）':''))),svg('circle',{cx:px,cy:py,r:9,fill:'transparent'}),svg('circle',{class:'dot'+(picked(r)?' hit':''),cx:px,cy:py,r:picked(r)?5.5:4.1}));
  group.addEventListener('click',()=>select(r,'chart'));group.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(r,'chart')}});root.append(group);
  if(guide)group.append(svg('circle',{cx:px,cy:py,r:8,class:'guide-dot'}),svg('text',{x:px,y:py+3.1,'text-anchor':'middle',class:'guide-num','pointer-events':'none'},guide.i));
  if(picked(r))root.append(svg('text',{class:'point-label',x:px+(px>W*.7?-8:8),y:py-8,'text-anchor':px>W*.7?'end':'start','pointer-events':'none'},r.name.length>22?r.name.slice(0,21)+'…':r.name))
 });
 const legend=el('p','chart-key');legend.append(el('b',null,coverage),el('span',null,mode==='speed'?'没有可比路由速度的配置仍可在目录查看。点选可加入对比。':'缺少报价或估算为零的配置仍可在目录查看。点选可加入对比。'));
 const gs=el('div','guides');
 for(const {r,i,label} of guides.values()){
  const b=el('button','guide');b.type='button';b.onclick=()=>select(r,'chart');
  b.append(el('span','guide-n',i),el('span','guide-body',label+'最高分 · '+r.name),el('strong',null,num(r.score)+' 分'));
  gs.append(b);
 }
 area.replaceChildren(root,...(guides.size?[gs]:[]),legend);
}
function renderCompare(){
 const cs=picks.map(k=>rows.find(r=>r.key===k)).filter(Boolean);
 $('picked-count').textContent=cs.length+' / 4';$('clear').hidden=!cs.length;
 $('compare-note').textContent=lastMessage||(cs.length?'以第一款为基准。缺失的数据不计算差值。':'点图上的模型，或在下方目录勾选，最多对比四款。');
 if(!cs.length){$('selected').replaceChildren(el('p','compare-empty','先选两款，你就能看出分数、每次调用预算和实际可用的速度指标差在哪。'));return}
 const t=(x,fmt)=>valid(x)?fmt(x):'暂无数据';
 const diff=(x,b,f)=>!valid(x)||!valid(b)?null:Math.abs(x-b)<1e-10?'相同':(x>b?'+':'−')+f(Math.abs(x-b));
 $('selected').replaceChildren(...cs.map((r,i)=>{
  const c=el('article','card'+(i===0?' baseline':''));
  c.append(el('p','provider',(i===0?'基准 · ':'候选 '+(i+1)+' · ')+r.org),el('h3',null,r.name));
  const d=el('dl');
  const stat=(label,val,delta)=>{const dd=el('dd',null,val);if(delta)dd.append(el('span','delta',delta));d.append(el('dt',null,label),dd)};
  stat('同榜能力分',t(r.score,x=>num(x)),i?diff(r.score,cs[0].score,num):null);
  if(cat()==='text'){
   stat(r.standardQuote?'标准路由 / 任务':'估算 / 任务',t(cost(r),money),i?diff(cost(r),cost(cs[0]),money):null);
   stat('输出 Token/s',t(r.speed,num),i?diff(r.speed,cs[0].speed,num):null);
   stat('首 Token 秒',t(r.latency,num),i?diff(r.latency,cs[0].latency,num):null);
   if(r.speedProvider)stat('速度样本',r.speedProvider);
   if(r.standardQuote&&valid(cost(r)))stat('报价口径','不代表评测档位的实测费用');
  }else stat('API 报价',quote(r));
  stat('原榜名次',r.rank==null?'暂无评测':'#'+r.rank);
  c.append(d);
  if(i){const pin=el('button','quiet','设为基准');pin.onclick=()=>{picks=[r.key,...picks.filter(k=>k!==r.key)];render()};c.append(pin)}
  const rm=el('button','quiet','移除');rm.onclick=()=>select(r);c.append(rm);return c;
 }));
}
function renderList(){
 const items=orderRows(rows,$('query').value,view,sort,cost), n=Math.max(1,Math.ceil(items.length/pageSize));page=Math.min(page,n);
 $('count').textContent='符合条件 '+num(items.length,0)+' 条 · 未收录评测的模型仍可看报价';
 $('page').textContent=page+' / '+n;$('pager').hidden=n<=1;$('prev').disabled=page<=1;$('next').disabled=page>=n;
 const frag=items.slice((page-1)*pageSize,page*pageSize).map(r=>{
  const row=el('div','row item'), name=el('div','name',r.name), q=quote(r), a=el('div',r.score==null?'na':'arena',r.score==null?'未评测':num(r.score));
  name.append(el('small',null,r.org+(r.open?' · 开放权重':'')+(r.speechIO?' · '+r.speechIO:'')+(r.standardQuote&&valid(cost(r))?' · 标准路由报价':'')),el('small','quote-mini',cat()==='text'&&q!=='暂无报价'?q+' / 百万 Token':q));
  if(r.rank!=null)a.append(el('small',null,'#'+r.rank));
  const p=el('div','quote',q);if(cat()==='text'&&valid(cost(r)))p.append(el('small',null,'百万 Token · 估算 '+money(cost(r))+'/任务'));
  const add=el('button','pick',picked(r)?'✓':'+');add.type='button';add.dataset.row=r.key;add.setAttribute('aria-label',(picked(r)?'移除 ':'对比 ')+r.name);add.setAttribute('aria-pressed',String(picked(r)));add.onclick=()=>select(r,'row');
  row.append(name,a,p,add);return row;
 });
 $('rows').replaceChildren(...(frag.length?frag:[el('p','row-empty','没有匹配的型号。试试更短的名称或切回全部候选。')]));
}
function render(){renderHeader();renderChart();renderCompare();renderList()}
$('clear').onclick=()=>{picks=[];lastMessage='';render()};
$('query').oninput=()=>{page=1;renderList()};
$('sort').onchange=e=>{sort=e.target.value;page=1;renderList()};
for(const id of ['input-units','output-units'])$(id).oninput=()=>{renderHeader();renderChart();renderCompare();renderList()};
$('prev').onclick=()=>{page--;renderList();$('dir-title').scrollIntoView({block:'start'})};$('next').onclick=()=>{page++;renderList();$('dir-title').scrollIntoView({block:'start'})};
addEventListener('hashchange',()=>{const p=rawHash();if(Object.hasOwn(BOARDS,p)&&p!==task)setTask(p,false)});
new ResizeObserver(entries=>{const w=entries[0].contentRect.width;if((w<580)!==(layoutWidth<580)){layoutWidth=w;renderChart()}else layoutWidth=w}).observe($('chart'));
const names=Object.keys(BOARDS).filter(k=>BOARDS[k][2]);const result=await Promise.allSettled([get('./eval-data/catalog.json'),get('./models.json'),get('./eval-data/metrics.json'),...names.map(k=>get('./eval-data/'+k+'.json'))]);
catalog=result[0].value??{rows:[]};prices=result[1].value??{};metrics=result[2].value??{rows:{}};dataIssue=result[0].status!=='fulfilled'||result[1].status!=='fulfilled';
names.forEach((n,i)=>{boards[n]=result[i+3].value});
if(!catalog.rows?.length&&prices.models){catalog={date:(prices.checkedAt??prices.updated??'').slice(0,10),rows:prices.models.map(m=>({id:m.id,name:m.provider+': '+m.name,out:[m.category==='speech'?(m.kind==='stt'?'transcription':'speech'):m.category],in:[],input:m.input,output:m.output,created:m.created}))}}
hasRate=await loadRate();
setTask(task,false);
