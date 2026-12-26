/* Shared, data-driven acceptance periods. UTC stored, JST displayed. */
(function(root,factory){const v=factory();if(typeof module==='object'&&module.exports)module.exports=v;else root.TowerIntake=v})(globalThis,()=>{'use strict';
const canonicalDate=(v)=>{if(v===undefined||v==='')return '';if(typeof v!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?(?:Z|[+-]\d\d:\d\d)$/.test(v)||!Number.isFinite(Date.parse(v)))throw Error('受付日時が無効です');return new Date(v).toISOString()};
function normalize(c){if(!c||typeof c.enabled!=='boolean')throw Error('受付設定が無効です');const openAt=canonicalDate(c.openAt),closeAt=canonicalDate(c.closeAt),season=(c.season===undefined?'第1回':c.season);if(typeof season!=='string'||!season.trim()||season.length>60||/[\x00-\x1f\x7f]/.test(season))throw Error('受付名が無効です');if(openAt&&closeAt&&Date.parse(openAt)>=Date.parse(closeAt))throw Error('終了日時は開始日時より後にしてください');const humanSiteKey=c.humanSiteKey??'';if(typeof humanSiteKey!=='string'||humanSiteKey&&!/^[A-Za-z0-9_-]{10,100}$/.test(humanSiteKey))throw Error('人間確認サイトキーが無効です');const requireHuman=c.requireHuman===undefined?!!humanSiteKey:c.requireHuman;if(typeof requireHuman!=='boolean')throw Error('人間確認設定が無効です');if(requireHuman&&!humanSiteKey)throw Error('人間確認を有効にする場合はサイトキーが必要です');return {enabled:c.enabled,season:season.trim(),openAt,closeAt,humanSiteKey,requireHuman}}
function state(c,ms=Date.now()){let p;try{p=normalize(c)}catch{return {open:false,code:'invalid',text:'受付設定エラー'}}if(!p.enabled)return {open:false,code:'disabled',text:'受付停止中',...p};if(p.openAt&&ms<Date.parse(p.openAt))return {open:false,code:'before',text:'受付開始前',...p};if(p.closeAt&&ms>=Date.parse(p.closeAt))return {open:false,code:'after',text:'受付期間終了',...p};return {open:true,code:'open',text:'受付中',...p}}
function fromJST(v){if(!v)return '';if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(v))throw Error('日時形式を確認してください');return canonicalDate(v+':00+09:00')}
function toJST(v){if(!v)return '';return new Date(Date.parse(v)+9*3600000).toISOString().slice(0,16)}
function describe(c){const s=state(c);return (s.season?s.season+' ／ ':'')+s.text+(s.openAt||s.closeAt?'（'+(toJST(s.openAt).replace('T',' ')||'開始指定なし')+' ～ '+(toJST(s.closeAt).replace('T',' ')||'終了指定なし')+' JST）':'（日時指定なし）')}
// Public pages only read public schedule and human-check settings, never an operator key.
function remoteURL(c,kind){
 if(!['applications','results'].includes(kind))return '';
 try{const u=new URL(c?.endpoint);if(u.protocol!=='https:'||!/^([a-z0-9]{20})\.supabase\.co$/.test(u.hostname)||u.port||u.username||u.password||u.search||u.hash||u.pathname!=='/functions/v1/tob-intake/'+kind)return '';u.pathname='/functions/v1/tob-intake/intake-status';u.searchParams.set('kind',kind);return u.href}catch{return ''}
}
async function fetchPublic(c,kind){
 const url=remoteURL(c,kind);if(!url)return c;
 const r=await fetch(url,{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(10000)});
 const d=await r.json();if(!r.ok||d.ok!==true||d.kind!==kind)throw Error('公開受付状況を確認できません。');
 return {...c,...normalize(d.period)};
}
function watchPublic(node,c,kind,onUpdate,onFailure){
 if(!remoteURL(c,kind))return;
 let timer;const loop=async()=>{if(!node.isConnected)return;try{const now=await fetchPublic(c,kind);if(node.isConnected)onUpdate(now)}catch(e){if(node.isConnected)onFailure(e)}finally{if(node.isConnected)timer=setTimeout(loop,30000)}};
 timer=setTimeout(loop,0);return ()=>clearTimeout(timer);
}
return {normalize,state,fromJST,toJST,describe,remoteURL,fetchPublic,watchPublic}
});
