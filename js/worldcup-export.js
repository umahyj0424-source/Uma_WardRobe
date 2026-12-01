'use strict';
globalThis.CupPNG=(()=>{
  const {loadImage,fitted}=WardrobePNG;
  const green='#153e31',cream='#f8f5e8',gold='#b99c60',ink='#253d30';
  const sans='"Apple SD Gothic Neo","Malgun Gothic","Noto Sans CJK KR",sans-serif';
  const serif='Georgia,"Noto Serif CJK KR",Batang,serif';
  function words(c,text,x,y,width,step,size=19){
    c.font=size+'px '+sans;let line='';
    for(const word of text.split(/\s+/)){const next=line?line+' '+word:word;if(c.measureText(next).width>width&&line){c.fillText(line,x,y);y+=step;line=word;}else line=next;}
    if(line)c.fillText(line,x,y);return y+step;
  }
  function badge(c,x,y,r,color){
    c.fillStyle=color;c.beginPath();c.moveTo(x-r,y-r*.5);c.lineTo(x-r*.43,y);c.lineTo(x,y-r*.8);c.lineTo(x+r*.43,y);c.lineTo(x+r,y-r*.5);c.lineTo(x+r*.76,y+r*.5);c.lineTo(x-r*.76,y+r*.5);c.closePath();c.fill();
  }
  async function render(kind,record,report,lookup,source){
    await document.fonts.ready;
    const {run,play}=record,ids=kind==='podium'?play.result:[play.result[0]];
    const pics=new Map(await Promise.all(ids.map(async id=>[id,await loadImage(lookup(id).paths,source)])));
    const W=1024,outer=40,gap=12,extraRows=Math.ceil((ids.length-3)/4);
    const H=kind==='podium'?660+extraRows*229:report.casual?1010:1080+report.themes.length*35;
    const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
    const c=canvas.getContext('2d');
    const fill=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
    function text(value,x,y,size=18,color=ink,max=944,weight='500',font=sans){c.fillStyle=color;fitted(c,String(value),x,y,max,size,weight,font);}
    function photo(id,x,y,w,h){
      fill(x,y,w,h,'#e9edde');const img=pics.get(id);
      if(!img){text('이미지 없음',x+12,y+h/2,18);return;}
      const s=Math.min(w/img.naturalWidth,h/img.naturalHeight);
      c.drawImage(img,x+(w-img.naturalWidth*s)/2,y+(h-img.naturalHeight*s)/2,img.naturalWidth*s,img.naturalHeight*s);
    }
    fill(0,0,W,H,cream);fill(0,0,W,178,green);
    c.strokeStyle=gold;c.strokeRect(12.5,12.5,W-25,153);
    text('UMA WARDROBE  /  THE GRAND FASHION CUP',outer,52,21,'#dfc78f',850,'600',serif);
    text(kind==='podium'?'나의 옷드컵  TOP '+run.top:'나의 취향 리포트',outer,108,44,'#fff8df',W-130,'650',serif);
    text((run.division==='casual'?'사복':'옷갈')+' 부문  ·  '+(run.mode==='four'?'4지선다':'클래식 1 대 1')+'  ·  '+run.entrants.length+'벌  ·  '+play.log.length+'회 선택  ·  '+new Date(run.finished).toLocaleDateString('ko-KR'),outer,148,19,'#dde5d3');
    badge(c,940,85,30,gold);
    if(kind==='podium'){
      const podium=[{i:1,x:40,y:251,w:270,h:219},{i:0,x:322,y:203,w:380,h:267},{i:2,x:714,y:251,w:270,h:219}];
      for(const {i,x,y,w,h} of podium){
        const id=ids[i],look=lookup(id),metal=['#a78b44','#7e8d8a','#aa795a'][i];
        fill(x,y,w,h+100,metal);photo(id,x+4,y+4,w-8,h-4);text((i+1)+'위',x+12,y+h+26,18,'white');
        text(look.name,x+12,y+h+58,28,'#fffdf2',w-24,'700');text(look.theme,x+12,y+h+86,18,'#fffdf2',w-24);
        if(!i)badge(c,x+w-28,y+24,15,metal);
      }
      ids.slice(3).forEach((id,i)=>{
        const cw=(W-2*outer-3*gap)/4,x=outer+(i%4)*(cw+gap),y=598+Math.floor(i/4)*229;
        photo(id,x,y,cw,145);fill(x,y,41,27,green);text((i+4)+'위',x+5,y+19,15,'white');
        text(lookup(id).name,x+3,y+174,21,ink,cw-6,'650');text(lookup(id).theme,x+3,y+198,16,'#626c5f',cw-6);
      });
    }else{
      const id=ids[0],look=lookup(id);photo(id,42,210,222,237);text('우승  ·  '+look.name,42,478,22,ink,250,'700');
      text(report.title,290,266,36,green,675,'700',serif);c.fillStyle=ink;words(c,report.summary,290,318,665,34,21);
      text('참가 '+report.entries+'벌   /   상위권 '+report.places+'벌   /   직접 선택 '+report.choices+'회',290,425,18);
      const confidence=report.casual?'스타일 태그 미집계':(report.themes.filter(report.reliable).length+' / '+report.themes.length+'개 테마가 표본 기준 충족');
      text('분석 근거  ·  '+confidence,42,534,21);
      text('예선 '+report.phase.qual.games+'회   ·   순위 결정 '+report.phase.rank.games+'회   ·   선택 일관성 '+(report.repeat?CupReport.pct(report.agree,report.repeat)+' ('+report.repeat+'쌍 재비교)':'재비교 없음'),42,573,19);
      text('상위권에서 자주 본 캐릭터',42,640,24,green,940,'700');
      const chars=[...report.characters].sort((a,b)=>b.places-a.places||b.won-a.won).slice(0,3);
      chars.forEach((r,i)=>{const sample=report.outfits.find(x=>lookup(x.key).cid===r.key);
        text((i+1)+'. '+lookup(sample.key).name+'  ·  '+r.won+'회 선택',42+i*310,691,19,ink,295);});
      if(report.casual){text('의상별 직접 비교 승률',42,762,24,green,900,'700');report.outfits.slice(0,4).forEach((r,i)=>text(lookup(r.key).name+'   '+CupReport.pct(r.wins,r.duels)+'  ('+r.wins+'/'+r.duels+')',42,807+i*34,18));}
      else{
        text('취향 다양성  ·  '+CupReport.pct(report.entropy,1),42,749,22);
        text('테마별 보정 선택률과 TOP 구성',42,820,29,green,940,'700',serif);
        text('테마',42,875,18);text('무작위 기대 대비',355,875,18);text('TOP 점유율',695,875,18);text('참가 비중',870,875,18);
        report.themes.forEach((r,i)=>{const y=916+i*35;
          text(r.key+(report.reliable(r)?'':' *'),42,y,18,ink,300);
          fill(355,y-15,150,12,'#e4e7d9');fill(355,y-15,Math.min(1,CupReport.lift(r)/3)*150,12,'#70906e');
          text(CupReport.lift(r).toFixed(2)+'×',523,y,18);text(CupReport.pct(r.places,report.places),695,y,18);text(CupReport.pct(r.entries,report.entries),870,y,18);
        });
        text('* 표본 부족  ·  보정 선택률 = 실제 선택 / 각 노출의 무작위 선택 확률 합계',42,H-83,17);
      }
    }
    c.strokeStyle='#c7be99';c.beginPath();c.moveTo(40,H-49);c.lineTo(W-40,H-49);c.stroke();
    text('당신의 취향에 왕관을.     |     우마무스메 프리티 더비 비공식 팬 프로젝트',40,H-22,15,'#697360');
    const blob=await new Promise((ok,fail)=>canvas.toBlob(v=>v?ok(v):fail(Error('PNG 생성 실패')),'image/png'));
    canvas.width=canvas.height=1;
    return {blob,missing:ids.filter(id=>!pics.get(id)),name:'UMA_'+(kind==='podium'?'FashionCup':'TasteReport')+'_'+run.id.slice(0,8)+'.png'};
  }
  return {render};
})();
