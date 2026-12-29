// Behavioral models for the sampled-signal domain. Units are V, A, Hz and seconds.
// Functions operate on one acquisition. Values represent signals, not package pins.
function extendWaveforms({add,blocks,series,fs,count,tau}){
    const ids=(lo,hi)=>Array.from({length:hi-lo+1},(_,k)=>lo+k);
    const clamp=(v,m=12)=>Math.min(m,Math.max(-m,v));
    const angle=(f,i)=>tau*i*f/fs;
    const sine=(f,i)=>Math.sin(angle(f,i));
    const rms=a=>Math.sqrt(a.reduce((s,x)=>s+x*x,0)/count);
    function average(a){return a.reduce((s,x)=>s+x,0)/count;}
    const source=(indices,name,fn,value=100,unit='Hz')=>add(indices,name,[],(_,v,id)=>series((i,t)=>fn(i,t,v,id)),value,unit);
    const map=(indices,name,fn,value,unit)=>add(indices,name,['X'],([a],v,id)=>series(i=>fn(a[i],v,i,id,a)),value,unit);
    function low(a,f){
        const k=1-Math.exp(-tau*f/fs);
        let y=0;
        return series(i=>y+=k*(a[i]-y));
    }
    // Radix-2 complex FFT, with inverse normalization.
    function fft(re,im=new Float64Array(count),inverse=false){
        const x=re.slice(), y=im.slice();
        for(let i=1,j=0;i<count;i++){
            let b=count>>1;
            while(j&b){j^=b;b>>=1;}
            j^=b;
            if(i<j){[x[i],x[j]]=[x[j],x[i]];[y[i],y[j]]=[y[j],y[i]];}
        }
        for(let n=2;n<=count;n*=2){
            for(let i=0;i<count;i+=n)for(let k=0;k<n/2;k++){
                const a=tau*k/n*(inverse?1:-1),c=Math.cos(a),s=Math.sin(a);
                const u=i+k,v=u+n/2,dx=c*x[v]-s*y[v],dy=c*y[v]+s*x[v];
                x[v]=x[u]-dx;y[v]=y[u]-dy;x[u]+=dx;y[u]+=dy;
            }
        }
        if(inverse)for(let i=0;i<count;i++){x[i]/=count;y[i]/=count;}
        return [x,y];
    }
    function analytic(a){
        const [x,y]=fft(a);
        for(let k=1;k<count;k++){
            const g=k<count/2?2:k===count/2?1:0;
            x[k]*=g;y[k]*=g;
        }
        return fft(x,y,true);
    }
    function spectrum(a){
        const [x,y]=fft(a);
        return series(i=>Math.hypot(x[i],y[i])*(i?2:1)/count);
    }
    function freq(a){
        const mid=average(a),crossings=[];
        for(let k=1;k<count;k++)if(a[k-1]<=mid&&a[k]>mid)crossings.push(k-1+(mid-a[k-1])/(a[k]-a[k-1]));
        return crossings.length<2?0:fs*(crossings.length-1)/(crossings.at(-1)-crossings[0]);
    }
    function filter(indices,name,response,v=500){
        add(indices,name,['X'],([a],fc,id)=>{
            const [x,y]=fft(a);
            for(let k=0;k<count;k++){
                const g=response(Math.min(k,count-k)*fs/count/fc,id);
                x[k]*=g;y[k]*=g;
            }
            return fft(x,y,true)[0];
        },v,'Hz');
    }

    for(const id of [14,15,16,17]){
        add([id],'Turns',['AC'],([a],v)=>{
            const dc=average(a);
            return series(i=>v*(a[i]-dc));
        },1,'Ns/Np',id===16?['+','CT','−']:['Y']);
    }
    filter([18],'XTAL',r=>1/Math.hypot(1,1000*(r-1/Math.max(r,1e-12))),1000);
    add([29],'C(V)',['Vr'],([a],c)=>series(i=>c/Math.sqrt(1+Math.max(0,a[i])/.7)),30,'pF');
    add([30,70],'Photo',['Lux'],([a],v)=>series(i=>Math.max(0,a[i])*v*1e-6),1,'µA/lx');
    for(const id of ids(64,69)){
        const p=[65,68,69].includes(id);
        add([id],'FET',['G','D','S'],([g,d,s],v)=>{
            const sign=p?-1:1;
            return series(i=>{
                const drive=Math.max(0,sign*(g[i]-s[i])+v);
                const drop=Math.min(drive,Math.max(0,sign*(d[i]-s[i])));
                return sign*.001*(2*drive*drop-drop*drop);
            });
        },2,'|Vp| V');
    }
    add([71],'UJT',['E','B1','B2'],([e,b1,b2],v)=>series(i=>+(e[i]>b1[i]+v*(b2[i]-b1[i])+.7)),.6,'η');
    add([72],'IGBT',['G','C','E'],([g,c,e],v)=>series(i=>g[i]-e[i]>v?Math.max(0,c[i]-e[i]-1.5):0),5,'Vth');
    add([...ids(73,82),87],'Amp',['+','−'],([a,b],v,id)=>series(i=>clamp((a[i]-b[i])*v,id===73?1e9:12)),100,'gain');
    add(ids(83,86),'CMP',['+','−'],([a,b],v)=>series(i=>a[i]>b[i]?v:0),5,'V high');
    map([88],'Audio',(x,v)=>clamp(x*v,5),20,'gain');
    source([89,90,91,316],'Astable',(i,t,v)=>t*v%1<2/3?5:0,500);
    add([92,93],'Mix',['X','Y'],([a,b],v)=>series(i=>a[i]*b[i]/v),10,'scale');
    add([94,472,473,474],'Switch',['X','EN'],([a,b],v)=>series(i=>b[i]>=v?a[i]:0),2.5,'threshold');
    add([95],'MUX',['A','B','S'],([a,b,s])=>series(i=>s[i]>=.5?b[i]:a[i]));
    add([96,359],'Hold',['X','EN'],([a,b])=>{
        let last=0;return series(i=>b[i]>.5?last=a[i]:last);
    });
    add([97,98,341],'PLL',['X'],([a],f,id)=>{
        let phase=0,integral=0;
        return series(i=>{
            const err=a[i]*Math.cos(phase);
            integral+=.002*err;
            phase+=tau*f/fs+integral+.08*err;
            return id===341?integral*fs/tau:Math.sin(phase);
        });
    },1000,'Hz');
    source([100,101,...ids(311,315),416],'Osc',(i,t,f)=>sine(f,i),500);
    add([102],'Tone',['X'],([a],f)=>{
        const level=Math.abs(freq(a)-f)<f*.05?0:1;
        return series(()=>level);
    },500,'Hz');
    add([103,104,105,106],'Reg',['Vin'],([a],v,id)=>{
        const sign=id===105?-1:1, target=id===103?5:id===106?v:12;
        return series(i=>sign*Math.max(0,Math.min(target,sign*a[i]-2)));
    },5,'V set');
    const converters=[...ids(222,236),348,349];
    for(const id of converters){
        const dac=[223,228,229,230,231,349].includes(id);
        const bits=id===227?10:id===229?12:8;
        add([id],dac?'DAC':'ADC',[dac?'D':'Vin'],([a],ref)=>{
            const levels=2**bits;
            return series(i=>Math.min(levels-1,Math.max(0,Math.floor(dac?a[i]:a[i]*levels/ref)))*(dac?ref/levels:1));
        },5,'V ref');
    }
    source([254,256],'AC',(i,t,f,id)=>sine(f,i)*(id===254?1:.001));
    add([267,268,269,270],'Gain',['+','−'],([a,b],v)=>series(i=>v*(a[i]-b[i])),1,'gain');
    add([285],'PRBS',[],()=>{
        let reg=127;
        return series(i=>{
            if(i%16===0)reg=(reg<<1&127)|((reg>>6^reg>>5)&1);
            return reg&1;
        });
    });
    add([288],'Pink',[],()=>{
        const noise=blocks[287].fn([],0,287),[x,y]=fft(noise);
        for(let i=0;i<count;i++){
            const scale=1/Math.sqrt(Math.max(1,Math.min(i,count-i)));
            x[i]*=scale;y[i]*=scale;
        }
        return fft(x,y,true)[0];
    });
    add([289],'AWG',[],(_,f,id,state)=>{
        const wave=state?.samples||[0,1,0,-1];
        return series((i,t)=>{
            const x=(t*f%1)*wave.length,j=Math.floor(x);
            return wave[j]+(wave[(j+1)%wave.length]-wave[j])*(x-j);
        });
    },200,'Hz');
    map([293,294,295,304],'Gain',(x,v,i,id)=>clamp(x*(id===293?-v:id===294?v/(1+v):v)),5,'gain');
    map([296],'CMOS',(x,v)=>x<v/2?v:0,5,'VDD');
    map([297],'Rds',(x,v)=>x>v?100/(x-v):1e9,2,'Vth');
    map([298],'Id',(x,v)=>.001*Math.max(0,x-v)**2,2,'Vth');
    add([305,306],'RC',['X'],([a],f,id)=>{
        const y=low(a,f);return series(i=>id===305?-y[i]:y[i]-a[i]);
    },100,'Hz');
    add([317],'Pulse',['Trig'],([a],v)=>{
        let end=0;return series(i=>{
            if(i>=end&&a[i]>.5&&!(a[i-1]>.5))end=i+v*fs/1000;
            return +(i<end);
        });
    },1,'ms');
    add([318],'Latch',['S','R'],([a,b])=>{
        let q=0;return series(i=>q=b[i]>.5?0:a[i]>.5?1:q);
    });
    add([322,337],'Env',['X'],([a],v,id)=>{
        const [x,y]=analytic(a);return series(i=>id===337?Math.hypot(x[i],y[i]):2*(Math.hypot(x[i],y[i])-1));
    });
    add([325,327,329,454],'Demod',['X'],([a],f)=>low(series(i=>2*a[i]*Math.cos(angle(f,i))),f/3),1000,'Hz');
    add([326,328],'SSB',['X'],([a],f,id)=>{
        const [,h]=analytic(a);
        const q=id===328?low(h,f/10):null;
        return series(i=>a[i]*Math.cos(angle(f,i))-(h[i]-(q?.[i]||0))*sine(f,i));
    },1000,'Hz');
    add([331,333,339],'Phase',['X'],([a],f,id)=>{
        const [x,y]=analytic(a);
        return series(i=>{
            const p=Math.atan2(y[i],x[i]);
            const diff=id===333?p-angle(f,i):p-Math.atan2(y[i-1]??y[0],x[i-1]??x[0]);
            const d=Math.atan2(Math.sin(diff),Math.cos(diff));
            return id===333?d:(d*fs/tau-f)/(id===331?100:1);
        });
    },1000,'Hz');
    add([334,335,336],'FM',['X'],([a],f,id)=>{
        let phase=0;return series(i=>Math.cos(phase+=tau*(f+a[i]*(id===335?500:10))/fs));
    },1000,'Hz');
    add([340],'Phase',['A','B'],([a,b])=>low(series(i=>a[i]*b[i]),100));
    add([343,345],'Demod',['X'],([a],fc,id)=>{
        const y=low(a,fc);return series(i=>id===343?4*y[i]:2*y[i]-1);
    },150,'Hz');
    add([346,347],'PPM',['X'],([a],v,id)=>{
        const y=new Float64Array(count);
        for(let k=0;k<count;k+=16){
            if(id===346)y[k+Math.round((clamp(a[k],1)+1)*7.5)]=1;
            else y.fill(a.subarray(k,k+16).findIndex(x=>x>.5)/7.5-1,k,k+16);
        }
        return y;
    });
    add([354],'Step',['D'],([a],v)=>{
        let step=v;return series(i=>step=clamp(Math.max(v/8,step*(a[i]===a[i-1]?1.5:.75)),8*v));
    },.05,'V');
    map([361],'Quant',x=>Math.sign(x)*(Math.round(Math.sqrt(Math.abs(x))*16)/16)**2);
    map([365],'FOH',(x,v,i,id,a)=>{
        const j=i-i%16;return a[j]+((a[j+16]??a[j])-a[j])*(i%16)/16;
    });
    filter([373,374,377,378,379,386],'Band',(r,id)=>{
        const band=1/(1+((r-1)*10)**2);
        return [374,378,379].includes(id)?1-band:band;
    });
    filter([380],'Butter',r=>1/Math.sqrt(1+r**8));
    filter([381],'Cheby',r=>1/Math.sqrt(1+.04*(8*r**4-8*r*r+1)**2));
    filter([382],'Bessel',r=>3/Math.hypot(3-r*r,3*r));
    filter([383],'Ellip',r=>Math.abs(1-r*r/4)/Math.hypot(1-r*r/4,.2*(8*r**4-8*r*r+1)));
    add([399],'Phase',['X'],([a],v)=>{
        const [,h]=analytic(a);return series(i=>a[i]*Math.cos(v*tau/360)-h[i]*Math.sin(v*tau/360));
    },90,'degrees');
    add([400,401],'Freq',['X'],([a],v,id)=>{
        const f=freq(a)*(id===400?v:1/v);return series(i=>sine(f,i));
    },2,'factor');
    add([408],'AGC',['X'],([a],v)=>{
        const gain=v/Math.max(1e-8,rms(a));return series(i=>gain*a[i]);
    },1,'V RMS');
    map([413],'P/S',(x,v,i,id,a)=>a[i-i%8]>>(i%8)&1);
    map([414],'S/P',(x,v,i,id,a)=>{
        let d=0;for(let j=0;j<8;j++)d|=+(a[i-i%8+j]>.5)<<j;return d;
    });
    add([417],'FFT',['X'],([a])=>fft(a)[0],undefined,undefined,['Re','Im']);
    add([418],'IFFT',['Re','Im'],([x,y])=>fft(x,y,true)[0]);
    for(const id of [443,444,445,446,447,448,452,455,456,457,458]){
        const loss=id<=446;
        map([id],loss?'Loss':'Gain',(x,v)=>x*10**((loss?-v:v)/20),loss?3:1,'dB');
    }
    source([490],'LM35',(i,t,v)=>v*.01,25,'°C');
    source([491,495,498,499,500],'Sense',(i,t,v,id)=>Number((v>=.5)!==(id===495))*5,1,'stimulus 0–1');
    source([492],'Echo',(i,t,v)=>t<v*58e-6?5:0,30,'cm');
    source([493],'Light',(i,t,v)=>Math.min(5,v*.005),500,'lux');
    source([494,497],'Sensor',(i,t,f)=>.01*sine(f,i),200,'Hz');
    source([496],'Press',(i,t,v)=>Math.min(5,.5+.04*v),10,'kPa');
    add([512],'Scope',['A','B','C','D'],([a])=>a,undefined,undefined,[]);
    add([513,529,539],'XY',['X','Y'],([a])=>a,undefined,undefined,[]);
    add([519,521,538],'FFT',['X'],([a])=>spectrum(a));
    const acRms=a=>{const dc=average(a);return rms(a.map(x=>x-dc));};
    const meters={
        504:['Vrms',acRms],506:['Arms',acRms],508:['W',(a,b)=>average(a.map((x,i)=>x*b[i]))],
        509:['W',a=>rms(a)**2/50],518:['dB',(a,b)=>20*Math.log10(rms(b)/rms(a))],
        520:['Ratio',(a,b)=>rms(b)/rms(a)],522:['Hz',freq],523:['Hz',freq],
        524:['deg',(a,b)=>Math.acos(clamp(average(a.map((x,i)=>x*b[i]))/(rms(a)*rms(b)),1))*360/tau],
        525:['dB',(a,b)=>20*Math.log10(rms(a)/rms(b))],
        526:['dB',(a,b,c,d)=>20*Math.log10(rms(a)*rms(d)/(rms(b)*rms(c)))],
        527:['%',a=>{const [x,y]=analytic(a),env=x.map((v,i)=>Math.hypot(v,y[i]));const hi=Math.max(...env),lo=Math.min(...env);return 100*(hi-lo)/(hi+lo);}],
        528:['Hz',a=>{const m=spectrum(a).slice(0,count/2),cut=Math.max(...m)/Math.SQRT2;return (m.findLastIndex(x=>x>=cut)-m.findIndex(x=>x>=cut))*fs/count;}],
        530:['BER',(a,b)=>average(a.map((x,i)=>+((x>.5)!==(b[i]>.5))))],
        531:['THD%',a=>{const m=spectrum(a).slice(0,count/2);m[0]=0;const peak=Math.max(...m),k=m.indexOf(peak);if(!k)return NaN;let sum=0;for(let j=2*k;j<m.length;j+=k)sum+=m[j]**2;return 100*Math.sqrt(sum)/peak;}],
        534:['W',(a,b)=>average(a.map((x,i)=>x*b[i]))],
        540:['|Z| Ω',(a,b)=>rms(a)/rms(b)]
    };
    for(const [id,[unit,fn]] of Object.entries(meters)){
        add([id],unit,['A','B','C','D'].slice(0,fn.length),args=>{
            const reading=fn(...args);return series(()=>reading);
        },undefined,undefined,[]);
        blocks[id].meter=true;
    }
    return fft;
}
if(typeof module!=='undefined')module.exports=extendWaveforms;
