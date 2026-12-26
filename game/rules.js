/* Shared combat-effect catalogue and cost formula, prototype v0.2. */
(function(root,factory){const api=factory();if(typeof module!=='undefined')module.exports=api;else root.TowerRules=api})(globalThis,()=>{
const ranks={D:{points:10,cost:1},C:{points:20,cost:2},B:{points:30,cost:3},A:{points:40,cost:4},S:{points:60,cost:6}},CAP=9;
const statuses={poison:'毒',burn:'火傷',blind:'暗闇',silence:'沈黙',curse:'呪い',paralysis:'麻痺',confusion:'混乱',sleep:'眠り'};
const statNames={hp:'HP',atk:'攻撃',def:'防御',spd:'素早さ'};
const effectNames={heal:'HP回復',regen:'継続回復',attack:'攻撃',multi:'連撃',pierce:'防御貫通',drain:'吸血',buff:'能力上昇',debuff:'能力低下',damageUp:'与ダメージ増加',reduction:'被ダメージ軽減',critUp:'クリティカル率上昇',accuracyUp:'命中率上昇',reflect:'反射',taunt:'挑発',cleanse:'状態異常解除',weakCleanse:'弱体解除',dispel:'強化解除',shorten:'強化短縮',prevention:'状態異常予防',barrier:'バリア',revive:'蘇生',seal:'行動封じ',status:'状態異常付与',controlGuard:'行動封じ耐性'};
const passiveNames={resist:'耐性',crit:'クリティカル率',accuracy:'命中率',damageUp:'与ダメージ増加',reduction:'被ダメージ軽減',pierce:'防御貫通',healBonus:'被回復量増加',normalDrain:'通常攻撃吸血',lastStand:'踏みとどまり'};
const range=(a,b,step=1)=>Array.from({length:Math.floor((b-a)/step)+1},(_,i)=>a+i*step), dur=range(1,3), allies=['self','ally','all'],st=['atk','def','spd'],allStatus=['all',...Object.keys(statuses)];
const schema={
 attack:{targets:['enemy'],values:range(100,250,25)},
 multi:{targets:['enemy'],values:range(50,80,10),counts:[2,3]},
 pierce:{targets:['enemy'],values:range(10,50,10)},drain:{targets:['self'],values:range(10,50,10)},
 heal:{targets:allies,values:range(10,50,10)},regen:{targets:allies,values:[5,10,15],durations:dur},
 buff:{targets:allies,values:range(10,50,10),durations:dur,stats:st},debuff:{targets:['enemy'],values:range(10,50,10),durations:dur,stats:st},
 damageUp:{targets:allies,values:[10,20,30],durations:dur},reduction:{targets:allies,values:range(10,50,10),durations:dur},
 critUp:{targets:allies,values:[10,20,30],durations:dur},accuracyUp:{targets:allies,values:[10,20,30],durations:dur},
 reflect:{targets:allies,values:range(10,50,10),durations:dur},taunt:{targets:['self'],durations:dur},
 cleanse:{targets:allies,kinds:allStatus},weakCleanse:{targets:allies,kinds:['one','all']},dispel:{targets:['enemy'],kinds:['one','all']},shorten:{targets:['enemy'],durations:[1,2]},
 prevention:{targets:allies,kinds:allStatus,durations:dur},barrier:{targets:['self','ally'],durations:[1,2]},revive:{targets:['ally'],values:[10,20,30],minCT:6},seal:{targets:['enemy'],minCT:5},
 status:{targets:['enemy'],kinds:Object.keys(statuses),chances:[25,50,75,100],durations:dur}
};
const passiveSchema={resist:{values:[-100,-65,-30,30,65,100],kinds:Object.keys(statuses)},crit:{values:[5,10,15]},accuracy:{values:[5,10,15]},damageUp:{values:[5,10,15]},reduction:{values:[5,10,15]},pierce:{values:[10,20,30]},healBonus:{values:[10,20,30]},normalDrain:{values:[10,20,30]},lastStand:{}};
const has=(arr,v)=>Array.isArray(arr)&&arr.includes(v), safeId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(id)&&!Object.hasOwn(Object.prototype,id), CTfactor=n=>n===1?1.5:n===2?1.25:n===3?1:n<=5?.9:n<=7?.75:.6;
function validateEffect(e){const f=schema[e?.type];if(!e||!Object.hasOwn(schema,e.type)||!has(f.targets,e.target))return false;
 const fields=new Set(['type','target']);for(const [k,prop] of [['values','value'],['durations','duration'],['counts','count'],['stats','stat'],['kinds','kind'],['chances','chance']])if(f[k])fields.add(prop);if(e.type==='status')fields.add('value');if(Object.keys(e).some(k=>!fields.has(k)))return false;
 for(const [k,prop] of [['values','value'],['durations','duration'],['counts','count'],['stats','stat'],['kinds','kind'],['chances','chance']])if(f[k]&&!has(f[k],e[prop]))return false;
 if(e.type==='status'){let d=['silence','paralysis','confusion','sleep'].includes(e.kind)?2:3;if(e.duration>d)return false;if(e.kind==='poison'&&!has([2,4,6],e.value))return false;if(e.kind==='burn'&&!has([2,4],e.value))return false;if(!['poison','burn'].includes(e.kind)&&e.value!==undefined&&e.value!==1)return false;}
 return true;}
function skillErrors(s){let errors=[];if(!s||!safeId(s.id)||typeof s.name!=='string'||!s.name.trim()||!Number.isInteger(s.ct)||s.ct<1||s.ct>10)return ['CTまたはスキル情報が無効'];if(!Array.isArray(s.effects)||s.effects.length<1||s.effects.length>2)return ['効果は1〜2個'];
 if(s.effects.some(e=>!validateEffect(e)))return ['効果の種類・数値・対象が無効'];
 if(s.effects.some(e=>schema[e.type]?.minCT>s.ct))errors.push('CTが効果の最低値未満');
 const keys=s.effects.map(e=>e.type+(e.stat||e.kind||''));if(new Set(keys).size!==keys.length)errors.push('同じ効果は重複不可');
 const hasAttack=s.effects.some(e=>['attack','multi'].includes(e.type));if(s.effects.some(e=>['pierce','drain'].includes(e.type))&&!hasAttack)errors.push('吸血・貫通には攻撃が必要');
 if(s.effects.filter(e=>['attack','multi'].includes(e.type)).length>1)errors.push('攻撃と連撃は同時設定不可');
 if(s.effects.some(e=>e.type==='revive')&&s.effects.some(e=>e.type==='seal'))errors.push('蘇生と行動封じは同時設定不可');
 if(s.effects.length===1&&s.effects[0].type==='attack'&&s.effects[0].value===100)errors.push('通常攻撃と同等の技は他効果と組み合わせてください');
 return errors;
}
function effectCost(e){if(!validateEffect(e))throw Error('Invalid effect: '+JSON.stringify(e));let c;switch(e.type){
 case'attack':c=(e.value-100)/25;break;case'multi':c=2+Math.max(0,(e.value*e.count-100)/25);break;case'pierce':case'drain':case'heal':c=e.value/10*2;break;case'regen':c=e.value/5*e.duration;break;
 case'buff':case'debuff':case'critUp':case'accuracyUp':case'reflect':c=e.value/10*e.duration;break;case'damageUp':case'reduction':c=e.value/10*e.duration*2;break;case'taunt':c=2*e.duration;break;
 case'cleanse':c=e.kind==='all'?5:2;break;case'weakCleanse':c=e.kind==='all'?4:2;break;case'dispel':c=e.kind==='all'?6:3;break;case'shorten':c=e.duration*2;break;
 case'prevention':c=(e.kind==='all'?6:3)+e.duration;break;case'barrier':c=6+2*e.duration;break;case'revive':c=8+2*e.value/10;break;case'seal':c=10;break;
 case'status':{const t=e.duration,p={25:.4,50:.6,75:.8,100:1}[e.chance];const base={poison:e.value/2,burn:1+e.value/2,blind:2,silence:3,curse:2,paralysis:4,confusion:5,sleep:5}[e.kind];c=Math.max(1,base*t*p);break}
 }return c*(e.target==='all'?2.5:1)}
function skillCost(s){if(skillErrors(s).length)throw Error(skillErrors(s).join(' / '));let total=s.effects.reduce((n,e)=>n+effectCost(e),0);
 const attack=s.effects.find(e=>['attack','multi'].includes(e.type)),drain=s.effects.find(e=>e.type==='drain');
 if(attack&&drain)total+=Math.max(0,((attack.value*(attack.count||1)-100)/25)*drain.value/50);
 for(const e of s.effects){if(s.ct<=2&&e.target==='all'&&['heal','regen'].includes(e.type))total+=effectCost(e)*(s.ct===1?.75:.35);if(s.ct===1&&e.type==='status'&&e.kind==='silence'&&e.duration===2)total+=4*(e.chance/100);if(e.type==='debuff'&&e.stat==='atk'&&e.value>=40&&e.duration===3)total+=effectCost(e)*.5;}
 return Math.max(2,Math.ceil((2+total)*Math.max(CTfactor(s.ct),s.ct>=8&&attack?.type?0.75:0)-1e-9))}
function passiveCost(p){const f=passiveSchema[p?.type];if(!p||!Object.hasOwn(passiveSchema,p.type)||Object.keys(p).some(k=>!['type',...(f.values?['value']:[]),...(f.kinds?['kind']:[])].includes(k))||f.values&&!has(f.values,p.value)||f.kinds&&!has(f.kinds,p.kind))throw Error('Invalid passive '+JSON.stringify(p));
 const v=p.value;switch(p.type){case'resist':return ({'-100':-3,'-65':-2,'-30':-1,30:2,65:4,100:7})[v];case'crit':case'damageUp':return v/5*3;case'accuracy':return v/5*2;case'reduction':return v/5*4;case'pierce':case'normalDrain':return v/10*4;case'healBonus':return v/10*2;case'lastStand':return 10}}
function attackRotationCost(skills){let extra=Math.max(0,(skills||[]).filter(s=>s.effects.some(e=>['attack','multi'].includes(e.type))).length-2);return 3*extra*(extra+1)/2}
function statPremium(c){return 2*Math.max(0,c.def-10)}
function characterPoints(c){return statPremium(c)+ (c.hp-30)/2+2*(c.atk-10+c.def-5+c.spd-10)+(c.skills||[]).reduce((s,x)=>s+skillCost(x),0)+attackRotationCost(c.skills)+(c.passives||[]).reduce((s,x)=>s+passiveCost(x),0)}
// Optional self-declared primary role is editorial metadata, not a combat stat.
const mainRoleNames=Object.freeze({attack:'攻撃',heal:'回復',guard:'防御',support:'支援',control:'妨害',balanced:'万能'});
const validMainRole=v=>v===undefined||v===''||(typeof v==='string'&&Object.hasOwn(mainRoleNames,v));
const mainRoleLabel=c=>c&&typeof c.mainRole==='string'&&Object.hasOwn(mainRoleNames,c.mainRole)?mainRoleNames[c.mainRole]:'';
function roleDisplay(c){const primary=mainRoleLabel(c),detail=typeof c?.role==='string'?c.role.trim():'';return primary&&detail&&primary!==detail?primary+'／'+detail:primary||detail}
// Cosmetic turn-order framing only. Coordinates refer to the confirmed portrait's
// full source image in percent; zoom is relative to its shorter side.
function normalizeOrderPortrait(v){
 if(v===undefined)return undefined;
 if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==3||Object.keys(v).some(k=>!['x','y','zoom'].includes(k))||
    !Number.isFinite(v.x)||!Number.isInteger(v.x*10)||v.x<0||v.x>100||!Number.isFinite(v.y)||!Number.isInteger(v.y*10)||v.y<0||v.y>100||!Number.isInteger(v.zoom)||v.zoom<100||v.zoom>400)throw Error('行動順アイコンの位置・拡大率が不正です');
 return {x:v.x,y:v.y,zoom:v.zoom};
}
function characterErrors(c){let error=[];if(!c||!Object.hasOwn(ranks,c.rank))return ['ランクが無効'];if(!validMainRole(c.mainRole))error.push('主な役割が無効です');try{normalizeOrderPortrait(c.orderPortrait)}catch(e){error.push(e.message)}if(!safeId(c.id)||c.id==='enemy')error.push('キャラクターIDが無効または予約済みです');if(Object.hasOwn(c,'resists'))error.push('人員の耐性はパッシブで設定してください');const bounds={hp:[30,60,2],atk:[10,20,1],def:[5,13,1],spd:[10,20,1]};for(const k of Object.keys(bounds)){const [min,max,step]=bounds[k];if(!Number.isInteger(c[k])||c[k]<min||c[k]>max||(c[k]-min)%step)error.push(statNames[k]+'が範囲外')}
 try{const skills=c.skills||[],ps=c.passives||[];if(new Set(skills.map(s=>s.id)).size!==skills.length)error.push('スキルID重複');const canonical=e=>{const value={...e};if(e.type==='status'&&!['poison','burn'].includes(e.kind))delete value.value;return JSON.stringify(Object.keys(value).sort().map(k=>[k,value[k]]))};if(new Set(skills.map(s=>s.effects.map(canonical).sort().join('|'))).size!==skills.length)error.push('同一効果構成のスキル重複');if(new Set(ps.map(p=>p.type+(p.kind||''))).size!==ps.length)error.push('パッシブ重複');const refund=ps.reduce((s,p)=>s+Math.max(0,-passiveCost(p)),0);if(refund>Math.floor(ranks[c.rank].points*.2))error.push('弱点還元が上限超過');if(characterPoints(c)!==ranks[c.rank].points)error.push('選択ランクの評価点を使い切ってください')}catch(e){error.push(e.message)}return error}
function validateParty(ids,chars,mode){if(!Array.isArray(ids)||ids.length<1||ids.length>3||new Set(ids).size!==ids.length)return false;const p=ids.map(id=>chars.find(c=>c.id===id));return p.every(c=>c&&characterErrors(c).length===0)&&(mode==='unbound'||p.reduce((n,c)=>n+ranks[c.rank].cost,0)<=CAP)}
// Display only: the stored values and evaluation formula stay unchanged (150 -> 1.5×).
const where={enemy:'敵',self:'自身',ally:'味方1人',all:'味方全員'};
const multiplier=v=>String(v/100)+'倍';
const percent=v=>String(v)+'％';
const signed=v=>(v<0?'−':'＋')+String(Math.abs(v));
const effectValueLabels={attack:'威力（攻撃力の倍率）',multi:'1発の威力（攻撃力の倍率）',heal:'回復量（最大HPに対して）',regen:'毎ターンの回復量（最大HPに対して）',revive:'復活時のHP（最大HPに対して）',pierce:'敵の防御を無視する割合',drain:'与えたダメージからの回復率',buff:'能力上昇量',debuff:'能力低下量',damageUp:'与ダメージ増加率',reduction:'被ダメージ軽減率',critUp:'クリティカル率の加算',accuracyUp:'命中率の加算',reflect:'受けたダメージの反射率',status:'毎ターンのダメージ（最大HPに対して）'};
const passiveValueLabels={resist:'耐性（マイナスは弱点）',crit:'クリティカル率の加算',accuracy:'命中率の加算',damageUp:'与ダメージ増加率',reduction:'被ダメージ軽減率',pierce:'敵の防御を無視する割合',healBonus:'受ける回復量の増加率',normalDrain:'通常攻撃の吸収率'};
function effectValueLabel(type){return effectValueLabels[type]||'効果量'}
function effectValueText(type,v){return ['attack','multi'].includes(type)?multiplier(v):['critUp','accuracyUp'].includes(type)?signed(v)+'ポイント':type==='buff'||type==='damageUp'?signed(v)+'％':type==='debuff'||type==='reduction'?signed(-v)+'％':percent(v)}
function passiveValueLabel(type){return passiveValueLabels[type]||'効果量'}
function passiveValueText(type,v){return ['crit','accuracy'].includes(type)?signed(v)+'ポイント':type==='reduction'?signed(-v)+'％':['resist','damageUp','healBonus'].includes(type)?signed(v)+'％':percent(v)}
function describe(e){let d=effectNames[e.type]||e.type;
 switch(e.type){
 case'attack':d='攻撃力の'+multiplier(e.value)+'で攻撃';break;
 case'multi':d='攻撃力の'+multiplier(e.value)+'で'+e.count+'回攻撃';break;
 case'heal':d='最大HPの'+percent(e.value)+'回復';break;
 case'regen':d='毎ターン最大HPの'+percent(e.value)+'回復';break;
 case'buff':case'debuff':d=statNames[e.stat]+effectValueText(e.type,e.value)+(e.type==='debuff'&&e.stat==='atk'&&e.value>30?'（ボスは最大30％）':'');break;
 case'damageUp':d='与えるダメージ'+effectValueText(e.type,e.value);break;
 case'reduction':d='受けるダメージ'+effectValueText(e.type,e.value);break;
 case'critUp':d='クリティカル率'+effectValueText(e.type,e.value);break;
 case'accuracyUp':d='命中率'+effectValueText(e.type,e.value);break;
 case'pierce':d='敵の防御を'+percent(e.value)+'無視';break;
 case'drain':d='与えた実ダメージの'+percent(e.value)+'回復';break;
 case'reflect':d='受けた実ダメージの'+percent(e.value)+'を反射';break;
 case'cleanse':case'prevention':d=(e.kind==='all'?'全状態異常':statuses[e.kind])+(e.type==='cleanse'?'解除':'予防1回');break;
 case'weakCleanse':case'dispel':d+=(e.kind==='all'?'（すべて）':'（1効果）');break;
 case'revive':d+='・最大HPの'+percent(e.value)+'で復活（10階区間1回）';break;
 case'seal':d+='（1行動枠）';break;
 case'barrier':d+='（被ダメージ1回無効）';break;
 case'status':d=statuses[e.kind]+'付与（基本付与率 '+percent(e.chance)+'）'+(['poison','burn'].includes(e.kind)?'・毎ターン最大HPの'+percent(e.value):'');break;
 default:if(e.value)d+=' '+effectValueText(e.type,e.value)
 }
 if(e.duration)d+='／'+e.duration+'ターン';return where[e.target]+'：'+d
}
function describePassive(p){if(p.type==='resist')return statuses[p.kind]+'耐性 '+passiveValueText(p.type,p.value)+(p.value<0?'（付与時'+(-p.value)+'％で持続＋1ターン）':'');if(p.type==='lastStand')return passiveNames[p.type]+'（10階区間1回）';if(p.type==='normalDrain')return '通常攻撃の実ダメージの'+percent(p.value)+'回復';if(p.type==='pierce')return '敵の防御を'+percent(p.value)+'無視';if(p.type==='reduction')return '受けるダメージ'+passiveValueText(p.type,p.value);return passiveNames[p.type]+' '+passiveValueText(p.type,p.value)}
return {normalizeOrderPortrait,mainRoleNames,validMainRole,mainRoleLabel,roleDisplay,RULESET_VERSION:'TOB-R2-preview',ranks,CAP,statuses,statNames,effectNames,passiveNames,schema,passiveSchema,CTfactor,validateEffect,skillErrors,effectCost,skillCost,passiveCost,attackRotationCost,statPremium,characterPoints,characterErrors,validateParty,describe,describePassive,effectValueLabel,effectValueText,passiveValueLabel,passiveValueText,multiplier,percent}
});
