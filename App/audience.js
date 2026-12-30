(() => {
 'use strict';
 const stage=document.getElementById('audienceStage'),status=document.getElementById('audienceStatus');
 let hideTimer,observer,observedDocument,scheduled=false,vibeSignature='',vibeUntil=0;
 const roomCard = document.getElementById('audienceRoomCard');
 const roomQr = document.getElementById('audienceRoomQr');
 const roomCode = document.getElementById('audienceRoomCode');
 const mirrors=new WeakMap(),videoSources=new WeakMap();
 const allowed=['#player','#fsQueueOverlay','#rankingTicker','#topInfoBox','#djFooter','#screensaver','#publicScoreDisplay','#reactionContainer','.applause-overlay','.voice-playback-overlay'];
 const frame=document.createElement('div');frame.id='playerContainer';frame.className='is-native-fullscreen';stage.prepend(frame);frame.append(roomCard);
 function showToolbar(){document.body.classList.remove('toolbar-hidden');clearTimeout(hideTimer);hideTimer=setTimeout(()=>document.body.classList.add('toolbar-hidden'),2200);}
 document.addEventListener('pointermove',e=>{if(e.clientY<64)showToolbar();});document.addEventListener('keydown',e=>{if(e.key==='Tab')showToolbar();});showToolbar();
 const fullscreenButton=document.getElementById('audienceFullscreen');
 function syncFullscreenButton(){const active=Boolean(document.fullscreenElement),label=active?'Voltar':'Tela cheia';fullscreenButton.querySelector('span').textContent=label;fullscreenButton.querySelector('i').className=active?'fas fa-arrow-left':'fas fa-expand';fullscreenButton.title=active?'Voltar à janela da segunda tela':'Entrar em tela cheia';fullscreenButton.setAttribute('aria-label',fullscreenButton.title);}
 fullscreenButton.onclick=async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen();}catch{alert('Use a opção de tela cheia do navegador nesta janela.');}};
 document.addEventListener('fullscreenchange',syncFullscreenButton);syncFullscreenButton();
 const roomAccess = RoomAccess.createQrVisibility(frame,false);
 function disconnected(message){roomAccess.sync(null);roomCard.hidden=true;stage.querySelectorAll('video').forEach(v=>v.pause());status.textContent=message;status.hidden=false;}

 function reconcile(parent,nodes){
  let cursor=parent.firstChild;
  for(const node of nodes){
   if(node!==cursor)parent.insertBefore(node,cursor);
   cursor=node.nextSibling;
  }
  while(cursor){const next=cursor.nextSibling;cursor.remove();cursor=next;}
 }
 function mirror(original,root=false){
  if(original.nodeType===3){
   let copy=mirrors.get(original);
   if(!copy){copy=document.createTextNode(original.data);mirrors.set(original,copy);}
   if(copy.data!==original.data)copy.data=original.data;
   return copy;
  }
  if(original.nodeType!==1)return null;
  const tag=original.tagName;
  if(['SCRIPT','STYLE','LINK','META','OBJECT','EMBED','AUDIO','INPUT','SELECT','TEXTAREA'].includes(tag)||(!root&&tag==='BUTTON'))return null;
  // A barra de duracao aparece na segunda tela; relogio, fallback de
  // autoplay e selo do microfone sao da Cabine do DJ e nao sao espelhados.
  if(original.classList?.contains('progress-time-display')||original.id==='autoplayFallback'||original.id==='micBadge')return null;
  let copy=mirrors.get(original);
  if(!copy){
   copy=document.importNode(original,false);
   mirrors.set(original,copy);
  }
  const attrs=new Map([...original.attributes].filter(a=>!/^on/i.test(a.name)&&!['srcdoc','autofocus','autoplay'].includes(a.name)&&!(tag==='VIDEO'&&a.name==='src')).map(a=>{
   if(tag==='IFRAME'&&a.name==='src'){
    try{const u=new URL(a.value,location.href);u.searchParams.set('autoplay','1');u.searchParams.set('mute','1');u.searchParams.set('controls','0');return[a.name,u.href];}catch{}
   }
   return[a.name,a.value];
  }));
  for(const a of [...copy.attributes])if(!attrs.has(a.name)&&a.name!=='data-display-video'&&!(tag==='VIDEO'&&a.name==='src'))copy.removeAttribute(a.name);
  for(const [name,value] of attrs)if(copy.getAttribute(name)!==value)copy.setAttribute(name,value);
  if(tag==='VIDEO'){copy.dataset.displayVideo='true';videoSources.set(copy,original);copy.muted=true;copy.defaultMuted=true;copy.volume=0;copy.playsInline=true;copy.controls=false;return copy;}
  if(tag==='IFRAME'){copy.setAttribute('allow','autoplay; encrypted-media; picture-in-picture');copy.setAttribute('tabindex','-1');return copy;}
  if(tag==='CANVAS'){try{copy.getContext('2d').drawImage(original,0,0);}catch{}return copy;}
  reconcile(copy,[...original.childNodes].map(n=>mirror(n)).filter(Boolean));
  return copy;
 }
 function syncRoomCard(source) {
  const code = source.querySelector('#qrRoomCodeFs strong')?.textContent.trim() || '';
  const images = [...(source.querySelector('#qrcode-fs')?.children || [])]
   .filter(node => node.tagName === 'IMG' || node.tagName === 'CANVAS');
  // Código sozinho já resolve a entrada: se a imagem do QR falhar ou
  // atrasar, o cartão continua na tela com o código legível.
  roomCard.hidden = !code;
  if (roomCard.hidden) return;
  if (roomCode.textContent !== code) roomCode.textContent = code;
  roomQr.hidden = !images.length;
  reconcile(roomQr, images.map(node => mirror(node)).filter(Boolean));
 }
 function youtubeCommand(iframe,func,args=[]){
  try{iframe.contentWindow?.postMessage(JSON.stringify({event:'command',func,args}),'*');}catch{}
 }
 function youtubeIdFromIframe(iframe){
  try{
   const url=new URL(iframe.src,location.href);
   const match=url.pathname.match(/\/embed\/([\w-]{11})/);
   return match?.[1]||'';
  }catch{return '';}
 }
 // Segue o YouTube da cabine medindo a posição REAL do vídeo desta tela. Antes
 // a posição era só suposta depois de cada comando, e o tempo de carregamento
 // virava atraso permanente. Diferença pequena se corrige acelerando ou
 // freando o vídeo (sem som aqui); diferença grande, com um salto adiantado
 // pelo tempo que os saltos anteriores levaram para carregar.
 function createYoutubeFollower(){
  let iframe=null,info={},heard=0,born=0,ready=false,loaded='',mismatchSince=0,lead=.3;
  let seekAt=0,learn=false,loadAt=0,commandAt=0,listenAt=0,pauseSince=0,bufferSince=0,nudge=0,sentRate=1,lastState=null;
  window.addEventListener('message',event=>{
   if(!iframe||event.source!==iframe.contentWindow||!/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(event.origin))return;
   try{
    const data=typeof event.data==='string'?JSON.parse(event.data):event.data;
    if(data?.info&&typeof data.info==='object'&&/^(initial|info)Delivery$/.test(data.event)){
     Object.assign(info,data.info);
     if('currentTime' in data.info){heard=performance.now();if(!('currentTimeLastUpdated_' in data.info))info.currentTimeLastUpdated_=Date.now()/1000;}
    }
   }catch{}
  });
  const send=(func,args)=>youtubeCommand(iframe,func,args);
  function position(){
   const base=Number(info.currentTime)||0;
   return info.playerState===1?base+Math.max(0,Date.now()/1000-info.currentTimeLastUpdated_)*(Number(info.playbackRate)||1):base;
  }
  function setRate(rate){
   if(rate===sentRate)return;
   sentRate=rate;send('setPlaybackRate',[rate]);
  }
  function seek(time,now){
   setRate(1);nudge=0;send('seekTo',[Math.max(0,time),true]);seekAt=now;learn=true;
  }
  function reset(){iframe=null;}
  function follow(target,host){
   const now=performance.now();
   if(iframe!==target){
    iframe=target;info={};heard=0;born=now;ready=false;loaded=youtubeIdFromIframe(target);mismatchSince=0;
    seekAt=loadAt=commandAt=listenAt=pauseSince=bufferSince=0;learn=false;nudge=0;sentRate=1;lastState=null;
    target.addEventListener('load',()=>{if(iframe===target)ready=true;},{once:true});
   }
   if(!heard&&now-listenAt>250){
    listenAt=now;
    try{iframe.contentWindow?.postMessage(JSON.stringify({event:'listening',id:'segunda-tela',channel:'widget'}),'*');}catch{}
   }
   if(!heard&&!ready&&now-born<8000)return;
   const playing=host.state===1;
   const wanted=host.time+(playing?Math.max(0,Date.now()-host.stamp)/1000*host.rate:0);
   if(host.state!==lastState){
    lastState=host.state;commandAt=0;
    send('mute');send('setVolume',[0]);
    if(host.hideCaptions)send('setOption',['captions','track',{}]);
   }
   const current=info.videoData?.video_id||loaded;
   if(host.video&&current!==host.video){
    mismatchSince||=now;
    if(now-mismatchSince>400&&now-loadAt>4000){
     setRate(1);nudge=0;send('loadVideoById',[host.video,wanted+(playing?lead:0)]);
     loaded=host.video;loadAt=seekAt=now;learn=false;
     if(!heard)info={};
    }
    if(heard)return;
   }else mismatchSince=0;
   if(!playing){
    setRate(host.rate);nudge=0;
    // Cabine carregando por um instante: pausar aqui só criaria outro atraso.
    pauseSince||=now;
    if(host.state===-1||(host.state===3&&now-pauseSince<600))return;
    if(info.playerState!==2&&info.playerState!==0&&info.playerState!==5&&now-commandAt>700){commandAt=now;send('pauseVideo');}
    else if((host.state===2||host.state===3)&&info.playerState===2&&Math.abs(wanted-position())>.15&&now-seekAt>1200){send('seekTo',[wanted,true]);seekAt=now;learn=false;}
    return;
   }
   pauseSince=0;
   if(!heard){
    // Player sem resposta: sem medição, só resta reenviar a posição.
    if(now-commandAt>5000){commandAt=now;send('seekTo',[wanted+lead,true]);send('playVideo');}
    return;
   }
   if(info.playerState===3){
    bufferSince||=now;
    if(now-bufferSince>8000){bufferSince=now;seek(wanted+lead,now);send('playVideo');}
    return;
   }
   bufferSince=0;
   if(info.playerState!==1){
    if(now-commandAt>700){commandAt=now;send('playVideo');}
    return;
   }
   if(now-seekAt<900)return;
   const late=wanted-position();
   if(learn){learn=false;if(Math.abs(late)<4)lead=Math.min(3,Math.max(0,lead+late*.7));}
   if(Math.abs(late)>(host.rate===1?1.5:.35)){
    if(now-seekAt>3000)seek(wanted+lead,now);
    return;
   }
   if(host.rate!==1){setRate(host.rate);return;}
   const side=Math.sign(late);
   if(nudge?side!==nudge||Math.abs(late)<.03:Math.abs(late)>.07)nudge=nudge?0:side;
   setRate(nudge>0?(late>.5?1.5:1.25):nudge<0?.75:1);
  }
  return{follow,reset};
 }
 const ambientFollower=createYoutubeFollower(),queueFollower=createYoutubeFollower();
 let ambientVideo='',ambientRevision=-1;
 const validVideo=value=>/^[\w-]{11}$/.test(value||'')?value:'';
 function syncAmbientPlayback(sourceContainer){
  const source=sourceContainer.querySelector('#ambientContainer');
  const iframe=frame.querySelector('#ambientContainer iframe');
  if(!source||!iframe){ambientFollower.reset();ambientVideo='';ambientRevision=-1;return;}
  const data=source.dataset,state=Number(data.ambientState),time=Number(data.ambientTime);
  if(data.ambientState===undefined||!Number.isFinite(state)||!Number.isFinite(time))return;
  // A revisão só cresce: publicação antiga não traz o vídeo anterior de volta.
  const revision=Number(data.ambientRevision)||0,video=validVideo(data.ambientVideo);
  if(video&&revision>=ambientRevision){ambientVideo=video;ambientRevision=revision;}
  ambientFollower.follow(iframe,{state,time,stamp:Number(data.ambientStamp)||Date.now(),rate:Number(data.ambientRate)||1,video:ambientVideo,hideCaptions:true});
 }
 function syncQueueYoutubePlayback(sourceContainer){
  const source=sourceContainer.querySelector('#queueYoutube');
  const target=frame.querySelector('#queueYoutube');
  if(!source||target?.tagName!=='IFRAME'){queueFollower.reset();return;}
  const data=source.dataset,state=Number(data.queueYoutubeState),time=Number(data.queueYoutubeTime);
  if(data.queueYoutubeState===undefined||!Number.isFinite(state)||!Number.isFinite(time))return;
  queueFollower.follow(target,{state,time,stamp:Number(data.queueYoutubeStamp)||Date.now(),rate:Number(data.queueYoutubeRate)||1,video:validVideo(data.queueYoutubeVideo)});
 }
 function tick(){
  try{
   if(!window.opener||window.opener.closed){disconnected('A cabine foi fechada. Abra a Segunda tela novamente pela cabine do DJ.');return;}
   if(window.opener.location.origin!==location.origin)return;
   const source=window.opener.document,container=source.getElementById('playerContainer'),dashboard=source.getElementById('main_wrapper');
   if(!container||!dashboard||window.opener.getComputedStyle(dashboard).display==='none'){disconnected('Aguardando o DJ iniciar a cabine…');return;}
   if(observedDocument!==source){
    if(observer)observer.disconnect();
    observedDocument=source;
    observer=new MutationObserver(()=>{if(!scheduled){scheduled=true;requestAnimationFrame(()=>{scheduled=false;tick();});}});
    observer.observe(source.body,{subtree:true,childList:true,characterData:true,attributes:true});
   }
   const roots=allowed.flatMap(selector=>[...(selector==='#reactionContainer'?source:container).querySelectorAll(selector)]);
   // A root can already belong to another public root; never move it twice.
   const queue=container.querySelector('#fsQueueOverlay');
   const queueAvailable=queue?.dataset.queueAvailable==='true';
   const topRoots=roots.filter(n=>!(queueAvailable&&n.id==='topInfoBox')&&!roots.some(other=>other!==n&&other.contains(n)));
   reconcile(frame,[...topRoots.map(n=>mirror(n,true)).filter(Boolean), roomCard]);
   syncRoomCard(container);
   roomAccess.sync(container);
   syncAmbientPlayback(container);
   syncQueueYoutubePlayback(container);
   const vibe=source.getElementById('publicScoreDisplay');
   const signature=vibe&&vibe.style.display!=='none'?vibe.querySelector('#publicScoreVal')?.textContent||'':'';
   if(signature!==vibeSignature){vibeSignature=signature;vibeUntil=signature?Date.now()+1500:0;}
   stage.classList.toggle('vibe-active',Boolean(signature)&&Date.now()<vibeUntil);
   stage.querySelectorAll('video[data-display-video]').forEach(v=>{
    const original=videoSources.get(v);if(!original)return;
    const url=original.currentSrc||original.src;
    if(original.srcObject){if(v.srcObject!==original.srcObject)v.srcObject=original.srcObject;}
    else if(url&&v.getAttribute('src')!==url){v.srcObject=null;v.src=url;}
    v.muted=true;v.volume=0;v.playbackRate=original.playbackRate;
    if(v.readyState>=1&&Number.isFinite(original.currentTime)&&Math.abs(v.currentTime-original.currentTime)>.35){try{v.currentTime=original.currentTime;}catch{}}
    if(original.paused||original.ended){if(!v.paused)v.pause();}else if(v.paused)v.play().catch(()=>{});
   });

   status.hidden=true;
  }catch{disconnected('Aguardando conexão com a cabine…');}
 }
 const timer=setInterval(tick,100);tick();
 window.addEventListener('pagehide',()=>{clearInterval(timer);clearTimeout(hideTimer);roomAccess.destroy();if(observer)observer.disconnect();stage.querySelectorAll('video').forEach(v=>v.pause());});
})();

