'use strict';

const measurements = (() => {
    const get = id => document.getElementById(id);
    const number = id => Number(get(id).value);
    const canvas = get('trace');
    const pen = canvas.getContext('2d');
    const timeSteps = [.01,.02,.05,.1,.2,.5,1,2,5,10,20,50];
    const voltSteps = [.05,.1,.2,.5,1,2,5,10];
    const fmt = n => Number(n.toPrecision(4)).toString();
    const timeLabel = ms => ms < 1 ? fmt(ms * 1000) + ' µs' : fmt(ms) + ' ms';
    for (const ms of timeSteps) get('time-scale').add(new Option(timeLabel(ms),ms));
    for (const volts of voltSteps) get('volt-scale').add(new Option(volts+' V',volts));

    let meter = false;
    let enabled = true;
    let held = null;
    let paused = true;
    let meterHold = null;
    let positions = [.25,.75];
    let dragging = null;
    let red = 0;
    let black = 2;
    let lead = 'red';
    let task = 0;
    const tasks = [
        ['Set a 500 Hz sine wave with 4 V peak-to-peak and zero offset.', 'Set peak to 2 V. Check that output is on and the CRO is live.',
            () => !held && enabled && number('hz')===500 && number('peak')===2 && !number('offset') && get('shape').value==='Sine'],
        ['Measure 2 ms between the time cursors.', 'Choose 0.5 ms per division and separate the time cursors by four divisions.',
            () => get('cursors').value==='time' && Math.abs(delta()-2)<.05],
        ['Measure +4.5 V across R2 using the DC meter.', 'Set 9 V with equal resistors. Put red on B and black on C.',
            () => meter && kind()==='V' && red===1 && black===2 && Math.abs(dcVoltage()-4.5)<.001],
        ['Measure a 2.2 kΩ resistor.', 'Choose Resistance and adjust R1 to 2200 Ω.',
            () => meter && kind()==='R' && red!==black && number('r1')===2200]
    ];
    const completed = new Set();
    function generator() {
        return { shape:get('shape').value, hz:number('hz'), peak:number('peak'), offset:number('offset'), enabled };
    }
    function kind() { return get('meter-kind').value; }
    function waveform(shape,cycles) {
        const phase = cycles - Math.floor(cycles);
        if (shape==='Square') return phase < .5 ? 1 : -1;
        if (shape==='Triangle') return 1 - 4*Math.abs(phase-.5);
        return Math.sin(2*Math.PI*phase);
    }
    function delta() {
        const distance = Math.abs(positions[1]-positions[0]);
        return distance * (get('cursors').value==='time' ? 10*number('time-scale') : 8*number('volt-scale'));
    }
    let phase = 0;
    let frame = null;
    let previousTime = null;

    function advanceTrace(now) {
        frame = null;
        const elapsed = previousTime === null ? 0 : Math.min(now - previousTime, 80);
        previousTime = now;
        // Slow the display sweep for visibility while preserving the calibrated time axis.
        const displayHz = Math.max(.2, number('hz') / 2000);
        phase = (phase + elapsed * displayHz / 1000) % 1;
        draw();
    }

    function draw() {
        const width = canvas.clientWidth;
        const height = canvas.clientHeight;
        const live = width && height && enabled && !held && !paused && !meter && !document.hidden;
        if (!live) {
            cancelAnimationFrame(frame);
            frame = null;
            previousTime = null;
        } else if (frame === null) {
            frame = requestAnimationFrame(advanceTrace);
        }
        if (!width || !height) return;
        const ratio = Math.min(devicePixelRatio || 1,2);
        if (canvas.width !== Math.round(width*ratio)) canvas.width = Math.round(width*ratio);
        if (canvas.height !== Math.round(height*ratio)) canvas.height = Math.round(height*ratio);
        pen.setTransform(ratio,0,0,ratio,0,0);
        pen.clearRect(0,0,width,height);
        pen.setLineDash([]);
        function line(x,y,endX,endY,color) {
            pen.strokeStyle=color;
            pen.beginPath();
            pen.moveTo(x,y);
            pen.lineTo(endX,endY);
            pen.stroke();
        }
        for (let i=0;i<=10;i++) line(width*i/10,0,width*i/10,height,i===5?'#6b9a88':'#2c554b');
        for (let i=0;i<=8;i++) line(0,height*i/8,width,height*i/8,i===4?'#6b9a88':'#2c554b');
        const signal = held || generator();
        const cycles = signal.hz*number('time-scale')/100;
        const scale = number('volt-scale');
        pen.beginPath();
        // At subpixel periods show the full voltage envelope instead of aliasing.
        const dense = cycles >= width;
        const samples = dense ? 2*width : Math.max(width*2,Math.ceil(cycles*12));
        for (let i=0;i<=samples;i++) {
            const sample = dense ? (i%2 ? 1 : -1) : waveform(signal.shape,i/samples*cycles + phase);
            const voltage = signal.enabled ? signal.offset + signal.peak*sample : 0;
            pen.lineTo(i/samples*width,height*(.5-voltage/(8*scale)));
        }
        pen.lineWidth=2;
        pen.strokeStyle='#ffcd76';
        pen.shadowBlur=6;
        pen.shadowColor='#ffbc4b80';
        pen.stroke();
        pen.shadowBlur=0;
        pen.lineWidth=1;
        pen.font='12px Consolas, monospace';
        pen.fillStyle='#d5eddd';
        const clipped = signal.enabled && signal.peak+Math.abs(signal.offset)>4*scale;
        const state = held ? 'HOLD' : !signal.enabled ? 'OUTPUT OFF' : paused ? 'PAUSED' : 'LIVE · Slow sweep';
        pen.fillText(state + (clipped ? ' · Off scale' : cycles > width/5 ? ' · Reduce time/div' : ''),10,17);
        const cursor = get('cursors').value;
        let data = signal.enabled ? [signal.hz+' Hz',fmt(signal.peak*2)+' Vpp',timeLabel(1000/signal.hz)].join('    ·    ') : '0 V';
        if (cursor!=='off') {
            const vertical = cursor==='time';
            pen.setLineDash([4,3]);
            positions.forEach((p,i)=>{
                const x = p*width;
                const y = p*height;
                if (vertical) line(x,0,x,height,'#91e6fa');
                else line(0,y,width,y,'#91e6fa');
                pen.fillText(i?'B':'A',vertical ? Math.min(width-12,x+4) : width-16,vertical ? height-8 : Math.max(13,y-4));
            });
            data = (vertical ? 'Δt '+timeLabel(delta())+(delta() ? ' · 1/Δt '+fmt(1000/delta())+' Hz':'') : 'ΔV '+fmt(delta())+' V')+' · Drag A or B';
        }
        if (get('scope-data').textContent !== data) get('scope-data').textContent=data;
    }

    function cursorPoint(event) {
        const rect=canvas.getBoundingClientRect();
        const fraction=get('cursors').value==='time' ? (event.clientX-rect.left)/rect.width : (event.clientY-rect.top)/rect.height;
        return Math.min(1,Math.max(0,fraction));
    }
    canvas.onpointerdown = event => {
        if (get('cursors').value==='off') return;
        const point=cursorPoint(event);
        dragging=Math.abs(point-positions[0]) < Math.abs(point-positions[1]) ? 0 : 1;
        canvas.setPointerCapture(event.pointerId);
        positions[dragging]=point;
        draw();
    };
    canvas.onpointermove = event => {
        if (dragging===null) return;
        positions[dragging]=cursorPoint(event);
        draw();
    };
    canvas.onlostpointercapture = () => { dragging=null; };
    new ResizeObserver(draw).observe(canvas);
    document.addEventListener('visibilitychange', draw);

    function dcVoltage() {
        const supply=number('dc');
        const nodes=[supply,supply*number('r2')/(number('r1')+number('r2')),0];
        return nodes[red]-nodes[black];
    }
    function meterReading() {
        const signal=generator();
        const resistance=number('r1');
        const direction=Math.sign(black-red);
        switch(kind()) {
            case 'V': return ['DC divider',dcVoltage().toFixed(3)+' V','A → R1 → B → R2 → C'];
            case 'R': return ['Isolated resistor',direction ? fmt(resistance/1000)+' kΩ':'0 Ω','Supply disconnected for resistance testing'];
            case 'A': return ['Series current',direction ? (direction*1000*number('dc')/resistance).toFixed(2)+' mA':'0 mA','Meter bridges the gap in series with R1'];
            case 'AC': {
                const factor={Sine:Math.SQRT2,Triangle:Math.sqrt(3),Square:1}[signal.shape];
                const rms=signal.enabled && direction ? signal.peak/factor : 0;
                return ['AC voltage · true RMS',rms.toFixed(3)+' V',signal.enabled ? signal.shape+' · '+signal.hz+' Hz · DC offset removed':'Generator output off'];
            }
        }
    }
    function showMeter() {
        const [source,value,detail]=meterHold || meterReading();
        get('meter-source').textContent=(meterHold?'HOLD · ':'')+source;
        get('meter-value').textContent=value;
        get('meter-detail').textContent=detail;
        get('dc-settings').hidden=kind()==='AC';
        get('dc').parentElement.hidden=kind()==='R';
        get('r2-label').hidden=kind()!=='V';
        const labels={V:['A','B','C'],R:['A','B'],A:['A','B'],AC:['OUT','COM']}[kind()];
        const links={V:['R1','R2'],R:['R1'],A:['Gap'],AC:['Generator']}[kind()];
        const row=get('terminals');
        row.replaceChildren();
        labels.forEach((label,i)=>{
            const button=document.createElement('button');
            button.textContent=label;
            button.className=red===i && black===i ? 'both' : red===i ? 'red' : black===i ? 'black' : '';
            button.setAttribute('aria-label','Terminal '+label+' '+button.className);
            button.onclick=()=>{
                if (lead==='red') red=i;
                else black=i;
                lead=lead==='red'?'black':'red';
                refresh();
            };
            row.append(button);
            if (links[i]) {
                const element=document.createElement('span');
                element.textContent=links[i];
                row.append(element);
            }
        });
        for (const color of ['red','black']) get(color+'-lead').setAttribute('aria-pressed',String(lead===color));
        get('probe-help').textContent='Select a terminal for the '+lead+' probe. Red on '+labels[red]+', black on '+labels[black]+'.';
    }
    function showGoal() {
        get('measure-progress').textContent='Challenge · '+completed.size+' of '+tasks.length+' complete';
        get('measure-task').textContent=tasks[task][0];
        get('measure-check').textContent='Check answer';
    }
    function refresh() {
        for (const [id,unit] of Object.entries({hz:'Hz',peak:'V',offset:'V',dc:'V',r1:'Ω',r2:'Ω'})) {
            get(id+'-val').textContent=number(id)+' '+unit;
        }
        get('signal').textContent=enabled?'Stop output':'Start output';
        get('signal').setAttribute('aria-pressed',String(enabled));
        get('freeze').textContent=held || paused ? 'Resume':'Hold';
        get('measure-play').textContent=(meter ? !meterHold : enabled && !held && !paused) ? 'Ⅱ Pause':'▶ Run';
        canvas.style.cursor=get('cursors').value==='off'?'default':get('cursors').value==='time'?'ew-resize':'ns-resize';
        if (meter) showMeter();
        else draw();
        if (!completed.has(task)) showGoal();
    }
    function switchView(useMeter) {
        meter=useMeter;
        get('scope-view').hidden=meter;
        get('meter-view').hidden=!meter;
        get('scope-tab').setAttribute('aria-pressed',String(!meter));
        get('meter-tab').setAttribute('aria-pressed',String(meter));
        task=tasks.findIndex((_,i)=>(i>=2)===meter && !completed.has(i));
        if (task<0) task=meter?2:0;
        showGoal();
        refresh();
    }
    function resetProbes() {
        lead='red';
        red=0;
        black=kind()==='V'?2:1;
    }
    get('scope-tab').onclick=()=>switchView(false);
    get('meter-tab').onclick=()=>switchView(true);
    get('measurements').oninput=event=>{
        if (event.target.id==='meter-kind') {meterHold=null;resetProbes();}
        refresh();
    };
    get('red-lead').onclick=()=>{ lead='red'; showMeter(); };
    get('black-lead').onclick=()=>{ lead='black'; showMeter(); };
    get('swap').onclick=()=>{ [red,black]=[black,red]; refresh(); };
    get('signal').onclick=()=>{ held=null; paused=false; enabled=!enabled; refresh(); };
    get('measure-play').onclick=get('freeze').onclick=()=>{
        if (meter) meterHold=meterHold?null:meterReading();
        else if (paused || held || !enabled) {paused=false;held=null;enabled=true;}
        else held=generator();
        refresh();
    };
    get('auto-scale').onclick=()=>{
        const signal=held || generator();
        get('time-scale').value=timeSteps.find(ms=>ms>=200/signal.hz);
        get('volt-scale').value=voltSteps.find(v=>v>=(signal.peak+Math.abs(signal.offset))/3.5);
        refresh();
    };
    get('measure-check').onclick=()=>{
        if (meterHold) {get('measure-task').textContent='Press Run to resume live readings before checking.';return;}
        if (get('measure-check').textContent==='Try again') {
            completed.clear();
            meter=false;
            reset();
            return;
        }
        if (get('measure-check').textContent==='Next') {
            const next = tasks.findIndex((_,i) => !completed.has(i));
            switchView(next >= 2);
            return;
        }
        if (!tasks[task][2]()) {
            get('measure-task').textContent=tasks[task][1];
            return;
        }
        completed.add(task);
        showGoal();
        get('measure-task').textContent=completed.size===tasks.length?'All four measurements complete.':'Correct! '+tasks[task][0];
        get('measure-check').textContent=completed.size===tasks.length ? 'Try again' : 'Next';
    };
    function reset() {
        completed.clear();
        meterHold=null;
        paused=true;
        for (const input of get('measurements').querySelectorAll('input')) input.value=input.defaultValue;
        for (const select of get('measurements').querySelectorAll('select')) select.selectedIndex=0;
        get('time-scale').value='0.2';
        get('volt-scale').value='1';
        enabled=true;
        phase=0;
        held=null;
        positions=[.25,.75];
        resetProbes();
        switchView(false);
    }
    get('measure-reset').onclick=reset;
    reset();
    return { summary() {
        const details=meter ? [...meterReading(),get('probe-help').textContent,number('dc')+' V supply, R1 '+number('r1')+' ohms, R2 '+number('r2')+' ohms']
            : [get('scope-data').textContent,number('time-scale')+' ms/div',number('volt-scale')+' V/div',held?'Frozen '+JSON.stringify(held):'Live'];
        return ['First Year measurements',JSON.stringify(generator()),...details,tasks[task][0]].join('\n');
    }};
})();
