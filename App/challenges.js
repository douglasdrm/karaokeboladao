(function(root){
 'use strict';
 const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const btn=(text,action)=>{const b=el('button',text,'challenge-btn');b.type='button';b.onclick=async()=>{b.disabled=true;try{await action();}catch(e){alert(e.message||'Não foi possível concluir.');}finally{b.disabled=false;}};return b;};
 const name=u=>u?.customName||u?.name||u?.displayName||'Participante';const authorLabel = c => c.authorRole==='dj' ? `DJ ${c.authorName}` : c.authorName;
 function ui(api){
  let room=null,uid=null,ref=null,state={},info=null,seen=new Map(),dialog=null,listBody=null,mode=null,hostDetails=null,hostCount=null;
  let sessionNotified = new Set(), unread = new Map(), toastTimer, toast = null, mobileCount;
  let pendingChallenge = api.host ? null : new URLSearchParams(root.location.search).get('challenge');
  const dock=el('div',undefined,api.host?'challenge-host-dock':'challenge-mobile-dock');
  const launch=btn('Desafios da festa',showList);launch.className='challenge-launch';
  const caption=el('small','Lance uma música ou aceite um desafio.');launch.append(caption);dock.append(launch);
  const announcement=el('div','','challenge-announcement');announcement.hidden=true;announcement.setAttribute('role','status');announcement.setAttribute('aria-live','polite');
  if(api.host){
   launch.classList.add('interaction-chip','host-action-card');
   const icon=el('span',undefined,'interaction-chip-icon');icon.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2c1 4-2 5-2 8 0 1.5 1 2.5 2.5 2.5 2 0 3.5-1.7 3.5-4.5 3 2.5 4 5.2 3 8a8 8 0 1 1-14-7c0 3 1.5 4.5 3 4.5C7 8 10 6 13 2Z"/></svg>';
   const copy=el('span',undefined,'host-action-copy');copy.append(el('span','Desafios da festa','interaction-chip-label'),caption);launch.replaceChildren(icon,copy);
   let panel=api.mount().querySelector('.host-interaction-panel');
   if(!panel){panel=el('section',undefined,'host-interaction-panel');panel.append(el('h4','INTERAÇÃO DA FESTA'),el('div',undefined,'host-interaction-actions'));api.mount().prepend(panel);}
   hostCount=el('span','0','interaction-count');hostCount.hidden=true;const chevron=el('i',undefined,'fas fa-chevron-down interaction-chevron');launch.append(hostCount,chevron);launch.setAttribute('aria-expanded','false');
   hostDetails=el('div',undefined,'host-action-details');hostDetails.hidden=true;dock.append(hostDetails,announcement);panel.querySelector('.host-interaction-actions').prepend(dock);
  }else{
   let shell=api.mount().querySelector('.interaction-section');if(!shell){shell=el('section',undefined,'interaction-section');shell.setAttribute('aria-label','Interação');shell.append(el('h2','INTERAÇÃO'),el('div',undefined,'interaction-track'));api.mount().prepend(shell);}
   launch.classList.add('interaction-chip');launch.innerHTML='<span class="interaction-chip-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2c1 4-2 5-2 8 0 1.5 1 2.5 2.5 2.5 2 0 3.5-1.7 3.5-4.5 3 2.5 4 5.2 3 8a8 8 0 1 1-14-7c0 3 1.5 4.5 3 4.5C7 8 10 6 13 2Z"/></svg></span><span class="interaction-chip-label">Desafios</span>';
   mobileCount = el('span', '0', 'challenge-unread-count');
   mobileCount.hidden = true;
   launch.append(mobileCount);
   shell.querySelector('.interaction-track').prepend(dock);shell.append(announcement);
  }
  let screenBar=null;
  // O acesso aos desafios permanece no painel lateral. A faixa inferior fica
  // reservada às informações públicas da festa.
  const visible=c=>ChallengeCore.canView(c,uid,api.host?uid:null);
  function dialogBox(title){
   if(dialog){dialog.close();dialog.remove();}listBody=null;mode=null;
   dialog=el('dialog',undefined,'challenge-dialog');
   const close=btn('Fechar',()=>dialog.close());close.classList.add('challenge-close');dialog.append(close,el('h2',title));
   const opened=dialog;
   dialog.addEventListener('close',()=>{if(dialog===opened){mode=null;listBody=null;dialog=null;}opened.remove();});
   document.body.append(dialog);dialog.showModal();const body=el('div');dialog.append(body);return body;
  }
  function notificationStorageKey() { return 'karaoke_challenge_alerts:' + room + ':' + uid; }
  function loadNotifications() {
   try { return new Set(JSON.parse(sessionStorage.getItem(notificationStorageKey()) || '[]')); }
   catch { return new Set(); }
  }
  function saveNotifications() {
   try { sessionStorage.setItem(notificationStorageKey(), JSON.stringify([...sessionNotified].slice(-200))); }
   catch {}
  }
  function updateUnreadCount() {
   if (!mobileCount) return;
   mobileCount.textContent = String(unread.size);
   mobileCount.hidden = unread.size === 0;
   if (root.updateDiversaoBadge) root.updateDiversaoBadge('desafios', unread.size);
   launch.setAttribute('aria-label', unread.size ? `Desafios, ${unread.size} novos` : 'Desafios');
  }
  function hideChallengeToast() {
   clearTimeout(toastTimer);
   toast?.remove();
   toast = null;
  }
  function openChallenge(id) {
   if (!uid || !room || !state.items?.[id] || !visible(state.items[id])) return;
   showList();
   const card = [...(listBody?.querySelectorAll('[data-challenge-id]') || [])].find(node => node.dataset.challengeId === id);
   card?.scrollIntoView({ block: 'nearest' });
  }
  function routeChallenge(id) {
   pendingChallenge = id;
   if (room && uid && state.items?.[id] && visible(state.items[id])) {
    pendingChallenge = null;
    openChallenge(id);
   }
  }
  if (!api.host && navigator.serviceWorker) {
   navigator.serviceWorker.addEventListener('message', event => {
    if (event.data?.type === 'OPEN_CHALLENGE' && event.data.room === api.room()) routeChallenge(event.data.challengeId);
   });
  }
  function showChallengeToast(events) {
   if (!events.length) return;
   const latest = events[events.length - 1];
   const title = latest.kind === 'directed' ? 'Desafio para você!' : latest.kind === 'group' ? 'Convite para cantar!' : 'Novo desafio da festa!';
   const song = latest.challenge.suspense && latest.challenge.status === 'open'
    ? 'Música surpresa de ' + latest.challenge.artist
    : latest.challenge.title + ' — ' + latest.challenge.artist;
   const sender = latest.kind === 'group' ? latest.challenge.members?.[latest.challenge.leaderUid]?.name || 'Alguém da festa' : authorLabel(latest.challenge);
   const message = sender + ': ' + song;
   hideChallengeToast();
   toast = el('aside', undefined, 'challenge-notice');
   toast.setAttribute('role', 'status');
   const copy = el('div', undefined, 'challenge-notice-copy');
   copy.append(el('strong', title), el('p', message));
   if (events.length > 1) copy.append(el('small', `${events.length} novos desafios ou convites`));
   const actions = el('div', undefined, 'challenge-notice-actions');
   const view = el('button', events.length > 1 ? 'Ver desafios' : 'Ver desafio');
   view.type = 'button';
   view.onclick = () => {
    hideChallengeToast();
    if (events.length > 1) showList(); else openChallenge(latest.challenge.id);
   };
   const dismiss = el('button', 'Fechar');
   dismiss.type = 'button';dismiss.onclick = hideChallengeToast;
   actions.append(view, dismiss);
   toast.append(copy, actions);
   const opened = [...document.querySelectorAll('dialog[open]')].at(-1);
   (opened || document.body).append(toast);
   toastTimer = setTimeout(hideChallengeToast, 12000);
   try { if (navigator.vibrate) navigator.vibrate([180, 100, 180]); } catch {}
   if (document.hidden && 'Notification' in root && Notification.permission === 'granted' && navigator.serviceWorker) {
    const noticeRoom = room, noticeUid = uid;
    navigator.serviceWorker.ready.then(reg => {
     if (room !== noticeRoom || uid !== noticeUid) return;
     return Promise.all(events.map(({ challenge, kind }) => {
      if (ChallengeCore.notificationKind(state.items?.[challenge.id], noticeUid) !== kind) return;
      const alertTitle = kind === 'directed' ? 'Desafio para você!' : kind === 'group' ? 'Convite para cantar!' : 'Novo desafio da festa!';
      const alertSong = challenge.suspense && challenge.status === 'open' ? 'Música surpresa de ' + challenge.artist : challenge.title + ' — ' + challenge.artist;
      return reg.showNotification(alertTitle, {
       body: alertSong,
       tag: 'challenge-' + noticeRoom + '-' + challenge.id + '-' + kind,
       icon: new URL('Assets/brand/icon-192.png', reg.scope).href,
       data: { type: 'challenge', room: noticeRoom, challengeId: challenge.id }
      });
     }));
    }).catch(() => {});
   }
  }
  function updateChallengeNotifications(items) {
   const eligible = new Map(items.map(challenge => [challenge.id, ChallengeCore.notificationKind(challenge, uid)]).filter(([,kind]) => kind));
   for (const id of unread.keys()) if (!eligible.has(id)) unread.delete(id);
   const events = [];
   for (const challenge of items) {
    const kind = eligible.get(challenge.id);
    if (!kind) continue;
    const key = challenge.id + ':' + kind;
    if (sessionNotified.has(key)) continue;
    sessionNotified.add(key);
    if (mode !== 'list') unread.set(challenge.id, kind);
    events.push({challenge, kind});
   }
   if (events.length) {
    saveNotifications();
    showChallengeToast(events);
   } else if (!unread.size && mode !== 'list') hideChallengeToast();
   updateUnreadCount();
  }
  function sync(){
   const u=api.user(),r=api.room();if(r===room&&u?.uid===uid){if(mode==='list')renderList();return;}
   ref?.off();room=r;uid=u?.uid||null;state={};seen.clear();announcement.hidden=true;
   clearTimeout(info);unread.clear();hideChallengeToast();updateUnreadCount();
   sessionNotified = uid && room && !api.host ? loadNotifications() : new Set();
   if(dialog)dialog.close();dock.hidden=!uid||!room;
   if(!uid||!room)return;
   const capturedRoom=room,capturedUid=uid;ref=api.db.ref(`salas/${room}/challengeState`);
   let initial=true;
   ref.on('value',snap=>{
    if(room!==capturedRoom||uid!==capturedUid)return;
    state=snap.val()||{};
    const items=Object.values(state.items||{}).filter(visible),open=items.filter(ChallengeCore.open);
    caption.textContent=state.available===false?'Cabine desconectada. Aguarde o DJ.':`${open.length} desafio(s) aberto(s) · toque para participar`;if(hostCount){hostCount.textContent=String(open.length);hostCount.hidden=!open.length;}
    if(screenBar)screenBar.textContent='Desafios da festa · '+open.length+' aberto(s)';
    const changes=items.filter(c=>seen.get(c.id)!==c.status && (c.status==='open'||c.status==='forming'||c.status==='queued'||c.status==='declined'));
    if (!api.host) updateChallengeNotifications(items);
    if(!initial&&changes.length){
     const c=changes.sort((a,b)=>(b.updatedAt||b.createdAt)-(a.updatedAt||a.createdAt))[0];
     const who=Object.values(c.members||{}).map(m=>m.name).join(' e ');
     const target=c.targetUid?` ${c.targetName}`:' a galera';
     const text=c.status==='declined'?`${c.targetName} recusou o desafio de ${authorLabel(c)}`:c.status==='queued'?`${who} aceitou: ${c.title} — ${c.artist}`:c.status==='forming'?`${authorLabel(c)}: desafio aguardando confirmação do grupo`:`${authorLabel(c)} desafiou${target}: ${c.suspense?'música surpresa de '+c.artist:c.title+' — '+c.artist}`;
     announcement.textContent=text;announcement.hidden=false;
     if(screenBar)screenBar.textContent=text;
     clearTimeout(info);info=setTimeout(()=>{announcement.hidden=true;},12000);
    }
    initial=false;seen=new Map(items.map(c=>[c.id,c.status]));
    if(mode==='list')renderList();
    if (!api.host && pendingChallenge && state.items?.[pendingChallenge] && visible(state.items[pendingChallenge])) routeChallenge(pendingChallenge);
   },()=>{caption.textContent='Não foi possível carregar os desafios. Confira a conexão.';});
  }
  sync();const timer=setInterval(sync,1000);root.addEventListener('pagehide',()=>{clearInterval(timer);clearTimeout(info);hideChallengeToast();ref?.off();});
  async function send(action,extra={}){
   sync();if(!uid||!room)throw Error('Faça login e entre na sala para participar.');
   if(root.ensureRoomPresence&&!(await root.ensureRoomPresence()))throw Error('Ainda estamos conectando você à sala. Tente novamente em alguns segundos.');
   if(state.available!==true)throw Error('Aguarde a cabine do DJ se conectar aos desafios.');
   const r=room,u=uid;
   const pending=api.db.ref(`salas/${r}/pedidos`).push();
   const ack=api.db.ref(`salas/${r}/challengeState/receipts/${pending.key}`);
   let callback,timeout;
   const result=new Promise((resolve,reject)=>{
    callback=s=>{const v=s.val();if(v?.uid===u){v.ok?resolve(v):reject(Error(v.message));}};
    ack.on('value',callback,error=>reject(error));
    timeout=setTimeout(()=>reject(Error('A cabine ainda não confirmou. Confira a lista antes de tentar novamente.')),20000);
   });
   // Attach a rejection handler immediately while the inbox write is pending.
   result.catch(()=>{});
   try{
    await pending.set({kind:'challenge',id:'challenge',singer:name(api.user()),singerUid:u,processed:false,timestamp:firebase.database.ServerValue.TIMESTAMP,action,...extra});
    return await result;
   }finally{clearTimeout(timeout);ack.off('value',callback);}
  }
  function renderList(){
   if(!listBody)return;listBody.replaceChildren();
   const items=Object.values(state.items||{}).filter(c=>visible(c)&&!['cancelled','expired'].includes(c.status)).sort((a,b)=>b.createdAt-a.createdAt);
   const hasOwnOpen=items.some(c=>c.authorUid===uid&&ChallengeCore.open(c));
   const actionsRow=el('div',undefined,'challenge-actions-row');
   actionsRow.append(btn(hasOwnOpen?'＋ Lançar outro desafio':'＋ Lançar um desafio',()=>compose()));
   if (!api.host && 'Notification' in root && navigator.serviceWorker) {
    const granted=Notification.permission === 'granted';
    const notifBtn=btn(granted ? '' : 'Ativar notificações', async () => {
     const permission = window.KaraokePush ? await window.KaraokePush.enable() : await Notification.requestPermission();
     if (permission === 'granted') renderList();
    });
    notifBtn.classList.add('challenge-notif-btn');
    notifBtn.innerHTML='<i class="fas '+(granted?'fa-bell':'fa-bell-slash')+'" aria-hidden="true"></i>'+(granted?'':' Ativar notificações');
    notifBtn.title=granted ? 'Notificações ativadas' : 'Ativar notificações de desafios';
    notifBtn.setAttribute('aria-label',notifBtn.title);
    actionsRow.append(notifBtn);
   }
   listBody.append(actionsRow);
   if(state.available!==true)listBody.append(el('p','A cabine está desconectada. Os desafios ficam disponíveis quando o DJ retornar.','challenge-feedback'));
   if(!items.length)listBody.append(el('p','Ainda não há desafios. Escolha uma música e convide a galera!','challenge-muted'));
   for(const c of items){
    const card=el('article',undefined,'challenge-card');
    card.dataset.challengeId=c.id;
    if(c.targetUid)card.classList.add('challenge-directed');
    if(c.status==='forming'&&c.members?.[uid]&&!c.members[uid].confirmed)card.classList.add('challenge-invite');
    card.append(el('h3',c.targetUid?`${authorLabel(c)} desafiou ${c.targetName}`:`${authorLabel(c)} desafiou a galera`));
    if(c.targetUid)card.append(el('span','DESAFIO DIRECIONADO','challenge-directed-badge'));
    card.append(el('p',c.suspense&&c.status==='open'?'Música surpresa':c.title,'challenge-hero'),el('p',c.artist));
    if(c.note&&!c.noteHidden)card.append(el('p',c.note,'challenge-note'));
    const actions=el('div',undefined,'challenge-actions');
    if(c.status==='open'&&(!c.targetUid||c.targetUid===uid)){
     actions.append(btn(c.suspense?'Revelar e decidir':'Eu aceito!',()=>accept(c,false)),btn('Aceito, mas quero companhia!',()=>accept(c,true)));
     if(c.targetUid===uid)actions.append(btn('Agora não',()=>send('decline',{challengeId:c.id})));
    }
    if(c.status==='open'&&c.targetUid&&!api.users()?.[c.targetUid]?.uid&&(c.authorUid===uid||api.host))card.append(el('p','A pessoa desafiada saiu da sala. Você pode cancelar o desafio.','challenge-feedback'));
    if(c.status==='forming'){
     card.append(el('p','Grupo: '+Object.values(c.members||{}).map(m=>m.name+(m.confirmed?' (confirmado)':' · aguardando')).join(' / '),'challenge-muted'));
     if(c.members?.[uid]&&!c.members[uid].confirmed)actions.append(btn('Ver música e confirmar convite',()=>confirmInvite(c)));
     if(c.members?.[uid])actions.append(btn(c.leaderUid===uid?'Liberar desafio':'Não vou participar',()=>send('release',{challengeId:c.id})));
    }
    if(['ready','queued','completed'].includes(c.status))card.append(el('p',(c.status==='completed'?'Desafio concluído por ':c.status==='ready'?'Preparando entrada na fila: ':'Na fila: ')+Object.values(c.members||{}).map(m=>m.name).join(' e '),'challenge-counter'));
    if(c.status==='skipped')card.append(el('p','Apresentação encerrada.','challenge-muted'));
    if(c.status==='declined')card.append(el('p',`${c.targetName} preferiu não aceitar este desafio.`,'challenge-muted'));
    if(ChallengeCore.open(c)&&(c.authorUid===uid||api.host))actions.append(btn(api.host?'Remover desafio':'Cancelar desafio',()=>send('cancel',{challengeId:c.id})));
    if(api.host&&c.note&&!c.noteHidden)actions.append(btn('Ocultar recado',()=>send('hideNote',{challengeId:c.id})));
    if(c.status!=='declined')for(const emoji of ['🔥','👏','😂']){const count=Object.values(c.reactions||{}).filter(v=>v===emoji).length;actions.append(btn(`${emoji} ${count}`,()=>send('react',{challengeId:c.id,emoji})));}
    card.append(actions);listBody.append(card);
   }
  }
  function showList(){sync();if(!uid)return alert('Faça login para participar.');if(api.host&&hostDetails){const opening=hostDetails.hidden;(dock.closest('.host-interaction-actions')||dock).querySelectorAll('.host-action-details').forEach(node=>{node.hidden=true;node.previousElementSibling?.setAttribute('aria-expanded','false');});hostDetails.hidden=!opening;launch.setAttribute('aria-expanded',String(opening));if(!opening){listBody=null;mode=null;return;}listBody=hostDetails;mode='list';renderList();return;}unread.clear();updateUnreadCount();hideChallengeToast();listBody=dialogBox('Desafios da festa');mode='list';renderList();}
  function songInfo(body,c){body.append(el('p',c.title,'challenge-hero'),el('p',c.artist),el('p','A música só entra na fila depois da confirmação de todos. A ordem normal será respeitada.','challenge-muted'));}
  function confirmInvite(c){const body=dialogBox('Seu convite para cantar');songInfo(body,c);body.append(btn('Confirmar minha participação',async()=>{await send('confirm',{challengeId:c.id,revealed:true});showList();}),btn('Voltar',showList));}
  function accept(c,group){
   const body=dialogBox(group?'Quem vai cantar com você?':'Aceitar desafio');songInfo(body,c);
   const choices=[];
   if(group){body.append(el('p','Você + até duas pessoas. Cada convidado confirma no próprio celular.','challenge-muted'));
    for(const [id,u] of Object.entries(api.users()||{})){if(id===uid||!u.uid)continue;const label=el('label');const box=el('input');box.type='checkbox';label.append(box,document.createTextNode(name(u)));body.append(label);choices.push({id,box});}
    if(!choices.length)body.append(el('p','Nenhum outro participante com login está disponível agora.','challenge-feedback'));
   }
   body.append(btn(group?'Enviar convites':'Confirmar: eu vou cantar',async()=>{
    const partners=choices.filter(c=>c.box.checked).map(c=>c.id);if(group&&(!partners.length||partners.length>2))throw Error('Selecione uma ou duas pessoas.');
    await send('accept',{challengeId:c.id,partners,revealed:true});showList();
   }),btn('Voltar',showList));
  }
  function compose(selected){
   sync();if(!uid||!room)return alert('Faça login e entre na sala para desafiar.');
   const body=dialogBox('Lançar desafio');let song=selected;
   const selectedLabel=el('p',song?`${song.title} — ${song.artist}`:'Selecione uma música do catálogo.','challenge-hero');body.append(selectedLabel);
   const search=el('input');search.placeholder='Buscar música, artista ou código';search.setAttribute('aria-label','Buscar música para desafiar');body.append(search);
   const results=el('div',undefined,'challenge-results');body.append(results);
   search.oninput=()=>{results.replaceChildren();const q=search.value.trim().toLocaleLowerCase();if(q.length<2)return;(api.catalog()||[]).filter(s=>`${s.id} ${s.title} ${s.artist}`.toLocaleLowerCase().includes(q)).slice(0,20).forEach(s=>results.append(btn(`${s.title} — ${s.artist}`,()=>{song=s;selectedLabel.textContent=`${s.title} — ${s.artist}`;results.replaceChildren();search.value='';})));};
   const targetLabel=el('label','Quem você quer desafiar?');const target=el('select');target.setAttribute('aria-label','Destinatário do desafio');
   const publicOption=el('option','Toda a galera (desafio público)');publicOption.value='';target.append(publicOption);
   for(const [id,u] of Object.entries(api.users()||{})){if(id===uid||u.uid!==id)continue;const option=el('option',name(u));option.value=id;target.append(option);}
   targetLabel.append(target);body.append(targetLabel);
   const label=el('label','Recado ou pista (até 140 caracteres)');const note=el('textarea');note.maxLength=140;note.rows=2;label.append(note);body.append(label);
   const surprise=el('input');surprise.type='checkbox';const l=el('label');l.append(surprise,document.createTextNode('Suspense: mostrar artista e pista; revelar a música antes do aceite.'));body.append(l);
   const submit=btn('Lançar desafio',async()=>{if(!song)throw Error('Selecione uma música.');await send('create',{songId:String(song.id),authorRole: api.host ? 'dj' : 'singer',note:note.value,suspense:surprise.checked,...(target.value?{targetUid:target.value}:{})});showList();});
   body.append(el('p','O desafio só entra na fila depois que alguém aceitar. Desafios direcionados podem ser recusados.','challenge-muted'),submit);
  }
  return {compose,showList,sync};
 }
 let hostApi,hostRoom=null,chain=Promise.resolve(),connectionRef=null,closed=false;
 const host={
  init(api){hostApi=api;this.view=ui({...api,host:true});},
  async begin(){
   const room=hostApi.room();if(!room||room===hostRoom)return;hostRoom=room;closed=false;
   connectionRef?.off();connectionRef=hostApi.db.ref('.info/connected');
   connectionRef.on('value',async s=>{if(!s.val()||closed||hostRoom!==room)return;const ref=hostApi.db.ref(`salas/${room}/challengeState/available`);try{await ref.onDisconnect().set(false);await ref.set(true);await host.flush(room);}catch(e){console.warn('Desafios:',e.message);}});
   this.view.sync();
  },
  handle(req,key){
   const room=hostRoom;if(!room)return;
   chain=chain.catch(()=>{}).then(async()=>{
    const rootRef=hostApi.db.ref(`salas/${room}`);
    const snap=await rootRef.child('active_users').once('value');
    const members=snap.val()||{};const user=hostApi.user();if(!user)return;
    members[user.uid]={uid:user.uid,name:name(user)};
    const songs=Object.fromEntries(hostApi.catalog().map(s=>[String(s.id),s]));
    const now=Date.now();
    await rootRef.child('challengeState').transaction(current=>ChallengeCore.reduce(current,{...req,key,uid:req.singerUid},{members,songs,hostUid:user.uid,now,active:!closed&&hostRoom===room&&current?.available===true}));
    await host.flush(room);
    await rootRef.child('pedidos/'+key).remove();
   }).catch(e=>console.warn('Desafio ainda não confirmado:',e.message));
  },
  async flush(room){
   if(closed||hostRoom!==room)return;
   const base=hostApi.db.ref(`salas/${room}`),snap=await base.child('challengeState/items').once('value');
   for(const c of Object.values(snap.val()||{})){
    const req=ChallengeCore.request(c);
    if(req)await base.child('pedidos/challenge_'+c.id).transaction(current=>
     current && !current.kind && current.challengeId===c.id && current.singerUid===req.singerUid && current.id===req.id ? current : req);
   }
  },
  async validatedRequest(req,key){
   if(!req.challengeId||key!=='challenge_'+req.challengeId)return null;
   const snap=await hostApi.db.ref(`salas/${hostRoom}/challengeState/items/${req.challengeId}`).once('value');const c=snap.val();
   if(!c||!['ready','queued'].includes(c.status))return null;
   return {...ChallengeCore.request({...c,status:'ready'}),processed:req.processed};
  },
  queued(id){if(id&&hostRoom)hostApi.db.ref(`salas/${hostRoom}/challengeState/items/${id}`).transaction(c=>{if(c?.status==='ready'){c.status='queued';c.updatedAt=Date.now();}return c;}).catch(console.warn);},
  complete(id,status='completed'){if(id&&hostRoom)hostApi.db.ref(`salas/${hostRoom}/challengeState/items/${id}`).transaction(c=>{if(c&&['ready','queued'].includes(c.status)){c.status=status;c.updatedAt=Date.now();}return c;}).catch(console.warn);},
  async end(){closed=true;connectionRef?.off();if(!hostRoom)return;await hostApi.db.ref(`salas/${hostRoom}/challengeState`).transaction(s=>{if(!s)return s;s.available=false;Object.values(s.items||{}).forEach(c=>{if(ChallengeCore.open(c))c.status='expired';});return s;});hostRoom=null;}
 };
 root.ChallengeHost=host;root.ChallengeMobile={init(api){this.view=ui(api);},compose(song){this.view?.compose(song);}};
})(window);
