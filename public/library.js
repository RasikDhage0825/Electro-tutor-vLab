const libraryHome = new Map([
    [253,'DC source'],[259,'VCC'],[258,'Ground'],[1,'Resistor'],[8,'Capacitor'],[12,'Inductor'],
    [31,'LED'],[19,'Diode'],[59,'MOSFET'],[459,'Switch'],[468,'Logic input'],[501,'Multimeter']
]);

// Top view, PDIP only. Other packages can differ. The signal blocks use
// functional ports and do not expose the offset, supply or unused channels.
const libraryDip = {
    74:['Null','IN−','IN+','V−','Null','OUT','V+','NC'],
    75:['OUT1','IN1−','IN1+','V−','IN2+','IN2−','OUT2','V+'],
    76:['OUT1','IN1−','IN1+','V+','IN2+','IN2−','OUT2','OUT3','IN3−','IN3+','V−','IN4+','IN4−','OUT4'],
    89:['GND','TRIG','OUT','RESET','CONT','THRES','DISCH','VCC']
};

function libraryPins(i) {
    if(i===501)return 'V parallel · A series · Ω unpowered';
    if(i===511)return 'A and B inputs · COM for DC · double-click to open';
    if(i===292)return '+ signal · COM reference · − inverted signal';
    if(i>=73&&i<=82)return '+ and − inputs · OUT · wire V+ and V− for transient analysis';
    if([31,32,33,34,35].includes(i))return 'A positive · K negative · use a series resistor';
    if(i===36)return 'R G B anodes · K common cathode';
    if(i===265)return 'COM return · + and − rails';
    if(i>=89&&i<=91)return 'Astable output · fixed ⅔ duty';
    if(i>=222&&i<=236)return 'Sampled conversion · no serial interface';
    if(i>=246&&i<=250)return 'One 4-input lookup table';
    if(i===251||i===252)return 'Parity state machine';
    if(i===481||i===482)return 'Single ASCII cell';
    if(i===484)return 'Row and column bit masks';
    if(i===550)return 'One connected strip';
    if(i===555)return 'Configure a three-terminal DC network';
    if(i===283)return 'Digital edges · 0.01–10 Hz';
    if(i>=196&&i<=212)return '↑ Clock · CLR reset · Q count';
    if(i===469)return 'Edit the word to drive a digital bus';
    if(i===463||i===464)return 'Hold while simulating to press';
    if(i===540)return 'Impedance magnitude · V / I';
    if(i===518||i===520)return 'Single-frequency ratio';
    if(i===289)return 'Enter one cycle of voltage samples';
    if(i>=485&&i<=487)return 'Resistive DC load · visual response';
    if(i===3)return 'W Wiper · 10 kΩ';
    if(i===38)return '~ Inputs · + / − Output';
    if(i>=54&&i<=69)return 'G Gate · D Drain · S Source';
    if(i>=39&&i<=53)return 'B Base · C Collector · E Emitter';
    if(i>=19&&i<=37&&i!==36)return 'A Anode · K Cathode';
    if(i>=73&&i<=86)return '− Inverting · + Non-inverting';
    if(i===170)return 'Ci Carry in · Co Carry out · S Sum';
    if(i===169)return 'S Sum · C Carry';
    if([183,185,186,187,190,192,193,195].includes(i))return '↑ Rising clock edge · Q Output';
    if(i===468)return 'Select on bench to toggle 0 / 1';
    if(i>=421&&i<=436)return '1 kbit/s · 16 samples per bit';
    return '';
}

function searchLibrary(query) {
    const normalize=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
    const q=normalize(query);
    if(!query)return Array.from(libraryHome.keys(),id=>componentCatalogue[id-1]);
    if(!q)return componentCatalogue;
    const terms=q.split(' ');
    const matches=[];
    for(const row of componentCatalogue){
        const i=Number(row.id);
        const aliases=[libraryHome.get(i)||'',libraryPins(i),i>=73&&i<=134?'ic':'',i===7?'photoresistor light dependent resistor':'',
            i>=510&&i<=513?'cro scope':'',i===501?'dmm':'',i===3?'pot variable resistor':'',
            i>=73&&i<=82?'opamp op amp operational amplifier':'',i>=31&&i<=37?'light emitting diode':'',
            i>=146&&i<=153?'mux':'',i>=154&&i<=157?'demux':'',i===259?'5v supply':'',
            row.type?'available':'reference'].join(' ');
        const direct=normalize(row.name+' '+row.model);
        const full=normalize([direct,row.id,row.group.replace(/\band\b/g,''),row.subject,aliases].join(' '));
        const compact=direct.replaceAll(' ','');
        const tokens=full.split(' ');
        if(!terms.every(t=>['and','or','not','nor','xor','led','am','pm','ac','dc','cs','rf','ic'].includes(t)
            ? tokens.includes(t) : full.includes(t)||compact.includes(t)))continue;
        const score=row.id===q||normalize(row.model)===q||direct===q?0:row.type&&normalize(aliases).startsWith(q)?0.5:direct.startsWith(q)?1:
            terms.every(t=>direct.includes(t))?2:3;
        matches.push({score,row});
    }
    return matches.sort((a,b)=>a.score-b.score).map(m=>m.row);
}

