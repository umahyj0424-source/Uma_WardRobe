'use strict';
window.WardrobePNG = (() => {
  const serif='Georgia,"Noto Serif CJK KR",Batang,serif';
  const sans='"Apple SD Gothic Neo","Malgun Gothic","Noto Sans CJK KR",sans-serif';
  const forest='#214632', ink='#273529', gold='#a58a50';
  async function loadImage(paths, source) {
    for (const path of paths) {
      const url=source(path);
      if (!url) continue;
      const picture=await new Promise(resolve=>{
        const img=new Image();
        let finished=false;
        const finish=value=>{if(finished)return;finished=true;clearTimeout(timeout);img.onload=null;img.onerror=null;resolve(value);};
        const timeout=setTimeout(()=>finish(null),6500);
        img.onload=()=>finish(img);img.onerror=()=>finish(null);img.src=url;
      });
      if (picture && picture.naturalWidth) {
        // Test readability on an isolated canvas before touching the export page.
        if (location.protocol === 'file:') {
          const probe=document.createElement('canvas');probe.width=probe.height=1;
          const ctx=probe.getContext('2d');ctx.drawImage(picture,0,0,1,1);
          try{ctx.getImageData(0,0,1,1);}catch{continue;}
        }
        return picture;
      }
    }
    return null;
  }
  function fitted(ctx,value,x,y,width,size,weight='500',family=sans) {
    ctx.font=weight+' '+size+'px '+family;
    while(size>11 && ctx.measureText(value).width>width)ctx.font=weight+' '+(--size)+'px '+family;
    ctx.fillText(value,x,y,width);
  }
  const isPending = i => ['provisional','unresolved'].includes(i.status);
  async function render({title,columns,groups,lookup,source,onProgress}) {
    await document.fonts.ready;
    const ids=[...new Set(groups.flatMap(g=>g.picks))];
    const pictures=new Map();
    let next=0;
    async function worker(){
      while(next<ids.length){const id=ids[next++];pictures.set(id,await loadImage(lookup(id).paths,source));onProgress(pictures.size,ids.length);}
    }
    await Promise.all(Array.from({length:Math.min(8,ids.length)},worker));
    const pad=34,gap=15,cardW=470,top=150,bottom=62;
    const width=2*pad+columns*cardW+(columns-1)*gap;
    const rows=[];
    let page=[],used=top+bottom;
    const pages=[];
    for(let i=0;i<groups.length;i+=columns){
      const batch=groups.slice(i,i+columns);
      const height=60+Math.max(...batch.map(g=>Math.max(1,Math.ceil(g.picks.length/3))))*170;
      rows.push({batch,height});
    }
    for(const row of rows){
      if(page.length && used+row.height+gap>4800){pages.push(page);page=[];used=top+bottom;}
      page.push(row);used+=row.height+gap;
    }
    if(page.length)pages.push(page);
    const files=[];
    for(const [pageIdx,set] of pages.entries()) {
      const height=top+bottom+set.reduce((s,r)=>s+r.height+gap,0);
      const can=document.createElement('canvas');can.width=width;can.height=height;
      const c=can.getContext('2d');c.fillStyle='#f6f3e6';c.fillRect(0,0,width,height);
      c.fillStyle=forest;c.fillRect(0,0,width,122);c.strokeStyle='#ae9768';c.strokeRect(8.5,8.5,width-17,105);
      c.fillStyle='#dec58e';c.font='600 16px '+serif;c.fillText('UMA WARDROBE',pad,39);
      c.fillStyle='#fff9e7';fitted(c,title,pad,77,width-pad*2,31,'600',serif);
      c.fillStyle='#d8dfce';c.font='14px '+sans;
      c.fillText('컨셉 '+groups.length+'개   ·   선택 의상 '+groups.reduce((n,g)=>n+g.picks.length,0)+'개',pad,103);
      let y=top;
      for(const {batch,height:rowH} of set){
        for(const [j,g] of batch.entries()){
          const x=pad+j*(cardW+gap);
          c.fillStyle='#fffdf5';c.fillRect(x,y,cardW,rowH);c.strokeStyle='#d1cbb4';c.strokeRect(x+.5,y+.5,cardW-1,rowH-1);
          c.fillStyle=Atelier.color(g.scope);c.fillRect(x,y,cardW,3);
          c.fillStyle=gold;c.font='italic 23px '+serif;c.fillText(String(g.rank).padStart(2,'0'),x+13,y+33);
          c.fillStyle=ink;fitted(c,g.name,x+52,y+33,cardW-122,22,'650');
          c.textAlign='right';c.font='13px '+sans;c.fillText(g.picks.length+' / '+g.limit,x+cardW-13,y+32);c.textAlign='left';
          if(!g.picks.length){c.fillStyle='#747b68';c.font='17px '+sans;c.textAlign='center';c.fillText('선택한 의상 없음',x+cardW/2,y+125);c.textAlign='left';}
          g.picks.forEach((id,k)=>{
            const item=lookup(id),pic=pictures.get(id),cell=(cardW-40)/3;
            const cx=x+12+(k%3)*(cell+8),cy=y+49+Math.floor(k/3)*170;
            c.fillStyle='#edf0e3';c.fillRect(cx,cy,cell,110);
            if(pic){const scale=Math.min(cell/pic.naturalWidth,110/pic.naturalHeight);
              const w=pic.naturalWidth*scale,h=pic.naturalHeight*scale;c.drawImage(pic,cx+(cell-w)/2,cy+(110-h)/2,w,h);}
            else {c.fillStyle='#66715d';c.font='14px '+sans;c.textAlign='center';c.fillText('이미지 없음',cx+cell/2,cy+60);c.textAlign='left';}
            c.fillStyle=forest;c.fillRect(cx,cy,25,20);c.fillStyle='#fffbe9';c.font='600 13px '+sans;c.fillText(String(k+1),cx+7,cy+15);
            c.fillStyle=ink;fitted(c,item.name,cx,cy+133,cell,17,'700');
            c.fillStyle='#606c58';fitted(c,item.theme+(isPending(item)?' · 미확정':''),cx,cy+153,cell,14);
          });
        }
        y+=rowH+gap;
      }
      c.fillStyle='#65715e';c.font='13px '+sans;c.fillText('우마무스메 프리티 더비 비공식 팬 프로젝트',pad,height-25);
      c.textAlign='right';c.fillText((pageIdx+1)+' / '+pages.length,width-pad,height-25);
      const blob=await new Promise((resolve,reject)=>can.toBlob(b=>b?resolve(b):reject(new Error('이미지 파일을 만들 수 없습니다.')),'image/png'));
      files.push({blob,name:'UMA_WARDROBE'+(pages.length>1?'_'+String(pageIdx+1).padStart(2,'0'):'')+'.png'});
      can.width=can.height=1;
    }
    return {files,missing:ids.filter(id=>!pictures.get(id))};
  }
  return {render,loadImage,fitted};
})();
