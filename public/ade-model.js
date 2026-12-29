'use strict';

const AdeModel = (() => {
    const engine=typeof module==='undefined'?Transient:require('./transient');
    const defaults={vdd:10,rd:2250,rs:1000,rg1:20e6,rg2:10e6,bypass:100,
        shunt:false,source:false,load:false,frequency:1000};
    const channel=(vgs,vds)=>engine.channel(vgs,vds,2.1,.045);

    function bias({vdd,rd,rs,rg1,rg2}){
        const vg=vdd*rg2/(rg1+rg2);
        let low=0,high=vdd/(rd+rs);
        for(let k=0;k<55;k++){
            const id=(low+high)/2;
            if(channel(vg-id*rs,vdd-id*(rd+rs))[0]>id)low=id;
            else high=id;
        }
        const id=(low+high)/2;
        const vgs=vg-id*rs,vds=vdd-id*(rd+rs);
        const [,gm,gds]=channel(vgs,vds);
        return {id,vg,vgs,vds,gm,gds};
    }

    function response(settings,q,hz){
        // Nodes are generator terminal, gate, drain, source, and AC output.
        const [input,gate,drain,source,output]=[0,1,2,3,4];
        const n=5,omega=2*Math.PI*hz;
        const m=Array.from({length:2*n},()=>new Float64Array(2*n+1));
        function stamp(a,b,g,c=0){
            if(a<0||b<0)return;
            m[a][b]+=g;m[a+n][b+n]+=g;
            m[a][b+n]-=c;m[a+n][b]+=c;
        }
        function branch(a,b,g=0,cap=0){
            const c=omega*cap;
            stamp(a,a,g,c);stamp(b,b,g,c);
            stamp(a,b,-g,-c);stamp(b,a,-g,-c);
        }
        const drive=settings.source?1/8e6:1e3;
        branch(input,-1,drive);
        m[input][2*n]=drive;
        branch(input,gate,0,10e-6);
        branch(gate,-1,1/settings.rg1+1/settings.rg2);
        branch(drain,-1,1/settings.rd);
        branch(source,-1,1/settings.rs,settings.bypass*1e-6);
        // Approximate MOSFET parasitics give the educational model a high-frequency rolloff.
        branch(gate,source,0,25e-12);
        branch(gate,drain,0,5e-12);
        branch(drain,source,q.gds,15e-12);
        stamp(drain,gate,q.gm);stamp(drain,source,-q.gm);
        stamp(source,gate,-q.gm);stamp(source,source,q.gm);
        branch(drain,output,0,10e-6);
        branch(output,-1,settings.load?1/1000:1e-9,settings.shunt?22e-9:0);
        const v=engine.solveLinear(m);
        return {gain:Math.hypot(v[output],v[output+n]),phase:Math.atan2(v[output+n],v[output])};
    }

    function impedances(settings,q){
        const common={...settings,source:false,load:false};
        const open=response(common,q,1000).gain;
        const withSource=response({...common,source:true},q,1000).gain;
        const loaded=response({...common,load:true},q,1000).gain;
        return {input:open>withSource?8e6*withSource/(open-withSource):null,
            output:loaded>0?1000*(open-loaded)/loaded:null};
    }

    function sweep(settings,q){
        const extended=Array.from({length:433},(_,i)=>{
            const hz=20*10**((i-96)/48);
            return {hz,db:20*Math.log10(Math.max(1e-8,response(settings,q,hz).gain))};
        });
        const points=extended.slice(96,337);
        const peak=Math.max(...points.map(p=>p.db));
        const middle=96+points.findIndex(p=>p.db===peak);
        const cutoff=peak-3;
        function crossing(start,direction){
            for(let i=start+direction;i>=0&&i<extended.length;i+=direction){
                if(extended[i].db>cutoff)continue;
                const a=extended[i-direction],b=extended[i];
                const fraction=(cutoff-a.db)/(b.db-a.db);
                return a.hz*(b.hz/a.hz)**fraction;
            }
            return null;
        }
        return {points,cutoff,lower:crossing(middle,-1),upper:crossing(middle,1)};
    }
    return {defaults,bias,channel,response,impedances,sweep};
})();
if(typeof module!=='undefined')module.exports=AdeModel;
