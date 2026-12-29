// Coordinates are shared between the search preview and placed components.
function librarySymbol(c,row,part,gate,bits,lit=false,traces,result) {
    const i=+row.id;
    const ink='#164f46';
    c.save();
    c.strokeStyle=ink;c.fillStyle=ink;c.lineWidth=2.6;
    c.lineJoin='round';c.lineCap='round';
    c.textAlign='center';c.textBaseline='middle';
    function label(s,x=0,y=0,size=14){
        c.font='bold '+size+'px system-ui';c.fillText(s,x,y,79);
    }
    function line(d){c.stroke(new Path2D(d));}
    function circle(x,y,r){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke();}
    const signal=LibrarySignals.blocks[i];
    const amps=result?.currents.get(part?.id)||0;
    const closed=part?.state?.state==='closed';
    if(i===4){
        for(const y of [-19,19])line('M-56 '+y+'h30l6 -9 10 18 10 -18 10 18 10 -18 6 9h30');
    }else if(i===36){
        const rgb=result?.colors?.get(part?.id)||[0,0,0];
        for(const [k,v] of ['R','G','B'].entries()){
            const y=k*30-30;line('M-56 '+y+'H-16L-10 '+(y/2));label(v,-39,y-10,11);
        }
        line('M16 0H56');label('K',42,-13);
        c.fillStyle='rgb('+rgb.join(',')+')';c.shadowColor=c.fillStyle;c.shadowBlur=rgb.some(Boolean)?20:0;
        c.beginPath();c.arc(0,0,18,0,Math.PI*2);c.fill();c.stroke();
    }else if(i===255){
        circle(0,0,21);line('M-56 0H-21M21 0H56M-12 0H12L4 -7M12 0L4 7');
    }else if(i===265){
        c.strokeRect(-32,-33,64,66);line('M-56 0H-32M32 -26H56M32 26H56');
        label('COM',-13,0,11);label('+',21,-23);label('−',21,23);
    }else if(i===462){
        for(const y of [-26,26])line('M-56 '+y+'H-22L22 '+(y+(closed?13:-13))+'M22 '+(y-13)+'H56M22 '+(y+13)+'H56');
    }else if(i===466){
        for(const y of [-30,0,30])line('M20 '+y+'H56');
        line('M-56 0H-20L20 '+((Math.round(part?.value||1)-2)*30));
    }else if([485,486,487].includes(i)){
        line('M-56 0H-22M22 0H56');circle(0,0,22);
        if(i===487){
            c.rotate(performance.now()*.0008*Math.max(-10,Math.min(10,amps*50)));
            line('M0 -18V-11M0 11V18M-18 0H-11M11 0H18');label('M');
        }else{
            label(i===485?'BZ':'SP');
            if(Math.abs(amps)>.001){c.strokeStyle='#ee892f';line('M22 -25Q42 -12 32 0M29 -32Q50 -20 43 0');}
        }
    }else if(i>=541&&!gate){
        if(i===554){
            line('M-56 0H-23M23 0H56');c.strokeRect(-23,-9,46,18);
            if(part?.state?.blown){c.fillStyle='#c24127';label('OPEN',0,0,11);}else line('M-23 0H23');
        }else if(i===555){
            c.strokeRect(-30,-36,60,72);line('M-56 0H-30M30 -26H56M30 26H56');
            label('IN',-16,0,10);label('OUT',13,-24,10);label('GND',13,24,10);
        }else if(i>=545&&i<=549){
            line('M0 26V2');circle(0,-4,6);
            const v=result?.terminalValues?.get(part?.id);
            label(v==null?(i===545?'NET':row.name):v.toFixed(2)+' V',0,-21,11);
        }else if(i===552)line('M-56 0H0L56 -26M0 0L56 26');
        else{
            if([542,550,553].includes(i))line('M-56 -19H56M-56 19H56M0 -19V19');
            else line('M-56 0H56');
            circle(0,0,4);
        }
    }else if(i===292){
        c.fillStyle='#173e37';c.fillRect(-43,-28,86,53);
        c.fillStyle='#8ce2cb';c.strokeStyle='#8ce2cb';
        const wave=part?.state?.waveform;
        line(wave==='square'?'M-34 -8H-24V-20H-10V-8H0':
            wave==='triangle'?'M-34 -8L-26 -20L-16 -8L-6 -20L0 -12':'M-34 -14Q-26 -27 -18 -14T-2 -14');
        label('GEN',22,-13,12);
        ['+','COM','−'].forEach((pin,k)=>{
            const x=(k-1)*28;
            label(pin,x,12,11);
            c.strokeStyle=ink;line('M'+x+' 25V37');
        });
    }else if(i===511){
        line('M-56 -16H-33M-56 16H-33M0 30V42');
        c.fillStyle='#173e37';c.fillRect(-33,-31,70,61);
        c.fillStyle='#8ce2cb';label('A',-45,-24,11);
        c.fillStyle='#ffca73';label('B',-45,7,11);
        c.fillStyle=ink;label('COM',19,39,10);
        c.strokeStyle='#8ce2cb';
        line('M-24 0Q-12 -26 0 0T24 0');
        if(traces?.length>1){c.strokeStyle='#ffca73';line('M-24 4Q-12 24 0 4T24 4');}
    }else if(signal){
        const h=Math.max(25,13*signal.inputs.length,13*signal.outputs.length);
        const amp=i>=73&&i<=87;
        if(amp)line('M-37 -34L36 0L-37 34Z');
        else c.strokeRect(-37,-h,74,2*h);
        for(const [side,ports] of [[-1,signal.inputs],[1,signal.outputs]]){
            ports.forEach((port,j)=>{
                const y=(j-(ports.length-1)/2)*26;
                line('M'+(side*56)+' '+y+'H'+(side*37));
                label(port,side*46,y-10,11);
            });
        }
        if(amp){
            label(i===73?'A':row.model,-8,0,10);
            if(i<=82){
                line('M0 -44V-21M0 21V44');
                label('V+',13,-34,10);label('V−',13,34,10);
            }
            if(traces)label(Number(traces[0][0].toPrecision(3))+' V',18,-24,11);
            c.restore();return;
        }
        if(signal.meter){
            c.fillStyle='#133e34';c.fillRect(-35,-22,70,44);c.fillStyle='#ffd176';
            label(traces?Number(traces[0][0].toPrecision(4)):'—',0,-6,13);
            label(signal.label,0,11,11);
            c.restore();return;
        }
        label(signal.label,0,traces?-15:0,13);
        if(traces){
            const peak=Math.max(1e-9,...traces.flatMap(a=>[Math.abs(Math.min(...a)),Math.max(...a)]));
            traces.forEach((a,k)=>{
                c.strokeStyle=['#07775d','#b24820','#5449c1','#bd257a'][k%4];c.lineWidth=1.1;
                c.beginPath();
                const pos=[510,511,512,537].includes(i)?Math.floor(performance.now()/32):0;
                a.forEach((v,j)=>{
                    if(i===513||i===539)c.lineTo(32*traces[0][j]/peak,6-15*traces[1][j]/peak);
                    else c.lineTo(-34+68*j/(a.length-1),6-15*a[(j+pos)%a.length]/peak);
                });
                c.stroke();
            });
        }
    }else if(row.pinNames){
        if(!part)c.scale(.6,.6);
        c.fillStyle='#173e37';c.fillRect(-43,-79,86,158);
        c.fillStyle='#fafbf5';c.beginPath();c.arc(0,-79,7,0,Math.PI);c.fill();
        row.pinNames.forEach((name,k)=>{
            const left=k<7,side=left?-1:1,y=((left?k:13-k)-3)*22;
            c.strokeStyle=bits?.[k]===1?'#ec8d1b':ink;
            line('M'+side*43+' '+y+'H'+side*62);
            c.fillStyle=bits?.[k]===1?'#ffce72':'#fff';
            label(left?(k+1)+' '+name:name+' '+(k+1),side*22,y,10);
        });
    }else if(gate){
        const {inputs,outputs,symbol}=gate;
        const h=Math.max(24,Math.max(inputs.length,outputs.length)*13);
        c.strokeRect(-36,-h,72,2*h);
        let k=0;
        for(const [side,ports] of [[-1,inputs],[1,outputs]]){
            ports.forEach((pin,j)=>{
                const y=(j-(ports.length-1)/2)*26;
                line('M'+(side*56)+' '+y+'H'+(side*36));
                label(pin,side*25,y,11);
                if(bits)label(bits[k],side*46,y-10,12);
                k++;
            });
        }
        if(symbol==='Display'){
            const d=bits?.[0], valid=Number.isFinite(d);
            c.fillStyle='#142b26';c.fillRect(-18,-20,51,40);
            if(i===484){
                for(let r=0;r<8;r++)for(let k=0;k<8;k++){
                    c.fillStyle=valid&&(d&(1<<r))&&(bits[1]&(1<<k))?'#ff7356':'#3a5950';
                    c.fillRect(-11+5*k,-19+5*r,4,4);
                }
            }else if(i===488||i===483){
                const n=i===488?3:8;
                for(let j=0;j<n;j++){
                    c.fillStyle=valid&&(d&(1<<j))?(['#fa5740','#ffce43','#37ec92'][i===488?j:2]):'#37554a';
                    c.fillRect(-15+j*45/n,-12,42/n,24);
                }
            }else if(i>=478&&i<=480){
                const seg=i===480?[63,6,91,79,102,109,125,7,127,111,119,124,57,94,121,113][d&15]:i===478?~d:d;
                [[0,-16,15,3],[15,-14,3,13],[15,1,3,13],[0,14,15,3],[-3,1,3,13],[-3,-14,3,13],[0,-1,15,3]].forEach((rect,j)=>{
                    c.fillStyle=valid&&(seg&(1<<j))?'#ff684d':'#483735';c.fillRect(...rect);
                });
            }else{
                c.fillStyle='#ffdc78';
                label(valid?([481,482].includes(i)?String.fromCharCode(d&255):d):'–',7,0,13);
            }
        }else label(symbol,0,0,symbol.length>3?9:12);
        if(bits&&Number.isFinite(bits[inputs.length])&&outputs.length)label(bits[inputs.length],0,h-8,10);
    }else if(i<=7){
        line('M-56 0H-32l5 -12 10 24 11 -24 11 24 11 -24 11 24 5 -12H56');
        if(i===2)line('M-25 23L23 -23M11 -21L23 -23L21 -11');
        if(i===3){line('M0 42V14M-6 21L0 14L6 21');label('W',13,29);}
        if(i>=5)label(i===7?'LDR':i===5?'NTC':'PTC',0,-25);
    }else if(i<=11){
        line('M-56 0H-6M-6 -20V20M6 -20V20M6 0H56');
        if(i===9)label('+',-20,-16);
        if(i===10)line('M-25 23L23 -23M11 -21L23 -23L21 -11');
    }else if(i<=13){
        line('M-56 0H-36q0 -26 18 0q0 -26 18 0q0 -26 18 0q0 -26 18 0H56');
        if(i===13)line('M-25 18L23 -23M11 -21L23 -23L21 -11');
    }else if(i<=17){
        line('M-52 -26H-16q22 0 0 13q22 0 0 13q22 0 0 13q22 0 0 13H-52M52 -26H16q-22 0 0 13q-22 0 0 13q-22 0 0 13q-22 0 0 13H52');
        if(i===16)line('M16 0H52');
    }else if(i===18){
        line('M-56 0H-15M-15 -18V18M15 -18V18M15 0H56');c.strokeRect(-8,-14,16,28);
    }else if(i<=37){
        if(lit){
            const color=({31:'#ff2525',32:'#00c94e',33:'#ffc400',34:'#226aff',35:'#fff5cd',37:'#943aaa'})[i];
            const brightness=Math.min(1,Math.sqrt(amps/.012));
            const glow=c.createRadialGradient(0,0,3,0,0,34+brightness*20);
            glow.addColorStop(0,'#fff');glow.addColorStop(.25,color);glow.addColorStop(.55,color+'99');glow.addColorStop(1,color+'00');
            c.save();c.globalAlpha*=.32+.68*brightness;c.fillStyle=glow;c.fillRect(-54,-54,108,108);c.restore();
            c.fillStyle=ink;
            label(i===37?'IR ON':(amps*1000).toFixed(2)+' mA',0,23,11);
        }
        line('M-56 0H-15V-16L14 0L-15 16V0M14 -16V16M14 0H56');
        label('A+',-41,-13);label('K−',41,-13);
        if(i===24||i===25)line('M5 -21L14 -16M14 16L23 21');
        if(i===26||i===27)line('M5 -10V-16H14M14 16H23V10');
        if(i===29)line('M20 -16V16');
        if(i>=31)line('M-5 -14l15 -15m-7 0h7v7M9 -12l15 -15m-7 0h7v7');
        if(i===30)line('M-5 -30l12 12m-6 0h6v-6M9 -30l12 12m-6 0h6v-6');
    }else if(i===38){
        line('M-56 0H-34L0 -34L34 0L0 34L-34 0M34 0H56M0 -43V-34M0 43V34');
        for(const x of [-17,17])for(const y of [-17,17]){
            c.save();c.translate(x,y);c.rotate((x===y?1:-1)*Math.PI/4);
            c.fill(new Path2D('M-7 7H7L0 -7Z'));line('M-7 -7H7');c.restore();
        }
        label('+',16,-34);label('−',16,34);label('~',-45,-13);label('~',45,-13);
    }else if(i>=39&&i<=53){
        line('M-55 0H-10M-10 -20V20M-10 -8L17 -27H49M-10 8L17 27H49');
        line(row.name.includes('PNP')?'M-2 23L-6 11L7 11':'M4 27L16 26L12 15');
        label('B',-40,-13);label('C',39,-14);label('E',39,14);
    }else if(i>=54&&i<=69){
        line('M50 0H30V-20H-14M-50 0H-34V20H-14M-14 -24V-15M-14 -5V5M-14 15V24M-5 -23V23M-5 0H0V40M-34 0H-14');
        line(row.name.includes('PMOS')?'M-21 -5L-31 0L-21 5':'M-27 -5L-17 0L-27 5');
        label('D',42,-15);label('S',-42,15);label('G',13,26);
    }else if(i>=73&&i<=88){
        line('M-56 -13H-26V-32L34 0L-26 32V-13M-56 13H-26M34 0H56');
        label('−',-15,-12);label('+',-15,12);label('OUT',42,-12,11);
    }else if([253,257,263,264,266].includes(i)){
        if(i===264)c.rotate(Math.PI);
        line('M-56 0H-6M-6 -10V10M6 -22V22M6 0H56');label('−',-29,-14);label('+',29,-14);
    }else if(i===258||i===261)line('M0 -29V0M-20 0H20M-13 8H13M-6 16H6');
    else if([259,260,262].includes(i)){line('M0 29V-6M-15 -6H15');label(row.name,0,-19);}
    else if([459,463,464,465,475].includes(i)){
        line('M-56 0H-23M23 0H56');circle(-19,0,4);circle(19,0,4);
        line(part?.state?.state==='closed'?'M-15 0H15':'M-15 -2L15 -21');
    }else if(i===460){
        line('M-56 0H-19M19 -24H56M19 24H56');
        line(part?.state?.state==='closed'?'M-19 0L19 24':'M-19 0L19 -24');
    }else if(i===461){
        line('M-56 -20H-19M19 -20H56M-56 20H-19M19 20H56');
        line(part?.state?.state==='closed'?'M-19 -20H19M-19 20H19':'M-19 -20L19 -36M-19 20L19 4');
    }else if([501,502,503,505,507,532,533,536].includes(i)){
        const mode=part?.state?.mode||({505:'A',507:'Ω',533:'A'})[i]||'V';
        const reading=result?.readings.get(part?.id);
        line('M-56 0H-36M36 0H56');label('+',-44,-13);label('−',44,-13);
        c.fillStyle='#133e34';c.fillRect(-36,-20,72,40);c.fillStyle='#ffd176';
        const value=reading===Infinity?'OL':reading==null?'—':Number(reading.toPrecision(4));
        if(result?.meterErrors?.has(part?.id)){
            label(mode,0,-7,13);
            label(({V:'PARALLEL',A:'SERIES','Ω':'ISOLATE'})[mode],0,8,11);
        }else if(i===502){
            c.beginPath();c.arc(0,12,28,-2.44,-.7);c.strokeStyle='#fdf5d1';c.stroke();
            const a=Number.isFinite(reading)?Math.atan(reading/(mode==='V'?5:mode==='A' ? .01:1000))*.55:0;
            c.beginPath();c.moveTo(0,12);c.lineTo(Math.sin(a)*28,12-Math.cos(a)*28);c.strokeStyle='#ff934a';c.stroke();
            label(value+' '+mode,0,14,10);
        }else{label(value,0,-6,14);label(mode,0,10,11);}
    }else{
        c.strokeRect(-46,-21,92,42);
        const caption=row.model&&!['Generic','Configurable'].includes(row.model)?row.model:
            row.name.split(/[ -]/).map(s=>s[0]).join('').toUpperCase();
        label(caption);
    }
    c.restore();
}
