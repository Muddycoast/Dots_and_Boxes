const {test}=require('node:test');const assert=require('node:assert/strict');const server=require('./server');
test('two-player room, settings, turns, box scoring and rematch',async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}`;
 const post=async(p,b,status=200)=>{const r=await fetch(base+'/api/'+p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});assert.equal(r.status,status);return r.json();};
 try{
  assert.equal((await fetch(base)).status,200);assert.equal((await fetch(base+'/app.js')).status,200);
  const a=await post('join',{code:'0427'}),b=await post('join',{code:'0427'});assert.equal(a.seat,0);assert.equal(b.seat,1);assert.equal(b.players.filter(Boolean).length,2);await post('join',{code:'0427'},409);
  const creds=[a,b].map(({code,token})=>({code,token}));const act=(s,action,extra={},status=200)=>post('action',{...creds[s],action,...extra},status);
  await act(0,'name',{name:'Muddy'});await act(1,'name',{name:'Friend'});await act(0,'name',{name:'   '},400);await act(1,'name',{name:'x'.repeat(21)},400);const named=await post('state',creds[1]);assert.deepEqual(named.players.map(p=>p.name),['Muddy','Friend']);
  await act(1,'size',{rows:2,cols:2});await act(0,'color',{color:'#059669'});await act(1,'color',{color:'#059669'},409);let s=await act(1,'start');assert.equal(s.rows,2);assert.equal(s.lastMove,null);s=await act(0,'name',{name:'New name'});assert.equal(s.players[0].name,'New name');assert.equal(s.players[0].color,'#059669');await act(1-s.turn,'move',{dir:'h',row:0,col:0},409);
  const moves=[['h',0,0],['v',0,0],['h',1,0],['v',0,1]];
  for(let i=0;i<moves.length;i++){const prev=s.turn,[dir,row,col]=moves[i];s=await act(prev,'move',{dir,row,col});assert.equal(s.turn,i===3?prev:1-prev);assert.equal(s.lastMove,`${dir}:${row}:${col}`);assert.equal((await post('state',creds[1-prev])).lastMove,s.lastMove);}
  assert.equal(s.scores[0]+s.scores[1],1);assert.equal(Object.keys(s.boxes).length,1);
  for(const dir of ['h','v'])for(let row=0;row<(dir==='h'?3:2);row++)for(let col=0;col<(dir==='h'?2:3);col++){if(Object.hasOwn(s.edges,`${dir}:${row}:${col}`))continue;s=await act(s.turn,'move',{dir,row,col});}
  assert.equal(s.phase,'done');assert.equal(s.scores[0]+s.scores[1],4);
  const expected=[0,0];let draws=0;function tally(){if(s.scores[0]===s.scores[1])draws++;else expected[s.scores[0]>s.scores[1]?0:1]++;assert.deepEqual(s.wins,expected);assert.equal(s.draws,draws);}tally();assert.equal(s.round,1);
  await act(s.turn,'move',{dir:'h',row:0,col:0},409);assert.deepEqual((await post('state',creds[1])).wins,expected);
  s=await act(0,'lobby');assert.equal(s.phase,'lobby');assert.deepEqual(s.scores,[0,0]);assert.deepEqual(s.wins,expected);assert.equal(s.draws,draws);assert.equal(s.lastMove,null);assert.equal(s.players[0].name,'New name');
  s=await act(1,'start');assert.equal(s.round,2);for(const dir of ['h','v'])for(let row=0;row<(dir==='h'?3:2);row++)for(let col=0;col<(dir==='h'?2:3);col++)s=await act(s.turn,'move',{dir,row,col});tally();assert.deepEqual((await post('state',creds[0])).wins,expected);
  await act(0,'leave');s=await post('state',creds[1]);assert.equal(s.players[0],null);assert.equal(s.phase,'lobby');assert.deepEqual(s.wins,[0,0]);assert.equal(s.draws,0);assert.equal(s.round,0);
 }finally{await new Promise(r=>server.close(r));}
});
