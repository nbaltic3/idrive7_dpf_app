'use strict';
const changes=[
    "OPF live readings",
    "Filter readings take priority when responses slow down.",
    "Diagnostic QR",
    "Check response times, timeouts and transport errors.",
    "iDrive 7 theme",
    "Graphite navigation, buttons and settings."
];
function sheet(version){
    const close=()=>'close';
    return {title:"What's new",back:close,press:close,move(){},top:()=>false,
        draw(r,p){
            r.clear(p.bg);
            const x=Math.max(36,Math.round((r.w-1300)/2)),right=r.w-x;
            r.text("What's new",x,94,38,p.text,{font:'bold'});
            r.text('DPF/OPF Monitor   v'+version,right-104,88,24,p.text2||p.dim,{align:'right'});
            const cx=right-35,cy=80;
            require('./id7').button(r,p,cx-35,cy-30,70,60,'',true);
            for(const sign of [-1,1])r.line(cx-12,cy-12*sign,cx+12,cy+12*sign,3,p.text);
            r.fillRect(x,122,right-x,2,p.accent);
            for(let i=0;i<3;i++){
                const y=178+i*116;
                r.fillRect(x,y-20,6,24,p.accent);
                r.text(changes[i*2],x+24,y,28,p.text,{font:'bold'});
                const line=changes[i*2+1];
                const size=Math.min(24,24*(right-x-30)/Math.max(1,r.textWidth(line,24)));
                r.text(line,x+24,y+43,size,p.text);
            }
            return [{x:cx-48,y:cy-42,w:96,h:84,act:close}];
        }
    };
}
module.exports={sheet};
