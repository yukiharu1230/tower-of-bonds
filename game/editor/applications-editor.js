(function(root){'use strict';
const R=root.TowerRules||null;
const label={pending:'確認待ち',approved:'採用済み',rejected:'見送り'};
const voices={attack:'攻撃',skill:'スキル',damage:'被ダメージ',victory:'勝利',defeat:'戦闘不能'};
const make=(tag,text,cls)=>{let x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x};
const btn=(text,fn,cls)=>{let b=make('button',text,cls);b.type='button';b.onclick=fn;return b};
const group=(title,...elements)=>{let x=make('section',undefined,'section');x.append(make('h3',title),...elements);return x};
const f=(title,input)=>{let e=make('label',undefined,'field');e.append(make('span',title),input);return e};
function download(data,name){let u=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=make('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)}
async function call(path,body,proof=''){const init=body===undefined?{cache:'no-store'}:{method:'POST',headers:{'Content-Type':'application/json',...(proof?{'X-TOB-Proof':proof}:{})},body:JSON.stringify(body)};const r=await fetch(path,init);let d;try{d=await r.json()}catch{throw Error('受信先へ接続できません')};if(!r.ok||d.error)throw Error(d.error||'通信に失敗しました');return d}
function destination(config,server){return !root.TowerIntake.state(config).open?'':server?'../api/applications':config.endpoint||''}
async function submit(payload,config,server,status,button){if(button.dataset.sending==='1')return;if(!server&&root.TowerIntake.remoteURL(config,'applications')){try{config=await root.TowerIntake.fetchPublic(config,'applications')}catch(e){status(e.message,true);return}}const url=destination(config,server);if(!url){status('オンライン応募先は未設定です。提出用JSONを保存してください。',true);return}
 if(!confirm('応募者情報、キャラ設定、画像、登録済みのボイスを運営者へ送信します。送信してよろしいですか？'))return;button.disabled=true;button.dataset.sending='1';
 try{const proof=await root.TowerHumanCheck.token(url,config?.humanSiteKey,'tob_apply',config?.requireHuman);let d=await call(url,payload,proof);if(!d.ok||!d.receiptId)throw Error('受信番号を確認できませんでした。提出用JSONを保存して運営者に確認してください');status('応募受付完了：'+d.receiptId+(d.duplicate?'（受付済みの同じ応募）':''));download({receiptId:d.receiptId,characterId:payload.character.id,received:true},'応募受付-'+d.receiptId+'.json')}catch(e){status('応募送信を確認できません：'+e.message+'。提出用JSONも保存できます。',true)}finally{delete button.dataset.sending;button.disabled=false}}
// The worker is available only in local Manager. Public packages omit its files.
function mountBalance(candidate,project,ctx){
 const section=group('採用前バランス検査（運営専用）');
 const note=make('p','実際の戦闘処理で1〜3人の合法編成を選択した回数ずつ試走します。可能なら同じ仲間・乱数で同ランクの公式キャラ（最大2人）と比較します。','hint');
 const caveat=make('p','同じ乱数・自動行動で比較する参考値です。人間の攻略や最適戦術、実際の勝率とは異なります。戦闘不能・敗北・制限終了までのターンを含め、100階突破数／検査回数を表示します。採用・保存・戦績への反映は行いません。','hint');
 const start=btn('100階バランス検査を開始',run,'primary'),cancel=btn('中止',()=>stop('中止しました。制作データは変更していません。')),out=make('div'),msg=make('p','未実施','hint');msg.id='balance-check-status';out.id='balance-check-results';start.id='balance-check-run';cancel.id='balance-check-cancel';cancel.hidden=true;
 const sample=make('select');sample.id='balance-check-samples';for(const n of [5,10,20,50]){const opt=make('option',n+'回');opt.value=String(n);sample.append(opt)}
 const controls=make('div',undefined,'row balance-check-controls');controls.append(f('各編成の試行回数',sample),start,cancel);section.append(note,caveat,controls,msg,out);
 let worker=null,timer=null,observer=null;
 function stop(text){if(worker){worker.terminate();worker=null}if(timer!==null){clearTimeout(timer);timer=null}observer?.disconnect();observer=null;start.disabled=false;sample.disabled=false;cancel.hidden=true;if(text)msg.textContent=text;}
 function render(result){
   const rows=result.rows;out.replaceChildren(make('p','完了：各'+result.seeds.length+'試行 ／ 最大100階。中央値の差が大きい編成は手動でも確認してください。','hint'));
   const scroll=make('div',undefined,'balance-check-scroll');const table=make('table',undefined,'growth-table balance-check-table');table.id='balance-check-table';
   const h=make('thead'),tr=make('tr');for(const x of ['編成 / コスト','種別','中央値','最低〜最高','制覇','平均T','平均KO','制限終了'])tr.append(make('th',x));h.append(tr);table.append(h);
   const body=make('tbody');let base=null;
   for(const r of rows){
     const line=make('tr');line.dataset.kind=r.kind;line.dataset.scenario=r.label;
     const name=make('td',undefined,'balance-party-cell'),summary=make('div',undefined,'balance-party-summary');
     summary.append(make('strong',r.label),make('span','コスト '+r.cost+'/9','balance-cost'));name.append(summary);
     const members=make('ul',undefined,'balance-member-list');
     for(const m of r.members){const li=make('li');li.append(make('span',m.name,'balance-member-name'),make('span',m.rank,'balance-member-rank'));members.append(li)}
     name.append(members);line.append(name);
     let warning=false;if(r.kind==='応募')base=r;else if(base&&base.label===r.label&&Math.abs(base.median-r.median)>=15)warning=true;
     const kind=make('td',undefined,'balance-kind');kind.append(make('span',r.kind));
     if(warning)kind.append(make('span','要確認','balance-warning'));line.append(kind);
     for(const text of [r.median+'F',r.worst+'〜'+r.best+'F',r.clear+'/'+r.samples,String(r.turns),String(r.ko),String(r.limited)])line.append(make('td',text));body.append(line);
   }
   table.append(body);scroll.append(table);out.append(scroll);
   if(rows.every(r=>r.kind==='応募'))out.append(make('p','同ランクの合法な比較対象がいないため、応募キャラの参考値のみ表示しています。','hint'));
   else out.append(make('p','同ランク比較の「要確認」は、応募編成との中央値が15階以上違うときに表示します。役割・仲間との相性を含む差であり、採否の自動判定ではありません。','hint'));
 }
 function run(){
  if(worker)return;if(ctx.hasDirty()){msg.textContent='未保存の制作データがあります。先に保存して最新の公式設定で確認してください。';return}
  const pick=(c,ks)=>Object.fromEntries(ks.filter(k=>Object.hasOwn(c,k)).map(k=>[k,c[k]])),charKeys=['id','name','rank','hp','atk','def','spd','skills','passives'],floorKeys=['floor','id','name','hp','atk','defense','spd','pattern','boss','bossAoe','bossSalvo','bossSalvoPower','resists','special','enemySkills'];
  try{worker=new Worker('balance-checker-worker.js')}catch(e){msg.textContent='検査を起動できません：'+e.message;return}
  const w=worker,sampleCount=Number(sample.value);out.replaceChildren();start.disabled=true;sample.disabled=true;cancel.hidden=false;msg.textContent='検査中…';
  timer=setTimeout(()=>stop('検査時間の上限に達したため中止しました。'),Math.min(300000,Math.max(45000,sampleCount*9000)));
  observer=new MutationObserver(()=>{if(!section.isConnected)stop()});observer.observe(document.body,{childList:true,subtree:true});
  w.onmessage=({data})=>{if(worker!==w)return;if(data.type==='progress')msg.textContent='検査中 '+data.done+' / '+data.total+'試行';else if(data.type==='error')stop('検査エラー：'+data.message);else if(data.type==='complete'){stop('検査完了。保存・採用・戦績への反映なし。');render(data.result)}};
  w.onerror=e=>{if(worker===w)stop('検査エラー：'+(e.message||'運営用の検査処理を読み込めませんでした。'))};
  try{w.postMessage({sampleCount,candidate:pick(candidate,charKeys),characters:project.characters.filter(c=>c.publicVisible!==false).map(c=>pick(c,charKeys)),floors:project.floors.map(f=>pick(f,floorKeys))})}catch(e){stop('検査エラー：'+e.message)}
 }
 return section;
}
function comparedSubmission(current,previous){
 const a=previous.submission,b=current.submission,old=a.character,next=b.character,section=group('前回との差分');
 const table=make('table',undefined,'application-compare-table'),head=make('tr');for(const k of ['項目','比較対象','今回'])head.append(make('th',k));table.append(head);
 let changes=0;
 function line(name,before,after,changed=before!==after){const r=make('tr',undefined,changed?'changed':'unchanged');r.append(make('th',name),make('td',before||'なし'),make('td',after||'なし'));table.append(r);if(changed)changes++}
 const skillText=c=>(c.skills||[]).map(x=>x.name+' ／ CT '+x.ct+'\n'+x.effects.map(R.describe).join(' ／ ')).join('\n\n');
 const passText=c=>(c.passives||[]).map(x=>R.describePassive(x)).join('\n');
 const orderText=c=>c.orderPortrait?'左右 '+c.orderPortrait.x+'% ／ 上下 '+c.orderPortrait.y+'% ／ 拡大 '+c.orderPortrait.zoom+'%':'初期位置';
 for(const [label,key] of [['名前','name'],['ランク','rank'],['HP','hp'],['攻撃力','atk'],['防御力','def'],['素早さ','spd']])line(label,String(old[key]??''),String(next[key]??''));
 line('役割',R.roleDisplay(old),R.roleDisplay(next));line('評価点',String(R.characterPoints(old)),String(R.characterPoints(next)));
 line('スキル',skillText(old),skillText(next),JSON.stringify(old.skills)!==JSON.stringify(next.skills));
 line('パッシブ',passText(old),passText(next),JSON.stringify(old.passives)!==JSON.stringify(next.passives));
 line('行動順アイコン',orderText(old),orderText(next));
 for(const [label,k] of [['X','x'],['YouTube','youtube']])line(label,old.publicProfile?.[k]||'',next.publicProfile?.[k]||'');
 for(const [label,k] of [['活動名','creator'],['活動ページ','profile'],['備考','note']])line(label,a.applicant?.[k]||'',b.applicant?.[k]||'');
 const pictures=make('div',undefined,'application-compare-pictures');const portraitChanged=old.portraitData!==next.portraitData;if(portraitChanged)changes++;
 for(const [name,c] of [['比較対象',old],['今回',next]]){const fig=make('figure'),im=make('img');im.src=c.portraitData;im.alt=name+'の立ち絵';fig.append(make('figcaption',name),im);pictures.append(fig)}
 const voiceGroup=make('div',undefined,'application-compare-voices');
 for(const [k,t] of Object.entries(voices)){const v1=root.TowerSubmissionMedia.voiceList(old.voiceData?.[k]),v2=root.TowerSubmissionMedia.voiceList(next.voiceData?.[k]),same=JSON.stringify(v1)===JSON.stringify(v2)&&(k!=='skill'||JSON.stringify(old.skillVoiceTargets||[])===JSON.stringify(next.skillVoiceTargets||[]));line(t+'ボイス',v1.length+'本',v2.length+'本'+(same?'':'（音声・割当変更）'),!same);
  if(!same){const row=make('div',undefined,'application-compare-pictures');for(const [name,clips,c] of [['比較対象',v1,old],['今回',v2,next]]){const card=make('div',undefined,'application-compare-audio');card.append(make('strong',name+' ／ '+t));for(const [i,src] of clips.entries()){const audio=make('audio');audio.src=src;audio.controls=true;audio.preload='none';card.append(f(k==='skill'?(c.skills.find(s=>s.id===c.skillVoiceTargets?.[i])?.name||'共通'):'ボイス '+(i+1),audio))}if(!clips.length)card.append(make('p','なし'));row.append(card)}voiceGroup.append(row)}
 }
 section.append(make('p',changes?'変更項目 '+changes+'件（黄色で表示）':'キャラクター内容に変更はありません。',changes?'compare-change-summary':'hint'),table,make('p','立ち絵：'+(portraitChanged?'変更あり':'変更なし'),portraitChanged?'compare-change-summary':'hint'),pictures,voiceGroup);return section;
}
function recordTime(x){const v=x?.source==='manual'&&Number.isFinite(Date.parse(x.claimedReceivedAt))?x.claimedReceivedAt:x?.receivedAt;return Number.isFinite(Date.parse(v))?Date.parse(v):0}
function receiptDate(value){try{return new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}).format(new Date(value))}catch{return value||'日時不明'}}
let selected='',filter='pending';
function render(container,ctx){
 const {project,mark,status}=ctx;const rules=root.TowerRules;project.applicationConfig??={enabled:true,endpoint:''};const conf=project.applicationConfig;
 let checkbox=make('input');checkbox.type='checkbox';checkbox.checked=conf.enabled;checkbox.onchange=()=>{conf.enabled=checkbox.checked;mark()};
 let ep=make('input');ep.type='url';ep.value=conf.endpoint;ep.placeholder='https://.../api/applications';ep.oninput=()=>{conf.endpoint=ep.value.trim();mark()};
 const human=make('input');human.type='text';human.value=conf.humanSiteKey||'';human.placeholder='Turnstileのサイトキー（公開可能）';human.maxLength=100;const humanSwitch=make('input');humanSwitch.type='checkbox';humanSwitch.checked=conf.requireHuman??!!conf.humanSiteKey;human.disabled=!humanSwitch.checked;humanSwitch.onchange=()=>{conf.requireHuman=humanSwitch.checked;project.resultConfig??={enabled:false,endpoint:''};project.resultConfig.requireHuman=conf.requireHuman;project.resultConfig.humanSiteKey=conf.humanSiteKey||'';human.disabled=!humanSwitch.checked;mark()};human.oninput=()=>{conf.humanSiteKey=human.value.trim();project.resultConfig??={enabled:false,endpoint:''};project.resultConfig.humanSiteKey=conf.humanSiteKey;mark()};const config=group('募集設定',f('応募受付を有効にする',checkbox),f('公開版のHTTPS応募受付先（任意）',ep),f('人間確認を有効にする（応募・結果共通、任意）',humanSwitch),f('人間確認サイトキー（公開用・両受付共通）',human),make('p','初期状態は人間確認なしです。受信回数・容量の制限は設定に関係なく有効。不正な送信が増えた場合は確認を有効にし、Supabaseにも同じ設定を反映するか、受付を停止してください。','hint'),root.TowerIntakeEditor.render(conf,mark,status),root.TowerIntakeEditor.remoteControls(ctx,'applications'),make('p','未設定でも提出用JSONの受け渡しは可能。外部受信先を設定・公開するまではローカルの受信テストのみ。設定変更は「変更を保存」してください。','hint'));
 const cloudOrigin=make('input');cloudOrigin.type='url';cloudOrigin.placeholder='https://あなたのユーザー名.github.io';cloudOrigin.value='https://yukiharu1230.github.io';const exportCloud=btn('Supabase設定JSONを書き出す',async()=>{try{if(ctx.hasDirty())throw Error('受付期間・公式名簿を先に保存してください。');const origin=cloudOrigin.value.trim().replace(/\/$/,'');if(new URL(origin).origin!==origin||!origin.startsWith('https://'))throw Error('公開サイトのHTTPS origin（パスなし）を入力してください。');const applicationConfig=root.TowerIntake.normalize(project.applicationConfig),resultConfig=root.TowerIntake.normalize(project.resultConfig);for(const p of [applicationConfig,resultConfig])if(p.enabled&&(!p.openAt||!p.closeAt))throw Error('公開受付を有効にした項目には開始・終了日時を設定してください。');const res=await fetch('/api/release',{cache:'no-store'});if(!res.ok)throw Error('公開版情報を取得できません');const {release,official}=await res.json();download({origin,release,applicationConfig,resultConfig,official,maxBytes:512*1024*1024},'TOB_INTAKE_CONFIG.json');status('Supabaseに設定するJSONを保存しました。秘密鍵は含みません。')}catch(e){status(e.message,true)}},'primary');config.append(group('Supabase用・受付設定の書出',f('公開サイトのorigin（GitHub Pagesのホストだけ）',cloudOrigin),exportCloud,make('p','募集・結果期間、現在の公式名簿を受信サーバーへ設定します。GitHub PagesとSupabaseの両方を更新してください。','hint')));const settings=make('details',undefined,'application-settings');settings.append(make('summary','募集設定（'+root.TowerIntake.state(conf).text+'・'+(conf.endpoint?'外部URL設定済み':'外部URL未設定')+'）'),config);const controls=make('div',undefined,'application-toolbar');const sel=make('select');for(const [v,n] of [['pending','確認待ち'],['approved','採用済み'],['rejected','見送り'],['all','すべて']]){let o=make('option',n);o.value=v;sel.append(o)}sel.value=filter;const search=make('input');search.placeholder='名前・役割・IDで検索';const file=make('input');file.type='file';file.accept='.json,application/json';file.multiple=true;file.hidden=true;file.id='application-upload';
 const list=make('div',undefined,'application-list'),detail=make('div',undefined,'application-detail'),info=make('p','受信一覧を読み込み中…','hint');let rows=[];
 const refresh=async()=>{try{const data=await call('../api/applications');rows=(data.applications||[]).sort((a,b)=>recordTime(b)-recordTime(a)||b.receiptId.localeCompare(a.receiptId));info.textContent='確認待ち '+rows.filter(x=>x.status==='pending').length+'件 ／ 全 '+rows.length+'件';draw();if(selected&&rows.some(x=>x.receiptId===selected))await inspect(selected);else detail.replaceChildren(make('p','応募を選択して詳細を確認してください。','hint'))}catch(e){info.textContent=e.message;status('受信箱は運営サーバーで起動してください。',true)}};
 function isResubmission(x){return rows.some(y=>y.characterId===x.characterId&&y.receiptId!==x.receiptId&&(recordTime(y)<recordTime(x)||recordTime(y)===recordTime(x)&&y.receiptId<x.receiptId))}
 function draw(){list.replaceChildren();const q=search.value.trim().toLowerCase();const found=rows.filter(x=>(filter==='all'||filter===x.status)&&[x.name,R.roleDisplay(x),x.creator,x.characterId,x.receiptId].join(' ').toLowerCase().includes(q));if(!found.length)list.append(make('p','該当する応募はありません。','hint'));for(const x of found){let b=btn('',()=>inspect(x.receiptId),'record'+(selected===x.receiptId?' active':''));const heading=make('strong',x.name+'（'+x.rank+'）');if(isResubmission(x))heading.append(make('span','再応募','resubmission-tag'));if(x.withdrawalRequested)heading.append(make('span','削除希望','resubmission-tag'));b.append(heading,make('small',label[x.status]+' / '+R.roleDisplay(x)+' / '+(x.creator||'活動名未記入')));list.append(b)}}
 async function inspect(id){selected=id;draw();detail.replaceChildren(make('p','詳細を読込中…','hint'));try{const data=await call('../api/applications/'+id);if(selected!==id||!container.contains(detail))return;const d=data.application,s=d.submission,c=s.character,a=s.applicant||{};const img=make('img');img.src=c.portraitData;img.alt=c.name;const art=make('div',undefined,'application-preview');art.append(img,make('span',c.name+'　'+c.rank+' ／ '+R.roleDisplay(c)));const points=make('p','評価点 '+rules.characterPoints(c)+' / '+rules.ranks[c.rank].points+'　コスト '+rules.ranks[c.rank].cost,'pointbar');let basics=make('p','HP '+c.hp+'　攻撃 '+c.atk+'　防御 '+c.def+'　素早さ '+c.spd);
 const who=group('応募者情報',make('p','活動名：'+(a.creator||'未記入')),make('p','活動ページ：'+(a.profile||'未記入')),make('p','備考：'+(a.note||'なし')),make('p',d.claimedReceivedAt?'元ファイル記載：'+d.claimedReceivedAt+' ／ '+(d.claimedSeason||'')+'（手動確認用）':'' ,'hint'),make('p','固定ID '+c.id+' / 受信 '+d.receivedAt+' / 利用同意 '+s.consentAt+' / '+(d.season||'旧形式')+' / '+(d.source==='manual'?'手動取込':'直接受信')+(d.inWindow===false?'（期間外）':''),'hint'));
 const skills=group('手動スキル',...(c.skills.length?c.skills.map(x=>{let e=make('div',undefined,'skill');e.append(make('strong',x.name+'　CT '+x.ct+'　評価点 '+rules.skillCost(x)),...x.effects.map(y=>make('p',rules.describe(y))));return e}):[make('p','なし')]));
 const passives=group('パッシブ',...(c.passives.length?c.passives.map(x=>make('p',rules.describePassive(x))):[make('p','なし')]));
 let audio=group('戦闘ボイス（MP3・任意）');for(const [k,v] of Object.entries(c.voiceData||{})){for(const [i,src] of root.TowerSubmissionMedia.voiceList(v).entries()){const x=make('audio');x.controls=true;x.preload='none';x.src=src;audio.append(f((voices[k]||k)+' '+(i+1)+(k==='skill'?'：'+(c.skills.find(s=>s.id===c.skillVoiceTargets?.[i])?.name||'共通'):''),x))}}if(!root.TowerSubmissionMedia.voiceCount(c))audio.append(make('p','登録なし'));
 let actions=group('審査　'+label[d.status],btn('提出JSONを保存',()=>download(s,c.id+'.tobchar.json')));const current=project.characters.find(x=>(x.id===c.id||x.sourceApplicationId===c.id));if(current)actions.append(make('p','同じ固定IDの公式キャラ：'+current.name+(current.registration?'（再応募として差し替え可）':'（既存公式IDを保護）'),'hint'));
 let reviewing=false;async function review(action){if(reviewing)return;if(['approve','revoke'].includes(action)&&ctx.hasDirty()){status('未保存の制作データがあります。先に保存してください。',true);return}if(action==='approve'&&current&&!current.registration){status('元からある公式キャラは応募から置換できません。',true);return}reviewing=true;
 try{const result=await call('../api/applications/'+id+'/review',{action,revision:ctx.revision(),replace:!!current});if(result.project){ctx.acceptProject(result.project);status(action==='revoke'?'採用を取り消し、確認待ちに戻しました。ゲーム画面を再読込してください。':'採用して公式キャストに反映しました。ゲーム画面を再読込してください。');return}status('審査結果を更新しました。');await refresh()}catch(e){status(e.message,true)}finally{reviewing=false}}
 if(d.status==='pending')actions.append(btn(current?'再応募を採用・差替':'採用して公式登録',()=>review('approve'),'primary'),btn('見送り',()=>review('reject'),'danger'));if(d.status==='rejected')actions.append(btn('確認待ちに戻す',()=>review('reopen')));
 if(d.status==='approved'&&current?.registration&&current.sourceApplicationId===c.id&&(!current.registration.receiptId||current.registration.receiptId===id))actions.append(btn('採用取消',()=>review('revoke'),'danger'),make('p','公式キャストから外し、応募を確認待ちに戻します。データと素材は保持されます。','hint'));
 // Only never-approved submissions are eligible. An official cast's history stays intact.
 const deleteAllowed=['pending','rejected'].includes(d.status)&&!d.approvedCastId&&!d.revokedAt&&!(current?.registration&&(!current.registration.receiptId||current.registration.receiptId===id));
 if(deleteAllowed){
  const deletion=btn('応募データを完全削除',async()=>{
   if(reviewing)return;if(ctx.hasDirty()){status('未保存の制作データを先に保存してください。',true);return}
   if(!confirm('「'+c.name+'」の選択中の応募を完全削除します。'+(conf.endpoint?'Supabaseの受信データも削除します。':'')+'\n画像・ボイスを含む応募内容が消え、元に戻せません。別の応募や公式キャストは削除しません。\n本当に削除しますか？'))return;
   reviewing=true;deletion.disabled=true;
   try{const result=await call('../api/applications/'+id+'/delete',{confirmReceipt:id,revision:ctx.revision()});if(selected===id)selected='';await refresh();status(result.remote==='local-only'?'応募データを削除しました。':result.remote==='absent'?'応募データを削除しました（外部には保存されていませんでした）。':'マネージャーとSupabaseの応募データを削除しました。')}catch(e){status(e.message,true)}finally{reviewing=false;deletion.disabled=false}
  },'danger');actions.append(deletion,make('p','完全削除は取り消せません。採用されたことのある応募と他の再応募は保持します。','hint'));
 }else{actions.append(make('p','採用履歴のある応募は完全削除できません。公式キャストの公開状態はキャラクター画面で変更できます。','hint'));}
 const links=group('公開プロフィール（採用時に公開）',make('p','X：'+(c.publicProfile?.x||'未記入')),make('p','YouTube：'+(c.publicProfile?.youtube||'未記入')),make('p','応募者情報の活動ページは公開されません。','hint'));
 const versions=rows.filter(x=>x.characterId===c.id&&x.receiptId!==id);
 let comparison=null;
 if(versions.length){
  comparison=make('details',undefined,'section application-compare-panel');comparison.open=true;comparison.append(make('summary','再応募比較（同じ固定ID）'));const selectVersion=make('select');selectVersion.id='application-compare-version';
  for(const v of versions){const o=make('option',receiptDate(recordTime(v))+' ／ '+v.name+' ／ '+label[v.status]);o.value=v.receiptId;selectVersion.append(o)}
  const older=versions.find(v=>recordTime(v)<recordTime(d));if(older)selectVersion.value=older.receiptId;
  const comparisonBody=make('div',undefined,'application-compare-content');let requestNumber=0;
  async function loadComparison(){const seq=++requestNumber;comparisonBody.replaceChildren(make('p','比較対象を読み込み中…','hint'));try{const v=await call('../api/applications/'+selectVersion.value);if(seq!==requestNumber||selected!==id||!comparison.isConnected)return;comparisonBody.replaceChildren(comparedSubmission(d,v.application))}catch(e){comparisonBody.replaceChildren(make('p',e.message,'error'))}}
  selectVersion.onchange=loadComparison;comparison.append(make('p','再応募の内容を比較します。変更箇所は黄色で表示されます。','hint'),f('比較対象の応募',selectVersion),comparisonBody);setTimeout(loadComparison,0);
 }
 const localManager=!root.TOB_PARTICIPANT_ONLY&&location.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(location.hostname);
 detail.replaceChildren(art,points,basics,actions,...(comparison?[comparison]:[]),who,links,skills,passives,audio,...(localManager?[mountBalance(c,project,ctx)]:[]));
 }catch(e){detail.replaceChildren(make('p',e.message,'error'))}}
 const syncButton=btn('新着応募を取得',async()=>{syncButton.disabled=true;status('新着応募を確認中…');try{const r=await call('../api/applications/sync',{});if(r.latest){selected=r.latest;filter='all';sel.value=filter}await refresh();const error=r.errors?.length?(' ／ 失敗 '+r.errors.length+'件：'+r.errors[0].error):'';status('新着 '+r.imported+'件 ／ 取込済み '+r.skipped+'件'+(r.remaining?' ／ 残り '+r.remaining+'件（もう一度取得）':'')+error,!!error)}catch(e){status(e.message,true)}finally{syncButton.disabled=false}},'primary');
 search.oninput=draw;sel.onchange=()=>{filter=sel.value;draw()};controls.append(sel,search,syncButton,btn('一覧更新',refresh),btn('提出JSONを取り込む',()=>file.click()),file);
 file.onchange=async()=>{let ok=0,skipped=0,fail=[];for(const z of Array.from(file.files||[])){try{if(z.size>14*1024*1024)throw Error('14MBを超えています');let payload=JSON.parse(await z.text());const r=await call('../api/applications/import',payload);if(r.duplicate){skipped++;continue}ok++;selected=r.receiptId;filter='all';sel.value=filter}catch(e){fail.push(z.name+'：'+e.message)}}file.value='';await refresh();status('新着 '+ok+'件 ／ 取込済み '+skipped+'件'+(fail.length?' ／ '+fail.join(' ／ '):'。'),!!fail.length)};
 const split=make('div',undefined,'application-layout');split.append(list,detail);container.replaceChildren(make('h2','応募受付・採用管理'),make('p','受信したデータは確認待ちに保存され、採用ボタンを押すまでゲームに反映されません。','hint'),settings,controls,info,split);refresh()
}
root.TowerApplicationsEditor={render,destination,submit,download};
})(globalThis);
