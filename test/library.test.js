const test=require('node:test');
const assert=require('node:assert/strict');
global.componentCatalogue=require('../public/catalogue');
global.LibrarySignals=require('../public/library-signals');
global.CircuitSimulator=require('../public/circuit-simulator');
const library=require('../public/library-models');
const search=require('../public/library');
const types={};
library.register(types);

function simulate(layout, states={}){
    const nets=new Map();
    const parts=layout.map(([id,number,pins,value])=>{
        const type='lib'+String(number).padStart(3,'0');
        pins.forEach((name,k)=>nets.set(id+':'+k,name));
        return {type,id,value:value??types[type].value,state:{mode:'V',...states[id]}};
    });
    return library.solve(parts,nets,types);
}

test('dual-channel oscilloscope can observe a single sampled channel or two DC voltages',()=>{
    const sampled=simulate([['sine',273,['out']],['scope',511,['unused','out','com']]]);
    const [a,b]=sampled.scopeTraces.get('scope');
    assert.equal(a,null);
    assert.equal(b.length,1024);
    assert.ok(Math.max(...b)>.99);
    const dc=simulate([['battery',253,['g','p'],9],['upper',1,['p','mid'],1000],
        ['lower',1,['mid','g'],1000],['scope',511,['p','mid','g']]]);
    assert.deepEqual(dc.scopeTraces.get('scope').map(trace=>trace[0]),[9,4.5]);
    assert.equal(dc.amps,.0045);
});

test('transient analysis amplifies and inverts a capacitively coupled 2N7000 input',()=>{
    const layout=[
        ['generator',292,['input','ground','unused'],500],
        ['power',253,['ground','supply'],10],
        ['upper',1,['supply','gate'],20e6],
        ['lower',1,['gate','ground'],10e6],
        ['inputC',8,['input','gate'],10],
        ['drainR',1,['supply','drain'],2250],
        ['sourceR',1,['source','ground'],1000],
        ['bypass',9,['source','ground'],100],
        ['q',56,['drain','source','gate'],'2N7000'],
        ['outputC',8,['drain','output'],10],
        ['load',1,['output','ground'],1000],
        ['scope',511,['input','output','ground']]
    ];
    const nets=new Map();
    const parts=layout.map(([id,number,pins,value])=>{
        pins.forEach((net,k)=>nets.set(id+':'+k,net));
        return {id,type:'lib'+String(number).padStart(3,'0'),value,state:{amplitude:.05}};
    });
    const result=library.solve(parts,nets,types);
    assert.match(result.status,/^Transient/);
    const [input,output]=result.scopeTraces.get('scope');
    const peakToPeak=trace=>Math.max(...trace)-Math.min(...trace);
    assert.ok(Math.abs(peakToPeak(input)-.1)<1e-8);
    assert.ok(peakToPeak(output)>.5&&peakToPeak(output)<.9);
    assert.ok(input.slice(128).reduce((sum,v,k)=>sum+v*output[k+128],0)<0);
});

test('library LEDs respond to polarity, voltage and current limiting',()=>{
    for(const id of [31,32,33,34,35,37]){
        const supply=['source',257,['n','p'],9];
        const direct=simulate([supply,['lamp',id,['p','n']]]);
        assert.ok(direct.currents.get('lamp')>.03);
        assert.equal(direct.ledHints.get('lamp'),'Add series R');
        const reverse=simulate([supply,['lamp',id,['n','p']]]);
        assert.ok(!reverse.currents.get('lamp'));
        assert.equal(reverse.ledHints.get('lamp'),'Swap leads');
        const dim=simulate([['source',253,['n','p'],1],['lamp',id,['p','n']]]);
        assert.equal(dim.ledHints.get('lamp'),'Low voltage');
        const safe=simulate([supply,['r',1,['p','a'],470],['lamp',id,['a','n']]]);
        assert.ok(safe.currents.get('lamp')>.005);
        assert.equal(safe.ledHints.size,0);
    }
});

test('a second independent battery powers its own LED without disabling the example',()=>{
    const r=simulate([['one',257,['n','p'],9],['r',1,['p','a'],330],['first',31,['a','n']],
        ['two',253,['b','c'],5],['second',31,['c','b']],['meter',501,['c','b']]]);
    assert.ok(Math.abs(r.currents.get('first')-7/340)<1e-8);
    assert.equal(r.currents.get('second'),.3);
    assert.equal(r.readings.get('meter'),5);
});

