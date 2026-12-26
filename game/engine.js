/* Tower of Bonds - battle runtime and shared registration rules. */
(function(root,factory){const rules=typeof module!=='undefined'?require('./rules'):root.TowerRules;const es=typeof module!=='undefined'?require('./enemy-skills'):root.TowerEnemySkills;const api=factory(rules,es);if(typeof module!=='undefined')module.exports=api;else root.Tower=api})(globalThis,(R,ES)=>{
'use strict';
const VERSION='0.10.37',clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),statusNames={...R.statuses,...R.effectNames,atk:'攻撃',def:'防御',spd:'素早さ'},STATUS=Object.keys(R.statuses);
const BUFFS=new Set(['buff','damageUp','reduction','critUp','accuracyUp','reflect','regen','taunt','prevention','barrier']);
const NEGATIVE=new Set(['debuff']);
const who=a=>a.data.name;
const scaled=(c,level)=>{const n=level-1;return {hp:c.hp+Math.floor(n*(3+(c.hp-30)*.08)),atk:c.atk+Math.floor(n*(.8+(c.atk-10)*.08)),def:c.def+Math.floor(n*(.5+(c.def-5)*.04)),spd:c.spd+Math.floor(n*(.35+(c.spd-10)*.08))}};
// These observations never affect battle rules or submitted result data.
const contributionFields=['damage','heal','support','control','revive'];
function freshContributions(run,complete){return {version:1,complete,entries:run.party.map(p=>({id:p.id,damage:0,heal:0,support:0,control:0,revive:0}))}}
function validContributions(run){const c=run.contributions;return c?.version===1&&typeof c.complete==='boolean'&&Array.isArray(c.entries)&&c.entries.length===run.party.length&&c.entries.every((v,i)=>v&&v.id===run.party[i].id&&contributionFields.every(k=>Number.isSafeInteger(v[k])&&v[k]>=0))}
function ensureContributions(run){if(!run.lab&&!run.practice&&!validContributions(run))run.contributions=freshContributions(run,false)}
function contributionSnapshot(run){if(!run||run.lab||run.practice||!validContributions(run))return null;return {version:1,complete:run.contributions.complete,entries:run.contributions.entries.map(v=>({id:v.id,...Object.fromEntries(contributionFields.map(k=>[k,v[k]]))}))}}
// Single HP changes and longest completed battle attempt, independent of challenge scoring.
function freshHighlights(complete){return {version:1,complete,damage:null,heal:null,toughest:null}}
function validHighlights(run){
 const h=run.highlights,positive=n=>Number.isSafeInteger(n)&&n>0,floor=f=>positive(f)&&f<=100;
 const event=v=>v===null||(v&&run.party.some(p=>p.id===v.id)&&positive(v.amount)&&floor(v.floor));
 const attempt=v=>v===null||(v&&floor(v.floor)&&positive(v.rounds)&&['win','loss'].includes(v.outcome));
 return h?.version===1&&typeof h.complete==='boolean'&&event(h.damage)&&event(h.heal)&&attempt(h.toughest)
}
function ensureHighlights(run){if(!run.lab&&!run.practice&&!validHighlights(run))run.highlights=freshHighlights(false)}
function highlightSnapshot(run){
 if(!run||run.lab||run.practice||!validHighlights(run))return null;
 const h=run.highlights,event=v=>v===null?null:{id:v.id,amount:v.amount,floor:v.floor},a=h.toughest;
 return {version:1,complete:h.complete,damage:event(h.damage),heal:event(h.heal),toughest:a===null?null:{floor:a.floor,rounds:a.rounds,outcome:a.outcome}}
}
function recordHighlights(b){
 if(!b||b.run.lab||b.run.practice||!['win','loss'].includes(b.ended)||b.highlightsRecorded)return;
 b.highlightsRecorded=true;ensureHighlights(b.run);
 const h=b.run.highlights,floor=b.floor.floor,rounds=b.round;
 if(Number.isSafeInteger(rounds)&&rounds>0&&Number.isSafeInteger(floor)&&floor>0&&floor<=100&&(!h.toughest||rounds>h.toughest.rounds))h.toughest={floor,rounds,outcome:b.ended};
}
function credit(b,sourceId,kind,n=1){if(!sourceId||sourceId==='enemy'||b.run.lab||b.run.practice||!Number.isSafeInteger(n)||n<=0||!contributionFields.includes(kind))return;const row=b.run.contributions?.entries?.find(x=>x.id===sourceId);if(row){row[kind]=Math.min(Number.MAX_SAFE_INTEGER,row[kind]+n);const h=b.run.highlights,floor=b.floor.floor;if(h&&(kind==='damage'||kind==='heal')&&Number.isInteger(floor)&&floor>0&&floor<=100&&(!h[kind]||n>h[kind].amount))h[kind]={id:sourceId,amount:n,floor}}}
function createRun(ids,chars,mode){if(!R.validateParty(ids,chars,mode))throw Error('編成が無効です');const run={version:VERSION,...(mode==='unbound'?{mode}:{}),floor:1,cleared:0,totalTurns:0,party:ids.map(id=>({id,hp:scaled(chars.find(x=>x.id===id),1).hp,turns:0,ready:{},lastStandUsed:false,reviveUsed:false}))};run.contributions=freshContributions(run,true);run.highlights=freshHighlights(true);return run}
function createBattle(run,chars,floors,rng=Math.random){const f=floors[run.floor-1];if(!f)throw Error('Invalid floor');ensureContributions(run);ensureHighlights(run);const level=run.floor;return {run,floor:f,round:1,rng,party:run.party.map(p=>{const data=chars.find(x=>x.id===p.id);const stats=scaled(data,level);return {...p,ready:{...p.ready},data,level,stats,hp:Math.min(p.hp,stats.hp),maxHP:stats.hp,effects:[],guard:false,lastStandUsed:!!p.lastStandUsed,reviveUsed:!!p.reviveUsed,controlProtected:false}}),enemy:{id:'enemy',data:f,hp:f.hp,maxHP:f.hp,stats:{atk:f.atk,def:f.defense,spd:f.spd},effects:[],guard:false,turns:0,ready:{},level,lastStandUsed:false,reviveUsed:false,controlProtected:false},order:[],active:null,log:[f.name+' が現れた！'],ended:null,effectSeq:0,fx:[]}}
const alive=b=>b.party.filter(p=>p.hp>0);
function log(b,msg){b.log.push(msg);if(b.log.length>40)b.log.shift()}
// Transient read-only presentation events. Never part of the persistent run and never used for rules.
function fx(b,type,target,detail={}){if(!Array.isArray(b.fx))b.fx=[];b.fx.push({type,target:target?.id??null,...detail});if(b.fx.length>80)b.fx.shift()}
function drainFx(b){const events=b.fx||[];b.fx=[];return events}
function eff(a,type,stat){return a.effects.find(x=>x.type===type&&(stat===undefined||x.stat===stat))}
const passive=(a,type,kind)=> (a.data.passives||[]).filter(p=>p.type===type&&(kind===undefined||p.kind===kind)).reduce((s,p)=>s+(p.value??1),0);
const remove=(a,e)=>{const i=a.effects.indexOf(e);if(i>=0)a.effects.splice(i,1)};
function put(a,e){let old=a.effects.find(x=>x.type===e.type&&x.stat===e.stat&&(x.type!=='prevention'||x.kind===e.kind));if(old){if((old.value||0)>(e.value||0)&&old.remaining>0)return false;if((old.value||0)===(e.value||0))e.remaining=Math.max(old.remaining,e.remaining);remove(a,old)}a.effects.push({...e,appliedAt:a.turns});return true}
function stat(a,k){let debuff=eff(a,'debuff',k)?.value||0;if(a.id==='enemy'&&a.data.boss&&k==='atk')debuff=Math.min(30,debuff);return Math.max(1,Math.floor(a.stats[k]*(1+((eff(a,'buff',k)?.value||0)-debuff)/100)))}
function bonus(a,type,passType=type){return (eff(a,type)?.value||0)+passive(a,passType)}
function resistance(a,kind){return clamp((a.id==='enemy'?(a.data.resists?.[kind]||0):0)+passive(a,'resist',kind),-100,100)}
const chance=(base,resist)=>clamp(base*(1-resist/100),0,100);
function damageRaw(atk,def){return def>=atk*3?0:Math.max(1,Math.floor(atk-def))}
function takeDamage(b,target,amount,{direct=false,attacker=null,source='ダメージ',ignoreBarrier=false,critical=false,group=null,contributorId=null}={}){
 let n=Math.max(0,Math.floor(amount));if(target.hp<=0||n<=0)return 0;
 const barrier=eff(target,'barrier');if(barrier&&!ignoreBarrier){remove(target,barrier);log(b,who(target)+' のバリアがダメージを防いだ！');fx(b,'barrier',target,{group});return 0}
 const before=target.hp;target.hp=Math.max(0,target.hp-n);let stood=false;
 if(target.hp===0&&!target.lastStandUsed&&passive(target,'lastStand')){target.lastStandUsed=true;target.hp=1;stood=true;log(b,who(target)+' は踏みとどまった！')}
 const actual=before-target.hp;if(target.id==='enemy')credit(b,contributorId,'damage',actual);log(b,who(target)+' に '+n+' '+source+'！');fx(b,'damage',target,{amount:n,actual,critical,guard:target.guard,source,group});if(stood)fx(b,'stand',target);
 if(actual>0&&eff(target,'sleep')){remove(target,eff(target,'sleep'));log(b,who(target)+' は目を覚ました！')}
 if(target.hp<=0){log(b,who(target)+' は戦闘不能！');fx(b,'ko',target);target.guard=false;target.effects=[]}
 // Reflect uses actual HP lost, cannot reflect a reflection or revive a dead target.
 if(direct&&attacker&&attacker!==target&&attacker.hp>0&&actual>0){const reflect=eff(target,'reflect'); // retain captured effect on lethal hit below via caller
  const rate=reflect?.value||0;if(rate)takeDamage(b,attacker,Math.floor(actual*rate/100),{source:'反射ダメージ',contributorId:reflect?.contributorId});}
 return actual
}
function hit(b,a,t,power=100,pierce=0,group=null,contributorId=a!==t?a.id:null){
 if(a.hp<=0||t.hp<=0)return 0;let accuracy=clamp(100+bonus(a,'accuracyUp','accuracy')-(eff(a,'blind')?30:0),0,100);
 if(b.rng()*100>=accuracy){log(b,who(a)+' の攻撃は外れた！');fx(b,'miss',t,{group});return 0}
 const atk=stat(a,'atk')*power/100*(eff(a,'burn')?.8:1),def=stat(t,'def')*(1-clamp(pierce+passive(a,'pierce'),0,80)/100);
 let d=damageRaw(atk,def);
 const atkBuffMult=stat(a,'atk')/Math.max(1,a.stats.atk), dmgMult=Math.min(1+bonus(a,'damageUp')/100,2/atkBuffMult);
 const reduction=clamp(1-(1-clamp(bonus(t,'reduction'),0,80)/100)*(t.guard?.5:1),0,.8);
 d=Math.floor(d*Math.max(0,dmgMult)*(1-reduction));if(d===0&&damageRaw(atk,def)>0)d=1;
 let critical=false;if(d>0&&b.rng()*100<clamp(5+bonus(a,'critUp','crit'),0,50)){critical=true;d=Math.floor(d*1.5);log(b,'クリティカル！')}
 const reflectEffect=eff(t,'reflect'),reflect=reflectEffect?.value||0, actual=takeDamage(b,t,d,{critical,group,contributorId});if(d===0)fx(b,'zero',t,{group});
 if(reflect&&actual&&a.hp>0&&a!==t)takeDamage(b,a,Math.floor(actual*reflect/100),{source:'反射ダメージ',contributorId:reflectEffect?.contributorId});
 return actual
}
function healAmount(b,t,n,contributorId=null){if(t.hp<=0)return 0;let v=Math.max(0,Math.floor(n*(1+passive(t,'healBonus')/100)*(eff(t,'curse')?.5:1)));let actual=Math.min(t.maxHP-t.hp,v);t.hp+=actual;if(t.id!=='enemy')credit(b,contributorId,'heal',actual);log(b,who(t)+' のHPが '+actual+' 回復！');fx(b,'heal',t,{amount:actual});return actual}
function heal(b,t,percent,contributorId=null){return healAmount(b,t,Math.max(1,Math.floor(t.maxHP*percent/100)),contributorId)}
function prevention(t,kind){let e=t.effects.find(x=>x.type==='prevention'&&x.kind===kind)||t.effects.find(x=>x.type==='prevention'&&x.kind==='all');if(e){remove(t,e);return true}return false}
function applyStatus(b,t,type,value,duration,base=50,sourceAtk=null,contributorId=null){
 if(t.hp<=0||!STATUS.includes(type))return false;let resist=resistance(t,type),p=chance(base,resist);
 if(b.rng()*100>=p){log(b,who(t)+' は'+R.statuses[type]+'に抵抗した。');fx(b,'resist',t,{label:R.statuses[type]});return false}
 if(prevention(t,type)){log(b,who(t)+' は予防で'+R.statuses[type]+'を防いだ！');fx(b,'barrier',t,{label:R.statuses[type]+'予防'});return false}
 if(resist<0&&t.id!=='enemy'&&(-resist>=100||b.rng()*100<-resist))duration++;
 const applied=put(t,{type,value,remaining:duration,tickCap:sourceAtk??Infinity,contributorId});if(applied&&t.id==='enemy')credit(b,contributorId,'control');log(b,who(t)+' は'+R.statuses[type]+'状態！');fx(b,'status',t,{label:R.statuses[type],kind:type});return true
}
function check(b){if(!alive(b).length)b.ended='loss';else if(b.enemy.hp<=0)b.ended='win';return b.ended}
function orderRound(b){b.order=[...alive(b),b.enemy].filter(a=>a.hp>0).sort((a,c)=>stat(c,'spd')-stat(a,'spd')||(a.id==='enemy'?1:c.id==='enemy'?-1:b.party.indexOf(a)-b.party.indexOf(c)));return b.order}
function tick(b,a){if(a.hp<=0)return;for(const e of [...a.effects]){if(!a.effects.includes(e)||e.appliedAt===a.turns||a.hp<=0)continue;if(e.type==='poison'||e.type==='burn'){const n=Math.min(e.tickCap??Infinity,Math.max(1,Math.floor(a.maxHP*e.value/100)));takeDamage(b,a,n,{source:R.statuses[e.type]+'ダメージ',ignoreBarrier:false,contributorId:e.contributorId})}else if(e.type==='regen')heal(b,a,e.value,e.contributorId);e.remaining--;if(e.remaining<=0){remove(a,e);log(b,who(a)+' の'+(statusNames[e.type]||e.type)+'が切れた。')}}check(b)}
function start(b){orderRound(b);advance(b);return b}
function advance(b){if(check(b))return;if(!b.order.length){b.round++;orderRound(b)}let a=b.order.shift();if(!a||a.hp<=0)return advance(b);b.active=a;a.turns++;a.guard=false;return a}
function finishAction(b,normal=true){if(b.ended)return;const a=b.active;if(a.id==='enemy'&&normal&&a.controlProtected)a.controlProtected=false;tick(b,a);if(!b.ended)advance(b)}
function control(b,a){
 if(a.id==='enemy'&&a.controlProtected){if(['seal','sleep','paralysis','confusion'].some(k=>eff(a,k)))log(b,who(a)+' は連続行動封じに抵抗した。');return false}
 let kind=null;if(eff(a,'seal'))kind='seal';else if(eff(a,'sleep'))kind='sleep';else if(eff(a,'paralysis')&&b.rng()<.5)kind='paralysis';else if(eff(a,'confusion')&&b.rng()<.5)kind='confusion';
 if(!kind)return false;
 fx(b,'control',a,{label:statusNames[kind]||kind,kind});
 if(kind==='confusion'){log(b,who(a)+' は混乱して自分を攻撃した！');hit(b,a,a,100,0,null,eff(a,'confusion')?.contributorId??null)}
 else{log(b,who(a)+' は'+(statusNames[kind]||kind)+'で動けない！');if(kind==='seal')remove(a,eff(a,'seal'))}
 if(a.id==='enemy')a.controlProtected=true;check(b);finishAction(b,false);return true
}
function ctRemaining(a,s){const v=Object.hasOwn(a.ready,s.id)?a.ready[s.id]:0;return Math.max(0,(Number.isSafeInteger(v)?v:0)-a.turns)}
function ownedSkill(b,s){return b.active?.data.skills?.find(x=>x.id===s?.id)}
function targetCandidates(b,s){s=ownedSkill(b,s);if(!s)return [];const rev=s.effects.some(e=>e.type==='revive');return b.party.filter(p=>rev?p.hp<=0:p.hp>0)}
function skillUnavailable(b,s){const a=b.active;if(!a||a.id==='enemy'||a.hp<=0||b.ended)return '使用不可';s=ownedSkill(b,s);if(!s)return '未所持';if(eff(a,'silence'))return '沈黙';if(ctRemaining(a,s)>0)return '残り '+ctRemaining(a,s);if(s.effects.some(e=>e.type==='revive')&&a.reviveUsed)return '区間の使用済み';if(s.effects.some(e=>e.target==='ally')&&!targetCandidates(b,s).length)return '対象なし';return ''}
const canSkill=(b,s)=>!skillUnavailable(b,s);
function clearEffects(b,t,predicate,all){let list=t.effects.filter(predicate);if(!all)list=list.slice(0,1);for(const x of list)remove(t,x);log(b,list.length?who(t)+' の効果を '+list.length+' 件解除！':'解除する効果がない。');if(list.length)fx(b,'cleanse',t);return list.length}
function castEffect(b,a,t,e){
 if(e.type==='revive'){if(t.hp>0||a.reviveUsed)return; a.reviveUsed=true;t.hp=Math.max(1,Math.floor(t.maxHP*e.value/100));t.effects=[];t.guard=false;log(b,who(t)+' が復活！ HP '+t.hp);fx(b,'revive',t,{amount:t.hp});if(t.id!=='enemy')credit(b,a.id,'revive');return}
 if(t.hp<=0)return;
 if(t.id==='enemy'&&t.data.boss&&e.type==='debuff'&&e.stat==='atk'&&e.value>30){log(b,who(t)+' は強い攻撃低下に抵抗し、30％低下に抑えた。');e={...e,value:30};}
 switch(e.type){
 case'heal':heal(b,t,e.value,a.id);break;
 case'cleanse':{const n=clearEffects(b,t,x=>STATUS.includes(x.type)&&(e.kind==='all'||e.kind===x.type),true);if(t.id!=='enemy')credit(b,a.id,'support',n);break;}
 case'weakCleanse':{const n=clearEffects(b,t,x=>NEGATIVE.has(x.type),e.kind==='all');if(t.id!=='enemy')credit(b,a.id,'support',n);break;}
 case'dispel':{const n=clearEffects(b,t,x=>BUFFS.has(x.type)&&!x.unremovable,e.kind==='all');if(t.id==='enemy')credit(b,a.id,'control',n);break;}
 case'shorten':{let n=0;for(const x of [...t.effects])if(BUFFS.has(x.type)&&!x.unremovable){x.remaining-=e.duration;n++;if(x.remaining<=0)remove(t,x)}log(b,who(t)+' の強化 '+n+' 件を '+e.duration+'T短縮！');if(n)fx(b,'cleanse',t,{label:'強化短縮'});if(t.id==='enemy')credit(b,a.id,'control',n);break}
 case'status':applyStatus(b,t,e.kind,e.value??1,e.duration,e.chance,stat(a,'atk'),a.id);break;
 case'seal':if(t.id==='enemy'&&t.controlProtected){log(b,who(t)+' は連続行動封じに抵抗した。');fx(b,'resist',t,{label:'行動封じ'})}else{const applied=put(t,{type:'seal',remaining:1,value:1,contributorId:a.id});if(applied&&t.id==='enemy')credit(b,a.id,'control');log(b,who(t)+' の次の行動を封じた！');fx(b,'status',t,{label:'行動封じ',kind:'seal'})}break;
 default:if(BUFFS.has(e.type)||NEGATIVE.has(e.type)){if(put(t,{type:e.type,stat:e.stat,kind:e.kind,value:e.value??1,remaining:e.duration,order:++b.effectSeq,contributorId:a.id})){if(BUFFS.has(e.type)&&t.id!=='enemy')credit(b,a.id,'support');if(NEGATIVE.has(e.type)&&t.id==='enemy')credit(b,a.id,'control');log(b,who(t)+' に '+(R.effectNames[e.type]||e.type)+'！');fx(b,NEGATIVE.has(e.type)?'debuff':'buff',t,{label:e.stat?R.statNames[e.stat]+(e.type==='debuff'?'低下':'上昇'):R.effectNames[e.type]||e.type})}else log(b,who(t)+' にはより強い効果がかかっている。')}
 }}
function useSkill(b,s,targetId){
 const a=b.active;s=ownedSkill(b,s);if(!s||!canSkill(b,s))return false;const selected=b.party.find(p=>p.id===targetId);if(s.effects.some(e=>e.target==='ally')&&!targetCandidates(b,s).includes(selected))return false;if(control(b,a))return true;
 Object.defineProperty(a.ready,s.id,{value:a.turns+s.ct+1,writable:true,enumerable:true,configurable:true});log(b,who(a)+' の '+s.name+'！');fx(b,'cast',a,{label:s.name,skillId:s.id});
 const pierce=s.effects.find(e=>e.type==='pierce')?.value||0,drain=s.effects.find(e=>e.type==='drain')?.value||0;
 // Revive first so a heal effect in the same skill can heal the just-revived ally.
 const effects=[...s.effects].sort((x,y)=>(y.type==='revive'?1:0)-(x.type==='revive'?1:0));
 for(const e of effects){if(a.hp<=0)break;if(e.type==='pierce'||e.type==='drain')continue;
 if(e.type==='attack'||e.type==='multi'){let actual=0;const count=e.type==='multi'?e.count:1;for(let i=0;i<count&&a.hp>0&&b.enemy.hp>0;i++)actual+=hit(b,a,b.enemy,e.value,pierce);if(drain&&a.hp>0)healAmount(b,a,Math.floor(actual*drain/100),a.id);}
 else{let targets=e.target==='enemy'?[b.enemy]:e.target==='all'?alive(b):e.target==='ally'?[selected]:[a];for(const t of targets)castEffect(b,a,t,e)}}
 check(b);finishAction(b);return true
}
function action(b,kind){const a=b.active;if(!a||a.id==='enemy'||b.ended||!['attack','defend'].includes(kind))return false;if(control(b,a))return true;if(kind==='attack'){log(b,who(a)+' の攻撃！');let actual=hit(b,a,b.enemy);if(a.hp>0&&passive(a,'normalDrain')>0)healAmount(b,a,Math.floor(actual*passive(a,'normalDrain')/100),a.id)}else{a.guard=true;log(b,who(a)+' は防御した。');fx(b,'guard',a)}check(b);finishAction(b);return true}
function scheduledEnemySkill(b,turn=b.enemy.turns){if(b.floor.pattern==='boss'&&[0,3].includes(turn%4))return null;return ES.skillsFor(b.floor).find(s=>turn>=s.first&&(turn-s.first)%s.every===0&&(!s.hpBelow||b.enemy.hp/b.enemy.maxHP*100<=s.hpBelow))||null}
function useEnemySkill(b,a,skill,target,live){log(b,who(a)+' の '+skill.name+'！');fx(b,'cast',a,{label:skill.name});for(const e of skill.effects){if(a.hp<=0||!alive(b).length)break;const selected=e.target==='self'?[a]:e.target==='all'?live:[target];for(const t of selected){if(a.hp<=0||t.hp<=0)continue;if(e.type==='attack')hit(b,a,t,e.value,0,e.target==='all'?'aoe':null);else castEffect(b,a,t,e)}}}
function salvoExtra(b){return Math.max(0,ES.salvoSlots(b.floor)-b.party.length)}
function nextEnemySkill(b){if(b.ended)return null;const turn=b.enemy.turns+(b.active===b.enemy?0:1);if(turn<=0||(eff(b.enemy,'silence')&&!(b.floor.boss&&b.enemy.silenceProtected)))return null;if(b.floor.pattern==='boss'&&turn%4===0)return {name:salvoExtra(b)?'全体攻撃＋追撃 '+salvoExtra(b)+'回':'全体攻撃'};return scheduledEnemySkill(b,turn)}
function enemyAction(b){const a=b.active;if(!a||a.id!=='enemy'||b.ended)return false;if(control(b,a))return true;
 const live=alive(b),taunting=live.filter(t=>eff(t,'taunt')).sort((x,y)=>(eff(y,'taunt').order||0)-(eff(x,'taunt').order||0));const target=taunting[0]||live[Math.min(live.length-1,Math.floor(b.rng()*live.length))];
 const pattern=b.floor.pattern,turn=a.turns,hasSilence=!!eff(a,'silence'),bossSkill=pattern==='boss'&&(turn%4===0||turn%4===3||!!scheduledEnemySkill(b,turn)||(turn%4===2&&!!b.floor.special));
 const silenced=hasSilence&&!(bossSkill&&a.silenceProtected);
 if(bossSkill){if(silenced){a.silenceProtected=true;log(b,who(a)+' は沈黙で技を封じられた。');}else{if(hasSilence)log(b,who(a)+' は連続する沈黙に抵抗した！');a.silenceProtected=false;}}
 function ail(kind){if(target.hp<=0)return;if(kind==='seal'){if(b.rng()<.5){put(target,{type:'seal',remaining:1,value:1});fx(b,'status',target,{label:'行動封じ',kind:'seal'})}return}if(STATUS.includes(kind)){const duration=['sleep','silence','paralysis','confusion'].includes(kind)?1:2;applyStatus(b,target,kind,kind==='poison'?4:kind==='burn'?3:1,duration,50,stat(a,'atk'))}}
 if(!silenced&&pattern==='boss'&&turn%4===0){const extra=salvoExtra(b);log(b,who(a)+' の大技！ 全体攻撃！');fx(b,'cast',a,{label:'全体攻撃',group:'aoe'});for(const p of [...live])if(a.hp>0)hit(b,a,p,b.floor.bossAoe||75,0,'aoe');
 // Each empty *formation* lane receives a follow-up; KO'd occupied lanes do not add any.
 // This preserves the entire original three-member combat curve, even after a KO.
 for(let i=0;i<extra&&a.hp>0&&alive(b).length;i++){const t=target.hp>0?target:alive(b)[0];log(b,who(a)+' の空き枠への追撃！');fx(b,'cast',a,{label:'追撃',group:'salvo'+i});hit(b,a,t,Math.floor((b.floor.bossAoe||75)*ES.salvoPower(b.floor)/100),0,'salvo'+i)}}
 else if(!silenced&&pattern==='boss'&&turn%4===3){log(b,who(a)+' は力をためている……次の行動は全体攻撃'+(salvoExtra(b)?'＋追撃 '+salvoExtra(b)+'回':'')+'！');fx(b,'charge',a,{label:'力をためる'})}
 else if(!silenced&&scheduledEnemySkill(b,turn)){useEnemySkill(b,a,scheduledEnemySkill(b,turn),target,live)}
 else if(!silenced&&pattern==='boss'&&turn%4===2&&b.floor.special){log(b,who(a)+' の固有技！');fx(b,'cast',a,{label:'固有技'});hit(b,a,target,110);ail(b.floor.special)}
 else if(!silenced&&pattern==='heavy'&&turn%3===0){log(b,who(a)+' の強打！');fx(b,'cast',a,{label:'強打'});hit(b,a,target,150)}
 else if(pattern==='guard'&&turn%3===2){a.guard=true;log(b,who(a)+' は防御を固めた！');fx(b,'guard',a)}
 else if(!silenced&&pattern==='heal'&&turn%4===0&&a.hp<a.maxHP*.65){log(b,who(a)+' は回復した！');heal(b,a,10)}
 else if(!silenced&&pattern==='buff'&&turn%3===2){put(a,{type:'buff',stat:'atk',value:20,remaining:2});log(b,who(a)+' の攻撃力が上昇！');fx(b,'buff',a,{label:'攻撃上昇'})}
 else if(!silenced&&pattern==='reflect'&&turn%3===2){put(a,{type:'reflect',value:25,remaining:2});log(b,who(a)+' は反射を展開した！');fx(b,'buff',a,{label:'反射'})}
 else {log(b,who(a)+' の攻撃！');let actual=hit(b,a,target);if(!silenced&&target.hp>0&&actual>0&&turn%2===0){if(STATUS.includes(pattern))ail(pattern);if(pattern==='debuff'){put(target,{type:'debuff',stat:'atk',value:20,remaining:2});log(b,who(target)+' の攻撃力が低下！');fx(b,'debuff',target,{label:'攻撃低下'})}}}
 check(b);finishAction(b);return true
}

function win(b,chars){if(b.ended!=='win')throw Error('Battle not won');let run=b.run;if(run.cleared>=b.floor.floor)return run;run.cleared=b.floor.floor;run.totalTurns+=b.round;run.floor=b.floor.floor+1;run.version=VERSION;run.party=b.party.map(p=>({id:p.id,turns:p.turns,ready:{...p.ready},lastStandUsed:p.lastStandUsed,reviveUsed:p.reviveUsed,hp:p.hp<=0?0:Math.min(scaled(p.data,Math.min(run.floor,100)).hp,p.hp+scaled(p.data,Math.min(run.floor,100)).hp-p.maxHP)}));if(run.cleared%10===0)run.party=run.party.map(p=>({...p,hp:scaled(chars.find(x=>x.id===p.id),Math.min(run.floor,100)).hp,ready:{},turns:0,lastStandUsed:false,reviveUsed:false}));return run}
return {...R,VERSION,statusNames,scaled,drainFx,createRun,createBattle,contributionSnapshot,highlightSnapshot,recordHighlights,start,advance,alive,stat,damageRaw,action,playerSkill:useSkill,canSkill,skillUnavailable,ctRemaining,enemyAction,win,eff,resistance,chance,targetCandidates,passive,scheduledEnemySkill,nextEnemySkill,salvoExtra,describe:R.describe,describePassive:R.describePassive}
});
