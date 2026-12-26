(function(root){'use strict';
const R=root.TowerRules;
function fallback(c){return c?.portraitMode==='card'||c?.portraitData?{x:69,y:32,zoom:145}:{x:50,y:38,zoom:130};}
function effective(c){try{return R.normalizeOrderPortrait(c?.orderPortrait)||fallback(c)}catch{return fallback(c)}}
function layout(iw,ih,crop){
 const side=Math.min(iw,ih)*100/crop.zoom;
 return {width:iw/side*100,height:ih/side*100,left:50-iw/side*crop.x,top:50-ih/side*crop.y};
}
function mount(tile,c,src){
 let frame=tile.querySelector(':scope > .order-portrait-frame'),img;
 if(!frame){tile.replaceChildren();frame=document.createElement('span');frame.className='order-portrait-frame';img=document.createElement('img');img.className='order-portrait-managed';frame.append(img);tile.append(frame)}
 else img=frame.querySelector('img');
 const crop=effective(c);img.alt=c?.name||'行動順アイコン';tile.dataset.orderCrop=JSON.stringify(crop);
 function fit(){if(!img.naturalWidth||!img.naturalHeight)return;let p=layout(img.naturalWidth,img.naturalHeight,crop);for(const k of Object.keys(p))img.style[k]=p[k]+'%';tile.classList.remove('order-placeholder')}
 img.onload=fit;img.onerror=()=>tile.classList.add('order-placeholder');
 if(img.dataset.source!==String(src||'')){img.dataset.source=String(src||'');tile.classList.add('order-placeholder');if(src)img.src=src;else img.removeAttribute('src')}
 if(src&&img.complete&&img.naturalWidth)fit();else tile.classList.add('order-placeholder');return tile;
}
root.TowerOrderPortrait={fallback,effective,layout,mount};
})(globalThis);
