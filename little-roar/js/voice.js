// Spoken lines. Files are made by tools/voices/make_voices.py; an unknown line is simply silent and its caption still shows.
import {VOX} from './voicelines.js';
export const vid=(who,text)=>{let h=2166136261;for(const c of who+'|'+text)h=Math.imul(h^c.codePointAt(0),16777619)>>>0;return h.toString(36)};
export class Voice{
 constructor(sound){this.s=sound;this.buf=new Map();this.packs={};this.end=0;this.n=0;this.wait=0}
 has(who,text){return vid(who,text)in VOX} dur(who,text){return VOX[vid(who,text)]?.[0]||0}
 /** true while a line is loading (briefly) or being heard */
 get on(){const c=this.s.ctx;if(!c||c.state!=='running')return false;return performance.now()<this.wait||c.currentTime<this.end}
 load(id){let p=this.buf.get(id);if(!p){const[,k,o,l]=VOX[id];p=this.pack(k).then(b=>new Promise((y,n)=>this.s.ctx.decodeAudioData(b.slice(o,o+l),y,n)));p.catch(()=>this.buf.delete(id));this.buf.set(id,p);if(this.buf.size>28)this.buf.delete(this.buf.keys().next().value)}return p}
 pack(k){return this.packs[k]||=fetch('assets/voice/v'+k+'.mp3',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()}).catch(e=>{delete this.packs[k];throw e})}
 warm(lines){if(this.s.ctx&&this.s.vol.voice>0)for(const[w,t]of lines||[])if(this.has(w,t))this.load(vid(w,t)).catch(()=>{})}
 say(who,text){this.stop();const c=this.s.ctx,id=vid(who,text);if(!c||!(id in VOX)||!(this.s.vol.voice>0))return false;const n=++this.n,t0=performance.now();this.wait=t0+2500;
  this.load(id).then(b=>{if(n!==this.n)return;this.wait=0;if(performance.now()-t0>2600)return;const s=this.src=c.createBufferSource();s.buffer=b;s.connect(this.s.vox);s.start();this.end=c.currentTime+b.duration;this.s.duck(b.duration)}).catch(()=>{if(n===this.n)this.wait=0});return true}
 level(){const a=this.s.voxA;if(!a||!this.on)return 0;const d=this.d||(this.d=new Uint8Array(a.fftSize));a.getByteTimeDomainData(d);let m=0;for(let i=0;i<d.length;i+=4)m=Math.max(m,Math.abs(d[i]-128));return Math.min(1,m/52)}
 stop(){this.n++;this.wait=0;this.end=0;if(this.src){try{this.src.stop()}catch(e){}this.src=null;this.s.duck(0)}}
}
