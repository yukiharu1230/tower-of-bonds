/* Transient visual feedback for actual battle events. No game rules, no generated audio. */
(function(root){'use strict';
let gen=0,layer=null,speed=1,button=null;
const SPEED_KEY='tower_battle_fx_speed_v1';
function mount(header){if(!header||button)return;try{speed=localStorage.getItem(SPEED_KEY)==='2'?2:1}catch{}
 button=document.createElement('button');button.type='button';button.id='battle-fx-speed';button.className='mini-btn fx-speed';button.title='戦闘演出の再生速度を変更（判定・行動順は変わりません）';
 function label(){button.textContent='演出 '+speed+'倍';button.setAttribute('aria-label','戦闘演出 '+speed+'倍。クリックで切替');button.setAttribute('aria-pressed',String(speed===2))}
 button.addEventListener('click',()=>{speed=speed===1?2:1;try{localStorage.setItem(SPEED_KEY,String(speed))}catch{}label()});label();header.insertBefore(button,header.querySelector('.turn-badge'))}

const reduced=()=>root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function clear(){gen++;layer?.parentElement?.style.removeProperty('--tob-fx-time');layer?.remove();layer=null;document.querySelectorAll('.fx-actor,.fx-hit-target,.fx-heal-target,.fx-guard-target,.fx-state-target').forEach(x=>x.classList.remove('fx-actor','fx-hit-target','fx-heal-target','fx-guard-target','fx-state-target'))}
const find=id=>id==='enemy'?document.getElementById('enemy-art'):[...document.querySelectorAll('#party .party-card[data-id]')].find(e=>e.dataset.id===id);
function point(stage,id){
 const target=find(id),s=stage.getBoundingClientRect();if(!target)return{x:s.width*.55,y:s.height*.33};
 const r=target.getBoundingClientRect(),enemy=id==='enemy',large=target.classList.contains('enemy-large');
 return{x:r.left-s.left+r.width*(enemy?.5:.69),y:Math.max(s.height*.12,Math.min(s.height*.86,r.top-s.top+r.height*(enemy?(large?.42:.76):.40)))}
}
function add(cls,p,text){
 if(!layer)return null;
 const e=document.createElement('div');e.className=cls;e.style.left=p.x+'px';e.style.top=p.y+'px';if(text!==undefined)e.textContent=text;layer.append(e);return e
}
function animateClass(id,cls){
 const target=find(id);if(!target)return;
 target.classList.remove(cls);void target.offsetWidth;target.classList.add(cls)
}
function draw(stage,event,i,actor){
 const p=point(stage,event.target),enemy=event.target==='enemy',kind=event.type,spread=i%2===0?0:1;
 if(kind==='cast'){const r=stage.getBoundingClientRect();add('fx-skill-name',{x:r.width*.55,y:r.height*.12},event.label);animateClass(event.target,'fx-actor');return}
 let word='',tone='',mark='',anim='';
 switch(kind){
  case 'damage': word=String(event.amount);tone=event.critical?'critical':enemy?'hit':'hurt';mark=event.source==='ダメージ'?(event.critical?'critical':enemy?'slash':'enemy-strike'):'pulse';anim='fx-hit-target';break;
  case 'zero': word='0';tone='neutral';mark='guard';anim='fx-guard-target';break;
  case 'miss': word='MISS';tone='neutral';break;
  case 'heal': word='+'+event.amount; tone='heal';mark='heal';anim='fx-heal-target';break;
  case 'revive':word='復活 +' +event.amount;tone='heal';mark='heal';anim='fx-heal-target';break;
  case 'guard':word='GUARD';tone='guard';mark='guard';anim='fx-guard-target';break;
  case 'barrier':word=event.label||'BARRIER';tone='guard';mark='guard';anim='fx-guard-target';break;
  case 'status':case 'control':word=event.label||'状態異常';tone='status';mark='pulse';anim='fx-state-target';break;
  case 'resist':word='RESIST';tone='neutral';mark='guard';break;
  case 'buff':word=event.label||'強化';tone='buff';mark='heal';anim='fx-heal-target';break;
  case 'debuff':word=event.label||'弱体';tone='status';mark='pulse';anim='fx-state-target';break;
  case 'cleanse':word=event.label||'解除';tone='buff';mark='guard';anim='fx-heal-target';break;
  case 'charge':word=event.label||'力をためる';tone='charge';mark='charge';anim='fx-state-target';break;
  case 'stand':word='踏みとどまった';tone='guard';break;
  case 'ko':word='戦闘不能';tone='neutral';break;
  default:return;
 }
 if(mark&&!reduced())add('fx-mark fx-'+mark,p);
 if(anim&&!reduced())animateClass(event.target,anim);
 const offset=(spread?(enemy?-.035:.018):0)*stage.getBoundingClientRect().width;
 const pop=add('fx-word fx-'+tone,{x:p.x+offset,y:p.y+(spread?18:-8)},word);
 if(pop&&event.critical){const small=document.createElement('span');small.className='fx-extra';small.textContent='CRITICAL';pop.prepend(small)}
 else if(pop&&event.guard&&event.type==='damage'){const small=document.createElement('span');small.className='fx-extra';small.textContent='GUARD';pop.prepend(small)}
}
// Classify only a real win, using the battle's HP before the between-floor recovery.
function victoryPresentation(b,practiceOnly=false){
 if(practiceOnly||!b||b.run?.practice||b.run?.lab||b.ended!=='win'||b.enemy?.hp!==0||!Array.isArray(b.party)||!b.party.length)return null;
 const party=b.party;
 if(!party.every(p=>Number.isFinite(p.hp)&&Number.isFinite(p.maxHP)&&p.maxHP>0&&p.hp>=0&&p.hp<=p.maxHP))return null;
 const alive=party.filter(p=>p.hp>0);
 if(!alive.length)return null;
 const hp=party.reduce((n,p)=>n+p.hp,0),max=party.reduce((n,p)=>n+p.maxHP,0);
 const narrow=hp*5<=max||(alive.length===1&&alive[0].hp*4<=alive[0].maxHP);
 const final=b.floor?.floor===100;
 return final?'final':narrow?'narrow':null;
}
function drawVictory(stage,kind){
 const p=point(stage,'enemy'),r=stage.getBoundingClientRect();
 if(!reduced())add('fx-victory-mark fx-victory-'+kind,p);
 const node=add('fx-victory-callout fx-victory-'+kind,{x:r.width*.55,y:r.height*.26});
 if(!node)return;
 const title=document.createElement('strong'),sub=document.createElement('span');
 title.textContent=kind==='final'?'FINAL BLOW':'CLUTCH VICTORY';
 sub.textContent=kind==='final'?'最終決着':'僅差の勝利';
 node.append(title,sub);
}
function presentResult(title,b,practiceOnly=false){
 if(!title)return;
 document.getElementById('victory-ribbon')?.remove();
 const kind=victoryPresentation(b,practiceOnly);if(!kind)return;
 const node=document.createElement('div');node.id='victory-ribbon';node.className='victory-ribbon '+kind;
 node.style.setProperty('--tob-victory-time',String(1/speed));
 const en=document.createElement('strong'),ja=document.createElement('span');
 en.textContent=kind==='final'?'TOWER CONQUERED':'CLUTCH VICTORY';
 ja.textContent=kind==='final'?'百階の頂に到達':'僅差の勝利';
 node.append(en,ja);title.after(node);
}
async function play(stage,cue){
 clear();const current=gen;if(!stage)return;
 layer=document.createElement('div');layer.id='battle-fx';layer.setAttribute('aria-hidden','true');const rate=speed;stage.style.setProperty('--tob-fx-time',String(1/rate));stage.append(layer);
 const events=Array.isArray(cue.events)?cue.events:[],list=events.slice(0,36),slow=!reduced();if(slow&&!list.some(e=>e.type==='control'))animateClass(cue.actorId,'fx-actor');
 let next=slow?60:15,latest=0,seq=0,groups=new Map(),scheduled=[];
 for(const e of list){
  if(e.type==='cast'){scheduled.push({e,at:0,i:seq++});next=Math.max(next,slow?110:15);continue}
  let at=next;
  if(e.group&&groups.has(e.group))at=groups.get(e.group);
  else{if(e.group)groups.set(e.group,at);next+=slow?(e.type==='ko'?60:115):18}
  latest=Math.max(latest,at);scheduled.push({e,at,i:seq++});
 }
 // Fast resolutions still have one visible beat, long multi-effects don't hold the game indefinitely.
 const duration=slow?Math.max(520,Math.min(1400,latest+500)):Math.max(120,Math.min(300,latest+100));
 for(const {e,at,i} of scheduled){
  const delay=Math.min(at,Math.max(0,duration-(slow?440:75)));
  setTimeout(()=>{if(gen===current){draw(stage,e,i,cue.actorId);try{cue.onEvent?.(e)}catch{}}},delay/rate)
 }
 // Start on the last actual enemy damage cue, not a guessed future hit. The
 // presentation fits the existing duration: no extra delay or modified timer.
 if(cue.victory==='final'||cue.victory==='narrow'){
  const hurt=scheduled.filter(({e})=>e.type==='damage'&&e.target==='enemy'&&e.actual>0).at(-1);
  if(hurt){
   const delay=Math.min(hurt.at,Math.max(0,duration-(slow?440:75)));
   setTimeout(()=>{if(gen===current)drawVictory(stage,cue.victory)},delay/rate)
  }
 }
 await new Promise(resolve=>setTimeout(resolve,duration/rate));
 if(gen===current)clear()
}
// Read-only projection of the next enemy turn using the runtime's schedule.
function enemyIntent(b,T){if(!b||b.ended)return null;const a=b.enemy,turn=a.turns+(b.active===a?0:1);if(turn<=0)return null;
 const boss=b.floor.pattern==='boss',next=T.nextEnemySkill(b),charge=boss&&turn%4===3&&(!T.eff(a,'silence')||a.silenceProtected);
 if(!next&&!charge)return null;
 if(!a.controlProtected&&(T.eff(a,'seal')||T.eff(a,'sleep')))return {label:'次の敵行動',name:T.eff(a,'seal')?'行動封じ中':'眠り中',note:'現在の状態では技が発動しません。',blocked:true};
 const danger=boss&&turn%4===0,details=charge?'その次の敵行動は全体攻撃の予定。':danger?'味方全体が対象。現在の予定です。':(next?.effects?.some(e=>e.target==='all')?'全体対象の技を含みます。':'現在の予定です。');
 return {label:danger?'大技予兆 ／ 次の敵行動':charge?'予兆 ／ 次の敵行動':'次の敵行動予定',name:charge?'力をためる':next.name,note:details,danger};}
function renderWarning(node,b,T){const info=enemyIntent(b,T);node.hidden=!info;node.replaceChildren();node.dataset.danger=String(!!info?.danger);node.dataset.blocked=String(!!info?.blocked);
 if(info){const title=document.createElement('strong'),name=document.createElement('span'),note=document.createElement('small');title.textContent=info.label;name.textContent=info.name;note.textContent=info.note;node.append(title,name,note);}}
root.TowerBattleFX={play,clear,mount,enemyIntent,renderWarning,victoryPresentation,presentResult,getSpeed:()=>speed};
})(globalThis);
