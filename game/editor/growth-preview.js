/* Read-only level preview using the exact battle-engine growth calculation. */
(function(root,factory){
 const api=factory(typeof module!=='undefined'?require('../engine'):root.Tower);
 if(typeof module!=='undefined')module.exports=api;else root.TowerGrowthPreview=api;
})(globalThis,T=>{
 'use strict';
 const levels=[1,50,100],keys=['hp','atk','def','spd'];
 function build(c){
  const errs=T.characterErrors(c),rankValid=!!c&&Object.hasOwn(T.ranks,c.rank);
  const unavailable=keys.filter(k=>!rankValid||!Number.isInteger(c[k])||errs.includes(T.statNames[k]+'が範囲外'));
  // The engine already enforces all bounds/step rules; the preview never invents a second stat formula.
  const stats=rankValid&&unavailable.length<keys.length?levels.map(level=>T.scaled(c,level)):[];
  return {levels:[...levels],rows:keys.map(key=>({key,label:T.statNames[key],values:levels.map((level,i)=>!unavailable.includes(key)&&Number.isSafeInteger(stats[i]?.[key])?stats[i][key]:null)}))};
 }
 function render(container,c){
  if(!container||!T?.scaled)return;
  const doc=container.ownerDocument,el=(tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=String(text);return e};
  const data=build(c),table=el('table');table.className='growth-table';table.setAttribute('aria-label','レベル別の基礎能力値');
  const head=el('thead'),headRow=el('tr'),label=el('th','能力');label.scope='col';headRow.append(label);
  for(const level of data.levels){const th=el('th','Lv.'+level);th.scope='col';headRow.append(th)}head.append(headRow);table.append(head);
  const body=el('tbody');for(const row of data.rows){const tr=el('tr'),name=el('th',row.label);name.scope='row';tr.append(name);row.values.forEach((value,i)=>{const td=el('td',value??'—');td.dataset.stat=row.key;td.dataset.level=String(data.levels[i]);if(value===null)td.className='growth-unavailable';tr.append(td)});body.append(tr)}table.append(body);
  const note=el('p','');note.className='hint growth-note';note.textContent=data.rows.some(r=>r.values.some(v=>v===null))?'範囲外の能力値は「—」と表示します。':'成長式はゲーム本編と同じです。評価点を使い切る前でも確認できます。';
  container.replaceChildren(table,note);
 }
 return {build,render};
});
