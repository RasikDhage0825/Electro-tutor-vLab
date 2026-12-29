const bridgeStudy = (() => {
    const root = document.getElementById('bridge-study');
    const get = name => document.getElementById('br-' + name);
    const canvas = root.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const volts = n => n.toFixed(2) + ' V';
    const faults = new Set();
    const pairs = [[2,3],[1,4]];
    const count = 400; // samples per 20 ms period
    let samples, peak, drop, cap, mean, ripple, filtered = false;
    // Move the signal under a stationary probe, keeping the circuit in sync.
    let offset = 0;
    const sampleAt = j => samples[(j+offset)%count];
    let index = 100, frame = 0, step = 0;

    // Anodes point toward the positive rail on top, away from negative below.
    const diodes = [[198,87,-135,31,-24],[110,87,-45,-31,-24],
        [198,175,-45,31,35],[110,175,-135,-31,35]];
    diodes.forEach(([x,y,angle,dx,dy], k) => {
        const id = k+1;
        const node = document.createElementNS('http://www.w3.org/2000/svg','g');
        node.setAttribute('transform','translate('+x+' '+y+')');
        node.setAttribute('tabindex','0');
        node.setAttribute('role','button');
        node.setAttribute('aria-label','Open circuit D'+id);
        node.innerHTML = '<rect x="-21" y="-21" width="42" height="42" rx="10" fill="white" stroke="currentColor" stroke-width="2"/>' +
            '<text x="'+dx+'" y="'+dy+'" text-anchor="middle" fill="currentColor" font-size="15" font-weight="bold">D'+id+'</text>'+
            '<path transform="rotate('+angle+')" fill="currentColor" stroke="currentColor" stroke-width="2.5" d="M-10 -11L9 0L-10 11Z M10 -13V13 M-18 0H18"/>'+
            '<path stroke="currentColor" stroke-width="4" d="M-10 -10L10 10M-10 10L10 -10"/>';
        node.onclick = () => {
            if (faults.has(id)) faults.delete(id);
            else faults.add(id);
            calculate();
        };
        node.onkeydown = e => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); node.onclick(); }
        };
        get('diodes').append(node);
    });

    function calculate() {
        [peak,drop,cap] = ['v','d','c'].map(key => get(key).valueAsNumber);
        root.querySelectorAll('output').forEach((o,i) => {
            o.value = [peak.toFixed(1)+' V',volts(drop),filtered ? cap+' µF' : 'Off'][i];
        });
        get('filter').setAttribute('aria-pressed',filtered);
        get('cap').style.display = filtered ? '' : 'none';
        // Ideal source, two constant drops and a 1 kΩ load. One warm-up
        // cycle includes the highest available crest, giving periodic steady state.
        const decay = filtered ? Math.exp(-.02/count/(1000*cap*1e-6)) : 0;
        let output = 0;
        samples = [];
        for (let k=0;k<2*count;k++) {
            const phase = k%count;
            const input = phase%(count/2) ? peak*Math.sin(2*Math.PI*phase/count) : 0;
            const pair = pairs[Number(input<0)];
            const broken = pair.some(d => faults.has(d));
            const supply = broken ? 0 : Math.max(0,Math.abs(input)-2*drop);
            const on = supply > output*decay;
            output = Math.max(supply,output*decay);
            if (k>=count) samples.push({input,output,pair,broken,on});
        }
        const values = samples.map(p=>p.output);
        mean = values.reduce((a,b)=>a+b,0)/count;
        ripple = Math.max(...values)-Math.min(...values);
        get('mean').textContent = volts(mean);
        get('ripple').textContent = volts(ripple);
        show();
    }

    function show() {
        const {input,output,pair,broken,on} = sampleAt(index);
        const positive = input>0;
        get('a').textContent = input ? positive ? 'A+' : 'A−' : 'A';
        get('b').textContent = input ? positive ? 'B−' : 'B+' : 'B';
        get('live').textContent = volts(output);
        get('pair').textContent = on ? 'D'+pair.join(' + D') : broken && input ? 'Open' : 'Off';
        get('state').textContent = on ? filtered ? 'Charging' : 'Conducting' :
            output ? 'Discharging' : broken && input ? 'Open circuit' : 'No conduction';
        Array.from(get('diodes').children).forEach((node,k)=>{
            const open = faults.has(k+1);
            node.setAttribute('aria-pressed',open);
            node.classList.toggle('active',on && pair.includes(k+1));
            node.children[2].style.display = open ? 'none' : '';
            node.children[3].style.display = open ? '' : 'none';
        });
        const load = 'H310V99l-7 5 14 10-14 10 14 10-14 10 14 10-7 5V219H154';
        const source = on ? (positive ? 'M24 131H66L154 43' : 'M24 244H242V226Q258 219 242 212V131L154 43') + load +
            (positive ? 'L242 131V212Q258 219 242 226V244H24V131' : 'L66 131H24V244') : '';
        get('flow').setAttribute('d',source + (filtered && output ?
            on ? 'M275 43V123 M275 137V219' : 'M275 123V43'+load.split('H154')[0]+'H275V137' : ''));
        plot();
    }

    function plot() {
        const w = canvas.clientWidth, h = canvas.clientHeight;
        if (w<50 || h<40) return;
        const scale = devicePixelRatio;
        if (canvas.width!==Math.round(w*scale) || canvas.height!==Math.round(h*scale)) {
            canvas.width = Math.round(w*scale);
            canvas.height = Math.round(h*scale);
        }
        ctx.setTransform(scale,0,0,scale,0,0);
        ctx.clearRect(0,0,w,h);
        const x = j => 32+(w-50)*j/(2*count);
        const y = v => 9+(h-28)*(1-v/peak)/2;
        ctx.font = '10px system-ui';
        ctx.fillStyle = '#cae4da';
        ctx.lineWidth = 1;
        ctx.strokeStyle = '#38665b';
        ctx.beginPath();
        ctx.textAlign = 'right';
        for (const v of [-peak,0,peak]) {
            ctx.fillText(v || '0 V',28,y(v)+3);
            ctx.moveTo(x(0),y(v)); ctx.lineTo(x(800),y(v));
        }
        ctx.textAlign = 'center';
        for (let j=0;j<=800;j+=100) {
            ctx.moveTo(x(j),y(peak)); ctx.lineTo(x(j),y(-peak));
            if (!(j%200)) ctx.fillText(j===800?'40 ms':j/20,x(j),h-4);
        }
        ctx.stroke();
        ctx.strokeStyle = '#eafff7';
        ctx.beginPath();ctx.moveTo(x(index),y(peak));ctx.lineTo(x(index),y(-peak));ctx.stroke();
        for (const key of ['input','output']) {
            ctx.strokeStyle = ctx.fillStyle = key==='input'?'#82ded4':'#ffcb71';
            ctx.lineWidth = 2;
            ctx.beginPath();
            for (let j=0;j<=800;j++) ctx.lineTo(x(j),y(sampleAt(j)[key]));
            ctx.stroke();
            ctx.beginPath();ctx.arc(x(index),y(sampleAt(index)[key]),4,0,Math.PI*2);ctx.fill();
        }
    }

    function pause() {
        get('flow').style.animationPlayState = 'paused';
        cancelAnimationFrame(frame);
        frame = 0;
        document.getElementById('br-play').textContent = '▶ Run';
    }
    document.getElementById('br-play').onclick = () => {
        if (frame) return pause();
        get('flow').style.animationPlayState = 'running';
        document.getElementById('br-play').textContent = 'Ⅱ Pause';
        const start = performance.now(), initial = offset;
        function tick(now) {
            if (root.hidden) return pause();
            // Slow motion: one electrical cycle every four seconds.
            offset = (initial+Math.max(0,Math.floor((now-start)/10)))%count;
            show();
            frame = requestAnimationFrame(tick);
        }
        frame = requestAnimationFrame(tick);
    };
    function inspect(e) {
        pause();
        const box = canvas.getBoundingClientRect();
        index = Math.max(0,Math.min(800,Math.round(800*(e.clientX-box.left-32)/(box.width-50))));
        show();
    }
    canvas.onpointerdown = e => {canvas.setPointerCapture(e.pointerId);inspect(e);};
    canvas.onpointermove = e => {if (canvas.hasPointerCapture(e.pointerId)) inspect(e);};
    get('flip').onclick = () => {
        pause();
        offset = sampleAt(index).input ? (offset+count/2)%count : (count+100-index%count)%count;
        show();
    };
    get('filter').onclick = () => {filtered = !filtered;calculate();};
    get('v').oninput = get('d').oninput = calculate;
    get('c').oninput = () => {filtered = true;calculate();};
    const tasks = [
        ['Reverse the input to activate D1 and D4.', 'Tap Flip input at the positive peak.', p => p.on && p.input<0],
        ['Open D1 to remove one half-cycle.', 'Tap D1 only and turn the filter off.', () => !filtered && faults.size===1 && faults.has(1) && mean>0],
        ['Repair D1 and smooth the output.', 'Restore all diodes and enable Filter.', () => !faults.size && filtered && mean>0],
        ['Keep DC above 7 V with ripple below 0.2 V.', 'Try 9 V peak, 0.70 V drop and 470 µF.', () => !faults.size && filtered && mean>7 && ripple<.2]
    ];
    function task() {
        get('step').textContent = Math.min(step+1,4)+' / 4';
        get('task').textContent = tasks[step]?.[0] || 'All four challenges complete!';
        get('check').textContent = tasks[step] ? 'Check' : 'Retry';
    }
    get('check').onclick = () => {
        pause();
        if (!tasks[step]) return reset();
        if (!tasks[step][2](sampleAt(index))) {get('task').textContent = tasks[step][1];return;}
        step++;task();
    };
    function reset() {
        pause(); faults.clear(); filtered = false; step = 0; offset = 0; index = 100;
        root.querySelectorAll('input').forEach(input => input.value = input.defaultValue);
        calculate();task();
    }
    get('reset').onclick = reset;
    reset();
    new ResizeObserver(plot).observe(canvas);
    return {summary:()=> '50 Hz bridge rectifier, 1 kΩ load, peak '+peak+' V, drop '+drop+
        ' V per diode, filter '+(filtered?cap+' µF':'off')+', open diodes '+([...faults].join(',')||'none')+
        ', input '+volts(sampleAt(index).input)+', output '+get('live').textContent+
        ', average '+volts(mean)+', ripple '+volts(ripple)+'. '+get('task').textContent};
})();
