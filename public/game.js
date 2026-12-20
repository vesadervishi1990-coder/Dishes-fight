// Dish Fight: game logic (Three.js r128)
{
const $=id=>document.getElementById(id);
if(!window.THREE){$('loading').textContent='Could not load the 3D engine. Check your connection and reload.';throw new Error('three missing')}
const T=THREE,stage=$('stage'),fxc=$('fx'),fx2=fxc.getContext('2d');
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd=(a,b)=>a+Math.random()*(b-a),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const DISH={plate:{dmg:15,cd:900,sp:12},cup:{dmg:10,cd:550,sp:15},glass:{dmg:25,cd:1600,sp:10}};
const EXTRA={teapot:{dmg:35,sp:10},slipper:{dmg:20,sp:15}};const D=k=>DISH[k]||EXTRA[k];
const NAMES={plate:'a plate',cup:'a cup',glass:'a glass',teapot:"Grandma's teapot",slipper:'THE SLIPPER'};
const LINES={hurt:['Not the good china!','My face!',"That was Grandma's!",'Ow ow ow!',"You'll pay for that!",'Who raised you?!','I just ate!','My hair!','Rude!!'],
 ko:['Tell Mom I tried...','I see the light... oh, a lamp','Bury me with my plates','I need a nap','Worth it'],
 taunt:['Missed me!','Is that all?','Nice throw... NOT','Come here!','My grandma throws harder!','Catch!']};
const G=9.8,RW=12,RD=9,PR=.36,WALK=2.9,RUN=5.2;
const BOTNAMES=['Auntie Dot','Uncle Bo','Grandpa Sal'];
const SEATS=[[0,3.6],[0,-3.6],[-8.4,4.2],[8.2,-4.6]];

// ---------- renderer & scene ----------
const renderer=new T.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.35));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.outputEncoding=T.sRGBEncoding;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
stage.prepend(renderer.domElement);
const scene=new T.Scene();scene.background=new T.Color('#2a1d14');
const cam=new T.PerspectiveCamera(72,1,.05,60);cam.rotation.order='YXZ';scene.add(cam);
let W=0,H=0;
function resize(){W=stage.clientWidth;H=stage.clientHeight;renderer.setSize(W,H,false);cam.aspect=W/H;cam.fov=W<H?80:68;cam.updateProjectionMatrix();const d=Math.min(devicePixelRatio||1,2);fxc.width=W*d;fxc.height=H*d;fx2.setTransform(d,0,0,d,0,0)}
const ro=new ResizeObserver(resize);ro.observe(stage);resize();

function canvasTex(w,h,draw,rep){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=4;if(rep){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rep[0],rep[1])}return t}
const std=(o)=>new T.MeshStandardMaterial(o);
function box(w,h,d,m,x,y,z,shadow=true){const b=new T.Mesh(new T.BoxGeometry(w,h,d),m);b.position.set(x,y,z);b.castShadow=shadow;b.receiveShadow=true;scene.add(b);return b}

// ---------- the house: kitchen | dining room | living room ----------
// Every solid thing is also listed in OBS (axis-aligned boxes) so players bump into it
// and thrown dishes smash on it. h = height of its top.
const OBS=[];let pendM=null,tvScr=null;
function solid(x0,x1,z0,z1,h,m,y0=0,collide=true){const b=box(x1-x0,h-y0,z1-z0,m,(x0+x1)/2,(h+y0)/2,(z0+z1)/2);if(collide)OBS.push({x0,x1,z0,z1,h});return b}
function surfaceAt(x,z){let t=0;for(const o of OBS)if(x>o.x0&&x<o.x1&&z>o.z0&&z<o.z1&&o.h>t)t=o.h;return t}
function losClear(ax,az,bx,bz,minH=1.35,pad=0){for(const o of OBS){if(o.h<minH)continue;let t0=0,t1=1;const dx=bx-ax,dz=bz-az;
  for(const[p,d,lo,hi]of[[ax,dx,o.x0-pad,o.x1+pad],[az,dz,o.z0-pad,o.z1+pad]]){if(Math.abs(d)<1e-9){if(p<lo||p>hi){t0=2;break}continue}let a=(lo-p)/d,b=(hi-p)/d;if(a>b)[a,b]=[b,a];t0=Math.max(t0,a);t1=Math.min(t1,b);if(t0>t1)break}
  if(t0<=t1&&t0<1)return false}return true}
function freeSpot(){for(let i=0;i<60;i++){const x=rnd(-RW+1,RW-1),z=rnd(-RD+1,RD-1);if(!OBS.some(o=>x>o.x0-.6&&x<o.x1+.6&&z>o.z0-.6&&z<o.z1+.6))return{x,z}}return{x:0,z:3.5}}

