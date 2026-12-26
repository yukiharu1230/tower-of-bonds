/* Tower of Bonds local uploaded-media playback. No remote audio or generation. */
(function(root){'use strict';
 const AUDIO=/^assets\/[a-z0-9_\-./]+\.(mp3|wav|ogg|m4a)$/i,KEY='tower_media_settings_v1';
 const types=['bgm','se','voice'], defaults={bgm:50,se:75,voice:85};
 let config={bgm:{},se:{}},settings={...defaults},unlocked=false,initialized=false,wanted='',bgm=null,current='',voice=null,se=new Set(),mountNode=null;
 let priority=[],priorityActive=false,priorityToken=0;
 const safe=p=>typeof p==='string'&&((AUDIO.test(p)&&!p.includes('..')&&!p.includes('//'))||!!root.TowerLocalRoster?.isAllowedAudio?.(p)||!!root.TowerPractice?.isAllowedAudio?.(p));
 function load(){try{const s=JSON.parse(root.localStorage.getItem(KEY)||'{}');for(const k of types)if(Number.isFinite(s[k]))settings[k]=Math.min(100,Math.max(0,Math.round(s[k])))}catch{}}
 function store(){try{root.localStorage.setItem(KEY,JSON.stringify(settings))}catch{}}
 function trackVolume(kind,path){return settings[kind]/100*(kind==='bgm'?(root.TowerAudioPreset?.bgmGain?.(path)??1):1)}
 function setVolume(kind,value){if(!types.includes(kind)||!Number.isFinite(+value))return;settings[kind]=Math.min(100,Math.max(0,Math.round(+value)));if(kind==='bgm'&&bgm)bgm.volume=trackVolume('bgm',current);if(kind==='voice'&&voice)voice.volume=settings[kind]/100;if(kind==='se')for(const a of se)a.volume=settings[kind]/100;store()}
 function create(path,kind){try{const a=new root.Audio(path);a.preload='none';a.volume=trackVolume(kind,path);return a}catch{return null}}
 function clear(a){if(!a)return;try{a.pause();a.removeAttribute('src');a.load()}catch{}}
 function attempt(a){if(!a)return Promise.resolve(false);try{return Promise.resolve(a.play()).then(()=>true,()=>false)}catch{return Promise.resolve(false)}}
 function unlock(){if(unlocked)return;unlocked=true;if(wanted)music(wanted)}
 function init(value={}){config=value&&typeof value==='object'?value:{};
 if(!initialized){initialized=true;load();if(root.document){root.document.addEventListener('pointerdown',unlock,{capture:true});root.document.addEventListener('keydown',unlock,{capture:true})}}return api}
 function music(path){if(!safe(path)){stopMusic();return Promise.resolve(false)}
 wanted=path;if(!unlocked)return Promise.resolve(false);
 if(bgm&&current===path){if(bgm.paused)return attempt(bgm);return Promise.resolve(true)}
 clear(bgm);bgm=create(path,'bgm');current=path;if(!bgm)return Promise.resolve(false);bgm.loop=true;return attempt(bgm)
 }
 function stopMusic(){wanted=current='';clear(bgm);bgm=null}
 function play(kind,path,queuedToken=null){if(kind==='bgm')return music(path);if(kind==='voice'&&queuedToken===null)cancelPriority();
 if(!unlocked||!safe(path)||!['se','voice'].includes(kind)||settings[kind]===0)return Promise.resolve(false);
 const a=create(path,kind);if(!a)return Promise.resolve(false);
 if(kind==='voice'){clear(voice);voice=a;a.addEventListener('ended',()=>{if(voice===a)voice=null},{once:true});a.addEventListener('error',()=>{if(voice===a)voice=null},{once:true});if(queuedToken!==null){const done=()=>finishPriority(queuedToken);a.addEventListener('ended',done,{once:true});a.addEventListener('error',done,{once:true})}}
 else{if(se.size>=6){let old=se.values().next().value;clear(old);se.delete(old)}se.add(a);const done=()=>se.delete(a);a.addEventListener('ended',done,{once:true});a.addEventListener('error',done,{once:true})}
 return attempt(a).then(ok=>{if(!ok){if(kind==='voice'&&voice===a)voice=null;se.delete(a);clear(a)}return ok})
 }
 function cancelPriority(){priority=[];priorityActive=false;priorityToken++}
 function finishPriority(token){if(token!==priorityToken||!priorityActive)return;priorityActive=false;startPriority()}
 function startPriority(){if(priorityActive||!priority.length)return;priorityActive=true;const token=++priorityToken;play('voice',priority.shift(),token).then(ok=>{if(!ok)finishPriority(token)})}
 function voiceChoices(character,event,skillId){const c=character?.data||character,raw=c?.voices?.[event],list=(Array.isArray(raw)?raw:[raw]).map((path,i)=>({path,target:c?.skillVoiceTargets?.[i]||''})).filter(x=>safe(x.path));if(event!=='skill')return list.map(x=>x.path);if(!skillId)return [];const exact=list.filter(x=>x.target===skillId);return (exact.length?exact:list.filter(x=>!x.target)).map(x=>x.path)}
 function battleVoice(event,character,skillId){const candidates=Array.isArray(character)?character.filter(c=>voiceChoices(c,event,skillId).length):[character];if(!candidates.length)return;const chosen=candidates.length===1?candidates[0]:candidates[Math.floor(Math.random()*candidates.length)];const available=voiceChoices(chosen,event,skillId);if(!available.length)return;const path=available[Math.floor(Math.random()*available.length)];if(event==='defeat'||event==='victory'){if(priority.length<8)priority.push(path);startPriority()}else if(!priorityActive&&!priority.length)play('voice',path)}
 function battle(event,character,skillId){const common=config.se?.[event];if(common)play('se',common);battleVoice(event,character,skillId)}
 function stop(kind){if(kind==='bgm'){stopMusic();return}if(kind==='voice'){cancelPriority();clear(voice);voice=null;return}if(kind==='se'){for(const a of se)clear(a);se.clear()}}
 function stopEffects(){stop('voice');stop('se')}
 function mount(container){if(!root.document||!container||mountNode)return mountNode;
 const host=root.document.createElement('div');host.className='tob-sound-settings';const toggle=root.document.createElement('button');toggle.type='button';toggle.textContent='♪ 音量';toggle.className='tob-sound-toggle';toggle.setAttribute('aria-expanded','false');const panel=root.document.createElement('div');panel.className='tob-sound-panel';panel.hidden=true;const heading=root.document.createElement('strong');heading.textContent='サウンド設定';panel.append(heading);
 for(const [kind,label] of [['bgm','BGM'],['se','効果音'],['voice','ボイス']]){const line=root.document.createElement('label'),title=root.document.createElement('span'),range=root.document.createElement('input'),output=root.document.createElement('output');title.textContent=label;range.type='range';range.min=0;range.max=100;range.value=settings[kind];range.setAttribute('aria-label',label+'音量');output.textContent=settings[kind]+'%';range.addEventListener('input',()=>{setVolume(kind,range.value);output.textContent=settings[kind]+'%'});line.append(title,range,output);panel.append(line)}
 toggle.addEventListener('click',()=>{panel.hidden=!panel.hidden;toggle.setAttribute('aria-expanded',String(!panel.hidden))});const close=root.document.createElement('button');close.type='button';close.textContent='閉じる';close.addEventListener('click',()=>{panel.hidden=true;toggle.setAttribute('aria-expanded','false')});panel.append(close);host.append(toggle,panel);container.append(host);mountNode=host;return host;
 }
 const api={init,play,battle,battleVoice,voiceChoices,music,stopMusic,stop,stopEffects,mount,setVolume,getSettings:()=>({...settings}),getConfig:()=>config,isSafe:safe};
 root.TowerMedia=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
