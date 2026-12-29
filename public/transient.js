'use strict';

const Transient = (() => {
    // Approximate room-temperature level-1 models for the library's MOSFET families.
    function channel(vgs, vds, threshold, beta) {
        const overdrive = vgs - threshold;
        if (overdrive <= 0) return [0, 0, 0];
        const drain = Math.min(vds, overdrive);
        const ideal = beta * drain * (overdrive - drain / 2);
        const slope = 1 + 0.025 * vds;
        return [ideal * slope, beta * drain * slope,
            beta * (overdrive - drain) * slope + 0.025 * ideal];
    }

    function solveLinear(matrix) {
        const size = matrix.length;
        for (let col = 0; col < size; col++) {
            let pivot = col;
            for (let row = col + 1; row < size; row++) {
                if (Math.abs(matrix[row][col]) > Math.abs(matrix[pivot][col])) pivot = row;
            }
            if (Math.abs(matrix[pivot][col]) < 1e-15) return null;
            [matrix[col], matrix[pivot]] = [matrix[pivot], matrix[col]];
            for (let row = col + 1; row < size; row++) {
                const factor = matrix[row][col] / matrix[col][col];
                if (!factor) continue;
                for (let k = col + 1; k <= size; k++) matrix[row][k] -= factor * matrix[col][k];
            }
        }
        const values = new Float64Array(size);
        for (let row = size - 1; row >= 0; row--) {
            let sum = matrix[row][size];
            for (let k = row + 1; k < size; k++) sum -= matrix[row][k] * values[k];
            values[row] = sum / matrix[row][row];
        }
        return values;
    }

    function solve(parts, nets, types, drivers, fs, count) {
        const type = p => types[p.type].base || p.type;
        const pin = (p,k) => nets.get(p.id+':'+k);
        const ground = new Set(parts.filter(p=>type(p)==='Ground').map(p=>pin(p,0)));
        const generators = parts.filter(p=>p.type==='lib292');
        if (!ground.size && generators.length) ground.add(pin(generators[0],1));
        if (!ground.size) return {error:'Connect a ground reference'};
        const reference = ground.values().next().value;
        const nodes = new Map();
        const sources = [];
        const passive = [];
        const transistors = [];
        const diodes = [];
        const bipolar = [];
        const amplifiers = [];
        const unsupported = [];
        const vccRails = new Map();
        const index = net => {
            if (ground.has(net)) return -1;
            if (!nodes.has(net)) nodes.set(net,nodes.size);
            return nodes.get(net);
        };
        const source = (a,b,value,trace) => sources.push({a:index(a),b:index(b),value,trace});
        const resistor = (a,b,value) => passive.push({kind:'Resistor',a:index(a),b:index(b),value});
        const diode = (a,b,drop,resistance=10) => diodes.push({a:index(a),b:index(b),drop,resistance});
        for (const p of parts) {
            const kind = type(p);
            const a = pin(p,0), b = pin(p,1);
            const def = types[p.type];
            const model = +def.row?.id;
            if (kind==='Ground') continue;
            if (p.type==='lib292') {
                for (const k of [0,2]) source(pin(p,k),pin(p,1),0,drivers.get(pin(p,k)));
            } else if (kind==='Battery') source(b,a,p.value);
            else if (kind==='VCC') {
                const value=p.value??5;
                if(vccRails.has(a)&&vccRails.get(a)!==value)return {error:'Conflicting VCC voltages on the same net'};
                if(!vccRails.has(a))source(a,reference,value);
                vccRails.set(a,value);
            }
            else if (kind==='Dual') {
                source(b,a,p.value);
                source(pin(p,2),a,-p.value);
            } else if (kind==='Negative'||kind==='NegativeSupply') {
                source(kind==='Negative'?a:b,kind==='Negative'?reference:a,-p.value);
            } else if (kind==='Current') {
                passive.push({kind:'Current',a:index(a),b:index(b),value:p.value*.001});
            } else if (count===0 && kind==='Multimeter' && p.state.mode==='V') {
                resistor(a,b,1e7);
            } else if (model===3) {
                const percent=Math.min(100,Math.max(0,p.value));
                resistor(a,pin(p,2),Math.max(.001,percent*100));
                resistor(pin(p,2),b,Math.max(.001,(100-percent)*100));
            } else if (model===4) {
                resistor(a,b,p.value);
                resistor(pin(p,2),pin(p,3),p.value);
            } else if ([5,6,7].includes(model)) {
                const value=model===5 ? 10000*Math.exp(3950*(1/(p.value+273.15)-1/298.15))
                    : model===6 ? 1000*(1+.004*(p.value-25)) : 10000*(100/Math.max(.01,p.value))**.7;
                if(!Number.isFinite(value)||value<=0)return {error:'Check the sensor operating value on '+def.name};
                resistor(a,b,value);
            } else if ([460,461,462,466].includes(model)) {
                const closed=p.state.state==='closed';
                if(model===460)resistor(a,pin(p,closed?2:1),.001);
                if(model===461&&closed){
                    resistor(a,b,.001);
                    resistor(pin(p,2),pin(p,3),.001);
                }
                if(model===462){
                    const contact=closed?2:1;
                    resistor(a,pin(p,contact),.001);
                    resistor(pin(p,3),pin(p,contact+3),.001);
                }
                if(model===466)resistor(a,pin(p,Math.min(3,Math.max(1,Math.round(p.value)))),.001);
            } else if (model===38) {
                const plus=pin(p,2),minus=pin(p,3);
                for(const input of [a,b]){
                    diode(input,plus,.7,1);
                    diode(minus,input,.7,1);
                }
            } else if (model===24||model===25) {
                diode(a,b,.7);
                diode(b,a,model===24?5.1:12);
            } else if (model===36) {
                [2,2.2,3.2].forEach((drop,k)=>diode(pin(p,k),pin(p,3),drop));
            } else if (kind==='LED'||kind==='Diode') diode(a,b,p.value,kind==='LED'?10:2);
            else if ([546,547,548,549].includes(model)) index(a);
            else if ([541,542,550,551,552,553].includes(model)) {
                def.pins.forEach((_,k)=>{if(k)resistor(a,pin(p,k),.0001);});
            } else if (['Resistor','Capacitor','Inductor','Switch'].includes(kind)) {
                if (kind==='Switch' && p.state.state!=='closed') continue;
                const value=kind==='Switch' ? 0.001 : p.value;
                if (!Number.isFinite(value)||value<=0) return {error:'Transient analysis requires positive component values'};
                passive.push({kind,a:index(a),b:index(b),value,history:0});
            } else if (kind==='MOSFET') {
                const pChannel=[55,58,62,63].includes(model);
                const power=model>=59&&model<=63;
                transistors.push({d:index(a),s:index(b),g:index(pin(p,2)),polarity:pChannel?-1:1,
                    threshold:model===61?1.5:power?3:2.1,beta:power?1:.045});
            } else if (kind==='BJT') {
                bipolar.push({b:index(a),c:index(b),e:index(pin(p,2)),polarity:def.pnp?-1:1,
                    drop:def.darlington?1.35:.65,beta:def.darlington?750:100});
            } else if (def.poweredAmp) {
                if (![3,4].every(k=>parts.some(other=>other!==p&&
                    (types[other.type].pins||[0,1]).some((_,j)=>pin(other,j)===pin(p,k))))) {
                    return {error:'Connect both supply pins on '+def.name};
                }
                amplifiers.push({plus:index(a),minus:index(b),out:index(pin(p,2)),
                    high:index(pin(p,3)),low:index(pin(p,4)),headroom:model===74?1:0,
                    gain:model===73?1e5:5e4,history:0});
            } else unsupported.push(types[p.type].name);
        }
        if (unsupported.length) return {error:'Transient model unavailable for '+[...new Set(unsupported)].join(', ')};
        if (nodes.size+sources.length>80) return {error:'Transient circuit exceeds 80 solver nodes and voltage sources'};
        const dt = 1/fs;
        const voltage = (values,k) => k<0 ? 0 : values[k];
        const size = nodes.size+sources.length;
        function step(previous, sample, bias) {
            let guess = previous;
            const nonlinear = transistors.length+diodes.length+bipolar.length+amplifiers.length>0;
            for (let iteration = 0; iteration < 80; iteration++) {
                const matrix = Array.from({length:size},()=>new Float64Array(size+1));
                const stamp = (row,col,value) => { if(row>=0 && col>=0)matrix[row][col]+=value; };
                function branch(a,b,g,offset=0) {
                    stamp(a,a,g); stamp(b,b,g); stamp(a,b,-g); stamp(b,a,-g);
                    stamp(a,size,-offset); stamp(b,size,offset);
                }
                for (let k=0;k<nodes.size;k++) stamp(k,k,1e-12);
                for (const {kind,a,b,value,history} of passive) {
                    if (kind==='Capacitor') {
                        if (!bias) {
                            const g=value*1e-6/dt;
                            branch(a,b,g,-g*history);
                        }
                    } else if (kind==='Inductor') {
                        branch(a,b,bias?1e6:dt/(value*1e-3),bias?0:history);
                    } else if (kind==='Current') branch(a,b,0,value);
                    else if(a!==b)branch(a,b,1/value);
                }
                for (const [k,{a,b,value,trace}] of sources.entries()) {
                    const row=nodes.size+k;
                    stamp(a,row,1); stamp(b,row,-1); stamp(row,a,1); stamp(row,b,-1);
                    stamp(row,size,trace ? trace[sample] : value);
                }
                const at=k=>voltage(guess,k);
                for(const {a,b,drop,resistance} of diodes){
                    if(at(a)-at(b)>drop)branch(a,b,1/resistance,-drop/resistance);
                }
                for (const fet of transistors) {
                    const {polarity,threshold,beta}=fet;
                    const reversed=polarity*(at(fet.d)-at(fet.s))<0;
                    const d=reversed?fet.s:fet.d, s=reversed?fet.d:fet.s, g=fet.g;
                    const vgs=polarity*(at(g)-at(s));
                    const vds=polarity*(at(d)-at(s));
                    const [amps,gm,gds]=channel(vgs,vds,threshold,beta);
                    branch(d,s,gds,polarity*(amps-gds*vds-gm*vgs));
                    stamp(d,g,gm); stamp(d,s,-gm); stamp(s,g,-gm); stamp(s,s,gm);
                    // The body diode runs from the physical source to the drain.
                    const [anode,cathode]=polarity===1?[fet.s,fet.d]:[fet.d,fet.s];
                    if (at(anode)-at(cathode)>0.7) branch(anode,cathode,0.5,-0.35);
                }
                for(const {b,c,e,polarity,drop,beta} of bipolar){
                    // Forward and reverse junctions with controlled collector/emitter current.
                    for(const [terminal,other,gain] of [[e,c,beta],[c,e,2]]){
                        if(polarity*(at(b)-at(terminal))<=drop)continue;
                        const g=.001;
                        branch(b,terminal,g,-polarity*g*drop);
                        const gm=g*gain;
                        stamp(other,b,gm);stamp(other,terminal,-gm);
                        stamp(terminal,b,-gm);stamp(terminal,terminal,gm);
                        stamp(other,size,polarity*gm*drop);stamp(terminal,size,-polarity*gm*drop);
                    }
                }
                for(const amp of amplifiers){
                    const {plus,minus,out,high,low,headroom,gain,history}=amp;
                    if(at(high)-at(low)<=2*headroom)continue;
                    const blend=bias?1:dt/(dt+1/(2*Math.PI*20));
                    const mid=(at(high)+at(low))/2;
                    const drive=(1-blend)*history+blend*(mid+gain*(at(plus)-at(minus)));
                    const top=at(high)-headroom, bottom=at(low)+headroom;
                    const unconstrained=iteration===0||drive>=bottom&&drive<=top;
                    const g=1/25;
                    branch(out,-1,g,-g*(unconstrained?drive:Math.max(bottom,Math.min(top,drive))));
                    if(unconstrained){
                        const slope=g*blend*gain;
                        stamp(out,plus,-slope);stamp(out,minus,slope);
                        stamp(out,size,-slope*(at(plus)-at(minus)));
                    }
                }
                const next=solveLinear(matrix);
                if (!next || !next.every(Number.isFinite)) return null;
                let delta=0;
                for (let k=0;k<nodes.size;k++) delta=Math.max(delta,Math.abs(next[k]-guess[k]));
                if (!nonlinear || delta<1e-7) return next;
                const damping=Math.min(1,0.4/delta);
                guess=next.map((value,k)=>guess[k]+damping*(value-guess[k]));
            }
            return null;
        }
        function saveHistory(values,bias) {
            for (const element of passive) {
                const v=voltage(values,element.a)-voltage(values,element.b);
                if (element.kind==='Capacitor') element.history=v;
                if (element.kind==='Inductor') element.history=bias?v*1e6:element.history+v*dt/(element.value*1e-3);
            }
            for(const amp of amplifiers)amp.history=voltage(values,amp.out);
        }
        let values=step(new Float64Array(size),0,true);
        if (!values) return {error:'Check for shorted voltage sources or an invalid DC bias'};
        if(count===0)return {voltages:new Map([...nodes].map(([net,k])=>[net,values[k]])
            .concat([...ground].map(net=>[net,0])))};
        saveHistory(values,true);
        const traces = new Map([...nodes.keys(),...ground].map(net=>[net,new Float64Array(count)]));
        for (let sample=0;sample<count;sample++) {
            values=step(values,sample,false);
            if (!values) return {error:'Transient solver could not converge at '+(1000*sample/fs).toFixed(2)+' ms'};
            saveHistory(values,false);
            for (const [net,k] of nodes) traces.get(net)[sample]=values[k];
        }
        return {traces};
    }
    return {solve,channel,solveLinear};
})();
if (typeof module!=='undefined') module.exports=Transient;
