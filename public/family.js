// Family models. Profiles are in millimetres, facing down the negative Z axis.
const Family=(()=>{
  const T=THREE, cloth=new T.MeshStandardMaterial({vertexColors:true,roughness:.72});
  const sides=[-1,1], templates=new Map();
  const cast={
    dot:   [1.01,1.00,0xd78c59,0x52241a,0x107674,0x182b48],
    bo:    [1.06,1.19,0xad5d37,0x231613,0x326999,0x253049],
    sal:   [.98,.99,0xe29d6e,0xdad7ca,0xab591c,0x533929],
    mom:   [1.02,.97,0xa85331,0x2a1816,0x754184,0x25324d],
    gran:  [.925,1.13,0xe9a475,0xe8e5de,0xc52932,0x73223b],
    diner: [1.03,1.02,0xc87b55,0x37231f,0x993235,0x27374b]
  };
  function joint(parent,name,x=0,y=0,z=0){
    const j=new T.Group();j.name=name;j.position.set(x,y,z);parent.add(j);return j;
  }
  function shape(j,geo,c,x=0,y=0,z=0){
    const m=new T.Mesh(geo,cloth);m.userData.paint=c;m.position.set(x,y,z);j.add(m);return m;
  }
  const sphere=new T.SphereGeometry(1,16,12);
  function oval(j,c,x,y,z,w,h,d,tilt=0){
    const m=shape(j,sphere,c,x,y,z);m.scale.set(w,h,d);m.rotation.z=tilt;return m;
  }
  function line(j,c,r,pts){
    const path=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)));
    shape(j,new T.TubeGeometry(path,12,r,7,false),c);
  }
  // Each cross section specifies height, half-width, depth and forward offset.
  function loft(j,c,sections){
    const v=[],idx=[],N=28;
    sections.forEach(([y,w,d,z=0],row)=>{
      for(let i=0;i<N;i++){
        const a=i*Math.PI*2/N;v.push(w*Math.sin(a),y,z-d*Math.cos(a));
        if(row){
          const n=row*N+i,m=row*N+(i+1)%N;
          idx.push(n-N,n,m,m,m-N,n-N);
        }
      }
    });
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
    geo.setIndex(idx);geo.computeVertexNormals();shape(j,geo,c);
  }
  // Bake each rigid joint once. All instances share its geometry and material.
  function bake(j){
    const v=[],n=[],rgb=[],idx=[];
    for(const child of [...j.children]){
      if(!child.isMesh){bake(child);continue}
      child.updateMatrix();
      const geo=child.geometry.clone().applyMatrix4(child.matrix);
      const color=new T.Color(child.userData.paint),offset=v.length/3;
      for(const i of geo.index.array)idx.push(offset+i);
      v.push(...geo.attributes.position.array);n.push(...geo.attributes.normal.array);
      for(let i=0;i<geo.attributes.position.count;i++)rgb.push(color.r,color.g,color.b);
      j.remove(child);geo.dispose();
    }
    if(!v.length)return;
    const geo=new T.BufferGeometry();
    for(const [key,data] of Object.entries({position:v,normal:n,color:rgb}))
      geo.setAttribute(key,new T.Float32BufferAttribute(data,3));
    geo.setIndex(idx);
    const m=new T.Mesh(geo,cloth);m.castShadow=true;m.receiveShadow=true;j.add(m);
  }
  function sculpt(role){
    const [height,width,skin,hair,shirt,pants]=cast[role];
    const gran=role==='gran',sal=role==='sal',bo=role==='bo',dot=role==='dot',mom=role==='mom';
    const woman=gran||dot||mom,elder=gran||sal,cream=0xffecd0,ink=0x24191a,gold=0xf2aa3e;
    const rig=new T.Group();rig.scale.setScalar(height*.001);
    const hips=joint(rig,'pelvis',0,895),body=joint(hips,'chest'),head=joint(body,'face',0,703,-18);
    const size=bo?1.13:gran?1.12:1;
    head.scale.set(size,1,size);
    // Jaw, cheeks, temples and crown.
    loft(head,skin,[[-132,1,1,-41],[-126,42,49,-35],[-109,76,80,-20],[-76,96,98,-6],
      [-38,111,113,0],[4,114,117,6],[51,114,115,10],[89,102,104,11],[120,70,78,12],[139,1,1,13]]);
    const eyes=joint(head,'eyes',0,1,-2),jaw=joint(head,'mouth',0,-76,-108);
    oval(jaw,0x632725,0,0,0,38,10,7);
    oval(jaw,0xfff4e3,0,3,-4,30,5,4);
    line(head,woman?0xa64c46:0xa95840,3,[[-26,-84,-103],[0,-89,-107],[26,-84,-103]]);
    oval(head,skin,0,-20,-108,16,39,20);
    if(gran){
      oval(head,skin,0,-103,-29,81,46,74);
      for(const s of sides)oval(head,skin,s*65,-48,-61,43,40,37);
    }
    oval(head,elder?0xd68361:skin,0,-36,-126,bo?28:21,17,21);
    for(const s of sides){
      oval(head,skin,s*112,-20,1,20,35,18,s*.13);
      oval(head,0xb9694e,s*119,-18,-12,9,20,6);
      if(woman)oval(head,gold,s*117,-51,-7,8,11,8);
      const eye=joint(eyes,'eye'+s,s*44,0,-100);
      eye.rotation.y=-s*.32;
      oval(eye,0xfff6e8,0,0,0,29,20,13);
      oval(eye,bo?0x473225:0x42625b,-s*3,-1,-11,13,15,5);
      oval(eye,0x190f0c,-s*3,-1,-15,8,10,3);
      oval(eye,0xffffff,-s*3-4,5,-18,3.8,3.8,2);
      line(eye,ink,woman?3.5:2,[[-28,4,-2],[-12,18,-6],[8,19,-6],[28,6,-3]]);
      const brow=joint(head,'brow'+s,s*45,32,-99);
      line(brow,elder?0x685044:hair,bo?9:6,[[-s*27,-3,-12],[s*4,7,-4],[s*31,0,15]]);
      if(gran||sal||dot){
        const frame=gran?ink:dot?0x66162d:0x634833;
        const ring=shape(head,new T.TorusGeometry(38,gran?5:3.5,8,32),frame,s*46,-2,-128);
        ring.rotation.y=-s*.12;ring.scale.y=sal?.72:.97;
        line(head,frame,3,[[s*83,2,-123],[s*109,9,-66],[s*117,3,2]]);
        line(head,frame,3.4,[[0,4,-133],[s*6,3,-133],[s*11,0,-132]]);
      }
      if(bo||sal){
        oval(head,hair,s*30,-61,-111,36,17,15,-s*.28);
        oval(head,hair,s*101,4,-27,11,46,24,-s*.08);
      }
    }
    if(sal){
      oval(head,hair,0,-115,-65,65,28,37);
      for(const s of sides)oval(head,hair,s*97,43,33,27,64,69);
      line(head,0xb97354,1.6,[[-44,66,-92],[0,62,-104],[44,66,-92]]);
    }else{
      oval(head,hair,0,59,48,124,99,102);
      oval(head,hair,0,107,0,117,62,107);
      for(const s of sides)oval(head,hair,s*99,57,1,23,61,65,s*.16);
      if(gran||mom){
        oval(head,hair,0,163,75,78,68,76);
        for(let i=-2;i<=2;i++)oval(head,hair,i*22,161,80,34,72-Math.abs(i)*6,72);
        for(const s of sides)oval(head,hair,s*53,99,-61,71,38,52,-s*.39);
        if(mom)oval(head,shirt,0,131,75,80,15,72);
      }else if(dot){
        for(let i=0;i<14;i++){
          const a=i*.449;
          oval(head,i%3?hair:0x67341d,111*Math.sin(a),95+16*Math.cos(i*4),20+84*Math.cos(a),42,53,45);
          if(Math.cos(a)>-.55)oval(head,hair,108*Math.sin(a),8,32+92*Math.cos(a),44,83,45);
        }
      }else{
        oval(head,hair,-23,108,-64,97,46,59,.24);
        oval(head,hair,66,103,-55,52,36,57,-.44);
      }
    }

    const coat=joint(body,'coat');coat.scale.x=width;
    oval(hips,pants,0,0,0,183*width,112,129);
    loft(body,skin,[[490,87,68],[527,71,63],[561,57,55],[628,59,61],[650,68,65]]);
    const belly=bo?190:gran?213:123;
    if(gran){
      oval(hips,pants,0,-10,8,262,145,192);
      loft(coat,shirt,[[-98,1,1],[-84,210,164],[-42,237,192],[22,244,208,-6],
        [93,242,216,-16],[151,234,213,-20],[212,222,195,-18],[266,217,180,-14],
        [328,222,188,-15],[375,220,181,-13],[430,214,150,-4],[471,199,124],
        [502,152,105],[523,101,88],[535,1,1]]);
      loft(coat,cream,[[194,227,204,-18],[215,224,198,-18],[232,222,194,-16]]);
    }else{
    loft(coat,shirt,[[-36,1,1],[-32,181,125],[5,193,139],[68,185,belly],[148,bo?202:172,belly,-9],
      [218,woman?155:183,belly*.88,-10],[320,182,137,-10],[389,196,141,-8],
      [454,207,118],[485,186,101],[518,95,76],[527,1,1]]);
    loft(coat,shirt,[[0,183,130],[14,194,145],[29,193,belly*.5+75],[39,187,belly*.5+73]]);
    }
    if(gran||mom){
      // Cloth curves around the waist and flares over the thighs.
      const bib=0xffecd4;
      const rows=gran?[[-212,213,268],[-194,212,265],[-96,206,251],[22,201,239],
        [93,197,245],[151,192,246],[194,187,234],[232,171,221],[240,121,217],
        [266,121,210],[328,120,216],[375,119,208],[408,115,186]]:
        [[-184,181,212],[-171,180,210],[-96,173,196],[20,163,175],
        [100,153,belly+29],[160,148,belly+25],[186,145,belly+23],
        [202,104,belly+20],[290,104,164],[350,106,163],[402,111,160],[410,110,159]];
      const grid=new T.PlaneGeometry(1,1,20,rows.length-1);
      const pos=grid.attributes.position;
      rows.forEach(([y,w,d],i)=>{
        for(let k=0;k<=20;k++){
          const x=k/10-1;
          pos.setXYZ(21*i+k,x*w,y,-d+x*x*w*.34+(y<100?3*Math.cos(12*x):0));
        }
      });
      grid.computeVertexNormals();shape(coat,grid,bib);
      for(const s of sides){
        line(coat,bib,11,gran?[[s*103,400,-160],[s*106,452,-127],[s*98,493,-92],[s*74,525,-54]]:
          [[s*99,401,-125],[s*102,453,-111],[s*94,499,-73],[s*75,519,-39]]);
        oval(coat,gold,s*96,394,gran?-174:-136,8,8,6);
        oval(coat,shirt,s*13,329,gran?-218:-167,14,23,4,-s*.59);
      }
      if(gran){
        for(const [y,w,d] of [[-194,212,265],[194,187,234]]){
          line(coat,shirt,5,Array.from({length:21},(_,i)=>{
            const x=i/10-1;
            return [x*w,y,-d+x*x*w*.34+(y<0?3*Math.cos(12*x):0)-3];
          }));
        }
      }else{
      line(coat,shirt,5,[[-170,-166,-152],[0,-166,-218],[170,-166,-152]]);
      line(coat,shirt,5,[[-134,164,-belly+12],[0,164,-belly-30],[134,164,-belly+12]]);
      }
    }else{
      const rim=sal?cream:shirt;
      for(const s of sides){
        line(coat,rim,15,[[s*58,531,-32],[s*97,502,-77],[s*62,435,-126],[0,397,-152]]);
        if(sal)line(coat,0x552f1e,15,[[s*130,26,-100],[s*118,218,-101],[s*122,375,-119],[s*141,492,-66]]);
      }
      for(const [y,z] of [[397,-153],[331,-150],[265,-(belly*.44+79)],[192,-(belly*.96+9)]])
        oval(coat,cream,0,y,z,8,8,6);
      if(dot)for(let i=-5;i<=5;i++)oval(coat,cream,i*20,401+i*i*3,-152+i*i*2,10,10,10);
      if(sal)for(const s of sides)oval(coat,0x862337,s*27,462,-127,34,22,17,s*.22);
    }
    for(const s of sides){
      const leg=joint(hips,'thigh'+s,s*(gran?104:95)*width,0);
      const shin=joint(leg,'knee'+s,0,-410),foot=joint(shin,'ankle'+s,0,-405);
      loft(leg,pants,[[-466,1,1],[-449,52,55],[-395,69,71],[-295,76,80],[-148,88,102,5],[-40,96,109,7],[30,83,99],[77,1,1]]);
      loft(shin,pants,[[-397,1,1],[-385,58,65],[-354,59,64],[-331,55,59],[-220,61,72,8],[-142,68,82,12],[-52,67,73],[5,64,69],[44,1,1]]);
      loft(foot,ink,[[-79,1,1,-51],[-78,65,136,-51],[-59,66,139,-51],[-45,61,133,-50],[-44,1,1]]);
      loft(foot,woman?shirt:0x593629,[[-59,64,135,-51],[-30,65,132,-51],[-9,60,107,-35],[26,57,76,-4],[42,50,59],[43,1,1]]);
      for(let i=0;i<3;i++)line(foot,cream,3,[[-32,13-i*10,-80-i*20],[0,21-i*10,-80-i*20],[32,13-i*10,-80-i*20]]);
      const arm=joint(body,'arm'+s,s*(gran?218:194)*width,428),elbow=joint(arm,'elbow'+s,0,-295),hand=joint(elbow,'hand'+s,0,-262);
      if(gran){
        // Widen the limbs without changing bone lengths or the grip on the pan.
        leg.scale.set(1.23,1,1.17);
        foot.scale.set(.88,1,.86);
        arm.scale.set(1.21,1,1.16);
        hand.scale.set(.88,1,.89);
      }
      loft(arm,shirt,[[-341,1,1],[-309,54,55],[-250,59,65],[-135,70,73],[-50,76,81],[8,74,76],[39,63,69],[62,42,49],[72,1,1]]);
      loft(elbow,skin,[[-285,1,1],[-258,34,36],[-222,35,39],[-120,48,53],[-54,53,56],[8,44,49],[35,1,1]]);
      loft(elbow,shirt,[[-102,50,56],[-92,63,64],[-74,62,68],[-64,58,65],[-15,60,64],[19,53,56],[45,1,1]]);
      if(dot||mom)loft(elbow,gold,[[-242,39,42],[-231,40,44],[-225,38,41]]);
      oval(hand,skin,0,-42,0,34,62,47);
      for(let i=0;i<4;i++)oval(hand,skin,-s*8,-95+Math.abs(i-1)*5,-33+i*21,19,40,12,-s*.26);
      oval(hand,skin,-s*23,-44,-35,19,42,18,-s*.47);
    }
    bake(rig);return rig;
  }
  function create(role){
    if(!templates.has(role))templates.set(role,sculpt(role));
    const rig=templates.get(role).clone(),bones={};
    rig.traverse(m=>{if(m.name)bones[m.name]=m});
    return {rig,bones,role,phase:0,duck:0};
  }
  // Alternate a planted foot with a moving foot, solving the two leg lengths
  // for each ankle target. Yaw is handled by the player root.
  function pose(model,dt,now,{speed=0,side=0,forward=1,crouch=false,load=0,release=0,hurt=0,pan=0,shout=false,look=0}={}){
    const b=model.bones,walk=Math.min(1,speed/1.3),run=Math.min(1,Math.max(0,(speed-2)/2.3));
    model.phase+=dt*(6.4+speed*2.35)*walk;
    model.duck+=(Number(crouch)-model.duck)*(1-Math.exp(-14*dt));
    const offset=model.role.charCodeAt(0)*133;
    const t=model.phase,c=model.duck,breath=Math.sin((now+offset)*.0032),sway=walk*Math.sin(t);
    // Let the pelvis settle when a long stride would pull both feet off the floor.
    const extension=(202+run*107)*walk*Math.abs(Math.cos(t))+52*(1-walk)+24;
    const drop=Math.max(20+Math.abs(sway)*(31+run*35),819-Math.sqrt(814**2-extension**2))+c*398;
    b.pelvis.position.set(sway*17,895-drop+breath*3,c*100);
    b.chest.rotation.set(-.04-run*.24-c*.44+hurt*.35,-sway*.12+load*.45-release*.43,-side*.11);
    b.face.rotation.set(.02+run*.2+c*.26-hurt*.52,look+sway*.09-load*.25+release*.23,-hurt*.2);
    b.eyes.scale.y=(now+offset)%3620<105?.08:1-hurt*.62;
    b.mouth.scale.y=shout?1.8+Math.sin(now*.026)*.55:1+hurt*1.6;
    for(const s of sides){
      b['brow'+s].rotation.z=s*(.11+.35*load+.28*pan-.44*hurt);
      const cycle=t+(s<0?Math.PI:0);
      const reach=-(202+run*107)*walk*Math.cos(cycle)*(1-c*.52)+s*52*(1-walk);
      const lift=Math.max(0,Math.sin(cycle))*(91+run*115)*walk;
      const y=815-drop+breath*3-lift,z=reach*forward+c*100,x=reach*side;
      const len=Math.min(814.99,Math.hypot(y,z,x));
      const knee=Math.acos((len*len-410*410-405*405)/(2*410*405));
      const thigh=Math.atan2(z,y)+Math.atan2(405*Math.sin(knee),410+405*Math.cos(knee));
      const roll=Math.atan2(x+s*24,y);
      b['thigh'+s].rotation.set(thigh,0,roll,'ZXY');
      b['knee'+s].rotation.x=-knee;
      b['ankle'+s].rotation.set(knee-thigh,-s*.09,-roll);
      const a=b['arm'+s],e=b['elbow'+s];
      a.rotation.set(-.19+Math.cos(cycle)*walk*.54+c*.26+hurt*.66,0,s*(.145+.11*run+hurt*.52));
      e.rotation.x=.52+run*.86+walk*.29+s*.09+breath*.044;
      if(s===1){
        a.rotation.x+=release*1.43-load*.43;
        a.rotation.z+=load*1.33;
        e.rotation.x+=load*1.23-release*.27;
        if(model.role==='gran'){
          a.rotation.set(.66+pan*1.55,0,.24);
          e.rotation.x=.84-.44*pan;
        }
      }
    }
  }
  // The strike runs from a loaded shoulder through the elbow to the wrist.
  // The same transforms drive the visible pan and its collision sweep.
  function panPose(model,dt,now,speed,turn,look,wind,cut,settle,bounce){
    const b=model.bones;
    const ready=wind*(1-settle),strike=cut*(1-settle);
    const run=Math.min(speed/3.5,1);
    // At full stride each foot travels about 54 cm during its stance.
    const stride=.925*(.404+.214*Math.max(0,(speed-2)/2.3));
    const phase=model.phase;
    pose(model,dt,now,{speed,look,pan:ready,shout:ready>.5});
    model.phase=phase+Math.PI*speed*dt/stride;
    const beat=Math.sin(phase);
    b.chest.rotation.x=-.09-.14*run+.19*ready-.37*strike+.12*bounce;
    b.chest.rotation.y=-.14*run*beat-.48*ready+.78*strike;
    b.pelvis.position.x+=beat*16*run;
    b.chest.rotation.z=-turn*.11-.08*ready+.15*strike-.045*beat*run;
    b.face.rotation.x=-b.chest.rotation.x*.74+.05;
    b.face.rotation.y=look-b.chest.rotation.y*.8;
    b.face.rotation.z=-b.chest.rotation.z*.7;
    b.pelvis.position.y-=26*ready+34*strike;
    b.pelvis.position.z+=47*ready-88*strike;
    b.arm1.rotation.set(.33+run*.2+beat*.16*run+1.54*ready-.13*strike+.14*bounce,
      -.12*ready,.25+.54*ready-.85*strike);
    b.elbow1.rotation.x=.85+.25*run+.64*ready-1.20*strike+.27*bounce;
    b.hand1.rotation.x=.28+.13*ready-.27*strike+.12*bounce;
    b['arm-1'].rotation.z=-.2-.34*ready-.35*strike;
    b['arm-1'].rotation.x+=.66*ready-1.03*strike;
    b['elbow-1'].rotation.x+=.29*ready;
  }
  return {create,pose,panPose};
})();
