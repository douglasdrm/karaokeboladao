(function(root){
 'use strict';
 const AUDIO_MAX_SECONDS=8;
 const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const button=(text,fn)=>{const b=el('button',text,'challenge-btn');b.type='button';b.onclick=async()=>{b.disabled=true;try{await fn();}catch(e){alert(e.message||'Não foi possível concluir.');}finally{b.disabled=false;}};return b;};
 const name=u=>SocialCore.clean(u?.customName||u?.name||u?.displayName);
 const interactionIcons={
  trophy:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4h8v4a4 4 0 0 1-8 0V4Zm0 2H5v1a4 4 0 0 0 4 4m7-5h3v1a4 4 0 0 1-4 4M12 12v5m-4 3h8m-6-3h4"/></svg>',
  audio:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 10a6.5 6.5 0 0 0 13 0M12 16.5V21m-3 0h6m5-14v6M4 8v4"/></svg>',
  megaphone:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 10 12-5v14L4 14v-4Zm12-1 3-2v10l-3-2M7 15l1.5 5h4L11 16.5"/></svg>'
 };
 function decorate(b,icon,label){b.classList.add('interaction-chip');b.replaceChildren();const holder=el('span',undefined,'interaction-chip-icon');holder.innerHTML=interactionIcons[icon];const text=el('span',label,'interaction-chip-label');b.append(holder,text);return text;}
 function interactionMount(api){
  if(api.host){
   let panel=api.mount().querySelector('.host-interaction-panel');
   if(!panel){panel=el('section',undefined,'host-interaction-panel');panel.append(el('h4','INTERAÇÃO DA FESTA'),el('div',undefined,'host-interaction-actions'));api.mount().prepend(panel);}
   return panel.querySelector('.host-interaction-actions');
  }
  let shell=api.mount().querySelector('.interaction-section');
  if(!shell){shell=el('section',undefined,'interaction-section');shell.setAttribute('aria-label','Interação');shell.append(el('h2','INTERAÇÃO'),el('div',undefined,'interaction-track'));const header=api.mount().querySelector('.singer-header');if(header)header.after(shell);else api.mount().prepend(shell);}
  return shell.querySelector('.interaction-track');
 }
 function modal(title,onClose,voice=false){
  const d=el('dialog',undefined,voice?'singer-flow-dialog singer-voice-dialog':'challenge-dialog social-dialog'),body=el('div');
  const close = button('Fechar', () => d.close());
  const heading = el('h2', title);
  if (voice) {
   close.className = 'singer-flow-button';
   const header = el('header', undefined, 'singer-flow-header');
   heading.id = 'voiceRecorderHeading';
   d.setAttribute('aria-labelledby', heading.id);
   header.append(heading, close);
   d.append(header, el('p', 'Grave um recado de até 8 segundos para o intervalo.'), body);
  } else {
   d.append(close, heading, body);
  }
  d.addEventListener('close',()=>{onClose?.();d.remove();});(document.fullscreenElement||document.body).append(d);d.showModal();return {d,body};
 }
 function hostCard(box,icon,title,render){
  const shell=el('section',undefined,'host-action-expandable'),details=el('div',undefined,'host-action-details');details.hidden=true;
  const toggle=el('button',undefined,'interaction-chip host-action-card');toggle.type='button';toggle.setAttribute('aria-expanded','false');
  const label=decorate(toggle,icon,title),count=el('span','0','interaction-count'),chevron=el('i',undefined,'fas fa-chevron-down interaction-chevron');count.hidden=true;toggle.append(count,chevron);
  toggle.onclick=async()=>{const opening=details.hidden;(box.closest('.host-interaction-actions')||box).querySelectorAll('.host-action-details').forEach(node=>{node.hidden=true;node.previousElementSibling?.setAttribute('aria-expanded','false');});details.hidden=!opening;toggle.setAttribute('aria-expanded',String(opening));if(opening)await render(details);};
  shell.append(toggle,details);box.append(shell);return {toggle,label,count,details,refresh:()=>!details.hidden&&render(details)};
 }
 const rankingViews = new WeakMap();
 function rankingContent(body,rows){
  if (rankingViews.has(body)) {
   const refresh = rankingViews.get(body);
   refresh();
   return refresh;
  }
  let field='points';body.replaceChildren();const options=el('select');options.setAttribute('aria-label','Ranking');
  for(const [value,title] of [['points','Pontos de participação'],['songs','Rei/Rainha do Karaokê'],['launched','Maior desafiador'],['challenges','Mais corajoso'],['groups','Parceiro de Palco'],['recruits','Recrutador'],['receivedVotes','Queridinho da Galera'],['streak','Incendiário'],['audios','Locutor da festa']]){const o=el('option',title);o.value=value;options.append(o);}
  const list=el('ol',undefined,'social-ranking');
  const render = () => {
   list.replaceChildren();
   const order = rows().filter(person => person[field] > 0)
    .sort((a, b) => b[field] - a[field] || a.name.localeCompare(b.name, 'pt-BR'));
   if (!order.length) list.append(el('li', 'Ainda não há líderes nesta categoria.', 'challenge-muted'));
   for (const person of order) {
    const row = el('li');
    row.append(el('strong', person.name), el('span', person[field] + (field === 'points' ? ' pontos' : '')));
    list.append(row);
   }
  };
  options.onchange=()=>{field=options.value;render();};body.append(options,list);
  rankingViews.set(body, render);
  render();
  return render;
 }
 async function inviteContent(api,body){
  const room=api.room(),uid=api.user()?.uid;if(!room||!uid)return;body.replaceChildren();
  const select=el('select');select.setAttribute('aria-label','Pessoa para chamar');const members=(await api.db.ref(`salas/${room}/active_users`).once('value')).val()||{};
  for(const [id,u] of Object.entries(members)){if(id===uid||u.uid!==id)continue;const o=el('option',name(u));o.value=id;select.append(o);}
  const send=button('Enviar chamada',async()=>{if(!select.value)throw Error('Nenhuma outra pessoa com login está disponível.');await command(api,'invite',{targetUid:select.value});});if(!select.children.length){select.disabled=true;send.disabled=true;}
  body.append(el('p','Convide alguém; a pessoa confirma no celular e escolhe a música.','challenge-muted'),select,send);
  const values=(await api.db.ref(`salas/${room}/socialInvites`).once('value')).val()||{},list=el('div',undefined,'host-inline-list');
  for(const [id,i] of Object.entries(values)){if(i.targetUid!==uid&&i.uid!==uid)continue;const card=el('div',undefined,'host-inline-item');card.append(el('strong',`${i.name} → ${i.targetName}`),el('small',i.status==='accepted'?'Convite aceito':i.status==='declined'?'Convite encerrado':'Aguardando confirmação'));if(i.targetUid===uid&&i.status==='pending')card.append(button('Aceitar',()=>command(api,'inviteReply',{inviteId:id,accept:true})),button('Recusar',()=>command(api,'inviteReply',{inviteId:id,accept:false})));list.append(card);}
  if(!list.children.length)list.append(el('p','Nenhuma chamada nesta festa.','challenge-muted'));body.append(list);
 }
 function dock(api){
  const box=el('div',undefined,'social-dock');let selectedRoom,reference,inviteRef,rows=[];let rankingCard,audioCard,inviteCard,refreshOpenRanking;
  if(api.host){
   rankingCard=hostCard(box,'trophy','Participação na festa',body=>rankingContent(body,()=>rows));
   audioCard=hostCard(box,'audio','Recados de áudio',body=>host.showAudio(body));audioCard.toggle.classList.add('social-audio-host');host.audioView=audioCard;
   inviteCard=hostCard(box,'megaphone','Chamadas para cantar',body=>inviteContent(api,body));
  }else{
   const rankingButton=button('Participação na festa',()=>{const {body}=modal('🏆 Participação na festa',()=>{refreshOpenRanking=null;});refreshOpenRanking=rankingContent(body,()=>rows);body.append(el('p','Solo +10 · dupla +8 por pessoa · grupo +6 por pessoa. Desafio concluído +10 extra; desafio lançado +5. Convite aceito +5 quando a pessoa convidada cantar. Cada voto recebido +2. Cinco votos ou mais na mesma apresentação dão +5. Cada apresentação seguida após a primeira dá +3. Recado reproduzido até o fim +3.','challenge-muted'),el('p','Somente participantes com login. Não há pontos por apresentações puladas nem voto na própria formação.','challenge-muted'));});decorate(rankingButton,'trophy','Participação');box.append(rankingButton);
   const audioButton = button('Mandar áudio', () => record(api));
   if (api.audioMount) {
    audioButton.className = 'singer-action';
    const icon = el('i', undefined, 'fas fa-microphone');
    icon.setAttribute('aria-hidden', 'true');
    audioButton.replaceChildren(icon, el('span', 'Mandar áudio'));
    api.audioMount.append(audioButton);
   } else {
    decorate(audioButton, 'audio', 'Recado de áudio');
    box.append(audioButton);
   }
   const invites=button('Chamadas para cantar',()=>showInvites(api));decorate(invites,'megaphone','Chamadas');box.append(invites);
  }
  interactionMount(api).append(box);
  function sync(){const room=api.room();box.hidden=!room||!api.user();if(room===selectedRoom)return;reference?.off();inviteRef?.off();selectedRoom=room;rows=[];if(!room)return;reference=api.db.ref(`salas/${room}/participation`);reference.on('value',s=>{rows=Object.values(s.val()?.people||{});rankingCard?.refresh();refreshOpenRanking?.();});inviteRef=api.db.ref(`salas/${room}/socialInvites`);inviteRef.on('value',s=>{const invites=Object.values(s.val()||{});const count=invites.filter(i=>i.status==='pending').length;if(inviteCard){inviteCard.count.textContent=String(count);inviteCard.count.hidden=!count;inviteCard.refresh();}if(root.updateDiversaoBadge)root.updateDiversaoBadge('chamadas',invites.filter(i=>i.status==='pending'&&i.targetUid===api.user()?.uid).length);});}
  sync();const t=setInterval(sync,1000);root.addEventListener('pagehide',()=>{clearInterval(t);reference?.off();inviteRef?.off();});
 }
 async function command(api,action,extra){
  const user=api.user(),room=api.room();if(!user||!room)throw Error('Entre na conta e na sala.');
  if(root.ensureRoomPresence&&!(await root.ensureRoomPresence()))throw Error('Ainda estamos conectando você à sala. Tente novamente em alguns segundos.');
  const ref=api.db.ref(`salas/${room}/pedidos`).push();
  await ref.set({kind:'social',action,id:'social',singer:name(user),singerUid:user.uid,processed:false,timestamp:firebase.database.ServerValue.TIMESTAMP,...extra});
  const ack=api.db.ref(`salas/${room}/audioReceipts/${ref.key}`);
  return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{ack.off();reject(Error('Aguarde a cabine. Confira o convite antes de tentar novamente.'));},20000);ack.on('value',s=>{if(!s.exists())return;ack.off();clearTimeout(timer);s.val().ok?resolve(s.val()):reject(Error(s.val().message));});});
 }
 async function showInvites(api){
  const room=api.room(),uid=api.user()?.uid;if(!room||!uid)return;
  const {d,body}=modal('📣 Chame alguém para cantar'),select=el('select');select.setAttribute('aria-label','Pessoa para chamar');
  const members=(await api.db.ref(`salas/${room}/active_users`).once('value')).val()||{};
  for(const [id,u] of Object.entries(members)){if(id===uid||u.uid!==id)continue;const o=el('option',name(u));o.value=id;select.append(o);}
  body.append(el('p','A pessoa confirma no próprio celular e escolhe a música no catálogo. O convite não coloca ninguém na fila.'),select,button('Enviar convite',async()=>{if(!select.value)throw Error('Nenhuma outra pessoa com login está disponível.');await command(api,'invite',{targetUid:select.value});select.disabled=true;}));
  const list=el('div');body.append(list);const ref=api.db.ref(`salas/${room}/socialInvites`);
  ref.on('value',s=>{list.replaceChildren();for(const [id,i] of Object.entries(s.val()||{})){if(i.targetUid!==uid&&i.uid!==uid)continue;const card=el('div',undefined,'challenge-card');card.append(el('p',`${i.name} chamou ${i.targetName} para cantar`),el('p',i.status==='accepted'?'Convite aceito! Escolha sua música no catálogo.':i.status==='declined'?'Convite encerrado.':'Aguardando confirmação.','challenge-muted'));
   if(i.targetUid===uid&&i.status==='pending')card.append(button('Eu vou cantar!',()=>command(api,'inviteReply',{inviteId:id,accept:true})),button('Agora não',()=>command(api,'inviteReply',{inviteId:id,accept:false})));list.append(card);
  }});d.addEventListener('close',()=>ref.off());
 }
 let lastAudioRequest = null;

 function readAudioData(blob) {
  return new Promise((resolve, reject) => {
   const reader = new FileReader();
   reader.onload = () => resolve(reader.result);
   reader.onerror = () => reject(Error('Falha ao ler a gravação.'));
   reader.readAsDataURL(blob);
  });
 }

 async function prepareVoiceRecording(blob, duration) {
  if (!Number.isFinite(duration) || duration <= 0 || duration > AUDIO_MAX_SECONDS || !blob.size) {
   throw Error('A gravação ficou vazia. Grave novamente.');
  }

  const type = SocialCore.audioMimeType(blob.type);
  if (type) {
   const data = await readAudioData(new Blob([blob], { type }));
   if (SocialCore.validAudio({ audio: data, duration })) return data;
  }

  // Browser encoders may choose a higher bitrate than requested. Use a compact
  // mono PCM recording when the device's original format is too large.
  const Context = root.OfflineAudioContext || root.webkitOfflineAudioContext;
  if (!Context) throw Error('O áudio ficou muito grande ou incompatível. Grave um recado mais curto.');
  try {
   const context = new Context(1, 1, 8000);
   const source = await blob.arrayBuffer();
   const decoded = await new Promise((resolve, reject) => context.decodeAudioData(source, resolve, reject));
   const wav = new Blob([SocialCore.audioWav(decoded)], { type: 'audio/wav' });
   const data = await readAudioData(wav);
   if (SocialCore.validAudio({ audio: data, duration })) return data;
  } catch (error) {
   console.warn('Falha ao preparar recado de áudio:', error?.name);
  }
  throw Error('Não foi possível preparar esta gravação. Tente gravar um recado mais curto.');
 }

 async function record(api){
  const user=api.user(),room=api.room();if(!user||!room)throw Error('Entre na sua conta e na sala.');
  if (api.roomMode?.() === 'tv-standalone') {
   throw Error('Recados de áudio estão disponíveis nas festas com Cabine PC.');
  }
  if(root.ensureRoomPresence&&!(await root.ensureRoomPresence()))throw Error('Ainda estamos conectando você à sala. Tente novamente em alguns segundos.');
  if(!navigator.mediaDevices?.getUserMedia||!root.MediaRecorder)throw Error('Este navegador não oferece gravação de áudio. Use um navegador atualizado.');
  const states=Object.freeze({IDLE:'IDLE',RECORDING:'RECORDING',PAUSED:'PAUSED',PREVIEW:'PREVIEW'});
  let state=states.IDLE,stream,recorder,clock,blob,url,closed=false,starting=false,duration=0,recordedMs=0,segmentStarted=0,chunks=[];
  const release=()=>{clearInterval(clock);stream?.getTracks().forEach(t=>t.stop());stream=null;};
  let stopReceipt = () => {};
  const {d,body}=modal('Recado de áudio',()=>{closed=true;stopReceipt();if(['recording','paused'].includes(recorder?.state))recorder.stop();release();if(url)URL.revokeObjectURL(url);},true);
  body.classList.add('voice-recorder-body');
  const status=el('p','', 'voice-recorder-status singer-flow-status');status.hidden=true;
  status.setAttribute('role', 'status');
  const receiptStatus = el('p', '', 'voice-recorder-status singer-flow-status');
  receiptStatus.setAttribute('role', 'status');
  receiptStatus.hidden = true;

  function watchAudioReceipt(key) {
   stopReceipt();
   receiptStatus.hidden = false;
   receiptStatus.textContent = 'Recado enviado. Aguardando a cabine.';
   receiptStatus.dataset.state = 'pending';
   const reference = api.db.ref(`salas/${room}/audioReceipts/${key}`);
   const onReceipt = snapshot => {
    if (api.room() !== room || api.user()?.uid !== user.uid) { stopReceipt(); return; }
    const receipt = snapshot.val();
    if (!receipt) return;
    clearTimeout(timer);
    receiptStatus.textContent = receipt.message || 'A cabine respondeu ao recado.';
    receiptStatus.dataset.state = receipt.status || (receipt.ok ? 'pending' : 'rejected');
   };
   const timer = setTimeout(() => {
    receiptStatus.textContent = 'A cabine ainda não confirmou o recado. Aguarde antes de enviar novamente.';
   }, 25000);
   stopReceipt = () => {
    clearTimeout(timer);
    reference.off('value', onReceipt);
   };
   reference.on('value', onReceipt, () => {
    stopReceipt();
    receiptStatus.textContent = 'Não foi possível consultar o status do recado.';
   });
  }
  const recorderUi=el('div',undefined,'voice-recorder-ui'),time=el('span','0:00','voice-recorder-time'),wave=el('div',undefined,'voice-recorder-wave');
  for(let i=0;i<22;i++)wave.append(el('i'));
  recorderUi.append(time,wave);recorderUi.hidden=true;
  const preview=el('audio');preview.controls=true;preview.hidden=true;
  const mic=button('Gravar',startRecording);mic.classList.add('voice-record');mic.setAttribute('aria-label','Iniciar gravação de áudio');
  const pause=button('Pausar',pauseRecording);pause.classList.add('voice-pause');
  const resume=button('Retomar',resumeRecording);resume.classList.add('voice-resume');
  const stop=button('Finalizar',finishRecording);stop.classList.add('voice-stop');
  const discard=button('Descartar',()=>setState(states.IDLE));discard.classList.add('voice-discard');discard.setAttribute('aria-label','Descartar gravação');
  const send=button('Enviar áudio',sendRecording);send.classList.add('voice-send');send.setAttribute('aria-label','Enviar gravação');
  const controls=el('div',undefined,'voice-recorder-actions singer-flow-actions');controls.append(mic,pause,resume,stop,discard,send);
  for (const control of controls.children) {
   control.classList.remove('challenge-btn');
   control.classList.add('singer-flow-button');
  }
  for (const control of [mic,stop,send]) control.classList.add('singer-flow-primary');
  const currentMs=()=>Math.min(AUDIO_MAX_SECONDS*1000,recordedMs+(state===states.RECORDING?Date.now()-segmentStarted:0));
  const updateTime=()=>{const seconds=Math.min(AUDIO_MAX_SECONDS,Math.floor(currentMs()/1000));time.textContent=`0:${String(seconds).padStart(2,'0')}`;if(currentMs()>=AUDIO_MAX_SECONDS*1000)finishRecording();};
  function setState(next,message=''){
   state=next;const idle=next===states.IDLE,recording=next===states.RECORDING,paused=next===states.PAUSED,review=next===states.PREVIEW;
   mic.hidden=!idle;pause.hidden=!recording;resume.hidden=!paused;stop.hidden=!(recording||paused);discard.hidden=!review;send.hidden=!review;recorderUi.hidden=idle||review;preview.hidden=!review;status.hidden=!message;status.textContent=message;
   recorderUi.classList.toggle('is-recording',recording);recorderUi.classList.toggle('is-paused',paused);
   if(idle){clearInterval(clock);release();blob=null;duration=0;recordedMs=0;segmentStarted=0;chunks=[];time.textContent='0:00';preview.pause();preview.removeAttribute('src');preview.load();if(url){URL.revokeObjectURL(url);url=null;}}
  }
  async function startRecording(){
   if(state!==states.IDLE||starting)return;starting=true;mic.disabled=true;
   try{
    stream=await navigator.mediaDevices.getUserMedia({audio:true});if(closed){release();return;}
    const formats = ['audio/webm;codecs=opus', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/ogg;codecs=opus'];
    const type = formats.find(format => MediaRecorder.isTypeSupported?.(format));
    recorder = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 48000 });
    chunks = [];recordedMs = 0;
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
    recorder.onerror=()=>{release();setState(states.IDLE,'Não foi possível gravar. Tente novamente.');};
    recorder.onstop=()=>{release();if(closed)return;duration=Math.min(AUDIO_MAX_SECONDS,recordedMs/1000);if(!chunks.length){setState(states.IDLE,'A gravação ficou vazia. Tente novamente.');return;}const actualType=chunks.find(chunk=>chunk.type)?.type||recorder.mimeType||type||'';blob=new Blob(chunks,{type:SocialCore.audioMimeType(actualType)||actualType});url=URL.createObjectURL(blob);preview.src=url;setState(states.PREVIEW);};
    recorder.start();segmentStarted=Date.now();setState(states.RECORDING);clock=setInterval(updateTime,100);updateTime();
   }catch(e){release();setState(states.IDLE,e.message||'Não foi possível acessar o microfone.');}
   finally{starting=false;mic.disabled=false;}
  }
  async function pauseRecording(){
   if(state!==states.RECORDING||recorder?.state!=='recording')return;recordedMs=currentMs();recorder.pause();clearInterval(clock);setState(states.PAUSED);
  }
  async function resumeRecording(){
   if(state!==states.PAUSED||recorder?.state!=='paused')return;recorder.resume();segmentStarted=Date.now();setState(states.RECORDING);clock=setInterval(updateTime,100);
  }
  async function finishRecording(){
   if(![states.RECORDING,states.PAUSED].includes(state)||!['recording','paused'].includes(recorder?.state))return;if(state===states.RECORDING)recordedMs=currentMs();clearInterval(clock);recorder.stop();
  }
  async function sendRecording(){
   if(state!==states.PREVIEW||!blob||closed)return;if(api.room()!==room||api.user()?.uid!==user.uid)throw Error('A sala mudou. Grave novamente.');
   const captured=blob,capturedDuration=duration;discard.disabled=true;send.disabled=true;
   try{
    status.hidden = false;
    status.textContent = 'Preparando e enviando áudio…';
    const data = await prepareVoiceRecording(captured, capturedDuration);
    if (closed || api.room() !== room || api.user()?.uid !== user.uid) return;
    const pending = api.db.ref(`salas/${room}/pedidos`).push();
    await pending.set({kind:'social',action:'audio',id:'audio',singer:name(user),singerUid:user.uid,processed:false,timestamp:firebase.database.ServerValue.TIMESTAMP,audio:data,duration:capturedDuration});
    lastAudioRequest = { room, uid: user.uid, key: pending.key };
    if (closed) return;
    setState(states.IDLE);
    watchAudioReceipt(pending.key);
   } catch (error) {
    if (!closed) setState(states.PREVIEW, error.message || 'Não foi possível enviar. Tente novamente.');
   } finally { discard.disabled = false; send.disabled = false; }
  }
  body.append(status,receiptStatus,recorderUi,preview,controls);setState(states.IDLE);
  if (lastAudioRequest?.room === room && lastAudioRequest.uid === user.uid) {
   watchAudioReceipt(lastAudioRequest.key);
  }
  const onPageHide = () => d.close();
  root.addEventListener('pagehide', onPageHide, { once: true });
  d.addEventListener('close', () => root.removeEventListener('pagehide', onPageHide), { once: true });
 }
 let api,room=null,audioRef,challengeRef,clips={},chain=Promise.resolve(),active=null,renderAudio=null,idleTimer=null;
 const host={
  init(options){api=options;dock({...api,host:true});},
  begin(){const next=api.room();if(next===room)return;this.stopAudio();audioRef?.off();challengeRef?.off();room=next;clips={};if(!room)return;audioRef=api.db.ref(`salas/${room}/audioClips`);audioRef.on('value',s=>{clips=s.val()||{};const total=Object.keys(clips).length;if(this.audioView){this.audioView.count.textContent=String(total);this.audioView.count.hidden=!total;this.audioView.refresh();}renderAudio?.();this.scheduleIdle();});challengeRef=api.db.ref(`salas/${room}/challengeState/items`);challengeRef.on('value',s=>root.PartyHost?.challenges(s.val()));},
  handle(req,key){const captured=room;if(!captured)return;chain=chain.catch(()=>{}).then(async()=>{
   const base=api.db.ref(`salas/${captured}`),receipt=base.child('audioReceipts/'+key);
   if((await receipt.once('value')).exists()){await base.child('pedidos/'+key).remove();return;}
   const member=(await base.child('active_users/'+req.singerUid).once('value')).val() || (req.singerUid===api.user()?.uid?api.user():null);
   if(req.action==='invite'||req.action==='inviteReply'){
    const all=(await base.child('socialInvites').once('value')).val()||{};let ok=false,message='Convite indisponível.',activity=null;const changes={['pedidos/'+key]:null};
    if(member&&Number.isFinite(req.timestamp)&&Math.abs(Date.now()-req.timestamp)<180000){
     if(req.action==='invite'){
      const target=typeof req.targetUid==='string'&&!/[.#$\[\]/]/.test(req.targetUid)?(await base.child('active_users/'+req.targetUid).once('value')).val():null;
      if(target?.uid===req.targetUid&&req.targetUid!==req.singerUid&&!Object.values(all).some(i=>(i.targetUid===req.targetUid&&i.status!=='declined')||(i.uid===req.singerUid&&i.status==='pending'))){ok=true;message='Convite enviado!';changes['socialInvites/'+key]={uid:req.singerUid,name:name(member),targetUid:req.targetUid,targetName:name(target),status:'pending'};}
      else message='Essa pessoa já recebeu um convite, ou você tem um convite aguardando.';
     }else{
      const invite=Object.hasOwn(all,req.inviteId)?all[req.inviteId]:null;
      if(invite?.targetUid===req.singerUid&&invite.status==='pending'){ok=true;message=req.accept?'Convite aceito! Escolha uma música no catálogo.':'Convite encerrado.';changes['socialInvites/'+req.inviteId+'/status']=req.accept?'accepted':'declined';
       if (req.accept) {
        const acceptedAt = Date.now();
        changes['socialInvites/'+req.inviteId+'/acceptedAt'] = acceptedAt;
        activity = { type: 'invite-accepted', uid: invite.uid, name: invite.name, targetUid: invite.targetUid, acceptedAt };
       }
      }
     }
    }
    changes['audioReceipts/'+key]={ok,message,at:Date.now()};await base.update(changes);if(activity)root.PartyHost?.activity('invite_'+req.inviteId,activity);return;
   }
   const list=(await base.child('audioClips').once('value')).val()||{};
   const audio = SocialCore.normalizeAudioData(req.audio);
   const automatic=api.autoApproveAudio?.()===true;
   let message=automatic?'Recado aprovado pelo DJ.':'Recado recebido! Aguarde a aprovação do DJ.',ok=true;
   if(!member||!Number.isFinite(req.timestamp)||Math.abs(Date.now()-req.timestamp)>180000||!SocialCore.validAudio({audio,duration:req.duration})){ok=false;message='Recado inválido ou expirado. Grave novamente.';}
   else if(Object.keys(list).length>=20){ok=false;message='A fila de recados está cheia. Aguarde um intervalo.';}
   const status = ok ? (automatic ? 'approved' : 'pending') : 'rejected';
   const changes={['pedidos/'+key]:null,['audioReceipts/'+key]:{ok,status,message,at:Date.now()}};
   if(ok)changes['audioClips/'+key]={uid:req.singerUid,name:name(member),photo:member.photo||'',audio,duration:req.duration,status:automatic?'approved':'pending',at:req.timestamp};
   await base.update(changes);
  }).catch(e=>console.warn('Recado pendente:',e));},
  showAudio(target){
   const body=target||modal('🎙 Recados da festa').body;
   const render=()=>{body.replaceChildren(el('p','Recados aprovados tocam em ordem nos intervalos e também quando não há música na fila.','challenge-muted'));
    if(active)body.append(button('Parar áudio atual',()=>this.stopAudio(true)));
    const entries=Object.entries(clips).sort((a,b)=>a[1].at-b[1].at);
    if(!entries.length)body.append(el('p','Nenhum recado aguardando.'));
    for(const [id,c] of entries){const card=el('div',undefined,'host-inline-item');card.append(el('strong',c.name),el('small',c.status==='approved'?'Aprovado · aguardando reprodução':'Aguardando aprovação'));
     card.append(button('Ouvir',()=>{if(api.busy()||active)throw Error('Aguarde o intervalo entre músicas.');this.play(c,null,false);}));
     if(c.status!=='approved')card.append(button('Aprovar', async () => {
      await api.db.ref(`salas/${room}`).update({
       [`audioClips/${id}/status`]: 'approved',
       [`audioReceipts/${id}`]: { ok: true, status: 'approved', message: 'Recado aprovado pelo DJ.', at: Date.now() }
      });
     }));
     else card.append(button('Reproduzir',()=>{if(api.busy()||active)throw Error('Aguarde o intervalo.');this.play(c,id,false);}));
     card.append(button('Descartar', () => api.db.ref(`salas/${room}`).update({
      [`audioClips/${id}`]: null,
      [`audioReceipts/${id}`]: { ok: false, status: 'rejected', message: 'O DJ descartou este recado.', at: Date.now() }
     })));body.append(card);
    }
   };renderAudio=render;render();
  },
  scheduleIdle(){clearTimeout(idleTimer);idleTimer=setTimeout(()=>this.playIdle(),120);},
  playIdle(){if(!room||active||api.busy())return false;const entry=this.nextApproved();if(!entry){api.resumeAmbient();return false;}this.play(entry[1],entry[0],false);return true;},
  nextApproved(){return Object.entries(clips).filter(([,c])=>c.status==='approved').sort((a,b)=>(a[1].at||0)-(b[1].at||0))[0];},
  beforeNext(proceed){
   if(active){active.proceed=proceed;return true;}
   const entry=this.nextApproved();
   if(!entry)return false;this.play(entry[1],entry[0],true,proceed);return true;
  },
  play(clip,id,transition,proceed){
   if(active)return;
   api.pauseAmbient();
   const audio=new Audio(clip.audio),token={audio,proceed,timer:null,transition,overlay:this.showPlayback(clip)};active=token;audio.volume=.8;
   const clipRef=id?api.db.ref(`salas/${room}/audioClips/${id}`):null;
   token.clipRef=clipRef;token.consume=!!id;
   const finish = () => {
    if (active !== token) return;
    if (id && clip.status === 'approved') {
     token.consume = false;
     delete clips[id];
     root.PartyHost?.activity('audio_'+id, { type: 'audio-played', uid: clip.uid, name: clip.name });
     clipRef.parent.parent.update({
      [`audioClips/${id}`]: null,
      [`audioReceipts/${id}`]: { ok: true, status: 'played', message: 'Seu recado tocou na festa.', at: Date.now() }
     }).catch(console.warn);
    }
    this.stopAudio(true);
   };
   const failed = () => {
    if (active !== token) return;
    token.consume = false;
    if (id) {
     clip.status = 'pending';
     clips[id] = clip;
     clipRef.parent.parent.update({
      [`audioClips/${id}/status`]: 'pending',
      [`audioReceipts/${id}`]: { ok: true, status: 'pending', message: 'A cabine não conseguiu tocar o recado. O DJ pode tentar novamente.', at: Date.now() }
     }).catch(console.warn);
    }
    this.stopAudio(true);
   };
   audio.onended = finish;
   audio.onerror = failed;
   token.timer = setTimeout(() => {
    if (active === token) this.stopAudio(true);
   }, (AUDIO_MAX_SECONDS + 1) * 1000);
   if(id)delete clips[id];
   audio.play().catch(failed);
  },
  stopAudio(continuePlayback=false){
   const token=active;if(!token)return;active=null;clearTimeout(token.timer);token.audio.onended=null;token.audio.onerror=null;token.audio.pause();token.audio.removeAttribute('src');
   token.overlay?.remove();if(token.consume)token.clipRef.remove().catch(console.warn);
   if(continuePlayback){if(token.proceed)token.proceed();else this.scheduleIdle();}
  },
  showPlayback(clip){
   document.querySelector('.voice-playback-overlay')?.remove();
   const overlay=el('div',undefined,'voice-playback-overlay'),avatar=el('div',undefined,'voice-playback-avatar');
   if(clip.photo){const img=el('img');img.src=clip.photo;img.alt='';img.onerror=()=>{img.remove();avatar.textContent=(clip.name||'C')[0].toUpperCase();};avatar.append(img);}else avatar.textContent=(clip.name||'C')[0].toUpperCase();
   const copy=el('div',undefined,'voice-playback-copy');copy.append(el('span','RECADO DE VOZ','voice-playback-label'),el('strong',clip.name||'Participante'));
   const bars=el('div',undefined,'voice-playback-bars');for(let i=0;i<18;i++)bars.append(el('i'));
   overlay.append(avatar,copy,bars);document.getElementById('playerContainer')?.append(overlay);return overlay;
  },
  end(){clearTimeout(idleTimer);this.stopAudio();audioRef?.off();challengeRef?.off();clips={};room=null;}
 };
 root.SocialHost=host;root.SocialMobile={init:dock};
})(window);
