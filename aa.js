const $=x=>document.getElementById(x),el=(t,s)=>{const n=document.createElement(t);if(s!=null)n.textContent=s;return n;};
const fmt=x=>x==null?'—':'$'+Number(x.toPrecision(3));
const nfmt=x=>x==null?'—':new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1}).format(x);
const knownIds={'gpt-6-2-sol':'openai/gpt-6.2-sol'};
const knownLinks={'openai/gpt-6.2-sol':'https://artificialanalysis.ai/models/gpt-6-2-sol/'};
let rows=[],page=1,live=false,pick=null;
const size=25;
const get=async url=>{const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw Error(String(r.status));return r.json();};
const score=r=>r.scores?.[$('metric').value]??null;
function choose(r){pick=r;render()}
function chart(items){
 const pts=items.filter(r=>r.cost>0&&score(r)!=null), plot=$('plot');plot.replaceChildren();
 if(!live||!pts.length){plot.append(el('p',live?'当前筛选没有同时具备能力分和成本的数据。':'公开预览不复制 AA 榜单。上方链接可直接查看 AA 官方实时评测。'));plot.firstChild.className='empty';return;}
 const width=innerWidth<620?360:760,height=255,l=42,b=37,right=16;
 const range=pts.map(x=>Math.log10(x.cost)),lo=Math.floor(Math.min(...range)),hi=Math.max(lo+1,Math.ceil(Math.max(...range)));
 const x=n=>l+(Math.log10(n)-lo)/(hi-lo)*(width-l-right),y=n=>height-b-n*(height-b-15)/100;
 const svg=(tag,attrs,label)=>{const v=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [key,val] of Object.entries(attrs))v.setAttribute(key,val);if(label!=null)v.textContent=label;return v;};
 const s=svg('svg',{viewBox:'0 0 '+width+' '+height,role:'group','aria-label':'AA 分数与每任务成本'});
 for(let i=0;i<=100;i+=25)s.append(svg('line',{x1:l,x2:width-right,y1:y(i),y2:y(i),class:'grid'}),svg('text',{x:l-8,y:y(i)+4,'text-anchor':'end'},i));
 const step=Math.max(1,Math.ceil((hi-lo)/5));
 for(let i=lo;i<=hi;i+=step){const t=x(10**i);s.append(svg('line',{x1:t,x2:t,y1:15,y2:height-b,class:'grid'}),svg('text',{x:t,y:height-b+16,'text-anchor':'middle'},fmt(10**i)));}
 s.append(svg('text',{x:width/2,y:height-2,'text-anchor':'middle'},'AA 每任务成本（美元，对数刻度）'));
 for(const r of pts){const d=svg('circle',{cx:x(r.cost),cy:y(score(r)),r:5,class:'dot'+(r===pick?' selected':''),role:'button','aria-label':r.name});d.append(svg('title',{},r.name+' · '+nfmt(score(r))));d.onclick=()=>choose(r);s.append(d);}
 plot.append(s);
}
function render(){
 const q=$('query').value.trim().toLowerCase(),key=$('sort').value, next=rows.filter(r=>[r.name,r.creator,r.openRouterId].join(' ').toLowerCase().includes(q));
 if(key==='score')next.sort((a,b)=>(score(b)??-1)-(score(a)??-1)||a.name.localeCompare(b.name));
 if(key==='cost')next.sort((a,b)=>(a.cost??Infinity)-(b.cost??Infinity)||a.name.localeCompare(b.name));
 const total=Math.max(1,Math.ceil(next.length/size));page=Math.min(page,total);
 $('counts').textContent=next.length+' / '+rows.length+' 条 · '+(live?'AA + 报价目录':'OpenRouter 价格快照');
 $('pages').textContent=page+' / '+total;$('prev').disabled=page<=1;$('next').disabled=page>=total;chart(next);
 const nodes=next.slice((page-1)*size,page*size).map(r=>{
  const t=el('tr');if(r===pick)t.className='selected';const n=el('td'),b=el('button',r.name);b.type='button';b.onclick=()=>choose(r);n.append(b,el('small',r.creator));
  if(knownLinks[r.openRouterId]){const link=el('a','AA 官方评测 ↗');link.href=knownLinks[r.openRouterId];const label=el('small');label.append(link);n.append(label);}
  const p=el('td',fmt(r.input)+' / '+fmt(r.output));if(r.input!=null||r.output!=null)p.append(el('small',r.priceSource));
  t.append(n,el('td',nfmt(score(r))),el('td',fmt(r.cost)),p);return t;
 });
 if(!nodes.length){const t=el('tr'),d=el('td','没有匹配模型');d.colSpan=4;d.className='empty';t.append(d);nodes.push(t);}
 $('rows').replaceChildren(...nodes);
 if(pick)$('selection').textContent=pick.name+' · AA '+nfmt(score(pick))+' 分 · 任务成本 '+fmt(pick.cost)+(pick.speed!=null?' · '+nfmt(pick.speed)+' Token/s':'');
}
for(const id of ['query','sort','metric'])$(id).oninput=()=>{page=1;pick=null;render()};
$('prev').onclick=()=>{page--;render()};$('next').onclick=()=>{page++;render()};
const [catalog,aa]=await Promise.allSettled([get('./models.json'),get('./api/aa-preview')]);
const local=new Map((catalog.value?.models??[]).filter(x=>x.category==='text').map(m=>[m.id,m]));
const used=new Set();
if(aa.status==='fulfilled'&&aa.value?.source==='Artificial Analysis'&&Array.isArray(aa.value.rows)&&aa.value.rows.length){
 live=true;
 rows=aa.value.rows.map(r=>{
  const id=r.openRouterId??knownIds[r.slug];
  const match=local.get(id);
  if(match){used.add(match.id);return {...r,openRouterId:id,input:match.input,output:match.output,priceSource:'OpenRouter'};}
  return {...r,priceSource:'AA 报价'};
 });
 $('state').textContent='Artificial Analysis 指数 v'+aa.value.version+' · '+aa.value.updated.slice(0,10)+' · 仅本机数据';
 $('metric').hidden=false;
}else $('state').textContent='还没接入获授权的 AA 数据。下方可先查价格，AA 评测请看原榜。';
for(const [id,r] of local)if(!used.has(id))rows.push({name:r.name,creator:r.provider,openRouterId:id,input:r.input,output:r.output,priceSource:'OpenRouter',created:r.created});
render();
