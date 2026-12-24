'use strict';
const $=id=>document.getElementById(id);
const COLORS=[['#2563eb','Blue'],['#e11d48','Pink'],['#059669','Green'],['#9333ea','Purple'],['#c2410c','Orange'],['#0e7490','Teal'],['#a16207','Gold'],['#475569','Slate']];
let state=null,session=null,busy=false,polling=false,noticeTimer;
let lastName=null,celebratedRound=null,fireworksTimer;
function setTheme(dark){document.documentElement.dataset.theme=dark?'dark':'light';$('theme').textContent=dark?'☀ Light':'☾ Dark';$('theme').setAttribute('aria-pressed',String(dark));document.querySelector('meta[name=theme-color]').content=dark?'#10151d':'#f6f5f1';try{localStorage.setItem('dots-theme',dark?'dark':'light');}catch{}}
let dark=false;try{dark=localStorage.getItem('dots-theme')==='dark';}catch{}setTheme(dark);$('theme').onclick=()=>setTheme(document.documentElement.dataset.theme!=='dark');
try{session=JSON.parse(sessionStorage.getItem('dots-session')||'null');}catch{}
function save(s){session=s;try{if(s)sessionStorage.setItem('dots-session',JSON.stringify(s));else sessionStorage.removeItem('dots-session');}catch{}}
function notice(message){clearTimeout(noticeTimer);$('notice').textContent=message;$('notice').hidden=!message;if(message)noticeTimer=setTimeout(()=>{$('notice').hidden=true;},4500);}
async function api(path,data){const r=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),cache:'no-store'});const j=await r.json();if(!r.ok)throw Object.assign(new Error(j.error||'Connection error'),{status:r.status});return j;}
function connection(ok){$('connection').hidden=!session;$('connection').textContent=ok?'● Connected':'○ Reconnecting';}
function apply(s,force=false){if(!session||s.code!==session.code)return;if(!force&&state&&s.rev<=state.rev)return;state=s;render();}
function clearRoom(){save(null);state=null;lastName=null;celebratedRound=null;stopFireworks();render();}
async function enter(path,code){if(busy)return;busy=true;try{const s=await api(path,{code,token:session?.code===code?session.token:undefined});save({code:s.code,token:s.token});state=null;lastName=null;celebratedRound=null;apply(s,true);connection(true);notice('');}catch(e){notice(e.message||'Could not connect.');}finally{busy=false;}}
async function action(action,extra={}){if(!session||busy)return;const current=session;busy=true;try{const s=await api('action',{...current,action,...extra});if(session!==current)return;if(s.left)clearRoom();else apply(s);connection(true);}catch(e){if(session===current){notice(e.message);if(e.status===403||e.status===404)clearRoom();}}finally{busy=false;}}
async function poll(){if(!session||polling)return;const current=session;polling=true;try{const s=await api('state',current);if(session===current){apply(s);connection(true);}}catch(e){if(session===current){connection(false);if(e.status===403||e.status===404){clearRoom();notice(e.message);}}}finally{polling=false;}}
function colorName(color){return COLORS.find(c=>c[0]===color)?.[1]||'Color';}
function initial(name){return Array.from((name||'?').trim())[0]?.toUpperCase()||'?';}
function stopFireworks(){clearTimeout(fireworksTimer);$('fireworks').replaceChildren();}
function celebrate(){
 stopFireworks();if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const colors=['#f9c74f','#f28482','#58c9b9','#64a9ff','#b99cff'];
 for(let burst=0;burst<5;burst++){
  const origin=document.createElement('div');origin.className='burst';origin.style.left=[18,79,50,27,72][burst]+'%';origin.style.top=[22,24,10,58,56][burst]+'%';
  for(let i=0;i<16;i++){const spark=document.createElement('span');const angle=i*Math.PI*2/16;const distance=43+(i%4)*12;spark.style.setProperty('--dx',Math.cos(angle)*distance+'px');spark.style.setProperty('--dy',Math.sin(angle)*distance+'px');spark.style.setProperty('--spark',colors[(i+burst)%colors.length]);spark.style.setProperty('--delay',burst*.36+'s');origin.append(spark);} $('fireworks').append(origin);
 }
 fireworksTimer=setTimeout(stopFireworks,3400);
}
function renderSeries(s){const me=s.seat,other=1-me,w=s.wins,total=w[0]+w[1]+s.draws,decisive=w[0]+w[1];$('my-wins').textContent=w[me];$('other-wins').textContent=w[other];$('draws').textContent=s.draws;$('my-series-name').textContent=(s.players[me]?.name||'You')+' wins';$('other-series-name').textContent=(s.players[other]?.name||'Opponent')+' wins';$('series-rounds').textContent=total+' completed '+(total===1?'round':'rounds');$('series-track-me').style.width=(decisive?100*w[me]/decisive:50)+'%';$('series-track-other').style.width=(decisive?100*w[other]/decisive:50)+'%';$('series-track-me').style.background=s.players[me]?.color||'var(--line)';$('series-track-other').style.background=s.players[other]?.color||'var(--line)';$('series-track-me').style.opacity=decisive?1:.25;$('series-track-other').style.opacity=decisive?1:.25;}
function render(){
 $('home').hidden=!!state;$('room').hidden=!state;$('connection').hidden=!session;
 if(!state)return;const s=state;const me=s.seat,other=1-me;
 $('room-code').textContent=s.code;renderSeries(s);if(s.phase!=='done')stopFireworks();if(s.round===0)celebratedRound=null;
 const myName=s.players[me]?.name||`Player ${me+1}`;if(lastName!==myName){$('display-name').value=myName;lastName=myName;}
 $('players').replaceChildren(...s.players.map((p,i)=>{const el=document.createElement('div');el.className='player'+(s.phase==='play'&&s.turn===i?' active':'');el.style.setProperty('--pc',p?.color||'#d5d7d5');const dot=document.createElement('span');dot.className='dot';dot.textContent=p?initial(p.name):'·';const labels=document.createElement('div');const name=document.createElement('div');name.className='player-name';name.textContent=p?.name||(i===me?'You':'Opponent');const sub=document.createElement('div');sub.className='player-sub';sub.textContent=p?(i===me?'You · ':'')+colorName(p.color):'Waiting…';labels.append(name,sub);const score=document.createElement('span');score.className='score';score.textContent=p&&s.phase!=='lobby'?s.scores[i]:'';el.append(dot,labels,score);return el;}));
 $('lobby').hidden=s.phase!=='lobby';$('game').hidden=s.phase==='lobby';
 if(s.phase==='lobby'){
  $('rows').value=s.rows;$('cols').value=s.cols;$('board-detail').textContent=`${s.rows*s.cols} boxes · ${(s.rows+1)*s.cols+s.rows*(s.cols+1)} possible lines`; $('ready').textContent=s.players.every(Boolean)?'2 / 2 players':'1 / 2 players';
  $('colors').replaceChildren(...COLORS.map(([c,n])=>{const b=document.createElement('button');b.className='swatch'+(s.players[me]?.color===c?' selected':'');b.style.setProperty('--sw',c);b.title=n;b.setAttribute('aria-label',n);b.setAttribute('aria-pressed',String(s.players[me]?.color===c));b.disabled=s.players[other]?.color===c;b.textContent=s.players[me]?.color===c?'✓':'';b.onclick=()=>action('color',{color:c});return b;}));
  $('start').disabled=!s.players.every(Boolean);$('waiting').textContent=s.players.every(Boolean)?'Both players are ready. Either can start.':'Share your code with a friend to start.';
 }else{
  const done=s.phase==='done',mine=s.turn===me;$('turn').className='turn-banner'+(!done&&mine?' mine':'');$('turn').style.setProperty('--turn-color',s.players[me]?.color||'#243c32');$('turn').textContent=done?'Game complete':mine?'Your turn — tap a line':`${s.players[other]?.name||'Opponent'}’s turn`;$('result').hidden=!done;
  if(done){const a=s.scores[me],b=s.scores[other],outcome=a===b?'tie':a>b?'win':'lose';$('result').dataset.outcome=outcome;$('result-icon').textContent=outcome==='win'?'🏆':outcome==='lose'?'😢':'🤝';$('result-title').textContent=outcome==='tie'?'It’s a tie!':outcome==='win'?'You win!':`${s.players[other]?.name||'Opponent'} wins!`;$('result-message').textContent=outcome==='lose'?'Better luck next time.':outcome==='win'?'Great game! You claimed the most boxes.':'Evenly matched! Try another round.';$('result-score').textContent=`${myName} ${a} · ${s.players[other]?.name||'Opponent'} ${b}`;if(celebratedRound!==s.round){celebratedRound=s.round;if(outcome==='win')celebrate();}}
  drawBoard(s);
 }
}
const NS='http://www.w3.org/2000/svg';
function svg(tag,attrs){const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e;}
function drawBoard(s){const b=$('board'),step=64,pad=22,w=2*pad+s.cols*step,h=2*pad+s.rows*step;b.setAttribute('viewBox',`0 0 ${w} ${h}`);const frag=document.createDocumentFragment();const pos=(r,c)=>[pad+c*step,pad+r*step];
 for(let r=0;r<s.rows;r++)for(let c=0;c<s.cols;c++){const k=`${r}:${c}`;if(!Object.hasOwn(s.boxes,k))continue;const [x,y]=pos(r,c),color=s.players[s.boxes[k]].color;frag.append(svg('rect',{x:x+5,y:y+5,width:step-10,height:step-10,rx:8,fill:color,'fill-opacity':'.22'}));const mark=svg('text',{x:x+step/2,y:y+step/2+5,'font-size':23,'font-weight':800,'text-anchor':'middle',fill:color,'pointer-events':'none'});mark.textContent=initial(s.players[s.boxes[k]].name);frag.append(mark);}
 const hits=[];function edge(dir,r,c){const key=`${dir}:${r}:${c}`,[x,y]=pos(r,c),x2=x+(dir==='h'?step:0),y2=y+(dir==='v'?step:0),taken=Object.hasOwn(s.edges,key),color=taken?s.players[s.edges[key]].color:'var(--board-guide)';const latest=taken&&s.lastMove===key;if(latest){frag.append(svg('line',{x1:x,y1:y,x2,y2,stroke:'var(--latest-ring)','stroke-width':18,'stroke-linecap':'round','pointer-events':'none'}));}frag.append(svg('line',{x1:x,y1:y,x2,y2,stroke:color,'stroke-width':taken?11:4,'stroke-linecap':'round','stroke-dasharray':taken?'none':'3 7','pointer-events':'none'}));if(!taken&&s.phase==='play'&&s.turn===s.seat){const inset=9;const hit=svg('line',{x1:x+(dir==='h'?inset:0),y1:y+(dir==='v'?inset:0),x2:x2-(dir==='h'?inset:0),y2:y2-(dir==='v'?inset:0),stroke:'transparent','stroke-width':30,'stroke-linecap':'butt',class:'edge-hit',role:'button',tabindex:0,'aria-label':`${dir==='h'?'Horizontal':'Vertical'} line, row ${r+1}, column ${c+1}`});const move=()=>action('move',{dir,row:r,col:c});hit.addEventListener('click',move);hit.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();move();}});hits.push(hit);}}
 for(let r=0;r<=s.rows;r++)for(let c=0;c<s.cols;c++)edge('h',r,c);
 for(let r=0;r<s.rows;r++)for(let c=0;c<=s.cols;c++)edge('v',r,c);
 for(let r=0;r<=s.rows;r++)for(let c=0;c<=s.cols;c++){const [cx,cy]=pos(r,c);frag.append(svg('circle',{cx,cy,r:5.8,fill:'var(--board-dot)','pointer-events':'none'}));}frag.append(...hits);b.replaceChildren(frag);
}
$('name-form').addEventListener('submit',e=>{e.preventDefault();const name=$('display-name').value.trim();if(!name){notice('Enter a nickname.');return;}action('name',{name});});
$('code').addEventListener('input',e=>{e.target.value=e.target.value.replace(/[^0-9]/g,'').slice(0,4);});$('join-form').addEventListener('submit',e=>{e.preventDefault();enter('join',$('code').value);});$('new-room').onclick=()=>enter('new');
for(const id of ['rows','cols']){for(let n=2;n<=8;n++){const option=document.createElement('option');option.value=n;option.textContent=n+' boxes';$(id).append(option);}$(id).onchange=()=>action('size',{rows:Number($('rows').value),cols:Number($('cols').value)});}
$('start').onclick=()=>action('start');$('rematch').onclick=()=>action('lobby');$('leave').onclick=()=>{if(confirm('Leave this room? The current game will end.'))action('leave');};$('copy').onclick=async()=>{if(!state)return;try{await navigator.clipboard.writeText(state.code);notice('Room code copied.');}catch{notice('Room code: '+state.code);}};
setInterval(poll,650);document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll();});render();poll();
