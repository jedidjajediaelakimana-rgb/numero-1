
"use strict";
/* ==================== CYCLE DE VIE : session, entrée, démarrage, réseau ====================
   Règles :
   - une seule initialisation à la fois (enter / start / reconnexion sont « single-flight ») ;
   - la session Supabase est vérifiée (et renouvelée si besoin) avant toute lecture/écriture ;
   - démarrage hors ligne : l'application s'ouvre, rien n'est perdu, tout repart au retour du réseau ;
   - on ne ré-affiche ni ne recharge jamais rien pendant une saisie (typing()). */
let entering=null,starting=null,recon=null,reconAgain=false,sessP=null;
let lost=false,leaving=false,authHooked=false,netDown=false,netSig="";
const uiErr=m=>Object.assign(new Error(m),{ui:true});

/* ---- Réseau / session ---- */
const isNet=e=>{if(!e)return false;const t=String(e.name||"")+" "+String(e.message||"");
 return /fetch|network|load failed|timeout|timed out|AbortError|AuthRetryableFetchError/i.test(t)||e.status===0||+e.status>=500};
// "ok" | "none" (aucune session) | "expired" (session perdue, non renouvelable) | "offline" (pas de réseau : on ne conclut rien)
function ensureSession(){return sessP||(sessP=checkSession().finally(()=>{sessP=null}))}
async function checkSession(){
 if(!sb||navigator.onLine===false)return "offline";
 try{const r=await sb.auth.getSession();
  if(r.error)return isNet(r.error)?"offline":"expired";
  const s=r.data&&r.data.session;if(!s)return "none";
  if((s.expires_at||0)*1000-Date.now()<90000){ // jeton presque expiré : on le renouvelle avant d'écrire
   const x=await sb.auth.refreshSession();
   if(x.error)return isNet(x.error)?"offline":"expired";
   if(!x.data||!x.data.session)return "expired"}
  return "ok"}
 catch(e){return isNet(e)?"offline":"expired"}}

/* ---- Bandeau réseau / session (non bloquant, ne prend jamais le focus) ---- */
function pendingCount(){let n=0;try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);
 if(/^ed-attente-/.test(k)&&!/-(refus|illisible|conflit)/.test(k)){const l=JSON.parse(localStorage.getItem(k));if(Array.isArray(l))n+=l.length}}}catch(e){}return n}
function netBar(){let b=$("netbar");
 if(!b){b=document.createElement("div");b.id="netbar";b.className="netbar hidden";b.setAttribute("role","status");b.setAttribute("aria-live","polite");document.body.insertBefore(b,document.body.firstChild)}
 const off=navigator.onLine===false||netDown,sess=lost&&!!U,n=pendingCount(),sig=[off,sess,n,!!U].join("|");
 if(sig===netSig)return;netSig=sig;b.textContent="";
 const add=(t,x,cls)=>{const e=document.createElement(t);e.textContent=x;if(cls)e.className=cls;b.appendChild(e);return e};
 if(off){add("b","⚠ Hors ligne");if(n)add("span","En attente d’envoi : "+n);
  add("span",U?"Vos saisies sont gardées sur l’appareil et partiront automatiquement.":"Connexion requise pour charger vos dossiers — reconnexion automatique au retour du réseau.")}
 if(sess){add("b","⚠ Session expirée — reconnectez-vous, rien n’est perdu");
  const x=add("button","Se reconnecter","btn sm sec");x.type="button";x.dataset.action="relogin"}
 b.classList.toggle("hidden",!(off||sess))}
setInterval(netBar,5000);

/* ---- Session perdue en cours d'utilisation : on n'arrache jamais l'écran, on prévient et on garde tout ---- */
function sessionLost(){if(!U||lost||leaving)return;lost=true;
 ui.status("⚠ Session expirée — reconnectez-vous, rien n’est perdu");netBar()}
// Retour à l'écran de connexion (action volontaire de l'utilisateur) ; la file d'attente reste sur l'appareil.
function toLogin(msg){try{collect()}catch(e){}
 clearTimeout(tm);clearInterval(HB);HB=0;U=null;box=[];D=[];sel=null;snap={};dirty.clear();vers.clear();fails=0;lost=false;
 $("main").innerHTML="";$("main").dataset.view="";$("who").textContent="";
 $("app").classList.add("hidden");$("pinscr").classList.add("hidden");$("login").classList.remove("hidden");
 $("er").textContent=msg||"";netBar()}
// Abonnement unique aux événements d'authentification (jamais d'appel Supabase directement dans le callback : verrou interne).
function hookAuth(){if(authHooked||!sb)return;authHooked=true;
 sb.auth.onAuthStateChange(ev=>{setTimeout(()=>{
  if(ev=="SIGNED_OUT"){if(U&&!leaving)sessionLost()}
  else if(ev=="TOKEN_REFRESHED"||ev=="SIGNED_IN"){if(U){lost=false;netBar();if(box.length||dirty.size)flush()}}},0)})}

/* ---- Entrée dans l'application ---- */
const sameIdentity=(me,pr)=>!!U&&U.r==me.r&&U.c==me.c&&((U.p&&U.p.id)||null)==((pr&&pr.id)||null);
function enter(me,pr){
 if(entering)return entering;                                   // pas de double initialisation
 if(sameIdentity(me,pr)&&!$("app").classList.contains("hidden")){refresh();return Promise.resolve()} // déjà entré : simple rafraîchissement
 return entering=enterNow(me,pr).finally(()=>{entering=null})}
