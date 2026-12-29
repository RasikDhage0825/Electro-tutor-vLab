const test = require('node:test');
const assert = require('node:assert/strict');
const { solveDC, solveDigital } = require('../public/circuit-simulator');

function circuit(spec) {
    const parts = [];
    const nets = new Map();
    for (const [id, type, pins, value, state] of spec) {
        parts.push({ id, type, value, state });
        pins.forEach((net, pin) => nets.set(id + ':' + pin, net === null ? id + ':' + pin : net));
    }
    return [parts, nets];
}
const battery = ['battery', 'Battery', [0, 1], 9];
const closeTo = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.001, actual + ' differs from ' + expected);

test('DC analysis follows nets through parallel branches and measures signed voltage', () => {
    const result = solveDC(...circuit([
        battery, ['r1', 'Resistor', [0, 1], 220], ['r2', 'Resistor', [1, 0], 220],
        ['meter', 'Multimeter', [0, 1], 0, { mode: 'V' }]
    ]));
    closeTo(result.resistance, 110);
    closeTo(result.amps, 9 / 110);
    closeTo(result.readings.get('meter'), -9);
});

test('capacitors open a DC loop and floating components do not change a powered branch', () => {
    const result = solveDC(...circuit([
        battery, ['r1', 'Resistor', [1, 2], 220], ['cap', 'Capacitor', [2, 0], 10],
        ['r2', 'Resistor', [3, 4], 220], ['r3', 'Resistor', [3, 4], 220]
    ]));
    assert.equal(result.amps, 0);
});

test('LED polarity affects current and series ammeter reads branch current', () => {
    function measure(ledPins) {
        return solveDC(...circuit([
            battery, ['led', 'LED', ledPins, 2], ['r', 'Resistor', [2, 3], 220],
            ['meter', 'Multimeter', [3, 0], 0, { mode: 'A' }]
        ]));
    }
    closeTo(measure([1, 2]).readings.get('meter'), 7 / 230);
    closeTo(measure([2, 1]).readings.get('meter'), 0);
});

test('ohmmeter measures an isolated resistor and rejects a powered one', () => {
    const load = [['r', 'Resistor', [1, 0], 220], ['m', 'Multimeter', [0, 1], 0, { mode: 'Ω' }]];
    closeTo(solveDC(...circuit(load)).readings.get('m'), 220);
    assert.equal(solveDC(...circuit([battery, ...load])).readings.has('m'), false);
});

test('voltmeter cannot complete a series loop, even with another powered branch',()=>{
    const [parts,nets]=circuit([battery,['r','Resistor',[1,2],330],['other','Resistor',[1,0],900],
        ['m','Multimeter',[2,0],0,{mode:'V'}]]);
    parts.at(-1).inputResistance=1e7;
    const result=solveDC(parts,nets);
    assert.equal(result.readings.has('m'),false);
    assert.equal(result.meterErrors.get('m'),'Connect in parallel');
    assert.equal(result.currents.get('r'),0);
    nets.set('m:0',1);
    assert.equal(solveDC(parts,nets).readings.get('m'),9);
});

test('switching from volts to amps clears the reading without bypassing the load',()=>{
    const [parts,nets]=circuit([battery,['r','Resistor',[1,2],300],['r2','Resistor',[2,0],600],
        ['m','Multimeter',[1,2],0,{mode:'V'}]]);
    closeTo(solveDC(parts,nets).readings.get('m'),3);
    parts.at(-1).state.mode='A';
    for(const n of [2,0,'floating']){
        nets.set('m:1',n);
        const r=solveDC(parts,nets);
        assert.equal(r.readings.has('m'),false);
        assert.equal(r.status,'Connect in series');
        closeTo(r.amps,.01);
    }
    nets.set('r:0','floating');
    closeTo(solveDC(parts,nets).readings.get('m'),.01);
});

test('resistance measurement rejects extra connections, accepts a separate powered loop',()=>{
    const meter=['m','Multimeter',[2,3],0,{mode:'Ω'}];
    const setup=[battery,['r','Resistor',[2,3],470],meter];
    closeTo(solveDC(...circuit(setup)).readings.get('m'),470);
    for(const pins of [[2,3],[2,1],[3,4]]){
        const r=solveDC(...circuit([...setup,['extra','Resistor',pins,330]]));
        assert.equal(r.readings.has('m'),false);
        assert.equal(r.status,'Isolate one component');
    }
});

test('digital XOR computes the four input combinations with real pin mapping', () => {
    const chip = Array(14).fill(null);
    Object.assign(chip, { 0: 'a', 1: 'b', 2: 'xor', 6: 'gnd', 7: 'vcc' });
    const [parts, nets] = circuit([
        ['in', 'DigitalInput', ['a', 'b']],
        ['out', 'DigitalOutput', ['xor', 'a']],
        ['chip', 'IC', chip, '74LS86'],
        ['high', 'VCC', ['vcc']],
        ['low', 'Ground', ['gnd']]
    ]);
    for (const a of [0, 1]) {
        for (const b of [0, 1]) {
            const result = solveDigital(parts, nets, [a, b]);
            assert.deepEqual(result.outputs.get('out'), [a ^ b, a]);
        }
    }
    const off = solveDigital(parts.filter(part => part.type !== 'VCC'), nets, [1, 0]);
    assert.equal(off.unpowered, true);
    assert.deepEqual(off.outputs.get('out'), [null, 1]);
});

test('three powered logic chips implement all eight full-adder rows', () => {
    const poweredPins = layout => {
        const pins = Array(14).fill(null);
        pins[6] = 'ground';
        pins[7] = 'vcc';
        for (const [physicalPin, net] of layout) {
            pins[physicalPin <= 7 ? physicalPin - 1 : 21 - physicalPin] = net;
        }
        return pins;
    };
    const [parts, nets] = circuit([
        ['inputs', 'DigitalInput', ['a', 'b', 'carry-in']],
        ['outputs', 'DigitalOutput', ['sum', 'carry-out', null]],
        ['vcc', 'VCC', ['vcc']],
        ['ground', 'Ground', ['ground']],
        ['xor', 'IC', poweredPins([[1, 'a'], [2, 'b'], [3, 'a-xor-b'],
            [4, 'a-xor-b'], [5, 'carry-in'], [6, 'sum']]), '74LS86'],
        ['and', 'IC', poweredPins([[1, 'a'], [2, 'b'], [3, 'a-and-b'],
            [4, 'a-xor-b'], [5, 'carry-in'], [6, 'carry-intermediate']]), '74LS08'],
        ['or', 'IC', poweredPins([[1, 'a-and-b'], [2, 'carry-intermediate'], [3, 'carry-out']]), '74LS32']
    ]);
    for (let row = 0; row < 8; row++) {
        const inputs = [row & 1, row >> 1 & 1, row >> 2 & 1];
        const total = inputs.reduce((sum, value) => sum + value, 0);
        const result = solveDigital(parts, nets, inputs);
        assert.deepEqual(result.outputs.get('outputs'), [total % 2, Math.floor(total / 2), null]);
    }
});
