
{
const $=s=>document.querySelector(s),root=document.documentElement,body=document.body;
const reduce=matchMedia('(prefers-reduced-motion: reduce)'),mq=matchMedia('(prefers-color-scheme: dark)');
const FONTS={cond:{n:'Condensed',h:.835,w:.543},grot:{n:'Grotesk',h:.749,w:.676},round:{n:'Rounded',h:.727,w:.6},mono:{n:'Mono',h:.75,w:.6},serif:{n:'Serif',h:.669,w:.538}};
const THEMES={
 midnight:{n:'Midnight',bg:'#07080b',bg2:'#16181f',card:'#1b1c21',dig:'#eeede9',ink:'#eeede9',acc:'#8db6ff',sh:'rgba(0,0,0,.55)',d:1},
 graphite:{n:'Graphite',bg:'#2a2b2f',bg2:'#3a3c41',card:'#141518',dig:'#f2f2ef',ink:'#f2f2ef',acc:'#9fd1c3',sh:'rgba(0,0,0,.45)',d:1},
 ivory:{n:'Ivory',bg:'#111111',bg2:'#232323',card:'#eeeae1',dig:'#161616',ink:'#ece9e2',acc:'#e3583f',sh:'rgba(0,0,0,.6)',d:1},
 paper:{n:'Paper',bg:'#e5e3de',bg2:'#f6f5f1',card:'#fcfbf9',dig:'#1b1b1d',ink:'#1b1b1d',acc:'#2d6ae0',sh:'rgba(40,32,20,.2)',d:0},
 ocean:{n:'Deep sea',bg:'#031219',bg2:'#09283a',card:'#0c2b3a',dig:'#d3eff9',ink:'#d3eff9',acc:'#58cfe6',sh:'rgba(0,0,0,.5)',d:1},
 moss:{n:'Moss',bg:'#0b110d',bg2:'#17251b',card:'#17251c',dig:'#e0eedd',ink:'#e0eedd',acc:'#9bd496',sh:'rgba(0,0,0,.5)',d:1},
 rose:{n:'Rosewood',bg:'#140b0e',bg2:'#2a171d',card:'#2b1a20',dig:'#f8e4e9',ink:'#f8e4e9',acc:'#f1a3b6',sh:'rgba(0,0,0,.5)',d:1},
 dusk:{n:'Dusk',bg:'#0c0f1f',bg2:'#1d2244',card:'#1e2342',dig:'#e7eaff',ink:'#e7eaff',acc:'#a9b4ff',sh:'rgba(0,0,0,.5)',d:1}
};
const DEF={theme:'midnight',style:'classic',layout:'pair',font:'cond',size:100,bg:'glow',dim:45,showDate:true,showDay:true,h24:false,secs:true,lead:false,ampm:true,chime:false,alarmOn:false,alarm:'07:00',tick:'soft',vol:55,muted:false,tickClock:true,speed:750,bounce:true,fFocus:25,fShort:5,fLong:15,fEvery:4,fAuto:true,autoHide:true,wall:false,wake:false};
const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){void e}}};
let S=Object.assign({},DEF,store.get('fc.s')||{});
if(S.theme!=='auto'&&!THEMES[S.theme])S.theme='midnight';
if(!FONTS[S.font])S.font='cond';
S.speed=Math.min(900,Math.max(300,+S.speed||750));
try{if(/wallpaper/i.test(location.hash)||new URLSearchParams(location.search).has('wallpaper'))S.wall=true}catch(e){void e}
const ST=store.get('fc.st')||{};
const MODES={clock:'Clock',timer:'Timer',stopwatch:'Stopwatch',focus:'Focus'};
const PH={focus:'Focus',short:'Short break',long:'Long break'};
let mode=MODES[ST.mode]?ST.mode:'clock';
const T=Object.assign({dur:300000,rem:300000,endAt:0,running:false,done:false},ST.T);
const W=Object.assign({acc:0,start:0,running:false,laps:[]},ST.W);
const F=Object.assign({phase:'focus',n:0,rem:0,endAt:0,running:false,seg:0},ST.F);
if(!PH[F.phase])F.phase='focus';
if(!Array.isArray(W.laps))W.laps=[];
let stats=store.get('fc.stats')||{d:'',s:0,ms:0};

/* helpers */
const pad=n=>String(n).padStart(2,'0');
const txt=(el,s)=>{if(el&&el.textContent!==s)el.textContent=s};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dayKey=(d=new Date())=>d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();
function today(){const k=dayKey();if(stats.d!==k)stats={d:k,s:0,ms:0};return stats}
const hm=ms=>{const m=Math.floor(ms/60000),h=Math.floor(m/60);return h?h+'h '+(m%60)+'m':m+'m'};
const fmtT=t=>new Date(t).toLocaleTimeString([],{hour:'numeric',minute:'2-digit',hour12:!S.h24});
function fmtMs(ms){const cs=Math.floor(ms/10)%100,s=Math.floor(ms/1000),h=Math.floor(s/3600);return(h?h+':'+pad(Math.floor(s%3600/60)):pad(Math.floor(s/60)))+':'+pad(s%60)+'.'+pad(cs)}
function lab(ms){const s=Math.round(ms/1000),h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return[h&&h+' h',m&&m+' min',x&&x+' s'].filter(Boolean).join(' ')||'0 s'}
function fmtAl(){const p=String(S.alarm).split(':').map(Number);if(p.length<2||isNaN(p[0])||isNaN(p[1]))return S.alarm;const d=new Date();d.setHours(p[0],p[1],0,0);return fmtT(d)}
function save(){store.set('fc.s',S);store.set('fc.st',{mode,T,W,F});store.set('fc.stats',stats)}
let TT=0;function toast(s){const t=$('#toast');t.textContent=s;t.classList.add('on');clearTimeout(TT);TT=setTimeout(()=>t.classList.remove('on'),3400)}

