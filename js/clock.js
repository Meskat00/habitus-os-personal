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
const DEF={theme:'midnight',style:'classic',layout:'pair',font:'cond',size:100,bg:'glow',dim:45,showDate:true,showDay:true,wFrom:'09:00',wTo:'17:00',h24:false,secs:true,lead:false,ampm:true,chime:false,alarms:[],world:[],night:false,nFrom:'22:00',nTo:'06:00',nDim:55,countdowns:[],board:'off',boardText:'',alarmSound:'bells',tick:'wood',tickVol:45,vol:60,muted:false,tickClock:true,amb:'off',ambVol:40,ambWhen:'focus',speed:750,bounce:true,fFocus:25,fShort:5,fLong:15,fEvery:4,fAuto:true,goal:60,streakMin:15,autoHide:true,wall:false,wake:false};
const TRIM={wood:1,muffle:2.1,drop:1.7,glass:1.2,flap:2.8,custom:1};
const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}}};
let S=Object.assign({},DEF,store.get('fc.s')||{});
if(S.theme!=='auto'&&!THEMES[S.theme])S.theme='midnight';
if(!FONTS[S.font])S.font='cond';
S.tick=({soft:'wood',tock:'muffle'})[S.tick]||S.tick;if(S.tick!=='off'&&!TRIM[S.tick])S.tick='wood';
if(!['off','rain','brown','ocean'].includes(S.amb))S.amb='off';
if(!Array.isArray(S.alarms))S.alarms=[];
if(S.alarmOn&&typeof S.alarm==='string'&&!S.alarms.length)S.alarms.push({id:'a1',t:S.alarm,label:'',on:true,days:[]});
delete S.alarmOn;delete S.alarm;
if(!Array.isArray(S.world))S.world=[];
if(!Array.isArray(S.countdowns))S.countdowns=[];
if(!['off','book','quote','text'].includes(S.board))S.board='off';
if(!['bells','custom'].includes(S.alarmSound))S.alarmSound='bells';
/* inside Habitus (?embed=1) titles come from your Habitus books and sessions go to Habitus */
const E=(()=>{try{return window.parent!==window&&new URLSearchParams(location.search).has('embed')}catch(e){void e;return false}})();
let TITLES=null,EXTCD=null,SENT=[];
S.speed=Math.min(900,Math.max(300,+S.speed||750));
/* ?wallpaper (or #wallpaper) turns on wallpaper mode for this page only; it is never saved */
const OVERLAY=(()=>{try{return new URLSearchParams(location.search).has('overlay')}catch(e){void e;return false}})();
/* ?bare=1 inside Habitus Focus: only the digits; Habitus keeps the time, so this clock saves nothing of its own */
const BARE=E&&(()=>{try{return new URLSearchParams(location.search).has('bare')}catch(e){void e;return false}})();
const STILL=(()=>{try{return new URLSearchParams(location.search).has('still')}catch(e){void e;return false}})();
let LIVELY=false;
const URLWALL=(()=>{try{const q=new URLSearchParams(location.search);return /wallpaper/i.test(location.hash)||q.has('wallpaper')}catch(e){void e;return false}})();
const SAVED_WALL=!!S.wall;if(URLWALL)S.wall=true;
const ST=BARE?{}:store.get('fc.st')||{};
const MODES={clock:'Clock',timer:'Timer',stopwatch:'Stopwatch',focus:'Focus'};
const PH={focus:'Focus',short:'Short break',long:'Long break'};
let mode=MODES[ST.mode]?ST.mode:'clock';
const T=Object.assign({dur:300000,rem:300000,endAt:0,running:false,done:false,t0:0,seg:0,segs:[]},ST.T);
const W=Object.assign({acc:0,start:0,running:false,laps:[],segs:[]},ST.W);
const F=Object.assign({phase:'focus',n:0,rem:0,endAt:0,running:false,seg:0,cur:null,sid:''},ST.F);
if(!PH[F.phase])F.phase='focus';
if(F.cur&&!Array.isArray(F.cur.segs))F.cur=null;
if(F.seg&&!F.cur)F.cur={t0:F.seg,segs:[],sid:F.sid||'',pg:0};
if(typeof F.sid!=='string')F.sid='';
if(!Array.isArray(W.laps))W.laps=[];
/* the reading log: subjects are titles, sessions are finished focus sessions */
let LOG=store.get('fc.log');
if(!LOG||!Array.isArray(LOG.sessions)||!Array.isArray(LOG.subjects))LOG={subjects:[],sessions:[]};
{const o=store.get('fc.stats'),d=new Date();if(o&&o.ms>0&&!LOG.sessions.length&&o.d===d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()){const t=Date.now();LOG.sessions.push({id:'m'+t,t0:t-o.ms,t1:t,ms:o.ms,sid:'',pg:0,done:true,segs:[[t-o.ms,t]]});store.set('fc.log',LOG)}try{localStorage.removeItem('fc.stats')}catch(e){void e}}

/* helpers */
const pad=n=>String(n).padStart(2,'0');
const txt=(el,s)=>{if(el&&el.textContent!==s)el.textContent=s};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dk=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const midnight=t=>{const d=new Date(t);d.setHours(0,0,0,0);return d};
const addDays=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
const hm=ms=>{const m=Math.floor(ms/60000),h=Math.floor(m/60);return h?h+'h '+(m%60)+'m':m+'m'};
const fmtT=t=>new Date(t).toLocaleTimeString([],{hour:'numeric',minute:'2-digit',hour12:!S.h24});
function fmtMs(ms){const cs=Math.floor(ms/10)%100,s=Math.floor(ms/1000),h=Math.floor(s/3600);return(h?h+':'+pad(Math.floor(s%3600/60)):pad(Math.floor(s/60)))+':'+pad(s%60)+'.'+pad(cs)}
function lab(ms){const s=Math.round(ms/1000),h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return[h&&h+' h',m&&m+' min',x&&x+' s'].filter(Boolean).join(' ')||'0 s'}
function fmtAl(){const p=String(S.alarm).split(':').map(Number);if(p.length<2||isNaN(p[0])||isNaN(p[1]))return S.alarm;const d=new Date();d.setHours(p[0],p[1],0,0);return fmtT(d)}
const fmtM=ms=>{const m=Math.round(ms/60000);if(m<60)return m+' min';const h=Math.floor(m/60),r=m%60;return r?h+'h '+r+'m':h+'h'};
const fmtH=ms=>{const h=ms/3600000;return(h>=100?Math.round(h):Math.round(h*10)/10)+' h'};
const axM=m=>m<60?Math.round(m)+'m':(m%60?(m/60).toFixed(1):m/60)+'h';
const ddm=d=>d.toLocaleDateString([],{month:'short',day:'numeric'});
const dwd=d=>d.toLocaleDateString([],{weekday:'short',month:'short',day:'numeric'});
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
function save(){if(BARE)return;store.set('fc.s',URLWALL?Object.assign({},S,{wall:SAVED_WALL}):S);store.set('fc.st',{mode,T,W,F})}
function saveLog(){if(!store.set('fc.log',LOG))toast('Storage is full. Download a backup from Insights.')}
let TOT=0;
function toast(s,act,fn){
 const t=$('#toast');t.textContent=s;t.classList.toggle('act',!!act);
 if(act){const b=document.createElement('button');b.type='button';b.className='tact';b.textContent=act;b.addEventListener('click',()=>{t.classList.remove('on');fn()});t.appendChild(b)}
 t.classList.add('on');clearTimeout(TOT);TOT=setTimeout(()=>t.classList.remove('on'),act?6500:3400);
}

