
"use strict";
/* Fichiers : validation (signature, 10 Mo), IndexedDB 'easydouanes-hors-ligne', journal, aperçu sûr. */
/* ==================== FICHIERS ==================== */
// Journal des téléversements pas encore rattachés à une étape enregistrée (repérage des orphelins).
const ledger={key:"ed-televersements",
 read(){try{const l=JSON.parse(localStorage.getItem(this.key));return Array.isArray(l)?l:[]}catch(e){return[]}},
 write(l){try{localStorage.setItem(this.key,JSON.stringify(l))}catch(e){}},
 add(o){this.write([...this.read(),o])},
 del(id){this.write(this.read().filter(x=>x.id!=id))},
 attached(op){const ids=[...Object.values(op.p.f||{}),...(op.p.rq||[])].map(x=>x&&x.id);if(ids.length)this.write(this.read().filter(x=>!ids.includes(x.id)))}};
/* ---- Documents en attente (hors ligne) : le fichier reste sur l’appareil (IndexedDB) jusqu’à son envoi ---- */
const pend={meta:new Map(),mem:new Map(),db:null,
 open(){return this.db||(this.db=new Promise(res=>{try{const r=indexedDB.open("easydouanes-hors-ligne",1);r.onupgradeneeded=()=>r.result.createObjectStore("f",{keyPath:"id"});r.onsuccess=()=>res(r.result);r.onerror=r.onblocked=()=>res(null)}catch(e){res(null)}}))},
 async tx(mode,fn){const db=await this.open();if(!db)throw 0;return new Promise((res,rej)=>{const t=db.transaction("f",mode),q=fn(t.objectStore("f"));t.oncomplete=()=>res(q&&q.result);t.onerror=t.onabort=()=>rej(t.error)})},
 async put(o){this.meta.set(o.id,{name:o.name,size:o.size});try{await this.tx("readwrite",s=>s.put(o))}catch(e){this.mem.set(o.id,o)}},
 async get(id){if(this.mem.has(id))return this.mem.get(id);try{return await this.tx("readonly",s=>s.get(id))}catch(e){return null}},
 async del(id){this.meta.delete(id);this.mem.delete(id);try{await this.tx("readwrite",s=>s.delete(id))}catch(e){}},
 async init(){try{const l=await this.tx("readonly",s=>s.getAll());(l||[]).forEach(o=>this.meta.set(o.id,{name:o.name,size:o.size}))}catch(e){}}};
pend.init();
const SHOWABLE=["pdf","jpg","png","webp"],URL_MAX=60;
let pvSeq=0,pvId=null;
const urls=new Map(); // id -> promesse d’URL temporaire (les plus anciennes sont libérées)
/* Photos : réduites avant l'envoi (2200 px, JPEG). En cas d'échec, le fichier d'origine est gardé. */
const shrunk=new WeakMap();
async function shrink(f){
 if(!f||!/\.(jpe?g|png|webp)$/i.test(f.name)||f.size<600000||f.size>40e6)return f;
 if(shrunk.has(f))return shrunk.get(f);
 let r=f;
 try{const im=await createImageBitmap(f),k=Math.min(1,2200/Math.max(im.width,im.height)),cv=document.createElement("canvas");
  cv.width=Math.round(im.width*k);cv.height=Math.round(im.height*k);const x=cv.getContext("2d");
  x.fillStyle="#fff";x.fillRect(0,0,cv.width,cv.height);x.drawImage(im,0,0,cv.width,cv.height);im.close();
  const b=await new Promise(res=>cv.toBlob(res,"image/jpeg",.82));
  if(b&&b.size<f.size)r=new File([b],f.name.replace(/\.\w+$/,".jpg"),{type:"image/jpeg"})}catch(e){}
 shrunk.set(f,r);return r}
