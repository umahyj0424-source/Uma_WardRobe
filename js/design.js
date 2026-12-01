'use strict';
window.Atelier = (() => {
  const paths = {
    cup:'M6 3h12v7a6 6 0 0 1-12 0zM6 5H2v2a5 5 0 0 0 5 5m11-7h4v2a5 5 0 0 1-5 5M12 16v4m-5 1h10',
    laurel:'M11 21C5 20 2 14 3 7m10 14c6-1 9-7 8-14M4 14c-3-1-3-4-3-4 3 0 4 3 3 4zm2 4c-3 0-5-2-5-2 3-1 5 0 5 2zm3 2c-2 1-5 0-5 0 2-2 4-2 5 0zM3 10c-1-2 0-5 1-6 1 3 0 5-1 6zm2 5c0-2 2-4 3-4 0 2-1 4-3 4zm15-1c3-1 3-4 3-4-3 0-4 3-3 4zm-2 4c3 0 5-2 5-2-3-1-5 0-5 2zm-3 2c2 1 5 0 5 0-2-2-4-2-5 0zm6-10c1-2 0-5-1-6-1 3 0 5 1 6zm-2 5c0-2-2-4-3-4 0 2 1 4 3 4z',
    chart:'M3 3v18h18M7 16v-4m5 4V7m5 9v-6',
    crown:'m2 7 5 4 5-7 5 7 5-4-3 12H5zM6 16h12',zoom:'M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M6 10h8m-4-4v8',
    hanger:'M10 6.5a2.2 2.2 0 1 1 3 2c-1 .5-1 1-1 2l9 5.7c.9.6.5 1.8-.5 1.8h-17c-1 0-1.4-1.2-.5-1.8l9-5.7',
    book:'M3 5h6c1 0 2 .6 3 1.5C13 5.6 14 5 15 5h6v14h-6c-1 0-2 .4-3 1-1-.6-2-1-3-1H3z M12 7v13',
    download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',reset:'M4 10a8 8 0 1 1 1 8M4 4v6h6',plus:'M12 5v14M5 12h14',
    left:'m14 5-7 7 7 7',right:'m10 5 7 7-7 7',up:'m5 15 7-7 7 7',down:'m5 9 7 7 7-7',
    sliders:'M3 7h5m4 0h9M3 17h10m4 0h4M8 4h4v6H8zM13 14h4v6h-4z',search:'M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
    info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6m0-10v.5',check:'m4 12 5 5L20 6',x:'m6 6 12 12M18 6 6 18',
    medal:'M17 9A5 5 0 1 1 7 9a5 5 0 1 1 10 0M8 13 6 21l5-3 1 2 2-3 4 3-2-7',
    grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    save:'M20 12v7H4V4h12M8 11l3 3 9-10',tag:'M3 4h9l9 9-8 8-10-10zM7 8h.05',
    star:'m12 2 2.6 6.5 7 1-5.2 4.9 1.4 7-5.8-3.4-5.8 3.4 1.3-7L2.4 9.5l7-1z'
  };
  function icon(key) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" focusable="false" aria-hidden="true"><path d="'+(paths[key] || '')+'"/></svg>';
  }
  function hero(){
    const canvas=document.getElementById('atelier');
    const ctx=canvas.getContext('2d');
    const w=780,h=250;canvas.width=w*2;canvas.height=h*2;ctx.scale(2,2);
    function stroke(d,color,width=1,dash=[]) {
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke(new Path2D(d));
    }
    const pale='#e5cc91', dim='#92aa83';
    // Tailoring grid, register marks and a pair of wire hangers, drawn in brass ink.
    for(let x=140;x<w;x+=38)stroke('M'+x+' 0v250','rgba(181,199,162,.105)');
    for(let y=10;y<h;y+=38)stroke('M120 '+y+'H780','rgba(181,199,162,.105)');
    for(const [x,y] of [[221,56],[644,198],[494,30],[317,224],[732,104]]){
      stroke('M'+(x-6)+' '+y+'h12M'+x+' '+(y-6)+'v12',dim,1);
    }
    ctx.save();ctx.translate(142,10);ctx.rotate(-.115);
    const hook='M300 62c-4-17 13-26 25-19 13 8 10 21-2 28-8 5-10 8-10 17v5';
    const body='M313 93c-12 7-22 8-30 10l-97 51c-11 6-8 14 4 14h243c12 0 15-9 5-15l-95-50c-8-2-20-4-30-10z';
    stroke(hook,pale,2.7);stroke(body,pale,2.6);stroke('M197 160l91-47c8-4 17-6 25-10 9 4 18 7 27 10l91 47z',dim,1);
    ctx.restore();
    ctx.save();ctx.translate(239,30);ctx.rotate(.125);stroke(hook,'#b7a16a',1.6);stroke(body,'#b7a16a',1.8);ctx.restore();
    stroke('M196 202q95-58 228 0t291-17',dim,1,[4,6]);
    stroke('M207 211q92-53 216-1t291-16','#879877',.7);
    for(let j=0;j<5;j++){const x=646+j*16,y=33+j%2*15;stroke('M'+x+' '+(y-3)+'v6m-3-3h6',pale,1);}
  }
  const escape = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const colors = {'일반 승부복':'#396848','사복':'#9e755e','핼러윈':'#ad612e','여름':'#437f8b','웨딩':'#a66577','크리스마스':'#9a4544','새해':'#967236','무도회':'#67638a','밸런타인':'#a8566d','축제':'#656f93','애니 콜라보':'#6a7895','봄 감사제':'#ad634c','서머 워크':'#54847f','가을':'#96704a'};
  return {icon,hero,escape,color: name=>colors[name] || '#637854'};
})();