/* sound: everything is synthesized, no audio files */
/*SYNTH*/
function makeSynth(ctx,out){
 const sr=ctx.sampleRate,R=a=>1+(Math.random()*2-1)*a;
 const nb=ctx.createBuffer(1,Math.floor(sr*.5),sr);{const d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
 function env(p,t,peak,att,dec){p.setValueAtTime(0,t);p.linearRampToValueAtTime(peak,t+att);p.setTargetAtTime(0,t+att,dec/4.6)}
 function tone(t,f,peak,att,dec,o){o=o||{};const s=ctx.createOscillator();s.type=o.type||'sine';if(o.from){s.frequency.setValueAtTime(f*o.from,t);s.frequency.exponentialRampToValueAtTime(f,t+(o.glide||.012))}else s.frequency.setValueAtTime(f,t);const g=ctx.createGain();env(g.gain,t,peak,att,dec);s.connect(g);g.connect(o.to||out);s.start(t);s.stop(t+att+dec*1.4+.05)}
 function puff(t,f,q,peak,att,dec,type,to){const s=ctx.createBufferSource();s.buffer=nb;const fl=ctx.createBiquadFilter();fl.type=type||'bandpass';fl.frequency.value=f;fl.Q.value=q;const g=ctx.createGain();env(g.gain,t,peak,att,dec);s.connect(fl);fl.connect(g);g.connect(to||out);s.start(t,Math.random()*.3,att+dec*1.4+.05)}
 function lp(f){const l=ctx.createBiquadFilter();l.type='lowpass';l.frequency.value=f;l.Q.value=.4;l.connect(out);return l}
 /* k = loudness trim x tick volume; o alternates tick / tock */
 const tick={
  wood(t,o,k){const f=(o?560:650)*R(.015),to=lp(2400);tone(t,f,.55*k,.002,.085,{from:1.16,glide:.014,to});tone(t,f*2.34,.1*k,.001,.03,{to});puff(t,1500,.7,.1*k,.001,.01,'lowpass',to)},
  muffle(t,o,k){const to=lp(1300),f=(o?430:540)*R(.012);puff(t,o?650:820,1.2,.55*k,.001,.03,'bandpass',to);tone(t,f,.4*k,.002,.05,{from:1.12,to})},
  drop(t,o,k){const f=(o?760:900)*R(.03),to=lp(3000);tone(t,f,.4*k,.002,.075,{from:.55,glide:.035,to});tone(t,f*1.48,.05*k,.002,.03,{from:.6,glide:.035,to})},
  glass(t,o,k){const f=1568*R(.002);tone(t,f,(o?.11:.14)*k,.004,.5);tone(t,f*2.005,.03*k,.003,.2);tone(t,f*2.76,.015*k,.003,.1)},
  flap(t,o,k,land){const to=lp(2800);puff(t,2200,.7,.2*k,.001,.012,'lowpass',to);const t2=t+(land||.6);puff(t2,1400,.6,.5*k,.001,.04,'lowpass',to);tone(t2,230,.3*k,.002,.055,{from:1.4,glide:.016,to})}
 };
 function bell(t,f,g){[[1,1,2.8],[2,.38,1.5],[2.76,.2,1],[4.07,.09,.55],[5.4,.04,.35]].forEach(([r,a,d])=>tone(t,f*r,g*a,.006,d))}
 /* ambient beds: seamless stereo loops built once */
 const bufs={};
 function loopBuf(sec,fill){const n=Math.floor(sr*sec),fd=Math.floor(sr*.6),b=ctx.createBuffer(2,n,sr);for(let c=0;c<2;c++){const a=new Float32Array(n+fd);fill(a);const d=b.getChannelData(c);for(let i=0;i<n;i++)d[i]=a[i];for(let i=0;i<fd;i++){const w=i/fd;d[i]=a[i]*w+a[n+i]*(1-w)}}return b}
 const brownF=a=>{let l=0;for(let i=0;i<a.length;i++){l=(l+.02*(Math.random()*2-1))/1.02;a[i]=l*3.5}};
 const pinkF=a=>{let b0=0,b1=0,b2=0;for(let i=0;i<a.length;i++){const w=Math.random()*2-1;b0=.99765*b0+w*.099046;b1=.963*b1+w*.2965164;b2=.57*b2+w*1.0526913;a[i]=(b0+b1+b2+w*.1848)*.11}};
 const rainF=a=>{pinkF(a);for(let i=0;i<a.length;i++)a[i]*=.55;let p=0;while(p<a.length){p+=Math.floor(sr*(.006+Math.random()*.05));const f=1800+Math.random()*3800,amp=.015+Math.random()*Math.random()*.12,dc=sr*(.002+Math.random()*.006),L=Math.min(a.length-p,Math.floor(dc*5));for(let j=0;j<L;j++)a[p+j]+=amp*Math.sin(6.2832*f*j/sr)*Math.exp(-j/dc)}};
 let amb=null;
 function stopAmb(fade){if(!amb)return;const a=amb,now=ctx.currentTime;amb=null;a.g.gain.cancelScheduledValues(now);a.g.gain.setValueAtTime(a.g.gain.value,now);a.g.gain.linearRampToValueAtTime(0,now+fade);setTimeout(()=>{a.n.forEach(x=>{try{x.stop()}catch(e){void e}})},fade*1000+200)}
 function ambient(kind,vol){
  const now=ctx.currentTime;
  if(amb&&amb.kind!==kind)stopAmb(1.5);
  if(!kind)return;
  if(amb){amb.g.gain.cancelScheduledValues(now);amb.g.gain.setTargetAtTime(vol*amb.trim,now,.25);return}
  const g=ctx.createGain(),n=[];g.gain.setValueAtTime(0,now);g.connect(out);
  const src=ctx.createBufferSource();src.loop=true;n.push(src);let trim=1;
  if(kind==='rain'){src.buffer=bufs.rain||(bufs.rain=loopBuf(8,rainF));const hp=ctx.createBiquadFilter();hp.type='highpass';hp.frequency.value=250;const l=ctx.createBiquadFilter();l.type='lowpass';l.frequency.value=6500;src.connect(hp);hp.connect(l);l.connect(g);trim=.8}
  else{
   src.buffer=bufs.brown||(bufs.brown=loopBuf(10,brownF));const l=ctx.createBiquadFilter();l.type='lowpass';l.frequency.value=kind==='ocean'?520:420;l.Q.value=.3;src.connect(l);
   if(kind==='ocean'){const sw=ctx.createGain();sw.gain.value=.55;const lfo=ctx.createOscillator();lfo.frequency.value=.075;const d1=ctx.createGain();d1.gain.value=.42;const d2=ctx.createGain();d2.gain.value=320;lfo.connect(d1);d1.connect(sw.gain);lfo.connect(d2);d2.connect(l.frequency);lfo.start(now);n.push(lfo);l.connect(sw);sw.connect(g);trim=1.5}
   else{l.connect(g);trim=1}
  }
  src.start(now);g.gain.linearRampToValueAtTime(vol*trim,now+2.5);
  amb={kind,g,n,trim};
 }
 return{tick,bell,ambient};
}
/*END SYNTH*/
let AC=null,master=null,ambBus=null,SY=null,SYA=null,lastPrev=0;
function room(c){const sr=c.sampleRate,n=Math.floor(sr*.9),b=c.createBuffer(2,n,sr);for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);let y=0;for(let i=0;i<n;i++){y+=.3*((Math.random()*2-1)-y);d[i]=y*Math.pow(1-i/n,3.2)*Math.min(1,i/(sr*.004))}}return b}
function audio(){
 if(AC)return AC;
 try{
  AC=new(window.AudioContext||window.webkitAudioContext)();
  master=AC.createGain();ambBus=AC.createGain();
  const warm=AC.createBiquadFilter();warm.type='lowpass';warm.frequency.value=6500;warm.Q.value=.5;
  const dry=AC.createGain();dry.gain.value=.9;const wet=AC.createGain();wet.gain.value=.17;const conv=AC.createConvolver();conv.buffer=room(AC);
  master.connect(warm);warm.connect(dry);dry.connect(AC.destination);warm.connect(conv);conv.connect(wet);wet.connect(AC.destination);ambBus.connect(AC.destination);
  SY=makeSynth(AC,master);SYA=makeSynth(AC,ambBus);
  AC.onstatechange=()=>{hint();updAmb()};setVol();
 }catch(e){AC=null}
 return AC;
}
function setVol(){if(!master)return;const g=S.muted?0:Math.pow(S.vol/100,1.7),t=AC.currentTime;master.gain.setTargetAtTime(g,t,.03);ambBus.gain.setTargetAtTime(g,t,.3)}
function unlock(){const a=audio();if(a&&a.state!=='running')a.resume().then(()=>{hint();updAmb()},()=>{})}
window.fcAudioState=()=>AC?AC.state:'none'; /* for the Focus page's sound test */
function hint(){$('#hint').hidden=!(AC&&AC.state!=='running'&&!S.muted&&(S.tick!=='off'||S.amb!=='off'))}
function can(){return AC&&AC.state==='running'&&!S.muted}
function chime(kind){
 if(!can())return;const t=AC.currentTime+.05;
 if(kind==='done'&&S.alarmSound==='custom'&&CUST.alarm){playBuf(CUST.alarm,t,.85,20);return}
 const seq={done:[[784,0],[659,.55],[523,1.1],[784,2.6],[659,3.15],[523,3.7]],focus:[[659,0],[880,.5]],hour:[[523,0],[392,.8]]}[kind]||[];
 seq.forEach(([f,d])=>SY.bell(t+d,f,kind==='hour'?.16:.24));
}
function isRunning(){return mode==='timer'?T.running:mode==='stopwatch'?W.running:mode==='focus'?F.running:false}
function tk(t,o,st){st=st||S.tick;const k=(TRIM[st]||1)*Math.pow(S.tickVol/100,1.5)*(NIGHT?.45:1);if(k<=0||!SY)return;if(st==='custom'){if(CUST.tick)playBuf(CUST.tick,t,Math.min(1,k*.9),1.2);return}if(SY.tick[st])SY.tick[st](t,o,k,S.speed*.0009)}
let QUIET_TICK=false; /* the Focus page's water clock is ticking with its drops */
function tickSound(r){
 if(QUIET_TICK||document.hidden||!can()||!TRIM[S.tick])return;
 if(!(mode==='clock'?S.tickClock:isRunning()))return;
 const t=AC.currentTime+.004;
 if(S.tick==='flap'){if(r.fl)tk(t,0)}else tk(t,r.sec&1);
}
function preview(){
 const a=audio();if(!a)return;
 if(S.tick==='off'){toast('Tick sound is off');return}
 if(S.muted){toast('Sound is muted');return}
 const go=()=>{const t=AC.currentTime+.08;for(let i=0;i<3;i++)tk(t+i,i&1)};
 a.state==='running'?go():a.resume().then(go,()=>{});
}
function updAmb(){if(!AC||!SYA||AC.state!=='running')return;const want=S.amb!=='off'&&!S.muted&&(S.ambWhen==='always'||(F.running&&F.phase==='focus'));SYA.ambient(want?S.amb:null,Math.pow(S.ambVol/100,1.7)*.9)}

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
 if(!anim||old===null||reduce.matches||STILL||document.hidden||!c.ft.animate){st.textContent=sb.textContent=ft.textContent=fb.textContent=v;c.el.classList.remove('go');return true}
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
 const tb=S.wall||BARE?0:64,cb=S.wall||BARE?0:$('#ctrl').offsetHeight+10;
 const cwK=pair?1.18:.74,dgK=.055,ggK=pair?.13:.2;
 let wk=pair?nG*cwK+(nG-1)*ggK:nG*(2*cwK+dgK)+(nG-1)*ggK;
 if(mode==='stopwatch')wk+=.42;
 const extra=BARE?0:(S.showDay&&mode==='clock'?58:0)+(S.board!=='off'?Math.min(110,innerHeight*.12):0)+(!(E&&innerHeight<760)&&((S.world.length&&mode==='clock')||(E&&EXTCD?EXTCD.length:S.countdowns.length))?46:0);
 let ch=Math.min((innerWidth-32)*.95/wk,(innerHeight-tb-cb-(BARE?28:110)-extra)/1.34)*(BARE?100:S.size)/100;
 ch=Math.max(48,Math.floor(ch));
 const cw=Math.round(ch*cwK),fs=Math.min(ch*.6/f.h,pair?cw*.86/(2*f.w):cw*.8/f.w);
 p.setProperty('--tb',tb+'px');p.setProperty('--cb',cb+'px');p.setProperty('--ch',ch+'px');p.setProperty('--cw',cw+'px');p.setProperty('--fs',fs.toFixed(1)+'px');
 p.setProperty('--r',(ch*(S.style==='soft'?.13:S.style==='flat'?.05:.075)).toFixed(1)+'px');
 p.setProperty('--gg',Math.round(ch*ggK)+'px');p.setProperty('--dg',Math.round(ch*dgK)+'px');p.setProperty('--pw',Math.round(ch*wk)+'px');
 p.setProperty('--ff','fc-'+S.font);p.setProperty('--bw',Math.round(Math.max(14,Math.min(30,ch*.13)))+'px');boardKey='';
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
/* Day progress: today, the working day and the year, as three slim meters under the date */
let DPK='';
function dayProg(d){
 const el=$('#dayp');if(!el)return;
 const on=S.showDay&&mode==='clock';el.hidden=!on;if(!on){DPK='';return}
 const now=d.getTime(),a=new Date(d);a.setHours(0,0,0,0);const b=new Date(a);b.setDate(b.getDate()+1);
 const mm=s=>{const q=String(s||'').split(':').map(Number);return(q[0]||0)*60+(q[1]||0)};
 const ws=new Date(a),we=new Date(a);ws.setMinutes(mm(S.wFrom));we.setMinutes(mm(S.wTo));
 const y0=new Date(d.getFullYear(),0,1),y1=new Date(d.getFullYear()+1,0,1);
 const day=(now-a)/(b-a),yr=(now-y0)/(y1-y0),days=Math.ceil((y1-now)/864e5);
 let wp,wt;
 if(we<=ws){wp=-1;wt='Set your hours'}
 else if(now<ws){wp=0;wt='Starts in '+hm(ws-now)}
 else if(now>=we){wp=1;wt='Done for today'}
 else{wp=(now-ws)/(we-ws);wt=hm(we-now)+' left'}
 const rows=[['Today',day,hm(b-now)+' left'],['Working day',wp,wt],[String(d.getFullYear()),yr,days+(days===1?' day':' days')+' left']];
 const key=rows.map(r=>(r[1]<0?'-':Math.floor(r[1]*1000))+r[2]).join('|');if(key===DPK)return;DPK=key;
 el.innerHTML=rows.map(([l,p,t])=>'<div class="dp'+(p>=1?' full':'')+'"><div class="dp-h"><span>'+esc(l)+'</span><b>'+(p<0?'–':Math.floor(p*100)+'%')+'</b></div><div class="dp-bar" role="progressbar" aria-label="'+esc(l)+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+(p<0?0:Math.floor(p*100))+'"><i style="transform:scaleX('+Math.max(0,Math.min(1,p)).toFixed(4)+')"></i></div><div class="dp-t">'+esc(t)+'</div></div>').join('');
}
function meta(v){
 const now=Date.now();let k='',sub='',p=-1,inf='',title='Flip clock timer';
 if(mode==='clock'){
  const d=new Date(now);
  if(S.showDate)sub=d.toLocaleDateString([],{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  dayProg(d);
  const na=nextAlarm();if(na)inf=(inf?inf+' · ':'')+'Alarm '+(dk(na)===dk(d)?'':na.toLocaleDateString([],{weekday:'short'})+' ')+fmtT(na);
 }else if(mode==='timer'){
  const r=trem();k='Timer · '+lab(T.dur);
  sub=T.done?"Time's up":T.running?'Ends at '+fmtT(T.endAt):r<T.dur?'Paused':'Ready';
  p=T.dur?1-r/T.dur:0;if(T.running)title=v.g.join(':')+' · Timer';
 }else if(mode==='stopwatch'){
  const n=W.laps.length;k='Stopwatch';sub=n?n+(n>1?' laps':' lap'):W.running?'Running':wel()?'Paused':'Ready';
 }else{
  const r=frem(),d=fdur(),ts=todayStats(),done=F.phase==='long'?S.fEvery:F.n%S.fEvery,sb=F.phase==='focus'&&LOG.subjects.find(x=>x.id===F.sid);
  k=PH[F.phase]+'<span class="dots" role="img" aria-label="'+done+' of '+S.fEvery+' sessions in this round">'+Array.from({length:S.fEvery},(_,i)=>'<i'+(i<done?' class="on"':'')+'></i>').join('')+'</span>';
  sub=(sb?sb.name+' · ':'')+(F.running?(F.phase==='focus'?'Break at ':'Focus resumes at ')+fmtT(F.endAt):r<d?'Paused':'Ready');
  p=1-r/d;
  inf='Today · '+(ts.n?ts.n+(ts.n>1?' sessions':' session'):'no sessions yet')+' · '+fmtM(ts.ms)+' of your '+fmtM(S.goal*60000)+' goal';
  if(F.running)title=v.g.join(':')+' · '+PH[F.phase];
  document.querySelectorAll('#phases button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.p===F.phase));
 }
 if(kHTML!==k){kHTML=k;kick.innerHTML=k}
 txt(subEl,sub);txt(info,inf);renderChips();renderBoard();
 prog.hidden=p<0;if(p>=0){if(jump){pf.style.transition='none'}pf.style.transform='scaleX('+Math.min(1,Math.max(0,p)).toFixed(4)+')';if(jump){jump=false;pf.offsetWidth;pf.style.transition=''}}
 if(document.title!==title)document.title=title;
 txt($('#tGo'),T.running?'Pause':T.done?'Restart':T.rem<T.dur&&T.rem>0?'Resume':'Start');
 txt($('#wGo'),W.running?'Pause':wel()?'Resume':'Start');
 txt($('#fGo'),F.running?'Pause':frem()<fdur()?'Resume':'Start');
 doneBtn('#tDone',T.t0&&!T.done?segMs(T.segs,T.running?T.seg:0):-1);
 doneBtn('#wDone',wel()>0?wel():-1);
 doneBtn('#fDone',F.phase==='focus'&&F.cur?segMs(F.cur.segs,F.seg):-1);
}
/* time in finished segments plus the one running now */
function segMs(segs,open){return (segs||[]).reduce((a,g)=>a+g[1]-g[0],0)+(open?Date.now()-open:0)}
function doneBtn(sel,ms){const b=$(sel);if(!b)return;b.hidden=ms<0;txt(b,ms>=60000?'Done · '+fmtM(ms):'Done')}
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
 alarmsDue(d).forEach(a=>fireAlarm(a.label||'Alarm',d));
 if(SNOOZE&&Date.now()>=SNOOZE){SNOOZE=0;fireAlarm('Snoozed alarm',d)}
 if(nightOn()!==NIGHT)applyNight();
}
function arm(){
 clearTimeout(ET);clearTimeout(EF);
 if(T.running)ET=setTimeout(timerEnd,Math.max(0,T.endAt-Date.now()));
 if(F.running)EF=setTimeout(focusEnd,Math.max(0,F.endAt-Date.now()));
}
function changed(){save();arm();loop(false);updAmb()}
function ringAll(){cards.forEach(c=>c.el.classList.add('ring'));clearTimeout(RT);RT=setTimeout(unring,6200)}
function unring(){clearTimeout(RT);document.querySelectorAll('.card.ring').forEach(c=>c.classList.remove('ring'))}
function csLoop(){
 cancelAnimationFrame(RAF);
 const f=()=>{if(csEl)txt(csEl,'.'+pad(Math.floor(wel()/10)%100));if(mode==='stopwatch'&&W.running&&!document.hidden)RAF=requestAnimationFrame(f)};
 f();
}

/* timer */
function tSeg(end){if(T.seg){T.segs=(T.segs||[]).concat([[T.seg,end]]);T.seg=0}}
function tClear(){T.t0=0;T.seg=0;T.segs=[]}
function tGo(){
 const now=Date.now();
 if(T.running){T.rem=trem();T.running=false;tSeg(now)}
 else{if(T.done||T.rem<=0){T.rem=T.dur;T.done=false;unring();tClear()}if(T.rem<=0)return;T.endAt=now+T.rem;T.running=true;if(!T.t0)T.t0=now;T.seg=now}
 changed();
}
function tReset(){T.running=false;T.rem=T.dur;T.done=false;tClear();jump=true;unring();changed()}
function tSet(ms){ms=Math.max(1000,Math.min(ms,86399000));T.dur=T.rem=ms;T.running=false;T.done=false;tClear();jump=true;unring();changed();marks()}
function tAdd(ms){
 if(T.done){tSet(ms);return}
 if(T.running){T.endAt+=ms;T.dur+=ms}else{T.rem+=ms;T.dur+=ms}
 changed();marks();
}
/* Done: stop before the time is up and keep the time so far */
function tDone(){
 const now=Date.now();
 if(T.running){T.rem=trem();T.running=false;tSeg(now)}
 saveRun('timer',T.segs);
 T.rem=T.dur;T.done=false;tClear();jump=true;unring();changed();
}
function timerEnd(){
 if(!T.running)return;if(T.endAt-Date.now()>40){arm();return}
 tSeg(T.endAt);T.running=false;T.rem=0;T.done=true;saveRun('timer',T.segs,true);tClear();changed();chime('done');ringAll();toast("Time's up · session saved");
}
/* a finished timer or stopwatch run goes to the log (or to Habitus when embedded) */
function saveRun(kind,segs,quiet){
 segs=(segs||[]).filter(g=>g&&g[1]>g[0]);
 const ms=segs.reduce((a,g)=>a+g[1]-g[0],0),name=kind==='timer'?'Timer':'Stopwatch';
 if(ms<60000){if(!quiet)toast(name+' stopped. Under a minute, so nothing was saved');return null}
 const x={id:uid(),t0:segs[0][0],t1:segs[segs.length-1][1],ms,sid:'',pg:0,done:true,segs,kind};
 if(E){SENT.push(x);bridge(kind==='timer'?'timer-complete':'stopwatch-finished',{clockId:x.id,durationMs:ms,elapsedMs:ms,startedAt:x.t0,endedAt:x.t1,done:true,laps:kind==='stopwatch'?W.laps.slice():[]})}
 else{LOG.sessions.push(x);LOG.sessions.sort((a,b)=>a.t0-b.t0);saveLog();if(insOpen())renderIns(true)}
 if(!quiet)toast(name+' session saved · '+fmtM(ms));
 return x;
}
/* stopwatch */
function wGo(){const now=Date.now();if(W.running){W.acc=wel();W.running=false;W.segs=(W.segs||[]).concat([[W.start,now]])}else{W.start=now;W.running=true}changed();csLoop()}
function wDone(){const now=Date.now();if(W.running){W.acc=wel();W.running=false;W.segs=(W.segs||[]).concat([[W.start,now]])}saveRun('stopwatch',W.segs);W.acc=0;W.start=0;W.laps=[];W.segs=[];renderLaps();changed();csLoop()}
function wLap(){const e=wel();if(!e)return;const prev=W.laps.length?W.laps[0].t:0;W.laps.unshift({n:W.laps.length+1,l:e-prev,t:e});if(W.laps.length>99)W.laps.length=99;renderLaps();changed()}
function wReset(){if(wel()>=30000)bridge('stopwatch-finished',{elapsedMs:wel(),laps:W.laps.slice()});W.acc=0;W.start=0;W.running=false;W.laps=[];W.segs=[];renderLaps();changed();csLoop()}
function renderLaps(){
 const L=W.laps;let b=-1,w=-1;
 if(L.length>2){const ls=L.map(x=>+x.l);b=Math.min(...ls);w=Math.max(...ls)}
 $('#laps').innerHTML=L.map(x=>'<div class="lap'+(+x.l===b?' best':+x.l===w?' worst':'')+'"><span>Lap '+(+x.n)+'</span><span>'+fmtMs(+x.l)+'</span><span>'+fmtMs(+x.t)+'</span></div>').join('');
}
/* focus sessions and the reading log */
function closeSeg(end){if(F.seg&&F.cur)F.cur.segs.push([F.seg,end||Date.now()]);F.seg=0}
function finalize(done,end){
 if(BARE){F.cur=null;F.seg=0;return}
 closeSeg(end);const c=F.cur;F.cur=null;if(!c)return;
 const ms=c.segs.reduce((a,g)=>a+g[1]-g[0],0);
 if(ms<=0||(!done&&ms<60000))return;
 const x={id:uid(),t0:c.t0,t1:c.segs[c.segs.length-1][1],ms,sid:c.sid||'',pg:+c.pg||0,done:!!done,segs:c.segs};
 if(E){SENT.push(x);const t=titles().find(y=>y.id===x.sid);bridge(done?'focus-complete':'focus-stopped',{clockId:x.id,durationMs:ms,startedAt:x.t0,endedAt:x.t1,bookId:x.sid||null,subject:t?t.name:'',pages:x.pg,done:!!done});return}
 LOG.sessions.push(x);LOG.sessions.sort((a,b)=>a.t0-b.t0);saveLog();if(insOpen())renderIns(true);
}
function fGo(){
 if(F.running){F.rem=frem();F.running=false;closeSeg();bridge('focus-paused',{phase:F.phase,remMs:F.rem})}
 else{if(!(F.rem>0))F.rem=fdur();const now=Date.now();F.endAt=now+F.rem;F.running=true;if(F.phase==='focus'){if(!F.cur)F.cur={t0:now,segs:[],sid:F.sid,pg:0};F.seg=now}bridge('focus-resumed',{phase:F.phase,remMs:F.rem})}
 changed();readUI();
}
/* Done: finish this focus session now; it counts as completed */
function fDone(){
 if(F.phase!=='focus'||!F.cur)return;
 const now=Date.now(),ms=segMs(F.cur.segs,F.seg),had=F.cur.sid;
 if(ms<60000){F.cur=null;F.seg=0;F.running=false;F.rem=fdur();jump=true;changed();readUI();toast('Under a minute, so nothing was saved');return}
 if(F.running){F.running=false}
 finalize(true,now);F.n++;
 const next=F.n%S.fEvery===0?'long':'short';
 toast('Session saved · '+fmtM(ms)+'. Time for a '+(next==='long'?'long':'short')+' break'+(had?'. You can add the pages you read.':'.'));
 F.phase=next;F.rem=fdur();jump=true;
 if(S.fAuto&&!E)fGo();else{changed();readUI()}
}
function fReset(){if(F.phase==='focus')finalize(false);F.running=false;F.rem=fdur();jump=true;changed();readUI()}
function fPhase(p){if(!PH[p])return;if(F.phase==='focus')finalize(false);F.phase=p;F.running=false;F.rem=fdur();jump=true;changed();readUI()}
function fSkip(){if(F.phase==='focus')finalize(false);F.phase=F.phase==='focus'?'short':'focus';F.running=false;F.rem=fdur();if(S.fAuto&&!E)fGo();else{changed();readUI()}}
function focusEnd(){
 if(!F.running)return;if(F.endAt-Date.now()>40){arm();return}
 if(BARE){F.running=false;F.rem=0;changed();readUI();return}
 let next;
 if(F.phase==='focus'){const had=F.cur&&F.cur.sid;finalize(true,F.endAt);F.n++;next=F.n%S.fEvery===0?'long':'short';toast('Session saved. Time for a '+(next==='long'?'long':'short')+' break'+(had?'. You can add the pages you read.':'.'))}
 else{next='focus';toast('Break over. Back to focus')}
 chime('focus');F.phase=next;F.running=false;F.rem=fdur();
 if(S.fAuto&&!E)fGo();else{changed();readUI()}
}
let CAUGHT=null;
function catchUp(){
 const now=Date.now();
 if(T.running&&T.endAt<=now){tSeg(T.endAt);T.running=false;T.rem=0;T.done=true;CAUGHT=saveRun('timer',T.segs,true);tClear()}
 if(F.running&&F.endAt<=now){
  if(F.phase==='focus'){finalize(true,F.endAt);F.n++;F.phase=F.n%S.fEvery===0?'long':'short'}else F.phase='focus';
  F.running=false;F.rem=fdur();
 }
}
function todayStats(){
 const a=midnight(Date.now()).getTime();let ms=0,n=0;
 const add=x=>eachPiece(x,(d,m)=>{if(d.getTime()>=a)ms+=m});
 const LL=LOG.sessions.concat(SENT);
 for(let i=LL.length-1;i>=0;i--){const x=LL[i];if(x.t0<a-86400000)break;if(x.t1>=a){add(x);if(x.done&&x.t0>=a)n++}}
 if(F.cur){const segs=F.cur.segs.slice();if(F.seg)segs.push([F.seg,Date.now()]);if(segs.length)add({segs})}
 return{ms,n};
}
function titles(){return E&&TITLES?TITLES:LOG.subjects}
function pgTarget(){
 if(F.cur)return{o:F.cur,saved:0};
 if(E){const x=SENT[SENT.length-1];return x&&Date.now()-x.t1<3*3600000?{o:x,saved:2}:null}
 const x=LOG.sessions[LOG.sessions.length-1];if(x&&!x.man&&Date.now()-x.t1<3*3600000)return{o:x,saved:1};return null;
}
function pgSet(v,rel){
 const tg=pgTarget();if(!tg)return;let n=rel?(+tg.o.pg||0)+v:Math.round(v);if(isNaN(n))n=0;tg.o.pg=Math.max(0,Math.min(5000,n));
 if(tg.saved===2)bridge('session-pages',{clockId:tg.o.id,pages:tg.o.pg});else if(tg.saved)saveLog();else save();
 readUI();if(insOpen())renderIns(true);
}
function readUI(){
 const sb=titles().find(x=>x.id===F.sid);
 $('#subjName').textContent=sb?sb.name:'Choose what you’re reading';
 $('#subjDot').style.background=sb?scol(sb.id,{subjects:titles()}):'transparent';
 const tg=pgTarget(),inp=$('#pgIn');
 [inp,$('#pgMinus'),$('#pgPlus')].forEach(x=>x.disabled=!tg);
 if(document.activeElement!==inp)inp.value=tg?(+tg.o.pg||0):0;
 $('#pgLab').textContent=tg&&tg.saved?'Pages, last session':'Pages';
 boardKey='';
}
function subjMenu(o){
 const m=$('#subjMenu');if(o===undefined)o=m.hidden;m.hidden=!o;$('#subjBtn').setAttribute('aria-expanded',String(o));if(!o)return;
 const last=new Map();LOG.sessions.forEach(x=>{if(x.sid)last.set(x.sid,Math.max(last.get(x.sid)||0,+x.t1))});
 const all=titles(),list=E?all.slice():all.filter(x=>!x.hide).map((x,i)=>[x,last.get(x.id)||i]).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);
 const L=$('#subjList');L.textContent='';
 if(!list.length){const p=document.createElement('p');p.className='mnote';p.textContent=E?'Add a book here and it is added to your Habitus books.':'Add the book, course or topic you are about to read. It stays in this list for next time.';L.appendChild(p)}
 const add=(id,name,col)=>{const b=document.createElement('button');b.type='button';b.className='sopt';b.setAttribute('role','menuitemradio');b.setAttribute('aria-checked',String(F.sid===id));b.dataset.sid=id;const i=document.createElement('i');i.style.background=col;const sp=document.createElement('span');sp.textContent=name;b.append(i,sp);L.appendChild(b)};
 list.forEach(x=>add(x.id,x.name,scol(x.id,{subjects:all})));add('','No title','transparent');
 setTimeout(()=>{const f=list.length?L.querySelector('[aria-checked=true]')||L.querySelector('.sopt'):$('#subjNew');if(f)f.focus({preventScroll:true})},40);
}
function pickSubj(id){F.sid=id;if(F.cur)F.cur.sid=id;save();readUI();subjMenu(false);loop(false);if(E)bridge('pick-title',{bookId:id||null})}
function addSubj(v){
 v=String(v||'').trim().slice(0,60);if(!v){$('#subjNew').focus();return}
 if(E){bridge('add-title',{title:v});$('#subjNew').value='';subjMenu(false);toast('Adding “'+v+'” to your Habitus books');return}
 let x=LOG.subjects.find(y=>y.name.toLowerCase()===v.toLowerCase());
 if(x)x.hide=false;else{x={id:uid(),name:v,c:LOG.subjects.length<8?LOG.subjects.length:8};LOG.subjects.push(x)}
 saveLog();$('#subjNew').value='';pickSubj(x.id);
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
/* an embedded bare clock never saves; it takes sound settings changed in the full clock */
addEventListener('storage',e=>{
 if(!BARE||e.key!=='fc.s')return;
 const n=store.get('fc.s')||{};
 ['tick','tickVol','vol','muted','amb','ambVol','ambWhen','chime'].forEach(k=>{if(k in n)S[k]=n[k]});
 S.tick=({soft:'wood',tock:'muffle'})[S.tick]||S.tick;if(S.tick!=='off'&&!TRIM[S.tick])S.tick='wood';
 if(!['off','rain','brown','ocean'].includes(S.amb))S.amb='off';
 setVol();updAmb();
});
function applyAll(){
 applyTheme();body.dataset.style=S.style;body.classList.toggle('wall',S.wall);
 $('#bg').className=S.bg;root.style.setProperty('--dim',S.dim/100);
 if(S.bg==='image')loadImg();
 setVol();hint();soundIcon();wake();applyNight();
 render(true);fit();boardKey='';chipsKey='';renderBoard();renderChips();
 const tk2=S.theme+theme().d;if(insOpen()&&tk2!==lastTK)renderIns(false);lastTK=tk2;
}
function setS(k,v){
 S[k]=v;
 if(['fFocus','fShort','fLong'].includes(k)&&!F.running)F.rem=fdur();
 if(k==='tick'&&TRIM[v]){unlock();if(can())tk(AC.currentTime+.03,0,v)}
 if(k==='tickVol'&&can()&&TRIM[S.tick]){const n=Date.now();if(n-lastPrev>280){lastPrev=n;tk(AC.currentTime+.02,0)}}
 if(k==='amb'&&v!=='off'){unlock();if(S.ambWhen==='focus'&&!(F.running&&F.phase==='focus'))toast('Ambient sound plays while a focus session runs')}
 if(k==='wall'||k==='autoHide')show();
 if(k==='board'||k==='boardText'){boardKey=''}
 const pi=document.getElementById('s-'+k);if(pi&&pi!==document.activeElement){if(pi.type==='checkbox')pi.checked=!!v;else if(pi.type!=='file')pi.value=v}
 applyAll();whenRows();save();updAmb();
 if((k==='goal'||k==='streakMin')&&insOpen())renderIns(false);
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
  {k:'showDay',t:'tog',l:'Day progress',note:'How much of today, your working day and the year has passed.'},
  {k:'wFrom',t:'time',l:'Working day from',when:s=>s.showDay},
  {k:'wTo',t:'time',l:'Until',when:s=>s.showDay}
 ]],
 ['Clock',[
  {k:'h24',t:'tog',l:'24-hour time'},
  {k:'secs',t:'tog',l:'Show seconds'},
  {k:'lead',t:'tog',l:'Leading zero on hours',when:s=>!s.h24},
  {k:'ampm',t:'tog',l:'AM/PM label',when:s=>!s.h24},
  {k:'chime',t:'tog',l:'Soft chime every hour'},
  {k:'night',t:'tog',l:'Night dimming',note:'Dims the screen and softens the ticks between the times below.'},
  {k:'nFrom',t:'time',l:'Dim from',when:s=>s.night},
  {k:'nTo',t:'time',l:'Until',when:s=>s.night},
  {k:'nDim',t:'range',l:'How dark',min:10,max:85,step:1,u:'%',when:s=>s.night}
 ]],
 ['Alarms',[{k:'alarms',t:'alarms'}]],
 ['World clocks',[{k:'world',t:'world'}]],
 ['Countdowns',[{k:'countdowns',t:'cds'}]],
 ['Message board',[
  {k:'board',t:'seg',l:'Show above the clock',o:[['off','Off'],['book','My book'],['quote','Quotes'],['text','My words']]},
  {k:'boardText',t:'text',l:'Your words',when:s=>s.board==='text'}
 ]],
 ['Sound',[
  {k:'tick',t:'seg',l:'Tick sound',o:[['off','Off'],['wood','Soft wood'],['muffle','Muffled clock'],['drop','Water drop'],['glass','Glass'],['flap','Flap'],['custom','My sound']]},
  {k:'tickVol',t:'range',l:'Tick volume',min:0,max:100,step:1,u:'%',when:s=>s.tick!=='off'},
  {k:'tickClock',t:'tog',l:'Tick in clock mode',note:'Timer, stopwatch and focus tick only while they run.'},
  {k:'prev',t:'btn',l:'Hear it',b:'Play 3 ticks',id:'sPrev'},
  {k:'amb',t:'seg',l:'Ambient sound',o:[['off','Off'],['rain','Rain'],['brown','Brown noise'],['ocean','Ocean']]},
  {k:'ambVol',t:'range',l:'Ambient volume',min:0,max:100,step:1,u:'%',when:s=>s.amb!=='off'},
  {k:'ambWhen',t:'seg',l:'Play ambient sound',o:[['focus','During focus'],['always','All the time']],when:s=>s.amb!=='off'},
  {k:'alarmSound',t:'seg',l:'Alarm and timer sound',o:[['bells','Soft bells'],['custom','My sound']]},
  {k:'snd',t:'snds'},
  {k:'vol',t:'range',l:'Overall volume',min:0,max:100,step:1,u:'%'}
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
  {k:'goal',t:'num',l:'Daily focus goal (minutes)',min:5,max:720},
  {k:'streakMin',t:'num',l:'Minutes that count a streak day',min:1,max:240},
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
 if(it.t==='alarms')return'<div data-row="alarms">'+alarmsHTML()+'</div>';
 if(it.t==='world')return'<div data-row="world">'+worldHTML()+'</div>';
 if(it.t==='cds')return'<div data-row="countdowns">'+countdownsHTML()+'</div>';
 if(it.t==='snds')return soundsHTML();
 let c='';
 if(it.t==='text')c='<input type="text" class="tx" id="'+id+'" data-k="'+it.k+'" maxlength="80" value="'+esc(v)+'" aria-label="'+it.l+'">';
 else if(it.t==='range')c='<div class="rg"><input type="range" id="'+id+'" data-k="'+it.k+'" min="'+it.min+'" max="'+it.max+'" step="'+it.step+'" value="'+esc(v)+'" aria-label="'+it.l+'"><output>'+esc(v)+it.u+'</output></div>';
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
 if((k==='nFrom'||k==='nTo'||k==='wFrom'||k==='wTo')&&!/^\d\d:\d\d$/.test(v))return;
 if(k==='tick'&&v==='custom'&&!CUST.tick){toast('Choose your tick sound below first');return}
 if(k==='alarmSound'&&v==='custom'&&!CUST.alarm){toast('Choose your alarm sound below first');return}
 setS(k,v);
});
PB.addEventListener('change',e=>{const el=e.target;if(el.type==='number'&&el.dataset.k)el.value=S[el.dataset.k];if(el.id==='s-img'&&el.files&&el.files[0])pickImg(el.files[0])});
PB.addEventListener('click',e=>{
 const b=e.target.closest('button[data-k]');
 if(b){if(b.dataset.v==='custom'&&((b.dataset.k==='tick'&&!CUST.tick)||(b.dataset.k==='alarmSound'&&!CUST.alarm))){toast('Choose your sound below first');return}setS(b.dataset.k,b.dataset.v);b.parentElement.querySelectorAll('button[data-k]').forEach(x=>x.setAttribute('aria-pressed',x===b));return}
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
 if(isOpen()||insOpen()||!$('#subjMenu').hidden||document.querySelector('.ctl button:hover,.ctl input:hover,.ctl label:hover,#laps:hover')||(a&&a.matches&&a.matches('input,select'))){HT=setTimeout(autoHide,2500);return}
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
on('#tGo',tGo);on('#tDone',tDone);on('#tReset',tReset);on('#tAdd',()=>tAdd(60000));
on('#wGo',wGo);on('#wDone',wDone);on('#wLap',wLap);on('#wReset',wReset);
/* Back: to Habitus from the full page; closes the clock window inside Habitus */
function backUI(){const b=$('#bBack');if(!b)return;b.hidden=URLWALL||LIVELY||(E&&!OVERLAY);b.title=E?'Close the clock':'Back to Habitus';b.setAttribute('aria-label',b.title)}
on('#bBack',e=>{
 if(document.fullscreenElement&&document.exitFullscreen)document.exitFullscreen().catch(err=>void err);
 if(E){e.preventDefault();bridge('close',{});return}
 let fromApp=false;
 try{const r=document.referrer?new URL(document.referrer):null;fromApp=!!r&&r.origin===location.origin&&!/clock\.html$/.test(r.pathname)}catch(err){void err}
 if(fromApp&&history.length>1){e.preventDefault();history.back()} /* keeps your place in Habitus */
});
backUI();
on('#fGo',fGo);on('#fDone',fDone);on('#fSkip',fSkip);on('#fReset',fReset);
on('#bSound',()=>setS('muted',!S.muted));on('#bFull',full);on('#bSet',()=>panel());on('#pClose',()=>panel(false));on('#hint',unlock);
on('#sReset',()=>{const m=S.muted;S=Object.assign({},DEF,{muted:m});if(!F.running)F.rem=fdur();applyAll();renderPanel();save();toast('Settings reset')});
$('#phases').addEventListener('click',e=>{const b=e.target.closest('button');if(b)fPhase(b.dataset.p)});
$('#dock').addEventListener('click',e=>{const b=e.target.closest('.tab');if(b)setMode(b.dataset.m)});
on('#bIns',()=>ins());on('#insBtn',()=>ins());on('#insClose',()=>ins(false));on('#subjBtn',()=>subjMenu());
$('#subjList').addEventListener('click',e=>{const b=e.target.closest('[data-sid]');if(b)pickSubj(b.dataset.sid)});
$('#subjAdd').addEventListener('submit',e=>{e.preventDefault();addSubj($('#subjNew').value)});
on('#pgMinus',()=>pgSet(-1,1));on('#pgPlus',()=>pgSet(1,1));$('#pgIn').addEventListener('change',e=>pgSet(+e.target.value,0));
['pointermove','pointerdown','wheel','touchstart'].forEach(n=>addEventListener(n,activity,{passive:true}));
addEventListener('pointerdown',e=>{unlock();if(isOpen()&&!e.target.closest('#panel,#bSet'))panel(false);if(!$('#subjMenu').hidden&&!e.target.closest('#subjMenu,#subjBtn'))subjMenu(false)});
addEventListener('dblclick',e=>{if(e.target.closest('.ctl'))return;if(S.wall)show();else full()});
addEventListener('keydown',e=>{
 if(BARE)return;
 unlock();
 if(e.ctrlKey||e.metaKey||e.altKey)return;
 const tg=e.target,k=e.key,low=(k||'').toLowerCase();
 if(k==='Escape'&&!$('#subjMenu').hidden){subjMenu(false);$('#subjBtn').focus();e.preventDefault();return}
 if(tg.closest&&tg.closest('input,select,textarea'))return;
 if(insOpen()&&!isOpen()){if(k==='Escape'||low==='i'){ins(false);e.preventDefault()}return}
 if(tg.closest&&tg.closest('#panel')&&(k===' '||k==='Enter'))return;
 if(k==='Enter'&&tg.closest&&tg.closest('button,label'))return;
 if(k===' '&&tg.blur&&tg!==body)tg.blur();
 let used=true;
 if(k===' ')act('go');
 else if(low==='r')act('reset');
 else if(low==='l'){if(mode==='stopwatch')wLap()}
 else if(low==='d'){const f={timer:tDone,stopwatch:wDone,focus:fDone}[mode];const b=$({timer:'#tDone',stopwatch:'#wDone',focus:'#fDone'}[mode]||'#x');if(f&&b&&!b.hidden)f()}
 else if(low==='f')full();
 else if(low==='m')setS('muted',!S.muted);
 else if(low==='s'||k===',')panel();
 else if(low==='i')ins();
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

/* ---------- insights: charts of the reading log ---------- */
const PAL={d:['#338ced','#e76624','#00a888','#d28e05','#e24d8b','#0aac23','#9887ef','#eb6263'],l:['#257de0','#f47230','#00b894','#f2a600','#ee7fac','#008a17','#6a4ce2','#ec4647']},GRAY={d:'#6f7177',l:'#a3a49f'};
const INS=$('#ins'),TIP=$('#tip');
let RNG=30,demo=false,DEMO=null,insC=null,insDays=null,TIPS={},insTimer=0,DLNS=null,lastTK='',insW={},insRaf=0;
const D=()=>demo?DEMO:LOG;
const mo=()=>theme().d?'d':'l';
function scol(id,L){const x=(L||D()).subjects.find(y=>y.id===id);return x&&x.c<8?PAL[mo()][x.c]:GRAY[mo()]}
function sname(id,L){if(!id)return'No title';const x=(L||D()).subjects.find(y=>y.id===id);return x?x.name:'Removed title'}
function slot(id){const x=D().subjects.find(y=>y.id===id);return x?x.c:99}
function insOpen(){return INS.classList.contains('open')}
function ins(o){
 o=o===undefined?!insOpen():o;if(o&&E){bridge('open-insights');return}INS.classList.toggle('open',o);INS.setAttribute('aria-hidden',String(!o));clearInterval(insTimer);hideTip();
 if(o){panel(false);subjMenu(false);show();renderIns(true);insTimer=setInterval(()=>renderIns(false),30000);setTimeout(()=>$('#insClose').focus({preventScroll:true}),60)}
}
/* split each focused stretch at hour boundaries, so days and hours add up exactly */
function eachPiece(x,cb){const sg=x.segs&&x.segs.length?x.segs:[[x.t1-x.ms,x.t1]];for(const g of sg){let a=+g[0];const b=+g[1];let k=0;while(a<b&&k++<2000){const d=new Date(a),nx=new Date(a);nx.setMinutes(60,0,0);const e=Math.min(b,nx.getTime());cb(d,e-a);a=e}}}
function allSessions(){const L=D().sessions.slice();if(!demo&&F.cur){const segs=F.cur.segs.slice();if(F.seg)segs.push([F.seg,Date.now()]);const ms=segs.reduce((a,g)=>a+g[1]-g[0],0);if(ms>0)L.push({id:'live',t0:F.cur.t0,t1:Date.now(),ms,sid:F.cur.sid||'',pg:+F.cur.pg||0,segs,done:false})}return L}
function crunch(){
 const ss=allSessions(),day=new Map();let first=Infinity;
 const get=k=>{let o=day.get(k);if(!o){o={ms:0,n:0,pg:0,sub:new Map()};day.set(k,o)}return o};
 ss.forEach(x=>{const id=x.sid||'';eachPiece(x,(d,ms)=>{const o=get(dk(d));o.ms+=ms;o.sub.set(id,(o.sub.get(id)||0)+ms);if(+d<first)first=+d});const o=get(dk(new Date(x.t0)));o.n++;o.pg+=+x.pg||0});
 return{ss,day,first};
}
function streaks(C){
 const th=S.streakMin*60000,ok=d=>{const q=C.day.get(dk(d));return!!q&&q.ms>=th};
 let cur=0,d=midnight(Date.now());if(!ok(d))d=addDays(d,-1);while(ok(d)&&cur<5000){cur++;d=addDays(d,-1)}
 let best=cur,run=0;if(isFinite(C.first))for(let x=midnight(C.first),e=midnight(Date.now());x<=e;x=addDays(x,1)){if(ok(x)){run++;if(run>best)best=run}else run=0}
 return{cur,best};
}
function rangeDays(C){const t=midnight(Date.now());let a=RNG>0?addDays(t,-(RNG-1)):(isFinite(C.first)?midnight(C.first):t);if(a>addDays(t,-6))a=addDays(t,-6);const out=[];for(let d=a;d<=t;d=addDays(d,1))out.push(d);return out}
function niceMax(m){m=Math.max(m,1);const st=[5,10,15,20,30,45,60,90,120,180,240,300,360,480,600,720,900,1200,1800,2400,3000,3600,4800,6000,9000,12000].find(x=>x>=m/4)||Math.ceil(m/4/600)*600;return{st,max:Math.max(st,Math.ceil(m/st)*st)}}
const svgOpen=(w,h)=>'<svg class="ch" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'">';
function yAxis(P,w,H,mx){let o='';const ih=H-P.t-P.b;for(let v=0;v<=mx.max+1e-6;v+=mx.st){const y=+(P.t+ih*(1-v/mx.max)).toFixed(1);o+='<line class="'+(v?'gl':'bl')+'" x1="'+P.l+'" x2="'+(w-P.r)+'" y1="'+y+'" y2="'+y+'"/><text class="ax" x="'+(P.l-8)+'" y="'+(y+4.5)+'" text-anchor="end">'+axM(v)+'</text>'}return o}
function topRound(x,y,w,h,r){r=Math.max(0,Math.min(r,w/2,h));return'M'+x+','+(y+h)+'V'+(y+r)+'Q'+x+','+y+' '+(x+r)+','+y+'H'+(x+w-r)+'Q'+(x+w)+','+y+' '+(x+w)+','+(y+r)+'V'+(y+h)+'Z'}
function rightRound(x,y,w,h,r){r=Math.max(0,Math.min(r,h/2,w));return'M'+x+','+y+'H'+(x+w-r)+'Q'+(x+w)+','+y+' '+(x+w)+','+(y+r)+'V'+(y+h-r)+'Q'+(x+w)+','+(y+h)+' '+(x+w-r)+','+(y+h)+'H'+x+'Z'}
function empty(el,sub){el.innerHTML='<div class="empty">No sessions in this period</div>';if(sub)$(sub).textContent=''}
function tile(label,val,note,meter){return'<div class="tile"><span>'+label+'</span><b>'+val+'</b>'+(note?'<small>'+note+'</small>':'')+(meter!=null?'<div class="meter"><i style="width:'+Math.min(100,Math.max(0,meter*100)).toFixed(1)+'%"></i></div>':'')+'</div>'}

function renderIns(full){
 if(!insOpen())return;
 const C=crunch(),days=rangeDays(C);insC=C;insDays=days;lastTK=S.theme+theme().d;
 const has=LOG.sessions.length>0||!!F.cur;
 $('#demoBar').hidden=has&&!demo;
 $('#demoTxt').textContent=demo?'Showing sample data so you can see how Insights works. None of it is yours, and nothing is saved.':'No sessions yet. Pick what you’re reading in Focus mode and start a session. Each one you finish appears here.';
 $('#demoBtn').textContent=demo?'Hide sample data':'Preview with sample data';
 const G=S.goal*60000,sk=streaks(C),now=new Date(),tq=C.day.get(dk(now)),tms=tq?tq.ms:0,w0=addDays(midnight(now),-now.getDay());
 let wms=0;for(let i=0;i<7;i++){const q=C.day.get(dk(addDays(w0,i)));if(q)wms+=q.ms}
 $('#tTop').innerHTML=tile('Current streak',sk.cur+(sk.cur===1?' day':' days'),'Days with '+S.streakMin+' min or more')+tile('Longest streak',sk.best+(sk.best===1?' day':' days'))+tile('Today',fmtM(tms),'Goal '+fmtM(G),tms/G)+tile('This week',fmtH(wms),'Goal '+fmtH(G*7),wms/(G*7));
 let rms=0,rn=0,rpg=0,act=0,met=0;
 days.forEach(d=>{const q=C.day.get(dk(d));if(!q)return;rms+=q.ms;rn+=q.n;rpg+=q.pg;if(q.ms>0)act++;if(q.ms>=G)met++});
 $('#tRng').innerHTML=tile('Focused',fmtH(rms),rn?rn+(rn>1?' sessions':' session')+', '+fmtM(rms/rn)+' on average':'No sessions in this period')+tile('Active days',act+' of '+days.length,Math.round(act/days.length*100)+'% of days')+tile('Goal reached',met+(met===1?' day':' days'),'Goal '+fmtM(G)+' a day')+tile('Pages read',String(rpg),rpg&&rms>=600000?Math.round(rpg/(rms/3600000))+' pages an hour':rpg?'In this period':'Add pages in Focus mode');
 $('#rng').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.r===RNG)));
 $('#l1').innerHTML='<span>Less</span>'+[0,1,2,3,4].map(i=>'<svg width="12" height="12" aria-hidden="true"><rect class="hm'+i+'" width="12" height="12" rx="3"/></svg>').join('')+'<span>More</span><span>Full colour: daily goal of '+fmtM(G)+' reached</span>';
 drawAll();
 if(full)tables();
}
function drawAll(){if(!insC||!insOpen())return;TIPS={};hideTip();drawHeat($('#c1'),insC);drawDaily($('#c2'),insC,insDays);drawSubj($('#c3'),insC,insDays);drawHours($('#c4'),insC,insDays);drawWeek($('#c5'),insC,insDays);drawCum($('#c6'),insC,insDays)}

/* 1. calendar heatmap: one square per day, one hue from faint to full */
function drawHeat(el,C){
 const w=el.clientWidth;if(!w)return;
 const s=Math.max(10,Math.min(17,Math.floor((w-38)/53)-3)),g=3,weeks=Math.max(4,Math.min(53,Math.floor((w-38)/(s+g))));
 const td=midnight(Date.now()),start=addDays(td,-td.getDay()-(weeks-1)*7),L=36,T0=22,H=T0+7*(s+g),G=S.goal*60000,tips=TIPS.c1=[];
 let o=svgOpen(L+weeks*(s+g),H),act=0,met=0,dn=0;
 [1,3,5].forEach(r=>{o+='<text class="ax" x="0" y="'+(T0+r*(s+g)+s-1)+'">'+esc(new Date(2024,0,7+r).toLocaleDateString([],{weekday:'short'}))+'</text>'});
 for(let wk=0;wk<weeks;wk++)for(let r=0;r<7;r++){
  const d=addDays(start,wk*7+r);if(d>td)continue;
  if(d.getDate()===1)o+='<text class="ax" x="'+(L+wk*(s+g))+'" y="14">'+esc(d.toLocaleDateString([],{month:'short'}))+'</text>';
  const q=C.day.get(dk(d)),ms=q?q.ms:0,f=ms/G,lv=ms<=0?0:f<.25?1:f<.5?2:f<1?3:4;
  dn++;if(ms>0)act++;if(f>=1)met++;
  const id=tips.push({h:ms?fmtM(ms):'No focus',t:dwd(d),l:[q&&q.n?q.n+(q.n>1?' sessions':' session'):'',f>=1?'Daily goal reached':'']})-1;
  o+='<rect class="hm'+lv+' hc" data-t="c1:'+id+'" x="'+(L+wk*(s+g))+'" y="'+(T0+r*(s+g))+'" width="'+s+'" height="'+s+'" rx="3"/>';
 }
 el.innerHTML=o+'</svg>';
 $('#s1').textContent=act?'You focused on '+act+' of the last '+dn+' days and reached your goal on '+met+' of them.':'Each square is one day. Squares fill in as you finish focus sessions.';
}
/* 2. stacked columns: minutes per day (or week), split by title */
function drawDaily(el,C,days){
 const w=el.clientWidth;if(!w)return;
 let tot=0;days.forEach(d=>{const q=C.day.get(dk(d));if(q)tot+=q.ms});
 if(!tot){empty(el,'#s2');$('#l2').innerHTML='';return}
 const H=240,P={l:46,r:56,t:16,b:30},pw=w-P.l-P.r,ih=H-P.t-P.b,wk=days.length>31&&pw/days.length<7,B=[];
 days.forEach(d=>{const s0=wk?addDays(d,-d.getDay()):d,k=dk(s0);let b=B[B.length-1];if(!b||b.k!==k){b={k,d:s0,ks:[]};B.push(b)}b.ks.push(dk(d))});
 const st=new Map();B.forEach(b=>b.ks.forEach(k=>{const q=C.day.get(k);if(q)q.sub.forEach((ms,id)=>{if(id)st.set(id,(st.get(id)||0)+ms)})}));
 const top=[...st.entries()].sort((a,b)=>b[1]-a[1]).slice(0,5).map(x=>x[0]).sort((a,b)=>slot(a)-slot(b)),keys=[...top,'~'],seen=new Set();
 const col=k=>k==='~'?GRAY[mo()]:scol(k),nm=k=>k==='~'?(top.length?'Other and untitled':'No title'):sname(k);
 B.forEach(b=>{b.v=new Map(keys.map(k=>[k,0]));b.ms=0;b.pg=0;b.n=0;b.ks.forEach(k=>{const q=C.day.get(k);if(!q)return;b.ms+=q.ms;b.pg+=q.pg;b.n+=q.n;q.sub.forEach((ms,id)=>{const kk=top.includes(id)?id:'~';b.v.set(kk,b.v.get(kk)+ms);if(ms>0)seen.add(kk)})})});
 const goal=S.goal*(wk?7:1),mx=niceMax(Math.max(goal,...B.map(b=>b.ms/60000))),band=pw/B.length,bw=Math.max(2,Math.min(24,band*.66)),tips=TIPS.c2=[];
 let o=svgOpen(w,H)+yAxis(P,w,H,mx),hits='';
 B.forEach((b,i)=>{
  const x=+(P.l+i*band+(band-bw)/2).toFixed(1),segs=keys.filter(k=>b.v.get(k)>0);let y=P.t+ih;
  segs.forEach((k,j)=>{const h=b.v.get(k)/60000/mx.max*ih,hh=h-(j?2:0),yy=y-h;if(hh>.5)o+=j===segs.length-1?'<path d="'+topRound(x,+yy.toFixed(1),bw,+hh.toFixed(1),4)+'" fill="'+col(k)+'"/>':'<rect x="'+x+'" y="'+yy.toFixed(1)+'" width="'+bw+'" height="'+hh.toFixed(1)+'" fill="'+col(k)+'"/>';y=yy});
  const id=tips.push({h:b.ms?fmtM(b.ms):'No focus',t:wk?'Week of '+ddm(b.d):dwd(b.d),k:segs.slice().reverse().map(k=>[col(k),nm(k),fmtM(b.v.get(k))]),l:[b.n?b.n+(b.n>1?' sessions':' session'):'',b.pg?b.pg+' pages':'']})-1;
  hits+='<rect class="hit" data-t="c2:'+id+'" x="'+(P.l+i*band).toFixed(1)+'" y="'+P.t+'" width="'+band.toFixed(1)+'" height="'+ih+'"/>';
 });
 const gy=+(P.t+ih*(1-goal/mx.max)).toFixed(1);
 o+='<line class="ref" x1="'+P.l+'" x2="'+(w-P.r)+'" y1="'+gy+'" y2="'+gy+'"/><text class="ax" x="'+(w-P.r+6)+'" y="'+(gy+4.5)+'">Goal '+axM(goal)+'</text>';
 const ev=Math.max(1,Math.ceil(B.length/Math.max(2,Math.floor(pw/78))));
 B.forEach((b,i)=>{if(i%ev)return;o+='<text class="ax" x="'+(P.l+i*band+band/2).toFixed(1)+'" y="'+(H-8)+'" text-anchor="middle">'+esc(ddm(b.d))+'</text>'});
 el.innerHTML=o+hits+'</svg>';
 $('#l2').innerHTML=seen.size>1?keys.filter(k=>seen.has(k)).map(k=>'<span><i style="background:'+col(k)+'"></i>'+esc(nm(k))+'</span>').join(''):'';
 let act=0,met=0;days.forEach(d=>{const q=C.day.get(dk(d));if(q&&q.ms>0){act++;if(q.ms>=S.goal*60000)met++}});
 $('#s2').textContent=fmtM(tot/Math.max(1,act))+' a day on the days you focused. Goal reached on '+met+' of '+days.length+' days.';
}
/* 3. ranked bars: time per title */
function drawSubj(el,C,days){
 const w=el.clientWidth;if(!w)return;const ks=new Set(days.map(dk)),m=new Map(),n=new Map(),pg=new Map();
 days.forEach(d=>{const q=C.day.get(dk(d));if(q)q.sub.forEach((ms,id)=>m.set(id,(m.get(id)||0)+ms))});
 C.ss.forEach(x=>{if(ks.has(dk(new Date(x.t0)))){const id=x.sid||'';n.set(id,(n.get(id)||0)+1);pg.set(id,(pg.get(id)||0)+(+x.pg||0))}});
 let rows=[...m.entries()].filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);if(!rows.length){empty(el,'#s3');return}
 const total=rows.reduce((a,r)=>a+r[1],0);
 if(rows.length>8){const rest=rows.slice(7);rows=rows.slice(0,7);rows.push(['~',rest.reduce((a,r)=>a+r[1],0),rest.length])}
 const lw=Math.min(210,Math.max(110,w*.38)),x0=lw+10,vw=Math.max(40,w-x0-80),rh=36,H=rows.length*rh+4,mx=rows[0][1],tips=TIPS.c3=[];
 let o=svgOpen(w,H),hits='';
 rows.forEach(([id,ms,more],i)=>{
  const y=i*rh,name=id==='~'?more+' more titles':sname(id),col=id==='~'?GRAY[mo()]:scol(id),mc=Math.max(4,Math.floor((lw-18)/7.8)),nm=name.length>mc?name.slice(0,mc-1)+'…':name,bl=Math.max(3,ms/mx*vw);
  o+='<rect x="0" y="'+(y+12)+'" width="10" height="10" rx="3" fill="'+col+'"/><text class="lb" x="18" y="'+(y+21.5)+'">'+esc(nm)+'</text><path d="'+rightRound(x0,y+10,+bl.toFixed(1),14,4)+'" fill="var(--acc)"/><text class="ax" x="'+(x0+bl+8).toFixed(1)+'" y="'+(y+21.5)+'">'+fmtM(ms)+'</text>';
  const tid=tips.push({h:fmtM(ms),t:name,l:[Math.round(ms/total*100)+'% of your focus in this period',id==='~'?'':(n.get(id)||0)+' sessions',id!=='~'&&pg.get(id)?pg.get(id)+' pages':'']})-1;
  hits+='<rect class="hit" data-t="c3:'+tid+'" x="0" y="'+y+'" width="'+w+'" height="'+rh+'"/>';
 });
 el.innerHTML=o+hits+'</svg>';
 const t0=rows[0];$('#s3').textContent=sname(t0[0])+' leads with '+fmtM(t0[1])+', '+Math.round(t0[1]/total*100)+'% of your focus in this period.';
}
/* 4. columns: minutes in each hour of the day */
function drawHours(el,C,days){
 const w=el.clientWidth;if(!w)return;const a=days[0].getTime(),b=addDays(days[days.length-1],1).getTime(),hr=new Array(24).fill(0);
 C.ss.forEach(x=>{if(x.t1<a||x.t0>b)return;eachPiece(x,(d,ms)=>{const t=d.getTime();if(t>=a&&t<b)hr[d.getHours()]+=ms})});
 const tot=hr.reduce((p,q)=>p+q,0);if(!tot){empty(el,'#s4');return}
 const H=220,P={l:46,r:10,t:24,b:30},pw=w-P.l-P.r,ih=H-P.t-P.b,pk=hr.indexOf(Math.max(...hr)),mx=niceMax(hr[pk]/60000),band=pw/24,bw=Math.max(3,Math.min(24,band*.62)),tips=TIPS.c4=[];
 const hl=h=>S.h24?pad(h)+':00':((h%12||12)+(h<12?' AM':' PM'));
 let o=svgOpen(w,H)+yAxis(P,w,H,mx),hits='';
 hr.forEach((ms,h)=>{const x=+(P.l+h*band+(band-bw)/2).toFixed(1),hh=ms/60000/mx.max*ih;if(hh>.5)o+='<path d="'+topRound(x,+(P.t+ih-hh).toFixed(1),+bw.toFixed(1),+hh.toFixed(1),4)+'" fill="var(--acc)"/>';const id=tips.push({h:fmtM(ms),t:hl(h)+' to '+hl((h+1)%24),l:[Math.round(ms/tot*100)+'% of your focus in this period']})-1;hits+='<rect class="hit" data-t="c4:'+id+'" x="'+(P.l+h*band).toFixed(1)+'" y="'+P.t+'" width="'+band.toFixed(1)+'" height="'+ih+'"/>'});
 o+='<text class="ax" x="'+(P.l+pk*band+band/2).toFixed(1)+'" y="'+(P.t+ih-hr[pk]/60000/mx.max*ih-6).toFixed(1)+'" text-anchor="middle">'+fmtM(hr[pk])+'</text>';
 [0,6,12,18].forEach(h=>{o+='<text class="ax" x="'+(P.l+h*band+band/2).toFixed(1)+'" y="'+(H-8)+'" text-anchor="middle">'+hl(h)+'</text>'});
 el.innerHTML=o+hits+'</svg>';
 $('#s4').textContent='You focus most between '+hl(pk)+' and '+hl((pk+1)%24)+'.';
}
/* 5. columns: average minutes on each weekday, against the daily goal */
function drawWeek(el,C,days){
 const w=el.clientWidth;if(!w)return;const tot=new Array(7).fill(0),cnt=new Array(7).fill(0);
 days.forEach(d=>{const i=d.getDay();cnt[i]++;const q=C.day.get(dk(d));if(q)tot[i]+=q.ms});
 const avg=tot.map((t,i)=>cnt[i]?t/cnt[i]:0);if(!avg.some(x=>x>0)){empty(el,'#s5');return}
 const H=220,P={l:46,r:56,t:24,b:30},pw=w-P.l-P.r,ih=H-P.t-P.b,mx=niceMax(Math.max(S.goal,...avg.map(x=>x/60000))),band=pw/7,bw=Math.min(24,band*.5),tips=TIPS.c5=[],best=avg.indexOf(Math.max(...avg));
 const nm=(i,l)=>new Date(2024,0,7+i).toLocaleDateString([],{weekday:l?'long':'short'});
 let o=svgOpen(w,H)+yAxis(P,w,H,mx),hits='';
 avg.forEach((v,i)=>{const x=+(P.l+i*band+(band-bw)/2).toFixed(1),hh=v/60000/mx.max*ih;if(hh>.5)o+='<path d="'+topRound(x,+(P.t+ih-hh).toFixed(1),bw,+hh.toFixed(1),4)+'" fill="var(--acc)"/>';o+='<text class="ax" x="'+(P.l+i*band+band/2).toFixed(1)+'" y="'+(H-8)+'" text-anchor="middle">'+esc(nm(i))+'</text>';const id=tips.push({h:fmtM(v)+' on average',t:nm(i,1),l:[cnt[i]+' '+nm(i,1)+(cnt[i]===1?'':'s')+' in this period','Total '+fmtM(tot[i])]})-1;hits+='<rect class="hit" data-t="c5:'+id+'" x="'+(P.l+i*band).toFixed(1)+'" y="'+P.t+'" width="'+band.toFixed(1)+'" height="'+ih+'"/>'});
 const gy=+(P.t+ih*(1-S.goal/mx.max)).toFixed(1);
 o+='<line class="ref" x1="'+P.l+'" x2="'+(w-P.r)+'" y1="'+gy+'" y2="'+gy+'"/><text class="ax" x="'+(w-P.r+6)+'" y="'+(gy+4.5)+'">Goal '+axM(S.goal)+'</text>';
 o+='<text class="ax" x="'+(P.l+best*band+band/2).toFixed(1)+'" y="'+(P.t+ih-avg[best]/60000/mx.max*ih-6).toFixed(1)+'" text-anchor="middle">'+fmtM(avg[best])+'</text>';
 el.innerHTML=o+hits+'</svg>';
 const low=avg.indexOf(Math.min(...avg));
 $('#s5').textContent=nm(best,1)+' is your strongest day, '+fmtM(avg[best])+' on average.'+(low!==best?' '+nm(low,1)+' is your quietest.':'');
}
/* 6. line: running total against a straight goal-pace line */
function drawCum(el,C,days){
 const w=el.clientWidth;if(!w)return;el.onpointermove=null;el.onpointerleave=null;
 let acc=0;const n=days.length,cum=days.map(d=>{const q=C.day.get(dk(d));acc+=q?q.ms:0;return acc/60000});
 if(!acc){empty(el,'#s6');$('#l6').innerHTML='';return}
 const pace=days.map((d,i)=>(i+1)*S.goal),H=250,P={l:46,r:112,t:16,b:30},pw=w-P.l-P.r,ih=H-P.t-P.b,mx=niceMax(Math.max(cum[n-1],pace[n-1]));
 const X=i=>+(P.l+(n===1?pw/2:i/(n-1)*pw)).toFixed(1),Y=v=>+(P.t+ih*(1-v/mx.max)).toFixed(1),line=cum.map((v,i)=>(i?'L':'M')+X(i)+','+Y(v)).join('');
 let o=svgOpen(w,H)+yAxis(P,w,H,mx);
 o+='<path d="'+line+'L'+X(n-1)+','+(P.t+ih)+'L'+X(0)+','+(P.t+ih)+'Z" fill="var(--acc)" fill-opacity=".1"/>';
 o+='<path class="ref" d="M'+X(0)+','+Y(pace[0])+'L'+X(n-1)+','+Y(pace[n-1])+'"/>';
 o+='<path d="'+line+'" fill="none" stroke="var(--acc)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
 let ya=Y(cum[n-1]),yp=Y(pace[n-1]);if(Math.abs(ya-yp)<22){const m=(ya+yp)/2,up=ya<=yp;ya=m+(up?-11:11);yp=m+(up?11:-11)}
 o+='<circle cx="'+X(n-1)+'" cy="'+Y(cum[n-1])+'" r="4" fill="var(--acc)" stroke="var(--bg)" stroke-width="2"/>';
 o+='<text class="lb" x="'+(X(n-1)+10)+'" y="'+(ya+5)+'">'+fmtH(cum[n-1]*60000)+' so far</text><text class="ax" x="'+(X(n-1)+10)+'" y="'+(yp+5)+'">Pace '+fmtH(pace[n-1]*60000)+'</text>';
 const xl=[...new Set([0,Math.floor((n-1)/2),n-1])];
 xl.forEach((i,j)=>{o+='<text class="ax" x="'+X(i)+'" y="'+(H-8)+'" text-anchor="'+(xl.length>1&&j===0?'start':xl.length>1&&j===xl.length-1?'end':'middle')+'">'+esc(ddm(days[i]))+'</text>'});
 o+='<line class="bl xh" x1="0" x2="0" y1="'+P.t+'" y2="'+(P.t+ih)+'" visibility="hidden"/><circle class="xd" r="4" fill="var(--acc)" stroke="var(--bg)" stroke-width="2" visibility="hidden"/>';
 el.innerHTML=o+'</svg>';
 const sv=el.querySelector('svg'),xh=el.querySelector('.xh'),xd=el.querySelector('.xd');
 el.onpointerleave=()=>{xh.setAttribute('visibility','hidden');xd.setAttribute('visibility','hidden');hideTip()};
 el.onpointermove=e=>{
  const r=sv.getBoundingClientRect(),x=e.clientX-r.left;if(x<P.l-12||x>w-P.r+12){el.onpointerleave();return}
  const i=Math.max(0,Math.min(n-1,Math.round((x-P.l)/(pw||1)*(n-1)))),cx=X(i);
  xh.setAttribute('x1',cx);xh.setAttribute('x2',cx);xh.setAttribute('visibility','visible');xd.setAttribute('cx',cx);xd.setAttribute('cy',Y(cum[i]));xd.setAttribute('visibility','visible');
  const df=(cum[i]-pace[i])*60000;showTip({h:fmtM(cum[i]*60000)+' in total',t:dwd(days[i]),l:['Goal pace '+fmtM(pace[i]*60000),df>=0?fmtM(df)+' ahead':fmtM(-df)+' behind']},e.clientX,e.clientY);
 };
 $('#l6').innerHTML='<span><i class="ln"></i>Your total</span><span><i class="dash"></i>Goal pace, '+fmtM(S.goal*60000)+' a day</span>';
 const df=(cum[n-1]-pace[n-1])*60000;
 $('#s6').textContent=df>=0?'You are '+fmtM(df)+' ahead of your goal pace for this period.':'You are '+fmtM(-df)+' behind your goal pace for this period.';
}

/* tables: the table view of the charts, the session log and the titles */
function tables(){
 const L=D(),days=insDays,a=days[0].getTime(),b=addDays(days[days.length-1],1).getTime();
 const list=L.sessions.filter(x=>x.t0>=a&&x.t0<b).reverse();
 $('#sLog').textContent=list.length?(list.length>60?'The latest 60 of '+list.length+' sessions in this period.':list.length+(list.length>1?' sessions':' session')+' in this period.'):'No sessions in this period.';
 $('#logT').innerHTML=list.length?'<table class="t stack"><thead><tr><th>When</th><th>What</th><th>Time</th><th>Pages</th><th><span class="vh">Actions</span></th></tr></thead><tbody>'+list.slice(0,60).map(x=>{const d=new Date(+x.t0);return'<tr><td data-l="When">'+esc(dwd(d)+', '+fmtT(d))+'</td><td data-l="What"><span class="sw10" style="background:'+scol(x.sid)+'"></span>'+esc(sname(x.sid))+'</td><td class="n" data-l="Time">'+fmtM(+x.ms)+(x.done?'':', stopped early')+'</td><td class="n" data-l="Pages">'+(+x.pg||0)+'</td><td>'+(demo?'':'<button class="lnk" type="button" data-del="'+esc(x.id)+'">Delete</button>')+'</td></tr>'}).join('')+'</tbody></table>':'';
 const agg=new Map();L.sessions.forEach(x=>{const id=x.sid||'';let o=agg.get(id);if(!o){o={ms:0,n:0,pg:0,last:0};agg.set(id,o)}o.ms+=+x.ms;o.n++;o.pg+=+x.pg||0;o.last=Math.max(o.last,+x.t1)});
 $('#subT').innerHTML=L.subjects.length?'<table class="t stack"><thead><tr><th>Title</th><th>Total</th><th>Sessions</th><th>Pages</th><th>Last read</th><th><span class="vh">Actions</span></th></tr></thead><tbody>'+L.subjects.map(sb=>{const o=agg.get(sb.id)||{ms:0,n:0,pg:0,last:0};return'<tr'+(sb.hide?' class="dim"':'')+'><td data-l="Title"><span class="sw10" style="background:'+scol(sb.id)+'"></span>'+(demo?esc(sb.name):'<input class="ren" type="text" maxlength="60" data-ren="'+esc(sb.id)+'" value="'+esc(sb.name)+'" aria-label="Rename '+esc(sb.name)+'">')+'</td><td class="n" data-l="Total">'+fmtM(o.ms)+'</td><td class="n" data-l="Sessions">'+o.n+'</td><td class="n" data-l="Pages">'+o.pg+'</td><td data-l="Last read">'+(o.last?esc(ddm(new Date(o.last))):'Not yet')+'</td><td>'+(demo?'':'<button class="lnk" type="button" data-hide="'+esc(sb.id)+'">'+(sb.hide?'Show':'Hide')+'</button>')+'</td></tr>'}).join('')+'</tbody></table>':'<p class="sub">Titles you add in Focus mode appear here.</p>';
 const sel=$('#aS'),cur=sel.value,vis=LOG.subjects.filter(x=>!x.hide);
 sel.innerHTML='<option value="">No title</option>'+vis.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join('');
 sel.value=vis.some(x=>x.id===cur)?cur:vis.some(x=>x.id===F.sid)?F.sid:'';
 if(!$('#aD').value){const t=new Date(Date.now()-25*60000);$('#aD').value=dk(t);$('#aT').value=pad(t.getHours())+':'+pad(t.getMinutes())}
 $('#dayT').innerHTML='<table class="t stack"><thead><tr><th>Day</th><th>Focus</th><th>Sessions</th><th>Pages</th><th>Most read</th></tr></thead><tbody>'+days.slice().reverse().map(d=>{const q=insC.day.get(dk(d));let tid=null,tm=0;if(q)q.sub.forEach((ms,id)=>{if(ms>tm){tm=ms;tid=id}});return'<tr><td data-l="Day">'+esc(dwd(d))+'</td><td class="n" data-l="Focus">'+(q?fmtM(q.ms):'0 min')+'</td><td class="n" data-l="Sessions">'+(q?q.n:0)+'</td><td class="n" data-l="Pages">'+(q?q.pg:0)+'</td><td data-l="Most read">'+(tid!==null&&tm>0?esc(sname(tid)):'')+'</td></tr>'}).join('')+'</tbody></table>';
 ['gGoal','gStreak'].forEach((id,i)=>{const el=$('#'+id);if(document.activeElement!==el)el.value=i?S.streakMin:S.goal});
}

/* tooltips: values lead, labels follow; built with textContent */
function showTip(o,x,y){
 TIP.textContent='';const b=document.createElement('b');b.textContent=o.h;TIP.appendChild(b);
 if(o.t){const t=document.createElement('div');t.className='tt';t.textContent=o.t;TIP.appendChild(t)}
 (o.k||[]).forEach(([c,n,v])=>{const r=document.createElement('div');r.className='tk';const i=document.createElement('i');i.style.background=c;const a=document.createElement('em');a.textContent=n;const sp=document.createElement('span');sp.textContent=v;r.append(i,a,sp);TIP.appendChild(r)});
 (o.l||[]).filter(Boolean).forEach(l=>{const t=document.createElement('div');t.className='tt';t.textContent=l;TIP.appendChild(t)});
 TIP.classList.add('on');const r=TIP.getBoundingClientRect();let X=x+14,Y=y+16;
 if(X+r.width>innerWidth-8)X=x-r.width-14;if(Y+r.height>innerHeight-8)Y=y-r.height-12;
 TIP.style.left=Math.max(8,X)+'px';TIP.style.top=Math.max(8,Y)+'px';
}
function hideTip(){TIP.classList.remove('on')}
function tipAt(e){if(e.target.closest('#c6'))return;const m=e.target.closest('[data-t]');if(!m){hideTip();return}const p=m.dataset.t.split(':'),o=TIPS[p[0]]&&TIPS[p[0]][+p[1]];o?showTip(o,e.clientX,e.clientY):hideTip()}
INS.addEventListener('pointermove',tipAt);
INS.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')tipAt(e)});
INS.addEventListener('pointerleave',hideTip);
INS.addEventListener('scroll',hideTip,{passive:true});
const insRO=new ResizeObserver(es=>{let ch=false;es.forEach(e=>{const w=Math.round(e.contentRect.width);if(insW[e.target.id]!==w){insW[e.target.id]=w;ch=true}});if(ch&&insOpen()){cancelAnimationFrame(insRaf);insRaf=requestAnimationFrame(drawAll)}});
['c1','c2','c3','c4','c5','c6'].forEach(id=>insRO.observe(document.getElementById(id)));

/* editing the log */
function delSession(id){
 const i=LOG.sessions.findIndex(x=>x.id===id);if(i<0)return;const[x]=LOG.sessions.splice(i,1);saveLog();renderIns(true);readUI();
 toast('Session deleted','Undo',()=>{LOG.sessions.push(x);LOG.sessions.sort((a,b)=>a.t0-b.t0);saveLog();renderIns(true);readUI()});
}
INS.addEventListener('click',e=>{
 const r=e.target.closest('#rng button');if(r){RNG=+r.dataset.r;renderIns(true);return}
 const del=e.target.closest('[data-del]');if(del){if(!demo)delSession(del.dataset.del);return}
 const hd=e.target.closest('[data-hide]');if(hd){if(!demo){const x=LOG.subjects.find(y=>y.id===hd.dataset.hide);if(x){x.hide=!x.hide;if(x.hide&&F.sid===x.id){F.sid='';save()}saveLog();renderIns(true);readUI()}}return}
 if(e.target.closest('#demoBtn')){demo=!demo;if(demo&&!DEMO)DEMO=makeDemo();renderIns(true);return}
 if(e.target.closest('#exJ'))exportFile('json');else if(e.target.closest('#exC'))exportFile('csv');else if(e.target.closest('#exCp'))copyBackup();
});
INS.addEventListener('change',e=>{
 const el=e.target;
 if(el.dataset.ren){if(demo)return;const x=LOG.subjects.find(y=>y.id===el.dataset.ren),v=el.value.trim().slice(0,60);if(x&&v){x.name=v;saveLog();readUI();renderIns(false);toast('Renamed')}else if(x)el.value=x.name;return}
 if(el.id==='imF'&&el.files&&el.files[0]){el.files[0].text().then(importData,()=>toast('Could not read that file'));el.value='';return}
 if(el.id==='gGoal'||el.id==='gStreak'){const k=el.id==='gGoal'?'goal':'streakMin',lim=k==='goal'?[5,720]:[1,240],v=Math.round(+el.value);if(el.value!==''&&!isNaN(v))setS(k,Math.min(lim[1],Math.max(lim[0],v)));el.value=S[k]}
});
$('#addF').addEventListener('submit',e=>{
 e.preventDefault();if(demo){toast('Hide the sample data to add your own sessions');return}
 const dv=$('#aD').value,tv=$('#aT').value,m=Math.round(+$('#aM').value);
 if(!/^\d{4}-\d\d-\d\d$/.test(dv)||!/^\d\d:\d\d$/.test(tv)||!(m>0)){toast('Check the date, start time and minutes');return}
 const q=dv.split('-').map(Number),h=tv.split(':').map(Number),t0=new Date(q[0],q[1]-1,q[2],h[0],h[1]).getTime(),ms=Math.min(600,m)*60000;
 if(t0>Date.now()){toast('That start time is in the future');return}
 LOG.sessions.push({id:uid(),t0,t1:t0+ms,ms,sid:$('#aS').value,pg:Math.max(0,Math.round(+$('#aP').value||0)),done:true,man:1,segs:[[t0,t0+ms]]});
 LOG.sessions.sort((a,b)=>a.t0-b.t0);saveLog();$('#aP').value=0;renderIns(true);toast('Session added');
});

/* backup, CSV and import */
const backup=()=>JSON.stringify({app:'flip-clock',version:1,exported:Date.now(),subjects:LOG.subjects,sessions:LOG.sessions});
function csvText(){
 const q=v=>{v=String(v);if(/^[=+\-@]/.test(v)&&isNaN(+v))v="'"+v;return/[",\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
 const rows=[['date','start','end','minutes','title','pages','completed']];
 LOG.sessions.forEach(x=>{const a=new Date(+x.t0),b=new Date(+x.t1);rows.push([dk(a),pad(a.getHours())+':'+pad(a.getMinutes()),pad(b.getHours())+':'+pad(b.getMinutes()),Math.round(x.ms/60000),sname(x.sid,LOG),+x.pg||0,x.done?'yes':'no'])});
 return rows.map(r=>r.map(q).join(',')).join('\r\n');
}
async function exportFile(kind){
 if(!LOG.sessions.length){toast('There is nothing to export yet');return}
 const name='flip-clock-log-'+dk(new Date())+'.'+kind,data=kind==='json'?backup():csvText();
 try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:kind==='json'?'application/json':'text/csv'}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000);toast('Downloading '+name)}catch(e){toast('Downloads are blocked here. Use Copy backup instead.')}
}
function copyBackup(){try{navigator.clipboard.writeText(backup()).then(()=>toast('Backup copied. Paste it into a text file to keep it.'),()=>toast('Copying is blocked here'))}catch(e){toast('Copying is blocked here')}}
function importData(text){
 let o;try{o=JSON.parse(text)}catch(e){toast('That file is not a valid backup');return}
 if(!o||!Array.isArray(o.sessions)||!Array.isArray(o.subjects)){toast('That file is not a flip clock backup');return}
 const sid=new Set(LOG.subjects.map(x=>x.id));
 o.subjects.forEach(x=>{if(x&&typeof x.id==='string'&&typeof x.name==='string'&&!sid.has(x.id)){LOG.subjects.push({id:x.id.slice(0,40),name:x.name.slice(0,60),c:LOG.subjects.length<8?LOG.subjects.length:8,hide:!!x.hide});sid.add(x.id)}});
 const ids=new Set(LOG.sessions.map(x=>x.id));let n=0;
 o.sessions.forEach(x=>{
  if(!x||typeof x.id!=='string'||ids.has(x.id))return;const t0=+x.t0,t1=+x.t1,ms=+x.ms;if(!isFinite(t0)||!isFinite(t1)||!(ms>0)||ms>86400000)return;
  const segs=Array.isArray(x.segs)?x.segs.filter(g=>Array.isArray(g)&&isFinite(+g[0])&&isFinite(+g[1])&&+g[1]>+g[0]).map(g=>[+g[0],+g[1]]):[];
  LOG.sessions.push({id:x.id.slice(0,40),t0,t1,ms,sid:typeof x.sid==='string'?x.sid:'',pg:Math.max(0,Math.round(+x.pg||0)),done:!!x.done,man:x.man?1:undefined,segs:segs.length?segs:[[t1-ms,t1]]});ids.add(x.id);n++;
 });
 LOG.sessions.sort((a,b)=>a.t0-b.t0);saveLog();readUI();renderIns(true);toast('Imported '+n+(n===1?' session':' sessions'));
}

