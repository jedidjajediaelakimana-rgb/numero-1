
"use strict";
/* Client Supabase, file d'attente 'box' (verrou + backoff), chargement, rafraîchissement. */
/* Aucune requête ne reste bloquée : délai maximal, adapté à la taille envoyée (~30 Ko/s au pire). */
function tfetch(url,o={}){const c=new AbortController(),b=o.body;let n=0;
 if(b instanceof FormData)for(const v of b.values())n+=v.size||0;else if(b instanceof Blob)n=b.size;
 const m=String(o.method||"GET").toUpperCase(),file=String(url).includes("/storage/v1/object/");
 const ms=n?30000+n/30:file&&m=="GET"?360000:m=="GET"?20000:45000;
 if(o.signal){if(o.signal.aborted)c.abort();else o.signal.addEventListener("abort",()=>c.abort())}
 setTimeout(()=>c.abort(),ms);return fetch(url,{...o,signal:c.signal})}
const sb=window.supabase&&window.supabase.createClient(SUPA.url,SUPA.key,{global:{fetch:tfetch}});
const ok_=r=>{if(r.error)throw r.error;return r.data},wait=ms=>new Promise(r=>setTimeout(r,ms));
async function retry(fn,n=3){for(let i=1;;i++){try{return ok_(await fn())}catch(e){if(i>=n||e.code)throw e;await wait(i*1500)}}}
const storeMsg=e=>"Échec : "+((e&&e.message)||e);
let D=[],U=null,sel=null,tab="act",flt="all",showNew=false,drafts={},dfiles={},errs={},q="";
const dos=()=>D.find(d=>d.id==sel);
/* File d’attente : le stockage de l’appareil fait foi (plusieurs onglets possibles), la mémoire prend le relais s’il est indisponible. */
let snap={},box=[],busy=null,tm,again=false,stOK=true,fails=0,t1=0;
const vers=new Map(); // "dossier|étape" -> maj telle que renvoyée par le serveur (chaîne brute, microsecondes comprises)
const journals=new Set(); // envois réussis pendant un chargement en cours
const boxKey=()=>"ed-attente-"+(U?U.c||"agent-"+U.id:"");
function sync(){if(!U||!stOK)return;let raw=null;
 try{raw=localStorage.getItem(boxKey());const l=raw?JSON.parse(raw):[];if(!Array.isArray(l))throw 0;
  let fix=false;box=l.filter(Boolean);box.forEach(o=>{delete o.busy;if(!o.id){o.id=uid();fix=true}});if(fix)keep()}
 catch(e){ // file illisible : mise de côté, jamais effacée
  if(raw)try{localStorage.setItem(boxKey()+"-illisible-"+Date.now(),raw);localStorage.removeItem(boxKey())}catch(x){stOK=false}}}
function keep(){if(!U)return;try{localStorage.setItem(boxKey(),JSON.stringify(box));stOK=true}
 catch(e){if(stOK)ui.toast("Stockage de l’appareil indisponible : gardez cette page ouverte jusqu’à « Enregistré ✓ ».",1);stOK=false}}
const dirty=new Set();
function collect(){if(!U)return;sync();let changed=false;
 for(const id of dirty){const d=D.find(x=>x.id==id);if(!d)continue;
  for(const[k,r]of Object.entries(d.st)){const j=JSON.stringify(r),key=id+"|"+k;if(snap[key]===j||(!snap[key]&&j=='{"f":{}}'))continue;
   diffLog(id,k,snap[key],j);snap[key]=j;const prev=box.find(o=>o.d==id&&o.k==k),em=prev?prev.em||null:vers.get(key)||null; // base = version connue au premier changement
   box=box.filter(o=>o.d!=id||o.k!=k);box.push({id:uid(),d:id,k,p:JSON.parse(j),em});changed=true}}
 dirty.clear();t1=0;if(changed)keep()}
async function run(){if(navigator.locks){let started=false;try{return await navigator.locks.request("ed-envoi-"+boxKey(),()=>{started=true;return send()})}catch(e){if(started)throw e}}return send()}
function flush(){clearTimeout(tm);collect();if(!U)return Promise.resolve();
 if(busy){again=true;return busy}
 return busy=(async()=>{let done;do{again=false;done=await run()}while(again&&done)})()
  .catch(e=>{console.error(e);tm=setTimeout(flush,15000)}).finally(()=>busy=null)}
