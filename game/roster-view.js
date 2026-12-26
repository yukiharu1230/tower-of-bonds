/* Display-only role and skill classification for the party formation screen. */
(function(root,factory){const api=factory(typeof module!=='undefined'?require('./rules'):root.TowerRules);if(typeof module!=='undefined')module.exports=api;else root.TowerRosterView=api})(globalThis,R=>{
'use strict';
const roleNames={attack:'攻撃',heal:'回復',guard:'防御',support:'支援',control:'妨害'};
const filterRoleNames=R.mainRoleNames;
const effectsByRole={attack:['attack','multi','pierce','drain','damageUp'],heal:['heal','regen','revive','drain'],guard:['barrier','reduction','taunt','reflect'],support:['buff','critUp','accuracyUp','damageUp','prevention','cleanse','weakCleanse'],control:['status','debuff','dispel','shorten','seal']};
const passivesByRole={attack:['crit','accuracy','damageUp','pierce','normalDrain'],heal:['normalDrain'],guard:['reduction','lastStand','resist','healBonus'],support:[],control:[]};
const norm=v=>String(v??'').normalize('NFKC').toLowerCase();
const activeEffects=c=>(c.skills||[]).flatMap(s=>s.effects||[]);
function roles(c){const e=activeEffects(c),p=(c.passives||[]).filter(x=>x.type!=='resist'||x.value>0),out=Object.keys(roleNames).filter(k=>e.some(x=>effectsByRole[k].includes(x.type))||p.some(x=>passivesByRole[k].includes(x.type)));
 // Every character can use normal attack. Only flag a dedicated basic attacker where its stats/skill-free build indicates it.
 if(!out.includes('attack')&&((c.atk||0)>=15||!e.length&&!out.length))out.unshift('attack');return out}
function skillOptions(){return [{value:'__normal',label:'通常攻撃型（攻撃技なし）'},...Object.keys(R.schema).map(k=>({value:'e:'+k,label:R.effectNames[k]||k})),...Object.keys(R.passiveSchema).map(k=>({value:'p:'+k,label:'パッシブ：'+(R.passiveNames[k]||k)})),...Object.entries(R.statuses).map(([k,v])=>({value:'status:'+k,label:v+'付与'}))]}
function hasSkill(c,key){if(!key)return true;if(key==='__normal')return roles(c).includes('attack')&&!activeEffects(c).some(e=>['attack','multi'].includes(e.type));const [kind,id]=key.split(':');if(kind==='e')return activeEffects(c).some(x=>x.type===id);if(kind==='p')return (c.passives||[]).some(x=>x.type===id);if(kind==='status')return activeEffects(c).some(x=>x.type==='status'&&x.kind===id);return false}
// Official cast addition dates are server metadata, independent of stats/score.
const NEW_CAST_MS=14*24*60*60*1000;
function castAddedAt(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value))return undefined;
 const n=Date.parse(value);if(!Number.isFinite(n)||new Date(n).toISOString()!==value)return undefined;return value
}
function isNewCast(c,local=false,now=Date.now()){
 const stamp=castAddedAt(c?.publicAddedAt);
 if(local||!stamp||!Number.isFinite(now))return false;
 const age=now-Date.parse(stamp);return age>=0&&age<NEW_CAST_MS
}
function stampNewCasts(chars,previous,{stampNew=true,now=Date.now()}={}){
 const known=new Map(previous.map(c=>[c.id,c]));
 for(const c of chars){
  const old=known.get(c.id),stamp=old?castAddedAt(old.publicAddedAt):stampNew?new Date(now).toISOString():undefined;
  if(stamp)c.publicAddedAt=stamp;else delete c.publicAddedAt
 }
}
// Sorting is display-only. Undated legacy cast stay in registration order after dated cast.
function sortCasts(chars,order='registered'){
 const names=new Intl.Collator('ja',{numeric:true,sensitivity:'base'}),ranks=Object.keys(R.ranks);
 return chars.map((c,i)=>({c,i})).sort((a,b)=>{
  const x=a.c,y=b.c;let d=0;
  if(order==='name')d=names.compare(String(x.name||''),String(y.name||''));
  if(order==='rank')d=ranks.indexOf(y.rank)-ranks.indexOf(x.rank);
  if(order==='new')d=(castAddedAt(y.publicAddedAt)||'').localeCompare(castAddedAt(x.publicAddedAt)||'');
  return d||a.i-b.i
 }).map(x=>x.c)
}
function matches(c,filter={},local=false){const {rank,role,skill,source,query}=filter;if(rank&&rank!==c.rank||role&&!(R.mainRoleLabel(c)?c.mainRole===role:roles(c).includes(role))||!hasSkill(c,skill)||source==='official'&&local||source==='local'&&!local||source==='new'&&!isNewCast(c,local,filter.now??Date.now()))return false;
 const q=norm(query).trim();if(!q)return true;const corpus=[c.name,c.rank,c.role,R.mainRoleLabel(c),c.id,local?'ローカル':'公式',...roles(c).flatMap(k=>[roleNames[k],roleLabel(c,k)]),...(c.skills||[]).flatMap(s=>[s.name,...(s.effects||[]).flatMap(e=>[R.effectNames[e.type],R.statuses[e.kind],R.statNames[e.stat],R.describe(e)])]),...(c.passives||[]).flatMap(p=>[R.passiveNames[p.type],R.describePassive(p)])].map(norm);return q.split(/\s+/).every(word=>corpus.some(v=>v.includes(word)))}
function canHealAllies(c){return activeEffects(c).some(x=>['heal','regen','revive'].includes(x.type)&&['ally','all'].includes(x.target))}
function roleLabel(c,k){return k==='heal'&&!canHealAllies(c)?'自己回復':roleNames[k]}
function counts(chars){return Object.fromEntries(Object.keys(roleNames).map(k=>[k,chars.filter(c=>k==='heal'?canHealAllies(c):roles(c).includes(k)).length]))}
return {roleNames,filterRoleNames,roles,roleLabel,canHealAllies,skillOptions,hasSkill,matches,sortCasts,counts,castAddedAt,isNewCast,stampNewCasts,NEW_CAST_MS};
});