/* sample data for the preview: generated, never saved */
function makeDemo(){
 let a=20261213;const rnd=()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
 const subjects=['Atomic Habits','A Brief History of Time','Deep Work','Course notes','Research papers'].map((name,c)=>({id:'demo'+c,name,c}));
 const sessions=[],td=midnight(Date.now());
 for(let i=150;i>=0;i--){
  const d=addDays(td,-i),wd=d.getDay(),pr=(wd===5||wd===6?.5:.78)*(.7+.3*(1-i/150));if(rnd()>pr)continue;
  const k=1+Math.floor(rnd()*3.3);
  for(let j=0;j<k;j++){
   const eve=rnd()<.62,t=new Date(d);t.setHours(eve?19+Math.floor(rnd()*4):6+Math.floor(rnd()*4),Math.floor(rnd()*60),0,0);
   const full=rnd()<.82,ms=(full?S.fFocus:8+Math.floor(rnd()*14))*60000,t0=t.getTime();if(t0+ms>Date.now())continue;
   const si=Math.floor(Math.pow(rnd(),1.35)*5);
   sessions.push({id:'d'+i+'_'+j,t0,t1:t0+ms,ms,sid:subjects[si].id,pg:si<3?Math.round(ms/60000*(.45+rnd()*.5)):0,done:full,segs:[[t0,t0+ms]]});
  }
 }
 sessions.sort((x,y)=>x.t0-y.t0);return{subjects,sessions};
}