function renderLibrary(types,placement) {
    const list=document.getElementById('parts-list');
    const query=document.getElementById('parts-search').value.trim();
    const ready=document.getElementById('library-ready');
    document.getElementById('library-filter').hidden=!query;
    if(!query)ready.value='';
    const rows=searchLibrary(query).filter(row=>{
        const def=types[row.type];
        return !ready.value||ready.value===(def.signal?'signal':def.gate?'digital':'dc');
    });
    document.getElementById('library-all').textContent=query?'‹ Back · '+rows.length:'All 555';
    list.classList.toggle('library-results',!!query);
    list.replaceChildren();
    list.scrollTop=0;
    const fragment=document.createDocumentFragment();
    for(const row of rows){
        const id=Number(row.id),def=types[row.type];
        const button=document.createElement('button');
        button.type='button';
        button.className='part-button';
        button.dataset.id=row.id;
        const block=def.signal||def.gate;
        const pins=row.pinNames?'DIP-14 · 14 '+row.pinNames[13]+' · 7 '+row.pinNames[6]:libraryPins(id)||(block?[block.inputs.length?'In '+block.inputs.join(', '):'',
            block.outputs.length?'Out '+block.outputs.join(', '):''].filter(Boolean).join(' · '):'');
        const status=!def?'Reference only':def.signal?'Sampled model':def.units?'Powered logic':def.gate?'Ideal logic block':id===501?'DC meter':
            def.base==='Capacitor'?'DC · open circuit':def.base==='Inductor'?'DC · short circuit':'Simplified DC';
        if(def){
            button.dataset.type=row.type;
            button.setAttribute('aria-pressed',String(placement===row.type));
        }else{
            button.setAttribute('aria-disabled','true');
            button.classList.add('reference');
        }
        button.title=[row.id,row.name,row.model,row.group,row.subject,pins,status].filter(Boolean).join(' · ');
        const icon=document.createElement('canvas');
        icon.className='part-icon';
        icon.width=180;icon.height=144;
        icon.setAttribute('aria-hidden','true');
        const context=icon.getContext('2d');
        context.translate(90,72);
        context.scale(1.45,1.45);
        librarySymbol(context,row,null,def?.gate);
        const copy=document.createElement('span');
        copy.className='library-copy';
        const title=document.createElement('strong');
        title.textContent=query?row.name:libraryHome.get(id);
        copy.append(title);
        if(query){
            const model=document.createElement('small');
            model.textContent=[row.id,row.model,status].filter(Boolean).join(' · ');
            copy.append(model);
            if(pins){
                const desc=document.createElement('small');
                desc.textContent=pins;
                copy.append(desc);
            }
        }
        button.append(icon,copy);
        const pinout=row.pinNames||libraryDip[id];
        if(query&&pinout){
            const item=document.createElement('div');
            const details=document.createElement('details');
            details.className='library-pinout';
            const heading=document.createElement('summary');
            heading.textContent='DIP-'+pinout.length+' pinout · top view';
            const pins=document.createElement('div');
            for(let k=0;k<pinout.length/2;k++){
                for(const j of [k,pinout.length-k-1]){
                    const cell=document.createElement('span');
                    cell.textContent=(j+1)+' '+pinout[j];
                    pins.append(cell);
                }
            }
            const pdf=document.createElement('a');
            const model=row.model.startsWith('CD')?row.model.toLowerCase()+(id===124?'ub':'b'):
                row.pinNames?'sn'+row.model.toLowerCase()+(id===112?'a':''):row.model.toLowerCase();
            pdf.href='https://www.ti.com/lit/ds/symlink/'+model+'.pdf';
            pdf.target='_blank';pdf.rel='noopener';pdf.textContent='TI datasheet ↗';
            details.append(heading,pins);
            if(!row.pinNames)details.append('Reference only. The simulation uses signal ports. ');
            details.append(pdf);
            item.append(button,details);
            fragment.append(item);
        }else fragment.append(button);
    }
    if(!rows.length){
        const p=document.createElement('p');
        p.textContent=ready.value?'No matches in this domain. Choose All models to search the full library.':'No matches. Try a name, model or ID.';
        fragment.append(p);
    }
    list.append(fragment);
}
// Configure individual instances in the tray. No free-form code is executed.
function configureLibraryPart(type,place){
    const list=document.getElementById('parts-list');
    const wave=type==='lib289';
    const form=document.createElement('form');
    form.className='library-editor';
    const label=document.createElement('label');
    label.textContent=wave?'One cycle, 2–128 comma-separated volts':
        'IN = 0, OUT = 1, GND = 2. Enter R (Ω) or D (V), start, end and value. Separate branches with commas.';
    const field=document.createElement('input');
    field.value=wave?'0, 1, 0, -1':'R 0 1 1000, R 1 2 1000';
    field.required=true;
    field.oninput=()=>field.setCustomValidity('');
    label.append(field);
    const submit=document.createElement('button');
    submit.textContent='Place';
    const cancel=document.createElement('button');
    cancel.type='button';
    cancel.textContent='Cancel';
    cancel.onclick=renderParts;
    form.append(label,submit,cancel);
    form.onsubmit=e=>{
        e.preventDefault();
        const tokens=field.value.split(',').map(s=>s.trim());
        const data=wave?tokens.map(Number):tokens.map(s=>s.toUpperCase().split(/\s+/));
        const ok=wave?data.length>=2&&data.length<=128&&data.every((x,k)=>tokens[k]&&Number.isFinite(x)&&Math.abs(x)<=10000):
            data.length<=32&&data.every(([kind,a,b,v,...extra])=>!extra.length&&['R','D'].includes(kind)&&
                /^[012]$/.test(a)&&/^[012]$/.test(b)&&a!==b&&+v>=.001&&+v<=1e8);
        if(!ok){
            field.setCustomValidity(wave?'Enter numbers separated by commas.':'Example R 0 1 470, D 1 2 0.7');
            field.reportValidity();return;
        }
        renderParts();
        place(wave?{samples:data}:{branches:data});
    };
    list.replaceChildren(form);
    field.focus();field.select();
}
if(typeof module!=='undefined')module.exports=searchLibrary;