// floors
const floorTex=canvasTex(512,512,(g,w,h)=>{const ph=64;for(let y=0;y<h;y+=ph){let x=-rnd(0,200);while(x<w){const len=rnd(160,300),l=rnd(38,50);g.fillStyle=`hsl(28,${rnd(38,48)}%,${l}%)`;g.fillRect(x,y,len,ph);g.strokeStyle='rgba(40,20,8,.25)';g.lineWidth=1;for(let k=0;k<6;k++){g.beginPath();g.moveTo(x,y+rnd(4,ph-4));g.bezierCurveTo(x+len*.3,y+rnd(0,ph),x+len*.6,y+rnd(0,ph),x+len,y+rnd(4,ph-4));g.stroke()}g.fillStyle='rgba(30,15,5,.6)';g.fillRect(x,y,2,ph);x+=len}g.fillStyle='rgba(30,15,5,.55)';g.fillRect(0,y,w,2)}},[6,5]);
const floor=new T.Mesh(new T.PlaneGeometry(RW*2,RD*2),std({map:floorTex,roughness:.55}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
function flat(w,d,x,z,m,y=.004){const f=new T.Mesh(new T.PlaneGeometry(w,d),m);f.rotation.x=-Math.PI/2;f.position.set(x,y,z);f.receiveShadow=true;scene.add(f);return f}
const tileTex=canvasTex(256,256,(g,w,h)=>{for(let y=0;y<4;y++)for(let x=0;x<4;x++){g.fillStyle=(x+y)%2?'#e9e4da':'#2f3438';g.fillRect(x*64,y*64,64,64)}g.strokeStyle='rgba(0,0,0,.25)';g.lineWidth=2;for(let i=0;i<=4;i++){g.beginPath();g.moveTo(i*64,0);g.lineTo(i*64,h);g.moveTo(0,i*64);g.lineTo(w,i*64);g.stroke()}},[7.5/1.2,18/1.2]);
flat(7.5,18,-8.25,0,std({map:tileTex,roughness:.35}),.003);
const rugTex=canvasTex(256,256,(g,w,h)=>{g.fillStyle='#7a2a2a';g.fillRect(0,0,w,h);g.strokeStyle='#d9b77a';g.lineWidth=8;g.strokeRect(14,14,w-28,h-28);g.lineWidth=3;g.strokeRect(30,30,w-60,h-60);g.fillStyle='#d9b77a';for(let i=0;i<6;i++){g.beginPath();g.arc(w/2,h/2,10+i*14,0,7);g.globalAlpha=.15;g.fill()}g.globalAlpha=1});
flat(5.2,3.6,0,0,std({map:rugTex,roughness:.95}),.005);
const rug2Tex=canvasTex(256,256,(g,w,h)=>{g.fillStyle='#2f4f5a';g.fillRect(0,0,w,h);g.strokeStyle='#e8dcc0';g.lineWidth=5;for(let i=0;i<8;i++){g.beginPath();g.moveTo(0,i*36+10);for(let x=0;x<=w;x+=16)g.lineTo(x,i*36+10+Math.sin(x/16)*6);g.stroke()}});
flat(4.2,5,9.4,0,std({map:rug2Tex,roughness:.95}),.005);

// walls
const wallTex=canvasTex(256,256,(g,w,h)=>{g.fillStyle='#d9c9a8';g.fillRect(0,0,w,h);for(let i=0;i<2000;i++){g.fillStyle=`rgba(${Math.random()<.5?255:120},${Math.random()<.5?240:100},200,.04)`;g.fillRect(rnd(0,w),rnd(0,h),2,2)}g.strokeStyle='rgba(150,120,80,.18)';g.lineWidth=10;for(let x=0;x<w;x+=64){g.beginPath();g.moveTo(x,0);g.lineTo(x,h);g.stroke()}},[2,1]);
const wallM=std({map:wallTex,roughness:.9}),wainM=std({color:'#4a3020',roughness:.6}),trimM=std({color:'#efe6d6',roughness:.5});
const greenWall=std({color:'#9db89a',roughness:.9}),blueWall=std({color:'#c9d6e3',roughness:.9});
function outerWall(x,z,ry,len,m){const p=new T.Mesh(new T.PlaneGeometry(len,3.2),m);p.position.set(x,1.6,z);p.rotation.y=ry;p.receiveShadow=true;scene.add(p);
  const wa=new T.Mesh(new T.BoxGeometry(len,1,.06),wainM);wa.position.set(x,.5,z);wa.rotation.y=ry;wa.translateZ(.03);wa.receiveShadow=true;scene.add(wa)}
// back (north, z=-RD) and front (south, z=+RD) walls are split per room so each room has its own colour
for(const[x0,x1,m]of[[-RW,-4.5,greenWall],[-4.5,4.5,wallM],[4.5,RW,blueWall]]){
  if(m===wallM){
    outerWall(-3.85,-RD,0,1.3,m);outerWall(1.25,-RD,0,6.5,m);
    box(1.2,1,.12,wallM,-2.6,2.7,-RD,false);
  }else outerWall((x0+x1)/2,-RD,0,x1-x0,m);
  outerWall((x0+x1)/2,RD,Math.PI,x1-x0,m)}
outerWall(-RW,0,Math.PI/2,RD*2,greenWall);outerWall(RW,0,-Math.PI/2,RD*2,blueWall);
// interior walls with wide doorways
function innerWall(x,z0,z1,mA,mB){const len=z1-z0,zc=(z0+z1)/2;OBS.push({x0:x-.09,x1:x+.09,z0,z1,h:3.2});
  for(const[s,m]of[[-1,mA],[1,mB]]){const p=new T.Mesh(new T.PlaneGeometry(len,3.2),m);p.position.set(x+s*.09,1.6,zc);p.rotation.y=s<0?-Math.PI/2:Math.PI/2;p.receiveShadow=true;p.castShadow=true;scene.add(p);
    const wa=new T.Mesh(new T.BoxGeometry(.04,1,len),wainM);wa.position.set(x+s*.11,.5,zc);scene.add(wa)}
  const top=new T.Mesh(new T.BoxGeometry(.18,.02,len),trimM);top.position.set(x,3.19,zc);scene.add(top);
  for(const e of[z0,z1])if(e>-RD+.1&&e<RD-.1){const c=new T.Mesh(new T.BoxGeometry(.24,3.2,.1),trimM);c.position.set(x,1.6,e);c.castShadow=true;scene.add(c)}}
innerWall(-4.5,-RD,-1.7,greenWall,wallM);innerWall(-4.5,1.7,RD,greenWall,wallM);
innerWall(4.5,-RD,-1.7,wallM,blueWall);innerWall(4.5,1.7,RD,wallM,blueWall);
for(const x of[-4.5,4.5]){const lintel=new T.Mesh(new T.BoxGeometry(.2,.6,3.4),trimM);lintel.position.set(x,2.9,0);scene.add(lintel)}
const ceil=new T.Mesh(new T.PlaneGeometry(RW*2,RD*2),std({color:'#efe7da',roughness:1}));ceil.rotation.x=Math.PI/2;ceil.position.y=3.2;scene.add(ceil);
// windows
const winTex=canvasTex(128,256,(g,w,h)=>{const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#bfe0ff');gr.addColorStop(.7,'#fff4d6');gr.addColorStop(1,'#a9c98a');g.fillStyle=gr;g.fillRect(0,0,w,h)});
const fm=std({color:'#f3ede2',roughness:.4}),curtM=std({color:'#8e3b46',roughness:.95});
function windowAt(x,z,ry){const g=new T.Group();g.position.set(x,0,z);g.rotation.y=ry;scene.add(g);
  const wn=new T.Mesh(new T.PlaneGeometry(1.4,1.7),new T.MeshBasicMaterial({map:winTex}));wn.position.set(0,1.85,.02);g.add(wn);
  for(const[w,h,px,py]of[[1.55,.08,0,2.74],[1.55,.1,0,.98],[.08,1.75,-.74,1.86],[.08,1.75,.74,1.86],[.05,1.7,0,1.86],[1.5,.05,0,1.86]]){const b=new T.Mesh(new T.BoxGeometry(w,h,.1),fm);b.position.set(px,py,.05);g.add(b)}
  for(const s of[-1,1]){const c=new T.Mesh(new T.BoxGeometry(.35,2.3,.06),curtM);c.position.set(s*.95,1.75,.12);c.castShadow=true;g.add(c)}}
windowAt(2.6,-RD,0);windowAt(-8,RD,Math.PI);windowAt(0,RD,Math.PI);windowAt(10.4,RD,Math.PI);windowAt(-RW,-3,Math.PI/2);
// painting
const artTex=canvasTex(256,192,(g,w,h)=>{const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#f0b46a');gr.addColorStop(1,'#6b8fa8');g.fillStyle=gr;g.fillRect(0,0,w,h);g.fillStyle='#2f4a3a';g.beginPath();g.moveTo(0,h);g.lineTo(70,h*.5);g.lineTo(140,h*.75);g.lineTo(200,h*.45);g.lineTo(w,h);g.fill();g.fillStyle='#fff3c4';g.beginPath();g.arc(190,50,18,0,7);g.fill()});
const art=new T.Mesh(new T.PlaneGeometry(1.4,1.05),std({map:artTex,roughness:.7}));art.position.set(-4.39,1.95,4.5);art.rotation.y=Math.PI/2;scene.add(art);
const nanaTex=canvasTex(192,256,(g,w,h)=>{g.fillStyle='#e8dcc0';g.fillRect(0,0,w,h);g.fillStyle='#6b4a3a';g.beginPath();g.ellipse(96,110,44,56,0,0,7);g.fill();g.fillStyle='#e9c3a0';g.beginPath();g.ellipse(96,120,34,42,0,0,7);g.fill();g.fillStyle='#ddd';g.beginPath();g.arc(96,72,30,Math.PI,0);g.fill();g.fillStyle='#333';g.fillRect(78,114,10,4);g.fillRect(104,114,10,4);g.strokeStyle='#333';g.lineWidth=3;g.beginPath();g.arc(96,140,12,.2,Math.PI-.2);g.stroke();g.fillStyle='#7b3f8c';g.fillRect(40,180,112,76);g.font='bold 16px serif';g.fillStyle='#5a3a20';g.textAlign='center';g.fillText('GRANDMA',96,250)});
const nana=new T.Mesh(new T.PlaneGeometry(.9,1.2),std({map:nanaTex,roughness:.7}));nana.position.set(0,2,-RD+.03);scene.add(nana);box(1.02,1.32,.04,std({color:'#8a6a2a',metalness:.5,roughness:.4}),0,2,-RD+.01,false);

// ---- dining room (centre) ----
const grain=canvasTex(512,256,(g,w,h)=>{
  g.fillStyle='#965837';g.fillRect(0,0,w,h);
  for(let i=0;i<580;i++){
    const y=rnd(-5,260);
    g.strokeStyle=i%3?'#4218002c':'#f8c58a38';g.lineWidth=rnd(.3,2);
    g.beginPath();g.moveTo(0,y);g.bezierCurveTo(170,y+rnd(-14,14),260,y+rnd(-8,8),w,y);g.stroke();
  }
});
const wood=std({map:grain,roughness:.46}),darkWood=std({map:grain,color:'#a77c65',roughness:.53});
const weave=canvasTex(128,128,(g,w,h)=>{
  g.fillStyle='#fff';g.fillRect(0,0,w,h);g.fillStyle='#0002';
  for(let i=0;i<128;i+=4){g.fillRect(0,i,w,1);g.fillRect(i,0,1,h)}
},[3,3]);
const linen=std({map:weave,color:'#2a7068',roughness:.92}),brass=std({color:'#dfa453',metalness:.48,roughness:.3});
// Round the edges of upholstered and carved parts while keeping flat centres.
function softBox(w,h,d,r,mat,x,y,z,parent=scene){
  const geo=new T.BoxGeometry(w,h,d,8,8,8),p=geo.attributes.position,n=geo.attributes.normal;
  const v=new T.Vector3(),c=new T.Vector3(),limit=new T.Vector3(w/2-r,h/2-r,d/2-r),low=limit.clone().negate();
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);c.copy(v).clamp(low,limit);v.sub(c).normalize();
    n.setXYZ(i,v.x,v.y,v.z);v.multiplyScalar(r).add(c);p.setXYZ(i,v.x,v.y,v.z);
  }
  const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);m.castShadow=m.receiveShadow=true;return m;
}
function turned(parent,x,y,z,rad,base,h,m){
  const obj=new T.Mesh(new T.CylinderGeometry(rad,base,h,12),m);
  obj.position.set(x,y,z);obj.castShadow=obj.receiveShadow=true;parent.add(obj);return obj;
}
const TW=1.3,TD=.7,TH=.78;
solid(-TW,TW,-TD,TD,TH+.01,wood,TH-.05);
for(const[sx,sz]of[[1,1],[1,-1],[-1,1],[-1,-1]])box(.08,TH-.05,.08,wood,sx*(TW-.12),(TH-.05)/2,sz*(TD-.12));
const clothTex=canvasTex(128,128,(g,w,h)=>{g.fillStyle='#f6f1e7';g.fillRect(0,0,w,h);g.strokeStyle='rgba(180,60,60,.35)';g.lineWidth=6;for(let i=0;i<w;i+=32){g.beginPath();g.moveTo(i,0);g.lineTo(i,h);g.moveTo(0,i);g.lineTo(w,i);g.stroke()}},[6,3]);
const cloth=std({map:clothTex,roughness:.85});
box(TW*2+.1,.02,TD*2+.1,cloth,0,TH+.0015,0);box(TW*2+.1,.32,.01,cloth,0,TH-.16,TD+.05);box(TW*2+.1,.32,.01,cloth,0,TH-.16,-TD-.05);box(.01,.32,TD*2+.1,cloth,TW+.05,TH-.16,0);box(.01,.32,TD*2+.1,cloth,-TW-.05,TH-.16,0);
const chairs=[];
function chair(x,z,ry){
  const g=new T.Group();scene.add(g);g.position.set(x,0,z);g.rotation.y=ry;
  chairs.push({x,z,ry,g,until:0});g.userData.chair=true;
  softBox(.51,.07,.5,.026,wood,0,.435,0,g);
  softBox(.49,.095,.46,.046,linen,0,.506,.018,g);
  for(const a of [-1,1]){
    for(const b of [-1,1]){
      const leg=turned(g,a*.206,.21,b*.2,.032,.018,.43,wood);
      leg.rotation.z=a*.055;leg.rotation.x=-b*.055;
      turned(g,a*.217,.035,b*.212,.02,.02,.05,brass);
    }
    const post=turned(g,a*.214,.755,-.249,.027,.023,.68,wood);post.rotation.x=-.12;
  }
  for(let i=-2;i<=2;i++)turned(g,i*.072,.777,-.247,.013,.012,.51,wood).rotation.x=-.12;
  softBox(.505,.111,.066,.029,wood,0,1.055,-.285,g);
  softBox(.42,.055,.05,.02,wood,0,.625,-.231,g);
  OBS.push({x0:x-.245,x1:x+.245,z0:z-.245,z1:z+.245,h:.53});
  const bx=x-Math.sin(ry)*.255,bz=z-Math.cos(ry)*.255;
  const w=Math.abs(Math.sin(ry))>.5?.04:.24,d=.28-w;
  OBS.push({x0:bx-w,x1:bx+w,z0:bz-d,z1:bz+d,h:1.09});
}
chair(-.7,1.1,Math.PI);chair(.7,1.1,Math.PI);chair(-.7,-1.1,0);chair(.7,-1.1,0);chair(-1.7,0,-Math.PI/2);chair(1.7,0,Math.PI/2);
// pillars you can hide behind
const pillarM=std({color:'#ece3d3',roughness:.6});
for(const[x,z]of[[-2.6,-3.6],[2.6,-3.6],[-2.6,3.6],[2.6,3.6]]){solid(x-.25,x+.25,z-.25,z+.25,3.2,pillarM);box(.6,.12,.6,trimM,x,.06,z,false);box(.6,.12,.6,trimM,x,3.12,z,false)}
// sideboard + china cabinet + grandfather clock
solid(-1.6,1.6,-RD,-RD+.55,.95,darkWood);
solid(-4.38,-3.8,5.6,7.4,2.1,darkWood);
{const gl=new T.Mesh(new T.PlaneGeometry(1.6,1.5),new T.MeshStandardMaterial({color:'#bcd4e0',roughness:.05,transparent:true,opacity:.35}));gl.position.set(-3.78,1.2,6.5);gl.rotation.y=Math.PI/2;scene.add(gl)}
solid(3.8,4.38,-7.6,-7,2.3,darkWood);
{const face=new T.Mesh(new T.CircleGeometry(.2,24),std({color:'#f5ecd5'}));face.position.set(3.79,1.85,-7.3);face.rotation.y=-Math.PI/2;scene.add(face);
 const pend=new T.Mesh(new T.CylinderGeometry(.06,.06,.02,16),std({color:'#c9a24a',metalness:.9,roughness:.3}));pend.rotation.z=Math.PI/2;pend.position.set(3.78,1.1,-7.3);scene.add(pend);pendM=pend}
// potted plants
const potM=std({color:'#a4572e',roughness:.8}),leafM=std({color:'#3e7a3a',roughness:.8});
function plant(x,z,s=1){OBS.push({x0:x-.25*s,x1:x+.25*s,z0:z-.25*s,z1:z+.25*s,h:1.6*s});
  const p=new T.Mesh(new T.CylinderGeometry(.25*s,.2*s,.5*s,16),potM);p.position.set(x,.25*s,z);p.castShadow=true;scene.add(p);
  for(let i=0;i<7;i++){const l=new T.Mesh(new T.SphereGeometry(.28*s,10,8),leafM);l.scale.set(1,.6,1);l.position.set(x+rnd(-.2,.2)*s,(.7+i*.13)*s,z+rnd(-.2,.2)*s);l.castShadow=true;scene.add(l)}}
// ---- kitchen (west) ----
const counterM=std({color:'#f0ece4',roughness:.6}),topM=std({color:'#3a3f44',roughness:.25,metalness:.2}),steel=std({color:'#c9ced2',metalness:.85,roughness:.3});
solid(-RW,-RW+.65,-6.6,5.9,.92,counterM);box(.67,.04,12.5,topM,-RW+.33,.94,-.35,false);
for(let z=-6.2;z<5.8;z+=.6){box(.02,.7,.55,std({color:'#e4ded3',roughness:.6}),-RW+.66,.42,z+.27,false);box(.02,.03,.14,steel,-RW+.68,.72,z+.27,false)}
box(.4,.06,.6,steel,-RW+.33,.95,-2,false);box(.05,.35,.05,steel,-RW+.15,1.12,-2,false);
{const st=box(.62,.02,.62,std({color:'#111',roughness:.3}),-RW+.33,.95,2.2,false);for(const[a,b]of[[-.14,-.14],[.14,-.14],[-.14,.14],[.14,.14]]){const r=new T.Mesh(new T.TorusGeometry(.08,.01,6,20),steel);r.rotation.x=Math.PI/2;r.position.set(-RW+.33+a,.97,2.2+b);scene.add(r)}}
for(let z=-6.2;z<5.8;z+=1.2)box(.38,.7,1.15,counterM,-RW+.19,2.15,z+.55,false);
solid(-RW,-RW+.8,6.1,7.3,2.05,std({color:'#eef1f2',roughness:.35,metalness:.1}));box(.03,.6,.04,steel,-RW+.82,1.4,6.3,false);
solid(-9.1,-6.7,-1.1,1.1,.95,counterM);box(2.5,.05,2.3,std({color:'#6b4a35',roughness:.4}),-7.9,.975,0,false);
{const rack=new T.Mesh(new T.CylinderGeometry(.015,.015,2.2,8),steel);rack.rotation.z=Math.PI/2;rack.position.set(-7.9,2.2,0);scene.add(rack);
 for(let i=0;i<4;i++){const pan=new T.Mesh(new T.CylinderGeometry(.14,.12,.06,16),std({color:'#2b2b2b',metalness:.6,roughness:.4}));pan.rotation.x=Math.PI/2;pan.position.set(-8.7+i*.5,1.9,0);scene.add(pan)}}
// pantry closet in the north-west corner: a real hiding spot
solid(-9.7,-9.5,-RD,-6.4,3.2,greenWall);solid(-RW,-10.7,-6.6,-6.4,3.2,greenWall);
for(let i=0;i<3;i++){box(2,.04,.4,wood,-10.9,.6+i*.6,-RD+.25,false);for(let j=0;j<5;j++)box(.14,.22,.14,std({color:['#c0392b','#f1c40f','#27ae60','#2980b9','#e67e22'][j]}),-11.6+j*.35,.73+i*.6,-RD+.25,false)}
plant(-5.2,8.3);plant(-5.2,-8.3,.9);
// ---- living room (east) ----
const sofaM=std({map:weave,color:'#24515c',roughness:.96}),cushM=std({map:weave,color:'#386f75',roughness:.95});
function sofa(x,z,length,dir,mat,cush){
  const g=new T.Group();g.position.set(x,0,z);g.rotation.y=dir<0?Math.PI:0;scene.add(g);
  OBS.push({x0:x-.52,x1:x+.52,z0:z-length/2,z1:z+length/2,h:.54});
  const back=x-dir*.4;
  OBS.push({x0:back-.12,x1:back+.12,z0:z-length/2,z1:z+length/2,h:1.07});
  softBox(1,.27,length,.1,mat,0,.26,0,g);
  softBox(.22,.85,length,.1,mat,-.41,.63,0,g);
  for(const s of [-1,1]){
    for(const a of [-1,1])turned(g,a*.39,.09,s*(length/2-.14),.054,.031,.18,darkWood);
    softBox(.94,.52,.225,.1,mat,.028,.52,s*(length/2-.11),g);
  }
  const count=Math.ceil(length/1.2),span=(length-.44)/count;
  for(let i=0;i<count;i++){
    const offset=(i+.5-count/2)*span;
    softBox(.82,.18,span-.015,.085,cush,.095,.455,offset,g);
    softBox(.24,.62,span-.015,.11,cush,-.218,.762,offset,g).rotation.z=.15;
  }
  if(length>2)for(const s of [-1,1]){
    const pillow=softBox(.21,.455,.46,.102,std({map:weave,color:s>0?'#d48828':'#be4430'}),.035,.728,s*1.14,g);
    pillow.rotation.set(s*.33,.2*s,.45);
  }
}
sofa(8.9,0,3.4,1,sofaM,cushM);
for(const z of [-3.1,3.1])sofa(10.65,z,1.17,-1,wood,std({map:weave,color:'#ac5031'}));
OBS.push({x0:10.05,x1:10.75,z0:-.7,z1:.7,h:.45});
softBox(.72,.075,1.44,.034,wood,10.4,.412,0);
for(const s of [-1,1])for(const a of [-1,1])turned(scene,10.4+a*.28,.2,s*.6,.034,.021,.41,darkWood);
softBox(.69,.06,3.3,.025,wood,0,.975,-8.7);
for(let i=-2;i<=2;i++){
  softBox(.604,.74,.07,.029,wood,i*.63,.49,-8.425);
  softBox(.505,.61,.04,.019,darkWood,i*.63,.49,-8.383);
  turned(scene,i*.63,.68,-8.34,.031,.031,.04,brass).rotation.x=Math.PI/2;
}
// fireplace with a flickering fire
const brick=std({color:'#8d4a3a',roughness:.9});solid(RW-.7,RW,-1.3,1.3,1.35,brick);solid(RW-.5,RW,-.8,.8,3.2,brick);
const fireHole=new T.Mesh(new T.PlaneGeometry(1.2,.75),new T.MeshBasicMaterial({color:'#1a0d08'}));fireHole.position.set(RW-.71,.45,0);fireHole.rotation.y=-Math.PI/2;scene.add(fireHole);
const flame=new T.Mesh(new T.ConeGeometry(.22,.5,12),new T.MeshBasicMaterial({color:'#ff9a3c',transparent:true,opacity:.85}));flame.position.set(RW-.85,.35,0);scene.add(flame);
const fireLight=new T.PointLight('#ff8a3a',1.1,7,1.8);fireLight.position.set(RW-1.1,.7,0);scene.add(fireLight);
solid(6,9.2,-RD,-RD+.45,2.25,darkWood);
for(let r=0;r<4;r++)for(let i=0;i<14;i++)box(.18,.32,.3,std({color:`hsl(${rnd(0,360)|0},40%,${rnd(30,55)|0}%)`,roughness:.8}),6.25+i*.21,.35+r*.52,-RD+.27,false);
solid(5.6,8.4,RD-.5,RD,.6,darkWood);{const tv=box(1.6,.92,.06,std({color:'#0c0c0c',roughness:.2}),7,1.12,RD-.3,false);const scr=new T.Mesh(new T.PlaneGeometry(1.5,.82),new T.MeshBasicMaterial({color:'#3a6fb0'}));scr.position.set(7,1.12,RD-.34);scr.rotation.y=Math.PI;scene.add(scr);tvScr=scr}
solid(5,6.6,3.2,3.8,1.25,std({color:'#141414',roughness:.25}));for(let i=0;i<20;i++)box(.07,.01,.18,std({color:i%3==1?'#111':'#f7f7f0'}),5.1+i*.075,.96,3.15,false);
plant(4.95,-8.2);plant(11.4,-8.2,1.1);plant(11.4,8.2);
// Batch fixed furniture by finish so detailed chairs cost only a few draw calls.
function batchFurniture(){
  const batches=new Map();
  scene.updateMatrixWorld(true);
  scene.traverse(m=>{
    if(m.parent?.userData.chair||!m.isMesh||![wood,darkWood,linen,brass,sofaM,cushM,trimM,counterM,steel].includes(m.material))return;
    if(!batches.has(m.material))batches.set(m.material,[]);
    batches.get(m.material).push(m);
  });
  for(const [mat,meshes] of batches){
    const attrs={position:[],normal:[],uv:[]};
    for(const mesh of meshes){
      const geo=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
      geo.applyMatrix4(mesh.matrixWorld);
      for(const name in attrs)attrs[name].push(...geo.attributes[name].array);
      mesh.parent.remove(mesh);geo.dispose();
    }
    const geo=new T.BufferGeometry();
    for(const name in attrs)geo.setAttribute(name,new T.Float32BufferAttribute(attrs[name],name==='uv'?2:3));
    const m=new T.Mesh(geo,mat);m.castShadow=m.receiveShadow=true;scene.add(m);
  }
}
batchFurniture();
// lights
for(const x of[-.7,.7]){const shade=new T.Mesh(new T.ConeGeometry(.22,.22,24,1,true),std({color:'#1f3b33',side:T.DoubleSide,roughness:.4,metalness:.3}));shade.position.set(x,2.35,0);scene.add(shade);
  const bulb=new T.Mesh(new T.SphereGeometry(.06,12,8),new T.MeshBasicMaterial({color:'#fff1c9'}));bulb.position.set(x,2.27,0);scene.add(bulb);
  const cord=new T.Mesh(new T.CylinderGeometry(.006,.006,.75),std({color:'#111'}));cord.position.set(x,2.83,0);scene.add(cord)}
for(const[x,z,c,i]of[[0,0,'#ffd9a0',1.1],[-8,0,'#fff3dc',.9],[8,0,'#ffe2b0',.7]]){const pl=new T.PointLight(c,i,11,1.5);pl.position.set(x,2.6,z);scene.add(pl)}
for(const x of[-8,8]){const l=new T.Mesh(new T.CylinderGeometry(.35,.35,.05,24),new T.MeshBasicMaterial({color:'#fff6e0'}));l.position.set(x,3.17,0);scene.add(l)}
scene.add(new T.HemisphereLight('#fff4e0','#4a3020',.55));
const sun=new T.DirectionalLight('#ffe7c2',1.0);sun.position.set(-5,9,-8);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{left:-14,right:14,top:12,bottom:-12,near:1,far:30});sun.shadow.bias=-.0008;scene.add(sun);

// ---------- dishes ----------
const porcelain=std({color:'#fbfaf6',roughness:.18,metalness:0});
const goldM=std({color:'#d4a12a',metalness:.85,roughness:.22,emissive:'#3a2600'}),slipM=std({color:'#ff7eb0',roughness:.8}),strapM=std({color:'#2a7bd4',roughness:.7,side:T.DoubleSide});
const blueRim=std({color:'#2a4d8f',roughness:.3});
const cupM=std({color:'#f3e3cf',roughness:.22});
const glassM=new T.MeshPhysicalMaterial({color:'#cfe8f5',roughness:.05,metalness:0,transparent:true,opacity:.42,clearcoat:1,side:T.DoubleSide});
const V2=(x,y)=>new T.Vector2(x,y);
const plateGeo=new T.LatheGeometry([V2(0,0),V2(.07,0),V2(.085,.008),V2(.125,.022),V2(.13,.026),V2(.124,.026),V2(.08,.013),V2(0,.012)],32);
const cupGeo=new T.LatheGeometry([V2(0,0),V2(.035,0),V2(.04,.005),V2(.048,.08),V2(.05,.09),V2(.046,.09),V2(.044,.012),V2(0,.012)],24);
const glassGeo=new T.LatheGeometry([V2(0,0),V2(.034,0),V2(.036,.01),V2(.043,.14),V2(.04,.14),V2(.033,.012),V2(0,.012)],24);
// Transfer-printed porcelain, shared by held, flying and table plates.
const chinaPrint=canvasTex(256,256,g=>{
  g.translate(128,128);
  g.fillStyle=g.strokeStyle='#214d91';
  for(const r of [30,96,109]){
    g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.lineWidth=r===96?5:2;g.stroke();
  }
  for(let i=0;i<12;i++){
    g.rotate(Math.PI/6);
    for(const x of [18,67]){
      g.beginPath();g.ellipse(x,0,x===18?10:17,x===18?3:7,.32,0,Math.PI*2);g.fill();
    }
    g.beginPath();g.arc(47,9,4,0,Math.PI*2);g.fill();
  }
});
const decalGeo=new T.CircleGeometry(.069,40);
const decalMat=std({map:chinaPrint,transparent:true,roughness:.2});
const snacks={
  peel:{name:'Banana peel',dmg:0,sp:8,color:'#ffdb26'},
  soap:{name:'Soap',dmg:0,sp:10,color:'#74ffee'},
  bucket:{name:'Water bucket',dmg:0,sp:9,color:'#32bcff'},
  egg:{name:'Egg',dmg:9,sp:16,color:'#ffbe18'},
  tomato:{name:'Tomato',dmg:12,sp:14,color:'#ef3020'},
  spaghetti:{name:'Spaghetti',dmg:14,sp:12,color:'#ffb329'},
  cake:{name:'Cream cake',dmg:18,sp:11,color:'#fff6de'},
  sandal:{name:"Grandma's slipper",dmg:30,sp:18,color:'#ff69ad'}
};
Object.assign(EXTRA,snacks,{pan:{dmg:20,sp:1}});
Object.assign(NAMES,{egg:'an egg',tomato:'a tomato',spaghetti:'spaghetti',cake:'a cream cake',sandal:"Grandma’s slipper",pan:'a frying pan'});
const isFood=k=>['tomato','egg','cake','spaghetti'].includes(k);
const ballGeo=new T.SphereGeometry(1,16,10),paintCache=new Map();
function piece(parent,geo,color,x,y,z){
  if(!paintCache.has(color))paintCache.set(color,std({color,roughness:.48}));
  const m=new T.Mesh(geo,paintCache.get(color));
  m.position.set(x,y,z);parent.add(m);m.castShadow=true;return m;
}
function blob(parent,color,x,y,z,w,h,d){
  const m=piece(parent,ballGeo,color,x,y,z);m.scale.set(w,h,d);return m;
}
function snackModel(k){
  const g=new T.Group(),cream='#fff4d7',red='#eb2817';
  if(k==='peel'){
    for(let i=0;i<4;i++){
      const leaf=new T.Group();leaf.rotation.y=i*1.57;g.add(leaf);
      const path=new T.CatmullRomCurve3([new T.Vector3(0,.085,0),new T.Vector3(.025,.027,0),new T.Vector3(.086,.015,0),new T.Vector3(.119,.041,0)]);
      const skin=piece(leaf,new T.TubeGeometry(path,10,.014,7,false),'#ffce11',0,0,0);skin.scale.z=1.65;
    }
    blob(g,'#75441b',0,.098,0,.014,.017,.014);
  }
  if(k==='soap'){
    blob(g,'#48dbc1',0,.04,0,.085,.044,.059);
    for(const x of [-.045,0,.045])blob(g,'#deffff',x,.08,0,.021,.022,.021);
  }
  if(k==='bucket'){
    piece(g,new T.CylinderGeometry(.104,.077,.155,18),'#258ad5',0,.077,0);
    piece(g,new T.CylinderGeometry(.097,.097,.007,18),'#7ae8ff',0,.156,0);
    piece(g,new T.TorusGeometry(.098,.007,6,24,Math.PI),'#a7bcc7',0,.127,0);
  }
  if(k==='egg')blob(g,cream,0,.045,0,.044,.061,.044);
  if(k==='tomato'){
    blob(g,red,0,.045,0,.076,.064,.076);
    for(let i=0;i<4;i++)blob(g,'#437323',0,.108,0,.044,.008,.01).rotation.y=i*.8;
  }
  if(k==='cake'){
    for(const [h,y,c] of [[.09,.045,cream],[.02,.046,'#e76a74'],[.012,.018,'#d7984a']])
      piece(g,new T.CylinderGeometry(.098,.098,h,28),c,0,y,0);
    for(let i=0;i<10;i++)blob(g,cream,.076*Math.cos(i*.628),.09,.076*Math.sin(i*.628),.023,.022,.023);
    blob(g,red,0,.106,0,.027,.027,.027);
  }
  if(k==='spaghetti'){
    blob(g,'#cb3214',0,.039,0,.088,.044,.088);
    for(let i=0;i<10;i++){
      const m=piece(g,new T.TorusGeometry(.081-i*.003,.008,6,20),i%2?'#ffcd56':'#f69829',0,.025+i*.005,0);
      m.rotation.set(1.57+Math.sin(i)*.28,.25*Math.cos(i),0);
    }
    for(const x of [-.04,.04])blob(g,'#963319',x,.08,0,.028,.026,.027);
  }
  if(k==='sandal'){
    blob(g,'#fb5997',0,0,0,.068,.025,.155);
    blob(g,'#dd246c',0,.027,-.062,.07,.057,.091);
    blob(g,cream,0,.084,-.057,.032,.032,.032);
    for(const x of [-.024,.024])blob(g,cream,x,.079,-.09,.026,.013,.017);
  }
  return g;
}
const snackMeshes=Object.fromEntries(Object.keys(snacks).map(k=>[k,snackModel(k)]));

function dishMesh(k){if(snackMeshes[k])return snackMeshes[k].clone();const g=new T.Group();
  if(k==='plate'){const p=new T.Mesh(plateGeo,porcelain);p.castShadow=true;g.add(p);const r=new T.Mesh(new T.TorusGeometry(.12,.004,6,40),blueRim);r.rotation.x=Math.PI/2;r.position.y=.025;g.add(r);const print=new T.Mesh(decalGeo,decalMat);print.rotation.x=-Math.PI/2;print.position.y=.013;g.add(print)}
  else if(k==='cup'){const c=new T.Mesh(cupGeo,cupM);c.castShadow=true;g.add(c);const h=new T.Mesh(new T.TorusGeometry(.025,.007,8,16,Math.PI),cupM);h.position.set(.048,.048,0);h.rotation.z=-Math.PI/2;g.add(h)}
  else if(k==='glass'){g.add(new T.Mesh(glassGeo,glassM))}
  else if(k==='teapot'){const b=new T.Mesh(new T.SphereGeometry(.09,20,14),goldM);b.scale.y=.8;b.castShadow=true;g.add(b);
    const sp=new T.Mesh(new T.CylinderGeometry(.012,.022,.12,10),goldM);sp.position.set(.1,.03,0);sp.rotation.z=-.9;g.add(sp);
    const h=new T.Mesh(new T.TorusGeometry(.05,.01,8,16,Math.PI),goldM);h.position.set(-.09,.01,0);h.rotation.z=Math.PI/2;g.add(h);
    const l=new T.Mesh(new T.SphereGeometry(.018,8,6),goldM);l.position.y=.085;g.add(l)}
  else{const sole=new T.Mesh(new T.BoxGeometry(.11,.025,.27),slipM);sole.castShadow=true;g.add(sole);
    const strap=new T.Mesh(new T.CylinderGeometry(.06,.06,.08,16,1,true,0,Math.PI),strapM);strap.rotation.x=Math.PI/2;strap.rotation.y=Math.PI/2;strap.position.set(0,.012,-.05);g.add(strap)}
  return g}
// A place setting can be clipped by a low shot. Only resolve it on actual impact.
const settings=[];
for(const x of [-.7,.7])for(const z of [-.43,.43]){
  for(const [kind,dx,dz] of [['plate',0,0],['cup',.26,-.12],['glass',-.24,-.16]]){
    const m=dishMesh(kind);
    m.scale.setScalar(1.28);
    m.position.set(x+dx*Math.sign(z),TH+.012,z+dz*Math.sign(z));
    m.rotation.y=z>0?0:Math.PI;
    scene.add(m);
    settings.push({kind,m});
  }
}
function clipSetting(pos){
  if(pos.y>1.08||Math.abs(pos.z)>.9||Math.abs(pos.x)>1.4)return;
  for(const {kind,m} of settings){
    if(!m.visible||Math.abs(pos.y-m.position.y)>(kind==='plate'?.09:.22))continue;
    if(Math.hypot(pos.x-m.position.x,pos.z-m.position.z)<(kind==='plate'?.21:.13))return m;
  }
}
const dropletGeo=new T.SphereGeometry(.014,6,4);
const shardGeo=(()=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,.03,.004,.01,.01,0,.035],3));g.computeVertexNormals();return g})();
const shardMats={plate:new T.MeshStandardMaterial({color:'#fbfaf6',roughness:.2,side:T.DoubleSide}),cup:new T.MeshStandardMaterial({color:'#f3e3cf',roughness:.25,side:T.DoubleSide}),glass:new T.MeshStandardMaterial({color:'#d8eef8',roughness:.05,transparent:true,opacity:.6,side:T.DoubleSide}),teapot:new T.MeshStandardMaterial({color:'#d4a12a',metalness:.8,roughness:.25,side:T.DoubleSide}),slipper:new T.MeshStandardMaterial({color:'#ff7eb0',roughness:.8,side:T.DoubleSide})};
for(const [k,item] of Object.entries(snacks))shardMats[k]=std({color:item.color,side:T.DoubleSide});
const splashM={cup:new T.MeshStandardMaterial({color:'#4a2a14',roughness:.15,transparent:true,opacity:.85}),teapot:new T.MeshStandardMaterial({color:'#8a5a1c',roughness:.15,transparent:true,opacity:.8})};
for(const k of Object.keys(snacks))splashM[k]=shardMats[k];
let splashes=[];
function addSplash(pos,k){const g=new T.Group();const n=5+Math.random()*4|0;for(let i=0;i<n;i++){const r=i?rnd(.03,.08):rnd(.14,.22);const m=new T.Mesh(new T.CircleGeometry(r,16),splashM[k]);m.rotation.x=-Math.PI/2;m.position.set(i?rnd(-.35,.35):0,.002*i,i?rnd(-.35,.35):0);g.add(m)}
  g.position.set(pos.x,(pos.y>.3?surfaceAt(pos.x,pos.z):0)+.007,pos.z);scene.add(g);splashes.push(g);if(splashes.length>30)scene.remove(splashes.shift())}