/* ---------- v3: alarms, world clocks, night dimming, countdowns, message board ---------- */
const DAYL=i=>new Date(2024,0,7+i).toLocaleDateString([],{weekday:'narrow'});
const toMin=s=>{const p=String(s||'').split(':').map(Number);return(p[0]||0)*60+(p[1]||0)};
let SNOOZE=0,NIGHT=false;
function nightOn(){if(!S.night)return false;const d=new Date(),m=d.getHours()*60+d.getMinutes(),a=toMin(S.nFrom),b=toMin(S.nTo);return a===b?false:a<b?(m>=a&&m<b):(m>=a||m<b)}
function applyNight(){NIGHT=nightOn();body.classList.toggle('night',NIGHT);root.style.setProperty('--nd',(S.nDim/100).toFixed(2))}
function alarmsDue(d){const t=pad(d.getHours())+':'+pad(d.getMinutes()),wd=d.getDay();return S.alarms.filter(a=>a.on&&a.t===t&&(!a.days||!a.days.length||a.days.includes(wd)))}
function fireAlarm(label,d){
 chime('done');ringAll();
 toast(label+' · '+fmtT(d),'Snooze 5 min',()=>{SNOOZE=Date.now()+5*60000;toast('Snoozed until '+fmtT(SNOOZE))});
 try{if(document.hidden&&'Notification' in window&&Notification.permission==='granted')new Notification(label,{body:fmtT(d)})}catch(e){void e}
}
function nextAlarm(){
 const now=new Date();let best=null;
 S.alarms.filter(a=>a.on).forEach(a=>{const[h,m]=String(a.t).split(':').map(Number);for(let i=0;i<8;i++){const d=addDays(midnight(now),i);d.setHours(h,m,0,0);if(d<=now)continue;if(a.days&&a.days.length&&!a.days.includes(d.getDay()))continue;if(!best||d<best)best=d;break}});
 return best;
}
/* world clocks */
const CITIES=[['Dhaka','Asia/Dhaka'],['Kolkata','Asia/Kolkata'],['Karachi','Asia/Karachi'],['Dubai','Asia/Dubai'],['Riyadh','Asia/Riyadh'],['Istanbul','Europe/Istanbul'],['Moscow','Europe/Moscow'],['Cairo','Africa/Cairo'],['Johannesburg','Africa/Johannesburg'],['London','Europe/London'],['Paris','Europe/Paris'],['Berlin','Europe/Berlin'],['Zurich','Europe/Zurich'],['New York','America/New_York'],['Toronto','America/Toronto'],['Chicago','America/Chicago'],['Denver','America/Denver'],['Los Angeles','America/Los_Angeles'],['São Paulo','America/Sao_Paulo'],['Singapore','Asia/Singapore'],['Kuala Lumpur','Asia/Kuala_Lumpur'],['Jakarta','Asia/Jakarta'],['Beijing','Asia/Shanghai'],['Seoul','Asia/Seoul'],['Tokyo','Asia/Tokyo'],['Sydney','Australia/Sydney'],['Auckland','Pacific/Auckland'],['UTC','UTC']];
const WCF={};
function wcParts(tz,now){
 try{if(!WCF[tz]||WCF[tz].h24!==S.h24)WCF[tz]={h24:S.h24,f:new Intl.DateTimeFormat([],{timeZone:tz,hour:'numeric',minute:'2-digit',hour12:!S.h24}),d:new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'})};
  const w=WCF[tz],day=w.d.format(now),here=dk(now),rel=day===here?'':day>here?'tomorrow':'yesterday';return{t:w.f.format(now),rel};
 }catch(e){void e;return null}
}
/* countdowns: your own, or the ones Habitus sends when the clock is embedded */
function cds(){
 const list=(E&&EXTCD?EXTCD:S.countdowns)||[],t=midnight(Date.now());
 return list.map(c=>{const p=String(c.date).split('-').map(Number);if(p.length!==3)return null;const d=new Date(p[0],p[1]-1,p[2]);return{title:c.title,days:Math.round((d-t)/864e5)}}).filter(c=>c&&c.days>=0).sort((a,b)=>a.days-b.days).slice(0,4);
}
let chipsKey='';
function renderChips(){
 const now=new Date(),parts=[];
 cds().forEach(c=>parts.push('<span class="chip2 cd"><b>'+(c.days===0?'Today':c.days===1?'1 day':c.days+' days')+'</b>'+esc(c.title)+'</span>'));
 if(mode==='clock')S.world.slice(0,6).forEach(w=>{const p=wcParts(w.tz,now);if(p)parts.push('<span class="chip2"><b>'+esc(p.t)+'</b>'+esc(w.n)+(p.rel?' <small>'+p.rel+'</small>':'')+'</span>')});
 const html=parts.join('');if(html!==chipsKey){chipsKey=html;$('#chips').innerHTML=html}
}
/* split-flap message board: your current title, a quote, or your own words */
const QUOTES=['Well begun is half done','Lost time is never found again','Little by little, a little becomes a lot','Knowledge is power','The secret of getting ahead is getting started','Energy and persistence conquer all things','It always seems impossible until it is done','Patience is bitter, but its fruit is sweet','What we learn with pleasure we never forget','Genius is one percent inspiration'];
function boardText(){
 if(S.board==='book'){const t=titles().find(x=>x.id===F.sid);return t?t.name:''}
 if(S.board==='quote')return QUOTES[Math.floor(Date.now()/(15*60000))%QUOTES.length];
 if(S.board==='text')return S.boardText||'';
 return'';
}
function wrapLines(text,n){
 const words=String(text).toUpperCase().replace(/\s+/g,' ').trim().split(' '),out=[''];
 words.forEach(w=>{if(w.length>n)w=w.slice(0,n-1)+'…';const cur=out[out.length-1];if(!cur)out[out.length-1]=w;else if((cur+' '+w).length<=n)out[out.length-1]=cur+' '+w;else out.push(w)});
 if(out.length>2){out.length=2;out[1]=out[1].slice(0,n-1)+'…'}
 return out;
}
let boardKey='',boardCells=[];
function renderBoard(){
 const el=$('#board'),text=boardText();
 if(!text){if(!el.hidden){el.hidden=true;el.textContent='';boardKey='';boardCells=[]}return}
 const bw=parseFloat(getComputedStyle(root).getPropertyValue('--bw'))||22,n=Math.max(8,Math.min(34,Math.floor((Math.min(innerWidth,1240)-40)/(bw+4))));
 const lines=wrapLines(text,n),cols=Math.max(...lines.map(l=>l.length)),key=lines.join('|')+'#'+cols;
 if(key===boardKey)return;
 const rows=lines.map(l=>{const pad0=Math.floor((cols-l.length)/2);return(' '.repeat(pad0)+l).padEnd(cols,' ')});
 el.hidden=false;el.setAttribute('aria-label',text);
 const shape=rows.length+'x'+cols;
 if(el.dataset.shape!==shape){
  el.dataset.shape=shape;el.innerHTML=rows.map(()=>'<div class="brow">'+'<span class="bc"><i></i></span>'.repeat(cols)+'</div>').join('');
  boardCells=[...el.querySelectorAll('.bc i')];
 }
 const chars=rows.join('').split('');let k=0;
 chars.forEach((ch,i)=>{const c=boardCells[i];if(!c||c.textContent===ch)return;const delay=(k++)*28;
  if(reduce.matches||!c.animate||!boardKey){c.textContent=ch;return}
  const a=c.animate([{transform:'rotateX(0deg)'},{transform:'rotateX(-90deg)'}],{duration:110,delay,easing:'ease-in',fill:'forwards'});
  a.finished.then(()=>{c.textContent=ch;a.cancel();c.animate([{transform:'rotateX(90deg)'},{transform:'rotateX(0deg)'}],{duration:150,easing:'ease-out'})}).catch(()=>{});
 });
 boardKey=key;
}
/* your own tick and alarm sounds, kept in this browser */
const CUST={tick:null,alarm:null,tickName:'',alarmName:''};
async function decodeCustom(k,blob){const a=audio();if(!a)return;try{CUST[k]=await a.decodeAudioData(await blob.arrayBuffer())}catch(e){void e;CUST[k]=null;toast('That sound file could not be read')}}
async function loadCustom(){for(const k of['tick','alarm']){const b=await idbGet('snd-'+k);if(b){CUST[k+'Name']=b.name||'Your sound';await decodeCustom(k,b)}}if(PB.querySelector('#sndBox'))renderPanel()}
async function pickSound(k,f){
 if(!/^audio\//.test(f.type)){toast('Choose an audio file');return}
 if(f.size>8*1024*1024){toast('Choose a file under 8 MB');return}
 await decodeCustom(k,f);if(!CUST[k])return;
 CUST[k+'Name']=f.name;idbSet('snd-'+k,f);
 if(k==='tick')setS('tick','custom');else setS('alarmSound','custom');
 renderPanel();toast('Sound saved');
}
function clearSound(k){CUST[k]=null;CUST[k+'Name']='';idbSet('snd-'+k,null);if(k==='tick'&&S.tick==='custom')setS('tick','wood');if(k==='alarm'&&S.alarmSound==='custom')setS('alarmSound','bells');renderPanel()}
function playBuf(buf,t,gain,max){const s=AC.createBufferSource();s.buffer=buf;const g=AC.createGain(),end=t+Math.min(buf.duration,max);g.gain.setValueAtTime(gain,t);g.gain.setValueAtTime(gain,Math.max(t,end-.25));g.gain.linearRampToValueAtTime(0,end);s.connect(g);g.connect(master);s.start(t);s.stop(end+.05)}

/* ---------- settings rows for lists ---------- */
const X_SVG='<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
function alarmsHTML(){
 return'<div class="lst">'+S.alarms.map(a=>{const every=!a.days||!a.days.length;return'<div class="lrow" data-aid="'+esc(a.id)+'"><input type="time" value="'+esc(a.t)+'" data-af="t" aria-label="Alarm time"><input type="text" maxlength="40" placeholder="Label" value="'+esc(a.label||'')+'" data-af="label" aria-label="Alarm label"><input type="checkbox" class="sw" data-af="on" aria-label="Alarm on"'+(a.on?' checked':'')+'><button class="ib sm" type="button" data-adel aria-label="Delete alarm">'+X_SVG+'</button><div class="days" role="group" aria-label="Days">'+[0,1,2,3,4,5,6].map(i=>'<button type="button" class="day" data-aday="'+i+'" aria-pressed="'+(every||a.days.includes(i))+'" aria-label="'+esc(new Date(2024,0,7+i).toLocaleDateString([],{weekday:'long'}))+'">'+esc(DAYL(i))+'</button>').join('')+'</div></div>'}).join('')+'</div><button class="btn" type="button" id="alarmAdd">Add alarm</button>';
}
function worldHTML(){
 const have=new Set(S.world.map(w=>w.tz));
 return'<div class="lst">'+S.world.map((w,i)=>'<div class="lrow"><span class="grow">'+esc(w.n)+'</span><button class="ib sm" type="button" data-wdel="'+i+'" aria-label="Remove '+esc(w.n)+'">'+X_SVG+'</button></div>').join('')+'</div><div class="addrow"><select id="wcSel" aria-label="City">'+CITIES.filter(c=>!have.has(c[1])).map(c=>'<option value="'+esc(c[1])+'">'+esc(c[0])+'</option>').join('')+'</select><button class="btn" type="button" id="wcAdd">Add city</button></div>';
}
function countdownsHTML(){
 if(E)return'<p class="note">Countdowns come from Habitus. Add them on the Today page.</p>';
 return'<div class="lst">'+S.countdowns.map((c,i)=>'<div class="lrow"><span class="grow">'+esc(c.title)+' · '+esc(c.date)+'</span><button class="ib sm" type="button" data-cdel="'+i+'" aria-label="Remove '+esc(c.title)+'">'+X_SVG+'</button></div>').join('')+'</div><div class="addrow"><input type="text" id="cdT" maxlength="40" placeholder="Exams, trip, deadline" aria-label="Countdown name"><input type="date" id="cdD" aria-label="Countdown date"><button class="btn" type="button" id="cdAdd">Add</button></div>';
}
function soundsHTML(){
 const row=(k,l)=>'<div class="set"><span>'+l+(CUST[k+'Name']?'<small class="fname">'+esc(CUST[k+'Name'])+'</small>':'')+'</span><div class="rg"><label class="btn" for="up-'+k+'">Choose</label><input type="file" id="up-'+k+'" accept="audio/*" hidden>'+(CUST[k+'Name']?'<button class="btn" type="button" data-sclear="'+k+'">Remove</button>':'')+'</div></div>';
 return'<div id="sndBox">'+row('tick','Your tick sound')+row('alarm','Your alarm sound')+'</div>';
}
function listChanged(){save();renderPanel();chipsKey='';loop(false)}
PB.addEventListener('change',e=>{
 const el=e.target,r=el.closest('[data-aid]');
 if(r&&el.dataset.af){const a=S.alarms.find(x=>x.id===r.dataset.aid);if(!a)return;if(el.dataset.af==='on')a.on=el.checked;else if(el.dataset.af==='t'){if(/^\d\d:\d\d$/.test(el.value))a.t=el.value}else a.label=el.value.slice(0,40);save();loop(false);return}
 if(el.id==='up-tick'&&el.files&&el.files[0])pickSound('tick',el.files[0]);
 if(el.id==='up-alarm'&&el.files&&el.files[0])pickSound('alarm',el.files[0]);
});
PB.addEventListener('click',e=>{
 const t=e.target;
 if(t.closest('#alarmAdd')){S.alarms.push({id:uid(),t:'07:00',label:'',on:true,days:[]});listChanged();return}
 const del=t.closest('[data-adel]');if(del){const id=del.closest('[data-aid]').dataset.aid;S.alarms=S.alarms.filter(x=>x.id!==id);listChanged();return}
 const day=t.closest('[data-aday]');if(day){const a=S.alarms.find(x=>x.id===day.closest('[data-aid]').dataset.aid);if(!a)return;const i=+day.dataset.aday;let ds=a.days&&a.days.length?a.days.slice():[0,1,2,3,4,5,6];ds=ds.includes(i)?ds.filter(x=>x!==i):ds.concat(i).sort();if(!ds.length){toast('An alarm needs at least one day');return}a.days=ds.length===7?[]:ds;listChanged();return}
 if(t.closest('#wcAdd')){const sel=$('#wcSel');const c=CITIES.find(x=>x[1]===sel.value);if(c&&S.world.length<6){S.world.push({n:c[0],tz:c[1]});listChanged()}else if(S.world.length>=6)toast('Up to 6 cities');return}
 const wd=t.closest('[data-wdel]');if(wd){S.world.splice(+wd.dataset.wdel,1);listChanged();return}
 if(t.closest('#cdAdd')){const n=$('#cdT').value.trim().slice(0,40),d=$('#cdD').value;if(!n||!/^\d{4}-\d\d-\d\d$/.test(d)){toast('Add a name and a date');return}S.countdowns.push({title:n,date:d});S.countdowns.sort((a,b)=>a.date<b.date?-1:1);listChanged();return}
 const cd=t.closest('[data-cdel]');if(cd){S.countdowns.splice(+cd.dataset.cdel,1);listChanged();return}
 const sc=t.closest('[data-sclear]');if(sc){clearSound(sc.dataset.sclear);return}
});

/* ---------- Habitus bridge (when this page runs inside Habitus) ---------- */
function bridge(event,data){
 try{if(window.parent&&window.parent!==window)window.parent.postMessage(Object.assign({type:'habitus-clock',event},data||{}),location.origin==='null'?'*':location.origin)}catch(e){void e}
}
window.addEventListener('message',e=>{
 if(e.source!==window.parent||(location.origin!=='null'&&e.origin!==location.origin))return;
 const d=e.data||{};if(d.type!=='habitus-clock-cmd')return;
 if(d.cmd==='set-mode'&&MODES[d.mode])setMode(d.mode);
 else if(d.cmd==='start-focus'){setMode('focus');if(F.phase==='focus')finalize(false);F.phase='focus';if(d.minutes)S.fFocus=Math.max(1,Math.round(d.minutes));F.rem=fdur();F.running=false;fGo()}
 else if(d.cmd==='pause-focus'){if(F.running)fGo()}
 else if(d.cmd==='sync-focus'){setMode('focus');F.phase='focus';F.cur=null;F.seg=0;F.running=false;F.rem=Math.max(0,+d.remMs||0);if(d.running&&F.rem>0){const now=Date.now();F.endAt=now+F.rem;F.running=true}jump=true;changed();readUI()}
 else if(d.cmd==='bare-muted'){body.classList.toggle('muted',!!d.on)}
 else if(d.cmd==='audio-unlock'){unlock()}
 else if(d.cmd==='quiet-tick'){QUIET_TICK=!!d.on}
 else if(d.cmd==='resume-focus'){if(!F.running&&F.rem>0)fGo()}
 else if(d.cmd==='set-timer'){setMode('timer');tSet(Math.max(1,d.minutes||5)*60000);if(d.start)tGo()}
 else if(d.cmd==='set-stopwatch'){setMode('stopwatch');W.acc=d.elapsedMs||0;W.laps=Array.isArray(d.laps)?d.laps:[];W.running=false;renderLaps();changed();csLoop();if(d.running)wGo()}
 else if(d.cmd==='start-break'){setMode('focus');if(F.phase==='focus')finalize(false);F.phase=d.long?'long':'short';if(d.minutes){if(d.long)S.fLong=d.minutes;else S.fShort=d.minutes}F.rem=fdur();F.running=false;fGo()}
 else if(d.cmd==='titles'){
  TITLES=(Array.isArray(d.list)?d.list:[]).slice(0,200).map((x,i)=>({id:String(x.id),name:String(x.name||'Untitled').slice(0,80),c:i<8?i:8}));
  if(d.select!=null){F.sid=String(d.select);if(F.cur)F.cur.sid=F.sid;save()}
  readUI();if(!$('#subjMenu').hidden)subjMenu(true);loop(false);
 }
 else if(d.cmd==='countdowns'){EXTCD=(Array.isArray(d.list)?d.list:[]).map(x=>({title:String(x.title||'').slice(0,60),date:String(x.date||'')})).filter(x=>/^\d{4}-\d\d-\d\d$/.test(x.date));chipsKey='';loop(false)}
 else if(d.cmd==='goal'){if(+d.min>0){S.goal=Math.round(+d.min);save()}}
 else if(d.cmd==='workday'){const ok=v=>/^\d\d:\d\d$/.test(v||'');if(ok(d.from)&&ok(d.to)){S.wFrom=d.from;S.wTo=d.to;DPK='';save()}}
 else if(d.cmd==='state')bridge('state',{mode,timerMs:trem(),timerDurMs:T.dur,timerRunning:T.running,watchMs:wel(),watchRunning:W.running,laps:W.laps.slice(),focusPhase:F.phase,focusMs:frem(),focusRunning:F.running,focusSessions:F.n});
});

/* ---------- Lively Wallpaper: settings from Lively's Customize menu ---------- */
const LV={theme:Object.keys(THEMES).concat('auto'),layout:['pair','single'],style:['classic','soft','flat'],font:Object.keys(FONTS),bg:['solid','glow','aurora','image'],tick:['off','wood','muffle','drop','glass','flap','custom'],amb:['off','rain','brown','ocean'],board:['off','book','quote','text']};
window.livelyPropertyListener=function(name,val){
 if(!LIVELY){LIVELY=true;backUI()} /* running as a desktop wallpaper: no Back button */
 try{
  if(name==='mode'){setMode(['clock','timer','stopwatch','focus'][val]||'clock');return}
  if(LV[name]){const v=LV[name][val];if(v!==undefined)setS(name,v);return}
  if(['h24','secs','showDate','showDay','night','wall','tickClock','bounce','chime','muted'].includes(name)){setS(name,!!val);return}
  if(['size','tickVol','vol','ambVol','nDim','speed','goal'].includes(name)){if(isFinite(+val))setS(name,+val);return}
  if(name==='boardText')setS('boardText',String(val||'').slice(0,80));
 }catch(e){void e}
};

/* start */
catchUp();
if(!F.running&&!(F.rem>0))F.rem=fdur();
if(!(T.dur>0)){T.dur=T.rem=300000;T.running=false}
body.dataset.mode=mode;
document.querySelectorAll('.tab').forEach(b=>b.setAttribute('aria-selected',b.dataset.m===mode));
renderPanel();presets();renderLaps();audio();applyAll();readUI();arm();loop(false);csLoop();show();loadCustom();
(()=>{const q=new URLSearchParams(location.search);if(q.get('mode')&&MODES[q.get('mode')])setMode(q.get('mode'))})();
if(E){body.classList.add('embed');if(BARE)body.classList.add('bare');if(STILL)body.classList.add('still');bridge('ready',{mode})}
if(T.done&&mode==='timer')toast('Your timer finished while the page was closed'+(CAUGHT?'. Its time was saved.':''));
}
