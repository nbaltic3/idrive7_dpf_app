'use strict';
const {colour}=require('./drive-theme');
const {listSheet}=require('./kit/sheet');
const {t}=require('./kit/i18n');
const {withAlpha}=require('./kit/canvas');
const {colours,glow,button,graphite}=require('./id7');
function theme(p,settings,id7){
    const accent=colours[colour(settings)]||colours.red;
    return Object.assign({},p,{accent,sel:accent,button},id7?{graphite:true,bg:'#070707',dim:'#c4c4c4',text2:'#dddddd',line:'#343434'}:{});
}
const white='#ffffff',dim='#acbed2';
const categories=['General','Notifications','Theme and graphics','Monitoring','Diagnostic readings','Information'];
const icons=['sliders','bell','screen','dial','pulse','info'];
function label(r,text,x,y,size,c,max,align,bold){
    const opt={literal:true,align:align||'left',font:bold?'bold':'regular'};
    const str=t(String(text));
    r.text(str,x,y,Math.min(size,size*max/Math.max(1,r.textWidth(str,size,opt))),c,opt);
}
function icon(r,name,x,y,c,k){
    const line=(...p)=>r.polyline(p.map(a=>[x+a[0]*k,y+a[1]*k]),2.1*k,c);
    const ring=(a,b,s)=>{r.circle(x+a*k,y+b*k,s*k,c);r.circle(x+a*k,y+b*k,(s-2)*k,'#10151d');};
    switch(name){
    case 'sliders':
        [-8,0,8].forEach((v,i)=>{line([-13,v],[13,v]);ring([-4,6,-6][i],v,4);});break;
    case 'bell':
        line([-11,7],[-8,2],[-8,-5],[-5,-10],[0,-12],[5,-10],[8,-5],[8,2],[11,7],[-11,7]);line([-3,10],[0,13],[3,10]);break;
    case 'screen':
        line([-14,-10],[14,-10],[14,8],[-14,8],[-14,-10]);line([-10,4],[-3,-5],[3,1],[6,-2],[10,3]);line([0,8],[0,13]);line([-7,13],[7,13]);break;
    case 'pulse':
        for(const a of [-1,1])for(const b of [-1,1])line([5*a,12*b],[12*a,12*b],[12*a,5*b]);
        line([-14,0],[-6,0],[-2,-7],[3,7],[7,0],[14,0]);break;
    case 'info':ring(0,0,14);line([0,8],[0,-1]);r.circle(x,y-6*k,1.8*k,c);break;
    case 'clock':ring(0,0,14);line([0,-9],[0,0],[7,4]);break;
    case 'cube':
        line([0,0],[12,-7],[0,-14],[-12,-7],[0,0],[0,14],[12,7],[12,-7]);line([0,14],[-12,7],[-12,-7]);break;
    case 'graph':line([-12,-12],[-12,10],[13,10]);line([-9,4],[-3,-3],[3,0],[12,-9]);break;
    case 'engine':line([-13,-6],[-8,-6],[-4,-10],[6,-10],[6,-6],[11,-6],[11,8],[-6,8],[-10,4],[-13,4],[-13,-6]);line([-4,-1],[4,-1]);break;
    default:
        line(...Array.from({length:21},(_,i)=>[14*Math.sin((i-10)*.19),-14*Math.cos((i-10)*.19)]));
        line([0,0],[7,-9]);ring(0,0,3);
        for(let i=-1.5;i<1.6;i+=.75)line([9*Math.sin(i),-9*Math.cos(i)],[12*Math.sin(i),-12*Math.cos(i)]);
    }
}
// The renderer supports vertical gradients. Draw the horizontal rail in
// overlapping strips to avoid seams at fractional display scales.
const rail=Array.from({length:17},(_,i)=>{
    const g=25+i;
    return '#'+g.toString(16)+(g+1).toString(16)+(g+3).toString(16);
});
function navigation(r,settings,tb,x,y,w,h,id7){
    const accent=colours[colour(settings)]||colours.red;
    const badges=tb.badges.filter(Boolean),reserve=badges.length?badges.some(b=>b.text!=='DEMO')?250:128:0;
    const tw=(w-reserve)/Math.max(1,tb.tabs.length);
    if(id7)graphite(r,x,y,w,h);
    else r.fillRect(x,y,w,h,'#0b1016');
    r.tabRects=tb.tabs.map((tab,i)=>{
        const a=x+i*tw,on=i===tb.sel,c=on?white:id7?'#e4e4e5':dim;
        if(on && id7)r.fillRect(a,y,tw,h,'#0b1016');
        if(on){glow(r,a,y,tw,h,accent);r.fillRect(a,y,tw,4,accent);}
        else r.fillRect(a,y+12,1,h-24,id7?'#535456':'#303842');
        const name=tab==='Settings'?'sliders':/3D/i.test(tab)?'cube':/live/i.test(tab)?'graph':/history/i.test(tab)?'clock':/regen/i.test(tab)?'engine':'dial';
        icon(r,name,a+35,y+h/2,c,.92);
        label(r,t(tab).toUpperCase(),a+62,y+h/2+8,23,c,tw-76,'left',true);
        return {i,x:a,y,w:tw,h};
    });
    badges.forEach((b,i)=>{
        const cy=y+h/2+(i-(badges.length-1)/2)*30,color=b.color||'#ffb900';
        r.roundRect(x+w-reserve+8,cy-13,reserve-16,26,5,withAlpha(color,.18));
        label(r,b.text,x+w-reserve/2,cy+6,18,color,reserve-25,'center',true);
    });
}
const filters={};
function filter(r,x,y,petrol){
    const id=petrol?'opf':'dpf';
    if(!filters[id]){
        const a=petrol?require('./opf-art').thumbnail(.48,.62):require('./illustration').thumbnail(.48,.62);
        const w=Math.min(410,Math.round(134*a.w/a.h)),h=Math.round(w*a.h/a.w),pixels=Buffer.alloc(w*h*4);
        for(let j=0;j<h;j++)for(let i=0;i<w;i++){
            const u=Math.floor(i*a.w/w),v=Math.floor(j*a.h/h),s=(u+v*a.w)*4,d=(i+j*w)*4;
            for(let c=0;c<4;c++)pixels[d+c]=a.base[s+c];
            if(u<a.x||v<a.y||u>=a.x+a.cw||v>=a.y+a.ch||!a.core)continue;
            const m=(u-a.x+(v-a.y)*a.cw)*4,k=a.core[m+3]/255;
            if(k>0){
                for(let c=0;c<3;c++)pixels[d+c]=Math.round(pixels[d+c]*(1-k)+a.core[m+c]*k);
                pixels[d+3]=255;
            }
        }
        filters[id]={w,h,pixels};
    }
    const a=filters[id];
    r.blit(require('./illustration').rasterLayer('settings-'+id,a.w,a.h,a.pixels,1),x-a.w/2,y-a.h/2);
}
function artwork(r,i,x,y,c,petrol,version){
    const green='#36ffa2';
    if(i===1){
        const edge=[[0,-62],[158,-62],[182,-56],[248,36],[200,62],[0,62]];
        for(const k of [-1,1]){
            const pts=edge.map(p=>[x+k*p[0],y+p[1]]);
            r.polyline(pts,2,'#8294a8');
            r.polyline([[x+k*86,y-52],[x+k*171,y-49],[x+k*231,y+32],[x+k*176,y+52]],5,c);
            for(let a=0;a<12;a++)r.line(x+k*(168+a*5),y-37+a*6,x+k*(a%3?160:153)+a*k*5,y-35+a*6,1,dim);
        }
        label(r,'0',x-133,y+18,50,white,70,'center');
        label(r,'km/h',x-133,y+42,15,dim,64,'center');
        label(r,'C O M F O R T',x,y-24,14,dim,96,'center');
        label(r,'P',x,y+20,32,white,50,'center');
        r.roundRect(x+74,y-39,90,82,9,'#122a20');
        icon(r,'engine',x+119,y-12,green,1.35);
        label(r,petrol?'OPF':'DPF',x+119,y+30,20,green,70,'center',true);
    }else if(i===3)filter(r,x,y,petrol);
    else if(i===4){
        for(let j=-4;j<=4;j++)r.line(x+j*45,y-54,x+j*45,y+54,1,'#34414d');
        for(let j=-2;j<=2;j++)r.line(x-190,y+j*24,x+190,y+j*24,1,'#34414d');
        const pts=[[-188,0],[-93,0],[-68,-24],[-41,14],[-22,-51],[6,49],[32,-14],[59,0],[187,0]].map(p=>[x+p[0],y+p[1]]);
        r.polyline(pts,12,withAlpha(c,.17));r.polyline(pts,4,c);
    }else{
        r.roundRect(x-171,y-58,342,116,11,'#06090e');
        r.strokeRoundRect(x-171,y-58,342,116,11,2,'#627283');
        if(i===2){
            Object.keys(colours).forEach((a,j)=>{
                const u=x-145+j*100;
                r.roundRect(u,y-32,88,64,6,colours[a]);
                if(colours[a]===c)r.strokeRoundRect(u-5,y-37,98,74,9,3,white);
            });
        }else if(i===0){
            icon(r,'sliders',x,y,c,3.2);
            icon(r,'clock',x-104,y,dim,1.85);icon(r,'dial',x+104,y,dim,1.85);
        }else{
            icon(r,'info',x-114,y,c,2.1);
            label(r,'DPF/OPF Monitor',x-55,y-5,25,white,210,'left',true);
            label(r,'v'+version,x-55,y+29,23,dim,190);
        }
    }
}
function section(s){
    if(s.group==='Instrument cluster notification settings')return 1;
    if(s.group==='Theme - GPU'||s.key==='animationSpeed')return 2;
    if(['backgroundMonitor','rate','widgetDpf','widgetOpf','widgetFit','widgetNative','sootMax','opfBank','passiveIndicator'].includes(s.key))return 3;
    if(['raw','petrolGroup'].includes(s.key))return 4;
    return 0;
}
function panel(settings,options){
    let category=0,left=true,start=0,drag=0,items=[];
    const clusterLabel='Cluster Notifications';
    const order=['clusterEnabled','Cluster Render','Notification type','clusterMode','clusterDuration',
        'clusterRequested','clusterRunning','clusterCompleted','activeOPF','clusterTest','Position (Always visible option)'];
    function entries(all,extra){
        items=all.filter(s=>section(s)===category).map(s=>s.key==='backgroundMonitor'?Object.assign({},s,{label:'Background monitoring'}):s);
        extra.forEach(e=>{
            const index=e.group||e.label==='iDrive screen notifications'?1:e.label==='Diagnostic readings'?4:5;
            if(index===category)items.push({extra:e});
        });
        if(category===1){
            const key=item=>item.key||item.extra.label;
            if(sh.clusterMenu){
                items=items.filter(item=>order.includes(key(item))).sort((a,b)=>order.indexOf(key(a))-order.indexOf(key(b)));
            }else{
                items=items.filter(item=>!order.includes(key(item)));
                items.unshift({extra:{label:clusterLabel,value:()=>settings.get('clusterEnabled')?'ON':'OFF',open(){
                    sh.clusterMenu=true;sh.focus=start=drag=0;
                }}});
            }
        }
        if(category===2){
            const keys=['accent','followDrive','accentComfort','accentSport','accentEco','accentEDrive'];
            const priority=s=>keys.includes(s.key)?keys.indexOf(s.key):keys.length;
            items=items.filter(s=>s.key!=='accentEDrive'||settings.previewDrive||settings.get('_hasEDrive'))
                .sort((a,b)=>priority(a)-priority(b));
        }
        return items;
    }
    const sh=listSheet(settings,null,Object.assign({},options,{entries}));
    const original=Object.assign({},sh);
    const pos=()=>sh.open?sh.sub:sh.focus;
    const clamp=(i,n)=>Math.max(0,Math.min(i,n-1));
    function reveal(){
        start=Math.max(0,Math.min(pos(),Math.max(start,pos()-4)));
    }
    sh.select=i=>{
        category=clamp(i,6);sh.focus=start=drag=0;sh.open=null;sh.clusterMenu=false;left=true;
    };
    sh.tilt=key=>{
        if(key!=='E'||!left)return false;
        left=false;sh.controller=true;reveal();return true;
    };
    sh.bottom=()=>!sh.child&&!sh.open&&(left?category===5:pos()===sh.rows().length-1);
    sh.move=d=>{
        if(sh.child)return original.move.call(sh,d);
        sh.controller=true;
        if(left)return sh.select(category+d);
        sh[sh.open?'sub':'focus']=clamp(pos()+d,sh.rows().length);reveal();
    };
    sh.press=()=>{
        if(sh.child)return original.press.call(sh);
        sh.controller=true;
        if(left){left=false;reveal();return null;}
        const result=sh.choose();reveal();return result;
    };
    sh.back=()=>{
        if(sh.child)return original.back.call(sh);
        if(sh.open){sh.open=null;reveal();return null;}
        if(sh.clusterMenu){sh.clusterMenu=false;sh.focus=start=drag=0;return null;}
        if(!left){left=true;return null;}
        return 'close';
    };
    sh.scroll=(dy,x)=>{
        if(sh.child)return original.scroll.call(sh,dy);
        if(x<460)return;
        sh.controller=false;drag+=dy;
        const step=Math.trunc(drag/50);
        drag-=step*50;start=clamp(start+step,sh.rows().length-4);
    };
    sh.release=()=>{drag=0;if(sh.child)return original.release.call(sh);};
    sh.draw=(r,p)=>{
        const accent=colours[colour(settings)]||colours.red;
        if(sh.child)return original.draw.call(sh,r,Object.assign({},p,{accent,sel:accent}));
        const id7=p.graphite, secondary=id7?p.dim:dim;
        r.clear(id7?p.bg:'#04070a');
        const targets=[],x=470,w=r.w-x-32,end=x+w,petrol=settings.get('engineProfile')==='petrol';
        if(id7)rail.forEach((c,i)=>r.fillRect(i*27,0,Math.min(29,456-i*27),520,c));
        else r.fillRect(0,0,456,520,'#0c1016');
        r.fillRect(455,0,1,520,id7?'#78797a':'#324153');
        categories.forEach((s,i)=>{
            const y=46+i*77,on=i===category,c=on?white:id7?'#e4e4e5':dim;
            if(on){
                if(id7)r.fillRect(16,y,424,72,'#0c1016');
                glow(r,16,y,424,72,accent);r.fillRect(16,y,5,72,accent);
                r.polyline([[405,y+28],[413,y+36],[405,y+44]],2,c);
                if(left&&sh.controller)r.strokeRoundRect(16,y,424,72,2,2,accent);
            }
            icon(r,icons[i],58,y+36,c,1.2);
            label(r,s,100,y+46,27,on?white:id7?'#eeeeee':'#d8e1eb',295,'left',true);
            targets.push({x:16,y,w:424,h:72,act(){sh.select(i);sh.controller=false;}});
        });
        if(id7)r.card(x,45,w,150,8,[[0,'#212224'],[1,'#151617']]);
        else r.roundRect(x,45,w,150,8,'#111922');
        r.fillRect(x+30,69,56,4,accent);
        const info=['DPF/OPF Monitor','KOMBI / iDrive / Audio','Red / Orange / Blue',petrol?'OPF':'DPF','UDS / OBD','DPF/OPF Monitor'];
        label(r,sh.open?sh.open.label:sh.clusterMenu?clusterLabel:categories[category],x+30,121,36,white,w-580,'left',true);
        const backX=x+30;
        button(r,{accent,graphite:id7},backX,141,166,46,'Back',false,{size:22});
        label(r,category===2 && settings.get('followDrive') ? (settings.driveFamily||'Highlight colour') : info[category],backX+186,172,22,secondary,w-780);
        artwork(r,category,end-286,120,accent,petrol,options.version);
        const rows=sh.rows();
        sh.focus=sh.open?sh.focus:clamp(sh.focus,rows.length);
        start=clamp(start,rows.length-4);
        rows.slice(start,start+5).forEach((row,j)=>{
            const y=203+j*61,i=start+j,z=end-34;
            const on=sh.controller&&!left&&pos()===i;
            if(id7&&!on)graphite(r,x,y,w,59,j%2);
            else r.fillRect(x,y,w,59,on?withAlpha(accent,.34):j%2?'#090e14':'#10161d');
            if(on)r.fillRect(x,y,5,59,accent);
            let room=w-160;
            const key=!sh.open&&items[i].key;
            if(key && key.startsWith('accent')){
                room=w-300;
                Object.keys(colours).forEach((k,n)=>{
                    const a=z-237+n*80;
                    r.roundRect(a+9,y+13,62,34,6,colours[k]);
                    if(settings.get(key)===k)r.strokeRoundRect(a+5,y+9,70,42,8,2,white);
                    targets.push({x:a,y,w:80,h:60,act(){sh.focus=i;left=false;sh.controller=false;settings.set(key,k);}});
                });
            }else if(row.kind==='toggle'){
                r.roundRect(z-72,y+13,72,34,17,row.on?accent:id7?'#545454':'#414954');
                r.circle(z-(row.on?17:55),y+30,13,white);
            }else if(row.kind==='radio'){
                r.circle(z-14,y+30,14,row.on?accent:secondary);r.circle(z-14,y+30,row.on?6:11,row.on?white:id7?'#202020':'#111922');
            }else{
                if(row.kind==='more')r.polyline([[z-8,y+22],[z,y+30],[z-8,y+38]],2,secondary);
                if(row.value!=null){
                    label(r,row.value,z-28,y+39,24,secondary,w*.42,'right');
                    room=w-Math.min(w*.42,r.textWidth(String(row.value),24))-115;
                }
            }
            label(r,row.label,x+28,y+39,25,white,room,'left',true);
            targets.push({x,y,w,h:60,act(){
                left=false;sh.controller=false;sh[sh.open?'sub':'focus']=i;
                const result=sh.choose();reveal();return result;
            }});
        });
        if(rows.length>5)r.roundRect(end+9,203+start*305/rows.length,6,1525/rows.length,3,secondary);
        targets.push({x:backX-8,y:135,w:182,h:58,act:()=>sh.open||sh.clusterMenu?sh.back():'close'});
        return targets;
    };
    return sh;
}
module.exports={navigation,panel,theme};
