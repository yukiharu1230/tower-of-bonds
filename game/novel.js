// Tower of Bonds: non-mutating, optional novel scene player.
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.TowerNovel=api;
})(globalThis,function(){
  'use strict';
  const END='__end', ID=/^[A-Za-z0-9_-]{1,80}$/;
  const IMAGE=/^assets\/[A-Za-z0-9_./-]+\.(png|jpg|jpeg|webp)$/i;
  const AUDIO=/^assets\/[A-Za-z0-9_./-]+\.(ogg|mp3|wav|m4a|aac|flac)$/i;
  function validAsset(path,kind='image'){
    return typeof path==='string'&&!path.includes('..')&&!path.includes('//')&&(kind==='audio'?AUDIO:IMAGE).test(path);
  }
  function targetIndex(steps,i,target){
    if(target===undefined||target===null||target==='')return i+1;
    if(target===END)return steps.length;
    const n=steps.findIndex(s=>s&&s.id===target);
    return n>i?n:i+1;
  }
  const txt=(v,max)=>typeof v==='string'?v.slice(0,max):'';
  const ms=(v,d)=>Number.isFinite(Number(v))?Math.max(0,Math.min(10000,Number(v))):d;
  let running=null;
  function play(steps,options={}){
    if(!Array.isArray(steps)||!steps.length||typeof document==='undefined')return Promise.resolve({skipped:false});
    if(running)return running;
    running=run(steps.slice(0,1000),options).finally(()=>{running=null});
    return running;
  }
  async function run(steps,options){
    const stage=options.stage||document.getElementById('stage')||document.body;
    const assetUrl=path=>options.assetPrefix==='../'?'../'+path:path;
    const create=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
    const overlay=create('section','tob-novel');overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label','ノベルシーン');overlay.tabIndex=-1;
    const bg=create('div','tob-novel-bg'),portraits=create('div','tob-novel-portraits'),fade=create('div','tob-novel-fade');
    const slots={};for(const p of ['left','center','right']){const e=create('img','tob-novel-portrait '+p);e.hidden=true;e.alt='';portraits.append(e);slots[p]=e;}
    const head=create('header','tob-novel-head'),title=create('span','',txt(options.title,100)||'EVENT');
    const logButton=create('button','tob-novel-small','ログ'),skip=create('button','tob-novel-small','スキップ');
    logButton.type=skip.type='button';head.append(title,logButton,skip);
    const box=create('div','tob-novel-box'),speaker=create('div','tob-novel-speaker'),body=create('div','tob-novel-text'),actions=create('div','tob-novel-actions');
    body.setAttribute('aria-live','polite');box.append(speaker,body,actions);box.hidden=true;box.addEventListener('click',e=>{if(!e.target.closest('button')&&logPanel.hidden&&actions.querySelector('.tob-novel-next'))unblock();});
    const logPanel=create('section','tob-novel-log'),logContent=create('div','tob-novel-log-content'),closeLog=create('button','tob-novel-small','閉じる');
    closeLog.type='button';logPanel.hidden=true;logPanel.append(create('h3','','バックログ'),logContent,closeLog);
    overlay.append(bg,portraits,fade,head,box,logPanel);
    const beforeFocus=document.activeElement;
    const inerted=[];for(const e of stage.children){if(e===overlay)continue;inerted.push([e,e.inert]);e.inert=true;}
    stage.append(overlay);overlay.focus();
    let stopped=false,pending=null,timer=null;const history=[],activeAudio=new Set();
    const audio=(channel,path)=>{if(!validAsset(path,'audio'))return;try{activeAudio.add(channel);Promise.resolve(options.playAudio?.(channel,path)).catch(()=>{});}catch{}};
    const stopAudio=channel=>{try{options.stopAudio?.(channel);}catch{}activeAudio.delete(channel);};
    function unblock(value){if(timer!==null){clearTimeout(timer);timer=null;}if(pending){const resolve=pending;pending=null;resolve(value);}}
    function pauseFor(duration){if(stopped)return Promise.resolve();return new Promise(resolve=>{pending=resolve;timer=setTimeout(()=>unblock(),duration)});}
    function waitInput(){if(stopped)return Promise.resolve();return new Promise(resolve=>{pending=resolve});}
    function stopScene(){stopped=true;unblock();}
    skip.onclick=stopScene;
    logButton.onclick=()=>{logContent.replaceChildren();for(const r of history){const line=create('p','');if(r.speaker)line.append(create('b','',r.speaker),document.createElement('：'));line.append(document.createTextNode(r.text));logContent.append(line);}if(!history.length)logContent.append(create('p','','まだ台詞がありません。'));logPanel.hidden=false;closeLog.focus();};
    closeLog.onclick=()=>{logPanel.hidden=true;(actions.querySelector('button')||logButton).focus();};
    function key(e){
      if(e.key==='Escape'&&!logPanel.hidden){e.preventDefault();closeLog.click();return;}
      if(e.key==='Tab'){
        const buttons=[...overlay.querySelectorAll('button:not([disabled])')].filter(x=>!x.closest('[hidden]')&& (logPanel.hidden||logPanel.contains(x)));
        if(buttons.length){const n=buttons.indexOf(document.activeElement);if(n===-1||(e.shiftKey&&n===0)||(!e.shiftKey&&n===buttons.length-1)){e.preventDefault();buttons[e.shiftKey?buttons.length-1:0].focus();}}
      }
      if((e.key==='Enter'||e.key===' ')&&logPanel.hidden&&document.activeElement===overlay&&actions.querySelector('.tob-novel-next')){e.preventDefault();actions.querySelector('.tob-novel-next').click();}
      e.stopPropagation();
    }
    overlay.addEventListener('keydown',key);
    function setBg(path){if(validAsset(path))bg.style.backgroundImage='url("'+assetUrl(path)+'")';else if(!path)bg.style.backgroundImage='none';}
    setBg(options.background);
    try{
      for(let i=0;i<steps.length&&!stopped;){
        const s=steps[i];let next=i+1;
        if(!s||typeof s!=='object'){i=next;continue;}
        switch(s.type){
          case 'background':setBg(s.image);break;
          case 'portrait':{const p=slots[s.position];if(p&&validAsset(s.image)){p.src=assetUrl(s.image);p.hidden=false;}
            break;}
          case 'portraitClear':if(s.position==='all'){Object.values(slots).forEach(p=>{p.hidden=true;p.removeAttribute('src')});}else if(slots[s.position]){slots[s.position].hidden=true;slots[s.position].removeAttribute('src');}break;
          case 'fade':{let duration=ms(s.ms,350);fade.style.transitionDuration=duration+'ms';fade.classList.toggle('black',s.mode==='out');await pauseFor(duration);break;}
          case 'wait':await pauseFor(ms(s.ms,500));break;
          case 'audio':if(['bgm','se','voice'].includes(s.channel)){if(s.action==='stop')stopAudio(s.channel);else audio(s.channel,s.asset);}break;
          case 'dialogue':{
            box.hidden=false;speaker.textContent=txt(s.speaker,100);body.textContent=txt(s.text,4000);history.push({speaker:speaker.textContent,text:body.textContent});
            actions.replaceChildren();const advance=create('button','tob-novel-next','次へ ▷');advance.type='button';advance.onclick=()=>unblock();actions.append(advance);advance.focus();
            stopAudio('voice');if(s.voice)audio('voice',s.voice);
            await waitInput();break;}
          case 'choice':{
            box.hidden=false;speaker.textContent='選択肢';body.textContent=txt(s.prompt,1000);history.push({speaker:'選択肢',text:body.textContent});
            actions.replaceChildren();const choices=Array.isArray(s.options)?s.options.slice(0,8).filter(x=>x&&typeof x.text==='string'&&x.text.trim()):[];
            if(!choices.length)break;
            choices.forEach((c,index)=>{const button=create('button','tob-novel-choice',txt(c.text,200));button.type='button';button.onclick=()=>unblock(index);actions.append(button);});
            actions.firstChild.focus();const result=await waitInput();if(Number.isInteger(result)&&choices[result]){history.push({speaker:'選択',text:txt(choices[result].text,200)});next=targetIndex(steps,i,choices[result].target);}break;}
          case 'jump':next=targetIndex(steps,i,s.target);break;
          case 'end':next=steps.length;break;
          default:break;
        }
        actions.replaceChildren();i=next;
      }
    }finally{
      unblock();for(const channel of [...activeAudio])stopAudio(channel);
      overlay.remove();for(const [e,val] of inerted)e.inert=val;
      if(beforeFocus?.isConnected)beforeFocus.focus();
    }
    return {skipped:stopped};
  }
  return {play,targetIndex,validAsset,END};
});
