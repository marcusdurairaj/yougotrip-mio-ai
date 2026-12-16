// One request at a time per browser tab. Mounts only on visible itinerary cards.
let chain=Promise.resolve();
export function queueVisual(task){const next=chain.then(task);chain=next.catch(()=>{});return next;}
export function monthOf(value){const m=/^\d{4}-(\d{2})/.exec(String(value||''));return m?Number(m[1]):0;}
let gallery=null;
function closeGallery(){if(gallery?.open)gallery.close();}
function showGallery(host,img){
 closeGallery();
 const scope=host.closest('.mio-brochure')||host.parentElement;
 const images=Array.from(scope.querySelectorAll('.mio-visual img')).filter(x=>x.src);
 let index=Math.max(0,images.indexOf(img));
 const dialog=document.createElement('dialog');dialog.className='mio-gallery';dialog.setAttribute('aria-label','Itinerary image gallery');gallery=dialog;
 const frame=document.createElement('img'),label=document.createElement('p'),controls=document.createElement('div');controls.className='mio-gallery-controls';
 function button(text,fn){const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;controls.append(b);return b;}
 const prev=button('← Previous',()=>{index--;render();}),next=button('Next →',()=>{index++;render();}),close=button('Close ×',()=>dialog.close());
 function render(){const current=images[index];frame.src=current.src;frame.alt=current.alt;label.textContent=`${index+1} / ${images.length} · ${current.alt} · AI-generated illustration`;prev.disabled=index===0;next.disabled=index===images.length-1;}
 dialog.append(frame,label,controls);document.body.append(dialog);render();
 dialog.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'&&index>0){e.preventDefault();index--;render();}if(e.key==='ArrowRight'&&index<images.length-1){e.preventDefault();index++;render();}});
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
 dialog.addEventListener('close',()=>{dialog.remove();if(gallery===dialog)gallery=null;host.querySelector('.mio-image-expand')?.focus();},{once:true});dialog.showModal();close.focus();
}
export function mountVisual(host,descriptor,code){
 let disposed=false,observer,objectUrl='',running=false,completed=false;
 const caption=document.createElement('figcaption');caption.textContent='AI-generated illustration · not actual supplier photography';
 const status=document.createElement('div');status.className='mio-visual-status';status.setAttribute('role','status');status.textContent='Preparing destination visual…';
 const retry=document.createElement('button');retry.type='button';retry.className='mio-visual-retry';retry.textContent='Retry image';retry.hidden=true;
 host.replaceChildren(status,caption,retry);
 function start(){if(disposed||running||completed||!code)return;running=true;retry.hidden=true;status.textContent='Preparing destination visual…';
  queueVisual(async()=>{if(disposed||!host.isConnected)return;
   const r=await fetch('/api/itinerary-image',{method:'POST',headers:{'Content-Type':'application/json','x-mio-dev-code':code},body:JSON.stringify(descriptor),credentials:'same-origin'});
   if(!r.ok){const j=await r.json().catch(()=>({}));throw Error(j.error||'Image unavailable.');}
   const blob=await r.blob();if(disposed||!host.isConnected)return;
   if(blob.type!=='image/webp')throw Error('Unexpected image format.');
   objectUrl=URL.createObjectURL(blob);const img=document.createElement('img');img.src=objectUrl;img.alt=`AI illustration: ${descriptor.title}`;img.decoding='async';img.loading='lazy';
   const expand=document.createElement('button');expand.type='button';expand.className='mio-image-expand';expand.textContent='⤢ View image';expand.setAttribute('aria-label',`Enlarge ${descriptor.title}`);expand.onclick=()=>showGallery(host,img);status.replaceChildren(img,expand);completed=true;
  }).catch(e=>{if(!disposed&&host.isConnected){status.textContent=e.message||'Image unavailable.';retry.hidden=false;}}).finally(()=>{running=false;});
 }
 retry.onclick=start;
 if(!code){status.textContent='Enter your development access code to enable visuals.';}
 else if(typeof IntersectionObserver==='function'){observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();start();}},{rootMargin:'160px'});observer.observe(host);}else start();
 return ()=>{disposed=true;observer?.disconnect();retry.onclick=null;if(objectUrl){closeGallery();URL.revokeObjectURL(objectUrl);}};
}
