/* Local-only cast PNG composition. Only the confirmed character portrait and
   public-facing game attributes are drawn; no applicant or voice data is used. */
(function(root){'use strict';
 const R=root.TowerRules,MEDIA=root.TowerSubmissionMedia;
 const TAG='#チェインクエストタワー';
 const W=1280,M=44,FONT='"Yu Gothic UI",Meiryo,"Noto Sans CJK JP",sans-serif';
 const textFont=(size,weight=500)=>weight+' '+size+'px '+FONT;
 const font=(g,size,weight=500)=>{g.font=textFont(size,weight);g.textBaseline='alphabetic'};
 const glyphs=s=>typeof Intl.Segmenter==='function'?[...new Intl.Segmenter('ja',{granularity:'grapheme'}).segment(s)].map(x=>x.segment):Array.from(s);
 const normalized=s=>String(s??'').replace(/[\r\n\t\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim();
 function lines(g,s,max,size,weight=500){font(g,size,weight);const result=[];let line='';for(const ch of glyphs(normalized(s))){if(line&&g.measureText(line+ch).width>max){result.push(line.trimEnd());line=ch===' '?'':ch}else line+=ch}if(line)result.push(line.trimEnd());return result.length?result:['']}
 function rect(g,x,y,w,h,fill,stroke){g.fillStyle=fill;g.fillRect(x,y,w,h);if(stroke){g.strokeStyle=stroke;g.lineWidth=1;g.strokeRect(x+.5,y+.5,w-1,h-1)}}
 function txt(g,x,y,s,size,color='#f2f4f7',weight=500){font(g,size,weight);g.fillStyle=color;g.fillText(s,x,y)}
 function lineText(g,x,y,ls,size,lineHeight,color,weight=500){ls.forEach((s,i)=>txt(g,x,y+i*lineHeight,s,size,color,weight))}
 function silver(g,x1,y1,x2,y2){const m=g.createLinearGradient(x1,y1,x2,y2);m.addColorStop(0,'#60758d');m.addColorStop(.24,'#f1f3f8');m.addColorStop(.58,'#98a8ba');m.addColorStop(1,'#536477');return m}
 function image(src){return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('立ち絵の読み込みに失敗しました。画像を再確定してください。'));im.src=src})}
 function snapshot(c){return {name:c.name,role:R.roleDisplay(c),rank:c.rank,hp:c.hp,atk:c.atk,def:c.def,spd:c.spd,portraitData:c.portraitData,skills:c.skills.map(s=>({name:s.name,ct:s.ct,effects:s.effects.map(e=>({...e}))})),passives:c.passives.map(p=>({...p}))}}
 function makeModel(c,g){
  const right=W-M-(M+716+34),col=(W-2*M-16)/2;
  const names=lines(g,c.name,right-18,36,700),role=lines(g,c.role,right-18,27);
  const headerHeight=Math.max(352,57+names.length*43+role.length*34+173);
  const skills=c.skills.map(s=>{const n=lines(g,s.name,col-122,27,700),effects=s.effects.map(e=>lines(g,R.describe(e),col-44,23));return {n,ct:s.ct,effects,h:28+n.length*34+effects.reduce((a,e)=>a+e.length*30+7,0)+14}});
  const passives=c.passives.map(p=>{const n=lines(g,R.describePassive(p),col-44,23);return {n,h:26+n.length*30}});
  const rows=(arr,minimum)=>{const result=[];for(let i=0;i<arr.length;i+=2)result.push({items:arr.slice(i,i+2),h:Math.max(minimum,...arr.slice(i,i+2).map(x=>x.h))});return result};
  const skillRows=rows(skills,90),passiveRows=rows(passives,60);
  const height=154+headerHeight+42+62+Math.max(54,skillRows.reduce((a,r)=>a+r.h+12,0))+24+62+Math.max(54,passiveRows.reduce((a,r)=>a+r.h+12,0))+86;
  if(height>12000)throw Error('紹介カードが長すぎます。スキルとパッシブの設定を確認してください。');
  return {right,col,names,role,headerHeight,skillRows,passiveRows,height};
 }
 async function render(c){
  // portraitData is a 960×480 image already confirmed by the editor; drawing
  // it in the same aspect ratio preserves the creator's precise position.
  const im=await image(c.portraitData);
  if(im.naturalWidth!==960||im.naturalHeight!==480)throw Error('立ち絵を再確定してください。');
  const canvas=document.createElement('canvas'),g=canvas.getContext('2d');const model=makeModel(c,g);
  canvas.width=W;canvas.height=model.height;const H=canvas.height;
  const bg=g.createLinearGradient(0,0,W,H);bg.addColorStop(0,'#101922');bg.addColorStop(.46,'#090e15');bg.addColorStop(1,'#202936');g.fillStyle=bg;g.fillRect(0,0,W,H);
  g.strokeStyle='#405064';g.globalAlpha=.23;g.lineWidth=1;
  for(let x=-H;x<W;x+=35){g.beginPath();g.moveTo(x,0);g.lineTo(x+H,H);g.stroke()}g.globalAlpha=1;
  rect(g,13,13,W-26,H-26,'#0c121a','#758698');g.strokeStyle=silver(g,0,0,W,H);g.lineWidth=3;g.strokeRect(24,24,W-48,H-48);
  // angular silver corner marks
  for(const [x,y,dx,dy] of [[24,24,1,1],[W-24,24,-1,1],[24,H-24,1,-1],[W-24,H-24,-1,-1]]){g.strokeStyle='#d8e4ef';g.lineWidth=6;g.beginPath();g.moveTo(x+dx*52,y);g.lineTo(x,y);g.lineTo(x,y+dy*52);g.stroke()}
  const gx=W-M;
  txt(g,M,75,'CHAINQUEST',26,'#d7e0ea',800);
  font(g,47,700);g.fillStyle=silver(g,M,88,550,135);g.fillText('Tower of Bonds',M,130);
  g.textAlign='right';txt(g,gx,79,'CAST PROFILE',22,'#a9bdd2',700);txt(g,gx,110,'キャラクター紹介',25,'#d6dce7',500);g.textAlign='left';
  rect(g,M,142,W-M*2,2,silver(g,M,142,gx,142));
  const y0=170,portraitW=716,portraitH=358,x2=M+portraitW+34;
  const art=g.createRadialGradient(M+portraitW*.5,y0+portraitH*.5,25,M+portraitW*.5,y0+portraitH*.5,440);art.addColorStop(0,'#344357');art.addColorStop(1,'#101722');
  rect(g,M,y0,portraitW,portraitH,art,'#8e9fb2');
  g.save();g.beginPath();g.rect(M+1,y0+1,portraitW-2,portraitH-2);g.clip();g.strokeStyle='#8da0b7';g.globalAlpha=.14;g.lineWidth=2;
  const cx=M+portraitW*.5,cy=y0+portraitH*.5;for(let r=128;r<=320;r+=36){g.beginPath();g.arc(cx,cy,r,0,Math.PI*2);g.stroke()}g.globalAlpha=1;
  g.drawImage(im,M,y0,portraitW,portraitH);g.restore();g.strokeStyle='#bdcad8';g.lineWidth=2;g.strokeRect(M,y0,portraitW,portraitH);
  rect(g,x2,y0,model.right,40,'#263545','#687c91');txt(g,x2+14,y0+28,'RANK  '+c.rank,24,'#f0f5fc',800);g.textAlign='right';txt(g,gx-12,y0+28,'COST  '+R.ranks[c.rank].cost,23,'#c3d2e3',700);g.textAlign='left';
  let nameY=y0+84;
  lineText(g,x2,nameY,model.names,36,43,'#f3f5fb',700);
  let roleY=nameY+(model.names.length-1)*43+39;lineText(g,x2,roleY,model.role,27,34,'#b4c6db');
  let statY=roleY+(model.role.length-1)*34+24;
  const statW=(model.right-10)/2;
  [['HP',c.hp],['攻撃',c.atk],['防御',c.def],['素早さ',c.spd]].forEach(([name,v],i)=>{const x=x2+i%2*(statW+10),y=statY+Math.floor(i/2)*55;rect(g,x,y,statW,46,'#17222e','#485a6d');txt(g,x+10,y+29,name,22,'#b9cadc');g.textAlign='right';txt(g,x+statW-13,y+33,String(v),29,'#fff',750);g.textAlign='left'});
  const bodyStart=Math.max(y0+portraitH,statY+101)+38;
  function heading(y,en,ja){txt(g,M,y,en,27,'#a9bfd5',800);txt(g,M+250,y,ja,25,'#edf1f6',600);rect(g,M,y+13,W-2*M,1,'#667789');return y+30}
  let y=heading(bodyStart,'ACTIVE SKILLS','手動スキル');
  if(!model.skillRows.length){txt(g,M+14,y+32,'なし',24,'#a3b3c7');y+=54}
  else for(const r of model.skillRows){r.items.forEach((s,i)=>{const x=M+i*(model.col+16);rect(g,x,y,model.col,r.h,'#121b26','#66788b');rect(g,x,y,3,r.h,'#a6bad0');const ty=y+35;lineText(g,x+18,ty,s.n,27,34,'#f0f3fa',700);rect(g,x+model.col-102,y+14,86,34,'#28394b','#8596a7');g.textAlign='center';txt(g,x+model.col-59,y+38,'CT '+s.ct,23,'#e7effa',700);g.textAlign='left';let ey=ty+(s.n.length-1)*34+35;for(const e of s.effects){lineText(g,x+20,ey,e,23,30,'#c1d1e4');ey+=e.length*30+7}});y+=r.h+12}
  y=heading(y+40,'PASSIVES','常時パッシブ');
  if(!model.passiveRows.length){txt(g,M+14,y+32,'なし',24,'#a3b3c7');y+=54}
  else for(const r of model.passiveRows){r.items.forEach((p,i)=>{const x=M+i*(model.col+16);rect(g,x,y,model.col,r.h,'#121b26','#536779');rect(g,x,y,3,r.h,'#7893b1');lineText(g,x+18,y+34,p.n,23,30,'#c9d7e7')});y+=r.h+12}
  // Footer never implies official selection.
  const footer=Math.max(y+18,H-74);rect(g,M,footer,W-2*M,1,'#74869a');txt(g,M,footer+38,'Chain Bell',27,'#dce5ee',700);g.textAlign='right';txt(g,gx,footer+38,TAG,24,'#a9bdd2',600);g.textAlign='left';
  return canvas;
 }
 let ui=null,lastPortrait,portraitError;
 function validate(c){
  if(!Array.isArray(c?.skills)||!Array.isArray(c?.passives))return ['データ形式を確認してください。'];
  const errors=R.characterErrors(c).slice();
  if(typeof c.name!=='string'||!c.name.trim()||c.name.length>60)errors.push('名前を1〜60文字で入力');
  if(typeof c.role!=='string'||!R.roleDisplay(c)||c.role.length>60)errors.push('役割を1〜60文字で入力');
  if(c.skills.some(s=>typeof s.name!=='string'||s.name.length>80))errors.push('技名は80文字以内');
  if(!c.portraitData)errors.push('立ち絵を読み込み、位置を確定');
  else {if(lastPortrait!==c.portraitData){lastPortrait=c.portraitData;portraitError='';try{MEDIA.portraitData(c.portraitData)}catch(e){portraitError=e.message}}if(portraitError)errors.push(portraitError)}
  return errors;
 }
 function dispose(state=ui){if(!state)return;if(state.url){URL.revokeObjectURL(state.url);state.url=null}state.img?.removeAttribute('src');state.img.hidden=true;state.save.hidden=true;state.sig=null;state.blob=null}
 function same(a,b){return !!a&&!!b&&a.portraitData===b.portraitData&&JSON.stringify({...a,portraitData:null})===JSON.stringify({...b,portraitData:null})}
 function update(c,{participant}={}){
  if(!participant||!ui||ui.character!==c)return;
  const errors=validate(c),snap=!errors.length?snapshot(c):null;
  if(ui.sig&&!same(ui.sig,snap))dispose(ui);
  ui.create.disabled=errors.length>0||ui.busy;
  ui.note.textContent=errors.length?'作成条件：'+errors.join(' ／ '):'作成できます。応募や提出は不要です。';
 }
 function mount(section,c,{status}={}){
  if(ui)dispose(ui);lastPortrait=undefined;portraitError='';
  const note=document.createElement('p');note.className='hint';
  const actions=document.createElement('div');actions.className='row';
  const create=document.createElement('button');create.type='button';create.className='primary';create.textContent='紹介カードを生成';
  const save=document.createElement('button');save.type='button';save.textContent='PNGを保存';save.hidden=true;
  const img=document.createElement('img');img.className='cast-card-preview';img.alt='キャスト紹介カードのプレビュー';img.hidden=true;img.style.cssText='display:block;width:100%;max-width:650px;height:auto;margin:12px auto 0;border:1px solid #69798a';
  const copyTag=document.createElement('button');copyTag.type='button';copyTag.textContent='X用タグをコピー';
  const tagInput=document.createElement('input');tagInput.readOnly=true;tagInput.value=TAG;tagInput.hidden=true;tagInput.setAttribute('aria-label','X用ハッシュタグ');
  copyTag.onclick=async()=>{try{await navigator.clipboard.writeText(TAG);status?.('ハッシュタグをコピーしました。投稿文に貼り付けてください。');return}catch{}
   tagInput.hidden=false;tagInput.focus();tagInput.select();let copied=false;try{copied=document.execCommand('copy')}catch{}status?.(copied?'ハッシュタグをコピーしました。':'選択したハッシュタグをCtrl+Cでコピーしてください。');
  };
  actions.append(create,save,copyTag);section.append(note,actions,tagInput,img);
  const state=ui={character:c,note,create,save,img,url:null,sig:null,blob:null,busy:false};
  create.onclick=async()=>{
   const errors=validate(c);if(errors.length){status?.(errors.join(' ／ '),true);return}
   const snap=snapshot(c);dispose(state);state.busy=true;update(c,{participant:true});
   try{
    const canvas=await render(snap);const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('画像の生成に失敗しました。')),'image/png'));
    if(ui!==state||!section.isConnected||!same(snap,snapshot(c)))return;
    state.blob=blob;state.sig=snap;state.url=URL.createObjectURL(blob);img.src=state.url;img.hidden=false;save.hidden=false;status?.('紹介カードを作成しました。PNGを保存できます。')
   }catch(e){status?.(e.message,true)}
   finally{state.busy=false;if(ui===state)update(c,{participant:true})}
  };
  save.onclick=()=>{
   if(!state.blob||!same(state.sig,snapshot(c)))return;
   const a=document.createElement('a');a.href=state.url;a.download='Tower-of-Bonds_'+normalized(c.name).replace(/[\\/:*?"<>|]+/g,'_')+'_CAST.png';document.body.append(a);a.click();a.remove();status?.('紹介カードを保存しました。SNSへの投稿はご自身で行ってください。');
  };
  update(c,{participant:true});
 }
 root.TowerCastCard={mount,update,render,validate};
})(globalThis);
