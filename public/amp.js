const ampStudy = (() => {
    const root = document.getElementById('amp-study');
    const get = id => document.getElementById('amp-'+id);
    const canvas = root.querySelector('canvas'), ctx = canvas.getContext('2d');
    const config = {...CE_AMP};
    const positions = {R1:[113,74,-46],R2:[113,194,-46],RL:[221,58,48],RE:[221,206,-46],C1_UF:[64,135,0],C2_UF:[297,206,-35]};
    const names = {R1:'R1',R2:'R2',RL:'RL',RE:'RE',C1_UF:'C1',C2_UF:'C2'};
    const part = get('part'), select = get('select');
    const fmt = key => {
        const v = config[key];
        if (key.startsWith('C')) return v+' µF';
        return v>=1e6 ? v/1e6+' MΩ' : v>=1000 ? v/1000+' kΩ' : v+' Ω';
    };
    const voltage = v => Math.abs(v)<1 ? Math.round(v*1000)+' mV' : v.toFixed(2)+' V';
    let offset = 0;
    let coupling, bypass, input, bias, gain, clipped, peak, step, cursor, frame;
    const visible = {in:true,out:true};
    const parts = {};
    for (const [key,[x,y,dx]] of Object.entries(positions)) {
        select.add(new Option(names[key],key));
        const node = document.createElementNS('http://www.w3.org/2000/svg','g');
        node.setAttribute('transform','translate('+x+' '+y+')');
        node.setAttribute('role','button');
        node.setAttribute('tabindex','0');
        const cap = key.startsWith('C');
        node.innerHTML = '<rect x="-16" y="-21" width="32" height="42" rx="7" stroke="currentColor" fill="white"/>'+
            '<path fill="none" stroke="currentColor" stroke-width="2.5" d="'+(cap ? 'M0 -21V-5M-11 -5H11M-11 5H11M0 5V21' :
            'M0 -21V-16L-8 -12L8 -6L-8 0L8 6L-8 12L0 16V21')+'"/>'+
            '<text text-anchor="middle" fill="currentColor" font-weight="bold" font-size="14" x="'+dx+'" y="'+(dx?4:-27)+'">'+names[key]+'</text>';
        if (!dx) node.children[1].setAttribute('transform','rotate(90)');
        node.onclick = () => { select.value=key; choose(); };
        node.onkeydown = e => {
            if (['Enter',' '].includes(e.key)) { e.preventDefault(); node.onclick(); }
        };
        parts[key] = node;
        get('parts').append(node);
    }
    function choose() {
        const key = select.value;
        part.min = CE_LIMITS[key][0];
        part.max = CE_LIMITS[key][1];
        part.step = key==='RL' ? 10 : CE_STEPS[key];
        part.value = config[key];
        part.setAttribute('aria-label',names[key]+' value');
        for (const k in parts) parts[k].setAttribute('aria-pressed',k===key);
        update();
    }
    select.onchange = choose;
    part.oninput = () => { config[select.value]=part.valueAsNumber; update(); };
    get('level').oninput = get('freq').oninput = update;
    get('c1').onclick = () => { coupling=!coupling; update(); };
    get('c2').onclick = () => { bypass=!bypass; update(); };
    const output = v => amplifierCollector(v,bias,coupling)-bias.VC_dc;
    function update() {
        input = get('level').valueAsNumber/1000;
        config.FREQ = get('freq').valueAsNumber;
        bias = amplifierBias(config,bypass);
        const hi = output(-input), lo = output(input);
        peak = Math.max(hi,-lo);
        gain = (hi-lo)/(2*input);
        clipped = coupling && gain+1e-7 < Math.abs(bias.Av)*bias.attC1;
        root.dataset.clip = clipped;
        get('state').textContent = !coupling ? 'C1 disconnected' : clipped ? 'Clipping' :
            gain<.001 ? 'Cutoff' : '180° inversion';
        root.querySelectorAll('output')[0].value = voltage(input);
        root.querySelectorAll('output')[1].value = config.FREQ+' Hz';
        get('value').value = fmt(select.value);
        part.setAttribute('aria-valuetext',fmt(select.value));
        for (const k in parts) parts[k].setAttribute('aria-label',names[k]+' '+fmt(k));
        for (const [k,on] of [['C1',coupling],['C2',bypass]]) {
            const btn = get(k.toLowerCase());
            btn.textContent = k+(on?' on':' off');
            btn.setAttribute('aria-pressed',on);
            parts[k+'_UF'].children[1].style.opacity = on ? 1 : .15;
        }
        get('bias').textContent = 'VB '+bias.VB.toFixed(2)+' V · VC '+bias.VC_dc.toFixed(2)+' V · IE '+(bias.IE*1000).toFixed(2)+' mA';
        get('vin').textContent = voltage(2*input);
        get('vout').textContent = voltage(hi-lo);
        get('gain').textContent = gain.toFixed(2)+'×';
        plot();
    }

    const windowMs = () => config.FREQ<200 ? 40 : config.FREQ<1000 ? 8 : 1.6;
    function plot() {
        const w=canvas.clientWidth,h=canvas.clientHeight;
        if (w<60 || h<40) return;
        const d=devicePixelRatio;
        if (canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)) {
            canvas.width=Math.round(w*d); canvas.height=Math.round(h*d);
        }
        ctx.setTransform(d,0,0,d,0,0);
        ctx.clearRect(0,0,w,h);
        const y0=(h+16)/2, x=t=>6+(w-12)*t;
        const sine=t=>input*Math.sin(2*Math.PI*(t*windowMs()*config.FREQ/1000+offset));
        get('time').textContent = windowMs()/8+' ms/div';
        ctx.lineWidth=1;
        ctx.beginPath();
        for(let j=0;j<=8;j++) {
            ctx.moveTo(x(j/8),20);ctx.lineTo(x(j/8),h-4);
            const y=20+(h-24)*j/8;
            ctx.moveTo(6,y);ctx.lineTo(w-6,y);
        }
        ctx.strokeStyle='#315c53';ctx.stroke();
        ctx.beginPath();ctx.moveTo(x(cursor),20);ctx.lineTo(x(cursor),h-4);
        ctx.strokeStyle='#c7e3d9';ctx.stroke();
        ctx.font='12px system-ui';
        for (const key of ['in','out']) {
            const first=key==='in';
            get(key).setAttribute('aria-pressed',visible[key]);
            if (!visible[key]) continue;
            const value=t=>first?sine(t):output(sine(t));
            const scale=(h-24)*(first ? .21/Math.max(.01,input) : .45/Math.max(.15,peak));
            const y=t=>y0-scale*value(t);
            ctx.strokeStyle=ctx.fillStyle=first?'#82ded4':'#ffcb71';
            ctx.textAlign=first?'left':'right';
            const perDiv = (h-24)/(8*scale);
            const unit = perDiv<1 ? +(perDiv*1000).toPrecision(2)+' mV' : +perDiv.toPrecision(2)+' V';
            ctx.fillText(voltage(value(cursor))+' · '+unit+'/div',first?6:w-6,13);
            ctx.lineWidth=2;ctx.beginPath();
            for(let j=0;j<=480;j++) ctx.lineTo(x(j/480),y(j/480));
            ctx.stroke();ctx.beginPath();ctx.arc(x(cursor),y(cursor),4,0,Math.PI*2);ctx.fill();
        }
    }
    for (const key in visible) get(key).onclick = () => {
        visible[key]=!visible[key];
        if (!visible.in && !visible.out) visible[key==='in'?'out':'in']=true;
        plot();
    };
    function pause() {
        cancelAnimationFrame(frame);frame=0;get('play').textContent='▶ Run';
    }
    get('play').onclick = () => {
        if (frame) return pause();
        let last=performance.now();
        get('play').textContent='Ⅱ Pause';
        function tick(t) {
            if(root.hidden) return pause();
            offset=(offset+Math.max(0,t-last)*windowMs()*config.FREQ/6000000)%1;
            last=t;
            plot();frame=requestAnimationFrame(tick);
        }
        frame=requestAnimationFrame(tick);
    };
    function inspect(t) { pause();cursor=Math.max(0,Math.min(1,t));plot(); }
    function drag(e) { inspect((e.clientX-canvas.getBoundingClientRect().left-6)/(canvas.clientWidth-12)); }
    canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag(e);};
    canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)) drag(e);};
    canvas.onkeydown=e=>{
        if(['ArrowLeft','ArrowRight'].includes(e.key)) {e.preventDefault();inspect(cursor+(e.key==='ArrowLeft'?-.01:.01));}
    };

    const tasks=[
        ['Disconnect C1 to block the AC input.','Tap C1 on.',()=>!coupling],
        ['Reconnect C1 and disable the C2 bypass.','Turn C1 on and C2 off.',()=>coupling&&!bypass],
        ['Enable C2 and produce clipping.','Try 1 kHz and 150 mV with both on.',()=>bypass&&clipped],
        ['Get clean gain above 40×.','Try 1 kHz and 10 mV with both on.',()=>gain>40&&!clipped]
    ];
    function task() {
        get('step').textContent=Math.min(step+1,4)+' / 4';
        get('task').textContent=tasks[step]?.[0]||'All four challenges complete!';
        get('check').textContent=tasks[step]?'Check':'Retry';
    }
    get('check').onclick=()=>{
        if(!tasks[step]) return reset();
        if(!tasks[step][2]()) {get('task').textContent=tasks[step][1];return;}
        step++;task();
    };
    function reset() {
        pause();coupling=bypass=visible.in=visible.out=true;
        step=0;offset=0;cursor=.125;
        Object.assign(config,CE_DEFAULTS);
        get('level').value=10;get('freq').value=50;
        select.value='RL';choose();task();
    }
    get('reset').onclick=reset;
    reset();
    new ResizeObserver(plot).observe(canvas);
    return {summary:()=>['CE BJT amplifier',config.FREQ+' Hz',voltage(input)+' peak',get('c1').textContent,
        get('c2').textContent,...Object.keys(parts).map(k=>names[k]+' '+fmt(k)),get('bias').textContent,
        get('state').textContent,'Vpp gain '+get('gain').textContent,get('task').textContent].join(' · ')};
})();