async function enterNow(me,pr){
 const st=await ensureSession();
 if(st=="offline")throw uiErr("Hors ligne : connexion nécessaire pour ouvrir votre espace. Vos modifications en attente partiront dès le retour du réseau.");
 if(st!="ok")throw uiErr("Session expirée : reconnectez-vous.");
 const s=ok_(await sb.auth.getSession()).session;
 U={r:me.r,c:me.c,one:me.un,id:s&&s.user.id,p:pr||null,n:pr&&pr.nom,lv:pr?+pr.niveau||0:0};
 if(U.r=="E")try{const a=localStorage.getItem("ed-attente-agent");if(a){const l=[...JSON.parse(a),...(JSON.parse(localStorage.getItem(boxKey()))||[])];localStorage.setItem(boxKey(),JSON.stringify(l));localStorage.removeItem("ed-attente-agent")}}catch(e){}
 clearTimeout(tm);fails=0;lost=false;dirty.clear();snap={};vers.clear();box=[];stOK=true;sync();   // état propre pour cette identité ; la file de l'appareil est relue
 ui.status("Chargement…");
 try{await load()}catch(e){U=null;box=[];throw isNet(e)?uiErr("Réseau indisponible : impossible de charger vos dossiers. Réessayez dès que la connexion revient."):e}
 $("login").classList.add("hidden");$("app").classList.remove("hidden");
 $("bcl").classList.toggle("hidden",U.r!="E");$("bpw").classList.toggle("hidden",!!U.one);$("bpw").textContent=U.r=="E"?"Mot de passe":"Changer mon PIN";$("bq").classList.toggle("hidden",U.r!="E");
 $("who").textContent=U.r=="E"?U.n+" · "+LVN[U.lv]:"Client : "+(me.nom||"");sel=U.one||null;$("main").dataset.view="";render();flush();afterEnter();showRefused();showConflicts();hookAuth();netBar()}
async function connect(btn,fn){if(!sb){$("er").textContent="Connexion internet requise. Rechargez la page.";return}
 if(navigator.onLine===false){$("er").textContent="Hors ligne : la connexion nécessite Internet. Réessayez dès que le réseau revient.";return}
 $("er").textContent="Connexion…";try{await fn();$("er").textContent="";$("cd").value=$("pin").value=""}
 catch(e){$("er").textContent=isNet(e)?"Réseau indisponible : réessayez dans un instant.":(e.message||"Connexion impossible.")}}

/* ---- Démarrage (page ouverte / rechargée / retour en ligne) ---- */
function start(){if(U)return Promise.resolve();return starting||(starting=startNow().finally(()=>{starting=null}))}
async function startNow(){
 if(!sb){$("er").textContent="Bibliothèque de connexion non chargée. Rechargez la page.";return}
 hookAuth();
 const st=await ensureSession();
 if(st=="offline"){netDown=true;netBar();return}                // démarrage hors ligne : l'accueil s'affiche, on réessaiera au retour du réseau
 netDown=false;netBar();
 if(st=="expired"){$("er").textContent="Session expirée : reconnectez-vous.";return}
 if(st!="ok")return;                                            // aucune session : page d'accueil normale
 try{const me=ok_(await sb.rpc("ed_moi"));if(me)await(me.r=="E"?gate(me):enter(me))}
 catch(e){if(isNet(e)){netDown=true;netBar()}else $("er").textContent=e&&e.ui?e.message:"Connexion impossible. Vérifiez le réseau puis rechargez."}}

/* ---- Retour du réseau : une seule reconnexion à la fois, session vérifiée AVANT de rejouer la file ---- */
function backOnline(){netDown=false;
 if(recon){reconAgain=true;return recon}
 return recon=(async()=>{try{
  if(!U){await start();return}
  const st=await ensureSession();
  if(st=="ok"){lost=false;fails=0;clearTimeout(tm);ui.status("Réseau retrouvé — envoi en cours…");await flush();sendA();await refresh()}
  else if(st=="offline")ui.status("⚠ Réseau instable — nouvelle tentative…");
  else sessionLost()}
 finally{recon=null;netBar();if(reconAgain){reconAgain=false;setTimeout(backOnline,0)}}})()}
addEventListener("online",()=>{netBar();backOnline()});
addEventListener("offline",()=>{netBar();if(U)ui.status("⚠ Hors ligne — vos saisies sont gardées sur l’appareil")});
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&!U)start()});
Object.assign(A,{relogin(){toLogin("Reconnectez-vous : vos modifications en attente sont conservées sur cet appareil.")}});
[["⚠ Hors ligne","⚠ Offline"],["Vos saisies sont gardées sur l’appareil et partiront automatiquement.","Your input is kept on the device and will be sent automatically."],
 ["Connexion requise pour charger vos dossiers — reconnexion automatique au retour du réseau.","Connection required to load your files — automatic reconnection when the network returns."],
 ["⚠ Session expirée — reconnectez-vous, rien n’est perdu","⚠ Session expired — log in again, nothing is lost"],["Se reconnecter","Log in again"],
 ["Nouvelle version disponible","New version available"],["Mettre à jour","Update"],["Plus tard","Later"]].forEach(([f,e])=>EN.set(f,e));
PT.push([/^En attente d’envoi : (\d+)$/,n=>"Waiting to be sent: "+n]);

hookAuth();netBar();start();

