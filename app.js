'use strict';
const $=id=>document.getElementById(id);
const all=q=>[...document.querySelectorAll(q)];
const body=document.body;
const sound=new Soundscape(scenery.lightning);
const channels=[
  ['细雨打窗','rain'],['远方闷雷','thunder'],['壁炉柴火噼啪','fire'],
  ['山林微风','wind'],['海浪拍岸','sea'],['深夜虫鸣','bug'],['列车铁轨节奏','train'],
  ['咖啡馆轻语底噪','tea'],['颂钵禅音','bowl'],['Lo-fi 暖电钢和弦','keys']
];
const presets=[
  {name:'深度工作',symbol:'chart',mix:[56,0,18,0,0,0,0,22,0,35]},
  {name:'雨夜助眠',symbol:'moon',mix:[74,25,0,20,0,18,0,0,0,0]},
  {name:'读书喝茶',symbol:'book',mix:[28,0,32,37,0,0,0,21,0,16]},
  {name:'放空冥想',symbol:'lotus',mix:[0,0,0,27,55,0,0,0,34,0]}
];
const store={
  get(key,fallback){
    try{return JSON.parse(localStorage.getItem('quiet.'+key))??fallback;}catch{return fallback;}
  },
  set(key,value){
    try{localStorage.setItem('quiet.'+key,JSON.stringify(value));return true;}
    catch{return false;}
  }
};
function node(tag,attrs={},text){
  const el=document.createElement(tag);
  for(const key in attrs)el.setAttribute(key,attrs[key]);
  if(text!==undefined)el.textContent=text;
  return el;
}
function label(btn,text){btn.setAttribute('aria-label',text);btn.title=text;}
let noticeJob;
function notice(text){
  const el=$('notice');
  el.textContent=text;
  el.classList.add('show');
  el.showPopover?.();
  clearTimeout(noticeJob);
  noticeJob=setTimeout(()=>{el.hidePopover?.();el.classList.remove('show');},2400);
}
function ask(question,detail,action,callback){
  $('question').textContent=question;
  $('detail').textContent=detail;
  $('proceed').textContent=action;
  $('proceed').onclick=()=>{$('confirm').close();callback();};
  $('confirm').showModal();
}
function closeVolume(){
  $('volumeBox').hidden=true;
  $('volumeBtn').setAttribute('aria-expanded','false');
}
all('[data-close]').forEach(btn=>btn.onclick=()=>btn.closest('dialog').close());
all('dialog').forEach(panel=>{
  panel.addEventListener('click',e=>{
    if(e.target!==panel)return;
    const r=panel.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close();
  });
  const bar=panel.querySelector('.bar');
  if(!bar)return;
  let origin;
  bar.addEventListener('pointerdown',e=>{
    if(e.target.closest('button'))return;
    origin=e.clientY;bar.setPointerCapture(e.pointerId);
  });
  bar.addEventListener('pointerup',e=>{
    if(origin!==undefined&&e.clientY-origin>55)panel.close();
    origin=undefined;
  });
  bar.addEventListener('pointercancel',()=>origin=undefined);
});
const validMix=m=>Array.isArray(m)&&m.length===10&&m.every(n=>Number.isFinite(n)&&n>=0&&n<=100);
const sceneMix=views.map(({id,mix})=>{
  const saved=store.get(id,null);
  return saved&&validMix(saved.values)&&Array.isArray(saved.on)&&saved.on.length===10?saved:
    {values:mix.slice(),on:mix.map(Boolean)};
});
let custom=store.get('saved',[]);
custom=Array.isArray(custom)?custom.filter(p=>typeof p.name==='string'&&validMix(p.mix)):[];
let scene=0,mode='scene',playing=false,muted=false;
let volume=Math.min(100,Math.max(1,Number(store.get('volume',68))||68));
const mix=()=>sceneMix[scene];
const audible=()=>mix().values.map((v,i)=>mix().on[i]?v:0);
const same=(a,b)=>a.every((v,i)=>v===b[i]);

