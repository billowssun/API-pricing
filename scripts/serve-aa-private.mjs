import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {defaultSnapshot,safeSnapshot} from './sync-aa.mjs';
const root=new URL('../',import.meta.url);
const assets=new Map([['/','benchmarks.html'],['/benchmarks.html','benchmarks.html'],['/aa.js','aa.js'],['/benchmarks.css','benchmarks.css'],['/models.json','models.json']]);
const types={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json'};
const port=Number(process.env.PORT)||8765;
const host='127.0.0.1:'+port;
const snapshot=await safeSnapshot(process.env.AA_PRIVATE_SNAPSHOT??defaultSnapshot);
http.createServer(async(req,res)=>{
 if(req.method!=='GET'||req.headers.host!==host||req.headers['sec-fetch-site']==='cross-site')return res.writeHead(403).end();
 const url=new URL(req.url,'http://'+host);
 const pathname=url.pathname,isAA=pathname==='/api/aa-preview';
 const target=isAA?snapshot:assets.has(pathname)?fileURLToPath(new URL(assets.get(pathname),root)):null;
 if(!target)return res.writeHead(404).end();
 try{
  const data=await readFile(target);
  res.writeHead(200,{'Content-Type':types[target.split('.').at(-1)]+'; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}).end(data);
 }catch{res.writeHead(404).end();}
}).listen(port,'127.0.0.1',()=>console.log('仅本机可访问：http://'+host));
