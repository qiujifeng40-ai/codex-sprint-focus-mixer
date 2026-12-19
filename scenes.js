// Artwork-relative coordinates keep each effect attached to its prop after cover cropping.
const views = [
  {id:'study', name:'雨夜书房', symbol:'rain', mix:[65,16,22,0,0,0,0,0,0,25]},
  {id:'tea', name:'京都茶室', symbol:'tea', mix:[26,0,0,52,0,15,0,0,18,0]},
  {id:'train', name:'午夜列车', symbol:'train', mix:[0,0,0,0,0,0,61,12,0,32]},
  {id:'sea', name:'海边灯塔', symbol:'sea', mix:[0,0,0,19,63,12,0,0,0,0]}
];

const scenery = (()=>{
  const canvas=document.getElementById('weather');
  const c=canvas.getContext('2d');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const portrait=matchMedia('(max-aspect-ratio: 4/5)');
  const {sin,cos,PI,random:rand,max,min,abs}=Math;
  const clamp=n=>min(1,max(0,n));
  const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
  const seeds=seq(400,()=>[rand(),rand(),rand(),rand()]);
  let W,H,dpr,now=0,dt=0,last=0,current=0,previous=-1,changed=0,pending=0;
  let flash=-10,flashPower=0,levels=views[0].mix.map(n=>n/100),target=levels.slice();
  let rain=[],drops=[],steam=[],windTime=0,railTime=0,tide=0;
  const imgs=[document.getElementById('study')];
  const boxes=[];
  const newDrop=(y=rand())=>({x:rand(),y,s:rand(),v:0,age:rand()*8,h:0,drift:rand()*6.28});
  const bead=document.createElement('canvas');
  bead.width=32;bead.height=40;
  {
    const ctx=bead.getContext('2d');
    ctx.translate(16,20);
    ctx.scale(1,1.28);
    const g=ctx.createRadialGradient(-2,1,2,0,0,15);
    g.addColorStop(0,'#0b264922');g.addColorStop(.74,'#00142a85');g.addColorStop(.94,'#1c3e5a99');g.addColorStop(1,'#cee4ed38');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,15,0,PI*2);ctx.fill();
    ctx.lineCap='round';ctx.lineWidth=2.4;
    ctx.strokeStyle='#e2f8ffdb';ctx.beginPath();ctx.arc(0,0,11,3.74,4.83);ctx.stroke();
    ctx.strokeStyle='#9bcff4a6';ctx.lineWidth=3.5;ctx.beginPath();ctx.arc(0,1,10,.8,2.3);ctx.stroke();
    ctx.fillStyle='#fff7ca';ctx.beginPath();ctx.arc(4,9,2.6,0,PI*2);ctx.fill();
  }

  function box(i) {
    const image=imgs[i];
    const scale=max(W/(image.naturalWidth||W),H/(image.naturalHeight||H));
    const w=(image.naturalWidth||W)*scale,h=(image.naturalHeight||H)*scale;
    boxes[i]={w,h,x:(W-w)/2,y:(H-h)/2,tall:portrait.matches};
  }
  function resize() {
    W=canvas.clientWidth;H=canvas.clientHeight;
    dpr=min(devicePixelRatio||1,2.5,Math.sqrt(3600000/max(1,W*H)));
    canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);
    c.setTransform(dpr,0,0,dpr,0,0);
    c.lineCap='round';
    imgs.forEach((_,i)=>box(i));
    rain=seq(720,()=>({x:rand(),y:rand(),s:rand()}));
    drops=seq(240,()=>newDrop());
    steam=seq(84,i=>({p:i/84,f:rand(),phase:rand()*6.28}));
  }
  imgs[0].addEventListener('load',()=>box(0));
  views.slice(1).forEach(({id},n)=>{
    const p=document.createElement('picture');
    p.innerHTML='<img alt="" id="'+id+'" fetchpriority="low">';
    const image=p.querySelector('img');
    imgs.push(image);
    image.onload=()=>box(n+1);
    canvas.before(p);
  });
  // Select one orientation after the viewport meta has taken effect, including on reload.
  function loadArt() {
    imgs.forEach(el=>el.src='assets/'+el.id+(portrait.matches?'-tall':'')+'.avif');
  }
  loadArt();
  portrait.addEventListener('change',loadArt);
  resize();
  window.addEventListener('resize',resize);
  new ResizeObserver(resize).observe(canvas);
  function go(i) {
    pending=i;
    const show=()=>{
      if(i!==pending || i===current) return;
      previous=current;current=i;changed=now;
      imgs.forEach((el,n)=>el.parentElement.classList.toggle('visible',n===i));
      box(i);
    };
    if(imgs[i].complete) show(); else imgs[i].decode().then(show,show);
  }

  function glow(x,y,r,color,power) {
    c.save();c.globalAlpha*=clamp(power);
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,'transparent');
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore();
  }

  function mist(x,y,h) {
    c.save();c.translate(x,y);
    const a=c.globalAlpha;
    c.fillStyle='#fff2d6';
    for(const m of steam){
      m.p=(m.p+dt*(.16+m.f*.047))%1;
      const p=m.p;
      const sway=sin(p*8-now*1.35+m.f)*(.04+p*.095)+p*p*(.11+levels[3]*.26);
      c.globalAlpha=a*.028*sin(p*PI);
      c.beginPath();
      c.ellipse(h*(sway+.056*cos(m.phase)), -p*h, h*(.023+p*.075),h*.06,sin(m.phase+p*3),0,PI*2);
      c.fill();
    }
    c.restore();
  }

  function shower(x,y,w,h,strength,glass) {
    if(strength<.006) return;
    const factor=min(1.35,max(.65,W/1030));
    const count=min(rain.length,Math.round((50+460*strength)*factor));
    c.save();
    c.translate(x,y);
    c.globalAlpha*=min(1,strength*5);
    for(let level=0;level<3;level++){
      c.strokeStyle=['#d2ebff25','#cae5ff45','#e0efff52'][level];
      c.lineWidth=[.48,.72,1][level];
      c.beginPath();
      for(let i=level;i<count;i+=3){
        const r=rain[i],s=.54+r.s*.65,len=s*(9+level*8);
        r.y+=dt*s*(.58+.24*level);
        const angle=.065+levels[3]*.34+.02*sin(now*.55);
        r.x-=dt*s*angle*h/w;
        if(r.y>1.07) {r.y=-.02;r.x=rand();}
        if(r.x<-.05) r.x=1.03;
        c.moveTo(r.x*w,r.y*h);c.lineTo(r.x*w+len*angle,r.y*h-len);
      }
      c.stroke();
    }
    if(glass){
      const n=min(drops.length,Math.ceil((16+147*strength)*factor)), size=min(1.36,max(.87,H/844));
      for(let i=0;i<n;i++){
        const d=drops[i];
        d.age+=dt;
        if(d.age>5.4+d.s*6 && d.v===0) d.v=(.022+rand()*.062)*(1+strength);
        const r=(.61+d.s*d.s*2.45)*size;
        if(d.v){
          d.y+=d.v*dt;
          d.x+=sin(now*3+d.drift)*d.v*dt*.046;
          d.h=min(68,d.h+d.v*dt*h);
          d.v=min(.22,d.v+dt*.004);
          // Surface tension: a moving bead sweeps up nearby smaller beads.
          for(let j=0;j<n;j++){
            const nearby=drops[j];
            if(j!==i && abs(nearby.x-d.x)*w<r*1.3 && abs(nearby.y-d.y)*h<r*1.9){
              d.s=min(1.32,Math.sqrt(d.s*d.s+.6*nearby.s*nearby.s));
              d.v=min(.24,d.v+.017);
              drops[j]=newDrop();
            }
          }
          if(d.y>1.1){drops[i]=newDrop(rand()*.27);continue;}
          const tx=d.x*w,ty=d.y*h;
          c.beginPath();c.moveTo(tx-r*.2,ty);
          c.quadraticCurveTo(tx+sin(d.drift)*1.6,ty-d.h/2,tx-.6,ty-d.h);
          c.lineWidth=r*.7;c.strokeStyle='#b2d5ef26';c.stroke();
          c.lineWidth=.55;c.strokeStyle='#eef9ff3d';c.stroke();
        }
        const dy=r*(d.v?1.64:1.23);
        c.drawImage(bead,d.x*w-r,d.y*h-dy,2*r,2*dy);
      }
    }
    c.restore();
  }

  function study({w,h,tall:t}) {
    const lx=w*(t?.29:.265),ly=h*(t?.542:.427);
    const [left,right,top,bottom]=t?[.019,.992,0,.636]:[.194,.89,.048,.656];
    c.save();
    c.beginPath();c.rect(w*left,h*top,w*(right-left),h*(bottom-top));c.clip();
    // Keep rain behind the lamp, pot and sleeping cat.
    const mask=t?[[0,0],[.83,0],[.81,.28],[.96,.34],[1,.5],[.86,.55],[.7,.65],[0,.65],[0,.58],[.11,.64],[.2,.64],[.09,.53],[.19,.47],[.18,.55],[.19,.57],[.43,.522],[.4,.493],[.32,.47],[.25,.42],[.18,.424],[.04,.525],[0,.525]]:
      [[.19,.04],[.77,.04],[.84,.17],[.87,.2],[.87,.48],[.82,.58],[.74,.58],[.65,.65],[.19,.65],[.19,.48],[.34,.414],[.32,.356],[.28,.31],[.25,.232],[.217,.246],[.19,.31]];
    c.beginPath();mask.forEach(([x,y],i)=>c[i?'lineTo':'moveTo'](x*w,y*h));c.closePath();c.clip();
    shower(left*w,top*h,(right-left)*w,(bottom-top)*h,levels[0],true);
    const bx=w*(t?.67:.662),by=h*(t?.345:.421);
    glow(bx,by,12,'#ff5f67',.35+.35*cos(now*2.6));
    c.restore();
    const breath=.19+.046*sin(now*1.83)+.022*sin(now*3.21)+levels[2]*.11;
    glow(lx,ly,h*.215,'#ffbb4b',breath);
    glow(lx,ly,h*.077,'#fff3b7',breath+.04);
    glow(w*.32,h*.76,h*.32,'#ffae46',breath*.41);
    mist(w*(t?.38:.319),h*(t?.658:.67),h*.124);
  }

  function bamboo(x,y,length,dir,phase) {
    const swing=(.018+.085*levels[3])*sin(windTime*.96+phase);
    c.save();c.translate(x,y);c.scale(dir*length,length);c.rotate(swing);
    c.strokeStyle='#264636bd';c.lineWidth=.007;
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(.34,-.15,.86,.26);c.stroke();
    for(let k=0;k<11;k++){
      const u=.13+.074*k;
      c.save();c.translate(.68*u+.18*u*u,-.30*u+.56*u*u);
      c.rotate((k%2?.97:-.1)+u*.41+sin(windTime*1.7+k)*(.03+levels[3]*.1));
      const l=.17+sin(k*3.7)*.056;
      c.fillStyle=k%3?'#264f39de':'#366143e8';
      c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(l*.71,-.035,l*1.28,.068);c.quadraticCurveTo(l*.79,.027,0,0);c.fill();
      c.strokeStyle='#b8cf8269';c.lineWidth=.003;c.beginPath();c.moveTo(0,0);c.lineTo(l*.95,.034);c.stroke();
      c.restore();
    }
    c.restore();
  }
  function tea({w,h,tall:t}){
    c.save();
    const top=t?.058:.066,bottom=t?.646:.723;
    c.beginPath();c.rect(w*.107,h*top,w*.79,h*(bottom-top));c.clip();
    bamboo(w*.092,h*(t?.097:.09),w*(t?.31:.225),1,0);
    bamboo(w*.914,h*(t?.152:.099),w*(t?.215:.278),-1,2.4);
    shower(w*.1,h*top,w*.8,h*(bottom-top),levels[0],false);
    for(let i=0;i<8+levels[3]*19;i++){
      const [a,b,f,d]=seeds[i],z=(b+windTime*(.039+d*.035))%1;
      const x=(a+z*.36+sin(windTime*.83+f*6)*.066)%1;
      c.save();c.translate(x*w,h*(.08+z*.57));c.rotate(8*z+sin(now+d*7));
      c.fillStyle=i%6?'#c7d77992':'#e28544d9';c.beginPath();c.ellipse(0,0,2+f*4,.7+f,0,0,PI*2);c.fill();c.restore();
    }
    if(levels[0]>.02){
      for(let j=0;j<6+levels[0]*11;j++){
        const [a,b]=seeds[j+95],z=(now*(.39+.46*a)+b)%1;
        const x=w*(.132+a*.746),y=h*(top+min(1,z*z*2)*(bottom-top));
        if(z<.707){
          c.strokeStyle='#f5fcffe5';c.lineWidth=1;
          c.beginPath();c.moveTo(x,y);c.lineTo(x,y-3-z*15);c.stroke();
        }else{
          const r=28*(z-.707);
          c.strokeStyle='#e5edcba1';c.lineWidth=.73;
          c.beginPath();c.ellipse(x,y-r,r*1.9+1,r*.51+.1,0,0,2*PI);c.stroke();
        }
      }
    }
    c.restore();
    glow(w*(t?.774:.747),h*(t?.438:.451),h*.1,'#ffd57b',.25+.065*sin(now*1.9));
    mist(w*(t?.392:.431),h*(t?.69:.784),h*.16);
  }

  function train({w,h,tall:t}){
    const x=w*(t?.049:.105),y=h*(t?.111:.096),width=w*(t?.913:.791),height=h*(t?.483:.565);
    c.save();c.beginPath();
    c.roundRect(x,y,width,height,h*(t?.057:.102));c.clip();
    c.translate(x,y);
    const speed=railTime*max(220,W*.46);
    // Rolling foreground silhouettes and bands of reflected city light.
    for(let i=0;i<44;i++){
      const [a,b,f,d]=seeds[i], lane=i%3;
      const px=width-((speed*(.31+lane*.32)+a*width*1.6)%(width*1.6));
      const py=height*(.81+b*.16),len=width*(.03+f*.19);
      if(i%6===0){
        const shadow=c.createLinearGradient(px,0,px+len,0);
        shadow.addColorStop(0,'#08132900');shadow.addColorStop(.27,'#07132b75');
        shadow.addColorStop(.68,'#0d112569');shadow.addColorStop(1,'#0b112500');
        c.fillStyle=shadow;
        c.beginPath();c.ellipse(px+len*.5,py+height*.11,len*.63,height*.14,-.07,0,PI*2);c.fill();
      } else {
        const g=c.createLinearGradient(px,0,px+len,0);
        g.addColorStop(0,'transparent');
        g.addColorStop(.28,['#ffbd7eaa','#ff879f88','#b7ccff85','#fff2b3a8'][i%4]);
        g.addColorStop(1,'transparent');c.fillStyle=g;
        c.fillRect(px,py,len,1+3*d);
      }
    }
    const pole=width*1.3-speed*1.44%(width*1.8);
    const streak=c.createLinearGradient(pole,0,pole+width*.053,0);
    streak.addColorStop(0,'#0c152900');streak.addColorStop(.3,'#060d205e');
    streak.addColorStop(.54,'#17203a66');streak.addColorStop(1,'#14193100');
    c.fillStyle=streak;c.fillRect(pole,0,width*.053,height);
    const u=railTime%25;
    if(u>18 && u<23.5){
      const opacity=min(1,(u-18)*2.3,(23.5-u)*2.1);
      c.save();c.globalAlpha*=opacity;c.fillStyle='#06091bf2';c.fillRect(0,0,width,height);
      for(let j=0;j<5;j++){
        const px=width-(speed*2.3+j*width*.26)%(width*1.3);
        glow(px,height*.63,height*.23,'#ff9d4a',.28);
        c.fillStyle='#ffe9ada1';c.fillRect(px,height*.62,width*.07,4);
        c.fillStyle='#ffa86022';c.fillRect(px,height*.68,width*.06,height*.19);
      }
      c.restore();
    }
    shower(0,0,width,height,levels[0],false);
    c.restore();
    const sway=sin(railTime*3.4)*.006+sin(railTime*1.2)*.009;
    for(const lamp of t?[.154]:[.084,.918]){
      glow((lamp+sway)*w,(t?.127:.145)*h,h*.19,'#ffb948',.235+.042*sin(railTime*5));
      glow((lamp+(lamp>.5?-.063:.063)+sway)*w,h*.2,h*.09,'#ffb761',.12);
    }
    if(t) mist(w*.34,h*.647,h*.095);
  }

  function sea({w,h,tall:t}){
    const horizon=t?.626:.644;
    for(let j=0;j<154;j++){
      const [a,b,d,f]=seeds[j];
      const x=a*w,y=b*h*.525,r=(.35+d*.97)*(.65+.35*sin(now*(1+f*1.5)+a*90));
      c.fillStyle='#fff8dada';c.beginPath();c.arc(x,y,r,0,PI*2);c.fill();
      if(j%16===0)glow(x,y,r*6,'#ddf6ff',r*.3);
    }
    const lx=w*(t?.716:.712),ly=h*(t?.493:.397);
    const turn=now*.354+2.86, range=cos(turn)*w*.85, breadth=h*(.079+.042*sin(turn));
    const v=ly+h*(.063+.13*sin(turn));
    if(abs(range)>4){
      c.save();c.globalAlpha*=min(1,abs(cos(turn))*3);
      const g=c.createLinearGradient(lx,ly,lx+range,v);
      g.addColorStop(0,'#ffe4a67d');g.addColorStop(.52,'#ffefb82a');g.addColorStop(1,'#ffe6ab00');
      c.fillStyle=g;c.beginPath();c.moveTo(lx,ly-3);c.lineTo(lx+range,v-breadth);
      c.lineTo(lx+range,v+breadth);c.lineTo(lx,ly+3);c.fill();c.restore();
    }
    glow(lx,ly,h*(.084+.1*max(0,sin(turn))),'#ffdf87',.42+.23*sin(turn));
    const energy=levels[4], horizonY=h*horizon;
    // Successive wave fronts, perspective falloff and broken foam highlights.
    c.save();
    c.beginPath();
    const coast=t?[[0,horizon],[.52,horizon],[.45,.69],[.24,.735],[.41,.78],[.74,.85],[.22,.93],[0,.87]]:
    [[0,horizon],[.62,horizon],[.54,.727],[.45,.772],[.65,.822],[.72,.99],[.28,.99],[0,.81]];
    coast.forEach(([x,y],i)=>c[i?'lineTo':'moveTo'](x*w,y*h));c.closePath();c.clip();
    for(let j=0;j<15;j++){
      const z=j/15;
      const y=horizonY+h*.36*z*z;
      const amp=(.3+z*z*13)*(.28+energy);
      const wave=x=>y+amp*(sin(x*.017+tide+j*8)+.38*sin(x*.048-tide*1.43+j*9)+.19*cos(x*.097+tide*1.32));
      c.beginPath();c.moveTo(0,wave(0));
      for(let x=4;x<=w*.75;x+=5)c.lineTo(x,wave(x));
      c.strokeStyle=j%3?'#83cef537':'#bfddeb54';c.lineWidth=.28+z*.62;
      c.setLineDash([8+j*.9,7+z*14,3+j*.32,12+j*1.2]);
      c.lineDashOffset=tide*(4+z*5)+j*17;c.stroke();c.setLineDash([]);
      c.lineTo(w*.75,y+amp*2.8);c.lineTo(0,y+amp*2.8);c.closePath();
      const g=c.createLinearGradient(0,y-amp,0,y+amp*2);
      g.addColorStop(0,'#2c8fd885');g.addColorStop(.55,'#0832624a');g.addColorStop(1,'#03143100');c.fillStyle=g;c.fill();
    }
    for(let i=0;i<136;i++){
      const [a,b,f]=seeds[i+33], phase=sin(tide*1.72+f*9);
      const py=horizonY+h*.33*b*b+phase*b*6;
      const px=(t?.395:.51)*w+(a-.5)*w*(.06+b*.26)+phase*7;
      const size=(.9+b*5)*(1+.8*phase);
      c.fillStyle=i%4===0?'#ffe3a392':'#ffbc69a6';
      c.beginPath();c.ellipse(px,py,size,.29+b*.77,.042*sin(f*39),0,2*PI);c.fill();
    }
    c.restore();
    shower(0,0,w,h,levels[0],false);
  }

  const painters=[study,tea,train,sea];
  function paint(i,alpha){
    if(alpha<=.001) return;
    const b=boxes[i];
    c.save();c.translate(b.x,b.y);c.globalAlpha=alpha;
    painters[i](b);
    c.restore();
  }
  function frame(ms) {
    requestAnimationFrame(frame);
    if(document.hidden || (reduced.matches && ms-last<160)) return;
    dt=min(.06,(ms-last)/1000);last=ms;
    now+=dt;
    for(let j=0;j<10;j++) levels[j]+=(target[j]-levels[j])*min(1,dt*6);
    windTime+=dt*(.39+levels[3]*1.91);
    railTime+=dt*(.57+levels[6]*.8);
    tide+=dt*(.53+levels[4]*1.52);
    c.clearRect(0,0,W,H);
    const p=previous===-1||reduced.matches?1:clamp((now-changed)/.78);
    if(p<1)paint(previous,1-p);
    paint(current,p);
    const since=now-flash;
    if(since<1.1 && !reduced.matches){
      c.save();
      c.globalAlpha=(.095+.22*flashPower)*Math.exp(-since*4)*(.85+.15*cos(since*26));
      c.fillStyle='#d1e4ff';c.fillRect(0,0,W,H);c.restore();
    }
  }
  requestAnimationFrame(frame);
  return {
    go,
    adjust(values){target=values.map(n=>n/100);},
    lightning(vol){flash=now;flashPower=vol;},
    touch(x,y){
      if(current!==0 || !levels[0])return;
      const b=boxes[0],l=b.tall?.019:.194,top=b.tall?0:.048;
      const px=((x-b.x)/b.w-l)/((b.tall?.992:.89)-l);
      const py=((y-b.y)/b.h-top)/((b.tall?.636:.656)-top);
      if(px>0&&px<1&&py>0&&py<1){
        drops[Math.floor(rand()*10)]={x:px,y:py,s:1.24,v:.12,age:2,h:0,drift:rand()*PI};
      }
    }
  };
})();