// dishes on display around the house
for(let i=0;i<5;i++){const pl=dishMesh('plate');pl.position.set(-1.2+i*.12,.96+i*.028,-RD+.3);scene.add(pl)}
for(let i=0;i<6;i++){const c=dishMesh(['cup','glass','plate'][i%3]);c.position.set(-8.6+i*.25,1.0,rnd(-.5,.5));scene.add(c)}

// ---------- people ----------
function person(role){
  const g=new T.Group(),model=Family.create(role);
  g.add(model.rig);
  const stars=new T.Group();stars.position.y=1.99;g.add(stars);const starM=new T.MeshBasicMaterial({color:'#ffd23a'});for(let i=0;i<3;i++){const st=new T.Mesh(new T.OctahedronGeometry(.035),starM);const a=i/3*Math.PI*2;st.position.set(Math.cos(a)*.17,0,Math.sin(a)*.17);stars.add(st)}stars.visible=false;
  const bc=document.createElement('canvas');bc.width=512;bc.height=128;const bt=new T.CanvasTexture(bc);bt.encoding=T.sRGBEncoding;
  const bubble=new T.Sprite(new T.SpriteMaterial({map:bt,depthTest:false,transparent:true}));bubble.scale.set(1.5,.375,1);bubble.position.y=2.5;bubble.renderOrder=11;bubble.visible=false;g.add(bubble);
  const lc=document.createElement('canvas');lc.width=256;lc.height=72;const lt=new T.CanvasTexture(lc);lt.encoding=T.sRGBEncoding;
  const label=new T.Sprite(new T.SpriteMaterial({map:lt,depthTest:false,transparent:true}));label.scale.set(.9,.25,1);label.position.y=2.15;label.renderOrder=10;g.add(label);
  g.userData={model,lc,lt,label,stars,bubble,bc,bt};
  scene.add(g);return g;
}
function say(p,text){if(!p||!p.mesh)return;const u=p.mesh.userData,g=u.bc.getContext('2d');g.clearRect(0,0,512,128);g.font='800 34px Inter,sans-serif';const w=Math.min(500,g.measureText(text).width+44);
  g.fillStyle='#fff';g.strokeStyle='#222';g.lineWidth=4;g.beginPath();g.roundRect(256-w/2,8,w,72,30);g.fill();g.stroke();g.beginPath();g.moveTo(236,78);g.lineTo(256,112);g.lineTo(270,78);g.closePath();g.fill();g.stroke();g.fillStyle='#fff';g.fillRect(238,72,30,9);
  g.fillStyle='#222';g.textAlign='center';g.textBaseline='middle';g.fillText(text,256,45,w-30);u.bt.needsUpdate=true;u.bubble.visible=true;p.sayUntil=performance.now()+2200}
const pickLine=a=>a[Math.random()*a.length|0];
function drawLabel(p){const u=p.mesh.userData,g=u.lc.getContext('2d');g.clearRect(0,0,256,72);const t=p.name+(p.hp<=0?' · KO':'');
  g.font='700 26px Inter,sans-serif';g.textAlign='center';g.lineWidth=5;g.strokeStyle='rgba(0,0,0,.7)';g.strokeText(t,128,28);g.fillStyle='#fff';g.fillText(t,128,28);
  g.fillStyle='rgba(0,0,0,.55)';g.fillRect(28,42,200,18);g.fillStyle=p.hp>40?'#6ad27a':'#e0483e';g.fillRect(31,45,194*p.hp/100,12);u.lt.needsUpdate=true;p._lh=p.hp}


// ---------- held items ----------
const fpArm=new T.Group();cam.add(fpArm);
{
  const skin='#ce8961';
  const sleeve=piece(fpArm,new T.CylinderGeometry(.036,.054,.31,18),'#204960',.057,-.115,.172);
  sleeve.rotation.set(-1.04,0,.32);
  const cuff=piece(fpArm,new T.CylinderGeometry(.039,.042,.049,20),'#356380',.019,-.046,.071);
  cuff.rotation.copy(sleeve.rotation);
  blob(fpArm,skin,.013,-.024,.039,.034,.032,.046).rotation.x=.6;
  blob(fpArm,skin,0,-.003,-.006,.046,.026,.057);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.021,z=-.063+Math.abs(i-1)*.008;
    blob(fpArm,skin,x,.002,z,.0115,.014,.036).rotation.x=.22;
    blob(fpArm,skin,x,.015,z-.033,.0105,.012,.02).rotation.x=.46;
  }
  blob(fpArm,skin,-.039,.009,.002,.019,.016,.034).rotation.y=.8;
  blob(fpArm,skin,-.055,.019,-.018,.014,.015,.022).rotation.y=.32;
}
fpArm.traverse(o=>o.castShadow=false);
const held={};for(const k of [...Object.keys(DISH),...Object.keys(snacks),'teapot']){const m=dishMesh(k);m.scale.setScalar(.75);m.position.set(0,.035,-.03);m.rotation.set(k==='plate'?.2:0,0,0);m.visible=false;m.traverse(o=>o.castShadow=false);fpArm.add(m);held[k]=m}
// aiming arc preview
const arcGeo=new T.BufferGeometry();arcGeo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(60*3),3));
const arcLine=new T.Line(arcGeo,new T.LineDashedMaterial({color:'#ffffff',dashSize:.12,gapSize:.08,transparent:true,opacity:.75}));arcLine.visible=false;arcLine.frustumCulled=false;scene.add(arcLine);
const arcEnd=new T.Mesh(new T.RingGeometry(.12,.17,24),new T.MeshBasicMaterial({color:'#ffd27a',transparent:true,opacity:.8,side:T.DoubleSide}));arcEnd.rotation.x=-Math.PI/2;arcEnd.visible=false;scene.add(arcEnd);
const brushed=canvasTex(512,512,g=>{
  const grad=g.createLinearGradient(0,0,410,220);
  ['#728591','#e9f4f4','#829aa6','#dce6e6','#8da2ad'].forEach((c,i)=>grad.addColorStop(i/4,c));
  g.fillStyle=grad;g.fillRect(0,0,512,512);
  for(let i=1;i<256;i++){
    g.strokeStyle=i%2?'#ffffff23':'#08253314';g.beginPath();g.arc(256,256,i,0,7);g.stroke();
  }
});
const tray=new T.Mesh(new T.CylinderGeometry(.32,.32,.015,48),std({map:brushed,metalness:.19,roughness:.32}));
for(const r of [.312,.272]){
  const lip=new T.Mesh(new T.TorusGeometry(r,r>.3?.009:.004,8,48),std({color:'#f9ffff',metalness:.28,roughness:.26}));
  lip.rotation.x=Math.PI/2;lip.position.y=.009;tray.add(lip);
}
tray.rotation.x=Math.PI/2;tray.position.set(0,-.08,-.42);tray.visible=false;cam.add(tray);

// ---------- the door, Mom and the teapot pickup ----------
const DOOR={x:RW-.02,z:6.2};
box(.12,2.2,.1,trimM,DOOR.x,1.1,DOOR.z-.55,false);box(.12,2.2,.1,trimM,DOOR.x,1.1,DOOR.z+.55,false);box(.12,.1,1.2,trimM,DOOR.x,2.2,DOOR.z,false);
const doorHole=new T.Mesh(new T.PlaneGeometry(1,2.15),new T.MeshBasicMaterial({color:'#120a06'}));doorHole.position.set(DOOR.x-.01,1.08,DOOR.z);doorHole.rotation.y=-Math.PI/2;scene.add(doorHole);
const doorPivot=new T.Group();doorPivot.position.set(DOOR.x-.03,0,DOOR.z-.5);scene.add(doorPivot);
const doorLeaf=new T.Mesh(new T.BoxGeometry(.05,2.12,1),std({color:'#6b4126',roughness:.55}));doorLeaf.position.set(0,1.07,.5);doorLeaf.castShadow=true;doorPivot.add(doorLeaf);
const knobM=new T.Mesh(new T.SphereGeometry(.035,10,8),std({color:'#c9a24a',metalness:.9,roughness:.3}));knobM.position.set(-.05,1,.88);doorPivot.add(knobM);
const momMesh=new T.Group();momMesh.position.set(DOOR.x+.6,0,DOOR.z);momMesh.rotation.y=Math.PI/2;
const mother=person('mom');
mother.userData.label.visible=false;
momMesh.add(mother);momMesh.userData=mother.userData;
const momP={mesh:momMesh};

const pickMesh=dishMesh('teapot');pickMesh.scale.setScalar(2.2);pickMesh.visible=false;scene.add(pickMesh);
const pickGlow=new T.PointLight('#ffcc55',1.2,2.5,2);pickMesh.add(pickGlow);

// ---------- state ----------
let mode='menu',online=false,net=null,code='',round=0,maxSeen=0,endAt=0,spect=false;
const me={id:'me',name:'You',hp:100,x:0,z:3.6,yaw:0,pitch:0,c:0,vx:0,vz:0,cr:0,crk:0};let charging=null,stepPh=0;
let players=[];const remote=new Map();
let projs=[],shards=[],cracks=[],pops=[],shake=0,flash=0,bob=0,throwKick=0,slowUntil=0,slowShown=false;
let hasTeapot=false,combo=0,lastHitT=0,stats={thrown:0,hits:0,broken:0,taken:0,kos:0};
const VOTE_LIMIT=2;
const VOTING=false; // Mom's "Who did it?" vote. Turned off for now: set to true to bring it back.
const mom={phase:0,t:0,seq:0,lastSeen:0,next:0,anger:0,result:null};
let pkup={id:0,x:0,z:0,on:false,next:0,claimed:new Set()},myGp=0,hbList=[],hbSeq=0,sayN=0,sayI=0;const seenHb=new Set(),seenSay=new Map();
let dish='plate',cdUntil={plate:0,cup:0,glass:0},shieldUntil=0,shieldCd=0;
let myThrows=[],seq=0;const seen=new Set();const joinT=Date.now();let peersNow=[],lastPub=0;
// Walk through a halo to load a single special throw.
let pocket=null,smear=null;
const pantry=[
  ['peel',-1.6,3.55],['peel',1.6,-3.55],['peel',-8,3],['peel',8,-3],
  ['bucket',3.4,1.35],['bucket',-6,-4.7],['soap',-3.4,-1.35],['soap',6,4.6],
  ['tomato',0,2.25],['egg',0,-2.25],['cake',-2.6,0],['spaghetti',2.6,0],
  ['sandal',1.85,3.55],['sandal',-1.85,-3.55],
  ['egg',-6,2.5],['tomato',-6,-2.5],['spaghetti',-9.9,0],['cake',6.9,-2],
  ['tomato',7,2],['sandal',10.4,5.6]
].map(([k,x,z])=>{
  const g=new T.Group(),m=dishMesh(k);
  m.scale.setScalar(1.85);g.add(m);
  const ring=new T.Mesh(new T.RingGeometry(.265,.29,32),new T.MeshBasicMaterial({color:snacks[k].color,side:T.DoubleSide}));
  ring.rotation.x=-Math.PI/2;g.add(ring);g.position.set(x,.023,z);scene.add(g);
  return {k,g,m,x,z,ready:0};
});
function grab(p,now){
  if(fallen(p,now)||p.hp<=0||(p===me?(pocket||charging||hasTeapot||spect):p.carry||p.teapot))return;
  for(const item of pantry){
    if(item.ready>now||Math.hypot(p.x-item.x,p.z-item.z)>.65)continue;
    item.ready=now+11000;item.g.visible=false;
    if(item.k==='peel'){
      const gain=Math.min(10,100-p.hp);p.hp+=gain;
      if(p===me){updateMe();if(gain)pop('+'+gain+' HP','#99ff92');if(online)pub(true)}
    }
    if(p===me){
      pocket=item.k;pop(snacks[pocket].name.toUpperCase()+'!','#ffdc67');tone(930,.18,'triangle',.1);
    }else p.carry=item.k;
    break;
  }
}
function stock(now){
  for(const item of pantry){
    item.g.visible=item.ready<=now;
    item.m.position.y=.35+(reduce?0:.05*Math.sin(now/350+item.x));
    item.m.rotation.y=reduce?0:now/950;
  }
  grab(me,now);
  for(const p of others())if(p.bot)grab(p,now);
}
function splat(k){
  smear={k,at:performance.now(),spots:Array.from({length:28},(_,i)=>({
    x:rnd(.12,.88),y:rnd(.16,.76),r:i<4?rnd(.1,.16):rnd(.01,.048),a:rnd(0,6)
  }))};
}
function drawMess(now){
  if(!smear)return;
  const t=(now-smear.at)/2400;
  if(t>=1){smear=null;return}
  const {spots,k}=smear,g=fx2,size=Math.min(W,H);
  g.save();g.globalAlpha=Math.min(.91,(1-t)*2);
  for(const {x,y,r,a} of spots){
    const X=x*W,Y=y*H+(reduce?0:t*t*r*H),R=r*size;
    g.fillStyle=k==='egg'?'#fffcdfaa':k==='spaghetti'?'#c73b16':snacks[k].color;
    g.beginPath();g.ellipse(X,Y,R,R*.74,a,0,7);g.fill();
    if(k==='egg'||k==='cake'){
      g.fillStyle=k==='egg'?'#ffb900':'#ffe6e4';
      g.beginPath();g.arc(X,Y,R*.43,0,7);g.fill();
    }
    if(k==='spaghetti'){
      g.strokeStyle='#ffce55';g.lineWidth=5;g.beginPath();g.moveTo(X-R,Y);
      g.bezierCurveTo(X+R*2,Y-R*3,X-R,Y+R*3,X+R,Y+R);g.stroke();
    }
    g.fillStyle='#ffffff88';g.beginPath();g.ellipse(X-R*.22,Y-R*.3,R*.2,R*.07,-.4,0,7);g.fill();
  }
  g.restore();
}
// The heirloom stands on edge, within reach of a quick, low throw.
const heirloom=dishMesh('plate');
heirloom.scale.setScalar(1.95);heirloom.rotation.x=1.45;heirloom.position.set(0,1.05,0);
heirloom.children[1].material=std({color:'#ffbb19',metalness:.4,emissive:'#ad5400'});
heirloom.children[1].scale.z=2;
piece(heirloom,new T.TorusGeometry(.098,.003,6,36), '#ffc545',0,.024,0).rotation.x=Math.PI/2;
scene.add(heirloom);
// The hall is recessed so Grandma can cross the threshold in full view.
const hall={x:-2.6,z:-RD+.91};
const hallDoor=new T.Group();
hallDoor.position.set(hall.x-.6,0,-RD);scene.add(hallDoor);
const hallPaint=std({color:'#695241',roughness:1});
box(1.4,2.5,.1,hallPaint,hall.x,1.25,-RD-3,false);
box(1.4,.04,3,wood,hall.x,-.02,-RD-1.5,false);
box(1.4,.04,3,hallPaint,hall.x,2.24,-RD-1.5,false);
for(const s of [-1,1]){
  box(.1,2.3,3,hallPaint,hall.x+s*.65,1.15,-RD-1.5,false);
  box(.11,2.28,.19,trimM,hall.x+s*.64,1.14,-RD,false);
}
box(1.4,.11,.18,trimM,hall.x,2.23,-RD,false);
piece(hallDoor,new T.BoxGeometry(1.19,2.18,.06),'#643823',.6,1.09,0);
for(const y of [.53,1.61]){
  piece(hallDoor,new T.BoxGeometry(.94,.86,.04),'#965f3a',.6,y,.036);
  piece(hallDoor,new T.BoxGeometry(.85,.77,.04),'#794529',.6,y,.045);
}
blob(hallDoor,'#e7b463',1.06,1,.114,.055,.055,.055);
const granny=person('gran'),gu=granny.userData;
gu.label.visible=false;granny.visible=false;
const panArm=new T.Group();
gu.model.bones.hand1.add(panArm);
panArm.scale.setScalar(1000);panArm.position.set(0,-65,0);
piece(panArm,new T.CylinderGeometry(.021,.017,.32,16),'#40291d',0,-.065,0);
piece(panArm,new T.CylinderGeometry(.016,.022,.09,12),'#8f8780',0,-.238,0);
const frying=piece(panArm,new T.CylinderGeometry(.18,.16,.052,40),'#292832',0,-.436,0);
frying.rotation.x=Math.PI/2;
piece(panArm,new T.TorusGeometry(.174,.009,8,40),'#a6a6af',0,-.436,-.027);
const chase={panPoint:new T.Vector3(),kick:-Infinity,target:null,until:0,restore:0,next:0,swing:0,route:[],event:0};
// ---------- Grandma's voice ----------
// Put your own recordings in public/sounds/ as grandma-arrive.mp3 and
// grandma-hit.mp3 and they play instead of the phone's Arabic text-to-speech.
const GRAN_LINES={
  arrive:['يا ويلي! شو هاد؟!','يا مصيبتي! مين كسر الصحن؟!','ولك شو عملتو؟!','يا الله! صحن ستك!'],
  hit:['يلعن أبوك!','يلعن أبوك يا ولد!','يلعن أبوك، خذ!']
};
const granClips={};
for(const k of['arrive','hit']){const a=new Audio('sounds/grandma-'+k+'.mp3');a.preload='auto';a.addEventListener('canplaythrough',()=>granClips[k]=a,{once:true});a.addEventListener('error',()=>{},{once:true})}
let arVoice=null;
function findVoice(){try{const v=speechSynthesis.getVoices();arVoice=v.find(x=>/^ar/i.test(x.lang)&&/female|zeina|laila|hoda|salma|amira/i.test(x.name))||v.find(x=>/^ar/i.test(x.lang))||null}catch(_){}}
if(window.speechSynthesis){findVoice();speechSynthesis.addEventListener?.('voiceschanged',findVoice)}
function gasp(vol){if(!ac)return;const o=ac.createOscillator(),g=ac.createGain(),f=ac.createBiquadFilter();o.type='sawtooth';f.type='bandpass';f.frequency.value=1100;f.Q.value=2;
  const t=ac.currentTime;o.frequency.setValueAtTime(330,t);o.frequency.exponentialRampToValueAtTime(620,t+.18);o.frequency.exponentialRampToValueAtTime(520,t+.42);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.22*vol,t+.04);g.gain.exponentialRampToValueAtTime(.0001,t+.45);o.connect(f).connect(g).connect(ac.destination);o.start(t);o.stop(t+.5)}