/* sound: everything is synthesized, no audio files */
let AC=null,master=null,noise=null;
function audio(){
 if(AC)return AC;
 try{
  AC=new(window.AudioContext||window.webkitAudioContext)();
  master=AC.createGain();const lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=9000;
  master.connect(lp);lp.connect(AC.destination);
  const len=Math.floor(AC.sampleRate*.5);noise=AC.createBuffer(1,len,AC.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<len;i++)d[i]=Math.random()*2-1;
  AC.onstatechange=hint;setVol();
 }catch(e){AC=null}
 return AC;
}
function setVol(){if(master)master.gain.value=S.muted?0:Math.pow(S.vol/100,1.7)}
function unlock(){const a=audio();if(a&&a.state!=='running')a.resume().then(hint,()=>{})}
function hint(){$('#hint').hidden=!(AC&&AC.state!=='running'&&!S.muted&&S.tick!=='off')}
function can(){return AC&&AC.state==='running'&&!S.muted}
function hit(t,f,q,d,g,p){
 const s=AC.createBufferSource();s.buffer=noise;
 const bp=AC.createBiquadFilter();bp.type='bandpass';bp.frequency.value=f;bp.Q.value=q;
 const e=AC.createGain();e.gain.setValueAtTime(.0001,t);e.gain.exponentialRampToValueAtTime(g,t+.0015);e.gain.exponentialRampToValueAtTime(.0001,t+d);
 s.connect(bp);bp.connect(e);e.connect(master);s.start(t,Math.random()*.4,d+.05);
 if(p){const o=AC.createOscillator();o.frequency.setValueAtTime(p,t);o.frequency.exponentialRampToValueAtTime(p*.72,t+d);const og=AC.createGain();og.gain.setValueAtTime(.0001,t);og.gain.exponentialRampToValueAtTime(g*.4,t+.002);og.gain.exponentialRampToValueAtTime(.0001,t+d*1.5);o.connect(og);og.connect(master);o.start(t);o.stop(t+d*1.6+.02)}
}
const SND={
 soft:t=>hit(t,2600,1.3,.03,.55,1700),
 tock:(t,o)=>o?hit(t,1500,2.4,.055,.7,800):hit(t,2700,2.4,.04,.65,1500),
 wood:(t,o)=>hit(t,o?950:1150,5,.07,.5,o?560:700),
 flap:t=>{hit(t,3400,.9,.018,.32,0);hit(t+S.speed*.0009,1250,1.1,.05,.75,230)}
};
function bell(t,f,g){
 [[1,1],[2,.45],[2.76,.3],[4.07,.16],[5.4,.08]].forEach(([r,a],i)=>{
  const o=AC.createOscillator();o.type='sine';o.frequency.value=f*r;
  const e=AC.createGain();e.gain.setValueAtTime(.0001,t);e.gain.exponentialRampToValueAtTime(g*a,t+.01);e.gain.exponentialRampToValueAtTime(.0001,t+2.4/(1+i*.7));
  o.connect(e);e.connect(master);o.start(t);o.stop(t+2.5);
 });
}
function chime(kind){
 if(!can())return;const t=AC.currentTime+.05;
 const seq={done:[[784,0],[659,.55],[523,1.1],[784,2.6],[659,3.15],[523,3.7]],focus:[[659,0],[880,.5]],hour:[[523,0],[392,.8]]}[kind]||[];
 seq.forEach(([f,d])=>bell(t+d,f,kind==='hour'?.18:.26));
}
function isRunning(){return mode==='timer'?T.running:mode==='stopwatch'?W.running:mode==='focus'?F.running:false}
function tickSound(r){
 if(document.hidden||!can()||S.tick==='off'||!SND[S.tick])return;
 if(!(mode==='clock'?S.tickClock:isRunning()))return;
 const t=AC.currentTime+.004;
 if(S.tick==='flap'){if(r.fl)SND.flap(t)}else SND[S.tick](t,r.sec&1);
}
function preview(){
 const a=audio();if(!a)return;
 if(S.tick==='off'){toast('Tick sound is off');return}
 if(S.muted){toast('Sound is muted');return}
 const go=()=>{const t=AC.currentTime+.08;for(let i=0;i<3;i++)SND[S.tick](t+i,i&1)};
 a.state==='running'?go():a.resume().then(go,()=>{});
}

