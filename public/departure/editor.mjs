import {airportLabel,loadAirports,locateAirports,searchAirports} from './lookup.mjs';
/** @param {HTMLElement} root @param {{value?:string,onConfirm?:(value:string)=>void,geo?:Geolocation,fetcher?:typeof fetch}} [options] */
export function mountDeparture(root,{value='',onConfirm,geo=globalThis.navigator?.geolocation,fetcher=globalThis.fetch}={}){
 const doc=root.ownerDocument,make=(tag,text='')=>{const e=doc.createElement(tag);e.textContent=text;return e;};let disposed=false,seq=0,loaded;
 root.classList.add('mio-departure');root.replaceChildren();
 const note=make('p','Use your location to find nearby airports, or enter your preferred city or airport. Location coordinates stay in this browser.');note.className='note';root.append(note);
 const locate=make('button','Find airports near me');locate.type='button';locate.className='secondary';root.append(locate);
 const status=make('p');status.className='note';status.setAttribute('role','status');root.append(status);
 const label=make('label','Search or enter departure city / airport');const input=make('input');input.type='text';input.maxLength=100;input.placeholder='e.g. Chennai, CJB, London';input.value=value;input.autocomplete='off';label.append(input);root.append(label);
 const list=make('div');list.className='mio-departure-results';root.append(list);
 const disclaimer=make('p','Suggestions are approximate straight-line distances from the available catalogue, not confirmed flight routes, schedules or fares. You can enter any airport manually.');disclaimer.className='note';root.append(disclaimer);
 let confirm;if(onConfirm){confirm=make('button','Confirm departure and continue ↗');confirm.type='button';confirm.className='continue';root.append(confirm);confirm.onclick=()=>{if(!disposed&&root.isConnected&&getValue())onConfirm(getValue());};}
 const getValue=()=>input.value.trim().slice(0,100);const sync=()=>{if(confirm)confirm.disabled=!getValue();};sync();
 function render(rows,near=false){list.replaceChildren();for(const a of rows){const b=make('button');b.type='button';b.className='mio-departure-option';const title=make('strong',airportLabel(a));const detail=make('small',`${a.country}${near?' · approx. '+Math.round(a.distance)+' km':''}${a.name&&a.name!==a.city?' · '+a.name:''}`);b.append(title,detail);b.onclick=()=>{if(disposed||!root.isConnected)return;seq++;input.value=airportLabel(a).slice(0,100);sync();list.replaceChildren();status.textContent='Selected. Confirm to continue, or enter another airport.';};list.append(b);}}
 async function catalogue(){return loaded??=loadAirports(fetcher);}
 input.addEventListener('input',async()=>{sync();const id=++seq;const q=getValue();status.textContent='';list.replaceChildren();if(!q)return;const data=await catalogue();if(disposed||!root.isConnected||id!==seq)return;const rows=searchAirports(data.airports,q);render(rows);status.textContent=rows.length?data.coverage+' · select an option or use your own entry.':'No catalogue match. You can still confirm your own entry.';});
 locate.onclick=async()=>{const id=++seq;locate.disabled=true;status.textContent='Requesting location permission…';try{const data=await catalogue();if(disposed||!root.isConnected||id!==seq)return;const rows=await locateAirports(geo,data.airports);if(disposed||!root.isConnected||id!==seq)return;render(rows,true);status.textContent=rows.length?data.coverage+' · nearby listed airports. Select one to continue.':'No listed airport within 500 km. Enter your preferred departure.';}catch(e){if(!disposed&&root.isConnected&&id===seq){list.replaceChildren();status.textContent=e.message;}}finally{if(!disposed&&root.isConnected)locate.disabled=false;}};
 return {getValue,dispose(){disposed=true;seq++;root.replaceChildren();}};
}
