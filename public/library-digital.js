// Bus-level digital models. A bus carries a nonnegative integer, bit 0 first.
function extendDigital(logic) {
    const add=(ids,symbol,inputs,outputs,run,value,unit)=>{
        for(const id of ids)logic[id]={symbol,inputs:inputs.split(' ').filter(Boolean),
            outputs:outputs.split(' ').filter(Boolean),run,value,unit};
    };
    const bit=x=>Number(Boolean(x));
    add([283],'CLK','','Y',(_,p)=>[p.state.tick||0],1,'Hz');
    const mask=n=>2**n-1;
    const parity=x=>x?1^parity(x&(x-1)):0;
    add([117],'NAND8','D','Y',([d])=>[+((d&255)!==255)]);
    add([120],'BUF','A /E','Y',([a,e])=>[e?null:a]);
    add([143],'BUF','A EN','Y',([a,e])=>[e?a:null]);
    add([121],'BUS','A B DIR /E','A B',([a,b,d,e])=>[!e&&!d?b&255:null,!e&&d?a&255:null]);
    add([145],'Gate','D','Y',([d],p)=>[[(d&15)===15?1:0,bit(d&15),parity(d&15)][Math.round(p.value)%3]],0,'0 AND / 1 OR / 2 XOR');
    for(const [id,n] of [[147,4],[148,8],[149,16],[150,2],[151,4],[152,8],[153,16]]){
        add([id],'MUX','D S','Y',([d,s])=>[((d>>(s&(n-1)))&1)^Number(id===153)]);
    }
    for(const [id,n] of [[155,4],[156,8],[157,16],[158,8],[159,4],[160,16]]){
        const decoder=id>=158;
        add([id],decoder?'DEC':'DMX',decoder?'S':'D S','Y',a=>{
            const one=1<<(a[a.length-1]&(n-1));
            return [decoder?mask(n)^one:a[0]?one:0];
        });
    }
    add([161,162],'PRI','/D','/Y',([d],p,id)=>{
        const n=id===161?9:8, active=~d&mask(n);
        return [(id===161?15:7)^(active?Math.floor(Math.log2(active))+(id===161?1:0):0)];
    });
    add([163],'BCD','D','/Y',([d])=>[1023^(d<10?1<<d:0)]);
    const digits=[63,6,91,79,102,109,125,7,127,111,119,124,57,94,121,113];
    add([164,165,166],'BCD','D','seg',([d],p,id)=>[(d<10?digits[d]:0)^(id===164?127:0)]);
    add([167],'Gray','D','Y',([d])=>[d^(d>>>1)]);
    add([168],'Bin','D','Y',([d])=>{let v=0;for(;d;d>>>=1)v^=d;return [v];});
    add([173,174,175,176,177],'ALU','A B C','Y C',([a,b,c],p,id)=>{
        const n=id<175?4:16, sub=id===174||id===177&&c;
        const y=a%n+(sub?-1:1)*(b%n+(id===177?0:bit(c)));
        return [(y+n)%n,+(y<0||y>=n)];
    });
    add([179,180],'CMP','A B','> = <',([a,b],p,id)=>{
        const m=id===179?3:15;a&=m;b&=m;return [+(a>b),+(a===b),+(a<b)];
    });
    // Positive logic function table for the four-bit ALU.
    add([181],'ALU','A B S M','F',([a,b,s,m])=>{
        const f=m?[~a,~(a|b),~a&b,0,~(a&b),~b,a^b,a&~b,~a|b,~(a^b),b,a&b,15,a|~b,a|b,a]:
            [a,a|b,a|~b,-1,a+(a&~b),(a|b)+(a&~b),a-b-1,(a&~b)-1,a+(a&b),a+b,(a|~b)+(a&b),(a&b)-1,a+a,(a|b)+a,(a|~b)+a,a-1];
        return [f[s&15]&15];
    });
    function edge(state,clk,fall=false){
        const v=bit(clk),hit=state.clock===(fall?1:0)&&state.clock!==v;
        state.clock=v;return hit;
    }
    add([188,191],'JK','J K ↓','Q /Q',([j,k,c],p)=>{
        const s=p.state;s.q??=0;
        if(edge(s,c,true))s.q=j&&k?1-s.q:j?1:k?0:s.q;
        return [s.q,1-s.q];
    });
    for(let id=196;id<=212;id++){
        const upDown=[200,208,209].includes(id);
        add([id],'Count',upDown?'↑ CLR DN':'↑ CLR','Q',([clk,clear,down],p)=>{
            const s=p.state,init=id===201?1:0;
            s.q??=init;
            const hit=edge(s,clk);
            const n=id===203?Math.max(2,Math.round(p.value)):[204,206,208,210].includes(id)?10:id===211?16384:id===212?4096:16;
            if(clear)s.q=init;
            else if(hit){
                if(id===201)s.q=((s.q<<1)|(s.q>>3))&15;
                else if(id===202)s.q=((s.q<<1)|(~s.q>>3&1))&15;
                else s.q=(s.q+(id===199||down?-1:1)+n)%n;
            }
            return [id===210?1<<s.q:s.q];
        },id===203?6:undefined,'modulus');
    }
    for(let id=213;id<=221;id++){
        const load=[215,217,219].includes(id), latch=id>=220;
        add([id],'Shift',load?'D ↑ LD':latch?'D ↑ ST':'D ↑','Q',([d,c,l],p)=>{
            const s=p.state;s.q??=0;
            if(edge(s,c))s.q=id===216||load&&l?d&255:((s.q<<1)|bit(d))&255;
            if(latch&&l&&(id===221||!s.st))s.out=s.q;
            s.st=l;
            return [latch?s.out??0:[213,215,219].includes(id)?s.q>>7:s.q];
        });
    }
    for(let id=238;id<=245;id++){
        add([id],'Mem','A D WE','Q',([a,d,we],p)=>{
            const s=p.state;s.cells??={};
            const addr=a%({238:2048,239:65536,242:32,243:2048,244:8192}[id]||256);
            const m=id===239?1:255;
            if(we&&id!==241&&(id!==242||s.cells[addr]===undefined))s.cells[addr]=d&m;
            return [s.cells[addr]??(Math.round(p.value)&m)];
        },0,'initial word');
    }
    add([246,247,248,249,250],'LUT','A','Y',([a],p)=>[(Math.round(p.value)>>(a&15))&1],6,'16-bit truth mask');
    add([251,252],'FSM','X ↑ R','Q Y',([x,c,r],p,id)=>{
        const s=p.state;s.q??=0;const hit=edge(s,c);
        if(r)s.q=0;else if(hit)s.q^=bit(x);
        return [s.q,id===251?s.q^bit(x):s.q];
    });
    add([467,469,470,471,516,517],'Word','','D',(_,p,id)=>[Math.round(p.value)&([470,471].includes(id)?15:65535)],0,'unsigned word');
    add([478,479,480,481,482,483,488,489,514,535],'Display','D','',()=>[]);
    add([484],'Display','Row Col','',()=>[]);
    add([515],'Convert','D','Y',([d])=>[bit(d)]);
    add([543,544],'Bus','D','Y',([d])=>[d]);
}
if(typeof module!=='undefined')module.exports=extendDigital;