const files={
 async check(f){
  if(!f||!f.size)throw new Error("Ce fichier est vide.");
  if(f.size>CFG.MAX)throw new Error("Fichier trop lourd : 10 Mo maximum.");
  const e=(f.name.split(".").pop()||"").toLowerCase(),ft=Object.hasOwn(FT,e)&&FT[e];
  if(!ft)throw new Error("Format non accepté : PDF, JPG, PNG, WEBP, DOC, DOCX.");
  if(!ft.sig(new Uint8Array(await f.slice(0,12).arrayBuffer())))throw new Error("Ce fichier n’est pas un ."+e+" valide.");
  return ft},
 // Envoi d’un seul essai ; renvoie null si réussi (ou déjà présent), sinon l’erreur.
 async push(id,body,type){let err;
  try{err=(await sb.storage.from(BUCKET).upload(id,body,{contentType:type})).error}catch(x){err=x}
  // « existe déjà » : un essai précédent avait abouti sans que la réponse nous parvienne (le nom est unique).
  if(!err||String(err.statusCode)=="409"||/already exists|duplicate/i.test(err.message||""))return null;return err},
 // Erreur passagère (réseau, serveur, session) : on réessaiera. Refus définitif (4xx) : non.
 transient(e){const c=+(e&&(e.statusCode||e.status));return !c||c>=500||c==408||c==429||c==401},
 ids:p=>[...Object.values((p&&p.f)||{}),...((p&&p.rq)||[])].map(x=>x&&x.id).filter(Boolean),
 // Envoie les documents gardés sur l’appareil ; true seulement s’ils sont tous partis.
 async sendPending(ids){
  for(const id of ids){if(!pend.meta.has(id))continue;
   const o=await pend.get(id);if(!o){pend.meta.delete(id);continue}
   const err=await files.push(id,o.blob,o.type);
   if(err){ui.status(files.transient(err)?"⚠ Hors ligne — envoi dès le retour du réseau":"⚠ Document refusé : "+(err.message||""));return false}
   await pend.del(id);
   try{document.querySelectorAll('[data-pend="'+CSS.escape(id)+'"]').forEach(e=>e.remove())}catch(e){}}
  return true},
 async ingest(f,did){
  f=await shrink(f);
  const ft=await files.check(f);
  const m={id:did+"/"+uid(),name:f.name,type:ft.m[0],size:f.size,t:Date.now()};if(U&&U.n)m.ag=U.n;
  ui.status("Envoi du document…");ledger.add({id:m.id,d:did,name:m.name,t:m.t});
  const body=new Blob([f],{type:m.type});let err=null;
  if(navigator.onLine===false)err={message:"hors ligne"};
  else for(let i=1;;i++){err=await files.push(m.id,body,m.type);if(!err||!files.transient(err)||i>=3)break;await wait(i*1500)}
  if(err){
   // Pas de réseau : le document est gardé sur l’appareil et rattaché à l’étape ; il partira tout seul au retour de la connexion.
   if(files.transient(err)){await pend.put({id:m.id,d:did,name:m.name,size:m.size,type:m.type,blob:body,t:m.t});
    ui.status("⏳ Hors ligne — document gardé, envoi automatique au retour du réseau");
    ui.toast("Pas de connexion : le document est gardé sur cet appareil et sera envoyé automatiquement dès le retour du réseau.");return m}
   files.discard(m.id);ui.status("⚠ Document non envoyé");throw new Error("Document non envoyé, réessayez. "+(err.message||""))}
  ui.status("Document enregistré ✓");return m},
 // Réservé à un fichier qui vient d’être envoyé et n’a jamais été rattaché. Sans droit de suppression, il reste au journal.

 async discard(id){if(pend.meta.has(id)){await pend.del(id);ledger.del(id);return}try{const r=await sb.storage.from(BUCKET).remove([id]);if(r.data&&r.data.length)ledger.del(id)}catch(e){}},
 async blob(id){const o=pend.meta.has(id)&&await pend.get(id);return o?o.blob:retry(()=>sb.storage.from(BUCKET).download(id))},
 // Le type affiché est déduit du contenu, jamais des métadonnées : un fichier piégé ne peut pas s’exécuter dans la page.
 async safeBlob(id){const b=await files.blob(id),h=new Uint8Array(await b.slice(0,12).arrayBuffer()),e=SHOWABLE.find(x=>FT[x].sig(h));
  return new Blob([b],{type:e?FT[e].m[0]:"application/octet-stream"})},
 url(id){let p=urls.get(id);
  if(p)urls.delete(id);else p=files.safeBlob(id).then(b=>URL.createObjectURL(b)).catch(()=>{urls.delete(id);return null});
  urls.set(id,p);
  for(const[k,v]of[...urls]){if(urls.size<=URL_MAX)break;if(k==pvId||k==id)continue;urls.delete(k);v.then(u=>u&&URL.revokeObjectURL(u))}
  return p}};

