'use strict';
// A single serial queue per petrol session. No retries inside a transaction.
// Keep only counters and durations; never export TASU errors or identifiers.
function create(now,rate,sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))){
    let gap=20,lastEnd,started,period,failed,blocked,deadline,stats;
    const round=n=>Math.round(n);
    function begin(){
        const t=now();
        period=started==null?null:t-started;
        started=t;failed=0;blocked=false;
        deadline=t+Math.max(1,rate())*1000;
    }
    function finish(){
        stats={period,duration:now()-started,gap,failed};
    }
    function allowed(obd){
        return !blocked && failed<(obd?1:2) && now()<deadline-(obd?150:0);
    }
    async function read(active,fn){
        if(lastEnd!=null){
            const rest=gap-(now()-lastEnd);
            if(rest>0)await sleep(Math.ceil(rest));
        }
        if(!active())return null;
        const t=now();
        let data,issue;
        try{
            data=await fn();
            if(data==null)issue='timeout';
        }catch(e){
            issue=/TEMPORARILY_NOT_ACCEPTED|BUSY/i.test(String(e))?'busy':'transport';
        }
        lastEnd=now();
        if(issue){
            failed++;
            if(issue!=='timeout')blocked=true;
            gap=Math.min(180,gap+40);
        }else gap=Math.max(20,gap-5);
        return {data,issue,ms:round(lastEnd-t)};
    }
    return {begin,finish,allowed,read,stats:()=>stats};
}
function delay(interval,elapsed,stats){
    // Leave the bus idle after a slow round rather than trying to catch up.
    return Math.max(stats&&stats.failed?500:250,interval-elapsed);
}
function report(raw,stats){
    if(!stats)return [];
    let ok=0,count=0,timeouts=0,busy=0,errors=0,sum=0,peak=0,replies=0;
    // Per-ID details are emitted alongside the existing counters.
    for(const id of Object.keys(raw)){
        const r=raw[id];
        if(!r.timing)continue;
        const a=r.timing;
        ok+=r.ok;count+=r.ok+r.missed+r.refused+r.other;
        timeouts+=r.missed;busy+=a.busy;errors+=a.errors;
        sum+=a.sum;peak=Math.max(peak,a.max);replies+=a.n;
    }
    const result=[];
    if(stats.duration!=null)result.push('Cycle ms start-start '+(stats.period==null?'--':Math.round(stats.period))+
        ' work '+Math.round(stats.duration)+' gap '+stats.gap);
    if(stats.tasErrors||stats.tasRejects)result.push('TASU events (unattributed) error '+stats.tasErrors+' reject '+stats.tasRejects);
    if(count)result.push('Decoded '+ok+'/'+count+' ('+Math.round(100*ok/count)+'%) timeout '+timeouts+' busy '+busy+' transport errors '+errors,
        'Reply avg/max ms '+(replies?Math.round(sum/replies)+'/'+peak:'--'));
    return result;
}
module.exports={create,delay,report};