test('transient bridge rectifies both half cycles and charges its filter capacitor',()=>{
    const circuit=[
        ['gen',292,['ac','g','unused'],100],
        ['bridge',38,['ac','g','p','n']],
        ['load',1,['p','n'],1000],
        ['scope',511,['ac','p','n']]
    ];
    const states={gen:{amplitude:5}};
    const result=simulate(circuit,states);
    assert.match(result.status,/^Transient/);
    const differential=r=>{
        const p=r.transientNets.get('p'),n=r.transientNets.get('n');
        return p.map((v,k)=>v-n[k]);
    };
    const raw=differential(result);
    assert.ok(raw[40]>3.4&&raw[120]>3.4);
    assert.ok(raw[80]<.01);
    const filtered=differential(simulate([...circuit,['filter',9,['p','n'],100]],states));
    assert.ok(filtered[880]>2.5);
});

test('powered 741 accepts feedback resistors and clips when overdriven',()=>{
    const circuit=[
        ['gen',292,['input','g','unused'],500],
        ['rails',265,['g','hi','lo'],12],
        ['amp',74,['g','inv','out','hi','lo']],
        ['rin',1,['input','inv'],1000],
        ['rf',1,['out','inv'],4700],
        ['scope',511,['input','out','g']]
    ];
    const result=simulate(circuit);
    assert.match(result.status,/^Transient/);
    const [a,b]=result.scopeTraces.get('scope');
    assert.ok(a[8]>.99&&b[8]<-4.5&&b[8]>-4.9, JSON.stringify([...result.transientNets].map(([name,v])=>[name,v[8]])));
    const clipped=simulate(circuit,{gen:{amplitude:4}});
    assert.match(clipped.status,/^Transient/);
    assert.ok(Math.abs(clipped.scopeTraces.get('scope')[1][8]+11)<.1);
});

test('transient BJT responds to a generator driving its base through a resistor',()=>{
    const result=simulate([
        ['gen',292,['input','g','unused'],500],
        ['ground',258,['g']],
        ['supply',259,['vcc'],6],
        ['r1',1,['vcc','collector'],1000],
        ['r2',1,['input','base'],22000],
        ['bjt',45,['base','collector','g']],
        ['scope',511,['input','collector','g']]
    ],{gen:{amplitude:2}});
    assert.match(result.status,/^Transient/);
    const [,out]=result.scopeTraces.get('scope');
    assert.ok(out[8]<2&&Math.abs(out[24]-6)<.001);
});

test('configured VCC rails keep their own voltage in a DC circuit with a battery',()=>{
    const parts=[
        ['supply',259,['high'],10],
        ['second',260,['mid'],3.3],
        ['ground',258,['g']],
        ['battery',253,['g','batteryPlus'],9],
        ['r1',1,['high','g'],1000],
        ['r2',1,['mid','g'],1000]
    ];
    const r=simulate(parts);
    assert.equal(r.voltages.get('high'),10);
    assert.equal(r.voltages.get('mid'),3.3);
    assert.equal(r.voltages.get('batteryPlus'),9);
    assert.equal(r.currents.get('r1'),.01);
    assert.match(simulate([...parts,['conflict',259,['high'],5]]).status,/Conflicting supply voltages/);
});

test('555 sequential catalogue IDs, 28 categories and 12 functional shortcuts',()=>{
    assert.equal(componentCatalogue.length,555);
    assert.equal(new Set(componentCatalogue.map(row=>row.type)).size,555);
    assert.ok(componentCatalogue.every(row=>types[row.type]));
    assert.equal(new Set(componentCatalogue.map(r=>r.group)).size,28);
    componentCatalogue.forEach((row,i)=>assert.equal(+row.id,i+1));
    assert.equal(search('').length,12);
    assert.ok(search('').every(r=>r.type));
    assert.equal(search('1n4007')[0].id,'023');
    assert.equal(search('mosfet')[0].id,'059');
    assert.equal(search('bc547')[0].id,'041');
    assert.equal(search('555')[0].id,'555');
    assert.equal(search('*').length,555);
    assert.equal(search('16:1 multiplexer').some(r=>r.id==='149'),true);
});

