const boards = {
 text:['文本对话','chat/text'],webdev:['网页开发','code/webdev'],vision:['图片理解','chat/vision'],
 text_to_image:['图片生成','image/text-to-image'],text_to_video:['视频生成','video']
};
const $=s=>document.getElementById(s), mk=(t,s)=>{const n=document.createElement(t);if(s!=null)n.textContent=s;return n};
const num=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1});
const usd=n=>n==null?'—':'$'+Number(n.toPrecision(3));
const round=n=>n==null?'—':num.format(n);
const json=async path=>{const r=await fetch(path);if(!r.ok)throw Error(String(r.status));return r.json()};
const norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
const effort=/\s*\((?:min|low|medium|high|xhigh|max|thinking|non-reasoning)\)$/i;
const publisher={google:'google',anthropic:'anthropic',openai:'openai',xai:'x-ai',deepseek:'deepseek',qwen:'qwen',alibaba:'qwen',mistral:'mistralai',mistralai:'mistralai',moonshotai:'moonshotai',zai:'z-ai',minimax:'minimax',xiaomi:'xiaomi',meta:'meta',tencent:'tencent'};
let prices=[],priceDate='',current='',date='',list=[],page=1,pick=null,seq=0,makeNav={};
const known=new Map();
const setPrices=data=>{
 prices=data.models??[];priceDate=(data.updated??'').slice(0,10);known.clear();
 for(const m of prices.filter(m=>m.category==='text'&&Number.isFinite(m.input)&&Number.isFinite(m.output))){
  const [p,slug]=m.id.split('/');
  for(const n of new Set([norm(m.name),norm(slug)])){
   const key=p+'/'+n;
   const old=known.get(key);
   if(old===undefined)known.set(key,m);else if(old?.id!==m.id)known.set(key,null);
  }
 }
};
const media=()=>current==='text_to_image'||current==='text_to_video';
const priceFor=(name,org)=>{
 const who=publisher[norm(org??'')];if(!who||media())return null;
 const m=known.get(who+'/'+norm(name.replace(effort,'')));
 return m ? .01*m.input+.002*m.output : null;
};
const dataRows=rows=>rows.map(([name,org,rank,score,low,high,votes,license],i)=>({i,name,org,rank,score,low,high,votes,license,cost:priceFor(name,org)}));
for(const [key,[label]] of Object.entries(boards)){
 const b=mk('button',label);b.type='button';b.onclick=()=>{if(current!==key){history.replaceState(null,'','#'+key);openBoard(key)}};$('boards').append(b);makeNav[key]=b;
}
const cache=new Map();
async function openBoard(key){
 const id=++seq;current=key;page=1;pick=null;list=[];date='';$('org').replaceChildren(new Option('全部厂商',''));$('q').value='';$('sort').value='rank';$('metric').value=media()?'votes':'cost';$('metric').options[0].disabled=media();
 for(const [k,b] of Object.entries(makeNav))b.setAttribute('aria-pressed',String(k===key));
 $('source').textContent='正在加载榜单…';
 render();
 try{
  if(!cache.has(key))cache.set(key,await json('./eval-data/'+key+'.json'));
  if(id!==seq)return;
  const data=cache.get(key);date=data.date;list=dataRows(data.rows);
  const u=mk('a','Arena 原榜');u.href='https://arena.ai/leaderboard/'+boards[key][1];
  $('source').replaceChildren('Arena 综合榜 · '+date+' · '+list.length+' 条配置 · ',u);
  for(const org of [...new Set(list.map(r=>r.org).filter(Boolean))].sort())$('org').append(new Option(org,org));
  render();
 }catch(e){if(id===seq)$('source').textContent='榜单暂不可用，请稍后刷新重试。'}
}
const ranks=(a,b)=>(a.rank??Infinity)-(b.rank??Infinity)||a.i-b.i;
function visible(){
 const q=$('q').value.trim().toLowerCase(),org=$('org').value,key=$('sort').value;
 const rows=list.filter(r=>(!org||r.org===org)&&(!q||(r.name+' '+r.org).toLowerCase().includes(q)));
 return rows.sort((a,b)=>key==='cost'?(a.cost??Infinity)-(b.cost??Infinity)||ranks(a,b):key==='votes'||key==='score'?(b[key]??-Infinity)-(a[key]??-Infinity)||ranks(a,b):ranks(a,b));
}
const svgNS='http://www.w3.org/2000/svg';
function svg(tag,attrs,txt){const n=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(txt!=null)n.textContent=txt;return n;}
function chart(rows){
 const cost=$('metric').value==='cost';const pts=rows.filter(r=>r.score!=null&&(cost?r.cost>0:r.votes>0));
 $('chart-title').textContent=cost?'能力与成本':'能力与投票数';
 $('chart-info').textContent=(cost?'固定用量估算，非实测账单 · ':'投票数表示样本量，不代表质量 · ')+pts.length+' / '+rows.length+' 条进入图表'+(cost&&priceDate?' · 报价 '+priceDate:'');
 const plot=$('plot');plot.replaceChildren();
 if(!pts.length){plot.append(mk('p',cost?'当前筛选没有可比报价，可切换到投票数。':'没有可用数据。'));plot.firstChild.className='empty';return}
 const small=innerWidth<=620,W=small?360:760,H=small?245:290,L=46,R=16,T=12,B=45;
 const val=r=>cost?r.cost:r.votes, logs=pts.map(r=>Math.log10(val(r))),yvals=pts.map(r=>r.score);
 let xmin=Math.floor(Math.min(...logs)),xmax=Math.ceil(Math.max(...logs));if(xmax===xmin)xmax++;
 let ymin=Math.floor(Math.min(...yvals)/100)*100,ymax=Math.ceil(Math.max(...yvals)/100)*100;if(ymax===ymin)ymax+=100;
 const x=v=>L+(Math.log10(v)-xmin)/(xmax-xmin)*(W-L-R), y=v=>H-B-(v-ymin)/(ymax-ymin)*(H-T-B);
 const root=svg('svg',{viewBox:'0 0 '+W+' '+H,role:'group','aria-label':'横轴为'+(cost?'美元估算成本':'投票数')+'，纵轴为 Arena 分'});
 for(let i=0;i<=4;i++){const v=ymin+i*(ymax-ymin)/4,j=y(v);root.append(svg('line',{x1:L,x2:W-R,y1:j,y2:j,class:'grid'}),svg('text',{x:L-7,y:j+4,'text-anchor':'end'},Math.round(v)));}
 const step=small?Math.max(1,Math.ceil((xmax-xmin)/4)):Math.max(1,Math.ceil((xmax-xmin)/7));
 for(let n=xmin;n<=xmax;n+=step){const v=10**n,j=x(v);root.append(svg('line',{x1:j,x2:j,y1:T,y2:H-B,class:'grid'}),svg('text',{x:j,y:H-B+18,'text-anchor':'middle'},cost?usd(v):num.format(v)));}
 root.append(svg('text',{x:(L+W-R)/2,y:H-3,'text-anchor':'middle'},cost?'估算调用成本（美元，对数刻度）':'投票数（对数刻度）'));
 let best=-Infinity;const frontier=cost?[...pts].sort((a,b)=>val(a)-val(b)||b.score-a.score).filter(r=>{if(r.score<=best)return false;best=r.score;return true}):[];
 if(frontier.length>1)root.append(svg('polyline',{points:frontier.map(r=>x(val(r))+','+y(r.score)).join(' '),class:'front'}));
 for(const r of [...pts.filter(v=>v!==pick),...pts.filter(v=>v===pick)]){
  const dot=svg('circle',{cx:x(val(r)),cy:y(r.score),r:small?4.7:4.3,class:'dot'+(r===pick?' selected':''),role:'button','aria-label':r.name,tabindex:-1});
  dot.append(svg('title',{},r.name+' · '+round(r.score)+' 分 · '+(cost?usd(r.cost):round(r.votes)+' 票')));
  dot.addEventListener('click',()=>select(r,true));root.append(dot);
 }
 plot.append(root);
}
const pageSize=25;
function select(r,scroll){
 pick=r;const i=visible().indexOf(r);if(i>=0)page=Math.floor(i/pageSize)+1;render();
 if(scroll)$('selection').scrollIntoView({block:'nearest',behavior:'smooth'});
}
function render(){
 const rows=visible(), total=Math.max(1,Math.ceil(rows.length/pageSize));page=Math.min(page,total);
 $('count').textContent='显示 '+rows.length+' / '+list.length+' 条配置'+(media()?'':' · 未匹配报价仍保留');
 $('pages').textContent=page+' / '+total;$('prev').disabled=page<=1;$('next').disabled=page>=total;
 $('costcol').classList.toggle('hidden',media());$('sort').options[2].disabled=media();
 $('selection').textContent=pick?pick.name+' · '+round(pick.score)+' 分 · 区间 '+round(pick.low)+'–'+round(pick.high)+' · '+round(pick.votes)+' 票'+(pick.cost!=null?' · 估算 '+usd(pick.cost):''):'点图上的模型，查看分数、区间和成本。';
 const tr=rows.slice((page-1)*pageSize,page*pageSize).map(r=>{
  const t=mk('tr');t.classList.toggle('selected',r===pick);const n=mk('td'),b=mk('button',r.name);b.type='button';b.onclick=()=>select(r,false);n.append(b,mk('small',r.org));
  const ci=mk('td',round(r.low)+'–'+round(r.high)),v=mk('td',round(r.votes));ci.className=v.className='wide';
  t.append(mk('td',r.rank==null?'—':'#'+r.rank),n,mk('td',round(r.score)),ci,v);if(!media())t.append(mk('td',usd(r.cost)));return t;
 });
 if(!tr.length){const t=mk('tr'),c=mk('td',date?'没有匹配的模型。':'等待榜单数据…');c.colSpan=6;c.className='empty';t.append(c);tr.push(t);}
 $('rows').replaceChildren(...tr);chart(rows);
}
for(const k of ['q','org','sort'])$(k).oninput=()=>{page=1;pick=null;render()};$('metric').onchange=render;$('prev').onclick=()=>{page--;render()};$('next').onclick=()=>{page++;render()};window.addEventListener('resize',()=>chart(visible()));
const start=()=>Object.hasOwn(boards,location.hash.slice(1))?location.hash.slice(1):'text';
window.addEventListener('hashchange',()=>{if(start()!==current)openBoard(start())});
openBoard(start());
json('./models.json').then(data=>{setPrices(data);if(list.length){const i=pick?.i;list=list.map(r=>({...r,cost:priceFor(r.name,r.org)}));pick=list.find(r=>r.i===i)??null;render()}}).catch(()=>{});
