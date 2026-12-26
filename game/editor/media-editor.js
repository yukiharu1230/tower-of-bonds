/* The same Manager handles all local media; uploads are explicit local files only. */
(function(root){'use strict';
 const VOICE={attack:'攻撃',skill:'スキル',damage:'被ダメージ',victory:'勝利',defeat:'戦闘不能'}, SE=TowerAudioPreset.seLabels, BGM=TowerAudioPreset.bgmLabels;
 const SM=root.TowerSubmissionMedia;
 const AUDIO=/\.(mp3|wav|ogg|m4a)$/i,IMG=/\.(png|jpg|jpeg|webp)$/i;
 const safe=p=>typeof p==='string'&&/^assets\/[a-z0-9_\-./]+$/i.test(p)&&!p.includes('..')&&!p.includes('//');
 let chosenCharacter='',chosenFloor=1,uploadKind='enemy',preview=null;
 function el(tag,cls,...children){const n=document.createElement(tag);if(cls)n.className=cls;children.forEach(c=>{if(c!==null&&c!==undefined)n.append(c instanceof Node?c:document.createTextNode(String(c)))});return n}
 const button=(text,fn,cls)=>{const b=el('button',cls||'',text);b.type='button';b.onclick=fn;return b};
 const section=(title,...body)=>el('section','section',el('h3','',title),...body);
 const row=(...body)=>el('div','row',...body);
 const grid=(...body)=>el('div','grid',...body);
 function field(label,control){return el('label','field',el('span','',label),control)}
 function select(options,value,onChange){const s=el('select');for(const [key,label] of options){const o=el('option','',label);o.value=String(key);s.append(o)}s.value=String(value??'');s.onchange=()=>onChange(s.value);return s}
 function labelOf(p,project){let n=project.media?.labels?.[p];if(n)return n+' / '+p.split('/').pop().slice(0,12);return p.replace(/^assets\//,'')}
 function options(paths,project,pattern){return paths.filter(p=>safe(p)&&pattern.test(p)).map(p=>[p,labelOf(p,project)])}
 function mediaState(project){project.media??={};project.media.bgm??={};project.media.se??={};project.media.labels??={};return project.media}
 function soundPreview(source){if(preview){try{preview.pause()}catch{}preview=null}
 if(!source)return;const a=new Audio(source);preview=a;try{Promise.resolve(a.play()).catch(()=>{})}catch{}}
 function stopPreview(){if(preview){try{preview.pause()}catch{}preview=null}}
 function soundField(label,obj,key,ctx,voice=false){
 const selected=obj[key]||'',choices=[['','未設定'],...options(ctx.assets,ctx.project,voice?/\.mp3$/i:AUDIO)];if(selected&&!choices.some(([v])=>v===selected))choices.push([selected,voice&&safe(selected)&&AUDIO.test(selected)?'以前の登録素材：'+selected:'参照切れ：'+selected]);
 const s=select(choices,selected,v=>{obj[key]=v;ctx.mark();ctx.status(label+' を変更しました。保存すると反映されます。');p.disabled=!v});
 const p=button('試聴',()=>{if(safe(s.value)&&AUDIO.test(s.value))soundPreview('../'+s.value)});p.disabled=!selected;
 return el('div','field',el('span','',label),row(s,p))
 }
 function storeList(obj,key,items){if(items.length)obj[key]=items;else delete obj[key]}
 function storeTargets(c,targets){if(targets.some(Boolean))c.skillVoiceTargets=targets;else delete c.skillVoiceTargets}
 function editSlot(c,key,index,insert=false){if(key!=='skill')return;const targets=SM.skillVoiceTargets(c);if(insert)targets.splice(index,0,'');else targets.splice(index,1);storeTargets(c,targets)}
 function assignment(c,key,index,mark){if(key!=='skill')return el('span','');const choices=[['','共通（未割当のスキル）'],...(c.skills||[]).map(s=>[s.id,s.name||'（名称未設定）'])];const s=select(choices,SM.skillVoiceTargets(c)[index],v=>{const targets=SM.skillVoiceTargets(c);targets[index]=v;storeTargets(c,targets);mark()});s.dataset.skillVoiceTarget=String(index);s.setAttribute('aria-label','スキルボイス '+(index+1)+' の割り当て');return field('対応スキル',s)}
 function voiceFields(label,c,key,ctx,redraw){
 const stored=SM.voiceList(c.voices[key]),pending=SM.voiceList(c.voiceData?.[key]),available=Math.max(0,3-stored.length-pending.length);
 const choices=[['','未設定'],...options(ctx.assets,ctx.project,/\.mp3$/i)];
 const n=el('div','field',el('span','',label+'（'+(stored.length+pending.length)+'/3本）'));
 for(let i=0;i<stored.length;i++){
 const selected=stored[i],opts=choices.slice();if(!opts.some(([v])=>v===selected))opts.push([selected,'以前の登録素材：'+selected]);
 const s=select(opts,selected,v=>{let next=stored.slice();if(v)next[i]=v;else{editSlot(c,key,i);next.splice(i,1)}storeList(c.voices,key,next);ctx.mark();redraw()});
 n.append(row(s,button('試聴 '+(i+1),()=>{if(safe(selected)&&AUDIO.test(selected))soundPreview('../'+selected)}),button('外す',()=>{let next=stored.slice();editSlot(c,key,i);next.splice(i,1);storeList(c.voices,key,next);ctx.mark();redraw()},'danger')),assignment(c,key,i,ctx.mark))
 }
 if(pending.length){n.append(el('small','hint','キャラクター画面で選択済みの提出ボイス：'+pending.length+'本（保存時反映）'));for(let i=0;i<pending.length;i++)n.append(assignment(c,key,stored.length+i,ctx.mark)||el('span'))}
 if(available>0)n.append(row(select(choices,'',v=>{if(v){editSlot(c,key,stored.length,true);storeList(c.voices,key,[...stored,v]);ctx.mark();redraw()}})));
 return n
 }
 function imageField(label,paths,value,onChange,ctx){const opts=paths.map(p=>[p,labelOf(p,ctx.project)]);if(!opts.some(([v])=>v===value))opts.unshift([value,'参照切れ：'+value]);return field(label,select(opts,value,onChange))}
 function render(container,ctx){
 stopPreview();const {project,assets,mark,status,rerender}=ctx;const media=mediaState(project);
 if(!project.characters.some(c=>c.id===chosenCharacter))chosenCharacter=project.characters[0]?.id||'';
 if(!project.floors.some(f=>f.floor===chosenFloor))chosenFloor=project.floors[0]?.floor||1;
 const c=project.characters.find(c=>c.id===chosenCharacter),f=project.floors.find(f=>f.floor===chosenFloor);
 const redraw=()=>{if(rerender)rerender();else{container.replaceChildren();render(container,ctx)}};
 const kindOpts=[['enemy','敵画像'],['background','背景画像'],['portrait','立ち絵'],['bgm','BGM'],['se','効果音'],['voice','ボイス']];
 const acceptFor=k=>k==='voice'?'.mp3,audio/mpeg':k==='portrait'?'image/png,image/webp':['enemy','background'].includes(k)?'image/png,image/jpeg,image/webp':'.mp3,.wav,.ogg,.m4a,audio/*';
 const kind=select(kindOpts,uploadKind,v=>{uploadKind=v;file.accept=acceptFor(v)});
 const file=el('input');file.type='file';file.accept=acceptFor(uploadKind);
 const selectedUse=el('input');selectedUse.type='checkbox';selectedUse.checked=true;
 const up=button('登録する',async()=>{
 const data=file.files?.[0];if(!data){status('素材ファイルを選択してください。',true);return}
 if(location.protocol==='file:'){status('素材登録はローカルサーバーを起動して操作してください。',true);return}
 up.disabled=true;
 try{if(kind.value==='voice'){if(data.size>1024*1024||!/\.mp3$/i.test(data.name)||!SM.isMP3(new Uint8Array(await data.arrayBuffer())))throw Error('戦闘ボイスはMP3形式・1MB以内にしてください。')}if(kind.value==='portrait'&&!SM.portraitKind(new Uint8Array(await data.arrayBuffer())))throw Error('立ち絵はPNGまたは透過WebPにしてください。');const resp=await fetch('../api/assets?kind='+encodeURIComponent(kind.value),{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:data});const body=await resp.json();if(!resp.ok)throw Error(body.error||'素材登録に失敗しました');
 if(Array.isArray(body.assets))assets.splice(0,assets.length,...body.assets);else if(!assets.includes(body.path))assets.push(body.path);
 media.labels[body.path]=data.name.slice(0,120);
 if(selectedUse.checked&&f&&kind.value==='enemy')f.image=body.path;
 if(selectedUse.checked&&f&&kind.value==='background')f.background=body.path.slice('assets/'.length);
 if(selectedUse.checked&&c&&kind.value==='portrait'){c.image=body.path;delete c.portraitData;delete c.portraitMode;}
 mark();redraw();status('素材を登録しました。必要な設定を選び、変更を保存してください。')
 }catch(e){status(e.message,true)}finally{up.disabled=false}
 },'primary');
 up.disabled=location.protocol==='file:';
 container.append(el('h2','','素材・サウンド管理'),el('p','hint','使用許諾がある素材だけを登録してください。外部URLからの取得・音声生成は行いません。BGM・SEは既存形式に対応。新規戦闘ボイスはMP3（1本1MB以内）、立ち絵はPNGまたは静止画の透過WebPです。'),section('素材を追加',grid(field('種類',kind),field('ファイル',file)),el('label','check-row',selectedUse,'敵・背景・立ち絵の場合は、下で選択した対象にすぐ割り当てる'),up,button('試聴停止',stopPreview)),section('共通BGM',grid(...Object.entries(BGM).map(([k,l])=>soundField(l,media.bgm,k,ctx)))),section('共通SE',grid(...Object.entries(SE).map(([k,l])=>soundField(l,media.se,k,ctx)))));
 const charControl=select(project.characters.map(x=>[x.id,x.name+'（'+x.id+'）']),chosenCharacter,v=>{chosenCharacter=v;redraw()});
 if(c){c.voices??={};container.append(section('キャラクター別ボイス',el('p','hint','本人または使用許諾を得た音声だけを登録してください。'),field('キャラクター',charControl),grid(...Object.entries(VOICE).map(([k,l])=>voiceFields(l,c,k,ctx,redraw)))));}
 const floorControl=select(project.floors.map(x=>[x.floor,x.floor+'階 '+x.name]),chosenFloor,v=>{chosenFloor=Number(v);redraw()});
 if(f){const enemyPaths=assets.filter(p=>safe(p)&&IMG.test(p)),backgroundPaths=enemyPaths.filter(p=>/\.jpe?g$/i.test(p)||p.includes('/background/'));
 const background='assets/'+f.background;
 const enemyImg=el('img');enemyImg.alt=f.name;enemyImg.src='../'+f.image;enemyImg.style.maxWidth='50%';enemyImg.style.maxHeight='160px';const view=el('div','floor-preview',enemyImg);view.style.backgroundImage='url("../'+background+'")';
 container.append(section('階層別素材',field('階層',floorControl),view,grid(imageField('敵画像',enemyPaths,f.image,v=>{f.image=v;mark();redraw()},ctx),imageField('背景',Array.from(new Set([background,...backgroundPaths])),background,v=>{f.background=v.slice('assets/'.length);mark();redraw()},ctx),soundField('個別BGM（未設定は共通戦闘曲）',f,'bgm',ctx)),el('p','hint','画像・背景は既存資産も選べます。階層の個別BGMは戦闘開始時に使用されます。')))}
 }
 // Participants can embed their own optional permitted files directly in the same submission JSON.
 // Server materializes and validates on the operator's normal save; no upload endpoint used in participant mode.
 function attachVoiceSubmission(container,c,{mark,status,participant}){
 const controls=section(participant?'任意・戦闘ボイス提出':'戦闘ボイス提出データ',el('p','hint','本人または使用許諾を得た音声だけを登録してください。MP3限定、1本1MB・提出ボイス合計4MB以内。未登録でも参加できます。'));
 c.voiceData??={};
 function draw(){stopPreview();while(controls.children.length>2)controls.lastChild.remove();for(const [key,label] of Object.entries(VOICE)){
 const data=SM.voiceList(c.voiceData[key]),stored=participant?[]:SM.voiceList(c.voices?.[key]);
 const area=el('div','field',el('span','',label+'　'+(stored.length+data.length)+'/3本'));
 for(let i=0;i<stored.length;i++){let source=stored[i];area.append(row(el('span','','保存済み '+(i+1)),button('試聴',()=>{if(safe(source)&&AUDIO.test(source))soundPreview('../'+source)}),button('外す',()=>{let next=stored.slice();editSlot(c,key,i);next.splice(i,1);storeList(c.voices,key,next);mark();draw()},'danger')),assignment(c,key,i,mark))}
 for(let i=0;i<data.length;i++){let source=data[i];area.append(row(el('span','','提出ボイス '+(stored.length+i+1)),button('試聴',()=>{if(/^data:audio\/mpeg;base64,/i.test(source))soundPreview(source)}),button('外す',()=>{let next=data.slice();editSlot(c,key,stored.length+i);next.splice(i,1);storeList(c.voiceData,key,next);mark();draw()},'danger')),assignment(c,key,stored.length+i,mark))}
 const input=el('input');input.type='file';input.accept='.mp3,audio/mpeg';input.multiple=true;input.setAttribute('aria-label',label+'ボイスファイル');input.disabled=stored.length+data.length>=3;
 input.onchange=async()=>{const files=Array.from(input.files||[]);if(!files.length)return;input.disabled=true;try{
 const existing=SM.voiceList(c.voiceData[key]),existingStored=participant?[]:SM.voiceList(c.voices?.[key]);
 if(files.length+existing.length+existingStored.length>3)throw Error('各場面のボイスは3本までです。');
 let total=Object.values(c.voiceData).flatMap(SM.voiceList).reduce((n,v)=>n+SM.voiceBytes(v).length,0),newClips=[];
 for(const f of files){if(!/\.mp3$/i.test(f.name)||f.size>1024*1024)throw Error('MP3形式・1MB以内にしてください。');total+=f.size;if(total>4*1024*1024)throw Error('ボイスの合計は4MB以内です');
 const bytes=new Uint8Array(await f.arrayBuffer());if(!SM.isMP3(bytes))throw Error('実際のMP3形式ではありません。');let parts=[];for(let i=0;i<bytes.length;i+=8192)parts.push(String.fromCharCode(...bytes.subarray(i,i+8192)));newClips.push('data:audio/mpeg;base64,'+btoa(parts.join('')))}
 // Revalidate the complete candidate so concurrent selections cannot exceed either limit.
 const current=SM.voiceList(c.voiceData[key]),currentStored=participant?[]:SM.voiceList(c.voices?.[key]);if(current.length+currentStored.length+newClips.length>3)throw Error('各場面のボイスは3本までです。');
 const proposed={...c.voiceData,[key]:[...current,...newClips]};const bindings=SM.skillVoiceTargets(c);if(key==='skill')bindings.push(...newClips.map(()=>''));SM.validateVoices({...c,voiceData:proposed,skillVoiceTargets:bindings.some(Boolean)?bindings:undefined});
 c.voiceData=proposed;storeTargets(c,bindings);mark();draw();status(label+'ボイスを'+newClips.length+'本追加しました。')
 }catch(e){status(e.message,true);input.disabled=false;input.value=''}};
 area.append(input);if(input.disabled)area.append(el('small','hint','3本登録済みです。'));controls.append(area)
 }controls.append(button('試聴停止',stopPreview))}
 draw();container.append(controls);return controls
 }
 root.TowerMediaEditor={render,attachVoiceSubmission,stopPreview};
})(typeof window!=='undefined'?window:globalThis);
