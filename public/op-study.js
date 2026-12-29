const opStudy = (() => {
    const root = document.getElementById('op-study');
    const get = id => document.getElementById('op-'+id);
    const canvas = root.querySelector('canvas'), ctx = canvas.getContext('2d');
    const controls = [...root.querySelectorAll('input')];
    const channels = {in:true,out:true};
    const swing = 12;
    const volts = v => (Math.abs(v)<.005 ? 0 : v).toFixed(2)+' V';
    let inverted, peak, rin, rf, frequency, gain, clipped, outputPeak;
    let phase, cursor, frame, step;
    // Keep the timebase stable across frequency changes within each range.
    const windowMs = () => frequency < 250 ? 20 : 4;
    const inputAt = t => peak*Math.sin(2*Math.PI*(phase+t*frequency*windowMs()/1000));
    const outputAt = t => Math.max(-swing,Math.min(swing,gain*inputAt(t)));

    function update() {
        [peak,rin,rf,frequency] = controls.map(c=>c.valueAsNumber);
        gain = inverted ? -rf/rin : 1+rf/rin;
        const ideal = Math.abs(gain)*peak;
        clipped = ideal > swing+1e-9;
        outputPeak = Math.min(swing,ideal);
        root.dataset.clip = clipped;
        get('state').textContent = clipped ? 'Clipping at ±12 V' : !peak ? 'Zero input' :
            inverted ? '180° inversion' : 'In phase';
        get('invert').setAttribute('aria-pressed',inverted);
        get('direct').setAttribute('aria-pressed',!inverted);
        get('ground').setAttribute('transform',inverted?'':'translate(0 -62)');
        get('source').setAttribute('transform',inverted?'':'translate(0 62)');
        get('source-label').setAttribute('y',inverted?88:216);
        get('rin-label').textContent='Rin '+rin+' kΩ';
        get('rf-label').textContent='Rf '+rf+' kΩ';
        get('formula').textContent='Av = '+(inverted?'−Rf / Rin':'1 + Rf / Rin')+' = '+gain.toFixed(2);
        get('input').textContent=volts(peak);
        get('output').textContent=volts(outputPeak);
        get('gain').textContent=gain.toFixed(2)+'×';
        controls.forEach((c,i)=>{
            const value=[peak.toFixed(1)+' V',rin+' kΩ',rf+' kΩ',frequency+' Hz'][i];
            c.previousElementSibling.value=value;
            c.setAttribute('aria-valuetext',value);
        });
        draw();
    }
    get('invert').onclick=()=>{inverted=true;update();};
    get('direct').onclick=()=>{inverted=false;update();};
    controls.forEach(c=>c.oninput=update);
    root.querySelectorAll('.op-res').forEach((node,i)=>{
        const slider=controls[i+1];
        node.onclick=()=>slider.focus({preventScroll:true});
        node.onkeydown=e=>{
            if (['Enter',' '].includes(e.key)) {e.preventDefault();node.onclick();}
        };
        slider.onfocus=()=>node.classList.add('selected');
        slider.onblur=()=>node.classList.remove('selected');
    });
    for (const key in channels) get(key).onclick=()=>{
        channels[key]=!channels[key];
        if (!channels.in && !channels.out) channels[key==='in'?'out':'in']=true;
        draw();
    };

    function draw() {
        const w=canvas.clientWidth,h=canvas.clientHeight,d=devicePixelRatio;
        if(w<60||h<44) return;
        if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
            canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
        }
        ctx.setTransform(d,0,0,d,0,0);
        ctx.clearRect(0,0,w,h);
        const range=[1,2,5,10,12].find(v=>v>=Math.max(peak,outputPeak));
        const x=t=>30+(w-38)*t, y=v=>24+(h-34)*(1-v/range)/2;
        get('time').textContent=windowMs()/8+' ms/div';
        ctx.lineWidth=1;
        ctx.font='10px system-ui';
        ctx.textAlign='right';
        ctx.fillStyle='#c4dfd3';
        for(let j=0;j<=8;j++){
            const v=range*(1-j/4);
            ctx.strokeStyle='#345d54';
            ctx.beginPath();ctx.moveTo(x(j/8),y(range));ctx.lineTo(x(j/8),y(-range));ctx.stroke();
            ctx.strokeStyle=!v?'#8caea3':clipped&&Math.abs(v)===12?'#ff9275':'#345d54';
            ctx.beginPath();ctx.moveTo(x(0),y(v));ctx.lineTo(x(1),y(v));ctx.stroke();
            if(j%4===0) ctx.fillText(v+' V',27,y(v)+3);
        }
        ctx.strokeStyle='#d3eee4';
        ctx.beginPath();ctx.moveTo(x(cursor),y(range));ctx.lineTo(x(cursor),y(-range));ctx.stroke();
        ctx.font='12px system-ui';
        for(const key in channels){
            get(key).setAttribute('aria-pressed',channels[key]);
            if(!channels[key]) continue;
            const first=key==='in', value=first?inputAt:outputAt;
            ctx.strokeStyle=ctx.fillStyle=first?'#82ded4':'#ffcb71';
            ctx.textAlign=first?'left':'right';
            ctx.fillText((first?'In  ':'Out  ')+volts(value(cursor)),first?6:w-6,13);
            ctx.lineWidth=2;
            ctx.beginPath();
            for(let j=0;j<=640;j++) ctx.lineTo(x(j/640),y(value(j/640)));
            ctx.stroke();
            ctx.beginPath();ctx.arc(x(cursor),y(value(cursor)),4,0,2*Math.PI);ctx.fill();
        }
    }
    function pause(){
        cancelAnimationFrame(frame);frame=0;
        get('play').textContent='▶ Run';
    }
    get('play').onclick=()=>{
        if(frame) return pause();
        get('play').textContent='Ⅱ Pause';
        let last=performance.now();
        function tick(now){
            if(root.hidden) return pause();
            // Scroll one scope window every six seconds for slow-motion inspection.
            phase=(phase+Math.max(0,now-last)*frequency*windowMs()/6000000)%1;
            last=now;
            draw();frame=requestAnimationFrame(tick);
        }
        frame=requestAnimationFrame(tick);
    };
    function inspect(t){
        pause();cursor=Math.max(0,Math.min(1,t));draw();
    }
    function drag(e){inspect((e.clientX-canvas.getBoundingClientRect().left-30)/(canvas.clientWidth-38));}
    canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag(e);};
    canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))drag(e);};
    canvas.onkeydown=e=>{
        if(['ArrowLeft','ArrowRight'].includes(e.key)){
            e.preventDefault();inspect(cursor+(e.key==='ArrowLeft'?-.01:.01));
        }
    };
    const tasks=[
        ['Set the inverting gain to −5×.','Use Rin 10 kΩ and Rf 50 kΩ.',()=>gain===-5],
        ['Switch to non-inverting gain of +6×.','Keep Rf at five times Rin.',()=>gain===6],
        ['Raise the input until the output clips.','Try 3 V peak at +6× gain.',()=>clipped],
        ['Get a clean 6 V peak output.','Try 1 V peak at +6× gain.',()=>Math.abs(outputPeak-6)<.005]
    ];
    function task(){
        get('step').textContent=Math.min(step+1,4)+' / 4';
        get('task').textContent=tasks[step]?.[0]||'All four challenges complete!';
        get('check').textContent=tasks[step]?'Check':'Retry';
    }
    get('check').onclick=()=>{
        if(!tasks[step])return reset();
        if(!tasks[step][2]()){get('task').textContent=tasks[step][1];return;}
        step++;task();
    };
    function reset(){
        pause();phase=0;cursor=.125;step=0;
        inverted=channels.in=channels.out=true;
        controls.forEach(c=>c.value=c.defaultValue);
        update();task();
    }
    get('reset').onclick=reset;
    reset();
    new ResizeObserver(draw).observe(canvas);
    return {summary:()=>['741 op-amp',inverted?'Inverting':'Non-inverting',get('formula').textContent,
        'Rin '+rin+' kΩ','Rf '+rf+' kΩ',frequency+' Hz','Input peak '+volts(peak),
        'Output peak '+volts(outputPeak),'Swing ±12 V',get('state').textContent,get('task').textContent].join(' · ')};
})();
