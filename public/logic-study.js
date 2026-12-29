const logicStudy = (() => {
    const root = document.getElementById('logic-study');
    const get = id => document.getElementById('logic-'+id);
    const models = CircuitSimulator.gateModels;
    const chips = {AND:'74LS08', OR:'74LS32', NOT:'74LS04', NAND:'74LS00', NOR:'74LS32 + 04',
        XOR:'74LS86', XNOR:'74LS86 + 04', '4-NAND':'74LS20'};
    const formulas = {AND:'A AND B', OR:'A OR B', NOT:'NOT A', NAND:'NOT (A AND B)',
        NOR:'NOT (A OR B)', XOR:'A XOR B', XNOR:'NOT (A XOR B)', '4-NAND':'NOT (A AND B AND C AND D)'};
    for(const name of Object.keys(chips)) get('gate').add(new Option(name,name));
    function evaluate(name,...inputs) {
        if(name==='NOR'||name==='XNOR') return evaluate('NOT',evaluate(name==='NOR'?'OR':'XOR',...inputs));
        return models[chips[name]][1](...inputs);
    }
    let mode, gate, powered, row, timer, step, rows, labels, outputs;
    function solve(index) {
        const bits=labels.map((_,i)=>(index>>(labels.length-i-1))&1);
        if(mode==='gate') return {bits,values:[evaluate(gate,...bits)]};
        const [a,b,c=0]=bits;
        const x=evaluate('XOR',a,b), ab=evaluate('AND',a,b);
        const cx=evaluate('AND',c,x);
        return {bits,x,ab,cx,values:[evaluate('XOR',x,c),evaluate('OR',ab,cx)]};
    }

    function diagram(state) {
        const {bits,x,ab,cx,values}=state;
        const [a,b,c]=bits;
        const color=v=>powered&&v?'#ffce76':'#81aaa2';
        const wire=(v,d)=>'<path fill="none" stroke="'+color(v)+'" stroke-width="3" stroke-linejoin="round" d="'+d+'"/>';
        const dot=(v,x,y)=>'<circle cx="'+x+'" cy="'+y+'" r="4" fill="'+color(v)+'"/>';
        const text=(x,y,s,fill='#fff')=>'<text x="'+x+'" y="'+(y+5)+'" fill="'+fill+'">'+s+'</text>';
        function block(name,x,y,v,w=64,h=44){
            return '<rect x="'+(x-w/2)+'" y="'+(y-h/2)+'" width="'+w+'" height="'+h+'" rx="10" fill="#20564b" stroke="'+color(v)+'" stroke-width="2"/>'+text(x,y,name,color(v));
        }
        function input(i,y){
            return '<g role="button" aria-label="Toggle '+labels[i]+'" data-bit="'+i+'"><rect x="3" y="'+(y-12)+'" width="62" height="24" rx="6" fill="'+(bits[i]?'#ffce76':'#d1eee6')+'"/>'+text(34,y,labels[i]+' '+bits[i],'#103c34')+'</g>';
        }
        function lamp(i,y){
            const v=values[i];
            return text(392,y-30,outputs[i])+'<circle cx="392" cy="'+y+'" r="19" fill="'+(powered&&v?'#ffce76':'#204e45')+'" stroke="'+color(v)+'" stroke-width="2"/>'+
                text(392,y,powered?v:'–',powered&&v?'#103c34':'#fff');
        }
        let svg='';
        if(mode==='gate'){
            const n=bits.length;
            bits.forEach((bit,i)=>{
                const y=122+(i-(n-1)/2)*(n===4?58:88);
                const pin=122+(i-(n-1)/2)*25;
                svg+=wire(bit,'M65 '+y+'H125V'+pin+'H180')+input(i,y);
            });
            const negated=['NOT','NAND','NOR','XNOR','4-NAND'].includes(gate);
            const shape=gate==='NOT'?'M158 73L264 122L158 171Z':
                gate.includes('OR')?'M151 77Q210 77 235 94Q252 104 264 122Q240 167 151 167Q193 122 151 77Z':
                'M158 77H219A45 45 0 0 1 219 167H158Z';
            svg+=wire(values[0],'M264 122H375')+
                '<g stroke="'+color(values[0])+'" stroke-width="3" fill="#20564b"><path d="'+shape+'"/>'+
                (gate.startsWith('X')?'<path fill="none" d="M140 77Q182 122 140 167"/>':'')+
                (negated?'<circle cx="272" cy="122" r="8"/>':'')+'</g>'+
                text(210,53,gate)+lamp(0,122);
        } else {
            const full=mode==='full', left=full?139:205;
            svg+=wire(a,'M65 43H'+(left-32)+' M78 43V187H'+(left-32))+dot(a,78,43);
            svg+=wire(b,'M65 71H'+(left-32)+' M96 71V215H'+(left-32))+dot(b,96,71);
            svg+=block('XOR',left,57,x)+block('AND',left,201,ab);
            if(full){
                svg+=wire(x,'M171 57H205 M186 57V119H205')+dot(x,186,57);
                svg+=wire(c,'M65 147H205 M197 147V85H205')+dot(c,197,147);
                svg+=wire(ab,'M171 201H288')+wire(cx,'M269 133H278V173H288');
                svg+=block('XOR',237,71,values[0])+block('AND',237,133,cx)+block('OR',320,187,values[1]);
                svg+=wire(values[0],'M269 71H375')+wire(values[1],'M352 187H375')+input(2,147);
            } else {
                svg+=wire(x,'M237 57H375')+wire(ab,'M237 201H375');
            }
            svg+=input(0,43)+input(1,71)+lamp(0,full?71:57)+lamp(1,full?187:201);
        }
        get('diagram').innerHTML=svg;
    }
    function show() {
        const state=rows[row];
        diagram(state);
        get('count').textContent=(row+1)+' / '+rows.length;
        get('table').querySelectorAll('button').forEach((btn,i)=>btn.setAttribute('aria-pressed',i===row));
        [...get('inputs').children].forEach((btn,i)=>{
            btn.setAttribute('aria-pressed',!!state.bits[i]);
            btn.querySelector('b').textContent=state.bits[i];
        });
        get('status').textContent=powered?outputs.map((name,i)=>name+' '+state.values[i]).join(' · '):'Unpowered';
        get('equation').textContent=!powered?'Power the ICs via pin 14 (+5 V) and pin 7 (GND).':
            mode==='gate'?'Y = '+formulas[gate]:state.bits.join(' + ')+' = '+state.values.slice().reverse().join('')+'₂  (Carry, Sum)';
        get('power').textContent=powered?'Power on':'Power off';
        get('power').setAttribute('aria-pressed',powered);
    }
    function pause(){
        clearInterval(timer);timer=null;get('play').textContent='▶ Run';
    }
    function build(next) {
        pause();mode=next;row=0;gate=get('gate').value;
        labels=mode==='full'?['A','B','Cin']:mode==='gate'&&gate==='NOT'?['A']:
            mode==='gate'&&gate==='4-NAND'?['A','B','C','D']:['A','B'];
        outputs=mode==='gate'?['Y']:['Sum','Carry'];
        rows=Array.from({length:2**labels.length},(_,i)=>solve(i));
        get('gate').hidden=mode!=='gate';
        get('title').textContent={gate:'Logic gates',half:'Half adder',full:'Full adder'}[mode];
        get('model').textContent=mode==='gate'?chips[gate]:mode==='half'?'74LS86 · 74LS08':'74LS86 · 74LS08 · 74LS32';
        root.querySelectorAll('[data-logic]').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.logic===mode));
        get('inputs').innerHTML=labels.map((s,i)=>'<button data-bit="'+i+'">'+s+'<b></b></button>').join('');
        const cells=arr=>arr.map((s,i)=>'<span class="'+(i>=labels.length?'result':'')+'">'+s+'</span>').join('');
        let html='';
        for(let i=0;i<rows.length;i+=8){
            html+='<div><div class="logic-head">'+cells([...labels,...outputs])+'</div>';
            for(let j=i;j<Math.min(i+8,rows.length);j++){
                const {bits,values}=rows[j];
                html+='<button data-row="'+j+'" aria-label="'+[...bits,...values].map((v,k)=>[...labels,...outputs][k]+' '+v).join(', ')+'">'+cells([...bits,...values])+'</button>';
            }
            html+='</div>';
        }
        get('table').innerHTML=html;
        show();
    }
    root.addEventListener('click',e=>{
        const btn=e.target.closest('[data-logic],[data-bit],[data-row]');
        if(!btn)return;
        pause();
        if(btn.dataset.logic)return build(btn.dataset.logic);
        if(btn.hasAttribute('data-bit'))row^=1<<(labels.length-1-Number(btn.dataset.bit));
        else row=Number(btn.dataset.row);
        show();
    });
    get('gate').onchange=()=>build('gate');
    get('power').onclick=()=>{pause();powered=!powered;show();};
    function advance(){row=(row+1)%rows.length;show();}
    get('next').onclick=()=>{pause();advance();};
    get('play').onclick=()=>{
        if(timer)return pause();
        advance();
        get('play').textContent='Ⅱ Pause';
        timer=setInterval(()=>root.hidden?pause():advance(),1200);
    };
    const tasks=[
        ['Make AND output 1.','Turn both A and B on in AND mode.',()=>mode==='gate'&&gate==='AND'&&row===3],
        ['Make XOR output 1.','Select XOR and turn on only one input.',()=>mode==='gate'&&gate==='XOR'&&rows[row].values[0]],
        ['Get a carry from the half adder.','Set both half-adder inputs to 1.',()=>mode==='half'&&rows[row].values[1]],
        ['Get Sum 1 and Carry 1 in the full adder.','Set A, B and Cin to 1.',()=>mode==='full'&&row===7]
    ];
    function task(){
        get('step').textContent=Math.min(step+1,4)+' / 4';
        get('task').textContent=tasks[step]?.[0]||'All four challenges complete!';
        get('check').textContent=tasks[step]?'Check':'Retry';
    }
    get('check').onclick=()=>{
        pause();
        if(!tasks[step])return reset();
        if(!powered){get('task').textContent='Turn on power first.';return;}
        if(!tasks[step][2]()){get('task').textContent=tasks[step][1];return;}
        step++;task();
    };
    function reset(){step=0;powered=true;get('gate').value='AND';build('gate');task();}
    get('reset').onclick=reset;
    reset();
    return {pause,summary:()=>[get('title').textContent,get('model').textContent,
        labels.map((name,i)=>name+'='+rows[row].bits[i]).join(', '),get('status').textContent,
        get('equation').textContent,get('task').textContent].join(' · ')};
})();
