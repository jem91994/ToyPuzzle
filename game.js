// The cube itself: drawing it, turning it, and timing a solve. BoredSquad checks solves by
// replaying the turns, in its cube.js, so change that too if you change what counts as a turn.
{
const $=id=>document.getElementById(id), HALF=Math.PI/2;
const status=t=>$('status').textContent=t;

/* ---------- Turns ----------
   A turn is {a: axis 0-2, l: layers, q: quarter turns, + is counterclockwise about the + axis} */
const DEF={R:[0,[1],-1],L:[0,[-1],1],U:[1,[1],-1],D:[1,[-1],1],F:[2,[1],-1],B:[2,[-1],1],
  M:[0,[0],1],E:[1,[0],1],S:[2,[0],-1],x:[0,[-1,0,1],-1],y:[1,[-1,0,1],-1],z:[2,[-1,0,1],-1]};
const DIR=[[1,1],[1,-1],[2,1],[2,-1],[0,-1],[0,1]];
const COLOR=['#fbfbf7','#ffd500','#00a651','#0b56c4','#ff6a13','#d3122d'];
const view={yaw:.62,pitch:.5};
const facing=()=>((Math.round((view.yaw-.62)/HALF)%4)+4)%4;
const turned=(a,l,q)=>{             // from "as seen by the player" to fixed cube axes
  l=l.slice();
  for(let k=facing();k--;){
    if(a==0){a=2;l=l.map(v=>-v);q=-q}
    else if(a==2)a=0;
  }
  return {a,l,q};
};
const named=(letter,back)=>{const [a,l,q]=DEF[letter];return turned(a,l,back?-q:q)};
const mod4=n=>((n%4)+4)%4;
// How BoredSquad writes a turn: axis, layers (1, 2 and 4 added up), quarter turns. "043" is R.
const write=({a,l,q})=>mod4(q)?`${a}${l.reduce((sum,v)=>sum+(1<<(v+1)),0)}${mod4(q)}`:'';
const read=text=>text.match(/.../g).map(([a,l,q])=>({a:+a,l:[-1,0,1].filter(v=>l>>(v+1)&1),q:q==='3'?-1:+q}));
const shuffle=()=>{
  const out=[];let l1=-1,l2=-1;
  while(out.length<22){
    const f=Math.random()*6|0;
    if(f===l1||(f>>1===l1>>1&&l1>>1===l2>>1))continue;
    l2=l1;l1=f;
    const [a,l]=DEF['UDFBLR'[f]];out.push({a,l,q:[1,-1,2][Math.random()*3|0]});
  }
  return out;
};

/* ---------- Scene ---------- */
const box=$('view'), calm=matchMedia('(prefers-reduced-motion:reduce)');
let renderer=null;
try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:true})}
catch(e){box.innerHTML='<p class="broken">The 3D cube could not start. Turn on hardware acceleration (WebGL) in your browser, then reload.</p>'}
if(renderer){
renderer.outputEncoding=THREE.sRGBEncoding;
renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
const cv=renderer.domElement; cv.setAttribute('aria-label','3D cube'); box.append(cv);
const scene=new THREE.Scene(), cam=new THREE.PerspectiveCamera(28,1,.1,100);
const paint=(w,h,fn)=>{const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'));return new THREE.CanvasTexture(c)};
{ // a small photo studio, for the reflections
  const t=paint(512,256,g=>{
    const k=g.createLinearGradient(0,0,0,256);k.addColorStop(0,'#fff');k.addColorStop(.5,'#b9adb3');k.addColorStop(1,'#6b5561');
    g.fillStyle=k;g.fillRect(0,0,512,256);g.fillStyle='#fff';g.fillRect(40,40,90,70);g.fillRect(300,30,120,50);g.fillStyle='#4a3a43';g.fillRect(170,90,60,80);g.fillRect(440,100,50,70);
  });
  t.encoding=THREE.sRGBEncoding;t.mapping=THREE.EquirectangularReflectionMapping;
  const p=new THREE.PMREMGenerator(renderer);scene.environment=p.fromEquirectangular(t).texture;p.dispose();
}
const rig=new THREE.Group(), sun=new THREE.DirectionalLight(0xffffff,.55);sun.position.set(-3,6,5);rig.add(sun);scene.add(rig);
const shade=new THREE.Mesh(new THREE.PlaneGeometry(8,8),new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,map:paint(256,256,g=>{
  const k=g.createRadialGradient(128,128,20,128,128,126);k.addColorStop(0,'rgba(42,12,32,.55)');k.addColorStop(.45,'rgba(42,12,32,.3)');k.addColorStop(1,'rgba(42,12,32,0)');g.fillStyle=k;g.fillRect(0,0,256,256)})}));