function grandmaSays(kind){
  const now=performance.now();if(now-(chase.saidAt||0)<900)return;chase.saidAt=now;
  const line=pickLine(GRAN_LINES[kind]),d=Math.hypot(me.x-granny.position.x,me.z-granny.position.z),vol=clamp(1.4/(1+d*.25),.25,1);
  say({mesh:granny},line);
  const clip=granClips[kind];
  if(clip){try{clip.currentTime=0;clip.volume=vol;clip.play().catch(()=>{})}catch(_){}return}
  if(kind==='arrive')gasp(vol);
  if(!window.speechSynthesis)return;
  try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(line);u.lang=arVoice?.lang||'ar-SA';if(arVoice)u.voice=arVoice;
    u.pitch=kind==='hit'?1.35:1.6;u.rate=kind==='hit'?1.15:1.25;u.volume=vol;setTimeout(()=>speechSynthesis.speak(u),kind==='arrive'?380:0)}catch(_){}
}
function outrage(id,now){
  if(!heirloom.visible)return;
  heirloom.visible=false;shatter(heirloom.position,'plate',30,true);
  Object.assign(chase,{target:id,until:now+12000,restore:now+20000,next:0,swing:0,route:[],repath:0,
    stage:'entry',elapsed:0,speed:0,turn:0,slip:0,slide:0,steps:0,impact:null});
  gu.model.phase=0;granny.rotation.set(0,Math.PI,0);hallDoor.rotation.y=0;
  granny.visible=true;granny.position.set(hall.x,0,-RD-1.95);
  grandmaStep(0,now,0);
  gu.bubble.visible=false;noise(.34,370,'lowpass',.19);
  pop(id===me.id?'RUN! GRANDMA SAW THAT!':'GRANDMA IS FURIOUS!','#ffcb59');
  tone(155,.5,'sawtooth',.06);grandmaSays('arrive');
  if(online&&id===me.id){chase.event++;pub(true)}
}
// Quarter-metre spacing keeps narrow openings such as the pantry reachable.
const paths=new Map();
for(let x=-11.5;x<=11.5;x+=.25)for(let z=-8.5;z<=8.5;z+=.25){
  const test={x,z};collide(test);
  if(test.x===x&&test.z===z)paths.set(x*100+z,{x,z});
}
function routeTo(a,b){
  const nearest=p=>{
    let best,d=Infinity;
    for(const n of paths.values()){
      const dist=(n.x-p.x)**2+(n.z-p.z)**2;
      if(dist<d){best=n;d=dist}
    }
    return best;
  };
  const start=nearest(a),goal=nearest(b),q=[start],prev=new Map([[start,null]]);
  let end=start,closest=Infinity;
  for(let i=0;i<q.length;i++){
    const n=q[i];
    if(n===goal){end=n;break}
    const d=(n.x-b.x)**2+(n.z-b.z)**2;
    if(d<closest){closest=d;end=n}
    for(const delta of [-25,25,-.25,.25]){
      const next=paths.get(n.x*100+n.z+delta);
      if(next&&!prev.has(next)){prev.set(next,n);q.push(next)}
    }
  }
  const route=[];
  for(let n=end;prev.get(n);n=prev.get(n))route.push(n);
  return route.reverse();
}
function easeSpan(t,lo,hi){
  const u=clamp((t-lo)/(hi-lo),0,1);return u*u*(3-2*u);
}
function angleGap(a,b){return Math.atan2(Math.sin(b-a),Math.cos(b-a))}
function grandmaGoal(a,target,now){
  // Skip grid corners only if her full body can pass through the shortcut.
  const clear=p=>losClear(a.x,a.z,p.x,p.z,0,PR-.004);
  if(clear(target))return target;
  if(now>=chase.repath||!chase.route.length){
    chase.route=routeTo(a,target);chase.repath=now+320;
  }
  for(let i=chase.route.length-1;i>=0;i--){
    if(clear(chase.route[i])){
      chase.route.splice(0,i);break;
    }
  }
  return chase.route[0]||target;
}
function grandmaStep(speed,now,dt,look=0){
  const before=gu.model.phase;
  Family.panPose(gu.model,dt,now,speed,chase.turn,look,0,0,0,0);
  panArm.rotation.set(0,0,.03);
  if(Math.floor(before/Math.PI)!==Math.floor(gu.model.phase/Math.PI)){
    const a=granny.position,dx=a.x-me.x,dz=a.z-me.z;
    const dist=Math.hypot(dx,dz)||1,volume=.39/(1+dist*.45);
    const pan=clamp((dx*Math.cos(me.yaw)-dz*Math.sin(me.yaw))/dist,-1,1);
    noise(.115,215+speed*23,'lowpass',volume,pan);
    noise(.061,1080,'bandpass',volume*.29,pan);
  }
}
function panHit(target,point,now){
  const a=granny.position;
  const strike={from:'grandma',k:'pan',p:point,v:new T.Vector3(target.x-a.x,0,target.z-a.z)};
  const blocked=target===me&&guard(strike);
  chase.impact={time:chase.swing,blocked};
  const vol=1/(1+Math.hypot(me.x-a.x,me.z-a.z)*.22);
  noise(.12,blocked?2250:420,'lowpass',vol*.58);
  for(const [hz,amp] of [[315,.16],[760,.105],[1263,.05]])
    tone(hz*(blocked?1.55:1),blocked?.56:.26,'sine',amp*vol);
  if(blocked)return;
  grandmaSays('hit');
  if(target===me){
    hitMe(strike);
    chase.kick=now;chase.roll=Math.sign(Math.cos(me.yaw)*strike.v.x-Math.sin(me.yaw)*strike.v.z)||1;
  }else if(target.bot)hitOther(target,strike);
}
// Subdivide the fast part of the arc so a slow frame can't skip a contact.
function panSwing(target,dt,now){
  const a=granny.position,end=chase.swing+dt;
  while(chase.swing<end){
    const step=Math.min(1/120,end-chase.swing);
    chase.swing+=step;
    const t=chase.swing;
    if(t<.34){
      const yaw=Math.atan2(a.x-target.x,a.z-target.z);
      granny.rotation.y+=clamp(angleGap(granny.rotation.y,yaw),-step*2,step*2);
    }
    const contact=chase.impact;
    const elapsed=contact?t-contact.time:0;
    const wind=easeSpan(t,0,.48);
    const swingAt=contact?contact.time+Math.min(elapsed,.04)*.35:t;
    const cut=easeSpan(swingAt,.46,.74);
    const bounce=contact?Math.sin(Math.min(1,elapsed/.28)*Math.PI)*(contact.blocked?1.45:.66):0;
    const settle=easeSpan(t,.82,1.29);
    Family.panPose(gu.model,step,now,0,0,0,wind,cut,settle,bounce);
    panArm.rotation.set(0,0,.03-.12*cut*(1-settle));
    if(t>=.47&&!chase.whoosh){chase.whoosh=true;noise(.23,680,'bandpass',.22)}
    if(t<.54||t>.75||contact)continue;
    const p=frying.getWorldPosition(chase.panPoint);
    // The skillet has a broad rim but a thin striking face. Duck below it.
    const head=fallen(target,now)?.46:target.cr?1.10:1.75;
    const gap=Math.max(0,p.y-head);
    const reach=target===me&&now<shieldUntil?.49:.395;
    if(gap>.08||Math.hypot(p.x-target.x,p.z-target.z)>reach)continue;
    if(!losClear(a.x,a.z,p.x,p.z,p.y-.08)||!losClear(a.x,a.z,target.x,target.z,Math.min(p.y,head)-.08))continue;
    panHit(target,p.clone(),now);
  }
  if(chase.swing>=1.29){
    chase.next=now+(chase.impact?.blocked?1150:640);chase.swing=0;chase.impact=null;
  }
}
function grannyTick(now,dt){
  if(!chase.stage){
    if(!heirloom.visible&&now>=chase.restore)heirloom.visible=true;
    return;
  }
  const victim=players.find(p=>p.id===chase.target);
  const a=granny.position;
  chase.elapsed+=dt;
  if(chase.stage==='entry'){
    const t=chase.elapsed;
    hallDoor.rotation.y=1.63*(easeSpan(t,0,.58)-easeSpan(t,1.6,2.1));
    const old=a.z;a.z=-RD-1.95+2.86*easeSpan(t,.23,1.93);
    grandmaStep((a.z-old)/Math.max(dt,.001),now,dt);
    if(t>=2.1){
      chase.stage='pursue';chase.elapsed=0;chase.until=now+12000;
      say({mesh:granny},'THAT WAS A SET OF SIX!');noise(.13,200,'lowpass',.35);
    }
    return;
  }
  if(chase.stage==='exit'){
    const t=chase.elapsed;
    hallDoor.rotation.y=1.63*(easeSpan(t,0,.56)-easeSpan(t,1.52,2.12));
    const old=a.z;a.z=chase.exitZ+(-RD-1.96-chase.exitZ)*easeSpan(t,.22,1.94);
    a.x+=(hall.x-a.x)*Math.min(1,dt*8);
    grandmaStep((old-a.z)/Math.max(dt,.001),now,dt);
    if(t>=2.12){granny.visible=false;chase.stage=null;hallDoor.rotation.y=0}
    return;
  }
  if(fallen(chase,now))Family.pose(gu.model,dt,now);
  fallPose(chase,granny,now);
  if(fallen(chase,now)){chase.speed=0;return}
  if(chase.stage==='pursue'&&(!victim||victim.hp<=0||now>=chase.until)){
    chase.stage='return';chase.target=null;chase.swing=0;chase.route=[];chase.repath=0;
    chase.elapsed=0;gu.bubble.visible=false;
  }
  const leaving=chase.stage==='return',target=leaving?hall:victim;
  const d=Math.hypot(target.x-a.x,target.z-a.z);
  gu.bubble.visible=!leaving&&chase.elapsed<1.6;
  if(chase.swing){panSwing(target,dt,now);return}
  const clear=losClear(a.x,a.z,target.x,target.z,.48);
  const goal=d<1.45&&clear?target:grandmaGoal(a,target,now);
  const facing=leaving&&d<.25?0:Math.atan2(a.x-goal.x,a.z-goal.z);
  const gap=angleGap(granny.rotation.y,facing);
  const change=clamp(gap,-dt*4.9,dt*4.9);
  granny.rotation.y+=change;
  chase.turn+=(clamp(gap,-1,1)-chase.turn)*(1-Math.exp(-dt*9));
  if(leaving&&d<.25&&Math.abs(gap)<.12){
    chase.stage='exit';chase.elapsed=0;chase.exitZ=a.z;chase.turn=0;
    return;
  }
  const stop=leaving?.15:1.08;
  const braking=clear?Math.sqrt(2*9*Math.max(0,d-stop)):4;
  const desired=Math.min(leaving?2.45:3.58,braking)*clamp(Math.cos(gap),0,1);
  chase.speed+=clamp(desired-chase.speed,-dt*11,dt*7);
  const x=a.x,z=a.z;
  const step=Math.min(chase.speed*dt,clear?Math.max(0,d-stop):Infinity);
  a.x-=Math.sin(granny.rotation.y)*step;a.z-=Math.cos(granny.rotation.y)*step;
  if(!leaving&&d<.93&&clear){
    const back=Math.min(.93-d,dt*2);
    a.x+=Math.sin(facing)*back;a.z+=Math.cos(facing)*back;
  }
  collide(a);
  const actual=Math.hypot(a.x-x,a.z-z)/Math.max(.001,dt);
  grandmaStep(actual,now,dt,clamp(angleGap(granny.rotation.y,Math.atan2(a.x-target.x,a.z-target.z)),-.62,.62));
  if(!leaving&&d<=1.27&&clear&&Math.abs(gap)<.17&&now>=chase.next&&chase.until-now>750){
    chase.swing=.001;chase.impact=null;chase.whoosh=false;chase.speed=0;chase.turn=0;
  }
}
const keys={};
const desktop=matchMedia('(pointer:fine) and (hover:hover)').matches;
if(desktop){
  ['d-plate','d-cup','d-glass','tray','taunt'].forEach((id,i)=>$(id).dataset.key=['1','2','3','SPACE','T'][i]);
  $('hint').textContent='Click to look · WASD move · Hold click or F to aim · C duck · Space just before impact to return';
}else $('hint').textContent='Left thumb: move · Right: drag to look, tap to throw, hold to aim · Swipe up: block · Swipe down: duck';
const controlTip=$('hint').textContent;
$('retry').onclick=startPractice;
const saved={};
try{$('name').value=saved.name||localStorage.getItem('dishfight-name')||''}catch(e){$('name').value=saved.name||''}
$('code').value=Array.from({length:4},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random()*24|0]).join('');

// ---------- audio ----------
let ac=null;
function audio(){try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();ac.resume()}catch(e){ac=null}}
function noise(dur,f,type,vol,pan=0){if(!ac)return;const n=ac.sampleRate*dur|0,b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n)**2.5;
  const s=ac.createBufferSource();s.buffer=b;const fl=ac.createBiquadFilter();fl.type=type;fl.frequency.value=f;const g=ac.createGain();g.gain.value=vol;let node=s.connect(fl).connect(g);if(ac.createStereoPanner){const p=ac.createStereoPanner();p.pan.value=pan;node=node.connect(p)}node.connect(ac.destination);s.start()}
function tone(f,dur,type,vol){if(!ac)return;const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(vol,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+dur);o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+dur)}
function smashSound(pos,k){if(!ac)return;const d=Math.hypot(pos.x-me.x,pos.z-me.z),v=clamp(1.2/(1+d*.35),.05,1);
  const rel=new T.Vector3(pos.x-me.x,0,pos.z-me.z).normalize(),right=new T.Vector3(Math.cos(me.yaw),0,-Math.sin(me.yaw));const pan=clamp(rel.dot(right),-1,1);
  noise(k==='glass'?.5:.35,k==='glass'?3500:2000,'highpass',.6*v,pan);for(let i=0;i<5;i++)setTimeout(()=>tone(rnd(k==='glass'?3500:2200,k==='glass'?7000:5000),.09,'sine',.07*v),i*28+rnd(0,20))}
function buzz(ms){try{navigator.vibrate?.(ms)}catch(e){}}

// ---------- helpers ----------
const fwd=y=>new T.Vector3(-Math.sin(y),0,-Math.cos(y));
function collide(o){
  o.x=clamp(o.x,-RW+PR+.1,RW-PR-.1);o.z=clamp(o.z,-RD+PR+.1,RD-PR-.1);
  for(let pass=0;pass<2;pass++)for(const b of OBS){const x0=b.x0-PR,x1=b.x1+PR,z0=b.z0-PR,z1=b.z1+PR;if(o.x<=x0||o.x>=x1||o.z<=z0||o.z>=z1)continue;
    const l=o.x-x0,r=x1-o.x,f=o.z-z0,k=z1-o.z,m=Math.min(l,r,f,k);if(m===l)o.x=x0;else if(m===r)o.x=x1;else if(m===f)o.z=z0;else o.z=z1}
}
const roomOf=x=>x<-4.5?0:x>4.5?2:1;
const others=()=>players.filter(p=>p!==me);
function ensureMesh(p){
  if(p.mesh)return;
  p.mesh=person(['diner','dot','bo','sal'][p.c%4]||'diner');
  const u=p.mesh.userData;
  u.evidence=dishMesh('plate');u.evidence.visible=false;
  u.evidence.scale.setScalar(1000);
  u.model.bones['hand-1'].add(u.evidence);
  u.evidence.position.set(-25,-85,0);
  u.evidence.rotation.x=1.57;
  p.throwT=p.hurtT=-Infinity;p.fall=0;drawLabel(p);
}
function clearPeople(){for(const p of players)if(p!==me&&p.mesh){scene.remove(p.mesh);p.mesh=null}for(const o of remote.values())if(o.mesh){scene.remove(o.mesh);o.mesh=null}}

// ---------- throwing ----------
function launch(from,k,p,v){
  const m=dishMesh(k);m.scale.setScalar(1.25);m.position.copy(p);scene.add(m);
  projs.push({from,k,p:p.clone(),v:v.clone(),m,age:0,spin:new T.Vector3(rnd(-1,1),rnd(4,9),rnd(-1,1)).multiplyScalar(k==='plate'?1.6:1)});
  const thrower=players.find(q=>q.id===from);if(thrower&&thrower!==me)thrower.throwT=performance.now();
  if(ac)noise(.22,900,'bandpass',.18);
}
function aimVel(o,target,k,err=0){
  const sp=D(k).sp,d=Math.hypot(target.x-o.x,target.z-o.z)||1,t=d/sp;
  const tx=target.x+(target.vx||0)*t,tz=target.z+(target.vz||0)*t,ddx=tx-o.x,ddz=tz-o.z,dd=Math.hypot(ddx,ddz)||1,tt=Math.max(.08,dd/sp);
  const ang=Math.atan2(ddx,ddz)+err;
  return new T.Vector3(Math.sin(ang)*sp,clamp(((target.cr?.8:1.25)-o.y+.5*G*tt*tt)/tt,-10,12),Math.cos(ang)*sp);
}
function throwOrigin(){const f=fwd(me.yaw),right=new T.Vector3(Math.cos(me.yaw),0,-Math.sin(me.yaw));return new T.Vector3(me.x,1.48-me.crk*.6+Math.sin(me.pitch)*.2,me.z).addScaledVector(f,.35).addScaledVector(right,.2)}
function throwVel(power,kind,o,assist){let yaw=me.yaw;const cp=Math.cos(me.pitch);
  if(assist){let best=null,bd=.06;const dirAng=Math.atan2(-Math.sin(yaw),-Math.cos(yaw));for(const p of others()){if(p.hp<=0)continue;const a=Math.atan2(p.x-o.x,p.z-o.z);const da=Math.abs(((a-dirAng+Math.PI*3)%(Math.PI*2))-Math.PI);if(da<bd){bd=da;best=a}}if(best!=null)yaw=Math.atan2(-Math.sin(best),-Math.cos(best))}
  const sp=6+(D(kind).sp*1.35-6)*power;return new T.Vector3(-Math.sin(yaw)*cp*sp,Math.sin(me.pitch)*sp+1.6,-Math.cos(yaw)*cp*sp)}
