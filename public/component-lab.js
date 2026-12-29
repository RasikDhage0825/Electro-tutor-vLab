'use strict';

const componentStudy = (() => {
    const colors = ['Black','Brown','Red','Orange','Yellow','Green','Blue','Violet','Gray','White'];
    const paint = ['#222526','#72391d','#cb3728','#f58421','#edcb24','#298956','#226bb3','#9659af','#869095','#fff'];
    const format = value => Number(value.toPrecision(4)).toLocaleString('en-US', { maximumFractionDigits: 6 });
    const range = (label, min, max, step, unit) => ({ label, min, max, step, unit });
    const lessons = [
        {
            type: 'Resistor', family: 'Passive', quantity: 'Resistance',
            description: 'A resistor limits current. Set the first two digits and the multiplier. The gold band gives a tolerance of ±5%.',
            initial: [1, 0, 2],
            controls: ['First digit','Second digit','Multiplier'].map((label, i) => ({
                label, options: colors.map((name, digit) => i === 2 ? name + ' × ' + format(10 ** digit) : name + ' · ' + digit)
            })),
            goal: 'Build a 4.7 kΩ resistor.', hint: 'Use 47 as the first two digits and multiply by 100.',
            read([a,b,c]) {
                const value = (a * 10 + b) * 10 ** c;
                const scale = value >= 1e6 ? 1e6 : value >= 1e3 ? 1e3 : 1;
                return { reading: format(value / scale) + (scale === 1e6 ? ' MΩ' : scale === 1e3 ? ' kΩ' : ' Ω'),
                    formula: (10*a+b) + ' × ' + format(10 ** c) + ' Ω', pass: value === 4700,
                    preset: { value }, model: '<div class="axial resistor-body">' + [a,b,c].map(n => '<i style="background-color:' + paint[n] + '"></i>').join('') + '<i></i></div>' };
            }
        },
        {
            type: 'Capacitor', family: 'Passive', quantity: 'Capacitance',
            description: 'A capacitor stores charge. On this ceramic capacitor the first two digits give the base value and the last digit scales it in picofarads.',
            initial: ['104'], controls: [{ label: 'Three-digit ceramic code', code: true }],
            goal: 'Set the capacitance to 47 nF.', hint: '47 nF equals 47,000 pF. Start with 47 and count the zeros.',
            read([code]) {
                const valid = /^[1-9][0-9]{2}$/.test(code);
                const base = Number(code.slice(0,2));
                const multiplier = [1,10,100,1000,10000,100000,1000000,10000000,.01,.1][code[2]];
                const pf = base * multiplier;
                return { reading: !valid ? '—' : pf >= 1e6 ? format(pf/1e6)+' µF' : pf >= 1000 ? format(pf/1000)+' nF' : format(pf)+' pF',
                    formula: valid ? base+' × '+format(multiplier)+' pF' : 'Enter three digits starting with 1–9',
                    pass: pf === 47000, preset: valid ? { value: pf/1e6 } : null,
                    model: '<div class="ceramic">' + (valid ? code : '—') + '</div>' };
            }
        },
        {
            type: 'Inductor', family: 'Passive', quantity: 'Inductive reactance',
            description: 'An inductor stores energy in a magnetic field. Increase the AC frequency and watch how strongly the coil opposes changing current.',
            initial: [10,500], controls: [range('Inductance',5,100,5,'mH'),range('Frequency',100,2000,100,'Hz')],
            goal: 'Reach about 63 Ω with a 10 mH coil.', hint: 'Keep inductance at 10 mH and try doubling the initial frequency.',
            read([l,f]) {
                const x = 2*Math.PI*f*l/1000;
                return { reading: format(x)+' Ω', formula: '2π × '+f+' Hz × '+l+' mH', pass: l === 10 && Math.abs(x-63)<1,
                    preset: { value:l }, model:'<div class="axial coil">' + '<i></i>'.repeat(5+Math.round(l/10))+'</div>' };
            }
        },
        {
            type: 'Switch', family: 'Control', quantity: 'Circuit current',
            description: 'A switch makes or breaks the current path. Test an ideal switch in series with a 5 V source and a 1 kΩ resistor.',
            initial: [0], controls: [{ label:'Contact position', options:['Open','Closed'] }],
            goal: 'Make 5 mA flow through the resistor.', hint: 'Close the contacts to complete the path.',
            read([on]) {
                return { reading: on ? '5 mA' : '0 mA', formula: on ? '5 V ÷ 1 kΩ' : 'Open circuit', pass: !!on,
                    preset:{ state:{ state:on ? 'closed':'open' } }, model:'<div class="axial contact '+(on ? 'closed':'')+'"><i></i></div>' };
            }
        },
        {
            type:'Diode', family:'Semiconductor', quantity:'Diode current',
            description:'A silicon diode conducts mainly in one direction. Reverse the supply across a diode and 330 Ω resistor. Assume a fixed 0.7 V forward drop.',
            initial:[1,5], controls:[{label:'Bias',options:['Forward','Reverse']},range('Supply',0,9,.1,'V')],
            goal:'Get approximately 10 mA through the diode.', hint:'Choose forward bias and set the supply to 0.7 V plus the 3.3 V resistor drop.',
            read([reverse,v]) {
                const ma = reverse ? 0 : Math.max(0,v-.7)/.33;
                return { reading:format(ma)+' mA', formula:reverse ? 'Reverse bias · leakage ignored' : 'max(0, V − 0.7) ÷ 330 Ω',
                    pass:Math.abs(ma-10)<.1, preset:{ rotation:reverse ? 2 : 0 },
                    model:'<div class="axial silicon '+(reverse ? 'reversed':'')+'"><i></i></div>' };
            }
        },
        {
            type:'MOSFET', family:'Active semiconductor', quantity:'Drain current',
            description:'An N-channel MOSFET uses gate voltage to control a load. This simplified switch turns on above 3.5 V with a 5 V supply and 1 kΩ load.',
            initial:[2], controls:[range('Gate-to-source voltage',0,5,.1,'V')],
            goal:'Find the lowest slider setting that turns the MOSFET on.', hint:'Increase the gate voltage one 0.1 V step above the threshold.',
            read([v]) {
                return { reading:v > 3.5 ? '≈ 5 mA':'0 mA', formula:v > 3.5 ? 'Channel on':'Channel off', pass:v === 3.6,
                    preset:{}, model:'<div class="transistor"><i></i>IRF540N</div>' };
            }
        }
    ];
    const answers = lessons.map(lesson => [...lesson.initial]);
    const completed = new Set();
    let index = 0;
    let result;
    const tabs = byId('study-tabs');
    const controls = byId('study-controls');
    const feedback = byId('study-feedback');
    const check = byId('study-check');

    // Demonstrate each component using the same inputs as manual edits.
    const examples = [
        [[2,2,1],[4,7,2],[1,0,3],[1,0,2]],
        [['101'],['472'],['473'],['104']],
        [[10,1000],[10,1500],[10,2000],[10,500]],
        [[1],[0]], [[0,4],[0,6],[1,6],[1,5]], [[3.6],[3.5],[5],[2]]
    ];
    let demo;
    function pause() {
        clearInterval(demo);
        demo = null;
        byId('study-play').textContent = '▶ Run';
    }
    byId('study-play').onclick = () => {
        if (demo) return pause();
        const settings = examples[index];
        let n = settings.findIndex(values => values.every((v,j)=>v===answers[index][j]));
        function next() {
            n = (n+1)%settings.length;
            answers[index] = [...settings[n]];
            open(index);
        }
        next();
        demo = setInterval(next,1500);
        byId('study-play').textContent = 'Ⅱ Pause';
    };
    byId('component-study').addEventListener('pointerdown',pause);
    controls.addEventListener('input',pause,true);

    function progress() {
        byId('study-progress').textContent = 'Challenge · ' + completed.size + ' of ' + lessons.length + ' complete';
        [...tabs.children].forEach((button,i) => {
            button.setAttribute('aria-pressed', String(i === index));
            button.textContent = lessons[i].type + (completed.has(i) ? ' ✓' : '');
        });
    }

    function update() {
        const lesson = lessons[index];
        result = lesson.read(answers[index]);
        byId('study-model').innerHTML = result.model;
        byId('study-value').textContent = result.reading;
        byId('study-formula').textContent = result.formula;
        byId('study-build').disabled = !result.preset;
        feedback.textContent = '';
        check.textContent = 'Check answer';
    }

    function open(i) {
        index = i;
        const lesson = lessons[i];
        for (const field of ['family','quantity','description','goal']) byId('study-'+field).textContent = lesson[field];
        byId('study-name').textContent = lesson.type;
        controls.replaceChildren();
        lesson.controls.forEach((spec,j) => {
            const label = document.createElement('label');
            const caption = document.createElement('span');
            const input = document.createElement(spec.options ? 'select':'input');
            input.setAttribute('aria-label',spec.label);
            if (spec.options) {
                spec.options.forEach((option,n) => {
                    if (lesson.type !== 'Resistor' || j !== 0 || n !== 0) input.add(new Option(option,n));
                });
            } else if (spec.code) {
                input.inputMode = 'numeric';
                input.maxLength = 3;
            } else {
                Object.assign(input,{type:'range',min:spec.min,max:spec.max,step:spec.step});
            }
            input.value = answers[i][j];
            function describe() {
                caption.textContent = spec.label + (spec.unit ? ' · '+input.value+' '+spec.unit : '');
            }
            input.addEventListener('input',()=>{
                answers[i][j] = spec.code ? input.value : Number(input.value);
                describe();
                update();
            });
            describe();
            label.append(caption,input);
            controls.append(label);
        });
        progress();
        update();
    }

    lessons.forEach((lesson,i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.addEventListener('click',()=>{pause();open(i);});
        tabs.append(button);
    });
    byId('study-reset').onclick = () => {
        pause();
        completed.clear();
        lessons.forEach((lesson,i)=>answers[i]=[...lesson.initial]);
        open(0);
    };
    check.onclick = () => {
        pause();
        if (check.textContent === 'Next component') {
            open((index+1)%lessons.length);
            return;
        }
        if (!result.pass) {
            feedback.textContent = lessons[index].hint;
            return;
        }
        completed.add(index);
        progress();
        feedback.textContent = completed.size === lessons.length ? 'All six challenges complete!' : 'Correct! You reached the target.';
        check.textContent = 'Next component';
    };
    byId('study-build').onclick = () => {
        const type = lessons[index].type;
        activityPicker.querySelector('[data-activity="free"]').click();
        setPlacement(type);
        studyPreset = { type, ...result.preset };
        board.focus();
    };
    open(0);
    return { pause, summary() {
        const lesson = lessons[index];
        return ['First Year component study',lesson.type,lesson.description,
            ...lesson.controls.map((control,j) => control.label+' = '+(control.options?.[answers[index][j]] ?? answers[index][j])+(control.unit || '')),
            result.reading, lesson.goal].join('\n');
    }};
})();
