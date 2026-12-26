/* User-supplied ChainQuest audio. Paths only; no synthesis and no external downloads.
   One-time defaults preserve custom assignments and respect later intentional silence. */
(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.TowerAudioPreset=api})(globalThis,()=>{
'use strict';
const version=1,base='assets/audio/chainquest/';
const bgmLabels={home:'ホーム・編成',battle:'通常戦闘'};
const seLabels={attack:'攻撃',skill:'スキル',damage:'被ダメージ',victory:'勝利',defeat:'敗北',defend:'防御',heal:'回復・蘇生',buff:'強化',debuff:'弱体',cleanse:'解除',blind:'暗闇',burn:'火傷',burnTick:'火傷ダメージ',poison:'毒',poisonTick:'毒ダメージ',paralysis:'麻痺',paralysisSkip:'麻痺・行動不能',confusion:'混乱',confusionSelfAttack:'混乱・自傷',silence:'沈黙',curse:'呪い',confirm:'決定',cancel:'キャンセル',skillFail:'不発・失敗'};
const defaults={bgm:Object.fromEntries(Object.keys(bgmLabels).map(k=>[k,base+'common_bgm_'+k+'.mp3'])),se:Object.fromEntries(Object.keys(seLabels).map(k=>[k,base+'common_se_'+k+'.mp3']))};
// ChainQuest source settings are per-track gains multiplied by the player's master volume.
const bgmGainByName=Object.freeze({common_bgm_home:50,common_bgm_adventure:50,common_bgm_battle:30,common_bgm_victory:100,common_bgm_defeat:100,bgm_enemies_E004:100,bgm_enemies_E012:25,bgm_enemies_E022:100,bgm_enemies_E084:50,bgm_enemies_E085:40,bgm_enemies_E087:40,bgm_enemies_E124:50,bgm_enemies_E125:50});
function bgmGain(path){const name=typeof path==='string'&&path.startsWith(base)&&path.endsWith('.mp3')?path.slice(base.length,-4):'';return (bgmGainByName[name]??100)/100}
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
return {version,bgmLabels,seLabels,defaults,bosses,bgmGain,runtime,floorBGM,apply};
});