// Use the same exact ballistic integration and short collision steps for preview and flight.
function fly(pos,v,dt,k,from,target){
  const count=Math.max(1,Math.ceil(v.length()*dt/.075)),h=dt/count;
  for(let i=0;i<count;i++){
    const prev=pos.y;
    pos.addScaledVector(v,h);
    pos.y-=G*h*h/2;
    v.y-=G*h;
    if(pos.y<=.03)return 'floor';
    if(Math.abs(pos.x)>RW-.05||Math.abs(pos.z)>RD-.05||(pos.y>3.15&&k!=='slipper'))return 'wall';
    if(k!=='slipper'){
      if(heirloom.visible&&Math.abs(pos.z)<.12&&Math.hypot(pos.x,pos.y-1.05)<.3&&from!=='mom')return 'heirloom';
      if(clipSetting(pos))return 'china';
      const top=surfaceAt(pos.x,pos.z);
      if(pos.y<top)return prev>=top&&top<1.4?'table':'wall';
    }
    for(const p of players){
      if(p.id===from||p.hp<=0||(target&&p.id!==target))continue;
      if(pos.y>.1&&pos.y<(p.cr?1.15:1.9)&&Math.hypot(pos.x-p.x,pos.z-p.z)<PR+(k==='plate'?.1:.04))return p;
    }
  }
}
function canThrow(){return mom.phase!==1&&!fallen(me,performance.now())&&mode==='play'&&!spect&&me.hp>0&&(pocket||hasTeapot||performance.now()>=cdUntil[dish])}
function startCharge(){if(!charging&&canThrow()){charging={t:performance.now()};if(ac)noise(.15,500,'bandpass',.05)}}
function releaseCharge(){if(!charging)return;const power=clamp((performance.now()-charging.t)/1000,.12,1);charging=null;myThrow(power)}
function myThrow(power){
  const now=performance.now();
  const kind=pocket||(hasTeapot?'teapot':dish);
  if(mode!=='play'||spect||me.hp<=0||(!pocket&&!hasTeapot&&now<cdUntil[dish]))return;
  if(pocket)pocket=null;else if(hasTeapot){hasTeapot=false;pop('TEAPOT, GO!','#ffcc55')}else cdUntil[dish]=now+DISH[dish].cd;
  throwKick=1;stats.thrown++;
  const o=throwOrigin(),v=throwVel(power,kind,o,true);
  sendDish(kind,o,v);
}
function sendDish(kind,o,v){
  launch(me.id,kind,o,v);
  if(online){myThrows.push({i:++seq,k:kind,r:round,p:[+o.x.toFixed(2),+o.y.toFixed(2),+o.z.toFixed(2)],v:[+v.x.toFixed(2),+v.y.toFixed(2),+v.z.toFixed(2)]});myThrows=myThrows.slice(-6);pub(true)}
}
function shatter(pos,k,n,big){
  if(k==='sandal'){tone(105,.18,'triangle',.28);noise(.2,400,'lowpass',.6);return}
  if(k==='slipper')n=4;if(k==='teapot')n+=14;
  for(let i=0;i<n;i++){const m=new T.Mesh(isFood(k)?dropletGeo:shardGeo,shardMats[k]);m.position.copy(pos);m.rotation.set(rnd(0,6),rnd(0,6),rnd(0,6));m.scale.setScalar(rnd(.6,1.8));if(isFood(k))m.scale.z*=1.6;scene.add(m);
    shards.push({m,v:new T.Vector3(rnd(-2.5,2.5),rnd(.5,3.5),rnd(-2.5,2.5)).multiplyScalar(big?1.3:1),r:new T.Vector3(rnd(-15,15),rnd(-15,15),rnd(-15,15)),rest:0})}
  while(shards.length>360){const s=shards.shift();scene.remove(s.m)}
  if(k==='slipper'){if(ac){tone(90,.12,'square',.25);noise(.12,600,'lowpass',.5)}}else if(isFood(k)){noise(.24,950,'lowpass',.55);tone(145,.14,'triangle',.16)}else smashSound(pos,k);
}
function pop(text,col){if(!desktop)return;pops.push({text,col,l:1});if(pops.length>3)pops.shift()}
function guard(pr){
  const left=shieldUntil-performance.now();
  if(left<=0||pr.v.dot(fwd(me.yaw))>=0)return false;
  const sender=players.find(p=>p.id===pr.from&&p.hp>0);
  if(left>320&&sender&&pr.k!=='slipper'){
    stats.returns++;
    stats.thrown++;
    const origin=pr.p.clone();
    origin.y=me.cr?1:1.44;
    sendDish(pr.k,origin,aimVel(origin,sender,pr.k));
    pop('RETURN TO SENDER!','#ffdc56');
    tone(1175,.4,'sine',.13);
  }else pop('BLOCKED!','#7fd3ff');
  tone(300,.25,'triangle',.18);
  tone(880,.35,'triangle',.12);
  buzz(30);
  return true;
}
function hitMe(pr){
  const was=me.hp;me.hp=Math.max(0,me.hp-D(pr.k).dmg);stats.taken+=was-me.hp;
  const vh=new T.Vector3(pr.v.x,0,pr.v.z).normalize();me.kbx=vh.x*2.2;me.kbz=vh.z*2.2;
  const by=pr.from==='grandma'?'Grandma':pr.from==='mom'?'Mom':(players.find(q=>q.id===pr.from)||{}).name||'Someone';
  addFeed(`${by} hit you with ${NAMES[pr.k]}`,me.hp<=0);
  hbList.push({i:++hbSeq,by:pr.from,k:pr.k,ko:me.hp<=0?1:0,r:round});hbList=hbList.slice(-5);
  if(pr.k==='slipper')pop('THE SLIPPER!!','#ff7eb0');
  if(me.hp<=0)sayMine(pickLine(LINES.ko));else if(!isFood(pr.k)&&Math.random()<.5)sayMine(pickLine(LINES.hurt));
  const v=pr.p.clone().project(cam);if(isFood(pr.k))splat(pr.k);else if(pr.k!=='pan')addCrack(clamp((v.x+1)/2*W,W*.15,W*.85),clamp((1-v.y)/2*H,H*.15,H*.85));
  shake=reduce?0:pr.k==='pan'?.024:.06;flash=1;buzz([60,30,90]);if(pr.k!=='pan')pop(isFood(pr.k)?'SPLAT!':['OUCH!','SMASH!','BONK!','CRASH!'][Math.random()*4|0],'#ff6b5e');if(ac&&pr.k!=='pan')tone(220,.25,'sawtooth',.08);
  updateMe();if(online)pub(true);
}
function hitOther(p,pr){
  const now=performance.now();
  if(!p.bot)return;
  if(isFood(pr.k)){p.blind=now+2400;p.next=Math.max(p.next,p.blind);p.windup=0}
  // Remote fighters confirm damage via their hit feed.
  p.hurtT=now;const vh=new T.Vector3(pr.v.x,0,pr.v.z).normalize();p.kbx=vh.x*2.2;p.kbz=vh.z*2.2;
  if(p.bot&&p.hp>0){p.hp=Math.max(0,p.hp-D(pr.k).dmg);const by=pr.from==='grandma'?'Grandma':pr.from==='mom'?'Mom':(players.find(q=>q.id===pr.from)||{}).name||'Someone';addFeed(`${by} hit ${p.name} with ${NAMES[pr.k]}`,p.hp<=0);
    say(p,p.hp<=0?pickLine(LINES.ko):pr.k==='slipper'?'Sorry Mom!!':pickLine({
      egg:['I said scrambled!'],cake:['Is it my birthday?'],spaghetti:['Pasta la vista!'],tomato:['Free ketchup!'],sandal:['Who threw a SHOE?!'],pan:['I can explain!'],
      cup:['Decaf, please!','I said ICED coffee!','Two sugars next time!'],
      plate:['I ordered a bowl!','There goes the deposit!','We have paper plates!'],
      glass:['Just water for me!','That was my good side!','No more refills!'],
      teapot:['Tea time is CANCELLED!','Grandma will hear of this!']
    }[pr.k]||LINES.hurt))}
  if(pr.from===me.id)recordHit(p.hp<=0);
}
function recordHit(ko){
    const now=performance.now();
    stats.hits++;if(ko)stats.kos++;combo=now-lastHitT<3500?combo+1:1;lastHitT=now;
    const cb=['','','DOUBLE SMASH!','TRIPLE SMASH!','DISH-ASTER!!','UNSTOPPABLE!!'][Math.min(combo,5)];
    pop(ko?'KNOCKOUT!':cb||'DIRECT HIT!',combo>1?'#ff9f1a':'#ffd27a');if(combo>1&&ac)tone(660+combo*110,.18,'triangle',.1)
}
function addCrack(x,y){const lines=[];for(let i=0;i<11;i++){let a=i/11*6.28+rnd(-.2,.2),px=x,py=y;const seg=[[px,py]];for(let k=0;k<6;k++){a+=rnd(-.35,.35);px+=Math.cos(a)*rnd(20,48);py+=Math.sin(a)*rnd(20,48);seg.push([px,py])}lines.push(seg)}
  cracks.push({lines,t:performance.now(),x,y});if(cracks.length>4)cracks.shift()}

// ---------- rounds ----------
function resetRound(){
  resetChaos();
  hallDoor.rotation.y=0;chase.kick=-Infinity;chase.stage=null;chase.swing=0;chase.target=null;chase.event=chase.restore=0;heirloom.visible=true;granny.visible=false;
  pocket=smear=null;for(const item of pantry){item.ready=0;item.g.visible=true}
  for(const {m} of settings)m.visible=true;
  $('retry').hidden=true;
  Object.assign(me,{vx:0,vz:0,kbx:0,kbz:0});
  shake=flash=throwKick=0;
  joy.id=look=null;joy.x=joy.y=0;knob.style.transform='';
  $('crouch').setAttribute('aria-pressed','false');
  for(const p of projs)scene.remove(p.m);for(const s of shards)scene.remove(s.m);projs=[];shards=[];cracks=[];pops=[];
  for(const g of splashes)scene.remove(g);splashes=[];hasTeapot=false;combo=lastHitT=0;stats={returns:0,thrown:0,hits:0,broken:0,taken:0,kos:0};slowUntil=0;slowShown=false;
  Object.assign(mom,{phase:0,next:performance.now()+35000});momHide();pkup.on=false;pickMesh.visible=false;pkup.next=performance.now()+rnd(9000,14000);pkup.claimed.clear();myGp=0;hbList=[];$('feed').textContent='';
  me.hp=100;me.pitch=0;me.cr=0;me.crk=0;$('crouch').classList.remove('on');charging=null;cdUntil={plate:0,cup:0,glass:0};shieldUntil=shieldCd=0;bufferedBlock=false;$('tray').classList.remove('guarding');endAt=0;maxSeen=0;myThrows=[];spect=false;updateMe()}
function placeMe(i){const s=SEATS[i%4];me.x=s[0];me.z=s[1];me.yaw=Math.atan2(s[0],s[1])}
function show(id){$('temper').hidden=!VOTING||mode!=='play';for(const c of['menu','lobby','end'])$(c).hidden=c!==id;const playing=mode==='play'&&!spect;$('controls').hidden=!playing;$('cross').hidden=!playing;$('hpwrap').hidden=!playing}
function nameVal(){const n=$('name').value.trim().slice(0,14)||'Player';try{localStorage.setItem('dishfight-name',n)}catch(e){}return n}
function status(t){$('status').textContent=t}
function updateMe(){$('mybar').style.width=me.hp+'%';$('myhp').textContent=me.hp}
function startPractice(){
  clearPeople();online=false;me.id='me';me.name=nameVal();mode='play';resetRound();placeMe(0);
  const now=performance.now();
  players=[me,...BOTNAMES.map((n,i)=>{const s=SEATS[i+1];return{id:'b'+i,name:n,hp:100,bot:1,c:i+1,x:s[0],z:s[1],yaw:Math.atan2(s[0],s[1]),vx:0,vz:0,next:now+rnd(3000,5000),goal:null}})];
  for(const p of others())ensureMesh(p);
  maxSeen=players.length;show(null);status('Practice');hintShow();
}
let shareText='';
$('share').addEventListener('click',async()=>{const url=location.href.split('#')[0];try{if(navigator.share){await navigator.share({title:'Dish Fight',text:shareText,url});return}}catch(e){if(e&&e.name==='AbortError')return}
  try{await navigator.clipboard.writeText(shareText+' '+url);$('share').textContent='Copied!'}catch(e){$('share').textContent='Could not copy'}});
let hintT=0;function hintShow(){
  const hint=$('hint');
  hint.textContent=controlTip;hint.style.opacity=1;clearTimeout(hintT);
  hintT=setTimeout(()=>{
    hint.textContent='Bananas heal 10 HP. Throw the peel! Watch out for Grandma.';
    hintT=setTimeout(()=>hint.style.opacity=0,4600);
  },4700);
}
function finish(){
  momHide();$('pull').hidden=true;
  document.exitPointerLock?.();$('retry').hidden=true;mode='end';const alive=players.filter(p=>p.hp>0);const w=alive[0];
  $('endTitle').textContent=w?(w===me?'You win!':'Winner!'):'Draw!';
  $('endTxt').textContent=w?(w===me?'Last one standing. The dining room is ruined and it was worth it.':`${w.name} is the last one standing. Someone grab a broom.`):'Everyone went down at once. Not one plate survived.';
  const acc=stats.thrown?Math.round(stats.hits/stats.thrown*100):0;
  const rows=[['Dishes thrown',stats.thrown],['Hits',stats.hits],['Accuracy',acc+'%'],['Tray returns',stats.returns],['Knockouts',stats.kos],['Damage taken',stats.taken],['China destroyed',stats.broken]];
  const ul=$('stats');ul.textContent='';for(const[a,b]of rows){const li=document.createElement('li'),x=document.createElement('span'),y=document.createElement('b');x.textContent=a;y.textContent=b;li.append(x,y);ul.append(li)}
  const title=stats.returns>=2?'Certified Dish Jockey':stats.broken>25?'Certified Plate Destroyer':acc>60?'Sniper of the Dining Room':stats.taken>=100?'Human Dartboard':w===me?'Last Diner Standing':'Brave Little Saucer';
  $('badge').textContent=title;
  shareText=`I ${w===me?'WON':'fought'} in Dish Fight as "${title}": ${stats.thrown} dishes thrown, ${stats.hits} hits, ${stats.broken} pieces of china destroyed. Think you can beat me?`;$('share').textContent='Share result';
  show('end');
}

// ---------- online ----------
const roomP=Promise.resolve(window.DishNet);
function pub(force){const now=performance.now();if(!net||(!force&&now-lastPub<70))return;lastPub=now;
  net.presence({...chaosState(now),n:me.name,j:joinT,r:round,hp:me.hp,c:me.c,x:+me.x.toFixed(2),z:+me.z.toFixed(2),y:+me.yaw.toFixed(2),cr:me.cr?1:0,vc:window.DishVoice?.id||undefined,ga:chase.event,th:myThrows,hb:hbList,gp:myGp,sy:{n:sayN,i:sayI},...(isHost()?{ev:mom.seq,pk:pkup.on?{id:pkup.id,x:+pkup.x.toFixed(2),z:+pkup.z.toFixed(2)}:{id:pkup.id}}:{})}).catch(()=>{})}
async function joinRoom(){
  audio();code=$('code').value.trim().toUpperCase().replace(/[^A-Z0-9]/g,'');
  if(!code){$('menuMsg').textContent='Type a room code first.';return}
  me.name=nameVal();$('menuMsg').textContent='Connecting…';$('join').disabled=true;
  const room=await roomP;
  if(!room){$('menuMsg').textContent='Online play is not available. Practice mode still works.';$('join').disabled=false;return}
  try{net=await room.join('dish3d-'+code.toLowerCase())}catch(e){$('menuMsg').textContent='Could not reach the game server. Is it running? Practice mode still works.';$('join').disabled=false;return}
  clearPeople();players=[];$('join').disabled=false;online=true;round=0;mode='lobby';resetRound();me.c=0;
  $('lcode').textContent=code;$('roomtag').textContent='Room '+code;$('roomtag').hidden=false;
  net.onPeers(ch=>{peersNow=ch.peers;sync();window.DishVoice?.update(ch.peers.filter(p=>!p.isMe).map(p=>p.presence.vc))});pub(true);
  $('mic').hidden=false;window.DishVoice?.start().then(()=>{pub(true);window.DishVoice.update(peersNow.filter(p=>!p.isMe).map(p=>p.presence.vc))});show('lobby');status('Waiting for players…');renderLobby();
}
function named(){return peersNow.filter(p=>p.kind==='viewer'&&p.presence&&typeof p.presence.n==='string')}
const byJoin=(a,b)=>(+a.presence.j||0)-(+b.presence.j||0)||(a.peer<b.peer?-1:1);
function renderLobby(){
  const list=named().sort(byJoin),ul=$('plist');ul.textContent='';
  list.slice(0,6).forEach((p,i)=>{const li=document.createElement('li'),a=document.createElement('span'),b=document.createElement('span');a.textContent=String(p.presence.n).slice(0,14)+(p.isMe&&p.sameTab?' (you)':'');b.textContent=i<4?'ready':'watching';li.append(a,b);ul.append(li)});
  if(!list.length){const li=document.createElement('li');li.textContent=me.name+' (you)';ul.append(li)}
  $('start').disabled=list.length<2;$('start').textContent=list.length<2?'Need 2+ players':'Start fight';
}
function num(v,d=0){v=+v;return Number.isFinite(v)?v:d}
function sync(){
  const list=named(),mine=list.find(p=>p.isMe&&p.sameTab);if(mine)me.id=mine.peer;
  const maxR=Math.max(0,...list.map(p=>num(p.presence.r)));
  if(maxR>round)beginRound(maxR);
  if(mode==='lobby'){renderLobby();return}
  const parts=list.filter(p=>num(p.presence.r)===round).sort(byJoin).slice(0,4);
  spect=!parts.some(p=>p.peer===me.id);
  const keep=new Set();
  players=parts.map(p=>{
    if(p.peer===me.id)return me;keep.add(p.peer);
    let o=remote.get(p.peer);if(!o){o={id:p.peer,hp:100,x:num(p.presence.x),z:num(p.presence.z),yaw:num(p.presence.y)};remote.set(p.peer,o)}
    if(num(p.presence.ga)>(o.ga||0)){o.ga=num(p.presence.ga);outrage(o.id,performance.now())}
    o.name=String(p.presence.n).slice(0,14);o.c=parts.indexOf(p);
    const hp=clamp(num(p.presence.hp,100),0,100);if(hp<o.hp)o.hurtT=performance.now();o.hp=hp;
    o.tx=clamp(num(p.presence.x),-RW,RW);o.tz=clamp(num(p.presence.z),-RD,RD);o.tyaw=num(p.presence.y);o.cr=p.presence.cr?1:0;
    ensureMesh(o);return o;
  });
  for(const[k,o]of remote)if(!keep.has(k)&&o.mesh){scene.remove(o.mesh);o.mesh=null}
  maxSeen=Math.max(maxSeen,players.length);
  for(const p of parts){if(p.peer===me.id||!Array.isArray(p.presence.th))continue;
    for(const t of p.presence.th.slice(-6)){if(!t||num(t.r)!==round||!D(t.k)||!Array.isArray(t.p)||!Array.isArray(t.v))continue;const key=p.peer+':'+t.i;if(seen.has(key))continue;seen.add(key);
      const pos=new T.Vector3(...[0,1,2].map(i=>clamp(num(t.p[i]),-13,13))),vel=new T.Vector3(...[0,1,2].map(i=>clamp(num(t.v[i]),-25,25)));launch(t.m?'mom':p.peer,t.k,pos,vel);if(t.m)projs[projs.length-1].tg=p.peer}}
  syncExtras(parts);
  if(mode==='play')show(null);
}
function beginRound(r){
  round=r;resetRound();for(const o of remote.values())o.ga=0;mode='play';
  for(const p of named()){if(Array.isArray(p.presence.th))for(const t of p.presence.th)if(t)seen.add(p.peer+':'+t.i);if(Array.isArray(p.presence.hb))for(const h of p.presence.hb)if(h)seenHb.add(p.peer+':'+h.i);}
  const list=named().sort(byJoin);placeMe(Math.max(0,list.findIndex(p=>p.isMe&&p.sameTab)));
  show(null);pub(true);status('Fight!');pop('FIGHT!','#ffd27a');hintShow();
}

