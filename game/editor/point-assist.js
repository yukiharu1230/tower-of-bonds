/* Read-only, bounded suggestions validated by the shared rules; never modifies the editor. */
(function(root,factory){
 const api=factory(typeof module!=='undefined'?require('../rules'):root.TowerRules);
 if(typeof module!=='undefined')module.exports=api;else root.TowerPointAssist=api;
})(globalThis,R=>{
 'use strict';
 const remainderError='選択ランクの評価点を使い切ってください';
 const bounds={hp:[60,2],atk:[20,1],def:[13,1],spd:[20,1]},keys=Object.keys(bounds);
 const MAX=6;
 function build(c){
  const result={remaining:null,state:'invalid',suggestions:[]};
  if(!c||typeof c!=='object'||!Object.hasOwn(R.ranks,c.rank))return result;
  const max=R.ranks[c.rank].points;
  let used,errs;
  try{used=R.characterPoints(c);errs=R.characterErrors(c)}catch{return result}
  if(!Number.isSafeInteger(used))return result;
  result.remaining=max-used;
  if(errs.some(e=>e!==remainderError))return result;
  if(result.remaining<0){result.state='over';return result}
  if(result.remaining===0){result.state='complete';return result}
  result.state='open';
  const remain=result.remaining,group={stat:[],combined:[],skill:[],passive:[],newSkill:[]};
  const seen=new Set();
  function add(category,label,next){
   try{
    const delta=R.characterPoints(next)-used;
    if(!Number.isInteger(delta)||delta<=0||delta>remain||seen.has(label)||R.characterErrors(next).some(e=>e!==remainderError))return;
    seen.add(label);group[category].push({category,label,delta,exact:delta===remain,character:next});
   }catch{/* Skip candidates that fail any rule. */}
  }
  const labelStat=(k,v)=>R.statNames[k]+'+'+(v-c[k]);
  for(const k of keys){
   const [top,step]=bounds[k];
   for(let v=c[k]+step;v<=top;v+=step)add('stat',labelStat(k,v),{...c,[k]:v});
  }
  // Two simultaneous stat increases, only retained if they finish the exact budget.
  for(let i=0;i<keys.length;i++)for(let j=i+1;j<keys.length;j++){
   const a=keys[i],b=keys[j],[at,as]=bounds[a],[bt,bs]=bounds[b];
   for(let x=c[a]+as;x<=at;x+=as)for(let y=c[b]+bs;y<=bt;y+=bs){
    const next={...c,[a]:x,[b]:y};if(R.characterPoints(next)-used===remain)add('combined',labelStat(a,x)+'、'+labelStat(b,y),next);
   }
  }
  (c.skills||[]).forEach((s,i)=>{
   const prefix=((c.skills||[]).some((other,j)=>i!==j&&other.name===s.name)?'スキル'+(i+1)+' ':'')+'「'+s.name+'」';
   const swap=(ns,label)=>add('skill',prefix+label,{...c,skills:c.skills.map((item,j)=>i===j?ns:item)});
   for(let ct=s.ct-1;ct>=1;ct--)swap({...s,ct},' CT '+s.ct+' → '+ct);
   s.effects.forEach((e,j)=>{
    const schema=R.schema[e.type];
    // CT is independent; effect suggestions increase only an existing magnitude, duration,
    // hit count or chance. Targets, status kinds and effect types remain unchanged.
    const valueList=e.type==='status'?(e.kind==='poison'?[2,4,6]:e.kind==='burn'?[2,4]:[]):schema.values;
    for(const [prop,choices] of [['value',valueList],['duration',schema.durations],['count',schema.counts],['chance',schema.chances]]){
     for(const value of choices||[]){
      if(!(value>e[prop]))continue;
      const effect={...e,[prop]:value};
      swap({...s,effects:s.effects.map((old,n)=>j===n?effect:old)},' 効果'+(j+1)+'：'+R.describe(effect));
     }
    }
   });
  });
  const ps=c.passives||[];
  for(const [type,schema] of Object.entries(R.passiveSchema)){
   for(const kind of schema.kinds||[undefined]){
    const idx=ps.findIndex(p=>p.type===type&&p.kind===kind),old=ps[idx];
    for(const value of schema.values||[undefined]){
     // No suggestion creates or worsens a weakness. Removing existing weaknesses
     // also isn't recommended here: doing so changes the user's chosen build identity.
     if(value!==undefined&&value<=0||old&&(old.value<0||!(value>old.value)))continue;
     const p={type,...(kind===undefined?{}:{kind}),...(value===undefined?{}:{value})};
     add('passive',(old?'パッシブ強化：':'パッシブ追加：')+R.describePassive(p),{...c,passives:old?ps.map((q,i)=>i===idx?p:q):[...ps,p]});
    }
   }
  }
  let id='assist_new',seq=1;
  while((c.skills||[]).some(s=>s.id===id))id='assist_new_'+seq++;
  // A small, deterministic selection of basic new active abilities.
  for(const e of [
   ...[125,150,175,200,225,250].map(value=>({type:'attack',target:'enemy',value})),
   ...[10,20,30,40,50].map(value=>({type:'heal',target:'ally',value})),
   {type:'cleanse',target:'ally',kind:'all'}
  ])for(const ct of [3,5,7,10]){
   const skill={id,name:'新スキル',ct,effects:[e]};
   add('newSkill','新スキル：'+R.describe(e)+'（CT'+ct+'）',{...c,skills:[...(c.skills||[]),skill]});
  }
  // Round-robin across distinct edit types so suggestions aren't all stat variations
  // or all one ability. Exact fits first. If none exist, give the closest legal steps.
  const exactGroups=Object.values(group).map(list=>list.filter(x=>x.exact));
  const take=(lists)=>{for(let i=0;i<MAX&&result.suggestions.length<MAX;i++)for(const list of lists){if(list[i])result.suggestions.push(list[i]);if(result.suggestions.length===MAX)return}};
  if(exactGroups.some(list=>list.length))take(exactGroups);
  else take(Object.values(group).map(list=>list.filter(x=>!x.exact).sort((a,b)=>b.delta-a.delta)));
  return result;
 }
 function render(container,c){
  if(!container)return;
  const d=container.ownerDocument,make=(tag,cls,text)=>{const e=d.createElement(tag);e.className=cls;e.textContent=text;return e};
  const result=build(c),header=make('p','point-assist-remaining','残り '+(result.remaining??'—')+' 点');
  const note=make('p','hint','');
  if(result.state==='invalid')note.textContent='設定を確認すると調整候補を表示します。';
  else if(result.state==='over')note.textContent='評価点を '+(-result.remaining)+' 点超えています。';
  else if(result.state==='complete')note.textContent='評価点を使い切りました。';
  else if(result.suggestions.length===0)note.textContent='現在の設定で使える調整候補がありません。';
  else note.textContent=result.suggestions[0].exact?'使い切り候補（どれか1つ）':'使い切る候補なし。残りを減らす調整例';
  container.replaceChildren(header,note);
  container.dataset.state=result.state;
  if(result.suggestions.length){
   const list=make('ul','point-assist-list','');
   for(const s of result.suggestions){
    const li=make('li','','');li.append(make('span','',s.label),make('strong','','＋'+s.delta+'点'));
    list.append(li);
   }
   container.append(list);
  }
 }
 return {build,render};
});