/* flip cards */
const clockEl=$('#clock');
let cards=[],built='',nG=0,apEl=null,csEl=null;
function mkCard(){
 const el=document.createElement('div');el.className='card';
 el.innerHTML='<div class="h t"><span></span></div><div class="h b"><span></span><i></i></div><div class="f t"><span></span><i></i></div><div class="f b"><span></span><i></i></div>';
 const[ht,hb,ft,fb]=el.children;
 return{el,ht,hb,ft,fb,s:[ht,hb,ft,fb].map(x=>x.firstChild),v:null,g:0,a:[]};
}
function flip(c,v,anim){
 if(c.v===v)return false;
 const old=c.v;c.v=v;c.g++;c.a.forEach(a=>a.cancel());c.a=[];
 const[st,sb,ft,fb]=c.s;
 if(!anim||old===null||reduce.matches||document.hidden||!c.ft.animate){st.textContent=sb.textContent=ft.textContent=fb.textContent=v;c.el.classList.remove('go');return true}
 st.textContent=v;sb.textContent=old;ft.textContent=old;fb.textContent=v;c.el.classList.add('go');
 const D=S.speed,h=D*.5,d2=D*.6,g=c.g;
 const down=S.bounce
  ?[{transform:'rotateX(90deg)',easing:'cubic-bezier(.25,.55,.5,1)'},{transform:'rotateX(0deg)',offset:.66,easing:'cubic-bezier(.2,.6,.4,1)'},{transform:'rotateX(8deg)',offset:.83,easing:'cubic-bezier(.5,0,.8,.5)'},{transform:'rotateX(0deg)'}]
  :[{transform:'rotateX(90deg)',easing:'cubic-bezier(.2,.6,.3,1)'},{transform:'rotateX(0deg)'}];
 c.a=[
  c.ft.animate([{transform:'rotateX(0deg)'},{transform:'rotateX(-90deg)'}],{duration:h,easing:'cubic-bezier(.5,0,.85,.4)',fill:'forwards'}),
  c.ft.lastChild.animate([{opacity:0},{opacity:.3}],{duration:h,easing:'ease-in',fill:'forwards'}),
  c.hb.lastChild.animate([{opacity:0},{opacity:.16,offset:.55},{opacity:0}],{duration:D*.95}),
  c.fb.animate(down,{duration:d2,delay:h,fill:'both'}),
  c.fb.lastChild.animate([{opacity:.3},{opacity:0}],{duration:d2*.66,delay:h,easing:'ease-out',fill:'both'})
 ];
 c.a[3].finished.then(()=>{if(c.g!==g)return;sb.textContent=v;ft.textContent=v;c.a.forEach(a=>a.cancel());c.a=[];c.el.classList.remove('go')}).catch(()=>{});
 return true;
}
function build(n){
 const pair=S.layout==='pair';clockEl.textContent='';cards=[];
 for(let i=0;i<n;i++){const g=document.createElement('div');g.className='grp';for(let j=0;j<(pair?1:2);j++){const c=mkCard();g.appendChild(c.el);cards.push(c)}clockEl.appendChild(g)}
 apEl=document.createElement('b');apEl.className='ap';cards[0].el.appendChild(apEl);
 csEl=document.createElement('span');csEl.id='cs';csEl.textContent='.00';clockEl.appendChild(csEl);
 body.classList.toggle('single',!pair);nG=n;built=S.layout+n;fit();
}
function fit(){
 if(!nG)return;
 const pair=S.layout==='pair',f=FONTS[S.font]||FONTS.cond,p=root.style;
 const tb=S.wall?0:64,cb=S.wall?0:$('#ctrl').offsetHeight+10;
 const cwK=pair?1.18:.74,dgK=.055,ggK=pair?.13:.2;
 let wk=pair?nG*cwK+(nG-1)*ggK:nG*(2*cwK+dgK)+(nG-1)*ggK;
 if(mode==='stopwatch')wk+=.42;
 let ch=Math.min((innerWidth-32)*.95/wk,(innerHeight-tb-cb-110)/1.34)*S.size/100;
 ch=Math.max(48,Math.floor(ch));
 const cw=Math.round(ch*cwK),fs=Math.min(ch*.6/f.h,pair?cw*.86/(2*f.w):cw*.8/f.w);
 p.setProperty('--tb',tb+'px');p.setProperty('--cb',cb+'px');p.setProperty('--ch',ch+'px');p.setProperty('--cw',cw+'px');p.setProperty('--fs',fs.toFixed(1)+'px');
 p.setProperty('--r',(ch*(S.style==='soft'?.13:S.style==='flat'?.05:.075)).toFixed(1)+'px');
 p.setProperty('--gg',Math.round(ch*ggK)+'px');p.setProperty('--dg',Math.round(ch*dgK)+'px');p.setProperty('--pw',Math.round(ch*wk)+'px');
 p.setProperty('--ff','fc-'+S.font);
}

