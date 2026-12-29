// Ideal functional blocks. Named ports represent signals, not package pin numbers.
const LibraryModels = (() => {
    const logic = {};
    function block(ids, symbol, inputs, outputs, evaluate) {
        for (const id of ids) logic[id] = {symbol, inputs, outputs, evaluate};
    }
    const gates = [
        [[107,125,131,135],'AND',2,(a,b)=>[a&b]],
        [[108,126,132,136],'OR',2,(a,b)=>[a|b]],
        [[109,119,124,129,134,137],'NOT',1,a=>[1-a]],
        [[110,122,130,138],'NAND',2,(a,b)=>[1-(a&b)]],
        [[111,123,139],'NOR',2,(a,b)=>[1-(a|b)]],
        [[112,127,133,140],'XOR',2,(a,b)=>[a^b]],
        [[113,128,141],'XNOR',2,(a,b)=>[1-(a^b)]],
        [[114],'AND',3,(a,b,c)=>[a&b&c]], [[115],'NAND',3,(a,b,c)=>[1-(a&b&c)]],
        [[116],'NAND',4,(a,b,c,d)=>[1-(a&b&c&d)]], [[118],'AND',4,(a,b,c,d)=>[a&b&c&d]],
        [[142,144],'BUF',1,a=>[a]]
    ];
    for(const [ids,name,n,fn] of gates) block(ids,name,[...'ABCD'.slice(0,n)],['Y'],fn);
    block([146],'MUX',['0','1','S'],['Y'],(a,b,s)=>[s?b:a]);
    block([154],'DEMUX',['D','S'],['0','1'],(d,s)=>[d&(1-s),d&s]);
    block([169],'HA',['A','B'],['S','C'],(a,b)=>[a^b,a&b]);
    block([170],'FA',['A','B','Ci'],['S','Co'],(a,b,c)=>[a^b^c,(a+b+c)>>1]);
    block([171],'HS',['A','B'],['D','B'],(a,b)=>[a^b,Number(a<b)]);
    block([172],'FS',['A','B','Bi'],['D','Bo'],(a,b,c)=>[a^b^c,Number(a<b+c)]);
    block([178],'CMP',['A','B'],['>','=','<'],(a,b)=>[+(a>b),+(a===b),+(a<b)]);
    block([271],'HIGH',[],['Y'],()=>[1]);
    block([272],'LOW',[],['Y'],()=>[0]);
    block([468],'IN',[],['Y'],()=>[0]);
    block([476,477],'OUT',['D'],[],()=>[]);
    // State advances only on a valid clock edge, never on redraw or pointer motion.
    function storage(ids,symbol,pins,transition,level=false) {
        block(ids,symbol,pins,['Q','Q̅'],null);
        for(const id of ids) Object.assign(logic[id],{transition,level});
    }
    const sr=(q,s,r)=>s&&r?'X':r?0:s?1:q;
    storage([182],'SR',['S','R'],sr,true);
    storage([189],'SR',['S̅','R̅'],(q,s,r)=>sr(q,1-s,1-r),true);
    storage([183],'SR',['S','R','↑'],sr);
    storage([184,194,237],'D',['D','EN'],(q,d,en)=>en?d:q,true);
    storage([185,190,192,195],'D',['D','↑'],(q,d)=>d);
    storage([186,193],'JK',['J','K','↑'],(q,j,k)=>j&&k?1-q:j?1:k?0:q);
    storage([187],'T',['T','↑'],(q,t)=>t?1-q:q);
    function clocked(p,g,args) {
        const state=p.state;
        const clock=args[args.length-1];
        if(g.level || (clock===1 && state.clock===0)) {
            state.q=g.transition(state.q??0,...args);
        }
        state.clock=clock;
        const q=state.q??0;
        return q==='X'?['X','X']:[q,1-q];
    }
    (typeof module==='undefined'?extendDigital:require('./library-digital'))(logic);
    // Physical DIP pin numbers in top view, with each gate's output last.
    const quad=[[1,2,3],[4,5,6],[9,10,8],[12,13,11]];
    const hex=[[1,2],[3,4],[5,6],[9,8],[11,10],[13,12]];
    const triple=[[1,2,13,12],[3,4,5,6],[9,10,11,8]];
    const dual=[[1,2,4,5,6],[9,10,12,13,8]];
    const cmos=[[1,2,3],[5,6,4],[8,9,10],[12,13,11]];
    const packages={107:quad,108:quad,109:hex,110:quad,111:[[2,3,1],[5,6,4],[8,9,10],[11,12,13]],
        112:quad,114:triple,115:triple,116:dual,117:[[1,2,3,4,5,6,11,12,8]],118:dual,119:hex,
        122:cmos,123:cmos,124:hex,125:cmos,126:cmos,127:cmos,128:cmos,129:hex,
        130:quad,131:quad,132:quad,133:quad,134:hex};
    function register(types) {
        const base = {1:'Resistor',2:'Resistor',8:'Capacitor',9:'Capacitor',10:'Capacitor',11:'Capacitor',
            12:'Inductor',13:'Inductor',19:'Diode',31:'LED',59:'MOSFET',253:'Battery',257:'Battery',
            258:'Ground',259:'VCC',266:'Battery',459:'Switch',465:'Switch',501:'Multimeter',
            502:'Multimeter',503:'Multimeter',505:'Multimeter',507:'Multimeter',
            532:'Multimeter',533:'Multimeter',536:'Multimeter',
            255:'Current',260:'VCC',261:'Ground',262:'Negative',263:'Battery',264:'NegativeSupply',
            265:'Dual',463:'Switch',464:'Switch',475:'Switch'};
        const drops = {19:.7,20:.7,21:.7,22:.7,23:.7,26:.3,27:.3,28:.3,31:2,32:2.2,33:2.1,34:3.2,35:3.2,37:1.2};
        const networks={
            3:{prefix:'RV',value:50,unit:'% of 10 kΩ',pins:[[-56,0],[56,0],[0,42]]},
            24:{prefix:'Z'},25:{prefix:'Z'},
            38:{prefix:'BR',pins:[[-56,0],[56,0],[0,-43],[0,43]]},
            460:{prefix:'S',pins:[[-56,0],[56,-24],[56,24]]},
            461:{prefix:'S',pins:[[-56,-20],[56,-20],[-56,20],[56,20]]}
        };
        const single=[[0,26]], three=[[-56,0],[56,-26],[56,26]];
        const four=[[-56,-19],[56,-19],[-56,19],[56,19]];
        for(const id of [4,5,6,7,36,462,466,485,486,487,541,542,545,546,547,548,549,550,551,552,553,554,555]){
            const pins=({4:four,36:[[-56,-30],[-56,0],[-56,30],[56,0]],462:[[-56,-26],[56,-39],[56,-13],[-56,26],[56,13],[56,39]],
                466:[[-56,0],[56,-30],[56,0],[56,30]],542:four,545:single,546:single,547:single,548:single,549:single,
                550:four,552:three,553:four,555:three})[id];
            const [value,unit]=({4:[1000,'Ω'],5:[25,'°C'],6:[25,'°C'],7:[100,'lux'],466:[1,'position 1–3'],
                485:[100,'Ω'],486:[8,'Ω'],487:[40,'Ω'],545:[1,'net ID'],554:[100,'mA']})[id]||[];
            networks[id]={pins,value,unit,prefix:id===36?'D':id===554?'F':'X'};
        }
        for(const row of componentCatalogue){
            const i=+row.id;
            if(drops[i]) base[i]=i<31?'Diode':'LED';
            if(i>=54&&i<=63)base[i]='MOSFET';
            if(i>=39&&i<=53)base[i]='BJT';
            const b=base[i], gate=logic[i], signal=LibrarySignals.blocks[i];
            if(!b&&!gate&&!signal&&!networks[i])continue;
            const key='lib'+row.id;
            row.type=key;
            const name=(row.model && row.model!=='Generic'?row.model+' · ':'')+row.name;
            if(packages[i]){
                const names=Array(14).fill('NC');
                const cd=row.model.startsWith('CD');
                names[6]=cd?'VSS':'GND';names[13]=cd?'VDD':'VCC';
                packages[i].forEach((pins,k)=>pins.forEach((n,j)=>{
                    names[n-1]=(k+1)+(j===pins.length-1?'Y':'ABCDEFGH'[j]);
                }));
                const pins=names.map((_,k)=>[k<7?-62:62,((k<7?k:13-k)-3)*22]);
                row.pinNames=names;
                const section=i===117?{symbol:'NAND',inputs:[...'ABCDEFGH'],outputs:['Y'],evaluate:(...bits)=>[+!bits.every(Boolean)]}:gate;
                types[key]={name,row,pins,prefix:'U',gate:section,units:packages[i]};
            }else if(networks[i]){
                types[key]={...networks[i],name,row,network:i,base:[460,461,462].includes(i)?'Switch':undefined};
            }else if(gate||signal){
                const pins=[];
                const block=gate||signal;
                for(const [x,side] of [[-56,block.inputs],[56,block.outputs]]){
                    side.forEach((_,k)=>pins.push([x,(k-(side.length-1)/2)*26]));
                }
                types[key]={name,gate,signal,pins,prefix:gate?'U':'F',row,value:block.value,unit:block.unit};
                if(i===511)Object.assign(types[key],{pins:[[-56,-16],[-56,16],[0,42]],prefix:'XSC'});
                if(i===292)Object.assign(types[key],{pins:[[-28,37],[0,37],[28,37]],prefix:'XFG'});
                if(i>=73&&i<=82){
                    types[key].poweredAmp=true;
                    pins.push([0,-44],[0,44]);
                }
            }else{
                const def=types[key]={...types[b],name,base:b,row};
                if(b==='BJT')Object.assign(def,{prefix:'Q',pins:[[-55,0],[49,-27],[49,27]],
                    pnp:row.name.includes('PNP'),darlington:row.name.includes('Darlington')});
                if(drops[i])def.value=drops[i];
                if(b==='MOSFET')def.value=row.model;
                if(b==='VCC')Object.assign(def,{prefix:'V',value:5,unit:'V',pins:[[0,29]]});
                if(i===255)Object.assign(def,{prefix:'I',value:1,unit:'mA'});
                if([262,264,265].includes(i))Object.assign(def,{prefix:'V',value:12,unit:'V',pins:i===265?three:i===262?single:undefined});
                def.mode=({505:'A',507:'Ω',533:'A'})[i]||'V';
            }
        }
    }

    function solveDC(parts,nets,types){
        const connections=new Map(nets);
        const expanded=[], rgb=new Map(),labels=new Map();
        for(const p of parts){
            if(p.type==='LogicRail'){expanded.push(p);continue;}
            const def=types[p.type];
            function branch(type,a,b,value){
                const id=p.id+'#'+expanded.length;
                connections.set(id+':0',nets.get(p.id+':'+a));
                connections.set(id+':1',nets.get(p.id+':'+b));
                expanded.push({id,type,value});
                return id;
            }
            switch(def.network){
                case 4:branch('Resistor',0,1,p.value);branch('Resistor',2,3,p.value);break;
                case 5:case 6:case 7:{
                    const r=def.network===5?10000*Math.exp(3950*(1/(p.value+273.15)-1/298.15)):
                        def.network===6?1000*(1+.004*(p.value-25)):10000*(100/Math.max(.01,p.value))**.7;
                    expanded.push({...p,type:'Resistor',value:r});break;
                }
                case 36:rgb.set(p.id,[2,2.2,3.2].map((v,k)=>branch('LED',k,3,v)));break;
                case 462:{
                    const k=p.state.state==='closed'?2:1;
                    branch('Resistor',0,k,.0001);branch('Resistor',3,k+3,.0001);break;
                }
                case 466:branch('Resistor',0,Math.min(3,Math.max(1,Math.round(p.value))),.0001);break;
                case 485:case 486:case 487:expanded.push({...p,type:'Resistor'});break;
                case 541:case 542:case 550:case 551:case 552:case 553:
                    for(let k=1;k<(def.pins?.length||2);k++)branch('Resistor',0,k,.0001);
                    break;
                case 545:{
                    const n=nets.get(p.id+':0');
                    if(labels.has(p.value)){
                        const id=branch('Resistor',0,0,.0001);
                        connections.set(id+':1',labels.get(p.value));
                    }else labels.set(p.value,n);
                    break;
                }
                case 546:case 547:case 548:case 549:break;
                case 554:if(!p.state.blown)expanded.push({...p,type:'Resistor',value:.01});break;
                case 555:
                    for(const [kind,a,b,v] of p.state.branches||[['R',0,1,1000],['R',1,2,1000]]){
                        branch(kind==='R'?'Resistor':'Diode',a,b,+v);
                    }
                    break;
                case 3: {
                    const r=Math.max(0,Math.min(100,p.value))*100;
                    branch('Resistor',0,2,Math.max(.001,r));
                    branch('Resistor',2,1,Math.max(.001,10000-r));
                    break;
                }
                case 24:case 25:
                    branch('Diode',0,1,.7);
                    branch('Diode',1,0,def.network===24?5.1:12);
                    break;
                case 38:
                    for(const ac of [0,1]){
                        branch('Diode',ac,2,.7);
                        branch('Diode',3,ac,.7);
                    }
                    break;
                case 460:branch('Resistor',0,p.state.state==='closed'?2:1,.0001);break;
                case 461:
                    if(p.state.state==='closed'){
                        branch('Resistor',0,1,.0001);
                        branch('Resistor',2,3,.0001);
                    }
                    break;
                default: expanded.push({...p,type:def.base||p.type,pnp:def.pnp,darlington:def.darlington,
                    inputResistance:p.type==='lib501'?1e7:undefined});
            }
        }
        const result=solveSupplies(expanded,connections);
        result.ledHints=new Map();
        for(const p of expanded){
            if(p.type!=='LED')continue;
            const volts=k=>result.voltages?.get(connections.get(p.id+':'+k));
            const bias=volts(0)-volts(1);
            if(result.currents.get(p.id)>.03)result.ledHints.set(p.id,'Add series R');
            else if(bias<-.01)result.ledHints.set(p.id,'Swap leads');
            else if(bias>0.01&&bias<=p.value)result.ledHints.set(p.id,'Low voltage');
        }
        result.terminalValues=new Map(parts.map(p=>[p.id,result.voltages?.get(nets.get(p.id+':0'))]));
        result.colors=new Map();
        for(const [id,channels] of rgb)result.colors.set(id,channels.map(k=>Math.min(255,Math.max(0,Math.round((result.currents.get(k)||0)*25500)))));
        for(const p of parts){
            if(types[p.type]?.network===554&&!p.state.blown&&Math.abs(result.currents.get(p.id)||0)*1000>p.value){
                p.state.blown=true;
                return solveDC(parts,nets,types);
            }
        }
        return result;
    }

    // A second, independent battery loop must not disable an existing circuit.
    // Keep implicit global rails together, and leave connected supplies to the solver.
    function solveSupplies(parts,nets){
        const batteries=parts.filter(p=>p.type==='Battery');
        if(batteries.length<2)return CircuitSimulator.solveDC(parts,nets);
        const owners=new Map(), parent=new Map(parts.map(p=>[p,p]));
        function root(p){
            while(parent.get(p)!==p)p=parent.get(p);
            return p;
        }
        const byId=new Map(parts.map(p=>[String(p.id),p]));
        function join(p,n){
            if(owners.has(n))parent.set(root(p),root(owners.get(n)));
            else owners.set(n,p);
        }
        for(const [key,n] of nets){
            const p=byId.get(key.slice(0,key.lastIndexOf(':')));
            if(p)join(p,n);
        }
        const rails=Symbol();
        for(const p of parts)if(['Ground','VCC','LogicRail'].includes(p.type))join(p,rails);
        const groups=new Map();
        for(const p of parts){
            const key=root(p);
            if(!groups.has(key))groups.set(key,[]);
            groups.get(key).push(p);
        }
        if(new Set(batteries.map(root)).size===1)return CircuitSimulator.solveDC(parts,nets);
        const solved=Array.from(groups.values(),group=>CircuitSimulator.solveDC(group,nets));
        const result=solved.find(s=>/short circuit|one battery|conflicting/i.test(s.status))
            ||solved.find(s=>s.amps)||solved.find(s=>s.voltage)||solved[0];
        for(const key of ['currents','readings','gateVoltages','voltages','meterErrors']){
            result[key]=new Map(solved.flatMap(s=>Array.from(s[key]||[])));
        }
        if(result.meterErrors.size)result.status=result.meterErrors.values().next().value;
        return result;
    }

    function solve(parts,nets,types) {
        const scopes=parts.filter(p=>p.type==='lib511');
        if(scopes.length){
            const circuit=parts.filter(p=>p.type!=='lib511');
            const result=solve(circuit,nets,types);
            result.scopeTraces=new Map();
            for(const scope of scopes){
                const net=k=>nets.get(scope.id+':'+k);
                const reference=result.voltages?.get(net(2));
                const channels=[0,1].map(k=>{
                    if(result.transientNets){
                        const trace=result.transientNets.get(net(k));
                        const common=result.transientNets.get(net(2));
                        return trace&&common ? trace.map((v,i)=>v-common[i]) : null;
                    }
                    const signal=result.signalNets?.get(net(k));
                    if(signal)return signal;
                    const voltage=result.voltages?.get(net(k));
                    if(voltage!==undefined&&reference!==undefined)return new Float64Array(LibrarySignals.count).fill(voltage-reference);
                    return null;
                });
                result.scopeTraces.set(scope.id,channels);
                if(channels.some(Boolean)){
                    result.traces??=new Map();
                    result.traces.set(scope.id,channels.filter(Boolean));
                }
            }
            return result;
        }
        const chips=parts.filter(p=>types[p.type].units);
        if(chips.length){
            const flat=parts.filter(p=>!types[p.type].units), links=new Map(nets), defs={...types};
            const powered=new Map(), maps=new Map();
            const netSize=new Map();
            for(const n of nets.values())netSize.set(n,(netSize.get(n)||0)+1);
            for(const chip of chips){
                const def=types[chip.type],pin=n=>nets.get(chip.id+':'+(n-1));
                const supply=n=>parts.some(p=>{
                    const type=types[p.type].base||p.type;
                    if(type==='Battery')return p.value>=4.75&&p.value<=5.25&&nets.get(p.id+':'+Number(n===14))===pin(n);
                    return nets.get(p.id+':0')===pin(n)&&(n===14?type==='VCC'||p.type==='lib271':type==='Ground'||p.type==='lib272');
                });
                const ok=supply(14)&&supply(7)&&pin(14)!==pin(7);
                powered.set(chip.id,ok);
                const map=Array(14).fill(null);
                maps.set(chip.id,map);
                if(!ok)continue;
                def.units.forEach((pins,k)=>{
                    // Unused sections do not prevent an independent wired gate from running.
                    if(!pins.some(n=>netSize.get(pin(n))>1))return;
                    const id=chip.id+'-gate-'+k;
                    defs[id]={gate:def.gate,pins:pins.map(()=>[0,0])};
                    flat.push({type:id,id,state:{}});
                    pins.forEach((n,j)=>{links.set(id+':'+j,pin(n));map[n-1]=[id,j];});
                });
            }
            const result=solve(flat,links,defs);
            result.bits??=new Map();
            for(const chip of chips){
                const ok=powered.get(chip.id);
                const values=maps.get(chip.id).map(pair=>pair?result.bits.get(pair[0])?.[pair[1]]:'');
                values[6]=ok?0:'?';values[13]=ok?1:'?';
                result.bits.set(chip.id,values);
                if(!ok)result.status='Connect pin 14 to '+types[chip.type].row.pinNames[13]+' and pin 7 to ground';
                else if(result.status==='Open circuit')result.status='Powered logic';
            }
            return result;
        }
        const connectedPins=new Map();
        for(const net of nets.values())connectedPins.set(net,(connectedPins.get(net)||0)+1);
        const sampled=parts.filter(p=>{
            const def=types[p.type];
            if(!def.signal)return false;
            return !def.poweredAmp||![3,4].some(k=>(connectedPins.get(nets.get(p.id+':'+k))||0)>1);
        });
        if(sampled.length){
            const sampledParts=new Set(sampled);
            const rest=parts.filter(p=>!sampledParts.has(p));
            const pins=p=>types[p.type].pins||[0,1];
            const node=(p,k)=>nets.get(p.id+':'+k);
            const connected=new Set(sampled.flatMap(p=>pins(p).flatMap((_,k)=>p.type==='lib292'&&k===1?[]:[node(p,k)])));
            const mixed=rest.some(p=>pins(p).some((_,k)=>connected.has(node(p,k))));
            const result=rest.length?solve(rest,nets,types):
                {currents:new Map(),readings:new Map(),voltage:0,amps:0,digitalOnly:true,status:'Signal trace · 64 ms at 16 kHz'};
            const {traces,error,drivers}=LibrarySignals.solve(sampled,nets,types);
            result.traces=traces;
            result.signalNets=drivers;
            if(error)result.status=error;
            else if(mixed&&sampled.every(p=>p.type==='lib292')){
                const simulator=typeof module==='undefined'?Transient:require('./transient');
                const referenceNets=new Set(parts.filter(p=>(types[p.type].base||p.type)==='Ground')
                    .map(p=>node(p,0)).concat(sampled.map(p=>node(p,1))));
                const reached=new Set(connected);
                const selected=new Set(sampled);
                // A separate circuit can share ground without becoming a load on the generator.
                for(let changed=true;changed;){
                    changed=false;
                    for(const part of rest){
                        if(selected.has(part)||!pins(part).some((_,k)=>reached.has(node(part,k))))continue;
                        selected.add(part);
                        pins(part).forEach((_,k)=>{if(!referenceNets.has(node(part,k)))reached.add(node(part,k));});
                        changed=true;
                    }
                }
                const circuit=parts.filter(p=>selected.has(p)||(types[p.type].base||p.type)==='Ground');
                const transient=simulator.solve(circuit,nets,types,drivers,LibrarySignals.fs,LibrarySignals.count);
                result.transientNets=transient.traces;
                result.digitalOnly=true;
                result.status=transient.error||'Transient · 64 ms at 16 ksample/s';
            }else if(mixed)result.status='Signal blocks require separate wiring from DC and logic';
            return result;
        }
        const digital=parts.filter(p=>types[p.type].gate);
        if(!digital.length)return solveDC(parts,nets,types);
        const signals=new Map(), digitalNets=new Set();
        let conflict=false;
        const net=(p,k)=>nets.get(p.id+':'+k);
        for(const p of digital)types[p.type].pins.forEach((_,i)=>digitalNets.add(net(p,i)));
        const driven=new Set();
        for(const p of digital){
            const g=types[p.type].gate;
            g.outputs.forEach((_,i)=>{
                const n=net(p,g.inputs.length+i);
                if(driven.has(n))conflict=true;
                driven.add(n);
            });
        }
        const analog=parts.filter(p=>!types[p.type].gate);
        const loads=new Set();
        for(const p of analog){
            const type=types[p.type].base||p.type;
            (types[p.type].pins||[0,1]).forEach((_,i)=>{
                const n=net(p,i);
                if(!digitalNets.has(n))return;
                if(type==='VCC'||type==='Ground'){
                    const v=Number(type==='VCC');
                    if(driven.has(n)||signals.has(n)&&signals.get(n)!==v)conflict=true;
                    signals.set(n,v);
                }else if(['LED','Resistor','Multimeter','Diode'].includes(type)&&driven.has(n))loads.add(n);
                else conflict=true;
            });
        }
        // Propagate combinational signals to a fixed point. Unconnected inputs stay unknown.
        for(let pass=0;pass<=digital.length;pass++){
            let changed=false;
            for(const p of digital){
                const g=types[p.type].gate;
                const args=g.inputs.map((_,k)=>signals.get(net(p,k)));
                if(conflict||args.includes(undefined))continue;
                const outputs=g.run?g.run(args,p,+types[p.type].row.id):g.symbol==='IN'?[Number(p.state.state==='closed')]:
                    g.transition?clocked(p,g,args):g.evaluate(...args);
                if(outputs.includes('X')){conflict=true;break;}
                outputs.forEach((v,k)=>{
                    if(v===null)return;
                    const n=net(p,g.inputs.length+k);
                    if(signals.has(n)){if(signals.get(n)!==v)conflict=true;}
                    else {signals.set(n,v);changed=true;}
                });
            }
            if(!changed)break;
        }
        const connections=new Map(nets);
        if(!conflict)for(const n of loads){
            const value=signals.get(n);
            if(value!==0&&value!==1)continue;
            const id='logicRail'+analog.length;
            connections.set(id+':0',n);
            analog.push({id,type:'LogicRail',value});
        }
        const result=analog.length?solveDC(analog,connections,types):
            {currents:new Map(),readings:new Map(),voltage:0,amps:0,status:'Digital logic'};
        result.digitalOnly=!analog.length;
        result.bits=new Map();
        let missing=false;
        for(const p of digital){
            const values=types[p.type].pins.map((_,i)=>conflict?'X':signals.get(net(p,i))??'?');
            if(values.includes('?'))missing=true;
            result.bits.set(p.id,values);
        }
        if(conflict)result.status='Check conflicting drivers, invalid inputs or mixed wiring';
        else if(missing)result.status='Check floating logic inputs or feedback';
        return result;
    }
    return {register,solve};
})();
if(typeof module!=='undefined')module.exports=LibraryModels;