shade.rotation.x=-HALF;shade.position.y=-1.95;scene.add(shade);

const bodyGeo=(()=>{ // a cube with rounded edges
  const g=new THREE.BoxGeometry(.985,.985,.985,10,10,10),p=g.attributes.position,n=g.attributes.normal,r=.09,h=.985/2-r,v=new THREE.Vector3(),c=new THREE.Vector3();
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);c.copy(v).clampScalar(-h,h);v.sub(c);
    if(v.lengthSq()>0)v.normalize();
    n.setXYZ(i,v.x,v.y,v.z);c.addScaledVector(v,r);p.setXYZ(i,c.x,c.y,c.z);
  }
  return g;
})();
const stickerGeo=(()=>{
  const s=new THREE.Shape(),h=.405,r=.1;
  s.moveTo(-h+r,-h);s.lineTo(h-r,-h);s.quadraticCurveTo(h,-h,h,-h+r);s.lineTo(h,h-r);s.quadraticCurveTo(h,h,h-r,h);s.lineTo(-h+r,h);s.quadraticCurveTo(-h,h,-h,h-r);s.lineTo(-h,-h+r);s.quadraticCurveTo(-h,-h,-h+r,-h);
  return new THREE.ExtrudeGeometry(s,{depth:.006,bevelEnabled:true,bevelSize:.008,bevelThickness:.008,bevelSegments:2,curveSegments:6});
})();
const black=new THREE.MeshStandardMaterial({color:0x0b090b,roughness:.38});
const mats=COLOR.map(c=>new THREE.MeshStandardMaterial({color:new THREE.Color(c).convertSRGBToLinear(),roughness:.3,envMapIntensity:.85}));
const AX=[new THREE.Vector3(1,0,0),new THREE.Vector3(0,1,0),new THREE.Vector3(0,0,1)];
const cubies=[];
for(let x=-1;x<2;x++)for(let y=-1;y<2;y++)for(let z=-1;z<2;z++){
  if(!x&&!y&&!z)continue;
  const home=[x,y,z],o=new THREE.Mesh(bodyGeo,black);
  DIR.forEach(([a,s],i)=>{
    if(home[a]!==s)return;
    const k=new THREE.Mesh(stickerGeo,mats[i]);
    k.quaternion.setFromUnitVectors(AX[2],AX[a].clone().multiplyScalar(s));
    k.position.copy(AX[a]).multiplyScalar(s*.488);o.add(k);
  });
  scene.add(o);cubies.push({o,home,p:home.slice(),q:new THREE.Quaternion()});
}

