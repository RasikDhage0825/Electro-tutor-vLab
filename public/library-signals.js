// A separate, ideal sampled-signal domain. One trace is 64 ms at 16 ksample/s.
const LibrarySignals = (() => {
    const fs=16000, count=1024, tau=2*Math.PI;
    const series=fn=>Float64Array.from({length:count},(_,i)=>fn(i,i/fs));
    const blocks={};
    function add(ids,label,inputs,fn,value,unit,outputs=['Y']){
        for(const id of ids)blocks[id]={label,inputs,outputs,fn,value,unit};
    }
    const waves={
        273:['Sine',p=>Math.sin(tau*p)],274:['Square',p=>p<.5?1:-1],
        275:['Triangle',p=>1-4*Math.abs(p-.5)],276:['Saw',p=>2*p-1],
        277:['Pulse',p=>+(p<.1)],278:['Ramp',p=>p],
        281:['Carrier',p=>Math.cos(tau*p)],282:['Message',p=>Math.sin(tau*p)]
    };
    for(const [id,[label,fn]] of Object.entries(waves)){
        add([id],label,[],(_,f)=>series((i,t)=>fn((t*f)%1)),id==='281'?1000:100,'Hz');
    }
    add([279],'Impulse',[],()=>series(i=>+(i===128)));
    add([280],'Step',[],()=>series(i=>+(i>=128)));
    add([284,286,287],'Noise',[],(_,v,id)=>{
        let state=7123;
        const random=()=>((state=state*16807%2147483647)/2147483647);
        let bit=0;
        return series(i=>id===284?(i%16?bit:bit=+(random()>.5)):id===286?2*random()-1:
            Math.sqrt(-2*Math.log(random()))*Math.cos(tau*random()));
    });
    add([290],'Sweep',[],()=>series((i,t)=>Math.sin(tau*(50*t+7500*t*t))));
    const unary=(ids,label,fn,value,unit)=>add(ids,label,['X'],([a],v)=>series((i,t)=>fn(a[i],v,i,t,a)),value,unit);
    const binary=(ids,label,fn)=>add(ids,label,['A','B'],([a,b])=>series(i=>fn(a[i],b[i])));
    binary([390,301],'+',(a,b)=>a+b);
    binary([391,302],'−',(a,b)=>a-b);
    binary([392,402,324,338],'×',(a,b)=>a*b);
    binary([393],'÷',(a,b)=>a/b);
    unary([394,449,450,453],'Gain',(x,v)=>x*v,2,'×');
    unary([299],'Inv',(x,v)=>-x*v,4.7,'Rf/Rin');
    unary([300],'Non-inv',(x,v)=>x*(1+v),4.7,'Rf/Rin');
    unary([310],'Window',(x,v)=>+(Math.abs(x)<=v),.5,'V');
    add([307,308],'Schmitt',['X'],([a],v,id)=>{
        let high=false;
        return series(i=>{
            if(a[i]>v)high=true;
            if(a[i]<-v)high=false;
            return high===(id===308)?1:-1;
        });
    },.5,'V');
    unary([355],'Sampler',(x,v,i)=>i%Math.max(1,Math.round(fs/v))?0:x,1000,'Hz');
    unary([370],'Error',(x,v)=>Math.round(x/v)*v-x,.25,'V');
    unary([366],'A-law',x=>Math.sign(x)*(Math.abs(x)<1/87.6?87.6*Math.abs(x):1+Math.log(87.6*Math.abs(x)))/(1+Math.log(87.6)));
    unary([367],'Expand',x=>{
        const a=Math.abs(x)*(1+Math.log(87.6));
        return Math.sign(x)*(a<1?a:Math.exp(a-1))/87.6;
    });
    add([350,351,352,353],'Delta',['X'],([a],v,id)=>{
        let level=0,step=v,previous=0;
        return series(i=>{
            const sign=a[i]>=(id%2?0.5:level)?1:-1;
            level+=sign*step;
            if(id>=352)step=Math.min(v*8,Math.max(v/8,step*(sign===previous?1.5:.75)));
            previous=sign;
            return id%2?level:+(sign>0);
        });
    },.05,'V');
    add([406],'Clamp',['X'],([a])=>{
        const min=Math.min(...a);
        return series(i=>a[i]-min);
    });
    unary([415],'Regen',x=>+(x>=.5));
    add([438],'AWGN',['X'],([a],snr)=>{
        const noise=blocks[287].fn([],null,287);
        const rms=Math.sqrt(a.reduce((s,x)=>s+x*x,0)/count);
        return series(i=>a[i]+noise[i]*rms*10**(-snr/20));
    },20,'dB');
    unary([442],'Echo',(x,v,i,t,a)=>x+.5*(a[i-Math.round(v*fs/1000)]||0),1,'ms');
    // Fixed 1 kbit/s, 16 samples per symbol. Manchester 1 = low to high.
    const codes=['NRZ','RZ','NRZ-L','NRZ-I','Polar RZ','AMI','Pseudo','Man','Diff Man',
        'NRZ','RZ','Polar','RZ','AMI','Man','Diff Man'];
    codes.forEach((code,k)=>add([421+k],code,['X'],([a],v,id)=>{
        let last=-1;
        const y=new Float64Array(count);
        for(let i=0;i<count;i+=16){
            const b=a[i]>.5;
            const polar=b?1:-1;
            let first,second;
            switch(id){
                case 421:first=+b;break;
                case 422:first=+b;second=0;break;
                case 423:first=polar;break;
                case 424:first=b?-last:last;break;
                case 425:first=polar;second=0;break;
                case 426:case 427:first=b===(id===426)?-last:0;break;
                case 428:first=-polar;second=polar;break;
                case 429:first=b?last:-last;second=-first;break;
                case 434:first=+(Math.abs(a[i+4])>.5);break;
                case 435:first=+(a[i+4]<a[i+12]);break;
                case 436:first=+(Math.sign(a[i+4])===last);break;
                default:first=+(a[i+4]>0);
            }
            y.fill(first,i,i+8);
            y.fill(second??first,i+8,i+16);
            last=id===436?Math.sign(a[i+12]):(second??first)||last;
        }
        return y;
    }));
    unary([397],'−1',x=>-x);
    unary([303,437],'Unity',x=>x);
    unary([403,441],'Atten',(x,v)=>x*10**(-v/20),6,'dB');
    unary([404,405,412],'Limit',(x,v)=>Math.min(v,Math.max(-v,x)),.6,'V');
    unary([407,409],'|x|',x=>Math.abs(x));
    unary([410],'ln',x=>Math.log(x));
    unary([411],'exp',x=>Math.exp(x));
    unary([309],'Zero',x=>+(x>=0));
    unary([396],'d/dt',(x,v,i,t,a)=>i?(x-a[i-1])*fs:0);
    unary([398,440],'Delay',(x,v,i,t,a)=>a[i-Math.round(v*fs/1000)]||0,2,'ms');
    unary([420],'z⁻¹',(x,v,i,t,a)=>a[i-1]||0);
    add([395,419],'Σ',['X'],([a],v,id)=>{
        let sum=0;
        return series(i=>sum+=a[i]/(id===395?fs:1));
    });
    add([330,291,99],'FM',['X'],([a],v)=>{
        let angle=0;
        return series(i=>Math.cos(angle+=tau*(v+100*a[i])/fs));
    },1000,'Hz');
    unary([332],'PM',(x,v,i,t)=>Math.cos(tau*v*t+x),1000,'Hz');
    unary([321,323],'AM',(x,v,i,t)=>(1+.5*x)*Math.cos(tau*v*t),1000,'Hz');
    unary([344],'PWM',(x,v,i,t)=>+((t*v)%1<(1+x)/2),1000,'Hz');
    unary([356,342],'Sample',(x,v,i,t)=>(t*v)%1<.25?x:0,1000,'Hz');
    unary([357,358,364],'Hold',(x,v,i,t,a)=>a[Math.floor(i/Math.max(1,Math.round(fs/v)))*Math.max(1,Math.round(fs/v))],1000,'Hz');
    unary([360,363],'Round',(x,v)=>Math.round(x/v)*v,.25,'V');
    unary([362],'Mid-rise',(x,v)=>(Math.floor(x/v)+.5)*v,.25,'V');
    unary([368],'µ-law',x=>Math.sign(x)*Math.log1p(255*Math.abs(x))/Math.log(256));
    unary([369],'Expand',x=>Math.sign(x)*Math.expm1(Math.log(256)*Math.abs(x))/255);
    add([371,372,375,376,384,385,389],'RC',['X'],([a],fc,id)=>{
        let y=0;
        const k=1-Math.exp(-tau*fc/fs);
        return series(i=>{
            y+=k*(a[i]-y);
            return id===372||id===376?a[i]-y:y;
        });
    },200,'Hz');
    add([388],'FIR',['X'],([a])=>series(i=>(a[i]+(a[i-1]||0)+(a[i-2]||0))/3));
    add([510,537],'Scope',['X'],([a])=>a,undefined,undefined,[]);
    add([511],'Scope',['A','B'],([a])=>a,undefined,undefined,[]);
    for(const [id,source] of [[319,274],[320,275],[451,281],[439,371],[387,371]]){
        blocks[id]={...blocks[source]};
    }
    const fft=(typeof module==='undefined'?extendWaveforms:require('./library-waveforms'))({add,blocks,series,fs,count,tau});
    add([292],'Generator',[],(_,frequency,id,state)=>{
        const { waveform='sine', amplitude=1, offset=0, duty=50 } = state || {};
        return series((i,t)=>{
            const phase = t*frequency%1;
            const shape = waveform==='square' ? (phase<duty/100?1:-1)
                : waveform==='triangle' ? 1-4*Math.abs(phase-.5) : Math.sin(tau*phase);
            return offset+amplitude*shape;
        });
    },500,'Hz',['+','COM','−']);
    function solve(parts,nets,types){
        const traces=new Map(),drivers=new Map(),pending=new Set(parts);
        const pin=(p,k)=>nets.get(p.id+':'+k);
        let error='';
        while(pending.size){
            const before=pending.size;
            for(const p of pending){
                const s=types[p.type].signal;
                const args=s.inputs.map((_,k)=>drivers.get(pin(p,k)));
                if(!args.every(Boolean))continue;
                const v=p.value;
                if(s.unit==='Hz'&&v>=fs/2)return {traces,error:'Choose a frequency below 8 kHz'};
                const id=+types[p.type].row.id;
                const y=s.fn(args,v,id,p.state);
                if(!y.every(Number.isFinite))return {traces,error:'Signal outside function domain'};
                let outputs=[y];
                if(id===417)outputs=fft(args[0]);
                if(id===16)outputs=[y.map(x=>x/2),series(()=>0),y.map(x=>-x/2)];
                if(id===292)outputs=[y,series(()=>0),y.map(x=>-x)];
                for(let k=0;k<s.outputs.length;k++){
                    const n=pin(p,s.inputs.length+k);
                    if(drivers.has(n))return {traces:new Map(),error:'Multiple signal outputs on one wire'};
                    drivers.set(n,outputs[k]);
                }
                traces.set(p.id,s.outputs.length||s.meter?outputs:args);
                pending.delete(p);
            }
            if(before===pending.size){error='Check signal inputs or feedback';break;}
        }
        return {traces,error,drivers};
    }
    return {blocks,solve,fs,count};
})();
if(typeof module!=='undefined')module.exports=LibrarySignals;
