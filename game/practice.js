/* Isolated practice data; uses the same combat engine as the tower. */
(function(root,factory){const api=factory(typeof module==='object'?require('./engine'):root.Tower,typeof module==='object'?require('./submission-media'):root.TowerSubmissionMedia);if(typeof module==='object')module.exports=api;else root.TowerPractice=api})(globalThis,(T,SM)=>{
'use strict';
const clone=v=>JSON.parse(JSON.stringify(v)),practiceImages={enemy:'assets/practice-target.svg',dummy:'assets/practice-ally.svg'};
const asset=(p,kind)=>typeof p==='string'&&/^assets\/[A-Za-z0-9_./-]+\.(png|webp|jpg|jpeg|svg|mp3|wav|ogg|m4a)$/i.test(p)&&!p.includes('..')&&!p.includes('//')&&(kind==='audio'?/\.(mp3|wav|ogg|m4a)$/i:/\.(png|webp|jpg|jpeg|svg)$/i).test(p);
const modes=['normal','rescue','effects'];
let allowed=new Set();
function build(src,opts={}){
 const c=clone(src);const errs=T.characterErrors(c);if(typeof c.name!=='string'||!c.name.trim()||c.name.length>60)errs.push('名前を入力してください');if(typeof c.role!=='string'||!T.roleDisplay(c)||c.role.length>60)errs.push('役割を入力してください');if(!c.portraitData&&!asset(c.image,'image'))errs.push('立ち絵を確定してください');if(errs.length)throw Error(errs.join(' ／ '));
 const char={id:'PRACTICE_MAIN',name:String(c.name||'作成中のキャラ').slice(0,60),role:String(T.roleDisplay(c)||'練習').slice(0,66),rank:c.rank,hp:c.hp,atk:c.atk,def:c.def,spd:c.spd,skills:clone(c.skills||[]),passives:clone(c.passives||[]),image:practiceImages.dummy,portraitMode:'card',voices:{}};
 if(c.orderPortrait!==undefined)char.orderPortrait=clone(c.orderPortrait);
 if(c.portraitData){SM.portraitData(c.portraitData);char.image=c.portraitData}else if(asset(c.image,'image')){char.image=c.image;char.portraitMode=c.portraitMode==='card'?'card':''}
 SM.validateSkillVoiceTargets(c);if(c.skillVoiceTargets!==undefined)char.skillVoiceTargets=clone(c.skillVoiceTargets);let bytes=0;allowed=new Set();for(const key of SM.VOICE){let clips=SM.voiceList(c.voices?.[key]).filter(p=>asset(p,'audio'));for(const clip of SM.voiceList(c.voiceData?.[key])){bytes+=SM.voiceBytes(clip).length;if(bytes>4*1024*1024)throw Error('ボイス合計4MBまでです。');allowed.add(clip);clips.push(clip)}char.voices[key]=clips.slice(0,3)}
 const mode=modes.includes(opts.mode)?opts.mode:'normal',auto=opts.auto!==false;
 const dummy=(id,name)=>({id,name,role:'練習用',rank:'D',hp:60,atk:10,def:8,spd:10,skills:[],passives:[],image:practiceImages.dummy,portraitMode:'card'});
 const chars=[char,dummy('PRACTICE_A','ダミー A'),dummy('PRACTICE_B','ダミー B')];
 const floors=[{floor:1,id:'PRACTICE_TARGET',name:'訓練用案山子',zone:'練習場',image:practiceImages.enemy,background:'tower.jpg',hp:500,atk:12,defense:5,spd:8,pattern:mode==='effects'?'poison':'normal',resists:{},enemySkills:[]}];
 const run={version:T.VERSION,lab:true,practice:true,localOnly:true,floor:1,cleared:0,totalTurns:0,party:chars.map((x,i)=>({id:x.id,hp:mode==='rescue'&&i===2?0:mode!=='normal'&&i===1?15:x.hp,turns:0,ready:{}}))};
 return {chars,floors,run,mode,auto};
}
function initialize(b,mode){if(mode==='effects'){b.enemy.effects.push({type:'buff',stat:'def',value:30,remaining:3,appliedAt:0});b.party[1].effects.push({type:'poison',value:4,remaining:3,tickCap:20,appliedAt:0},{type:'debuff',stat:'atk',value:20,remaining:3,appliedAt:0})}b.log.push('練習戦闘：'+(mode==='rescue'?'ダミーAは負傷、Bは戦闘不能。':mode==='effects'?'ダミーAに毒・弱体、案山子に防御上昇。':'全員HP満タン。')+' 記録・応募には反映されません。')}
return {build,initialize,isAllowedAudio:p=>allowed.has(p),isDummy:a=>/^PRACTICE_[AB]$/.test(a?.id||'')};
});