function paintRange(el,v){
  el.value=v;el.style.setProperty('--pct',v+'%');el.setAttribute('aria-valuetext',v+'%');
}
function updateVolume(){
  const value=muted?0:volume;
  sound.setMaster(value);
  ['mute','mixMute','volumeBtn'].forEach(id=>{
    $(id).innerHTML=icon(muted?'mute':'speaker');
    if(id!=='volumeBtn')label($(id),muted?'取消静音':'静音');
  });
  paintRange($('volume'),value);
  paintRange($('mixVolume'),value);
  $('volValue').textContent=value+'%';
  store.set('volume',volume);
}
function paintPlayback(){
  all('[data-play]').forEach(btn=>{
    btn.innerHTML=icon(playing?'pause':'play');
    label(btn,playing?'暂停环境音':'播放环境音');
    btn.setAttribute('aria-pressed',playing);
  });
  body.classList.toggle('is-playing',playing);
  $('playing').textContent=playing?'暂停混音':'播放混音';
}
function unlock(){
  try{
    sound.unlock().catch(audioProblem);
  }catch{audioProblem();}
}
function audioProblem(){
  playing=false;sound.play(false);paintPlayback();
  notice('声音未能开启，请轻点播放重试');
}
function playback(on){
  if(on&&!audible().some(Boolean)){
    notice('请先开启一条音轨');
    if(!$('mixer').open)openMixer();
    return;
  }
  playing=on;
  if(on)unlock();
  sound.play(playing);
  paintPlayback();
}
all('[data-play]').forEach(btn=>btn.onclick=()=>{
  if(!playing&&muted){muted=false;updateVolume();}
  playback(!playing);
});
$('volumeBtn').onclick=()=>{
  $('volumeBox').hidden=!$('volumeBox').hidden;
  $('volumeBtn').setAttribute('aria-expanded',!$('volumeBox').hidden);
};
document.addEventListener('pointerdown',e=>{
  if(!e.target.closest('#volumeBox,#volumeBtn'))closeVolume();
});
['volume','mixVolume'].forEach(id=>{
  $(id).oninput=e=>{
    const v=Number(e.target.value);muted=v===0;
    if(v)volume=v;
    updateVolume();
  };
});
['mute','mixMute'].forEach(id=>$(id).onclick=()=>{muted=!muted;updateVolume();});