test('all sampled blocks return finite acquisitions for valid example inputs',()=>{
    const input=Float64Array.from({length:1024},(_,i)=>1.5+Math.sin(i*Math.PI/16));
    for(const def of Object.values(types)){
        const s=def.signal;
        if(!s)continue;
        const y=s.fn(s.inputs.map(()=>input),s.value,+def.row.id);
        assert.equal(y.length,1024,def.name);
        assert.ok(y.every(Number.isFinite),def.name);
    }
});

test('RGB LED current, meter voltage and open fuse respond to wiring',()=>{
    const source=['s',253,['lo','hi'],5];
    const led=simulate([source,['load',1,['hi','red'],330],['rgb',36,['red','g','b','lo']],['v',501,['red','lo']]]);
    assert.ok(led.colors.get('rgb')[0]>200);
    assert.deepEqual(led.colors.get('rgb').slice(1),[0,0]);
    assert.ok(Math.abs(led.readings.get('v')-2.088)<.002);
    const fuse=simulate([source,['f',554,['hi','x'],10],['load',1,['x','lo'],100]]);
    assert.equal(fuse.amps,0);
});

test('DC sources generate correct magnitude and polarity',()=>{
    const current=simulate([['i',255,['a','b'],2],['r',1,['b','a'],1000],['v',501,['b','a']]]);
    // 1 kΩ load in parallel with the DMM input and current source output impedance.
    assert.ok(Math.abs(current.readings.get('v')-.002/(1/1000+1/1e7+1/1e9))<1e-8);
    const rail=simulate([['s',265,['ref','pos','neg'],12],['v',501,['pos','neg']]]);
    assert.equal(rail.readings.get('v'),24);
});

test('counter drives the BCD decoder and common cathode display on rising edges',()=>{
    const parts=[{id:'clk',type:'lib468',state:{}},{id:'clr',type:'lib272',state:{}},
        {id:'count',type:'lib206',state:{}},{id:'decode',type:'lib166',state:{}},{id:'display',type:'lib479',state:{}}];
    const nets=new Map([['clk:0','c'],['clr:0','r'],['count:0','c'],['count:1','r'],['count:2','word'],
        ['decode:0','word'],['decode:1','seg'],['display:0','seg']]);
    const segments=[0,1,1,0,1].map(v=>{
        parts[0].state.state=v?'closed':'open';
        return library.solve(parts,nets,types).bits.get('display')[0];
    });
    assert.deepEqual(segments,[63,6,6,6,91]);
});

test('frequency and RMS meters, FFT round trip and 8-bit ADC/DAC',()=>{
    const result=simulate([['s',273,['x'],500],['f',522,['x']],['v',504,['x']],
        ['fft',417,['x','re','im']],['ifft',418,['re','im','back']]]);
    const trace=id=>result.traces.get(id)[0];
    assert.ok(Math.abs(trace('v')[0]-Math.SQRT1_2)<1e-9);
    assert.ok(Math.abs(trace('f')[0]-500)<1e-6);
    assert.ok(trace('s').every((x,i)=>Math.abs(x-trace('ifft')[i])<1e-8));
    const conversion=simulate([['s',490,['x'],25],['adc',224,['x','d']],['dac',228,['d','y']]]);
    assert.equal(conversion.traces.get('adc')[0][0],12);
    assert.equal(conversion.traces.get('dac')[0][0],12*5/256);
});

test('NPN and PNP switches reach cutoff and saturation with the expected pin order',()=>{
    for(const pnp of [false,true]){
        const e=pnp?'hi':'lo', supply=pnp?'lo':'hi';
        for(const driven of [false,true]){
            const result=simulate([['s',253,['lo','hi'],5],['load',1,[supply,'c'],1000],
                ['bias',1,[driven?supply:e,'b'],10000],['q',pnp?43:41,['b','c',e]]]);
            assert.ok(Math.abs((result.currents.get('q')||0)-(driven?4.8/1001:0))<1e-8);
        }
    }
});

test('full adder ports carry all eight binary combinations',()=>{
    for(let i=0;i<8;i++){
        const bits=[i&1,i>>1&1,i>>2&1];
        const result=simulate([...bits.map((b,k)=>['bit'+k,b?271:272,['n'+k]]),
            ['adder',170,['n0','n1','n2','sum','carry']],['out',476,['sum']]]);
        const total=bits.reduce((a,b)=>a+b);
        assert.deepEqual(result.bits.get('adder'),[...bits,total%2,total>>1]);
        assert.deepEqual(result.bits.get('out'),[total%2]);
    }
});

