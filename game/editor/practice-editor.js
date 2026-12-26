// The battle iframe is ephemeral and cannot access the editor's storage.
(function(root){'use strict';function missing(c,participant){const errors=TowerRules.characterErrors(c);if(typeof c.name!=='string'||!c.name.trim()||c.name.length>60)errors.push('キャラクター名を入力してください');if(typeof c.role!=='string'||!TowerRules.roleDisplay(c)||c.role.length>60)errors.push('役割を入力してください');if(!c.portraitData&&(participant||!c.image))errors.push('立ち絵を読み込み、位置を確定してください');return errors}
function update(c,{participant}){const launch=document.getElementById('practice-start'),note=document.getElementById('practice-validation');if(!launch||!note)return;const errors=missing(c,participant);launch.disabled=errors.length>0;note.textContent=errors.join(' ／ ')||'戦闘テスト可能';note.classList.toggle('ready',!errors.length)}
function mount(section,c,{status,participant,mediaConfig}){
 const opts=document.createElement('div');opts.className='practice-options';
 const label=document.createElement('label');label.textContent='開始時の状況';
 const mode=document.createElement('select');mode.id='practice-mode';for(const [id,name] of [['normal','通常（全員HP満タン）'],['rescue','回復・蘇生（A負傷／B戦闘不能）'],['effects','異常・強化解除（毒・弱体／敵防御上昇）']])mode.add(new Option(name,id));label.append(mode);
 const autoLabel=document.createElement('label'),auto=document.createElement('input');auto.type='checkbox';auto.checked=true;auto.id='practice-auto';autoLabel.className='check-row';autoLabel.append(auto,'ダミー2人は自動防御');
 const launch=document.createElement('button');launch.type='button';launch.className='primary';launch.id='practice-start';launch.textContent='案山子と戦闘テスト';opts.append(label,autoLabel,launch);const ready=document.createElement('p');ready.id='practice-validation';ready.className='practice-validation';section.append(opts,ready);
 launch.onclick=()=>{try{
  const errors=missing(c,participant);if(errors.length)throw Error(errors.join(' ／ '));TowerSubmissionMedia.validateCharacter(c,{allowMissingPortrait:!participant});
  const character=JSON.parse(JSON.stringify(c));if(participant&&!character.portraitData)character.image='';const data={type:'tob-practice-start',character,mediaConfig,options:{mode:mode.value,auto:auto.checked}};
  const overlay=document.createElement('dialog');overlay.className='practice-dialog';overlay.setAttribute('aria-label','案山子戦闘テスト');
  const head=document.createElement('div');head.className='practice-toolbar';const title=document.createElement('strong');title.textContent='TRAINING ／ 案山子戦闘テスト';const reset=document.createElement('button');reset.textContent='最初から試す';const close=document.createElement('button');close.textContent='作成画面に戻る ×';head.append(title,reset,close);
  const frame=document.createElement('iframe');frame.title='戦闘テスト';frame.setAttribute('sandbox','allow-scripts');frame.src='../practice.html';frame.onload=()=>frame.contentWindow?.postMessage(data,'*');
  overlay.append(head,frame);document.body.append(overlay);
  const onMessage=e=>{if(e.source===frame.contentWindow&&e.data?.type==='tob-practice-close')overlay.close()};window.addEventListener('message',onMessage);
  overlay.addEventListener('close',()=>{window.removeEventListener('message',onMessage);frame.src='about:blank';overlay.remove();launch.focus()},{once:true});close.onclick=()=>overlay.close();reset.onclick=()=>{frame.src='../practice.html?retry='+Date.now()};
  overlay.showModal();status('練習戦闘を開始しました。')
 }catch(e){status(e.message,true)}};
}root.TowerPracticeEditor={mount,update}})(globalThis);