const strips=channels.map(([name,key],i)=>{
  const el=node('div',{class:'channel'});
  const slider=node('input',{type:'range',id:'track-'+key,min:0,max:100,step:1});
  const out=node('output',{for:slider.id});
  const toggle=node('button',{role:'switch','aria-label':name});
  const art=node('i');art.innerHTML=icon(key);
  const title=node('label',{for:slider.id},name);
  el.append(art,title,slider,out,toggle);
  $('channels').append(el);
  slider.oninput=()=>{
    const value=Number(slider.value);
    mix().values[i]=value;mix().on[i]=!!value;
    changeMix(value>0);
  };
  toggle.onclick=()=>{
    const m=mix();
    m.on[i]=!m.on[i];
    if(!m.values[i])m.values[i]=40;
    changeMix(m.on[i]);
  };
  art.onclick=()=>toggle.click();
  return {el,slider,out,toggle};
});
function changeMix(listen=false){
  const m=mix(),values=audible();
  store.set(views[scene].id,m);
  strips.forEach(({el,slider,out,toggle},i)=>{
    el.classList.toggle('on',m.on[i]);
    paintRange(slider,m.values[i]);
    out.textContent=m.values[i]+'%';
    toggle.setAttribute('aria-checked',m.on[i]);
  });
  all('#presets button').forEach((el,i)=>el.setAttribute('aria-pressed',same(presets[i].mix,values)));
  all('#saved div').forEach((el,i)=>{
    const active=same(custom[i].mix,values);
    el.classList.toggle('chosen',active);
    el.firstChild.setAttribute('aria-pressed',active);
  });
  sound.mix(values);scenery.adjust(values);
  $('save').disabled=!values.some(Boolean);
  if(!values.some(Boolean)&&playing) playback(false);
  else if(listen&&!playing)playback(true);
}
function useMix(preset){
  sceneMix[scene]={values:preset.mix.slice(),on:preset.mix.map(Boolean)};
  changeMix(true);
}
presets.forEach(preset=>{
  const btn=node('button');btn.innerHTML=icon(preset.symbol);
  btn.append(node('span',{},preset.name));
  btn.onclick=()=>useMix(preset);
  $('presets').append(btn);
});
function showSaved(){
  $('saved').replaceChildren();
  custom.forEach((preset,i)=>{
    const chip=node('div'),choose=node('button',{},preset.name);
    choose.onclick=()=>useMix(preset);
    const remove=node('button',{'aria-label':'删除混音「'+preset.name+'」'});
    remove.innerHTML=icon('close');
    remove.onclick=()=>ask('删除混音？','将从本机移除「'+preset.name+'」。','删除',()=>{
      custom.splice(i,1);store.set('saved',custom);
      showSaved();changeMix();
    });
    chip.append(choose,remove);$('saved').append(chip);
  });
}
$('save').onclick=()=>{
  $('mixName').value='';$('confirmSave').textContent='保存';
  $('saveBox').showModal();$('mixName').focus();
};
$('mixName').oninput=()=>{
  $('confirmSave').textContent=custom.some(p=>p.name===$('mixName').value.trim())?'覆盖保存':'保存';
};
$('saveForm').onsubmit=e=>{
  e.preventDefault();
  const name=$('mixName').value.trim();
  if(!name){$('mixName').focus();return;}
  const entry={name,mix:audible()};
  custom=[entry,...custom.filter(p=>p.name!==name)];
  const ok=store.set('saved',custom);
  showSaved();changeMix();
  $('saveBox').close();
  $('mixScroll').scrollTop=0;
  notice(ok?'混音已保存':'本机存储不可用，混音仅在本次有效');
};
function openMixer(){
  closeVolume();
  $('mixer').showModal();
  $('mixScroll').scrollTop=0;
  markTab('mixer');
}
$('mixer').onclose=()=>markTab(mode);
views.forEach((view,i)=>{
  const dot=node('button',{'aria-label':'切换到'+view.name});
  dot.onclick=()=>selectScene(i);
  $('dots').append(dot);
  const tile=node('button');
  tile.append(node('img',{alt:'','data-src':'assets/'+view.id+'.avif'}),node('span',{},view.name));
  tile.insertAdjacentHTML('beforeend',icon('check'));
  tile.onclick=()=>{$('views').close();selectScene(i);};
  $('gallery').append(tile);
});
function selectScene(i){
  scene=(i+views.length)%views.length;
  const view=views[scene];
  body.dataset.scene=view.id;
  $('title').textContent=view.name;
  $('sceneIcon').innerHTML=icon(view.symbol);
  ['#dots','#gallery'].forEach(selector=>all(selector+' button').forEach((e,j)=>e.setAttribute('aria-current',j===scene)));
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    for(const el of [$('title'),$('sceneIcon')])el.animate([{opacity:.24,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],{duration:440,easing:'ease-out'});
  }
  scenery.go(scene);
  changeMix();
}
$('prev').onclick=()=>selectScene(scene-1);
$('next').onclick=()=>selectScene(scene+1);
const wave=[4,7,5,11,8,17,11,7,16,27,15,10,22,32,16,9,17,8];
all('.waveform').forEach(el=>wave.forEach((n,i)=>{
  const bar=node('b');
  bar.style.cssText='--height:'+n+'px;--speed:'+(.45+.27*Math.sin(i*17))+'s;--delay:-'+i*.19+'s';
  el.append(bar);
}));
let touch;
const main=document.querySelector('main');
main.onpointerdown=e=>{
  if(mode!=='scene'||e.target.closest('button'))return;
  touch={x:e.clientX,y:e.clientY};
};
main.onpointercancel=()=>touch=null;
main.onpointerup=e=>{
  if(!touch)return;
  const dx=e.clientX-touch.x,dy=e.clientY-touch.y;
  touch=null;
  if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.4)selectScene(scene+(dx>0?-1:1));
  else if(Math.abs(dx)<10)scenery.touch(e.clientX,e.clientY);
};
function restore(){
  body.classList.remove('immersive');
  $('restore').hidden=true;
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  $('expand').focus({preventScroll:true});
}
$('expand').onclick=()=>{
  if(mode!=='scene')setMode('scene');
  body.classList.add('immersive');
  $('restore').hidden=false;
  $('restore').focus({preventScroll:true});
  document.documentElement.requestFullscreen?.().catch(()=>{});
};
$('restore').onclick=restore;
document.addEventListener('fullscreenchange',()=>{
  if(!document.fullscreenElement)restore();
});

