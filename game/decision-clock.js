// The public time metric from v0.10.15 onward counts manual combat decisions.
// No clock participates in combat rules. Historical elapsed clocks stay historical.
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TowerDecisionClock=api})(globalThis,()=>{
'use strict';
const DECISION='decision-v1',LEGACY='legacy';
const decision=r=>r?.timingMode===DECISION;
const label=r=>decision(r)?'操作時間':'旧計測タイム';
const versionDecision=v=>{if(typeof v!=='string'||!/^\d+\.\d+\.\d+$/.test(v))return false;const [a,b,c]=v.split('.').map(Number);return a>0||b>10||b===10&&c>=15};
const receiptDecision=r=>versionDecision(r?.startGameVersion)&&versionDecision(r?.gameVersion);
function create(getRun,eligible,now=()=>performance.now()){
 let start=null;
 const total=()=>Math.max(0,Number(getRun()?.playMs)||0)+(start===null?0:Math.max(0,now()-start));
 return {elapsed:()=>Math.round(total()),reset:()=>{start=null},pause:()=>{const r=getRun();if(r&&start!==null)r.playMs=total();start=null},resume:()=>{if(start===null&&eligible(getRun()))start=now()},running:()=>start!==null};
}
return {DECISION,LEGACY,decision,label,versionDecision,receiptDecision,create};
});
