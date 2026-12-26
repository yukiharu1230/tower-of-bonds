/* Public intake human verification is only loaded on an explicit submit action.
   Local play, file export and the loopback Manager never load Turnstile. */
(function(root){'use strict';let loadPromise=null;
function isRemote(target){try{const u=new URL(target,location.href);return u.protocol==='https:'&&!['localhost','127.0.0.1'].includes(u.hostname)}catch{return false}}
function loadWidget(){if(root.turnstile?.render)return Promise.resolve(root.turnstile);if(loadPromise)return loadPromise;loadPromise=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';s.async=true;s.onload=()=>root.turnstile?.render?resolve(root.turnstile):reject(Error('人間確認を読み込めませんでした'));s.onerror=()=>reject(Error('人間確認に接続できません'));document.head.append(s);setTimeout(()=>reject(Error('人間確認の読込がタイムアウトしました')),15000)}).catch(e=>{loadPromise=null;throw e});return loadPromise}
async function token(target,sitekey,action,requireHuman){
 if(!isRemote(target))return '';
 // The server independently enforces its saved setting; the browser is not a trust boundary.
 if(requireHuman===false||(requireHuman===undefined&&!sitekey))return '';
 if(!sitekey||!/^[A-Za-z0-9_-]{10,100}$/.test(sitekey))throw Error('公開送信の人間確認が未設定です。JSONで保存してください。');
 const ts=await loadWidget();
 return new Promise((resolve,reject)=>{let done=false,widget=null,timeout=null;const overlay=document.createElement('div'),panel=document.createElement('div'),title=document.createElement('strong'),note=document.createElement('p'),box=document.createElement('div'),cancel=document.createElement('button');
 overlay.className='tob-human-overlay';panel.className='tob-human-panel';title.textContent='不正な連続送信を防ぐための確認';note.textContent='Cloudflare Turnstileによる人間確認を行います。キャラ画像やボイスは確認サービスへ送信しません。';cancel.type='button';cancel.textContent='キャンセル';
 function finish(err,value){if(done)return;done=true;clearTimeout(timeout);if(widget!==null)try{ts.remove(widget)}catch{}overlay.remove();err?reject(err):resolve(value)}
 cancel.onclick=()=>finish(Error('送信確認をキャンセルしました。JSON保存も利用できます。'));
 panel.append(title,note,box,cancel);overlay.append(panel);document.body.append(overlay);timeout=setTimeout(()=>finish(Error('人間確認がタイムアウトしました。再試行してください。')),180000);
 try{widget=ts.render(box,{sitekey,action,callback:v=>finish(null,v),'error-callback':()=>{note.textContent='確認に失敗しました。再試行するか、JSON保存を利用してください。'},'expired-callback':()=>{note.textContent='確認の期限が切れました。もう一度確認してください。';try{ts.reset(widget)}catch{}}});if(done)try{ts.remove(widget)}catch{}}catch(e){finish(Error('人間確認を開始できません。JSON保存をご利用ください。'))}
 })
}
root.TowerHumanCheck={token,isRemote};
})(globalThis);
