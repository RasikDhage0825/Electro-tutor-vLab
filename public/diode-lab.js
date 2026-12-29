const diodeStudy = (() => {
    const root = document.getElementById('diode-study');
    const el = id => document.getElementById('pn-' + id);
    const slider = el('volts');
    const canvas = root.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const materials = [...root.querySelectorAll('[data-mat]')];
    const current = diodeReverseCurrentAmps;
    const goals = [
        ['Set silicon to 5–15 mA.', 'Try +0.67 V with silicon.', i => mat === 'SILICON' && i >= .005 && i <= .015],
        ['Get 5–15 mA with germanium.', 'Try +0.28 V with germanium.', i => mat === 'GERMANIUM' && i >= .005 && i <= .015],
        ['Find reverse leakage at −1 V.', 'Set the voltage to −1.00 V.', () => voltage() === -1],
        ['Reach reverse breakdown.', 'Drag left past −1.60 V.', () => voltage() < DIODE_MATERIALS[mat].breakdownV]
    ];
    let mat = 'SILICON', compare = false, frame = 0, step = 0, resume = false;
    const voltage = () => slider.valueAsNumber;
    const format = i => {
        if (!i) return '0 mA';
        const [scale, unit] = [[1e3,'mA'],[1e6,'µA'],[1e9,'nA'],[1e12,'pA'],[1e15,'fA']]
            .find(([scale]) => Math.abs(i)*scale >= 1) || [1e15,'fA'];
        return Number((i*scale).toFixed(2)) + ' ' + unit;
    };

    function plot() {
        const w = canvas.clientWidth, h = canvas.clientHeight;
        if (w < 60 || h < 60) return;
        const dpr = devicePixelRatio;
        if (canvas.width !== Math.round(w*dpr) || canvas.height !== Math.round(h*dpr)) {
            canvas.width = Math.round(w*dpr);
            canvas.height = Math.round(h*dpr);
        }
        ctx.setTransform(dpr,0,0,dpr,0,0);
        ctx.clearRect(0,0,w,h);
        const x = v => 36 + (v+2)*(w-52)/3;
        const y = ma => 30 + (25-ma)*(h-56)/50;
        const line = (a,b,c,d,color) => {
            ctx.strokeStyle = color;
            ctx.beginPath(); ctx.moveTo(a,b); ctx.lineTo(c,d); ctx.stroke();
        };
        ctx.lineWidth = 1;
        ctx.font = '11px system-ui';
        ctx.fillStyle = '#c4dfd3';
        ctx.textAlign = 'right';
        ctx.fillText('I (mA)',38,17);
        for (const i of [-25,-10,0,10,25]) {
            line(x(-2),y(i),x(1),y(i),i ? '#30594f' : '#82a89c');
            ctx.fillText(i,29,y(i)+4);
        }
        ctx.textAlign = 'center';
        for (let v=-2; v<=1; v+=.5) {
            line(x(v),y(-25),x(v),y(25),v ? '#30594f' : '#82a89c');
            ctx.fillText(v === 1 ? '1 V' : v,x(v),h-8);
        }
        const other = mat === 'SILICON' ? 'GERMANIUM' : 'SILICON';
        function trace(key,color,right) {
            ctx.fillStyle = ctx.strokeStyle = color;
            ctx.textAlign = 'right';
            ctx.fillText(DIODE_MATERIALS[key].label,right,17);
            ctx.beginPath();
            for (let j=0; j<=600; j++) {
                const v = j/200-2;
                ctx.lineTo(x(v),y(current(v,key)*1000));
            }
            ctx.lineWidth = 2.5; ctx.stroke();
        }
        if (compare) trace(other,'#70dcd5',w-98);
        trace(mat,'#ffcb71',w-16);
        const v = voltage();
        ctx.lineWidth = 1; ctx.setLineDash([4,4]);
        line(x(v),y(-25),x(v),y(25),'#fff');
        ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(x(v),y(current(v,mat)*1000),5,0,2*Math.PI);
        ctx.fill(); ctx.strokeStyle = 'white'; ctx.lineWidth = 2; ctx.stroke();
    }

    function render() {
        const v = voltage(), i = current(v,mat), m = DIODE_MATERIALS[mat];
        const breakdown = v <= m.breakdownV;
        el('state').textContent = breakdown ? 'Breakdown' : v < 0 ? 'Reverse bias' : v ? 'Forward bias' : 'Zero bias';
        el('v').textContent = v.toFixed(2) + ' V';
        el('i').textContent = format(i);
        const high = i >= DIODE_COMPLIANCE_A;
        root.dataset.effect = breakdown ? 'breakdown' : high ? 'high' : 'normal';
        el('note').textContent = (breakdown ? 'Reverse breakdown.' :
            high ? 'High forward current. Display capped at 25 mA.' :
            v < 0 ? 'Depletion region widens.' : v ? 'Depletion region narrows.' : 'At equilibrium.') +
            ' Demo breakdown at ' + m.breakdownV + ' V.';
        root.querySelector('.pn-junction i').style.width = Math.max(3,20-10*v) + '%';
        materials.forEach(btn => btn.setAttribute('aria-pressed',btn.dataset.mat === mat));
        el('compare').setAttribute('aria-pressed',compare);
        plot();
    }

    function pause(keepPosition = true) {
        resume = keepPosition && (frame || resume) && voltage() < 1 && voltage() > -2;
        cancelAnimationFrame(frame);
        frame = 0;
        el('play').textContent = '▶ Run';
        el('sweep').textContent = resume ? '▶ Resume' : '▶ Sweep';
    }
    function set(v) {
        pause(false);
        slider.value = v;
        render();
    }
    materials.forEach(btn => btn.onclick = () => { mat = btn.dataset.mat; render(); });
    el('compare').onclick = () => { compare = !compare; render(); };
    slider.oninput = () => set(voltage());
    el('minus').onclick = () => set(voltage()-.01);
    el('plus').onclick = () => set(voltage()+.01);
    el('zero').onclick = () => set(0);
    function drag(e) {
        const box = canvas.getBoundingClientRect();
        set((e.clientX-box.left-36)*3/(box.width-52)-2);
    }
    canvas.onpointerdown = e => { canvas.setPointerCapture(e.pointerId); drag(e); };
    canvas.onpointermove = e => { if (canvas.hasPointerCapture(e.pointerId)) drag(e); };
    el('play').onclick = el('sweep').onclick = () => {
        if (frame) return pause();
        const start = performance.now();
        const from = resume ? voltage() : -2;
        el('play').textContent = el('sweep').textContent = 'Ⅱ Pause';
        function tick(now) {
            if (root.hidden) return pause();
            slider.value = from + (now-start)/3000;
            render();
            if (voltage() >= 1) pause();
            else frame = requestAnimationFrame(tick);
        }
        frame = requestAnimationFrame(tick);
    };
    function goal() {
        el('step').textContent = Math.min(step+1,goals.length) + ' / ' + goals.length;
        el('goal').textContent = goals[step]?.[0] || 'All four challenges complete!';
        el('check').textContent = goals[step] ? 'Check' : 'Retry';
    }
    el('check').onclick = () => {
        pause();
        if (!goals[step]) step = 0;
        else if (goals[step][2](current(voltage(),mat))) step++;
        else { el('goal').textContent = goals[step][1]; return; }
        goal();
    };
    el('reset').onclick = () => {
        mat = 'SILICON'; compare = false; step = 0;
        set(.67); goal();
    };
    new ResizeObserver(plot).observe(canvas);
    render(); goal();
    return { summary: () => ['PN junction V–I',DIODE_MATERIALS[mat].label,el('state').textContent,
        el('v').textContent,el('i').textContent,el('note').textContent,el('goal').textContent].join(' · ') };
})();