// ---------- input ----------
const joy={id:null,ox:0,oy:0,x:0,y:0};let look=null;
const joyEl=$('joy'),knob=$('knob');
// ---------- voice chat ----------
function micUi(on,msg){const b=$('mic');b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false');const t=msg||(on?'🎤 Mic on':'🔇 Mic off');b.innerHTML='';const i=document.createElement('span'),l=document.createElement('span');i.textContent=t.slice(0,t.indexOf(' '));l.className='t';l.textContent=t.slice(t.indexOf(' '));b.append(i,l)}
$('mic').addEventListener('click',async()=>{audio();window.DishVoice?.resume();const want=!window.DishVoice?.talking();const ok=await window.DishVoice?.setMic(want);micUi(!!ok,want&&!ok?'🚫 Mic blocked':'')});
addEventListener('pointerdown',()=>window.DishVoice?.resume(),{passive:true});
stage.addEventListener('pointerdown',e=>{
  if(mode!=='play'||me.hp<=0||e.target.closest('button,.card'))return;audio();
  if(mom.phase===1&&e.button===0){
    if(document.pointerLockElement===stage)aimVote();else aimVote(e.clientX,e.clientY);
    return;
  }
  if(e.pointerType==='mouse'){if(e.button===2){raiseTray();return}if(document.pointerLockElement!==stage){try{stage.requestPointerLock()}catch(_){}}else if(e.button===0)startCharge();return}
  // Phones have no buttons: the left thumb drops a joystick wherever it lands,
  // the right thumb looks, taps to throw, holds to aim, and swipes to block or duck.
  if(e.clientX<W*.45&&joy.id==null){joy.id=e.pointerId;joy.ox=e.clientX;joy.oy=e.clientY;const sr=stage.getBoundingClientRect();joyEl.style.left=(e.clientX-sr.left-joyEl.offsetWidth/2)+'px';joyEl.style.top=(e.clientY-sr.top-joyEl.offsetHeight/2)+'px';joyEl.style.bottom='auto';joyEl.classList.add('on');moveJoy(e)}
  else if(!look){const now=performance.now();look={id:e.pointerId,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,t:e.timeStamp,pitch:me.pitch,yaw:me.yaw,moved:false};
    look.hold=setTimeout(()=>{if(look&&!look.moved){readyDish();startCharge()}},230)}
  else return;
  try{stage.setPointerCapture(e.pointerId)}catch(_){}
});
function moveJoy(e){const dx=e.clientX-joy.ox,dy=e.clientY-joy.oy,d=Math.hypot(dx,dy),m=Math.min(d,52)/(d||1);joy.x=dx*m/52;joy.y=dy*m/52;knob.style.transform=`translate(${dx*m}px,${dy*m}px)`}
stage.addEventListener('pointermove',e=>{
  if(e.pointerId===joy.id){moveJoy(e);return}
  if(look&&e.pointerId===look.id){const dx=e.clientX-look.x,dy=e.clientY-look.y;look.x=e.clientX;look.y=e.clientY;if(Math.hypot(e.clientX-look.sx,e.clientY-look.sy)>12)look.moved=true;me.yaw-=dx*.0058;me.pitch=clamp(me.pitch-dy*.0045,-.85,.75)}
});
function endPtr(e){
  if(e.pointerId===joy.id){joy.id=null;joy.x=joy.y=0;knob.style.transform='';joyEl.classList.remove('on');return}
  if(look&&e.pointerId===look.id){const L=look;look=null;clearTimeout(L.hold);if(e.type==='pointercancel'){charging=null;return}
    if(charging){releaseCharge();return}
    const dt=e.timeStamp-L.t,dx=e.clientX-L.sx,dy=e.clientY-L.sy,moved=L.moved||Math.hypot(dx,dy)>12;
    if(!moved&&dt<350){readyDish();if(canThrow())myThrow(.72);return}
    if(dt<320&&Math.abs(dy)>45&&Math.abs(dy)>Math.abs(dx)*1.6){me.pitch=L.pitch;me.yaw=L.yaw;if(dy<0)raiseTray();else setCrouch(!me.cr)}
    return}
  if(e.pointerType==='mouse'&&e.button===0&&document.pointerLockElement===stage)releaseCharge();
}
document.addEventListener('mousemove',e=>{if(document.pointerLockElement===stage&&mode==='play'){me.yaw-=e.movementX*.0024;me.pitch=clamp(me.pitch-e.movementY*.0024,-.85,.75)}});
stage.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement!==stage)charging=null});
const cb=$('crouch');cb.addEventListener('pointerdown',e=>{e.preventDefault();audio();setCrouch(!me.cr)});cb.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();setCrouch(!me.cr)}});
const tb=$('throwBtn');tb.addEventListener('pointerdown',e=>{e.preventDefault();audio();try{tb.setPointerCapture(e.pointerId)}catch(_){}startCharge()});
for(const ev of['pointerup','pointercancel'])tb.addEventListener(ev,e=>{e.preventDefault();if(ev==='pointercancel')charging=null;else releaseCharge()});
tb.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&!e.repeat){e.preventDefault();startCharge()}});tb.addEventListener('keyup',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();releaseCharge()}});
stage.addEventListener('pointerup',endPtr);stage.addEventListener('pointercancel',endPtr);
function readyDish(){const now=performance.now();if(pocket||hasTeapot||now>=cdUntil[dish])return;const k=['glass','plate','cup'].find(d=>now>=cdUntil[d]);if(k)pick(k)}
function pick(k){dish=k;for(const d of Object.keys(DISH))$('d-'+d).classList.toggle('on',d===k)}
for(const d of Object.keys(DISH))$('d-'+d).addEventListener('click',()=>{audio();pick(d)});
const BLOCK_MS=650,RECOVERY_MS=150;
let bufferedBlock=false;
function raiseTray(){
  if(mom.phase===1||fallen(me,performance.now()))return;
  if(mode!=='play'||spect||me.hp<=0)return;
  const now=performance.now();
  if(now<shieldCd){
    if(shieldCd-now<=200)bufferedBlock=true;
    return;
  }
  bufferedBlock=false;
  shieldUntil=now+BLOCK_MS;shieldCd=shieldUntil+RECOVERY_MS;
  tray.visible=true;
  $('tray').classList.add('guarding');
  tone(500,.1,'triangle',.06);
}
// Mouse chords emit mousedown even when pointerdown belongs to the throw button.
stage.addEventListener('mousedown',e=>{
  if(e.button===2){e.preventDefault();raiseTray()}
},true);
stage.addEventListener('mouseup',e=>{
  if(e.button===0&&document.pointerLockElement===stage)releaseCharge();
});
$('tray').addEventListener('pointerdown',e=>{e.preventDefault();raiseTray();audio()});
$('tray').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();raiseTray()}});
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;keys[e.code]=1;if(mode!=='play')return;
  if(mom.phase===1){
    if(e.repeat)return;
    if(e.code==='KeyC')hideDish();
    else if(e.code==='KeyF')aimVote();
    else if(/^Digit[123]$/.test(e.code))accuse(options()[Number(e.code.slice(-1))-1]);
    return;
  }
  if(e.code==='KeyR'&&!e.repeat)pullChair();
  if(e.code==='Space'){e.preventDefault();if(!e.repeat)raiseTray()}if(e.code==='KeyF'&&!e.repeat){e.preventDefault();startCharge()}if(e.code==='KeyT'&&!e.repeat)$('taunt').click();if((e.code==='KeyC'||e.code==='ControlLeft')&&!e.repeat)setCrouch(!me.cr)
  const k={Digit1:'plate',Digit2:'cup',Digit3:'glass'}[e.code];if(k&&!charging)pick(k)});
addEventListener('keyup',e=>{keys[e.code]=0;if(e.code==='KeyF')releaseCharge()});
addEventListener('blur',()=>{for(const k in keys)keys[k]=0});
$('practice').addEventListener('click',()=>{audio();startPractice()});
$('join').addEventListener('click',joinRoom);
$('start').addEventListener('click',()=>{audio();beginRound(Math.max(round,...named().map(p=>num(p.presence.r)))+1)});
$('leave').addEventListener('click',leave);$('toMenu').addEventListener('click',leave);
$('again').addEventListener('click',()=>{audio();if(online)beginRound(round+1);else startPractice()});
function leave(){document.exitPointerLock?.();window.DishVoice?.stop();micUi(false);$('mic').hidden=true;fx2.clearRect(0,0,W,H);if(net){net.leave().catch(()=>{});net=null}online=false;mode='menu';clearPeople();players=[];remote.clear();resetRound();$('roomtag').hidden=true;show('menu');status('Dish Fight');$('menuMsg').textContent='Share the same code with up to 3 friends.'}