const FINAL=/^(P0001|22|23|42501)/;
async function hasSession(){try{return !!ok_(await sb.auth.getSession()).session}catch(e){return false}}
// Un envoi refusé par le serveur est mis de côté sur l’appareil, jamais effacé.
function refuse(o,e){try{const k=boxKey()+"-refus",l=JSON.parse(localStorage.getItem(k))||[];l.push({d:o.d,k:o.k,p:o.p,motif:e.message,le:Date.now()});localStorage.setItem(k,JSON.stringify(l));return true}catch(x){return false}}
const refused=()=>{try{const l=JSON.parse(localStorage.getItem(boxKey()+"-refus"));return Array.isArray(l)?l:[]}catch(e){return[]}};
function showRefused(){const b=$("brf"),n=U?refused().length:0;b.textContent="⚠ "+n;b.classList.toggle("hidden",!n)}
async function send(){let rejected=false,conflicted=false;
 sync();
 if(U&&box.some(x=>x.d&&x.k&&x.p)){ // session vérifiée (et rafraîchie si besoin) AVANT de rejouer la file
  const st=await ensureSession();
  if(st!="ok"){fails++;
   if(st=="offline")ui.status("⚠ Hors ligne — envoi dès le retour du réseau");
   else{sessionLost();clearTimeout(tm);tm=setTimeout(flush,60000);return false}
   clearTimeout(tm);tm=setTimeout(flush,Math.min(60000,5000*fails));return false}}
 while(U){sync();const o=box.find(x=>x.d&&x.k&&x.p);if(!o)break;
  const drop=()=>{sync();box=box.filter(x=>x.id!=o.id);keep()};
  const need=files.ids(o.p).filter(i=>pend.meta.has(i));
  if(need.length&&!await files.sendPending(need)){fails++;tm=setTimeout(flush,Math.min(60000,5000*fails));return false}
  try{const r=await retry(()=>sb.rpc("ed_enregistrer",{d:o.d,p_k:o.k,p:o.p,p_expected_maj:o.em||null}));drop();journals.forEach(j=>j.push(o));ledger.attached(o);await afterWrite(o,r)}
  catch(e){
   // Conflit d'édition : on ne bloque pas la file, on ne l'écrase pas, on garde la version locale pour décision.
   if(isConflict(e)){sync();const last=box.find(x=>x.d==o.d&&x.k==o.k)||o;
    if(conflictSave(last,e)){box=box.filter(x=>!(x.d==o.d&&x.k==o.k));keep();conflicted=true;
     ui.toast("Conflit sur le dossier "+o.d+", étape "+o.k+" : un autre utilisateur a modifié cette étape. Votre version est conservée (bouton « ⚠ Conflits »).",1);showConflicts();continue}
    fails++;ui.status("⚠ Conflit détecté mais copie locale impossible — nouvelle tentative");tm=setTimeout(flush,Math.min(60000,5000*fails));return false}
   // Refus définitif seulement si la session est valide et si la copie de secours a pu être écrite.
   if(FINAL.test(e.code||"")&&await hasSession()&&refuse(o,e)){drop();rejected=true;ui.toast(storeMsg(e),1);showRefused();continue}
   ui.status(/^PGRST30/.test(e.code||"")?"⚠ Session expirée — reconnectez-vous, rien n’est perdu":"⚠ Hors ligne — envoi dès le retour du réseau");
   fails++;tm=setTimeout(flush,Math.min(60000,5000*fails));return false}}
 fails=0;ui.status(conflicted?"⚠ Enregistré — conflit à examiner":"Enregistré ✓");if(rejected||conflicted)setTimeout(refresh,0);return true}
const isConflict=e=>/CONFLIT_ETAPE/.test(String((e&&(e.message||e.details||e.hint))||""));
async function fetchMaj(d,k){const r=await sb.from("ed_etapes").select("maj").eq("dossier_id",d).eq("k",k).maybeSingle();if(r.error)throw r.error;return r.data&&r.data.maj||null}
// Après notre propre écriture : mémoriser la nouvelle maj et rebaser les envois suivants de la même étape (sinon faux conflit sur soi-même).
async function afterWrite(o,r){let m=null;
 if(typeof r=="string"&&!isNaN(Date.parse(r)))m=r;else if(r&&typeof r=="object"&&typeof r.maj=="string")m=r.maj;
 if(!m)try{m=await fetchMaj(o.d,o.k)}catch(e){}
 const key=o.d+"|"+o.k;if(m)vers.set(key,m);else vers.delete(key);
 sync();let ch=false;box.forEach(x=>{if(x.d==o.d&&x.k==o.k&&x.id!=o.id&&(x.em||null)==(o.em||null)){x.em=m;ch=true}});if(ch)keep()}
function queue(id){dirty.add(id);ui.status("Enregistrement…");clearTimeout(tm);if(!t1)t1=Date.now();tm=setTimeout(flush,Date.now()-t1>4000?0:600)}
const save=(d,now)=>{queue(d.id);return now?flush():0};

