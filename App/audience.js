(() => {
 'use strict';
 const stage=document.getElementById('audienceStage'),status=document.getElementById('audienceStatus');
 let hideTimer,observer,observedDocument,scheduled=false,vibeSignature='',vibeUntil=0;
 const roomCard = document.getElementById('audienceRoomCard');
 const roomQr = document.getElementById('audienceRoomQr');
 const roomCode = document.getElementById('audienceRoomCode');
 const mirrors=new WeakMap(),videoSources=new WeakMap();
 let ambientMirror={iframe:null,ready:false,state:null,time:0,stamp:0,rate:1,retryUntil:0,lastCommand:0,video:'',revision:-1,loadedVideo:''};
 let queueYoutubeMirror={iframe:null,ready:false,state:null,time:0,stamp:0,rate:1,lastCommand:0,video:''};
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
  // Segunda tela nao tem player: barra de progresso, relogio, fallback de
  // autoplay e selo do microfone sao da Cabine do DJ e nao sao espelhados.
  if(original.classList?.contains('progress-container')||original.classList?.contains('progress-time-display')||original.id==='autoplayFallback'||original.id==='micBadge')return null;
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
 function syncAmbientPlayback(sourceContainer){
  const source=sourceContainer.querySelector('#ambientContainer');
  const target=frame.querySelector('#ambientContainer');
  const iframe=target?.querySelector('iframe');
  if(!source||!iframe){ambientMirror={iframe:null,ready:false,state:null,time:0,stamp:0,rate:1,retryUntil:0,lastCommand:0,video:'',revision:-1,loadedVideo:''};return;}
  const state=Number(source.dataset.ambientState);
  const time=Number(source.dataset.ambientTime);
  const rate=Number(source.dataset.ambientRate)||1;
  const receivedVideo=source.dataset.ambientVideo||'';
  const video=/^[\w-]{11}$/.test(receivedVideo)?receivedVideo:'';
  const receivedRevision=Number(source.dataset.ambientRevision);
  const revision=Number.isSafeInteger(receivedRevision)&&receivedRevision>=0?receivedRevision:0;
  if(!Number.isFinite(state)||!Number.isFinite(time))return;
  const now=performance.now();
  const fresh=ambientMirror.iframe!==iframe;
  if(fresh){
   ambientMirror={iframe,ready:false,state:null,time,stamp:now,rate,retryUntil:now+5000,lastCommand:0,video:'',revision:-1,loadedVideo:youtubeIdFromIframe(iframe)};
   iframe.addEventListener('load',()=>{
    if(ambientMirror.iframe!==iframe)return;
    ambientMirror.ready=true;
    ambientMirror.state=null;
    ambientMirror.lastCommand=0;
    tick();
   },{once:true});
  }
  const currentVideo=revision<ambientMirror.revision?'':video;
  const videoChanged=Boolean(currentVideo)&&currentVideo!==ambientMirror.loadedVideo;
  const shouldLoadVideo=videoChanged&&ambientMirror.ready;
  if(shouldLoadVideo){
   youtubeCommand(iframe,'loadVideoById',[currentVideo,time]);
   ambientMirror.loadedVideo=currentVideo;
   ambientMirror.video=currentVideo;
   ambientMirror.revision=revision;
   ambientMirror.retryUntil=now+5000;
   ambientMirror.lastCommand=now;
  }else if(currentVideo&&revision>=ambientMirror.revision){
   ambientMirror.video=currentVideo;
   ambientMirror.revision=revision;
  }
  const estimated=ambientMirror.time+(ambientMirror.state===1?(now-ambientMirror.stamp)/1000*ambientMirror.rate:0);
  const drift=Math.abs(time-estimated);
  const stateChanged=ambientMirror.state!==state;
  const retry=now<ambientMirror.retryUntil&&now-ambientMirror.lastCommand>500;
  if(fresh||shouldLoadVideo||stateChanged)youtubeCommand(iframe,'setOption',['captions','track',{}]);
  if((ambientMirror.ready||!videoChanged)&&(fresh||shouldLoadVideo||retry||stateChanged||drift>.65)){
   youtubeCommand(iframe,'mute');youtubeCommand(iframe,'setVolume',[0]);youtubeCommand(iframe,'setPlaybackRate',[rate]);youtubeCommand(iframe,'seekTo',[time,true]);
   if(state===1)youtubeCommand(iframe,'playVideo');
   else if([0,2,5].includes(state))youtubeCommand(iframe,'pauseVideo');
   ambientMirror.time=time;ambientMirror.stamp=now;ambientMirror.rate=rate;ambientMirror.state=state;ambientMirror.lastCommand=now;
  }
 }
 function syncQueueYoutubePlayback(sourceContainer){
  const source=sourceContainer.querySelector('#queueYoutube');
  const target=frame.querySelector('#queueYoutube');
  if(!source||!target||target.tagName!=='IFRAME'){
   queueYoutubeMirror={iframe:null,ready:false,state:null,time:0,stamp:0,rate:1,lastCommand:0,video:''};
   return;
  }
  const state=Number(source.dataset.queueYoutubeState);
  const time=Number(source.dataset.queueYoutubeTime);
  const rate=Number(source.dataset.queueYoutubeRate)||1;
  const video=/^[\w-]{11}$/.test(source.dataset.queueYoutubeVideo||'')?source.dataset.queueYoutubeVideo:'';
  if(!Number.isFinite(state)||!Number.isFinite(time))return;
  const now=performance.now();
  const fresh=queueYoutubeMirror.iframe!==target;
  if(fresh){
   queueYoutubeMirror={iframe:target,ready:false,state:null,time,stamp:now,rate,lastCommand:0,video};
   target.addEventListener('load',()=>{
    if(queueYoutubeMirror.iframe!==target)return;
    queueYoutubeMirror.ready=true;queueYoutubeMirror.state=null;queueYoutubeMirror.lastCommand=0;tick();
   },{once:true});
  }
  const estimated=queueYoutubeMirror.time+(queueYoutubeMirror.state===1?(now-queueYoutubeMirror.stamp)/1000*queueYoutubeMirror.rate:0);
  const drift=Math.abs(time-estimated);
  const stateChanged=queueYoutubeMirror.state!==state;
  const videoChanged=Boolean(video)&&queueYoutubeMirror.video!==video;
  const retry=!queueYoutubeMirror.ready&&now-queueYoutubeMirror.lastCommand>500;
  if(fresh||videoChanged){youtubeCommand(target,'loadVideoById',[video,time]);queueYoutubeMirror.video=video;}
  if(fresh||stateChanged||videoChanged||retry||drift>.35){
   youtubeCommand(target,'mute');youtubeCommand(target,'setVolume',[0]);youtubeCommand(target,'setPlaybackRate',[rate]);youtubeCommand(target,'seekTo',[time,true]);
   if(state===1)youtubeCommand(target,'playVideo');
   else if([0,2,3,5].includes(state))youtubeCommand(target,'pauseVideo');
   queueYoutubeMirror.time=time;queueYoutubeMirror.stamp=now;queueYoutubeMirror.rate=rate;queueYoutubeMirror.state=state;queueYoutubeMirror.lastCommand=now;
  }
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

