'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const {randomBytes,randomInt} = require('node:crypto');
const rooms = new Map();
const COLORS = ['#2563eb','#e11d48','#059669','#9333ea','#c2410c','#0e7490','#a16207','#475569'];
const TTL = 6 * 60 * 60 * 1000;
const files = {'/':['index.html','text/html; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8'],'/style.css':['style.css','text/css; charset=utf-8']};
function fail(status,message){throw Object.assign(new Error(message),{status});}
function touch(room){room.updated=Date.now();room.rev++;}
function player(seat){return {token:randomBytes(24).toString('hex'),color:COLORS[0],name:`Player ${seat+1}`};}
function view(room,seat){return {code:room.code,seat,phase:room.phase,rows:room.rows,cols:room.cols,players:room.players.map(p=>p?{color:p.color,name:p.name}:null),turn:room.turn,edges:room.edges,lastMove:room.lastMove,boxes:room.boxes,scores:room.scores,wins:room.wins,draws:room.draws,round:room.round,rev:room.rev};}
function join(code,token){
  if (!/^\d{4}$/.test(code||'')) fail(400,'Enter exactly four digits.');
  let r=rooms.get(code);
  if(r && token){const seat=r.players.findIndex(p=>p?.token===token);if(seat>=0)return {...view(r,seat),token};}
  if(!r){if(rooms.size>=10000)fail(503,'Too many rooms. Try later.');r={code,players:[null,null],phase:'lobby',rows:4,cols:4,turn:0,edges:{},lastMove:null,boxes:{},scores:[0,0],wins:[0,0],draws:0,round:0,rev:0,updated:Date.now()};rooms.set(code,r);}
  const seat=r.players.indexOf(null);if(seat<0)fail(409,'That room is full. Try another code.');
  const p=player(seat);p.color=COLORS.find(c=>!r.players.some(other=>other?.color===c));r.players[seat]=p;touch(r);return {...view(r,seat),token:p.token};
}
function auth(code,token){const r=rooms.get(code);if(!r)fail(404,'Room expired or closed. Join again.');const seat=r.players.findIndex(p=>p?.token===token && !!token);if(seat<0)fail(403,'Your session has ended. Join again.');return [r,seat];}
function reset(r){r.phase='lobby';r.turn=0;r.edges={};r.lastMove=null;r.boxes={};r.scores=[0,0];}
function act(r,s,b){
  const {action}=b;
  if(action==='leave'){r.players[s]=null;reset(r);r.wins=[0,0];r.draws=0;r.round=0;if(!r.players.some(Boolean))rooms.delete(r.code);else touch(r);return {left:true};}
  if(action==='lobby'){if(r.phase!=='done')fail(409,'Finish the game first.');reset(r);}
  else if(action==='name'){
    if(typeof b.name!=='string')fail(400,'Enter a display name.');const name=b.name.trim();if(!name||name.length>20||/[\u0000-\u001f\u007f]/.test(name))fail(400,'Use a display name of 1 to 20 characters.');r.players[s].name=name;
  }else if(action==='size'){
    if(r.phase!=='lobby')fail(409,'Board size is locked during play.');
    if(!Number.isInteger(b.rows)||!Number.isInteger(b.cols)||b.rows<2||b.rows>8||b.cols<2||b.cols>8)fail(400,'Choose 2 to 8 rows and columns.');r.rows=b.rows;r.cols=b.cols;
  }else if(action==='color'){
    if(r.phase!=='lobby')fail(409,'Colors are locked during play.');
    if(!COLORS.includes(b.color))fail(400,'Invalid color.');if(r.players[1-s]?.color===b.color)fail(409,'That color is already taken.');r.players[s].color=b.color;
  }else if(action==='start'){
    if(r.phase!=='lobby'||!r.players.every(Boolean))fail(409,'Both players must be in the lobby.');r.phase='play';r.round++;r.turn=randomInt(2);r.edges={};r.lastMove=null;r.boxes={};r.scores=[0,0];
  }else if(action==='move'){
    if(r.phase!=='play'||r.turn!==s)fail(409,'It is not your turn.');
    const {dir,row,col}=b;if(!Number.isInteger(row)||!Number.isInteger(col)||row<0||col<0||!(dir==='h'?row<=r.rows&&col<r.cols:dir==='v'?row<r.rows&&col<=r.cols:false))fail(400,'Invalid line.');
    const key=`${dir}:${row}:${col}`;if(Object.hasOwn(r.edges,key))fail(409,'That line is already drawn.');r.edges[key]=s;r.lastMove=key;
    const candidates=dir==='h'?[[row-1,col],[row,col]]:[[row,col-1],[row,col]];let earned=0;
    for(const [y,x] of candidates){if(y<0||y>=r.rows||x<0||x>=r.cols)continue;const k=`${y}:${x}`;if(Object.hasOwn(r.boxes,k))continue;if([`h:${y}:${x}`,`h:${y+1}:${x}`,`v:${y}:${x}`,`v:${y}:${x+1}`].every(e=>Object.hasOwn(r.edges,e))){r.boxes[k]=s;r.scores[s]++;earned++;}}
    if(r.scores[0]+r.scores[1]===r.rows*r.cols){r.phase='done';if(r.scores[0]===r.scores[1])r.draws++;else r.wins[r.scores[0]>r.scores[1]?0:1]++;}else if(!earned)r.turn=1-s;
  }else fail(400,'Unknown action.');touch(r);return view(r,s);
}
async function body(req){let data='';for await(const chunk of req){data+=chunk;if(data.length>8192)fail(413,'Request too large.');}try{return JSON.parse(data||'{}');}catch{fail(400,'Invalid request.');}}
function json(res,status,obj){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(obj));}
const server=http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost');const p=url.pathname;
  if(req.method==='GET'&&files[p]){const [file,type]=files[p];res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});return res.end(fs.readFileSync(path.join(__dirname,'public',file)));}
  if(req.method==='GET'&&p==='/health')return json(res,200,{ok:true});
  if(req.method==='POST'&&p==='/api/join'){const b=await body(req);return json(res,200,join(b.code,b.token));}
  if(req.method==='POST'&&p==='/api/new'){const b=await body(req);if(rooms.size>=10000)fail(503,'No rooms available.');let code;do{code=String(randomInt(10000)).padStart(4,'0');}while(rooms.has(code));return json(res,200,join(code,b.token));}
  if(req.method==='POST'&&(p==='/api/state'||p==='/api/action')){const b=await body(req);const [r,s]=auth(b.code,b.token);r.updated=Date.now();return json(res,200,p.endsWith('/state')?view(r,s):act(r,s,b));}
  json(res,404,{error:'Not found'});
 }catch(e){if(!e.status)console.error(e);if(!res.headersSent)json(res,e.status||500,{error:e.status?e.message:'Something went wrong.'});else res.end();}
});
setInterval(()=>{const now=Date.now();for(const [code,r] of rooms)if(now-r.updated>TTL)rooms.delete(code);},60000).unref();
if(require.main===module)server.listen(process.env.PORT||3000,'0.0.0.0',()=>console.log(`Dots & Boxes listening on port ${process.env.PORT||3000}`));
module.exports=server;
