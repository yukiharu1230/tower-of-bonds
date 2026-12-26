/* Common validation for deliberately submitted portrait and battle-voice bytes. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TowerSubmissionMedia=api})(globalThis,function(){'use strict';
const MB=1024*1024,VOICE=['attack','skill','damage','victory','defeat'];
const ascii=(b,o,n)=>String.fromCharCode(...b.subarray(o,o+n));
function decode(data,mime,max){const m=typeof data==='string'&&/^data:([^;,]+);base64,([A-Za-z0-9+/]+={0,2})$/.exec(data);if(!m||m[1]!==mime||m[2].length%4!==0||m[2].length>Math.ceil(max/3)*4)throw Error('素材の形式または容量が正しくありません。');let b;try{b=Uint8Array.from(atob(m[2]),c=>c.charCodeAt(0))}catch{throw Error('素材データが不正です。')}if(!b.length||b.length>max)throw Error('素材の容量が上限を超えています。');return b}
function pngInfo(b){if(b.length<33||ascii(b,0,8)!=='\x89PNG\r\n\x1a\n'||ascii(b,12,4)!=='IHDR')return null;let d=new DataView(b.buffer,b.byteOffset,b.byteLength);return {width:d.getUint32(16),height:d.getUint32(20),alpha:[4,6].includes(b[25])}}
const crcTable=Uint32Array.from({length:256},(_,n)=>{let c=n;for(let i=0;i<8;i++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
function pngComplete(b){let v=new DataView(b.buffer,b.byteOffset,b.byteLength),idat=false;for(let i=8;i+12<=b.length;){const n=v.getUint32(i),type=ascii(b,i+4,4),end=i+8+n;if(end+4>b.length||!/^[A-Za-z]{4}$/.test(type))return false;if(i===8&&(type!=='IHDR'||n!==13)||i!==8&&type==='IHDR')return false;let crc=0xffffffff;for(let j=i+4;j<end;j++)crc=crcTable[(crc^b[j])&255]^(crc>>>8);if(((crc^0xffffffff)>>>0)!==v.getUint32(end))return false;if(type==='IDAT'&&n>0)idat=true;if(type==='IEND')return n===0&&idat&&end+4===b.length;i=end+4}return false}
function portraitData(data){const b=decode(data,'image/png',5*MB),p=pngInfo(b);if(!p||p.width!==960||p.height!==480||!pngComplete(b))throw Error('立ち絵は960×480の調整済みPNG（5MB以内）にしてください。');return b}
function portraitKind(b){if(pngInfo(b))return 'png';if(b.length<20||ascii(b,0,4)!=='RIFF'||ascii(b,8,4)!=='WEBP')return '';let d=new DataView(b.buffer,b.byteOffset,b.byteLength),size=d.getUint32(4,true)+8;if(size!==b.length)return '';let alpha=false,animated=false,image=false;for(let i=12;i+8<=size;){let type=ascii(b,i,4),n=d.getUint32(i+4,true),start=i+8;if(start+n>size)return '';if(type==='VP8X'){if(n<10)return '';alpha=alpha||!!(b[start]&16);animated=animated||!!(b[start]&2)}if(type==='VP8L'){if(n<5||b[start]!==47)return '';alpha=alpha||!!(b[start+4]&16);image=true}if(type==='VP8 ')image=true;if(type==='ALPH')alpha=true;if(type==='ANIM'||type==='ANMF')animated=true;i=start+n+(n&1)}return image&&alpha&&!animated?'webp':''}
function frameLength(b,i){if(i+4>b.length||b[i]!==255||(b[i+1]&224)!==224)return 0;const version=(b[i+1]>>3)&3,layer=(b[i+1]>>1)&3,r=(b[i+2]>>4)&15,s=(b[i+2]>>2)&3;if(version===1||layer!==1||r===0||r===15||s===3)return 0;const hz=[44100,48000,32000][s]/(version===3?1:version===2?2:4),kbps=(version===3?[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320]:[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160])[r];return Math.floor((version===3?144000:72000)*kbps/hz)+((b[i+2]>>1)&1)}
function isMP3(b){let start=0;if(b.length>=10&&ascii(b,0,3)==='ID3'){if([...b.subarray(6,10)].some(x=>x>127))return false;start=10+((b[6]<<21)|(b[7]<<14)|(b[8]<<7)|b[9]);if(b[5]&16)start+=10}for(let i=start;i<Math.min(b.length-4,start+4096);i++){let len=frameLength(b,i);if(!len||i+len>b.length)continue;let next=i+len;if(next===b.length||frameLength(b,next)&&next+frameLength(b,next)<=b.length||b.length-next===128&&ascii(b,next,3)==='TAG')return true}return false}
function voiceBytes(data){const b=decode(data,'audio/mpeg',MB);if(!isMP3(b))throw Error('戦闘ボイスは実際のMP3形式にしてください。');return b}
// Undefined and empty legacy references represent no voice; array values must contain 1–3 strings.
function voiceList(value){if(value===undefined||value==='')return [];const list=Array.isArray(value)?value:[value];if(list.length<1||list.length>3||list.some(x=>typeof x!=='string'||!x))throw Error('各場面のボイスは3本までです。');return list.slice()}
function voiceCount(c){return Object.values(c.voiceData||{}).reduce((n,d)=>n+voiceList(d).length,0)}
// The three skill clips remain a single ordered group. Each clip may be
// bound to one authored skill ID; '' means a shared fallback (legacy files).
function skillVoiceTargets(c){const n=voiceList(c.voices?.skill).length+voiceList(c.voiceData?.skill).length;return Array.from({length:n},(_,i)=>c.skillVoiceTargets?.[i]||'')}
function validateSkillVoiceTargets(c){const n=voiceList(c.voices?.skill).length+voiceList(c.voiceData?.skill).length;if(n>3)throw Error('スキルボイスは3本までです。');const v=c.skillVoiceTargets;if(v===undefined)return;if(!Array.isArray(v)||v.length!==n||v.some(x=>typeof x!=='string'||(x!==''&&!(c.skills||[]).some(s=>s.id===x))))throw Error('スキルボイスの割り当てが不正です。')}
function remapSkillVoiceTargets(c,ids){if(c.skillVoiceTargets!==undefined){const v=skillVoiceTargets(c).map(x=>x?(ids.get(x)||''):'');if(v.some(Boolean))c.skillVoiceTargets=v;else delete c.skillVoiceTargets}}
function validateVoices(c){validateSkillVoiceTargets(c);let total=0;const v=c.voiceData;if(v===undefined)return;if(!v||typeof v!=='object'||Array.isArray(v))throw Error('ボイスデータ形式が不正です。');for(const [k,d] of Object.entries(v)){if(!VOICE.includes(k))throw Error('ボイス種別が不正です。');const list=voiceList(d);if(!list.length)throw Error('ボイスデータ形式が不正です。');for(const item of list){total+=voiceBytes(item).length;if(total>4*MB)throw Error('ボイス合計4MBまでです。')}}}
function validateCharacter(c,{allowMissingPortrait=false}={}){if(!allowMissingPortrait||c.portraitData!==undefined&&c.portraitData!=='')portraitData(c.portraitData);validateVoices(c);return true}
// Optional links expressly supplied for the adopted character's public detail only.
function normalizePublicProfile(profile){
 if(profile===undefined)return undefined;
 if(!profile||typeof profile!=='object'||Array.isArray(profile)||Object.keys(profile).some(k=>!['x','youtube'].includes(k)))throw Error('公開プロフィールの形式が無効です。');
 const result={};
 for(const k of ['x','youtube']){
  const raw=profile[k];if(raw===undefined||raw==='')continue;
  if(typeof raw!=='string'||raw.length>300||/[\x00-\x20\x7f\\]/.test(raw)||!/^https:\/\//i.test(raw))throw Error('公開リンクはSNSのHTTPSプロフィールURLを入力してください。');
  let u,seg;try{u=new URL(raw);seg=decodeURIComponent(u.pathname)}catch{throw Error('公開リンクが無効です。')}
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash)throw Error('公開リンクには認証情報・検索条件・フラグメントを含めないでください。');
  if(k==='x'){
   if(!['x.com','twitter.com','www.twitter.com','www.x.com'].includes(u.hostname)||!/^\/[A-Za-z0-9_]{1,15}\/?$/.test(seg)||/^(home|explore|search|intent|share|settings|login|signup|logout|i|about|tos|privacy|help|messages|notifications|compose|hashtag)$/i.test(seg.replace(/^\/|\/$/g,'')))throw Error('XはアカウントのプロフィールURLを入力してください。');
  }else if(!['youtube.com','www.youtube.com'].includes(u.hostname)||!/^\/(?:@[\p{L}\p{M}\p{N}_.-]{1,30}|channel\/UC[A-Za-z0-9_-]{22}|(?:c|user)\/[\p{L}\p{M}\p{N}_.-]{1,100})\/?$/u.test(seg))throw Error('YouTubeはチャンネルのプロフィールURLを入力してください。');
  result[k]=u.href;
 }
 return Object.keys(result).length?result:undefined;
}
return {VOICE,portraitKind,portraitData,isMP3,voiceBytes,voiceList,voiceCount,skillVoiceTargets,validateSkillVoiceTargets,remapSkillVoiceTargets,validateVoices,validateCharacter,normalizePublicProfile};
});
