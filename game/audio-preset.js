/* User-supplied ChainQuest audio. Paths only; no synthesis and no external downloads.
   One-time defaults preserve custom assignments and respect later intentional silence. */
(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.TowerAudioPreset=api})(globalThis,()=>{
'use strict';
const version=1,base='assets/audio/chainquest/';
const bgmLabels={home:'ホーム・編成',battle:'通常戦闘'};
const seLabels={attack:'攻撃',skill:'スキル',damage:'被ダメージ',victory:'勝利',defeat:'敗北',defend:'防御',heal:'回復・蘇生',buff:'強化',debuff:'弱体',cleanse:'解除',blind:'暗闇',burn:'火傷',burnTick:'火傷ダメージ',poison:'毒',poisonTick:'毒ダメージ',paralysis:'麻痺',paralysisSkip:'麻痺・行動不能',confusion:'混乱',confusionSelfAttack:'混乱・自傷',silence:'沈黙',curse:'呪い',confirm:'決定',cancel:'キャンセル',skillFail:'不発・失敗'};
const defaults={bgm:Object.fromEntries(Object.keys(bgmLabels).map(k=>[k,base+'common_bgm_'+k+'.mp3'])),se:Object.fromEntries(Object.keys(seLabels).map(k=>[k,base+'common_se_'+k+'.mp3']))};
const bosses=Object.fromEntries(['E004','E012','E022','E084','E085','E087','E124','E125'].map(id=>[id,base+'bgm_enemies_'+id+'.mp3']));
function runtime(media={}){
 if(media.cqPresetVersion===version)return media;
 return {...media,bgm:{...defaults.bgm,...Object.fromEntries(Object.entries(media.bgm||{}).filter(([,v])=>v))},se:{...defaults.se,...Object.fromEntries(Object.entries(media.se||{}).filter(([,v])=>v))},cqPresetVersion:version}
}
function floorBGM(f,media){return f?.bgm||(media?.cqPresetVersion===version?'':bosses[f?.sourceId||f?.id])||''}
function apply(project,exists=()=>true){
 const m=project.media||{};if(m.cqPresetVersion===version)return false;
 const next=runtime(m);
 for(const kind of ['bgm','se'])for(const [key,p] of Object.entries(next[kind]))if(!exists(p)&&!m[kind]?.[key])throw Error('不足している共通音声：'+p);
 for(const f of project.floors||[]){const p=bosses[f.sourceId||f.id];if(!f.bgm&&p&&exists(p))f.bgm=p}
 project.media=next;return true
}
return {version,bgmLabels,seLabels,defaults,bosses,runtime,floorBGM,apply};
});