/* ---------- Game state ---------- */
let hist=[], redo=[], queue=[], active=null, dirty=true, busy='', spin=null;
// idle: the cube is locked. ready: scrambled, waiting for the first turn. run: the clock is going.
let mode='idle', t0=0, elapsed=0, count=0, best=null;
let run=null, moves=''; // what BoredSquad needs to check a solve: its note from the start, and every turn since
let me=null; // whoever is logged in there
const KEY='rubiks-cube-v2';
const playing=()=>mode==='ready'||mode==='run';
const isSolved=()=>DIR.every(([a,s])=>{ // read straight from the stickers
  const seen=new Set();
  for(const c of cubies)if(c.p[a]===s){const v=AX[a].clone().multiplyScalar(s).applyQuaternion(c.q.clone().invert());seen.add([v.x,v.y,v.z].map(n=>Math.round(n)+0).join())}
  return seen.size===1;
});
const place=(c,rot)=>{
  c.o.position.set(...c.p);c.o.quaternion.copy(c.q);
  if(rot){c.o.position.applyQuaternion(rot);c.o.quaternion.premultiply(rot)}
};
const rotQ=(a,ang)=>new THREE.Quaternion().setFromAxisAngle(AX[a],ang);
const pose=(t,ang)=>{const r=rotQ(t.a,ang);for(const c of cubies)if(t.l.includes(c.p[t.a]))place(c,r);dirty=true};
const centre=(a,s)=>{const c=cubies.find(c=>c.p[a]===s&&!c.p[(a+1)%3]&&!c.p[(a+2)%3]);return DIR.findIndex(([b,k])=>c.home[b]===k)};
const commit=t=>{
  const r=rotQ(t.a,t.q*HALF),v=new THREE.Vector3();
  for(const c of cubies)if(t.l.includes(c.p[t.a])){
    v.set(...c.p).applyQuaternion(r);c.p=[v.x,v.y,v.z].map(n=>Math.round(n)+0);
    c.q.premultiply(r).normalize();place(c);
  }
  dirty=true;
};
const fmt=ms=>{const c=Math.floor(ms/10);return `${Math.floor(c/6000)}:${String(Math.floor(c/100)%60).padStart(2,'0')}.${String(c%100).padStart(2,'0')}`};
// The clock keeps going while the page is closed, so closing it isn't a way to stop and think.
const now=()=>mode==='run'?Date.now()-t0:elapsed;
const save=()=>{
  const own=me?{}:{best}; // a member's best is kept by the site
  try{
    const old=JSON.parse(localStorage.getItem(KEY))||{};
    localStorage.setItem(KEY,JSON.stringify({...old,c:cubies.map(c=>[c.p,c.q.toArray()]),hist:hist.slice(-400),mode,t0,elapsed,count,run,moves,speed:$('speed').value,...own}));
  }catch(e){}
};
const paintKeys=()=>{
  document.querySelectorAll('#keys button').forEach(b=>{
    const [a,l]=DEF[b.dataset.m[0]],t=turned(a,l,1);b.style.background=COLOR[centre(t.a,t.l[0])];
  });
};
const ui=()=>{
  $('time').textContent=fmt(now());
  $('stats').textContent=count+(count===1?' turn':' turns')+(best!=null?' · best '+fmt(best):'');
  $('undo').disabled=!!busy||!playing()||!hist.length;$('redo').disabled=!!busy||!playing()||!redo.length;
  $('scramble').disabled=$('reset').disabled=!!busy;
  document.querySelectorAll('#keys button').forEach(b=>b.disabled=!!busy||!playing());
  paintKeys();
};
const after=t=>{ // book-keeping once a turn has landed
  const whole=t.l.length===3;
  if(t.src==='undo')redo.push({a:t.a,l:t.l,q:-t.q});
  else if(t.src!=='setup'){hist.push({a:t.a,l:t.l,q:t.q});if(t.src!=='redo')redo=[]}
  if(t.src!=='setup')moves+=write(t);
  if(!whole&&t.src!=='setup'){
    if(mode==='ready'){mode='run';t0=Date.now()}
    count++;
    if(isSolved())solved();
  }
  if(busy&&!queue.length)finish();
  ui();if(!queue.length)save();
};
const solved=()=>{
  elapsed=Date.now()-t0;mode='idle';queue=[];
  const time=elapsed,text=`Solved in ${fmt(time)} with ${count} turns.`,better=best==null||time<best;
  if(better)best=time;
  status(text+(better?' That is your best time.':''));cheer();
  if(!me)return;
  if(!run)return status(`${text} It started without a connection to BoredSquad, so it wasn’t saved.`);
  site.finish({run,score:time,turns:moves}).then(({best:kept,record,problem})=>{
    if(!problem)best=kept;
    if(mode==='idle'&&!busy)status(`${text} ${problem||(record?'That is your best time, and it’s on the leaderboard.':'Your best is still '+fmt(best)+'.')}`);
    ui();
  });
};
let onDone=null;
const finish=()=>{busy='';const f=onDone;onDone=null;if(f)f()};
const cheer=()=>{if(!calm.matches)spin={from:view.yaw,t:performance.now()}};
const turnMs=()=>[0,900,700,540,420,330,250,190,140,100,60][+$('speed').value];
const start=(t,ang=0)=>{active={t,from:ang,to:t.q*HALF,at:performance.now(),ms:t.ms||turnMs()*(Math.abs(t.q)===2?1.4:1)}};
const land=()=>{const t=active.t;active=null;if(t.q)commit(t);else{for(const c of cubies)place(c);dirty=true}if(t.q)after(t)};
const user=t=>{
  if(busy)return;
  if(!playing())return status('Scramble the cube first. Then you can turn it.');
  queue.push(t);
};
const deal=(turns,done)=>{onDone=done;queue=turns.map(t=>({...t,src:'setup',ms:70}))};
const flush=()=>{while(active||queue.length){if(!active)start(queue.shift());land()}};

