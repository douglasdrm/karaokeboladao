(function(root){
 'use strict';
 const AUDIO_MAX_SECONDS=8;
 const AUDIO_MAX_DATA_LENGTH = 220000;
 const weights=Object.freeze({solo:10,duet:8,group:6,challenge:10,challenger:5,streak:3,recruit:5,receivedVote:2,popular:5,popularThreshold:5,audio:3});
 const clean=v=>String(v||'Participante').replace(/[<>]/g,'').trim().slice(0,80);
 function ranking(songs,activities={},challenges={}){
  const people=Object.create(null);
  function person(uid,name){if(!uid)return null;return people[uid] ||= {uid,name:clean(name),songs:0,groups:0,challenges:0,launched:0,receivedVotes:0,streak:0,recruits:0,audios:0,points:0};}
  let prior=new Map();
  const latestCompletedStart = new Map();
  for(const song of Object.values(songs||{}).sort((a,b)=>(a.startedAt||0)-(b.startedAt||0))){
   if(song.status!=='completed')continue;
   const singers=Object.entries(song.participants||{}),ids=new Set(singers.map(([id])=>id));
   const count=Math.max(ids.size,song.performerCount||0),next=new Map(),votes=Object.keys(song.voters||{}).filter(id=>!ids.has(id)).length;
   for(const [uid,name] of singers){const p=person(uid,name),sequence=(prior.get(uid)||0)+1;next.set(uid,sequence);p.songs++;p.points+=count===1?weights.solo:count===2?weights.duet:weights.group;
    if(count>1)p.groups++;if(song.challenge?.id){p.challenges++;p.points+=weights.challenge;}
    if(sequence>1){p.streak=Math.max(p.streak,sequence);p.points+=weights.streak;}
    if (Number.isFinite(song.startedAt)) latestCompletedStart.set(uid, song.startedAt);
    p.receivedVotes+=votes;p.points+=votes*weights.receivedVote;if(votes>=weights.popularThreshold)p.points+=weights.popular;
   }prior=next;
  }
  for(const c of Object.values(challenges||{})){if(c.status==='cancelled')continue;const p=person(c.authorUid,c.authorName);if(p){p.launched++;p.points+=weights.challenger;}}
  const recruited=new Set();
  for (const activity of Object.values(activities || {})) {
   if (activity.type === 'audio-played') {
    const speaker = person(activity.uid, activity.name);
    if (speaker) { speaker.audios++; speaker.points += weights.audio; }
   }
   if (activity.type !== 'invite-accepted' || !Number.isFinite(activity.acceptedAt)) continue;
   const { targetUid } = activity;
   const performedAt = latestCompletedStart.get(targetUid);
   if (targetUid === activity.uid || recruited.has(targetUid) || !(performedAt >= activity.acceptedAt)) continue;
   const recruiter = person(activity.uid, activity.name);
   if (!recruiter) continue;
   recruited.add(targetUid);
   recruiter.recruits++;
   recruiter.points += weights.recruit;
  }
  return Object.values(people).sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name,'pt-BR'));
 }
 function audioMimeType(value) {
  const type = String(value || '').split(';')[0].trim().toLowerCase();
  if (type === 'audio/x-wav' || type === 'audio/wave') return 'audio/wav';
  return ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/wav'].includes(type) ? type : '';
 }
 function normalizeAudioData(value) {
  if (typeof value !== 'string' || value.length > AUDIO_MAX_DATA_LENGTH) return null;
  // Ignore codec metadata only; the actual container and base64 payload are kept intact.
  // A quoted codec list may include commas, so locate the base64 marker instead.
  const match = /^data:(audio\/(?:webm|ogg|mp4|wav|x-wav|wave))(?:\s*;\s*codecs\s*=\s*(?:"[a-z0-9.,_ -]+"|[a-z0-9.,_-]+))?\s*;\s*base64,/i.exec(value);
  if (!match) return null;
  const payload = value.slice(match[0].length);
  if (!payload || payload.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(payload)) return null;
  return `data:${audioMimeType(match[1])};base64,${payload}`;
 }
 function validAudio(req) {
  return Boolean(req && normalizeAudioData(req.audio)) && Number.isFinite(req.duration)
   && req.duration > 0 && req.duration <= AUDIO_MAX_SECONDS;
 }
 function audioWav(buffer) {
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, index) => buffer.getChannelData(index));
  const rate = buffer.sampleRate;
  if (rate !== 8000 || !channels.length || !buffer.length) throw Error('Não foi possível preparar o áudio para envio.');
  const length = Math.min(buffer.length, rate * AUDIO_MAX_SECONDS);
  const bytes = new ArrayBuffer(44 + length * 2);
  const view = new DataView(bytes);
  const fourcc = (offset, value) => Array.from(value).forEach((char, index) => view.setUint8(offset + index, char.charCodeAt(0)));
  fourcc(0, 'RIFF'); view.setUint32(4, bytes.byteLength - 8, true);
  fourcc(8, 'WAVE'); fourcc(12, 'fmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true);
  view.setUint16(22, 1, true); view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true);
  view.setUint16(34, 16, true); fourcc(36, 'data'); view.setUint32(40, length * 2, true);
  for (let index = 0; index < length; index++) {
   const sample = Math.max(-1, Math.min(1, channels.reduce((sum, channel) => sum + channel[index], 0) / channels.length));
   view.setInt16(44 + index * 2, Math.round(sample * (sample < 0 ? 32768 : 32767)), true);
  }
  return bytes;
 }
 const api={weights,ranking,clean,validAudio,audioMimeType,normalizeAudioData,audioWav};root.SocialCore=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