/* time sources */
function trem(){return T.running?Math.max(0,T.endAt-Date.now()):T.rem}
function wel(){return W.acc+(W.running?Date.now()-W.start:0)}
function fdur(p){return(({focus:S.fFocus,short:S.fShort,long:S.fLong})[p||F.phase]||25)*60000}
function frem(){return F.running?Math.max(0,F.endAt-Date.now()):F.rem}
function hms(s,H){const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return H?[pad(h),pad(m),pad(x)]:[pad(Math.floor(s/60)),pad(x)]}
function view(){
 if(mode==='clock'){
  const now=new Date();let h=now.getHours();const ap=h<12?'AM':'PM';
  if(!S.h24)h=h%12||12;
  const g=[S.h24||S.lead?pad(h):String(h),pad(now.getMinutes())];if(S.secs)g.push(pad(now.getSeconds()));
  return{g,ap:!S.h24&&S.ampm?ap:'',sec:Math.floor(now.getTime()/1000)};
 }
 if(mode==='timer'){const s=Math.ceil(trem()/1000);return{g:hms(s,T.dur>=3600000||s>=3600),ap:'',sec:s}}
 if(mode==='stopwatch'){const s=Math.floor(wel()/1000);return{g:hms(s,s>=3600),ap:'',sec:s}}
 const s=Math.ceil(frem()/1000);return{g:hms(s,fdur()>=3600000),ap:'',sec:s};
}
const kick=$('#kicker'),subEl=$('#sub'),prog=$('#prog'),pf=$('#pf'),info=$('#info');
let kHTML=null,jump=false;
function meta(v){
 const now=Date.now();let k='',sub='',p=-1,inf='',title='Flip clock timer';
 if(mode==='clock'){
  const d=new Date(now);
  if(S.showDate)sub=d.toLocaleDateString([],{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  if(S.showDay){const a=new Date(d);a.setHours(0,0,0,0);const b=new Date(a);b.setDate(b.getDate()+1);p=(now-a)/(b-a);inf=Math.floor(p*100)+'% of today has passed · '+hm(b-now)+' left'}
  if(S.alarmOn)inf=(inf?inf+' · ':'')+'Alarm '+fmtAl();
 }else if(mode==='timer'){
  const r=trem();k='Timer · '+lab(T.dur);
  sub=T.done?"Time's up":T.running?'Ends at '+fmtT(T.endAt):r<T.dur?'Paused':'Ready';
  p=T.dur?1-r/T.dur:0;if(T.running)title=v.g.join(':')+' · Timer';
 }else if(mode==='stopwatch'){
  const n=W.laps.length;k='Stopwatch';sub=n?n+(n>1?' laps':' lap'):W.running?'Running':wel()?'Paused':'Ready';
 }else{
  const r=frem(),d=fdur(),t=today(),done=F.phase==='long'?S.fEvery:F.n%S.fEvery;
  k=PH[F.phase]+'<span class="dots" role="img" aria-label="'+done+' of '+S.fEvery+' sessions in this round">'+Array.from({length:S.fEvery},(_,i)=>'<i'+(i<done?' class="on"':'')+'></i>').join('')+'</span>';
  sub=F.running?(F.phase==='focus'?'Break at ':'Focus resumes at ')+fmtT(F.endAt):r<d?'Paused':'Ready';
  p=1-r/d;const live=F.running&&F.seg?now-F.seg:0;
  inf='Today · '+(t.s?t.s+(t.s>1?' sessions':' session'):'no sessions yet')+' · '+hm(t.ms+live)+' focused';
  if(F.running)title=v.g.join(':')+' · '+PH[F.phase];
  document.querySelectorAll('#phases button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.p===F.phase));
 }
 if(kHTML!==k){kHTML=k;kick.innerHTML=k}
 txt(subEl,sub);txt(info,inf);
 prog.hidden=p<0;if(p>=0){if(jump){pf.style.transition='none'}pf.style.transform='scaleX('+Math.min(1,Math.max(0,p)).toFixed(4)+')';if(jump){jump=false;pf.offsetWidth;pf.style.transition=''}}
 if(document.title!==title)document.title=title;
 txt($('#tGo'),T.running?'Pause':T.done?'Restart':T.rem<T.dur&&T.rem>0?'Resume':'Start');
 txt($('#wGo'),W.running?'Pause':wel()?'Resume':'Start');
 txt($('#fGo'),F.running?'Pause':frem()<fdur()?'Resume':'Start');
}
function render(anim){
 const v=view();
 if(built!==S.layout+v.g.length){build(v.g.length);anim=false}
 const vals=S.layout==='pair'?v.g:v.g.flatMap(s=>{s=s.padStart(2,' ');return[s[0],s[1]]});
 let fl=false;vals.forEach((x,i)=>{if(flip(cards[i],x,anim))fl=true});
 txt(apEl,v.ap);meta(v);
 return{fl,sec:v.sec};
}

/* scheduler: wakes exactly on each second boundary */
let LT=0,lastSec=null,lastMin=-1,ET=0,EF=0,RAF=0,RT=0;
function nextDelay(){
 const now=Date.now();
 if(mode==='timer'&&T.running){const r=T.endAt-now;return r>0?(r%1000||1000)+4:250}
 if(mode==='focus'&&F.running){const r=F.endAt-now;return r>0?(r%1000||1000)+4:250}
 if(mode==='stopwatch'&&W.running)return 1000-wel()%1000+4;
 return 1000-now%1000+4;
}
function loop(byTimer){
 clearTimeout(LT);
 const r=render(true);
 if(byTimer&&lastSec!==null&&r.sec!==lastSec)tickSound(r);
 lastSec=r.sec;watchClock();
 LT=setTimeout(()=>loop(true),nextDelay());
}
function watchClock(){
 const d=new Date(),h=d.getHours(),m=d.getMinutes(),key=h*60+m;
 if(key===lastMin)return;const first=lastMin<0;lastMin=key;if(first)return;
 if(m===0&&S.chime)chime('hour');
 if(S.alarmOn&&S.alarm===pad(h)+':'+pad(m)){chime('done');toast('Alarm · '+fmtT(d));ringAll()}
}
function arm(){
 clearTimeout(ET);clearTimeout(EF);
 if(T.running)ET=setTimeout(timerEnd,Math.max(0,T.endAt-Date.now()));
 if(F.running)EF=setTimeout(focusEnd,Math.max(0,F.endAt-Date.now()));
}
function changed(){save();arm();loop(false)}
function ringAll(){cards.forEach(c=>c.el.classList.add('ring'));clearTimeout(RT);RT=setTimeout(unring,6200)}
function unring(){clearTimeout(RT);document.querySelectorAll('.card.ring').forEach(c=>c.classList.remove('ring'))}
function csLoop(){
 cancelAnimationFrame(RAF);
 const f=()=>{if(csEl)txt(csEl,'.'+pad(Math.floor(wel()/10)%100));if(mode==='stopwatch'&&W.running&&!document.hidden)RAF=requestAnimationFrame(f)};
 f();
}

/* timer */
function tGo(){
 if(T.running){T.rem=trem();T.running=false}
 else{if(T.done||T.rem<=0){T.rem=T.dur;T.done=false;unring()}if(T.rem<=0)return;T.endAt=Date.now()+T.rem;T.running=true}
 changed();
}
function tReset(){T.running=false;T.rem=T.dur;T.done=false;jump=true;unring();changed()}
function tSet(ms){ms=Math.max(1000,Math.min(ms,86399000));T.dur=T.rem=ms;T.running=false;T.done=false;jump=true;unring();changed();marks()}
function tAdd(ms){
 if(T.done){tSet(ms);return}
 if(T.running){T.endAt+=ms;T.dur+=ms}else{T.rem+=ms;T.dur+=ms}
 changed();marks();
}
function timerEnd(){
 if(!T.running)return;if(T.endAt-Date.now()>40){arm();return}
 T.running=false;T.rem=0;T.done=true;changed();chime('done');ringAll();toast("Time's up");bridge('timer-complete',{durationMs:T.dur});
}
/* stopwatch */
function wGo(){if(W.running){W.acc=wel();W.running=false}else{W.start=Date.now();W.running=true}changed();csLoop()}
function wLap(){const e=wel();if(!e)return;const prev=W.laps.length?W.laps[0].t:0;W.laps.unshift({n:W.laps.length+1,l:e-prev,t:e});if(W.laps.length>99)W.laps.length=99;renderLaps();changed()}
function wReset(){if(wel()>=30000)bridge('stopwatch-finished',{elapsedMs:wel(),laps:W.laps.slice()});W.acc=0;W.start=0;W.running=false;W.laps=[];renderLaps();changed();csLoop()}
function renderLaps(){
 const L=W.laps;let b=-1,w=-1;
 if(L.length>2){const ls=L.map(x=>+x.l);b=Math.min(...ls);w=Math.max(...ls)}
 $('#laps').innerHTML=L.map(x=>'<div class="lap'+(+x.l===b?' best':+x.l===w?' worst':'')+'"><span>Lap '+(+x.n)+'</span><span>'+fmtMs(+x.l)+'</span><span>'+fmtMs(+x.t)+'</span></div>').join('');
}
/* focus sessions */
function logSeg(){if(F.seg){today().ms+=Math.max(0,Date.now()-F.seg);F.seg=0}}
function fGo(){
 if(F.running){F.rem=frem();F.running=false;logSeg();bridge('focus-paused',{phase:F.phase,remMs:F.rem})}
 else{if(!(F.rem>0))F.rem=fdur();F.endAt=Date.now()+F.rem;F.running=true;if(F.phase==='focus')F.seg=Date.now();bridge('focus-resumed',{phase:F.phase,remMs:F.rem})}
 changed();
}
function fReset(){logSeg();F.running=false;F.rem=fdur();jump=true;changed()}
function fPhase(p){if(!PH[p])return;logSeg();F.phase=p;F.running=false;F.rem=fdur();jump=true;changed()}
function fSkip(){logSeg();F.phase=F.phase==='focus'?'short':'focus';F.running=false;F.rem=fdur();if(S.fAuto)fGo();else changed()}
function focusEnd(){
 if(!F.running)return;if(F.endAt-Date.now()>40){arm();return}
 let next;
 if(F.phase==='focus'){logSeg();today().s++;F.n++;next=F.n%S.fEvery===0?'long':'short';toast('Session done. Time for a '+(next==='long'?'long':'short')+' break');bridge('focus-complete',{durationMs:S.fFocus*60000,sessions:F.n})}
 else{next='focus';toast('Break over. Back to focus')}
 chime('focus');F.phase=next;F.running=false;F.rem=fdur();
 if(S.fAuto)fGo();else changed();
}
function catchUp(){
 const now=Date.now();
 if(T.running&&T.endAt<=now){T.running=false;T.rem=0;T.done=true}
 if(F.running&&F.endAt<=now){
  if(F.phase==='focus'){const t=today();t.ms+=Math.max(0,F.endAt-(F.seg||F.endAt));t.s++;F.n++;F.seg=0;F.phase=F.n%S.fEvery===0?'long':'short'}else F.phase='focus';
  F.running=false;F.rem=fdur();
 }
}
function act(a){const m={timer:[tGo,tReset],stopwatch:[wGo,wReset],focus:[fGo,fReset]}[mode];if(m)m[a==='go'?0:1]()}
function setMode(m){
 if(!MODES[m])return;mode=m;body.dataset.mode=m;
 document.querySelectorAll('.tab').forEach(b=>b.setAttribute('aria-selected',b.dataset.m===m));
 lastSec=null;jump=true;fit();save();loop(false);csLoop();
}

/* look */
function theme(){if(S.theme!=='auto')return THEMES[S.theme]||THEMES.midnight;const a=root.getAttribute('data-theme');return(a?a==='dark':mq.matches)?THEMES.midnight:THEMES.paper}
function applyTheme(){const t=theme(),p=root.style;['bg','bg2','card','dig','ink','acc','sh'].forEach(k=>p.setProperty('--'+k,t[k]));p.colorScheme=t.d?'dark':'light'}
function soundIcon(){$('#iWave').style.display=S.muted?'none':'';$('#iMute').style.display=S.muted?'':'none';$('#bSound').setAttribute('aria-label',S.muted?'Unmute sound':'Mute sound')}
let WL=null;
async function wake(){
 try{
  if(S.wake&&!document.hidden&&'wakeLock' in navigator){if(!WL){WL=await navigator.wakeLock.request('screen');WL.addEventListener('release',()=>{WL=null})}}
  else if(WL){const w=WL;WL=null;await w.release()}
 }catch(e){WL=null}
}
let imgURL='',imgTried=false;
function idb(){return new Promise((res,rej)=>{try{const r=indexedDB.open('flipclock',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}})}
async function idbGet(k){try{const db=await idb();return await new Promise(res=>{const q=db.transaction('kv').objectStore('kv').get(k);q.onsuccess=()=>res(q.result||null);q.onerror=()=>res(null)})}catch(e){return null}}
async function idbSet(k,v){try{const db=await idb();await new Promise(res=>{const tx=db.transaction('kv','readwrite');const os=tx.objectStore('kv');v==null?os.delete(k):os.put(v,k);tx.oncomplete=tx.onerror=()=>res()})}catch(e){void e}}
function showImg(b){if(imgURL)URL.revokeObjectURL(imgURL);imgURL=b?URL.createObjectURL(b):'';$('#img').style.backgroundImage=imgURL?'url("'+imgURL+'")':''}
async function loadImg(){if(imgURL||imgTried)return;imgTried=true;const b=await idbGet('img');if(b)showImg(b);else toast('Choose a photo in Settings, under Appearance')}
function pickImg(f){if(!/^image\//.test(f.type)){toast('That file is not an image');return}showImg(f);imgTried=true;idbSet('img',f);setS('bg','image');renderPanel()}
function clearImg(){showImg(null);idbSet('img',null);imgTried=false;if(S.bg==='image')setS('bg','glow');renderPanel()}
function applyAll(){
 applyTheme();body.dataset.style=S.style;body.classList.toggle('wall',S.wall);
 $('#bg').className=S.bg;root.style.setProperty('--dim',S.dim/100);
 if(S.bg==='image')loadImg();
 setVol();hint();soundIcon();wake();
 render(true);fit();
}
function setS(k,v){
 S[k]=v;
 if(['fFocus','fShort','fLong'].includes(k)&&!F.running)F.rem=fdur();
 if(k==='tick'&&v!=='off'&&SND[v]){unlock();if(can())SND[v](AC.currentTime+.03,0)}
 if(k==='wall'||k==='autoHide')show();
 applyAll();whenRows();save();
}

/* settings panel */
const SCHEMA=[
 ['Appearance',[
  {k:'theme',t:'theme'},
  {k:'style',t:'seg',l:'Card style',o:[['classic','Classic'],['soft','Soft'],['flat','Flat']]},
  {k:'layout',t:'seg',l:'Cards',o:[['pair','Paired'],['single','Single digits']]},
  {k:'font',t:'seg',l:'Numerals',font:1,o:Object.keys(FONTS).map(k=>[k,FONTS[k].n])},
  {k:'size',t:'range',l:'Size',min:50,max:115,step:1,u:'%'},
  {k:'bg',t:'seg',l:'Background',o:[['solid','Solid'],['glow','Glow'],['aurora','Aurora'],['image','Photo']]},
  {k:'img',t:'img',when:s=>s.bg==='image'},
  {k:'dim',t:'range',l:'Photo dimming',min:0,max:85,step:1,u:'%',when:s=>s.bg==='image'},
  {k:'showDate',t:'tog',l:'Show the date'},
  {k:'showDay',t:'tog',l:'Day progress bar'}
 ]],
 ['Clock',[
  {k:'h24',t:'tog',l:'24-hour time'},
  {k:'secs',t:'tog',l:'Show seconds'},
  {k:'lead',t:'tog',l:'Leading zero on hours',when:s=>!s.h24},
  {k:'ampm',t:'tog',l:'AM/PM label',when:s=>!s.h24},
  {k:'chime',t:'tog',l:'Soft chime every hour'},
  {k:'alarmOn',t:'tog',l:'Daily alarm'},
  {k:'alarm',t:'time',l:'Alarm time',when:s=>s.alarmOn}
 ]],
 ['Sound',[
  {k:'tick',t:'seg',l:'Tick sound',o:[['off','Off'],['soft','Soft tick'],['tock','Tick-tock'],['flap','Flap'],['wood','Wood']]},
  {k:'vol',t:'range',l:'Volume',min:0,max:100,step:1,u:'%'},
  {k:'tickClock',t:'tog',l:'Tick in clock mode',note:'Timer, stopwatch and focus tick only while they run.'},
  {k:'prev',t:'btn',l:'Hear it',b:'Play 3 ticks',id:'sPrev'}
 ]],
 ['Motion',[
  {k:'speed',t:'range',l:'Flip duration',min:300,max:900,step:50,u:' ms'},
  {k:'bounce',t:'tog',l:'Settle bounce'}
 ]],
 ['Focus sessions',[
  {k:'fFocus',t:'num',l:'Focus (minutes)',min:1,max:180},
  {k:'fShort',t:'num',l:'Short break (minutes)',min:1,max:60},
  {k:'fLong',t:'num',l:'Long break (minutes)',min:1,max:90},
  {k:'fEvery',t:'num',l:'Long break after (sessions)',min:2,max:8},
  {k:'fAuto',t:'tog',l:'Start the next phase automatically'}
 ]],
 ['Display',[
  {k:'autoHide',t:'tog',l:'Hide controls when idle'},
  {k:'wall',t:'tog',l:'Wallpaper mode',note:'Controls stay hidden and the clock fills the screen. Double-click or press H to show them.'},
  {k:'wake',t:'tog',l:'Keep the screen awake'}
 ]]
];
const ALL=SCHEMA.flatMap(s=>s[1]);
function rowHTML(it){
 const v=S[it.k],id='s-'+it.k,note=it.note?'<p class="note" data-row="'+it.k+'">'+it.note+'</p>':'';
 if(it.t==='theme')return'<div class="themes" data-row="theme">'+Object.entries(THEMES).concat([['auto',null]]).map(([k,t])=>{
  const a=t||THEMES.midnight,b=t||THEMES.paper,bg=t?t.bg:'linear-gradient(135deg,'+THEMES.midnight.bg+' 50%,'+THEMES.paper.bg+' 50%)';
  return'<button type="button" class="th" data-k="theme" data-v="'+k+'" aria-pressed="'+(v===k)+'" style="background:'+bg+';color:'+(t?t.ink:'#8a8a8a')+'"><b><i style="background:'+a.card+';color:'+a.dig+'">1</i><i style="background:'+b.card+';color:'+b.dig+'">2</i></b>'+(t?t.n:'Auto')+'</button>';
 }).join('')+'</div>';
 if(it.t==='tog')return'<label class="set" data-row="'+it.k+'" for="'+id+'"><span>'+it.l+'</span><input type="checkbox" class="sw" id="'+id+'" data-k="'+it.k+'"'+(v?' checked':'')+'></label>'+note;
 if(it.t==='seg')return'<div class="set col" data-row="'+it.k+'"><span>'+it.l+'</span><div class="seg" role="group" aria-label="'+it.l+'">'+it.o.map(([val,l])=>'<button type="button" data-k="'+it.k+'" data-v="'+val+'" aria-pressed="'+(v===val)+'"'+(it.font?' title="'+l+'" aria-label="'+l+'"><b style="font:22px/1 fc-'+val+',system-ui,sans-serif">24</b>':'>'+l)+'</button>').join('')+'</div></div>';
 if(it.t==='img')return'<div class="set" data-row="img"><span>Your photo</span><div class="rg"><label class="btn" for="s-img">Choose</label><input type="file" id="s-img" accept="image/*" hidden><button class="btn" type="button" id="imgClear">Remove</button></div></div>';
 let c='';
 if(it.t==='range')c='<div class="rg"><input type="range" id="'+id+'" data-k="'+it.k+'" min="'+it.min+'" max="'+it.max+'" step="'+it.step+'" value="'+esc(v)+'" aria-label="'+it.l+'"><output>'+esc(v)+it.u+'</output></div>';
 else if(it.t==='num')c='<input type="number" id="'+id+'" data-k="'+it.k+'" min="'+it.min+'" max="'+it.max+'" value="'+esc(v)+'" aria-label="'+it.l+'">';
 else if(it.t==='time')c='<input type="time" id="'+id+'" data-k="'+it.k+'" value="'+esc(v)+'" aria-label="'+it.l+'">';
 else if(it.t==='btn')c='<button class="btn" type="button" id="'+it.id+'">'+it.b+'</button>';
 return'<div class="set" data-row="'+it.k+'"><span>'+it.l+'</span>'+c+'</div>'+note;
}
const P=$('#panel'),PB=$('#pBody');
function renderPanel(){const y=P.scrollTop;PB.innerHTML=SCHEMA.map(([h,items])=>'<h3>'+h+'</h3>'+items.map(rowHTML).join('')).join('');whenRows();P.scrollTop=y}
function whenRows(){ALL.forEach(it=>{if(it.when)document.querySelectorAll('[data-row="'+it.k+'"]').forEach(r=>r.hidden=!it.when(S))})}
function isOpen(){return P.classList.contains('open')}
function panel(o){o=o===undefined?!isOpen():o;P.classList.toggle('open',o);$('#bSet').setAttribute('aria-expanded',o);if(o){show();setTimeout(()=>$('#pClose').focus({preventScroll:true}),60)}}
PB.addEventListener('input',e=>{
 const el=e.target,k=el.dataset.k;if(!k)return;const it=ALL.find(x=>x.k===k);if(!it)return;let v;
 if(el.type==='checkbox')v=el.checked;
 else if(el.type==='range'){v=+el.value;el.nextElementSibling.textContent=v+it.u}
 else if(el.type==='number'){if(el.value==='')return;v=Math.round(+el.value);if(isNaN(v))return;v=Math.min(it.max,Math.max(it.min,v))}
 else v=el.value;
 if(k==='alarm'&&!/^\d\d:\d\d$/.test(v))return;
 setS(k,v);
});
PB.addEventListener('change',e=>{const el=e.target;if(el.type==='number'&&el.dataset.k)el.value=S[el.dataset.k];if(el.id==='s-img'&&el.files&&el.files[0])pickImg(el.files[0])});
PB.addEventListener('click',e=>{
 const b=e.target.closest('button[data-k]');
 if(b){setS(b.dataset.k,b.dataset.v);b.parentElement.querySelectorAll('button[data-k]').forEach(x=>x.setAttribute('aria-pressed',x===b));return}
 if(e.target.closest('#sPrev'))preview();
 if(e.target.closest('#imgClear'))clearImg();
});

/* timer presets */
const PRE=[1,5,10,15,25,30,45,60];
function presets(){$('#presets').innerHTML=PRE.map(m=>'<button class="btn chip" type="button" data-min="'+m+'">'+m+' min</button>').join('')+'<button class="btn chip" type="button" id="cTog" aria-expanded="false">Custom</button>';marks()}
function marks(){document.querySelectorAll('#presets [data-min]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.min*60000===T.dur))}
$('#presets').addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.id==='cTog'){const c=$('#custom');c.hidden=!c.hidden;b.setAttribute('aria-expanded',!c.hidden);if(!c.hidden){const s=Math.round(T.dur/1000);$('#cH').value=Math.floor(s/3600);$('#cM').value=Math.floor(s%3600/60);$('#cS').value=s%60;$('#cM').focus()}return}
 tSet(+b.dataset.min*60000);$('#custom').hidden=true;$('#cTog').setAttribute('aria-expanded','false');
});
$('#custom').addEventListener('submit',e=>{
 e.preventDefault();
 const ms=((+$('#cH').value||0)*3600+(+$('#cM').value||0)*60+(+$('#cS').value||0))*1000;
 if(ms<1000){toast('Set at least one second');return}
 tSet(ms);$('#custom').hidden=true;$('#cTog').setAttribute('aria-expanded','false');$('#tGo').focus();
});

/* showing and hiding the controls */
let HT=0;
function show(){body.classList.remove('hide');clearTimeout(HT);HT=setTimeout(autoHide,3500)}
function autoHide(){
 if(!(S.autoHide||S.wall))return;
 const a=document.activeElement;
 if(isOpen()||document.querySelector('.ctl button:hover,.ctl input:hover,.ctl label:hover,#laps:hover')||(a&&a.matches&&a.matches('input,select'))){HT=setTimeout(autoHide,2500);return}
 body.classList.add('hide');
}
function activity(){if(S.wall&&body.classList.contains('hide'))return;show()}
function full(){
 try{
  if(document.fullscreenElement)document.exitFullscreen();
  else{const r=root.requestFullscreen&&root.requestFullscreen();if(r&&r.catch)r.catch(()=>toast('Fullscreen is blocked here. Open the page in its own tab.'))}
 }catch(e){toast('Fullscreen is not available here')}
}

/* wiring */
const on=(s,f)=>$(s).addEventListener('click',f);
on('#tGo',tGo);on('#tReset',tReset);on('#tAdd',()=>tAdd(60000));
on('#wGo',wGo);on('#wLap',wLap);on('#wReset',wReset);
on('#fGo',fGo);on('#fSkip',fSkip);on('#fReset',fReset);
on('#bSound',()=>setS('muted',!S.muted));on('#bFull',full);on('#bSet',()=>panel());on('#pClose',()=>panel(false));on('#hint',unlock);
on('#sReset',()=>{const m=S.muted;S=Object.assign({},DEF,{muted:m});if(!F.running)F.rem=fdur();applyAll();renderPanel();save();toast('Settings reset')});
$('#phases').addEventListener('click',e=>{const b=e.target.closest('button');if(b)fPhase(b.dataset.p)});
$('#dock').addEventListener('click',e=>{const b=e.target.closest('.tab');if(b)setMode(b.dataset.m)});
['pointermove','pointerdown','wheel','touchstart'].forEach(n=>addEventListener(n,activity,{passive:true}));
addEventListener('pointerdown',e=>{unlock();if(isOpen()&&!e.target.closest('#panel,#bSet'))panel(false)});
addEventListener('dblclick',e=>{if(e.target.closest('.ctl'))return;if(S.wall)show();else full()});
addEventListener('keydown',e=>{
 unlock();
 if(e.ctrlKey||e.metaKey||e.altKey)return;
 const tg=e.target,k=e.key,low=(k||'').toLowerCase();
 if(tg.closest&&tg.closest('input,select,textarea'))return;
 if(tg.closest&&tg.closest('#panel')&&(k===' '||k==='Enter'))return;
 if(k==='Enter'&&tg.closest&&tg.closest('button,label'))return;
 if(k===' '&&tg.blur&&tg!==body)tg.blur();
 let used=true;
 if(k===' ')act('go');
 else if(low==='r')act('reset');
 else if(low==='l'){if(mode==='stopwatch')wLap()}
 else if(low==='f')full();
 else if(low==='m')setS('muted',!S.muted);
 else if(low==='s'||k===',')panel();
 else if(low==='h'){if(body.classList.contains('hide'))show();else{clearTimeout(HT);body.classList.add('hide')}return}
 else if(k>='1'&&k<='4')setMode(Object.keys(MODES)[+k-1]);
 else if(k==='Escape'){if(isOpen())panel(false);else used=false}
 else if((k==='ArrowUp'||k==='ArrowDown')&&mode==='timer'&&!T.running&&(T.rem===T.dur||T.done))tSet(Math.max(60000,(T.done?T.dur:T.rem)+(k==='ArrowUp'?60000:-60000)));
 else used=false;
 if(used)e.preventDefault();
 activity();
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){wake();loop(false);csLoop()}});
document.addEventListener('fullscreenchange',()=>fit());
addEventListener('pagehide',save);
let RZ=0;addEventListener('resize',()=>{cancelAnimationFrame(RZ);RZ=requestAnimationFrame(fit)});
const ctrlRO=new ResizeObserver(()=>fit());ctrlRO.observe($('#ctrl'));
const themeMO=new MutationObserver(()=>{if(S.theme==='auto')applyTheme()});themeMO.observe(root,{attributes:true,attributeFilter:['data-theme']});
mq.addEventListener&&mq.addEventListener('change',()=>{if(S.theme==='auto')applyTheme()});

/* start */
catchUp();
if(!F.running&&!(F.rem>0))F.rem=fdur();
if(!(T.dur>0)){T.dur=T.rem=300000;T.running=false}
body.dataset.mode=mode;
document.querySelectorAll('.tab').forEach(b=>b.setAttribute('aria-selected',b.dataset.m===mode));
renderPanel();presets();renderLaps();audio();applyAll();arm();loop(false);csLoop();show();
if(T.done&&mode==='timer')toast('Your timer finished while the page was closed');
}

/* ---------- Habitus bridge: activity tracking link ---------- */
function bridge(event,data){
  try{if(window.parent&&window.parent!==window)
    window.parent.postMessage(Object.assign({type:'habitus-clock',event:event},data||{}),'*');}catch(e){void e}
}
window.addEventListener('message',e=>{
  const d=e.data||{};if(d.type!=='habitus-clock-cmd')return;
  if(d.cmd==='set-mode'&&MODES[d.mode])setMode(d.mode);
  else if(d.cmd==='start-focus'){
    setMode('focus');F.phase='focus';
    if(d.minutes){S.fFocus=Math.max(1,Math.round(d.minutes));}
    F.rem=fdur();F.running=false;fGo();
  }
  else if(d.cmd==='pause-focus'){if(F.running)fGo();}
  else if(d.cmd==='resume-focus'){if(!F.running&&F.rem>0)fGo();}
  else if(d.cmd==='set-timer'){setMode('timer');tSet(Math.max(1,d.minutes||5)*60000);if(d.start)tGo();}
  else if(d.cmd==='set-stopwatch'){setMode('stopwatch');W.acc=d.elapsedMs||0;W.laps=d.laps||[];W.running=false;renderLaps();changed();csLoop();if(d.running)wGo();}
  else if(d.cmd==='start-break'){setMode('focus');F.phase=d.long?'long':'short';if(d.minutes){if(d.long)S.fLong=d.minutes;else S.fShort=d.minutes;}F.rem=fdur();F.running=false;fGo();}
  else if(d.cmd==='state'){
    bridge('state',{mode:mode,timerMs:trem(),timerDurMs:T.dur,timerRunning:T.running,
      watchMs:wel(),watchRunning:W.running,laps:W.laps.slice(),
      focusPhase:F.phase,focusMs:frem(),focusRunning:F.running,focusSessions:F.n});
  }
});
(function(){const q=new URLSearchParams(location.search);
  if(q.get('mode')&&MODES[q.get('mode')])setMode(q.get('mode'));
  bridge('ready',{mode:mode});})();
