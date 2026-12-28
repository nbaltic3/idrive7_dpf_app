'use strict';
// Separate the last attempt from the last successful observation. No active retries.
function attempt(prev,sample,time,ttl){
 const r=Object.assign({time},sample);
 const ok=r.value!=null,refused=/^7F (22|01) 31$/i.test(r.bytes);
 const transport=r.issue==='busy'||r.issue==='transport';
 const missing=!ok&&r.bytes==='--'&&!transport;
 const old=prev||{};
 if(Number.isFinite(r.ms)){
    const a=Object.assign({n:0,sum:0,max:0,busy:0,errors:0},old.timing);
    if(!r.issue){a.n++;a.sum+=r.ms;a.max=Math.max(a.max,r.ms);}
    if(r.issue==='busy')a.busy++;
    if(r.issue==='transport')a.errors++;
    r.timing=a;
 }
 r.ok=(old.ok||0)+Number(ok);
 r.missed=(old.missed||0)+Number(missing);
 r.refused=(old.refused||0)+Number(refused);
 r.other=(old.other||0)+Number(!ok&&!missing&&!refused);
 r.streak=refused?(old.streak||0)+1:0;
 r.loss=missing||transport?(old.loss||0)+1:0;
 r.retry=ok?0:r.streak>=3?Infinity:time+(missing||transport?[2000,5000,10000,30000][Math.min(3,r.loss-1)]:30000);
 r.last=ok?{value:r.value,bytes:r.bytes,time,ttl}:old.last;
 // A refusal, invalid reply or obsolete sample must never be revived by a later timeout.
 r.held=(missing||transport)&&old.last&&(old.value!=null||old.held)&&time-old.last.time<old.last.ttl&&
        !['regen','rpm','variant','support'].includes(r.key);
 return r;
}
function observePlaceholder(r,prev,reference){
 // A repeated exact 0A AB while another temperature changes is evidence for review only.
 if(!/^62 55 (C8|CE) 0A AB$/.test(r.bytes)&&!r.held)return;
 if(r.held||!Number.isFinite(reference)){
    if(prev)for(const k of ['suspect','repeat','initial','changed'])r[k]=prev[k];
    return;
 }
 r.repeat=((prev&&prev.repeat)||0)+1;
 r.initial=r.repeat===1?reference:prev.initial;
 r.changed=reference!==r.initial||!!(prev&&prev.changed);
 r.suspect=r.repeat>=3&&r.changed;
 if(r.suspect)r.retry=r.last.time+30000;
}
function age(r,time){
 const seconds=r.last?Math.floor(Math.max(0,time-r.last.time)/1000):null;
 return Object.assign({},r,{seconds,held:!!(r.held&&time-r.last.time<r.last.ttl)});
}
module.exports={attempt,observePlaceholder,age};