function markTab(tab){
  all('nav button').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.tab===tab));
}
function setMode(next){
  closeVolume();
  mode=next;body.dataset.mode=mode;
  $('home').hidden=mode!=='scene';
  $('focus').hidden=mode!=='focus';
  $('breathing').hidden=mode!=='breathing';
  if(mode==='breathing')beginBreath();
  if(mode==='focus')updateStats();
  markTab(next);
}
all('nav button').forEach(btn=>btn.onclick=()=>{
  const tab=btn.dataset.tab;
  if(tab==='mixer'){openMixer();return;}
  if(tab==='scene'&&mode==='scene'){
    all('#gallery img').forEach(img=>{if(!img.src)img.src=img.dataset.src;});
    $('views').showModal();
  }else if(mode!==tab)setMode(tab);
});

// Use a wall-clock deadline so throttled and hidden tabs never lose elapsed time.
const pad=n=>String(n).padStart(2,'0');
const formatTime=ms=>{
  const sec=Math.max(0,Math.ceil(ms/1000));
  return pad(Math.floor(sec/60))+':'+pad(sec%60);
};
function todayKey(date){
  const d=new Date(date);
  return 'log.'+[d.getFullYear(),d.getMonth()+1,d.getDate()].join('-');
}
let day,records=[];
function updateStats(){
  const key=todayKey(Date.now());
  if(day!==key){day=key;records=store.get(day,[]);}
  if(!Array.isArray(records))records=[];
  const minutes=records.reduce((sum,row)=>sum+row.minutes,0);
  $('minutes').textContent=minutes+' 分钟';
  $('count').textContent=records.length+' 次';
  if(!timer.end)$('summary').textContent=$('minutes').textContent;
  $('totals').replaceChildren();
  for(const [value,title] of [[minutes+' 分钟','专注时长'],[records.length+' 次','完成次数']]){
    const el=node('div');el.append(node('b',{},value),title);$('totals').append(el);
  }
  $('sessions').replaceChildren();
  if(!records.length)$('sessions').append(node('p',{},'完成一次专注后，这里会留下记录。'));
  for(const rec of records){
    const row=node('div'),date=new Date(rec.end);
    row.append(node('span',{},pad(date.getHours())+':'+pad(date.getMinutes())),node('b',{},rec.label),rec.minutes+' 分钟');
    $('sessions').append(row);
  }
}
function showStats(){updateStats();$('stats').showModal();}
$('today').onclick=showStats;
$('report').onclick=showStats;
$('toFocus').onclick=()=>{$('stats').close();setMode('focus');};
let timer=store.get('timer',null);
if(!timer||![15,25,45].includes(timer.length)||!Number.isFinite(timer.left))
  timer={length:25,left:25*60000,end:0,started:false};
