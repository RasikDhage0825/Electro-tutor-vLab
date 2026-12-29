'use strict';

const AdePractical = (() => {
    const title={ADE_DC:'DC Analysis',ADE_AC:'AC Analysis'};
    const commonKit=[
        ['vcc','lib259',510,75,10],['gnd','lib258',500,550],
        ['fet','lib056',490,318,'2N7000',3],['rd','lib001',490,185,2250,1],
        ['rs','lib001',490,444,1000,1],['rg1','lib001',665,187,20e6,1],
        ['rg2','lib001',665,440,10e6,1]
    ];
    const acKit=[
        ['generator','lib292',821,310,1000],['input','lib008',720,294,10],
        ['output','lib008',320,260,10],['scope','lib511',111,233],
        ['bypass','lib009',579,444,100,1],['load','lib001',212,415,1000,1]
    ];
    const kit=key=>key==='ADE_AC'?[...commonKit,...acKit]:commonKit;

    function inspect(key,parts,nets,types,result,running){
        const is=(part,type)=>(types[part.type].base||part.type)===type;
        const node=(part,pin)=>part&&nets.get(part.id+':'+pin);
        const nc=(a,b)=>a!==undefined&&b!==undefined&&a===b;
        const fet=parts.find(p=>is(p,'MOSFET')&&p.value==='2N7000');
        const vcc=parts.find(p=>is(p,'VCC')||is(p,'Battery'));
        const ground=parts.find(p=>is(p,'Ground'));
        const vdd=node(vcc,vcc&&is(vcc,'Battery')?1:0);
        const gnd=node(ground,0);
        const [drain,source,gate]=[0,1,2].map(k=>node(fet,k));
        const generator=parts.find(p=>p.type==='lib292');
        const scope=parts.find(p=>p.type==='lib511');
        const gen=node(generator,0);
        const scopeB=node(scope,1);
        const pairs=p=>[node(p,0),node(p,1)];
        const netSizes=new Map();
        for(const net of nets.values())netSizes.set(net,(netSizes.get(net)||0)+1);
        const matches=(p,a,b)=>{
            if(!p||!a||!b||a===b)return false;
            const [x,y]=pairs(p);
            return x===a&&y===b||x===b&&y===a;
        };
        const used=new Set();
        function choose(type,value,a,b){
            const options=parts.filter(p=>is(p,type)&&!used.has(p.id));
            const score=p=>Math.abs(Math.log(p.value/value));
            const pick=options.find(p=>matches(p,a,b)) || options.filter(p=>score(p)<=Math.log(8))
                .sort((p,q)=>score(p)-score(q))[0];
            if(pick)used.add(pick.id);
            return pick;
        }
        const rd=choose('Resistor',2250,vdd,drain);
        const rs=choose('Resistor',1000,source,gnd);
        const rg1=choose('Resistor',20e6,vdd,gate);
        const rg2=choose('Resistor',10e6,gate,gnd);
        const input=choose('Capacitor',10,gen,gate);
        const output=choose('Capacitor',10,drain,scopeB);
        const bypass=choose('Capacitor',100,source,gnd);
        const load=choose('Resistor',1000,scopeB,gnd);
        const steps=[];
        const add=(text,done)=>steps.push({text,done:Boolean(done)});
        const touches=(part,target)=>part&&target&&pairs(part).includes(target);
        const name=(part,fallback)=>part?.label||fallback;
        function connect(part,a,b,leadA,leadB){
            add(leadA,touches(part,a));
            add(leadB,matches(part,a,b));
        }
        add('Place a 2N7000, VCC, ground, and four resistors. Use 20 MΩ, 10 MΩ, 2.25 kΩ, and 1 kΩ.',
            fet&&vcc&&ground&&rd&&rs&&rg1&&rg2);
        add('Set VCC to 10 V. Connect the battery negative to ground if you use a DC source.',vcc&&Math.abs(vcc.value-10)<.01&&
            (!is(vcc,'Battery')||nc(node(vcc,0),gnd)));
        connect(rg1,vdd,gate,'Connect one end of '+name(rg1,'RG1')+' (20 MΩ) to VCC.',
            'Connect the free end of '+name(rg1,'RG1')+' to the gate (G).');
        connect(rg2,gate,gnd,'Connect one end of '+name(rg2,'RG2')+' (10 MΩ) to the gate (G).',
            'Connect the free end of '+name(rg2,'RG2')+' to ground.');
        connect(rd,vdd,drain,'Connect one end of '+name(rd,'RD')+' (2.25 kΩ) to VCC.',
            'Connect the free end of '+name(rd,'RD')+' to the drain (D).');
        connect(rs,source,gnd,'Connect one end of '+name(rs,'RS')+' (1 kΩ) to the source (S).',
            'Connect the free end of '+name(rs,'RS')+' to ground.');
        let circuitReady=steps.filter((_,i)=>i!==1).every(step=>step.done)&&vcc&&
            (!is(vcc,'Battery')||nc(node(vcc,0),gnd));
        if(key==='ADE_AC'){
            const firstAcStep=steps.length;
            add('Place the function generator, dual-channel scope and two 10 µF coupling capacitors.',generator&&scope&&input&&output);
            add('Connect the function generator COM to ground.',nc(node(generator,1),gnd));
            add('Connect the oscilloscope COM to ground.',nc(node(scope,2),gnd));
            connect(input,gen,gate,'Connect generator + to one end of '+name(input,'the input capacitor')+' (10 µF).',
                'Connect the free end of '+name(input,'the input capacitor')+' to the gate (G).');
            add('Connect oscilloscope A to generator +.',nc(node(scope,0),gen));
            connect(output,drain,scopeB,'Connect the drain (D) to one end of '+name(output,'the output capacitor')+' (10 µF).',
                'Connect the free end of '+name(output,'the output capacitor')+' to oscilloscope B.');
            circuitReady=circuitReady&&steps.slice(firstAcStep).every(step=>step.done);
            add('Set the generator to a 1 kHz sine at 0.05 V peak for the reference measurement.',
                generator?.value===1000&&generator?.state?.amplitude===.05&&
                (!generator.state.waveform||generator.state.waveform==='sine'));
        }

        let warning='';
        if(nc(vdd,gnd))warning='VCC is shorted to ground. Remove the direct wire between them.';
        else if(nc(gate,vdd)||nc(gate,gnd))warning='G is wired directly to a supply rail. Connect it to the junction of RG1 and RG2.';
        else if(nc(drain,source)||nc(drain,gate)||nc(source,gate))warning='Two MOSFET terminals are shorted together. Keep G, D and S on separate nodes.';
        else if(nc(drain,vdd)||nc(source,gnd))warning='A MOSFET resistor is bypassed. Use RD between VCC and D and RS between S and ground.';
        else if(matches(rd,vdd,source)||matches(rs,drain,gnd))warning='D and S appear swapped. The supply resistor goes to D and the ground resistor goes to S.';
        else if(matches(rg1,vdd,source)||matches(rg2,source,gnd))warning='The bias divider is connected to S. Its midpoint belongs on G.';
        else if(key==='ADE_AC'&&nc(gen,gnd))warning='Generator + is shorted to ground. Ground the generator COM instead.';
        else if(key==='ADE_AC'&&matches(input,gen,source))warning='The input capacitor goes to G, not S.';
        else if(key==='ADE_AC'&&matches(output,source,scopeB))warning='The output capacitor goes to D, not S.';
        else if(key==='ADE_AC'&&nc(gen,gate))warning='Generator + is wired directly to G. Insert the input coupling capacitor.';
        else if(key==='ADE_AC'&&nc(scopeB,drain))warning='Scope B is directly on D. Insert the output coupling capacitor between them.';
        else if(key==='ADE_AC'&&[vdd,gen,drain,gate,source].some(n=>nc(node(generator,1),n)))warning='Generator COM belongs on ground.';
        else if(key==='ADE_AC'&&scope&&[vdd,gen,drain,gate,source].some(n=>nc(node(scope,2),n)))warning='Scope COM belongs on ground.';
        else if(key==='ADE_AC'&&[vdd,gnd,drain,gate,source].some(n=>nc(node(scope,0),n)))warning='Scope A belongs on generator +.';
        if(!warning&&fet&&vcc&&ground){
            const expected=[[rg1,vdd,gate,'RG1 belongs between VCC and G.'],
                [rg2,gate,gnd,'RG2 belongs between G and ground.'],
                [rd,vdd,drain,'RD belongs between VCC and D.'],
                [rs,source,gnd,'RS belongs between S and ground.']];
            if(key==='ADE_AC')expected.push([input,gen,gate,'The input capacitor belongs between generator + and G.'],
                [output,drain,scopeB,'The output capacitor belongs between D and scope B.']);
            const misplaced=expected.find(([p,a,b])=>p&&a&&b&&!matches(p,a,b)&&
                pairs(p).every(net=>netSizes.get(net)>1));
            if(misplaced)warning=misplaced[3];
        }
        const ready=circuitReady&&!warning;
        let reading='';
        if(ready&&running&&key==='ADE_DC'&&result?.voltages){
            const v=k=>result.voltages.get(k);
            const id=(v(vdd)-v(drain))/rd.value*1000;
            if(Number.isFinite(id))reading='IDQ '+id.toFixed(2)+' mA · VGSQ '+(v(gate)-v(source)).toFixed(2)+
                ' V · VDSQ '+(v(drain)-v(source)).toFixed(2)+' V. Compare with 1 mA and 6.5 V.';
        }
        if(ready&&running&&key==='ADE_AC'){
            const [a,b]=result?.scopeTraces?.get(scope.id)||[];
            const pp=trace=>Math.max(...trace)-Math.min(...trace);
            if(a&&b&&pp(a)>0)reading='A '+(pp(a)*1000).toFixed(0)+' mVpp · B '+(pp(b)*1000).toFixed(0)+
                ' mVpp · gain '+(pp(b)/pp(a)).toFixed(2)+' V/V. Compare with CS across RS and with RL from B to ground.';
            if(reading){
                const settings={...AdeModel.defaults,vdd:vcc.value,rd:rd.value,rs:rs.value,rg1:rg1.value,rg2:rg2.value,
                    bypass:matches(bypass,source,gnd)?bypass.value:0,load:matches(load,scopeB,gnd)};
                const estimate=AdeModel.sweep(settings,AdeModel.bias(settings));
                if(estimate.lower&&estimate.upper)reading+=' Estimated bandwidth '+((estimate.upper-estimate.lower)/1000).toFixed(1)+' kHz.';
            }
        }
        add(key==='ADE_AC'?'Click Simulate and open the scope. Compare A and B, then try a source bypass and output load.'
            :'Click Simulate and record IDQ, VGSQ, and VDSQ.',reading);
        if(!warning&&ready&&running&&!reading&&result?.status)warning=result.status;
        return {steps,warning,reading};
    }

    return {title,kit,inspect};
})();
if(typeof module!=='undefined')module.exports=AdePractical;