const clear=()=>{
  queue=[];active=hold=null;busy='';onDone=null;hist=[];redo=[];mode='idle';elapsed=0;count=0;run=null;moves='';
  for(const c of cubies){c.p=c.home.slice();c.q.identity();place(c)}dirty=true;
};

/* ---------- Buttons ---------- */
$('keys').innerHTML=["","'"].map(s=>[...'UDLRFB'].map(f=>`<button data-m="${f}${s}" aria-label="Turn ${f} ${s?'counterclockwise':'clockwise'}">${f}${s}</button>`).join('')).join('');
$('keys').onclick=e=>{const m=e.target.dataset.m;if(m)user(named(m[0],m.length>1))};
$('scramble').onclick=async()=>{
  clear();busy='scramble';status('Scrambling');ui();
  const given=me&&await site.start(); // for a member the site picks the scramble, so it can check the solve
  run=given?.run??null;
  deal(given?read(given.scramble):shuffle(),()=>{hist=[];redo=[];mode='ready';status('Scrambled. The timer starts on your first turn.')});
};
const undo=()=>{if(busy||!playing())return;flush();const t=hist.pop();if(t)queue.push({a:t.a,l:t.l,q:-t.q,src:'undo'});ui()};
const again=()=>{if(busy||!playing())return;flush();const t=redo.pop();if(t)queue.push({...t,src:'redo'});ui()};
$('undo').onclick=undo;$('redo').onclick=again;
$('reset').onclick=()=>{clear();view.yaw=.62;view.pitch=.5;status('Back to a solved cube. Scramble it to play.');ui();save()};
$('speed').oninput=save;

addEventListener('keydown',e=>{
  if(/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName))return;
  const k=e.key.toLowerCase();
  if((e.ctrlKey||e.metaKey)&&k==='z'){e.preventDefault();return e.shiftKey?again():undo()}
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  const look={arrowleft:[-.15,0],arrowright:[.15,0],arrowup:[0,.12],arrowdown:[0,-.12]}[k];
  if(look){e.preventDefault();return orbit(...look)}
  if(e.repeat||k.length!==1||!'udlrfbmesxyz'.includes(k))return;
  user(named('xyz'.includes(k)?k:k.toUpperCase(),e.shiftKey));
});

/* ---------- Pointer: stickers turn, background orbits ---------- */
let lastFace=0;
const orbit=(dx,dy)=>{
  view.yaw+=dx;view.pitch=Math.max(-1.2,Math.min(1.2,view.pitch+dy));dirty=true;
  if(facing()!==lastFace){lastFace=facing();paintKeys()}
};
const ray=new THREE.Raycaster();let hold=null;
const toScreen=v=>{const p=v.clone().project(cam);return [(p.x+1)/2*cv.clientWidth,(1-p.y)/2*cv.clientHeight]};
cv.onpointerdown=e=>{
  if(hold)return;
  try{cv.setPointerCapture(e.pointerId)}catch(err){}
  cv.classList.add('hold');
  hold={id:e.pointerId,x:e.clientX,y:e.clientY,lx:e.clientX,ly:e.clientY,kind:'orbit'};
  if(busy||e.button||!playing())return; // locked: a drag anywhere looks around
  flush();
  const b=cv.getBoundingClientRect();
  ray.setFromCamera({x:(e.clientX-b.left)/b.width*2-1,y:1-(e.clientY-b.top)/b.height*2},cam);
  const h=ray.intersectObjects(cubies.map(c=>c.o))[0];
  if(!h)return;
  const c=cubies.find(c=>c.o===h.object),v=h.point.toArray(),n=[0,1,2].reduce((m,i)=>Math.abs(v[i])>Math.abs(v[m])?i:m,0);
  Object.assign(hold,{kind:'pick',c,n,s:Math.sign(v[n]),pt:h.point});
};
cv.onpointermove=e=>{
  if(!hold||e.pointerId!==hold.id)return;
  if(hold.kind==='orbit'){orbit(-(e.clientX-hold.lx)*.008,(e.clientY-hold.ly)*.008);hold.lx=e.clientX;hold.ly=e.clientY;return}
  const dx=e.clientX-hold.x,dy=e.clientY-hold.y;
  if(hold.kind==='pick'){
    if(Math.hypot(dx,dy)<7)return;
    let top=-1;const o=toScreen(hold.pt);
    for(const t of [0,1,2])if(t!==hold.n){
      const p=toScreen(hold.pt.clone().add(AX[t])),sx=p[0]-o[0],sy=p[1]-o[1],len=Math.hypot(sx,sy)||1,fit=Math.abs(dx*sx+dy*sy)/len;
      if(fit>top){top=fit;hold.sx=sx/len;hold.sy=sy/len;hold.len=len;hold.t=t}
    }
    const a=3-hold.n-hold.t,cross=((hold.t-hold.n+3)%3===1?1:-1)*hold.s; // normal x tangent
    Object.assign(hold,{kind:'turn',turn:{a,l:[hold.c.p[a]],q:0},sign:cross,ang:0,at:performance.now()});
  }
  hold.ang=hold.sign*(dx*hold.sx+dy*hold.sy)/Math.max(hold.len,30)/1.35;
  pose(hold.turn,hold.ang);
};
const release=e=>{
  if(!hold||e.pointerId!==hold.id)return;
  const h=hold;hold=null;cv.classList.remove('hold');
  if(h.kind!=='turn')return;
  let q=e.type==='pointercancel'||!playing()?0:Math.round(h.ang/HALF);
  if(!q&&e.type!=='pointercancel'&&playing()&&Math.abs(h.ang)>.2&&performance.now()-h.at<260)q=Math.sign(h.ang); // a quick flick
  h.turn.q=q;h.turn.ms=130;start(h.turn,h.ang);
};
cv.onpointerup=cv.onpointercancel=release;
cv.oncontextmenu=e=>e.preventDefault();

