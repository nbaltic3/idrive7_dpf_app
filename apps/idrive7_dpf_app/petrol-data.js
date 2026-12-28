'use strict';
// Standard OBD service 01. Require PID support before querying individual readings.
const quality=require('./petrol-quality');
const fields={
 rpm:['0C',2,.25,0,'rpm'], engineLoad:['04',1,100/255,0,'%'], coolant:['05',1,1,-40,'°C'],
 timing:['0E',1,.5,-64,'°BTDC'], pressure:['0B',1,1,0,'kPa'], intake:['0F',1,1,-40,'°C'],
 air:['10',2,.01,0,'g/s'], throttle:['11',1,100/255,0,'%'],ambient:['33',1,1,0,'kPa'],
 rail:['23',2,.1,0,'bar'],lambda:['24',2,1/32768,0,'λ'], target:['44',2,1/32768,0,'λ'],
 oil:['5C',1,1,-40,'°C'],cat:['3C',2,.1,-40,'°C']
};
function create(link,now,two=()=>false,rate=()=>2,sleep) {
 const {create,lifetime}=require('./petrol-dids');
 const queue=require('./petrol-poll').create(now,rate,sleep);
 const dme=create(link,now,two,rate,queue);
 const {DidReader}=require('./kit/dids');
 const allowed=new Set([0,32,64,0x34,...Object.keys(fields).map(k=>parseInt(fields[k][0],16))]);
 const physical=(ecu,sid,data,ms,match)=>{
    if(ecu!==18||sid!==1||data.length!==1||!allowed.has(data[0])) throw Error('Unsupported request');
    return link.diag.physical(ecu,sid,data,ms,match,{maxRetries:0,callTimeoutMs:1000,pendingTimeoutMs:1500,hardTimeoutMs:3000});
 };
 const values={},raw={},masks={},retry={};
 let cursor=0,rotation=0,checkedLambda=false;
 const kTTL=key=>key==='rpm'?15000:lifetime(rate(),rotation);
 async function read(key,spec,active){
    const [obd,bytes,factor,offset,unit]=spec;
    const c={obd,bytes,factor,offset,timeoutMs:1000};
    // DidReader returns null for a negative reply as well as a timeout.
    // Measure the actual transport below the decoder instead.
    let timing;
    const reader=new DidReader({physical:async(...args)=>{
        timing=await queue.read(active,()=>physical(...args));
        return timing&&timing.data;
    }},{ecu:18});
    let v=await reader.read(c);
    if(!timing||!active())return null;
    const r=reader.raws[reader.key(c)];
    if(!r.bytes||r.bytes.split(' ').length!==(obd==='24'||obd==='34'?6:bytes+2))v=null;
    raw[obd]=quality.attempt(raw[obd],{bytes:r.bytes||'--',value:v,unit,key,issue:timing.issue,ms:timing.ms},now(),kTTL(key));
    return v;
 }
 async function poll(active,keys,bank){
    if(!active()||!keys.length)return;
    queue.begin();
    try{await cycle(active,keys,bank);}finally{queue.finish();}
 }
 async function cycle(active,keys,bank){
    const chart=bank!=null&&keys.includes('lambda');
    // Use outlet temperature only after the preferred chart source is unavailable.
    if(chart&&checkedLambda&&!Number.isFinite(snapshot(false).lambda))keys=keys.concat('outlet');
    await dme.poll(active,keys,bank);
    if(chart&&active())checkedLambda=true;
    if(!active()||!queue.allowed(true)||!keys.some(k=>fields[k]))return;
    // Avoid a redundant OBD sensor request while the BMW reading is fresh.
    const useDmeLambda=keys.includes('lambda')&&Number.isFinite(dme.snapshot(false).lambda);
    if(bank!=null && useDmeLambda)return;
    const extra=Array.from(new Set(keys.filter(k=>fields[k]&&k!=='rpm'&&!(k==='lambda'&&useDmeLambda))));
    rotation=extra.length;
    // A missing RPM reply must not keep stopping every batch before the other PIDs.
    const wanted=extra.slice(0,4).map((_,i)=>extra[(cursor+i)%extra.length]);
    if(bank==null){
        if(raw['0C']&&raw['0C'].issue)wanted.push('rpm');
        else wanted.unshift('rpm');
    }
    for(const k of wanted){
        if(!active()||!queue.allowed(true))break;
        if(k!=='rpm')cursor=(cursor+1)%extra.length;
        let spec=fields[k];
        let id=parseInt(spec[0],16);
        const base=Math.floor((id-1)/32)*32;
        for(let b=0;b<=base;b+=32){
            if(!active()||(b&&!(masks[b-32]&1)))break;
            if(masks[b]==null){
                if(now()<retry[b])break;
                if(!queue.allowed(true))return;
                const mask=await read('support',[b.toString(16).padStart(2,'0'),4,1,0,''],active);
                if(!active())return;
                masks[b]=mask;
                if(masks[b]==null){retry[b]=raw[b.toString(16).padStart(2,'0')].retry;return;}
            }
        }
        if(!active())return;
        // Wideband sensor 1 may report current (34) instead of voltage (24).
        if(k==='lambda' && !(masks[32] & (1<<28)) && (masks[32] & (1<<12))){
            id=0x34;
            spec=['34',2,1/32768,0,'λ'];
        }
        if(!(masks[base] & (1<<(32-id+base)))||now()<retry[k])continue;
        if(!queue.allowed(true))return;
        const value=await read(k,spec,active);
        if(!active())return;
        const result=raw[spec[0]];
        if(!result.held)values[k]={value,time:now(),ttl:kTTL(k)};
        if(value==null){retry[k]=result.retry;break;}
    }
 }
 function snapshot(full=true){
    const d=dme.snapshot(full);
    if(!full){
        const lambda=values.lambda;
        if(d.lambda==null&&lambda&&now()-lambda.time<lambda.ttl)d.lambda=lambda.value;
        return d;
    }
    for(const id of Object.keys(raw))d.raw[id]=quality.age(raw[id],now());
    for(const k of Object.keys(values))if(d[k]==null&&now()-values[k].time<values[k].ttl)d[k]=values[k].value;
    return d;
 }
 return {poll,snapshot,stats:queue.stats};
}
module.exports={fields,create};