$('label').value=store.get('label','');
function fitLabel(){
  const n=Array.from($('label').value).reduce((a,ch)=>a+(ch.charCodeAt(0)>255?1:.6),0);
  $('label').style.width=Math.max(6.3,n+.6)+'em';
  store.set('label',$('label').value);
}
$('label').oninput=fitLabel;
fitLabel();
function resetTimer(length=timer.length){
  timer={length,left:length*60000,end:0,started:false};
  updateTimer();
}
function updateTimer(){
  store.set('timer',timer);
  body.classList.toggle('ticking',!!timer.end);
  const title=timer.end?'暂停专注':timer.started?'继续专注':'开始专注';
  $('startFocus').innerHTML=icon(timer.end?'pause':'play')+title;
  $('timerStatus').textContent=timer.end?'专注中':timer.started?'已暂停':'准备专注';
  all('[data-length]').forEach(btn=>btn.setAttribute('aria-pressed',+btn.dataset.length===timer.length));
  if(!timer.end)$('summary').textContent=$('minutes').textContent;
  drawTimer();
}
function endTimer(){
  const key=todayKey(timer.end);
  const list=store.get(key,day===key?records:[]);
  const entry={end:timer.end,label:$('label').value.trim()||'专注',minutes:timer.length};
  if(!list.some(item=>item.end===entry.end)){
    list.unshift(entry);store.set(key,list);
    if(key===day)records=list;
    sound.chime();
    notice('完成了 '+timer.length+' 分钟专注，休息一下吧');
  }
  resetTimer();
  updateStats();
}
function drawTimer(){
  const left=timer.end?timer.end-Date.now():timer.left;
  if(timer.end&&left<=0){endTimer();return;}
  const progress=Math.max(0,Math.min(1,1-left/(timer.length*60000)));
  $('progress').style.strokeDashoffset=progress;
  $('head').style.transform='rotate('+(-360*progress)+'deg)';
  const text=formatTime(left);
  if($('time').textContent!==text)$('time').textContent=text;
  if(timer.end&&$('summary').textContent!==text)$('summary').textContent=text;
}
$('startFocus').onclick=()=>{
  if(timer.end){
    timer.left=timer.end-Date.now();
    if(timer.left<=0){endTimer();return;}
    timer.end=0;
  }else{
    unlock();
    timer.started=true;timer.end=Date.now()+timer.left;
  }
  updateTimer();
};
function requestLength(n){
  if(timer.started)ask('重置专注钟？','本轮进度会清零，已完成的记录会保留。','重置',()=>resetTimer(n));
  else resetTimer(n);
}
$('reset').onclick=()=>requestLength(timer.length);
all('[data-length]').forEach(btn=>btn.onclick=()=>{
  if(+btn.dataset.length!==timer.length)requestLength(+btn.dataset.length);
});
function checkClock(){
  if(timer.end)drawTimer();
  if(day!==todayKey(Date.now()))updateStats();
}
document.addEventListener('visibilitychange',checkClock);
window.addEventListener('storage',e=>{
  if(e.key===day){day=null;updateStats();}
});
setInterval(checkClock,500);

let breathStart=0,breathOffset=0,breathPaused=false;
function beginBreath(){
  breathStart=performance.now();breathOffset=0;breathPaused=false;
  updateBreath();
}
function updateBreath(){
  $('hold').innerHTML=icon(breathPaused?'play':'pause')+(breathPaused?'继续引导':'暂停引导');
  drawBreath();
}
function drawBreath(){
  const ms=breathOffset+(breathPaused?0:performance.now()-breathStart);
  const t=(ms/1000)%19;
  const phase=t<4?0:t<11?1:2;
  const name=['吸气','屏住','呼气'][phase];
  const count=String(Math.ceil([4,11,19][phase]-t));
  if($('breathing').dataset.phase!==name){
    $('breathing').dataset.phase=name;
    $('phase').textContent=name;
    all('#steps span').forEach((el,i)=>el.classList.toggle('now',phase===i));
  }
  if($('seconds').textContent!==count)$('seconds').textContent=count;
  const k=phase===0?t/4:phase===1?1:(19-t)/8;
  const scale=.59+.41*(.5-.5*Math.cos(Math.PI*k));
  $('halo').style.transform='scale('+scale+')';
}
$('hold').onclick=()=>{
  if(breathPaused)breathStart=performance.now();
  else breathOffset+=performance.now()-breathStart;
  breathPaused=!breathPaused;updateBreath();
};
$('restart').onclick=beginBreath;
function frame(){
  if(mode==='breathing'&&!breathPaused)drawBreath();
  else if(mode==='focus'&&timer.end)drawTimer();
  requestAnimationFrame(frame);
}
document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||e.target.tagName==='INPUT'||e.repeat)return;
  if(!$('restore').hidden){if(e.key==='Escape'||e.key===' ')restore();return;}
  if(e.key==='Escape'){
    if(!$('volumeBox').hidden)closeVolume();
    else setMode('scene');
  }
  if(e.code==='Space'&&e.target===body){
    e.preventDefault();
    $(mode==='focus'?'startFocus':mode==='breathing'?'hold':'play').click();
  }
  if(mode==='scene'&&['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();selectScene(scene+(e.key==='ArrowLeft'?-1:1));
  }
});
showSaved();
updateVolume();
paintPlayback();
updateStats();
updateTimer();
selectScene(0);
requestAnimationFrame(frame);