// ---------- simulation ----------
function stepMe(dt){
  if(mode!=='play'||spect||me.hp<=0){me.vx=me.vz=0;return}
  if(slide(me,performance.now(),dt))return;
  let mx=joy.x,my=joy.y;
  if(keys.KeyW||keys.ArrowUp)my=-1;if(keys.KeyS||keys.ArrowDown)my=1;if(keys.KeyA)mx=-1;if(keys.KeyD)mx=1;
  if(keys.ArrowLeft||keys.KeyQ)me.yaw+=2.4*dt;if(keys.ArrowRight||keys.KeyE)me.yaw-=2.4*dt;
  const f=fwd(me.yaw),r=new T.Vector3(Math.cos(me.yaw),0,-Math.sin(me.yaw)),mag=Math.hypot(mx,my),m=Math.max(1,mag);
  const run=(keys.ShiftLeft||keys.ShiftRight||(joy.id!=null&&mag>.93))&&my<0&&!charging;
  if(run&&me.cr)setCrouch(0);
  const spd=(run?RUN:WALK*Math.min(1,mag))*(charging?.6:1)*(me.cr?.5:1);
  const response=1-Math.exp(-dt*(mag?15:24));
  me.vx+=((f.x*-my+r.x*mx)/(mag||1)*spd-me.vx)*response;
  me.vz+=((f.z*-my+r.z*mx)/(mag||1)*spd-me.vz)*response;
  if(Math.hypot(me.vx,me.vz)<.01)me.vx=me.vz=0;
  me.run=run;
  const sp=Math.hypot(me.vx,me.vz),ph=stepPh;stepPh+=sp*dt*(run?.62:.75);if(Math.floor(stepPh)!==Math.floor(ph)&&ac)noise(.09,run?420:320,'lowpass',.16*Math.min(1,sp/3));
  if(me.kbx||me.kbz){me.x+=me.kbx*dt;me.z+=me.kbz*dt;me.kbx*=Math.pow(.02,dt);me.kbz*=Math.pow(.02,dt);if(Math.abs(me.kbx)+Math.abs(me.kbz)<.05)me.kbx=me.kbz=0}
  me.x+=me.vx*dt;me.z+=me.vz*dt;collide(me);

  if(pkup.on&&!hasTeapot&&Math.hypot(me.x-pkup.x,me.z-pkup.z)<.75)claimPick(me);
  bob+=Math.hypot(me.vx,me.vz)*dt*2.2;
  if(online&&(me.vx||me.vz||look))pub();
}
function setCrouch(v){if(mode!=='play'||spect||me.hp<=0)v=0;v=v?1:0;if(v===me.cr)return;me.cr=v;$('crouch').classList.toggle('on',!!v);$('crouch').setAttribute('aria-pressed',v?'true':'false');if(ac)noise(.12,260,'lowpass',.15);if(online)pub(true)}
function stepBots(dt,now){
  if(online||mode!=='play')return;
  for(const b of others()){
    if(b.hp<=0){b.vx=b.vz=0;b.cr=0;continue}
    if(slide(b,now,dt))continue;
    if(!b.goal||Math.hypot(b.goal.x-b.x,b.goal.z-b.z)<.4||Math.random()<.003)b.goal=Math.random()<.55?freeSpot():{x:b.x+rnd(-3,3),z:b.z+rnd(-3,3)};
    for(const pr of projs){if(pr.from===b.id)continue;if(Math.hypot(pr.p.x-b.x,pr.p.z-b.z)<3.5&&Math.random()<.02){const s=Math.random()<.5?-1:1;b.goal={x:b.x+pr.v.z*s*.15,z:b.z-pr.v.x*s*.15};if(Math.random()<.35)b.crUntil=now+rnd(900,1800)}}
    if(b.kbx||b.kbz){b.x+=b.kbx*dt;b.z+=b.kbz*dt;b.kbx*=Math.pow(.02,dt);b.kbz*=Math.pow(.02,dt)}
    if(pkup.on&&!b.teapot&&Math.random()<.01)b.goal={x:pkup.x,z:pkup.z};
    if(pkup.on&&!b.teapot&&Math.hypot(b.x-pkup.x,b.z-pkup.z)<.75)claimPick(b);
    b.cr=now<(b.crUntil||0)?1:0;

    // walk through the doorways when the goal is in another room
    let gx=b.goal.x,gz=b.goal.z;const rb=roomOf(b.x),rg=roomOf(gx);
    if(rb!==rg){const dX=rb===0?-4.5:rb===2?4.5:(gx<0?-4.5:4.5),side=Math.sign(gx-b.x);if(Math.abs(b.z)>1.1||Math.abs(b.x-dX)>.9){gx=dX-side*.6;gz=clamp(b.z,-.9,.9);if(Math.abs(b.x-gx)<.4)gx=dX+side*.8}else gx=dX+side*.9}
    const dx=gx-b.x,dz=gz-b.z,d=Math.hypot(dx,dz)||1,sp=b.cr?1.2:2.3;
    const px=b.x,pz=b.z;const ease=1-Math.exp(-dt*11);
    b.vx=b.vx+(dx/d*sp-b.vx)*ease;
    b.vz=b.vz+(dz/d*sp-b.vz)*ease;b.x+=b.vx*dt;b.z+=b.vz*dt;collide(b);
    // stuck on furniture? pick somewhere else
    b.moved=(b.moved||0)*Math.pow(.3,dt)+Math.hypot(b.x-px,b.z-pz);if(b.moved<.3&&now-(b.stuckT||0)>1200){b.stuckT=now;b.goal=freeSpot()}

    if(Math.random()<.0015&&mom.phase===0)say(b,pickLine(LINES.taunt));
    const sees=p=>!(now<b.blind)&&Math.hypot(p.x-b.x,p.z-b.z)<11&&losClear(b.x,b.z,p.x,p.z,p.cr?.85:1.35);
    const tgts=players.filter(p=>p!==b&&p.hp>0);
    if(!b.tgt||b.tgt.hp<=0||Math.random()<.004||(!sees(b.tgt)&&Math.random()<.05)){const vis=tgts.filter(sees),pool=vis.length?vis:tgts;b.tgt=Math.random()<.3&&me.hp>0&&pool.includes(me)?me:pool[Math.random()*pool.length|0]}
    const see=b.tgt&&sees(b.tgt);
    if(b.tgt&&!see&&Math.random()<dt*1.1)b.goal={x:b.tgt.x+rnd(-2,2),z:b.tgt.z+rnd(-2,2)};
    if(b.tgt){const want=see||!d?Math.atan2(b.x-b.tgt.x,b.z-b.tgt.z):Math.atan2(-dx,-dz);const da=((want-b.yaw+Math.PI*3)%(Math.PI*2))-Math.PI;b.yaw+=clamp(da,-4*dt,4*dt)}
    if(!see){b.windup=0;continue}
    if(now>b.next&&!b.windup){
      b.windup=now+530;
      if(b.tgt===me)say(b,pickLine(['Open wide!','Special delivery!','Say cheese!','Heads up!']));
    }
    if(b.windup&&now>=b.windup){
      b.windup=0;const k=b.carry||(b.teapot?'teapot':Object.keys(DISH)[Math.random()*3|0]);if(b.carry)b.carry=null;else b.teapot=false;const f=fwd(b.yaw),o=new T.Vector3(b.x+f.x*.4,b.cr?1.0:1.5,b.z+f.z*.4);
      launch(b.id,k,o,aimVel(o,b.tgt,k,Math.random()<.5?rnd(-.04,.04):rnd(-.3,.3)));b.next=now+rnd(2600,4600)}
  }
}
function stepRemote(dt){if(!online)return;for(const o of others()){if(o.tx==null)continue;const k=Math.min(1,dt*10),px=o.x,pz=o.z;o.x+=(o.tx-o.x)*k;o.z+=(o.tz-o.z)*k;const da=((o.tyaw-o.yaw+Math.PI*3)%(Math.PI*2))-Math.PI;o.yaw+=da*k;o.vx=(o.x-px)/dt;o.vz=(o.z-pz)/dt}}
function stepProjs(dt){
  for(const pr of projs.slice()){
    pr.age+=dt;
    const hit=fly(pr.p,pr.v,dt,pr.k,pr.from,pr.tg);
    pr.m.position.copy(pr.p);
    pr.m.rotation.x+=pr.spin.x*dt;pr.m.rotation.y+=pr.spin.y*dt;pr.m.rotation.z+=pr.spin.z*dt;
    if(!hit)continue;
    pr.done=1;scene.remove(pr.m);
    if(trapKinds.includes(pr.k)){
      spill(pr);noise(.2,750,'lowpass',.2);continue;
    }
    if(hit===me&&guard(pr))continue;
    let damageCount=DISH[pr.k]?1:pr.k==='teapot'?3:0;
    if(hit==='heirloom')damageCount+=3;
    if(hit==='heirloom'&&(!online||pr.from===me.id)){
      outrage(pr.from,performance.now());if(pr.from===me.id)stats.broken++;
    }
    if(hit==='china'){
      let broken=0;
      for(const {kind,m} of settings){
        if(!m.visible||m.position.distanceTo(pr.p)>.43)continue;
        m.visible=false;broken++;damageCount++;
        shatter(m.position,kind,9,false);
        if(kind==='cup')addSplash(m.position,kind);
      }
      if(pr.from===me.id){
        stats.broken+=broken;
        pop(broken>=3?'TABLE FOR NONE!':'ADD IT TO MY TAB!','#ffcf4d');
      }
    }
    recordBreak(pr,damageCount);
    if(hit==='floor')pr.p.y=.04;
    if(hit==='table')pr.p.y=surfaceAt(pr.p.x,pr.p.z)+.04;
    if(hit==='wall')pr.p.addScaledVector(pr.v,-.004);
    shatter(pr.p,pr.k,hit==='wall'?14:18,typeof hit==='object');if(pr.from===me.id&&!snacks[pr.k]&&pr.k!=='slipper')stats.broken+=pr.k==='teapot'?3:1;
    if((isFood(pr.k)||pr.k==='cup'||pr.k==='teapot')&&(hit==='floor'||hit==='table'||typeof hit==='object'))addSplash(typeof hit==='object'?new T.Vector3(pr.p.x,0,pr.p.z):pr.p,pr.k);
    if(typeof hit==='object'){if(hit===me)hitMe(pr);else hitOther(hit,pr)}
  }
  projs=projs.filter(p=>!p.done);
  for(const s of shards){if(s.rest)continue;const P=s.m.position;s.v.y-=G*dt;P.addScaledVector(s.v,dt);s.m.rotation.x+=s.r.x*dt;s.m.rotation.y+=s.r.y*dt;s.m.rotation.z+=s.r.z*dt;
    const st=surfaceAt(P.x,P.z),fl=P.y>st-.1?st+.008:.008;
    if(P.y<fl){P.y=fl;s.v.y*=-.3;s.v.x*=.5;s.v.z*=.5;s.r.multiplyScalar(.5);if(Math.abs(s.v.y)<.4){s.rest=1;s.m.rotation.set(-Math.PI/2+rnd(-.2,.2),0,rnd(0,6))}}
    P.x=clamp(P.x,-RW+.05,RW-.05);P.z=clamp(P.z,-RD+.05,RD-.05)}
}
function animPeople(dt,now){
  for(const p of others()){if(!p.mesh)continue;const u=p.mesh.userData;
    if(!p.bot&&p.kbx){p.kox=(p.kox||0)+p.kbx*dt;p.koz=(p.koz||0)+p.kbz*dt;p.kbx*=Math.pow(.02,dt);p.kbz*=Math.pow(.02,dt)}
    p.kox=(p.kox||0)*Math.pow(.05,dt);p.koz=(p.koz||0)*Math.pow(.05,dt);
    p.mesh.position.set(p.x+(p.kox||0),0,p.z+(p.koz||0));p.mesh.rotation.set(0,p.yaw,0);
    u.stars.visible=now-p.hurtT<1400||(p.hp>0&&p.hp<=25);u.stars.rotation.y=now/180;
    if(u.bubble.visible&&now>(p.sayUntil||0))u.bubble.visible=false;
    const sp=Math.hypot(p.vx||0,p.vz||0);
    const speed=Math.max(.001,sp);
    const side=((p.vx||0)*Math.cos(p.yaw)-(p.vz||0)*Math.sin(p.yaw))/speed;
    const forward=(-(p.vx||0)*Math.sin(p.yaw)-(p.vz||0)*Math.cos(p.yaw))/speed;
    const hurt=clamp(1-(now-p.hurtT)/500,0,1);
    Family.pose(u.model,dt,now,{
      speed:p.hp>0?sp:0,side,forward,crouch:!!p.cr&&p.hp>0,
      load:clamp(1-((p.windup||Infinity)-now)/530,0,1),
      release:clamp(1-(now-p.throwT)/390,0,1),hurt,shout:u.bubble.visible
    });
    p.fall+=((p.hp<=0?1:0)-p.fall)*Math.min(1,dt*4);
    p.mesh.rotation.x=p.fall*Math.PI/2*.95;p.mesh.position.y=p.fall*.15;
    if(p.hp>0&&fallen(p,now))fallPose(p,p.mesh,now);
    u.evidence.visible=mom.phase===1&&p.hp>0;
    if(mom.phase===1){
      const blamed=players.find(q=>q.id===p.vote),b=u.model.bones;
      if(blamed){
        p.mesh.rotation.y=Math.atan2(p.x-blamed.x,p.z-blamed.z);
        b.arm1.rotation.set(1.59,0,-.09);b.elbow1.rotation.x=.07;
      }
      b['arm-1'].rotation.x=p.hiddenDish?-.82:.12;
      b['elbow-1'].rotation.x=p.hiddenDish?-.21:1.28;
    }
    const dip=u.model.duck*.51;
    u.label.position.y=2.12-dip;u.bubble.position.y=2.44-dip;u.stars.position.y=1.99-dip;
    if(p._lh!==p.hp)drawLabel(p);
  }
}
function update(dt,now){
  flame.scale.set(1+Math.sin(now/90)*.08,1+Math.sin(now/70)*.18+Math.sin(now/43)*.1,1);fireLight.intensity=1+Math.sin(now/80)*.15+Math.sin(now/37)*.1;
  if(pendM)pendM.position.z=-7.3+Math.sin(now/500)*.12;if(tvScr&&((now/700)|0)!==tvScr.userData.k){tvScr.userData.k=(now/700)|0;tvScr.material.color.setHSL(Math.random(),.5,.35+Math.random()*.15)}
  if(bufferedBlock&&performance.now()>=shieldCd)raiseTray();
  if(mom.phase===1&&chase.stage==='pursue')chase.until+=dt*1000;
  momTick(now,dt);hazardTick(now);
  if(mom.phase!==1){
    pickTick(now);
    stepMe(dt);stock(now);stepBots(dt,now);stepRemote(dt);grannyTick(now,dt);stepProjs(dt);
  }
  animPeople(dt,now);
  shake=Math.max(0,shake-dt*.2);flash=Math.max(0,flash-dt*2.5);throwKick=Math.max(0,throwKick-dt*4);
  for(const p of pops)p.l-=dt*.9;pops=pops.filter(p=>p.l>0);
  if(mode==='play'){
    const alive=players.filter(p=>p.hp>0);
    if(maxSeen>=2&&alive.length<=1){if(!endAt){endAt=now+2600;if(!reduce){slowUntil=now+1600}pop('FINAL SMASH!','#ff5a4a');if(ac){tone(160,.8,'sawtooth',.08);tone(240,.8,'sawtooth',.06)}}else if(now>endAt)finish()}
    for(const k of Object.keys(DISH))$('d-'+k).style.setProperty('--cd',(Math.max(0,cdUntil[k]-now)/DISH[k].cd*100|0)+'%');
    $('tray').style.setProperty('--cd',(Math.max(0,shieldCd-now)/(BLOCK_MS+RECOVERY_MS)*100|0)+'%');
    if(!endAt)status(spect?'Room full, watching':mom.phase===1?'Vote now':fallen(me,now)?'Getting up…':pocket?snacks[pocket].name+(trapKinds.includes(pocket)?' · Throw trap':' · '+D(pocket).dmg+' dmg'):hasTeapot?'Teapot ready! Throw it!':`${alive.length} left standing`);
  }
  const dead=me.hp<=0&&mode==='play';
  if(dead&&!spect&&!online&&$('retry').hidden&&!endAt){
    document.exitPointerLock?.();charging=null;$('retry').hidden=false;
    $('controls').hidden=$('cross').hidden=true;
  }
  if(mode==='menu'||mode==='lobby'){const t=now/9000;cam.position.set(Math.sin(t)*3.5,2.2,Math.cos(t)*3.5);cam.rotation.set(-.22,Math.atan2(cam.position.x,cam.position.z),0)}
  else{me.crk+=(me.cr-me.crk)*Math.min(1,dt*12);const sp=Math.hypot(me.vx,me.vz),amp=reduce?0:Math.min(1,sp/3)*(me.run?.05:.03);
    cam.position.set(me.x+(shake?rnd(-shake,shake):0),(dead?.35:1.62-me.crk*.6+Math.abs(Math.sin(stepPh*Math.PI))*amp-amp*.5)+(shake?rnd(-shake,shake):0),me.z);
    const targetFov=(W<H?80:68)+(reduce?0:me.run?5:charging?-3:0);
    if(Math.abs(cam.fov-targetFov)>.02){cam.fov+=(targetFov-cam.fov)*(1-Math.exp(-dt*9));cam.updateProjectionMatrix()}
    const strafe=(me.vx*Math.cos(me.yaw)-me.vz*Math.sin(me.yaw))/RUN;cam.rotation.set(dead?.25:me.pitch,me.yaw,dead?.4:(reduce?0:-strafe*.04+Math.sin(stepPh*Math.PI)*amp*.3))}
  if(!dead&&!reduce&&now-chase.kick<420){
    const t=(now-chase.kick)/420,k=Math.sin(Math.PI*t)*Math.exp(-2.8*t);
    cam.rotation.x-=.33*k;cam.rotation.z+=chase.roll*.21*k;
  }
  const fall=fallAmount(me,now);
  if(!dead&&fall&&!reduce){cam.position.y*=1-.76*fall;cam.rotation.x+=.87*fall;cam.rotation.z+=.28*fall}
  const showHeld=mode==='play'&&!spect&&me.hp>0&&!fall&&!(mom.phase===1&&me.hiddenDish);
  const ready=!!pocket||hasTeapot||now>=cdUntil[dish];
  for(const k of Object.keys(snacks))held[k].visible=showHeld&&k===pocket;
  held.teapot.visible=showHeld&&!pocket&&hasTeapot;held.teapot.rotation.set(.2,now/900,0);
  for(const k of Object.keys(DISH))held[k].visible=showHeld&&!pocket&&!hasTeapot&&k===dish&&ready;
  const cp=charging?clamp((now-charging.t)/1000,0,1):0,sw=reduce?0:Math.sin(stepPh*Math.PI*2)*Math.min(1,Math.hypot(me.vx,me.vz)/3)*.012;
  fpArm.visible=showHeld&&now>=shieldUntil;fpArm.position.set(Math.min(.22+cp*.08,.21*cam.aspect)*(1-.37*cp)+sw,-.27+cp*.17-throwKick*.12+(ready?0:-.12),-.46+cp*.2-throwKick*.18);fpArm.rotation.set(-.15+cp*.9-throwKick*.6,-.1,-.12-cp*.25);
  if(charging&&showHeld){
    const kind=pocket||(hasTeapot?'teapot':dish),o=throwOrigin(),v=throwVel(Math.max(.12,cp),kind,o,true),pos=arcGeo.attributes.position;
    let hit;
    for(let i=0;i<60;i++){
      if(i&&!hit)hit=fly(o,v,1/30,kind,me.id);
      pos.setXYZ(i,o.x,o.y,o.z);
    }
    pos.needsUpdate=true;arcLine.computeLineDistances();arcLine.visible=arcEnd.visible=true;
    arcEnd.position.copy(o);arcEnd.quaternion.copy(cam.quaternion);
    arcEnd.material.color.set(typeof hit==='object'?'#54ffad':'#ffd27a');
  }
  else{arcLine.visible=false;arcEnd.visible=false}
  tray.position.y=-.381;
  tray.rotation.x=1.2;
  tray.visible=showHeld&&now<shieldUntil;$('tray').classList.toggle('guarding',tray.visible);$('throwBtn').classList.toggle('cool',!ready);$('throwBtn').classList.toggle('charging',!!charging);
}
function drawFx(now){
  fx2.clearRect(0,0,W,H);drawMess(now);
  if(granny.visible&&chase.target===me.id&&mom.phase!==1){
    const warningY=Math.max(122,H*.18);
    fx2.save();fx2.font='900 16px system-ui';fx2.textAlign='center';fx2.lineWidth=5;
    const warning=chase.stage==='entry'?'GRANDMA’S COMING!':
      chase.swing>.12&&chase.swing<.65&&!chase.impact?'BLOCK OR DUCK!':'GRANDMA · '+Math.max(0,Math.ceil((chase.until-now)/1000))+'s';
    fx2.strokeStyle='#321311';fx2.strokeText(warning,W/2,warningY);fx2.fillStyle='#ffcb59';fx2.fillText(warning,W/2,warningY);fx2.restore();
  }
  if(mode==='play'&&me.hp>0){for(const pr of projs){if(pr.from===me.id)continue;
      const rel=new T.Vector3(pr.p.x-me.x,0,pr.p.z-me.z),vh=new T.Vector3(pr.v.x,0,pr.v.z),tc=-rel.dot(vh)/(vh.lengthSq()||1);
      if(tc<0||tc>1.3)continue;if(rel.clone().addScaledVector(vh,tc).length()>1.1)continue;
      const v=pr.p.clone().project(cam),x=(v.x+1)/2*W,y=(1-v.y)/2*H,a=.5+.5*Math.sin(now/60);
      if(tc<.37&&now>=shieldCd&&vh.dot(fwd(me.yaw))<0&&rel.clone().addScaledVector(vh,tc).length()<.5){
        fx2.font='900 18px system-ui';fx2.textAlign='center';fx2.fillStyle='#ffdf56';fx2.strokeStyle='#201713';fx2.lineWidth=5;
        if(desktop){fx2.strokeText('SPACE!',W/2,H*.63);fx2.fillText('SPACE!',W/2,H*.63)}
      }
      if(v.z<1&&x>0&&x<W&&y>0&&y<H){fx2.strokeStyle=`rgba(255,80,60,${a})`;fx2.lineWidth=3;fx2.beginPath();fx2.arc(x,y,26,0,7);fx2.stroke()}
      else{const loc=rel.clone().applyAxisAngle(new T.Vector3(0,1,0),-me.yaw);const ang=Math.atan2(loc.x,-loc.z);fx2.fillStyle=`rgba(255,80,60,${a})`;fx2.beginPath();fx2.arc(clamp(W/2+Math.sin(ang)*W*.45,20,W-20),clamp(H/2-Math.cos(ang)*H*.45,60,H-20),14,0,7);fx2.fill()}
      const g=fx2.createRadialGradient(W/2,H/2,Math.min(W,H)*.35,W/2,H/2,Math.max(W,H)*.7);g.addColorStop(0,'rgba(255,40,30,0)');g.addColorStop(1,`rgba(255,40,30,${.25*(1-tc/1.3)})`);fx2.fillStyle=g;fx2.fillRect(0,0,W,H)}}
  for(const c of cracks){const age=(now-c.t)/1000;if(age>3.5)continue;fx2.globalAlpha=Math.max(0,1-age/3.5);
    fx2.fillStyle='rgba(255,255,255,.12)';fx2.beginPath();fx2.arc(c.x,c.y,16,0,7);fx2.fill();
    for(const[col,w]of[['rgba(255,255,255,.9)',2.5],['rgba(20,20,20,.7)',1]]){fx2.strokeStyle=col;fx2.lineWidth=w;for(const l of c.lines){fx2.beginPath();l.forEach(([x,y],i)=>i?fx2.lineTo(x,y):fx2.moveTo(x,y));fx2.stroke()}}}
  fx2.globalAlpha=1;
  if(flash){fx2.fillStyle=`rgba(200,30,20,${flash*.3})`;fx2.fillRect(0,0,W,H)}
  if(charging&&mode==='play'){const cp=clamp((now-charging.t)/1000,0,1);fx2.lineWidth=5;fx2.strokeStyle='rgba(255,255,255,.25)';fx2.beginPath();fx2.arc(W/2,H/2,30,0,7);fx2.stroke();
    fx2.strokeStyle=cp>=1?'#ff5a4a':'#ffd27a';fx2.beginPath();fx2.arc(W/2,H/2,30,-Math.PI/2,-Math.PI/2+cp*Math.PI*2);fx2.stroke();
    fx2.font='700 13px Inter,sans-serif';fx2.textAlign='center';fx2.fillStyle='#fff';if(desktop)fx2.fillText(cp>=1?'MAX POWER':'Power '+Math.round(cp*100)+'%',W/2,H/2+52)}
  pops.forEach((p,i)=>{fx2.save();fx2.globalAlpha=Math.min(1,p.l*1.8);fx2.translate(W/2,H*.32-(1-p.l)*30+i*46);const s=1+Math.max(0,p.l-.85)*3;fx2.scale(s,s);fx2.font=Math.round(Math.min(40,W*.92/(p.text.length*.68)))+'px "Archivo Black",Impact,sans-serif';fx2.textAlign='center';fx2.lineWidth=6;fx2.strokeStyle='rgba(0,0,0,.75)';fx2.strokeText(p.text,0,0);fx2.fillStyle=p.col;fx2.fillText(p.text,0,0);fx2.restore()});
  if(mode==='play'&&me.hp<=0&&!spect&&mom.phase!==1){fx2.fillStyle='rgba(0,0,0,.35)';fx2.fillRect(0,0,W,H);fx2.font='44px "Archivo Black",Impact,sans-serif';fx2.textAlign='center';fx2.fillStyle='#fff';fx2.fillText('KNOCKED OUT',W/2,H*.45);fx2.font='700 15px Inter,sans-serif';fx2.fillText('The dishes have claimed another victim.',W/2,H*.45+30)}
}
// ---------- feed, speech, host-driven events ----------
function addFeed(text,ko){if(!desktop)return;const f=$('feed'),li=document.createElement('li');li.textContent=text;if(ko)li.className='ko';f.prepend(li);while(f.children.length>4)f.lastChild.remove();setTimeout(()=>li.remove(),6000)}
function sayMine(text){const i=LINES.hurt.indexOf(text),j=LINES.ko.indexOf(text),k=LINES.taunt.indexOf(text);sayN++;sayI=i>=0?i:j>=0?100+j:200+Math.max(0,k);pop('"'+text+'"','#ffffff');if(online)pub(true)}
function lineFrom(i){return i>=200?LINES.taunt[i-200]:i>=100?LINES.ko[i-100]:LINES.hurt[i]}
$('taunt').addEventListener('click',()=>{audio();if(mode!=='play'||spect||me.hp<=0)return;sayMine(pickLine(LINES.taunt));if(ac){tone(520,.08,'square',.06);setTimeout(()=>tone(780,.1,'square',.06),90)}});
function isHost(){return online&&players.length>0&&players[0]===me||!online}
function hostPeer(parts){return parts[0]}
function syncExtras(parts){
  const now=performance.now();
  for(const p of parts){if(p.peer===me.id)continue;const o=remote.get(p.peer);const pr=p.presence;
    if(o&&mom.phase===1&&pr.vote?.[0]===mom.seq){
      o.vote=pr.vote[1];o.hiddenDish=!!pr.vote[2];
    }
    if(isHost()&&o&&num(pr.pull?.[0])>(o.chairSeq||0)){
      o.chairSeq=pr.pull[0];
      const index=pr.pull[1],victim=Number.isInteger(index)&&chairTarget(o,index,now);
      if(victim&&mom.phase!==1)trip(victim.id,'chair',index);
    }
    if(pr.sy&&typeof pr.sy==='object'){const n=num(pr.sy.n);if(n>(seenSay.get(p.peer)||0)){const first=!seenSay.has(p.peer);seenSay.set(p.peer,n);const ln=lineFrom(num(pr.sy.i));if(!first&&ln&&o)say(o,ln)}}
    if(Array.isArray(pr.hb))for(const h of pr.hb.slice(-5)){if(!h||num(h.r)!==round)continue;const key=p.peer+':'+h.i;if(seenHb.has(key))continue;seenHb.add(key);
      const by=h.by==='grandma'?'Grandma':h.by==='mom'?'Mom':h.by===me.id?'You':(players.find(q=>q.id===h.by)||{}).name||'Someone';const vic=String(pr.n).slice(0,14);
      addFeed(`${by} hit ${vic} with ${NAMES[h.k]||'a dish'}`,!!h.ko);if(h.by===me.id)recordHit(h.ko)}
    if(num(pr.gp))pkup.claimed.add(num(pr.gp));
  }
  const host=hostPeer(parts);if(!host||host.peer===me.id)return;const hp=host.presence;
  if(num(hp.r)===round)readHouse(hp,now);
  if(hp.pk&&typeof hp.pk==='object'){const id=num(hp.pk.id);if(hp.pk.x!=null&&id&&!pkup.claimed.has(id)){if(pkup.id!==id||!pkup.on){pkup.id=id;pkup.x=clamp(num(hp.pk.x),-RW+1,RW-1);pkup.z=clamp(num(hp.pk.z),-RD+1,RD-1);showPick()}}else if(pkup.on&&(pkup.claimed.has(pkup.id)||id!==pkup.id)){pkup.on=false;pickMesh.visible=false}}
}
function chaosState(now){
  const self={vote:[mom.seq,me.vote,me.hiddenDish],pull:[chairRequest,requestedChair]};
  if(isHost())self.house={
    anger:mom.anger,phase:mom.phase,result:mom.result,events:incidents,
    floor:traps.map(t=>[t.id,t.k,+t.x.toFixed(2),+t.z.toFixed(2),Math.round(t.end-now)])
  };
  return self;
}
function readHouse(hp,now){
  const state=hp.house;if(!state)return;
  mom.anger=clamp(num(state.anger),0,100);
  if(VOTING&&state.phase===1&&num(hp.ev)>mom.lastSeen&&num(hp.ev)<=VOTE_LIMIT){
    mom.lastSeen=mom.seq=num(hp.ev);startMom();
  }
  // A new host may have joined between votes or missed the ballot.
  if(state.phase!==1)mom.lastSeen=mom.seq=Math.max(mom.seq,clamp(num(hp.ev),0,VOTE_LIMIT));
  if(state.phase===2&&mom.phase===1&&Array.isArray(state.result?.ids)){
    deliverVerdict(state.result,now);
  }
  if(!state.phase&&mom.phase){mom.phase=0;momHide()}
  const list=Array.isArray(state.floor)?state.floor.slice(-12).filter(Array.isArray):[];
  for(let i=traps.length-1;i>=0;i--){
    if(list.some(x=>x[0]===traps[i].id))continue;
    scene.remove(traps[i].mesh);traps.splice(i,1);
  }
  for(const [id,k,x,z,life] of list){
    if(trapKinds.includes(k)&&!traps.some(t=>t.id===id))
      placeTrap(k,num(x),num(z),id,now,num(life));
    eventNo=Math.max(eventNo,num(id));
  }
  if(Array.isArray(state.events))for(const e of state.events.slice(-6)){
    if(Array.isArray(e)&&num(e[0])>lastEvent){
      eventNo=Math.max(eventNo,num(e[0]));applyIncident(e,now);
    }
  }
}
// Mom's investigation. Only the host chooses a verdict or consumes a trap.
const live=()=>players.filter(p=>p.hp>0);
const excused=['He started it!','I was just eating!','The plate attacked me!','Grandma said I could!','I don’t even live here!'];
function recordBreak(pr,count){
  if(!isHost()||mom.phase||mom.seq>=VOTE_LIMIT||!count)return;
  mom.anger=Math.min(100,mom.anger+count*9);
  mom.culprit=pr.from;
  mom.evidence={x:pr.p.x,z:pr.p.z};
  if(online)pub(true);
}
function tally(roster,culprit,camera,evidence){
  const count=p=>roster.filter(q=>q!==p&&q.vote===p.id).length;
  const max=Math.max(...roster.map(count));
  let targets=roster.filter(p=>count(p)===max),reason='Most votes';
  const caught=roster.find(p=>p.id===culprit);
  if(targets.length===roster.length)reason='Full tie! Everyone gets it';
  else if(camera&&caught){
    targets=[caught];reason='Caught on camera';
  }else if(targets.length>1){
    const suspicious=targets.filter(p=>!p.hiddenDish&&evidence&&Math.hypot(p.x-evidence.x,p.z-evidence.z)<2.5);
    if(suspicious.length===1){targets=suspicious;reason='Tie broken by evidence'}
    else reason='Joint leaders';
  }
  return {ids:targets.map(p=>p.id),reason,twice:max>=3};
}
function options(){return live().filter(p=>p!==me)}
function accuse(p){
  if(mom.phase!==1||spect||me.hp<=0||!p||p===me||p.hp<=0)return;
  me.vote=p.id;tone(630,.09,'triangle',.1);if(online)pub(true);
}
function aimVote(x=W/2,y=H/2){
  let nearest=64,choice;
  for(const p of options()){
    const pos=new T.Vector3(p.x,1.22,p.z).project(cam);
    if(pos.z>1||pos.z< -1)continue;
    const d=Math.hypot((pos.x+1)*W/2-x,(1-pos.y)*H/2-y);
    if(d<nearest){nearest=d;choice=p}
  }
  accuse(choice);
}
function hideDish(){
  if(mom.phase!==1||spect||me.hp<=0)return;
  me.hiddenDish=!me.hiddenDish;
  if(online)pub(true);
}
$('innocent').onclick=hideDish;
function ballot(now){
  const list=options(),signature=list.map(p=>p.id).join(',');
  const canVote=!spect&&me.hp>0;
  if(mom.signature!==signature){
    mom.signature=signature;$('suspects').replaceChildren();
    list.forEach((p,i)=>{
      const btn=document.createElement('button'),votes=document.createElement('small');
      btn.textContent=(i+1)+' · '+p.name;btn.append(votes);btn.disabled=!canVote;
      btn.onclick=()=>accuse(p);$('suspects').append(btn);
    });
  }
  list.forEach((p,i)=>{
    const btn=$('suspects').children[i];
    btn.setAttribute('aria-pressed',String(me.vote===p.id));
    const total=live().filter(q=>q.vote===p.id).length;
    btn.lastChild.textContent=total+(total===1?' vote':' votes');
  });
  const mine=live().filter(p=>p.vote===me.id).length;
  $('seconds').textContent=Math.max(0,Math.ceil((mom.t+5000-now)/1000))+'s';
  $('innocent').hidden=!canVote;
  $('innocent').setAttribute('aria-pressed',String(!!me.hiddenDish));
  $('innocent').textContent=(me.hiddenDish?'Dish hidden':'Hide dish')+(desktop?' · C':'');
  $('voteHint').textContent=canVote?(desktop?'Aim + click or press a number':'Tap a name to vote')+' · '+mine+' against you · You can change your vote':'Watching the vote';
}
function startMom(){
  if(mom.phase)return;
  const now=performance.now();
  Object.assign(mom,{phase:1,t:now,signature:null,result:null,shots:0,slip:0});
  charging=smear=null;shieldUntil=shieldCd=0;bufferedBlock=false;
  pops=[];for(const pr of projs)scene.remove(pr.m);projs=[];
  for(const p of players){
    p.vote=null;p.hiddenDish=false;p.windup=0;p.voteAt=now+rnd(550,3400);
    if(p===me||p.bot)p.vx=p.vz=0;
  }
  $('trial').hidden=false;ballot(now);
  momMesh.visible=true;scene.add(momMesh);momMesh.position.set(DOOR.x-.65,0,DOOR.z);
  say(momP,'WHO BROKE MY PLATES?!');
  for(let i=0;i<5;i++)setTimeout(()=>tone(150-i*12,.18,'sawtooth',.045),i*60);
  buzz([40,40,40]);
}
function deliverVerdict(result,now){
  if(mom.phase!==1)return;
  Object.assign(mom,{phase:2,t:now,result,route:[],repath:0,shots:0});
  $('trial').hidden=true;
  const names=live().filter(p=>result.ids.includes(p.id)).map(p=>p===me?'You':p.name);
  $('verdict').textContent=result.reason+' · '+names.join(', ')+(result.twice?' · DOUBLE SLIPPER!':'');
  $('verdict').hidden=false;addFeed($('verdict').textContent,true);
  for(const p of others())if(p.bot)p.next=Math.max(p.next,now+1800);
  say(momP,'I KEPT THE RECEIPT!');
  tone(270,.4,'triangle',.22);
}
function momHide(){
  scene.remove(momMesh);doorPivot.rotation.y=0;$('trial').hidden=$('verdict').hidden=true;
}
function momThrowAt(target){
  const hand=momMesh.position.clone();hand.y=1.5;
  launch('mom','slipper',hand,aimVel(hand,target,'slipper'));
  projs[projs.length-1].tg=target.id;mom.armT=performance.now();
}
function momTick(now,dt){
  $('anger').value=mom.anger;$('heat').textContent=mom.anger+'%';
  $('temper').hidden=!VOTING||mode!=='play'||(mom.seq>=VOTE_LIMIT&&!mom.phase);
  if(VOTING&&!mom.phase&&mom.seq<VOTE_LIMIT&&isHost()&&!endAt&&live().length>=2&&(now>=mom.next||mom.anger>=100)){
    mom.seq=Math.max(mom.seq,mom.lastSeen)+1;mom.lastSeen=mom.seq;startMom();if(online)pub(true);
  }
  if(!mom.phase)return;
  const age=now-mom.t,u=momMesh.userData,a=momMesh.position;
  doorPivot.rotation.y=-1.55;
  let speed=0;
  if(mom.phase===1){
    for(const p of live()){
      if(!p.bot||now<p.voteAt)continue;
      const candidates=live().filter(q=>q!==p);
      p.vote=pickLine(candidates)?.id;p.voteAt=Infinity;p.hiddenDish=Math.random()<.45;
      say(p,pickLine(excused));
    }
    ballot(now);
    if(isHost()&&age>=5000){
      const result=tally(live(),mom.culprit,Math.random()<.25,mom.evidence);
      result.twice=result.twice||mom.anger>=100;
      deliverVerdict(result,now);if(online)pub(true);
    }
  }else{
    $('verdict').hidden=age>2000;
    const targets=live().filter(p=>mom.result.ids.includes(p.id));
    const target=targets[0];
    if(target&&!fallen(mom,now)){
      if(now>mom.repath){mom.route=routeTo(a,target);mom.repath=now+400}
      if(mom.route.length&&Math.hypot(mom.route[0].x-a.x,mom.route[0].z-a.z)<.15)mom.route.shift();
      const goal=mom.route[0]||target,dx=goal.x-a.x,dz=goal.z-a.z,d=Math.hypot(dx,dz)||1;
      momMesh.rotation.y=Math.atan2(-dx,-dz);
      if(Math.hypot(target.x-a.x,target.z-a.z)>1.3){
        speed=4.8;const step=Math.min(d,speed*dt);a.x+=dx/d*step;a.z+=dz/d*step;collide(a);
      }
      if(mom.shots<(mom.result.twice?2:1)&&age>2500+mom.shots*1250){
        for(const p of targets)momThrowAt(p);mom.shots++;
      }
    }
    if(age>5400){
      mom.phase=0;mom.anger=0;mom.result=mom.culprit=mom.evidence=null;
      mom.next=now+35000;momHide();if(online)pub(true);return;
    }
  }
  Family.pose(u.model,dt,now,{speed,look:Math.sin(now/500)*.5,shout:true,release:clamp(1-(now-(mom.armT||0))/420,0,1)});
  u.model.bones['arm-1'].rotation.z=-.9;
  fallPose(mom,momMesh,now);
  if(u.bubble.visible&&now>(momP.sayUntil||0))u.bubble.visible=false;
}
const traps=[],incidents=[],trapShapes={},trapKinds=['peel','soap','bucket'];
let eventNo=0,lastEvent=0,chairRequest=0,requestedChair=-1;
const fallen=(p,now)=>p.slip>now;
function resetChaos(){
  for(const t of traps)scene.remove(t.mesh);
  traps.length=incidents.length=0;eventNo=lastEvent=chairRequest=0;requestedChair=-1;
  for(const p of [me,mom,chase,...remote.values()]){
    Object.assign(p,{slip:0,slide:0,vote:null,hiddenDish:false,chairSeq:0});
  }
  for(const c of chairs){c.until=0;c.g.position.set(c.x,0,c.z);c.g.rotation.z=0}
  Object.assign(mom,{anger:0,result:null,evidence:null,culprit:null,seq:0,lastSeen:0});
  $('temper').hidden=$('pull').hidden=true;
}
function makeTrap(k){
  if(!trapShapes[k]){
    const g=new T.Group();
    if(k==='peel'){
      g.add(dishMesh('peel'));g.scale.setScalar(2.1);
    }else{
      const mat=new T.MeshBasicMaterial({color:k==='bucket'?'#38afff':'#6ffbd9',transparent:true,opacity:.58});
      const pool=new T.Mesh(new T.CircleGeometry(1,36),mat);
      pool.rotation.x=-Math.PI/2;g.add(pool);
      for(let i=0;i<14;i++){
        const a=i*2.4,r=.42+.033*i;
        blob(g,'#cbfaff',Math.cos(a)*r,.015,Math.sin(a)*r,.048,.013,.041);
      }
    }
    trapShapes[k]=g;
  }
  return trapShapes[k].clone();
}
function placeTrap(k,x,z,id,now,life){
  const mesh=makeTrap(k);mesh.position.set(x,.033,z);scene.add(mesh);
  traps.push({k,x,z,id,mesh,end:now+life});
}
function spill(pr){
  if(!isHost())return;
  const spot={x:pr.p.x,z:pr.p.z};collide(spot);
  if(traps.length>=12)scene.remove(traps.shift().mesh);
  placeTrap(pr.k,spot.x,spot.z,++eventNo,performance.now(),pr.k==='peel'?22000:12500);
  if(online)pub(true);
}
function fallAmount(p,now){
  const left=(p.slip||0)-now;
  return clamp(Math.min(left/450,(1500-left)/290),0,1);
}
function fallPose(p,mesh,now){
  const f=fallAmount(p,now);
  mesh.rotation.x=f*1.38;mesh.position.y=f*.15;
  if(f>0){
    const bones=mesh.userData.model.bones;
    for(const s of [-1,1]){
      bones['arm'+s].rotation.z=s*f*1.65;
      bones['arm'+s].rotation.x=f*Math.sin(now*.023+s);
      bones['thigh'+s].rotation.x+=f*(.65+s*.22);
    }
  }
}
function accident(p,now){
  const player=p===me;
  const k=player?pocket||(hasTeapot?'teapot':now>=cdUntil[dish]?dish:null):p.carry||(p.teapot?'teapot':'plate');
  if(player){charging=null;shieldUntil=0;bufferedBlock=false;pop('WHOOPS!','#ffdc56');buzz(65)}
  else{p.windup=0;p.next=now+1950;say(p,'I meant to do that!')}
  if(!k)return;
  const o=new T.Vector3(p.x,1.3,p.z),v=fwd(p.yaw+rnd(-.9,.9)).multiplyScalar(rnd(5,9));
  v.y=rnd(2,4.7);
  if(player){
    if(pocket)pocket=null;else if(hasTeapot)hasTeapot=false;else cdUntil[dish]=now+D(k).cd;
    stats.thrown++;sendDish(k,o,v);
  }else{
    if(p.carry)p.carry=null;else p.teapot=false;
    launch(p.id,k,o,v);
  }
}
function applyIncident([id,who,k,index],now){
  lastEvent=id;
  if(index>=0&&chairs[index])chairs[index].until=now+1650;
  const p=who==='grandma'?chase:who==='mom'?mom:players.find(p=>p.id===who);
  if(!p)return;
  const liquid=k==='bucket'||k==='soap';
  p.slide=now+(liquid?(k==='soap'?2600:1550):520);
  if(!liquid)p.slip=now+1500;
  if(p===mom||p===chase){
    p.slip=now+1500;
    if(p===chase){chase.swing=0;chase.next=now+1950}
    pop(p===mom?'MOM DOWN!':'GRANDMA DOWN!','#ffde59');
  }else{
    const dir=Math.hypot(p.vx,p.vz)>.3?Math.atan2(p.vx,p.vz):p.yaw+Math.PI;
    p.dx=Math.sin(dir);p.dz=Math.cos(dir);
    if(!liquid&&(p===me||p.bot))accident(p,now);
    if(liquid&&p===me)pop('NO BRAKES!','#71f8fa');
  }
  tone(480,.12,'triangle',.08);tone(165,.38,'sine',.14);
  addFeed((p===me?'You':p===mom?'Mom':p===chase?'Grandma':p.name)+(k==='chair'?' lost a chair!':liquid?' went sliding!':' slipped on a peel!'));
}
function trip(who,k,index=-1){
  const entry=[++eventNo,who,k,index];incidents.push(entry);
  if(incidents.length>6)incidents.shift();
  applyIncident(entry,performance.now());if(online)pub(true);
}
function slide(p,now,dt){
  if(!(p.slide>now||fallen(p,now)))return false;
  const speed=clamp((p.slide-now)/500,0,1)*4.1;
  p.vx=p.dx*speed;p.vz=p.dz*speed;p.x+=p.vx*dt;p.z+=p.vz*dt;collide(p);
  if(p===me&&online)pub();
  return true;
}
function chairTarget(actor,index,now){
  const c=chairs[index];
  if(!c||!actor||actor.hp<=0||fallen(actor,now)||now<c.until||Math.hypot(actor.x-c.x,actor.z-c.z)>1.95)return;
  return live().find(p=>p!==actor&&p.cr&&!fallen(p,now)&&Math.hypot(p.x-c.x,p.z-c.z)<1.25);
}
function pullChair(){
  if(mom.phase===1||spect||mode!=='play')return;
  const now=performance.now(),i=chairs.findIndex((c,j)=>chairTarget(me,j,now));
  if(i<0)return;
  if(isHost())trip(chairTarget(me,i,now).id,'chair',i);
  else{requestedChair=i;chairRequest++;pub(true)}
}
$('pull').onclick=pullChair;
function hazardTick(now){
  const canPull=me.hp>0&&!spect&&mom.phase!==1&&chairs.some((c,j)=>chairTarget(me,j,now));
  $('pull').hidden=!canPull;
  if(canPull)$('pull').textContent=desktop?'R · Pull chair':'Pull chair';
  for(const c of chairs){
    const f=clamp(Math.min((c.until-now)/500,(now-c.until+1650)/200),0,1);
    c.g.position.x=c.x+.57*f*Math.cos(c.ry);c.g.position.z=c.z-.57*f*Math.sin(c.ry);c.g.rotation.z=-f*.36;
  }
  if(!isHost()||mom.phase===1)return;
  const actors=live().map(p=>[p,p,p.id]);
  if(chase.stage==='pursue'||chase.stage==='return')actors.unshift([chase,granny.position,'grandma']);
  if(mom.phase===2)actors.unshift([mom,momMesh.position,'mom']);
  for(let i=traps.length-1;i>=0;i--){
    const t=traps[i];
    const victim=actors.find(([p,a])=>!(p.slide>now||fallen(p,now))&&Math.hypot(t.x-a.x,t.z-a.z)<(t.k==='peel'?.49:1.04));
    if(!victim&&now<t.end)continue;
    scene.remove(t.mesh);traps.splice(i,1);
    if(victim)trip(victim[2],t.k);else if(online)pub(true);
  }
}
function showPick(){pkup.on=true;pickMesh.visible=true;pickMesh.position.set(pkup.x,.35,pkup.z);pop("GRANDMA'S TEAPOT!",'#ffcc55')}
function claimPick(who){if(!pkup.on)return;pkup.on=false;pickMesh.visible=false;pkup.claimed.add(pkup.id);
  if(who===me){hasTeapot=true;myGp=pkup.id;pop('TEAPOT GET! 35 DMG','#ffcc55');if(ac){tone(880,.1,'triangle',.1);setTimeout(()=>tone(1320,.15,'triangle',.1),100)}if(online)pub(true)}
  else{who.teapot=true;who.next=Math.min(who.next,performance.now()+800);say(who,'Mine now!')}
  if(isHost())pkup.next=performance.now()+rnd(16000,24000)}
function pickTick(now){
  if(mode!=='play')return;
  if(pkup.on){pickMesh.rotation.y=now/600;pickMesh.position.y=.35+Math.sin(now/300)*.06}
  if(!isHost())return;
  if(pkup.on&&pkup.claimed.has(pkup.id)){pkup.on=false;pickMesh.visible=false;pkup.next=now+rnd(16000,24000)}
  if(!pkup.on&&now>pkup.next&&!endAt){const sp=freeSpot();pkup.id++;pkup.x=sp.x;pkup.z=sp.z;showPick();if(online)pub(true)}
}

$('loading').remove();

let last=performance.now();
function loop(now){let dt=Math.min(.05,(now-last)/1000);last=now;if(now<slowUntil)dt*=.28;if(mode==='play'){update(dt,now);renderer.render(scene,cam);drawFx(now)}requestAnimationFrame(loop)}
requestAnimationFrame(loop);
}