/* ---------- Loop ---------- */
const fit=()=>{
  const w=box.clientWidth,h=box.clientHeight;if(!w||!h)return;
  renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();dirty=true;
};
const ro=new ResizeObserver(fit);ro.observe(box);
let shown='';
const frame=ts=>{
  requestAnimationFrame(frame);
  const t=performance.now();
  if(!active&&queue.length&&!(hold&&hold.kind==='turn')){start(queue.shift())}
  if(active){
    const k=Math.min(1,(t-active.at)/active.ms),e=k<.5?2*k*k:1-((2-2*k)**2)/2;
    if(k>=1)land();else if(!calm.matches)pose(active.t,active.from+(active.to-active.from)*e);
  }
  if(spin){
    const k=Math.min(1,(t-spin.t)/1300);view.yaw=spin.from+Math.PI*2*(1-(1-k)**3);dirty=true;
    if(k>=1||hold){if(k>=1)view.yaw=spin.from;spin=null;paintKeys()}
  }
  if(mode==='run'){const s=fmt(now());if(s!==shown)$('time').textContent=shown=s}
  if(!dirty)return;dirty=false;
  const d=2.75/Math.sin(Math.min(cam.fov*Math.PI/360,Math.atan(Math.tan(cam.fov*Math.PI/360)*cam.aspect)));
  cam.position.set(Math.sin(view.yaw)*Math.cos(view.pitch)*d,Math.sin(view.pitch)*d,Math.cos(view.yaw)*Math.cos(view.pitch)*d);
  cam.lookAt(0,-.12,0);rig.rotation.y=view.yaw;renderer.render(scene,cam);
};
const account=()=>{
  if(!site.leaderboard)return;
  $('home').hidden=$('account').hidden=false;
  $('who').textContent=me?`Playing as ${me.name}. Your best time is saved. `:'Playing as a guest. ';
  $('login').hidden=!!me;$('login').href=site.login;$('board').href=site.leaderboard;
};
const boot=async()=>{
  me=await site.me();
  let d=null;try{d=JSON.parse(localStorage.getItem(KEY))}catch(e){}
  if(d?.c?.length===26){
    d.c.forEach(([p,q],i)=>{cubies[i].p=p;cubies[i].q.fromArray(q)});
    hist=d.hist||[];mode=d.mode||'idle';t0=d.t0||0;elapsed=d.elapsed||0;count=d.count||0;run=d.run??null;moves=d.moves||'';
    best=d.best??null;if(d.speed)$('speed').value=d.speed;
    if(mode==='run')status('Welcome back. The timer kept going.');
    if(mode==='ready')status('Scrambled. The timer starts on your first turn.');
  }
  if(me)best=me.best;
  for(const c of cubies)place(c);
  account();fit();ui();requestAnimationFrame(frame);
};
addEventListener('pagehide',()=>{if(!busy)save()});
boot();
}
}