/* ---- chargement ---- */
const isObj=v=>!!v&&typeof v=="object"&&!Array.isArray(v);
// Rend une étape lisible par l’interface sans rien jeter : toute valeur inattendue est conservée sous « …_origine ».
function norm(raw){const r=isObj(raw)?{...raw}:{};
 if(!isObj(r.f)){if(r.f!=null)r.f_origine=r.f;r.f={}}
 else if(Object.values(r.f).some(v=>!isObj(v))){r.f_origine=r.f;r.f=Object.fromEntries(Object.entries(r.f).filter(([,v])=>isObj(v)))}
 if(r.rq!=null){if(!Array.isArray(r.rq)){r.rq_origine=r.rq;delete r.rq}else if(!r.rq.every(isObj)){r.rq_origine=r.rq;r.rq=r.rq.filter(isObj)}}
 for(const k of["num","cm"])if(r[k]!=null&&typeof r[k]!="string"){if(typeof r[k]=="object"){r[k+"_origine"]=r[k];delete r[k]}else r[k]=String(r[k])}
 return r}
let ldSeq=0,ldLast=null;
const load=()=>ldLast=loadNow();
async function loadNow(){const seq=++ldSeq,sent=[];journals.add(sent);
 try{const all=[];for(let i=0;;i+=500){const l=await retry(()=>sb.from("ed_dossiers").select("*,ed_etapes(k,data,maj)").order("cree",{ascending:false}).order("id").range(i,i+499))||[];all.push(...l);if(l.length<500)break}
  let cl=null;try{cl=await retry(()=>sb.from("ed_clients").select("*").order("nom"))||[]}catch(e){console.warn("Liste des clients non chargée",e)}
  if(seq!=ldSeq)return ldLast; // un chargement plus récent est parti
  if(dirty.size)collect(); // saisies faites pendant le chargement
  if(cl){ACC=cl;Object.keys(CLI).forEach(k=>delete CLI[k]);cl.forEach(c=>CLI[c.id]=esc(c.nom||"Client sans nom"))}
  snap={};D=all.filter(x=>x&&x.id!=null).map(x=>{const st={};(x.ed_etapes||[]).forEach(e=>{if(!e||e.k==null)return;st[e.k]=norm(e.data);snap[x.id+"|"+e.k]=JSON.stringify(st[e.k]);if(e.maj)vers.set(x.id+"|"+e.k,e.maj)});return{id:x.id,cl:x.client_id,titre:String(x.titre||"Dossier sans titre"),t0:Date.parse(x.cree)||0,st}});
  sync();[...sent,...box].forEach(o=>{const d=D.find(x=>x.id==o.d);if(d&&o.p){d.st[o.k]=norm(o.p);snap[o.d+"|"+o.k]=JSON.stringify(d.st[o.k])}});
  return true}
 finally{journals.delete(sent)}}
const typing=()=>{const a=document.activeElement;return !!(a&&/INPUT|TEXTAREA/.test(a.tagName)&&a.type!="checkbox"&&a.id!="bq")||!!document.querySelector("dialog[open]")};
const onWork=()=>/^(list|detail|)$/.test($("main").dataset.view||"");
let rfBusy=false,stale=false;
async function refresh(){if(!U||document.hidden||rfBusy||entering)return;sync();if(box.length||dirty.size)return flush();
 if(typing())return;rfBusy=true;
 try{const st=await ensureSession();if(st!="ok"){if(st=="offline")ui.status("⚠ Hors ligne — vos saisies sont gardées sur l’appareil");else sessionLost();return}
  const before=JSON.stringify(D);await load();ui.status("En ligne ✓");if(before!=JSON.stringify(D))stale=true;
  if(stale&&U&&onWork()&&!typing()){stale=false;render()}}
 catch(e){ui.status("⚠ Connexion perdue, nouvelle tentative…")}finally{rfBusy=false}}
setInterval(refresh,60000);
/* Contrôle léger toutes les 10 s : on ne recharge tout que si quelque chose a changé. */
let seen=null,probing=false;
async function probe(){if(!U||document.hidden||rfBusy||entering||probing||typing()||navigator.onLine===false)return;probing=true;
 try{const[a,b]=await Promise.all([sb.from("ed_etapes").select("dossier_id,k,maj").order("maj",{ascending:false,nullsFirst:false}).limit(1),
   sb.from("ed_dossiers").select("id",{count:"exact"}).order("cree",{ascending:false}).limit(1)]);
  if(a.error||b.error)return;const k=boxKey(),n=JSON.stringify([a.data,b.data,b.count]);
  if(seen&&seen.k==k&&seen.n!=n)await refresh();seen={k,n}}
 catch(e){}finally{probing=false}}
setInterval(probe,10000);addEventListener("pagehide",flush);
addEventListener("beforeunload",e=>{if(U&&!stOK&&(box.length||dirty.size)){e.preventDefault();e.returnValue=""}});
document.addEventListener("visibilitychange",()=>{document.hidden?flush():refresh()});