test('sampled sine into gain and scope, including an incompatible connection',()=>{
    const chain=[['src',273,['a'],100],['gain',394,['a','b'],3],['scope',510,['b']]];
    const result=simulate(chain);
    assert.ok(Math.abs(result.traces.get('scope')[0][40]-3)<1e-10);
    assert.match(simulate([...chain,['ground',258,['b']]]).status,/separate/);
});

test('bridge polarity and potentiometer division',()=>{
    for(const ac of [['lo','hi'],['hi','lo']]){
        const result=simulate([['s',253,['lo','hi'],9],['br',38,[...ac,'+','-']],['r',1,['+','-'],1000]]);
        assert.ok(Math.abs(result.currents.get('r')-7.6/1020)<1e-7);
    }
    const result=simulate([['s',253,['lo','hi'],8],['pot',3,['lo','hi','w'],25],['v',503,['w','lo']]]);
    assert.equal(result.readings.get('v'),2);
    const loaded=simulate([['s',253,['lo','hi'],8],['pot',3,['lo','hi','w'],25],['v',501,['w','lo']]]);
    const lower=1/(1/2500+1/1e7);
    assert.ok(Math.abs(loaded.readings.get('v')-8*lower/(7500+lower))<1e-8);
});

test('DMM voltage measurement across a battery is a valid measurement',()=>{
    const r=simulate([['battery',253,['n','p'],9],['meter',501,['p','n']]]);
    assert.equal(r.readings.get('meter'),9);
    assert.equal(r.status,'Measuring voltage');
    assert.ok(Math.abs(r.amps-9e-7)<1e-12);
});

test('visible LEDs pass current with either a DC source or a high digital output',()=>{
    for(const id of [31,32,33,34,35]){
        for(const source of [[['s',253,['n','p'],5]],[['h',271,['p']],['g',258,['n']]]]){
            for(const forward of [true,false]){
                const result=simulate([...source,['r',1,['p','a'],330],['led',id,forward?['a','n']:['n','a']],['v',501,['a','n']]]);
                assert.equal((result.currents.get('led')||0)>.001,forward);
            }
        }
    }
});

test('DIP gates obey every truth row on each section and require power',()=>{
    for(const def of Object.values(types).filter(d=>d.units)){
        const id=+def.row.id;
        const pins=Array.from({length:14},(_,k)=>'P'+(k+1));
        const chip=['ic',id,pins];
        assert.match(simulate([chip]).status,/pin 14/);
        for(const section of def.units){
            const inputs=section.slice(0,-1),out=section.at(-1);
            for(let row=0;row<2**inputs.length;row++){
                const bits=inputs.map((_,k)=>row>>k&1);
                const r=simulate([chip,['v',259,['P14']],['g',258,['P7']],['y',476,['P'+out]],
                    ...inputs.map((n,k)=>['b'+k,bits[k]?271:272,['P'+n]])]);
                const expected={AND:+bits.every(Boolean),OR:+bits.some(Boolean),NAND:+!bits.every(Boolean),
                    NOT:1-bits[0],NOR:+!bits.some(Boolean),XOR:bits[0]^bits[1],XNOR:1-(bits[0]^bits[1])};
                assert.equal(r.bits.get('y')[0],expected[def.gate.symbol],def.name+' pin '+out);
            }
        }
    }
});

test('clocked storage toggles once per rising edge',()=>{
    const parts=[{id:1,type:'lib271'},{id:2,type:'lib468',state:{}},{id:3,type:'lib187',state:{}}];
    const nets=new Map([['1:0','t'],['2:0','clk'],['3:0','t'],['3:1','clk'],['3:2','q'],['3:3','qb']]);
    const samples=[0,1,1,0,1].map(high=>{
        parts[1].state.state=high?'closed':'open';
        return library.solve(parts,nets,types).bits.get(3)[2];
    });
    assert.deepEqual(samples,[0,1,1,1,0]);
});

test('line encoders and matching decoders recover the original binary stream',()=>{
    for(const [enc,dec] of [[421,430],[422,431],[423,432],[425,433],[426,434],[428,435],[429,436]]){
        const {traces}=simulate([['src',284,['x']],['enc',enc,['x','y']],['dec',dec,['y','z']]]);
        assert.deepEqual(traces.get('src')[0],traces.get('dec')[0]);
    }
});
