'use strict';

(function () {
    const LOW_RESISTANCE = 0.0001;

    function reachable(seeds, branches) {
        const seen = new Set(seeds);
        const queue = [...seen];
        const neighbors = new Map();
        for (const { a, b } of branches) {
            if (!neighbors.has(a)) neighbors.set(a, []);
            if (!neighbors.has(b)) neighbors.set(b, []);
            neighbors.get(a).push(b);
            neighbors.get(b).push(a);
        }
        for (const node of queue) {
            for (const next of neighbors.get(node) || []) {
                if (seen.has(next)) continue;
                seen.add(next);
                queue.push(next);
            }
        }
        return seen;
    }

    function solveVoltages(branches, fixed) {
        const nodes = [...reachable(fixed.keys(), branches)].filter(node => !fixed.has(node));
        const indices = new Map(nodes.map((node, i) => [node, i]));
        const n = nodes.length;
        const matrix = nodes.map(() => new Float64Array(n + 1));
        function stamp(a, b, conductance, drop) {
            const i = indices.get(a);
            if (i === undefined) return;
            matrix[i][i] += conductance;
            matrix[i][n] += conductance * drop;
            if (fixed.has(b)) matrix[i][n] += conductance * fixed.get(b);
            else matrix[i][indices.get(b)] -= conductance;
        }
        for (const { a, b, resistance, drop = 0, control } of branches) {
            if (a === b) continue;
            if (control) {
                // Collector current is beta times the forward base current.
                for (const [net, sign] of [[a,1],[b,-1]]) {
                    const i=indices.get(net);
                    if(i===undefined)continue;
                    const g=sign*control.beta/control.resistance;
                    matrix[i][n]+=g*control.drop;
                    for(const [key,k] of [[control.a,g],[control.b,-g]]) {
                        if(fixed.has(key))matrix[i][n]-=k*fixed.get(key);
                        else matrix[i][indices.get(key)]+=k;
                    }
                }
                continue;
            }
            stamp(a, b, 1 / resistance, drop);
            stamp(b, a, 1 / resistance, -drop);
        }
        for (let col = 0; col < n; col++) {
            let pivot = col;
            for (let row = col + 1; row < n; row++) {
                if (Math.abs(matrix[row][col]) > Math.abs(matrix[pivot][col])) pivot = row;
            }
            if (Math.abs(matrix[pivot][col]) < 1e-15) return new Map(fixed);
            [matrix[pivot], matrix[col]] = [matrix[col], matrix[pivot]];
            for (let row = col + 1; row < n; row++) {
                const factor = matrix[row][col] / matrix[col][col];
                for (let j = col; j <= n; j++) matrix[row][j] -= factor * matrix[col][j];
            }
        }
        const voltages = new Map(fixed);
        for (let i = n - 1; i >= 0; i--) {
            let value = matrix[i][n];
            for (let j = i + 1; j < n; j++) value -= matrix[i][j] * voltages.get(nodes[j]);
            voltages.set(nodes[i], value / matrix[i][i]);
        }
        return voltages;
    }

    function current(branch, voltages) {
        if(branch.control)return branch.control.beta*current(branch.control,voltages);
        const a = voltages.get(branch.a);
        const b = voltages.get(branch.b);
        return a === undefined || b === undefined || branch.a === branch.b
            ? 0 : (a - b - (branch.drop || 0)) / branch.resistance;
    }

    function resistanceBetween(a, b, branches) {
        if (a === b) return 0;
        if (!reachable([a], branches).has(b)) return Infinity;
        const voltage = solveVoltages(branches, new Map([[a, 1], [b, 0]]));
        let amps = 0;
        for (const branch of branches) {
            if (branch.a === a) amps += current(branch, voltage);
            if (branch.b === a) amps -= current(branch, voltage);
        }
        return 1 / amps;
    }

    function solveDC(parts, nets) {
        const node = (part, pin) => nets.get(part.id + ':' + pin);
        const readings = new Map();
        const currents = new Map();
        const gateVoltages = new Map();
        const batteries = parts.filter(part => part.type === 'Battery');
        const ground = parts.filter(part => part.type === 'Ground').map(part => node(part, 0));
        const vcc = parts.filter(part => part.type === 'VCC');
        const supplies=parts.filter(p=>['Negative','NegativeSupply','Dual','Current','LogicRail'].includes(p.type));
        const hasSource = Boolean(supplies.length || batteries.length || vcc.length && ground.length);
        const voltage = batteries[0]?.value ?? (vcc.length&&hasSource ? vcc[0].value??5
            : supplies.some(p=>p.type==='LogicRail') ? 5 : supplies[0]?.value??0);
        const low = new Set(ground);
        const high = new Set(hasSource ? vcc.map(part=>node(part,0)) : []);
        for (const battery of batteries) {
            low.add(node(battery, 0));
            high.add(node(battery, 1));
        }

        const passive = [];
        const rails=[];
        for(const p of supplies){
            if(p.type==='LogicRail'){
                if(p.value===0)low.add(node(p,0));
                else rails.push([node(p,0),5]);
            }else if(p.type==='Current'){
                if(!ground.length&&!batteries.length)low.add(node(p,0));
                passive.push({id:p.id,a:node(p,0),b:node(p,1),resistance:1e9,drop:-p.value*1e6});
            }else if(p.type==='Dual'){
                low.add(node(p,0));high.add(node(p,1));
                rails.push([node(p,1),p.value],[node(p,2),-p.value]);
            }else{
                if(p.type==='NegativeSupply')low.add(node(p,0));
                rails.push([node(p,p.type==='Negative'?0:1),-p.value]);
            }
        }
        const transistors = [];
        const nonlinear = [];
        for (const part of parts) {
            const branch = { id: part.id, a: node(part, 0), b: node(part, 1) };
            if(part.type==='BJT'){
                const [base,collector,emitter]=[0,1,2].map(k=>node(part,k));
                const pair=(x,y)=>part.pnp?{a:y,b:x}:{a:x,b:y};
                transistors.push({
                    base:{...pair(base,emitter),id:part.id+'-base',resistance:100,drop:part.darlington?1.4:.7,beta:part.darlington?1000:100},
                    collector:{...pair(collector,emitter),id:part.id,resistance:1,drop:part.darlington ? .9 : .2},
                    mode:'off'
                });
            }
            if (part.type === 'Resistor') passive.push({ ...branch, resistance: part.value });
            if (part.type === 'Inductor' || part.type === 'Switch' && part.state.state === 'closed') {
                passive.push({ ...branch, resistance: LOW_RESISTANCE });
            }
            if (['LED', 'Diode', 'MOSFET'].includes(part.type)) {
                nonlinear.push({ ...branch, part });
            }
        }

        // Validate connections before adding meter impedances. A misplaced meter
        // must neither complete an open loop nor bypass a component.
        const meters=parts.filter(p=>p.type==='Multimeter');
        const meterErrors=new Map();
        const result = { voltage, amps: 0, resistance: Infinity, readings, currents, gateVoltages, meterErrors, status: 'Open circuit' };
        if (batteries.length > 1) return { ...result, status: 'Use one battery per DC circuit.' };
        if ([...high].some(net => low.has(net))) return { ...result, status: 'Short circuit across the supply.' };
        if (low.size && [...reachable(low, passive.filter(branch => branch.resistance === LOW_RESISTANCE))].some(net => high.has(net))) {
            return { ...result, status: 'Short circuit across the supply.' };
        }

        const fixed = new Map([...low].map(net => [net, 0]));
        for (const battery of batteries) fixed.set(node(battery,1),battery.value);
        if(hasSource)for(const part of vcc)rails.push([node(part,0),part.value??5]);
        for(const [key,v] of rails){
            if(fixed.has(key)&&fixed.get(key)!==v)return {...result,status:'Conflicting supply voltages'};
            fixed.set(key,v);
        }
        const terminals=p=>({id:p.id,a:node(p,0),b:node(p,1)});
        const loads=parts.filter(p=>['Resistor','Switch','Inductor','Capacitor','LED','Diode','MOSFET'].includes(p.type))
            .map(terminals).concat(transistors.flatMap(t=>[t.base,t.collector]));
        const ammeters=meters.filter(p=>p.state.mode==='A');
        const sources=supplies.filter(p=>p.type==='Current').map(terminals);
        const across=(edge,a,b)=>edge.a===a&&edge.b===b||edge.a===b&&edge.b===a;
        // A path through another supply terminal is not a parallel load.
        function spansLoad(a,b,edges){
            const allowed=n=>n===a||n===b||!fixed.has(n);
            return reachable([a],edges.filter(e=>allowed(e.a)&&allowed(e.b))).has(b);
        }
        const series=[];
        for(const meter of ammeters){
            const {id,a,b}=terminals(meter);
            const paths=loads.concat(ammeters.filter(m=>m!==meter).map(terminals));
            const left=reachable([a],paths),right=reachable([b],paths);
            const rails=[...fixed.keys()];
            const loop=rails.some(x=>left.has(x)&&rails.some(y=>x!==y&&right.has(y)))||
                sources.some(s=>left.has(s.a)&&right.has(s.b)||left.has(s.b)&&right.has(s.a));
            const seriesNode=n=>Number(fixed.has(n))+paths.concat(sources).filter(e=>e.a===n||e.b===n).length===1;
            if(!loop||fixed.has(a)&&fixed.has(b)||!(seriesNode(a)||seriesNode(b))||spansLoad(a,b,paths.concat(sources))){
                meterErrors.set(id,'Connect in series');
                continue;
            }
            series.push({id,a,b,resistance:LOW_RESISTANCE});
        }
        const paths=loads.concat(series,sources);
        for(const meter of meters){
            const {id,a,b}=terminals(meter);
            if(meter.state.mode==='V'){
                const parallel=fixed.has(a)&&fixed.has(b)||spansLoad(a,b,paths);
                if(a===b||!hasSource||!parallel)meterErrors.set(id,'Connect in parallel');
                else if(meter.inputResistance)passive.push({id,a,b,resistance:meter.inputResistance});
            }
            if(meter.state.mode==='Ω'){
                const attached=parts.filter(p=>p!==meter&&[0,1,2].some(k=>{
                    const n=node(p,k);
                    return n!==undefined&&(n===a||n===b);
                }));
                const target=attached[0];
                if(a===b||attached.length!==1||!across(terminals(target),a,b)||
                    !['Resistor','Inductor','Switch','Capacitor'].includes(target.type)){
                    meterErrors.set(id,'Isolate one component');
                }else readings.set(id,resistanceBetween(a,b,passive));
            }
        }
        passive.push(...series);
        // Small off-state conductance keeps nonlinear branch endpoints available
        // for bias calculation. It does not count towards reported current.
        let states = nonlinear.map(() => false);
        let active = passive;
        let voltages = fixed;
        let converged = false;
        for (let iteration = 0; iteration < 40; iteration++) {
            const modeled = nonlinear.map(({ part, ...branch }, i) => {
                if (!states[i]) return { ...branch, resistance: 1e9 };
                if (part.type === 'MOSFET') return { ...branch, resistance: 0.1 };
                return { ...branch, resistance: 10, drop: part.value };
            });
            const bjts=transistors.flatMap(({base,collector,mode})=>{
                if(mode==='off')return [];
                return [base,mode==='active'?{...collector,control:base}:collector];
            });
            active = [...passive,...bjts, ...modeled.filter((_, i) => states[i])];
            voltages = solveVoltages([...passive, ...modeled,...bjts], fixed);
            let changed=false;
            for(const t of transistors){
                const {base,collector,mode}=t;
                const drive=current(base,voltages)*base.beta;
                const capacity=current(collector,voltages);
                t.mode=drive<=0?'off':capacity < (mode==='saturated'?drive:0)?'saturated':'active';
                if(t.mode!==mode)changed=true;
            }
            for (const { part, b } of nonlinear) {
                if (part.type === 'MOSFET') {
                    const gate = voltages.get(node(part, 2));
                    const source = voltages.get(b);
                    if (gate !== undefined && source !== undefined) gateVoltages.set(part.id, gate - source);
                }
            }
            const next = nonlinear.map(({ part, a, b }) => {
                if (part.type === 'MOSFET') {
                    const pChannel = ['IRF9540','AO3401','IRF9540N','IRF4905','PMOS','BS250'].includes(part.value);
                    const vgs = gateVoltages.get(part.id) ?? 0;
                    return (pChannel ? -vgs : vgs) > 3.5;
                }
                return (voltages.get(a) ?? 0) - (voltages.get(b) ?? 0) > part.value;
            });
            if (!changed && next.every((state, i) => state === states[i])) {
                converged = true;
                break;
            }
            states = next;
            gateVoltages.clear();
        }
        if (!converged) return { ...result, status: 'The simplified device model did not converge.' };

        result.voltages=voltages;
        for (const branch of active) {
            const amps = current(branch, voltages);
            currents.set(branch.id, amps);
            if (high.has(branch.a)) result.amps += amps;
            if (high.has(branch.b)) result.amps -= amps;
        }
        if(supplies.length&&!high.size&&supplies.every(p=>p.type==='LogicRail')){
            for(const branch of active){
                if(rails.some(([n])=>n===branch.a))result.amps+=currents.get(branch.id);
                if(rails.some(([n])=>n===branch.b))result.amps-=currents.get(branch.id);
            }
        }else if(supplies.length&&!high.size){
            const p=supplies[0];
            if(p.type==='Current'){
                result.voltage=(voltages.get(node(p,1))??0)-(voltages.get(node(p,0))??0);
                result.amps=currents.get(p.id)||0;
            }else{
                result.voltage=-p.value;
                for(const branch of active){
                    if(branch.b===rails[0][0])result.amps+=currents.get(branch.id);
                    if(branch.a===rails[0][0])result.amps-=currents.get(branch.id);
                }
            }
        }
        if (Math.abs(result.amps) > 1e-8) {
            result.resistance = voltage / Math.abs(result.amps);
            result.status = 'Running';
        } else if (!hasSource) {
            result.status = 'No DC source. Resistance can be measured on an unpowered circuit.';
        }

        for (const part of meters) {
            if(meterErrors.has(part.id))continue;
            const a = node(part, 0);
            const b = node(part, 1);
            const mode = part.state.mode;
            if(mode==='V'){
                if(voltages.has(a)&&voltages.has(b))readings.set(part.id,voltages.get(a)-voltages.get(b));
                else meterErrors.set(part.id,'Check power');
            }
            if(mode==='A')readings.set(part.id,currents.get(part.id)||0);
        }
        const leds=parts.filter(p=>p.type==='LED');
        if(meterErrors.size)result.status=meterErrors.values().next().value;
        else if(meters.some(p=>p.state.mode==='Ω'))result.status='Measuring resistance';
        else if(meters.some(p=>p.state.mode==='V')&&Math.abs(result.amps)<.00001)
            result.status='Measuring voltage';
        else if(leds.length&&leds.every(p=>!(currents.get(p.id)>0))&&hasSource)
            result.status='LED off · check A (+), K (−) and supply voltage';
        return result;
    }

    const quadGates = [[1, 2, 3], [4, 5, 6], [9, 10, 8], [12, 13, 11]];
    const gateModels = {
        '74LS00': [quadGates, (a, b) => 1 - (a & b)],
        '74LS04': [[[1, 2], [3, 4], [5, 6], [9, 8], [11, 10], [13, 12]], a => 1 - a],
        '74LS08': [quadGates, (a, b) => a & b],
        '74LS32': [quadGates, (a, b) => a | b],
        '74LS86': [quadGates, (a, b) => a ^ b],
        '74LS20': [[[1, 2, 4, 5, 6], [9, 10, 12, 13, 8]], (...bits) => Number(!bits.every(Boolean))]
    };

    function solveDigital(parts, nets, inputs) {
        const node = (part, pin) => nets.get(part.id + ':' + pin);
        const gates = [];
        const unsupported = new Set();
        const drivers = [];
        let unpowered = false;
        for (const part of parts) {
            if (part.type === 'VCC') drivers.push([node(part, 0), 1]);
            if (part.type === 'Ground') drivers.push([node(part, 0), 0]);
            if (part.type === 'DigitalInput') inputs.forEach((value, pin) => drivers.push([node(part, pin), value]));
        }
        const pinIndex = pin => pin <= 7 ? pin - 1 : 21 - pin;
        for (const part of parts.filter(part => part.type === 'IC')) {
            const model = gateModels[part.value];
            if (!model) {
                unsupported.add(part.value);
                continue;
            }
            const pin = number => node(part, pinIndex(number));
            const powered = drivers.some(([net, value]) => net === pin(14) && value === 1) &&
                drivers.some(([net, value]) => net === pin(7) && value === 0);
            if (!powered) {
                unpowered = true;
                continue;
            }
            for (const pins of model[0]) {
                gates.push({ inputs: pins.slice(0, -1).map(pin), output: pin(pins.at(-1)), evaluate: model[1] });
            }
        }
        let signals = new Map();
        function drive(values, net, value) {
            if (!values.has(net)) values.set(net, value);
            else if (values.get(net) !== value) values.set(net, 'X');
        }
        let stable = false;
        for (let pass = 0; pass <= gates.length + 1; pass++) {
            const next = new Map();
            for (const [net, value] of drivers) drive(next, net, value);
            for (const gate of gates) {
                const args = gate.inputs.map(net => signals.get(net));
                if (args.some(value => value === undefined)) continue;
                drive(next, gate.output, args.includes('X') ? 'X' : gate.evaluate(...args));
            }
            if (next.size === signals.size && [...next].every(([net, value]) => signals.get(net) === value)) {
                stable = true;
                break;
            }
            signals = next;
        }
        const outputs = new Map(parts.filter(part => part.type === 'DigitalOutput').map(part =>
            [part.id, inputs.map((_, pin) => stable ? signals.get(node(part, pin)) ?? null : 'X')]));
        return { outputs, unsupported: [...unsupported], unpowered, stable, conflict: [...signals.values()].includes('X') };
    }

    const simulator = { solveDC, solveDigital, gateModels };
    if (typeof module !== 'undefined') module.exports = simulator;
    else window.CircuitSimulator = simulator;
})();
