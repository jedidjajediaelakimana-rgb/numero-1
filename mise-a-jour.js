
"use strict";
/* Enregistrement du Service Worker + mise à jour douce.
   Une nouvelle version est téléchargée en arrière-plan ; elle n'est activée que si
   rien n'est en cours (pas de saisie, file d'attente vide) — jamais au milieu d'une frappe. */
(()=>{
 if(!("serviceWorker" in navigator)||!/^https?:$/.test(location.protocol))return;
 let reg=null,wantReload=false,bar=null;
 const idle=()=>!typing()&&!entering&&!busy&&!box.length&&!dirty.size;
 const apply=async()=>{if(!reg||!reg.waiting)return;
  try{await flush()}catch(e){}
  if(!idle()){setTimeout(apply,2500);return}                      // on réessaie tant que l'utilisateur écrit ou que des envois restent
  wantReload=true;reg.waiting.postMessage({type:"SKIP_WAITING"})};
 navigator.serviceWorker.addEventListener("controllerchange",()=>{if(!wantReload)return;wantReload=false;location.reload()});
 const showBar=()=>{if(bar||!reg||!reg.waiting)return;
  bar=document.createElement("div");bar.className="updbar";bar.setAttribute("role","status");
  const t=document.createElement("span");t.textContent="Nouvelle version disponible";
  const ok=document.createElement("button");ok.type="button";ok.className="btn sm";ok.textContent="Mettre à jour";
  const no=document.createElement("button");no.type="button";no.className="btn sm sec";no.textContent="Plus tard";
  ok.onclick=()=>{ui.status("Mise à jour dès que l’envoi est terminé…");bar.remove();bar=null;apply()};
  no.onclick=()=>{bar.remove();bar=null};
  bar.append(t,ok,no);document.body.appendChild(bar)};
 const offer=()=>{ // écran d'accueil : application automatique dès qu'aucune saisie n'est en cours ; dans l'app : bouton
  if(!reg||!reg.waiting)return;
  const t=setInterval(()=>{if(!reg||!reg.waiting){clearInterval(t);return}
   if(U){clearInterval(t);showBar();return}
   if(!typing()){clearInterval(t);apply()}},1500)};
 addEventListener("load",()=>{
  navigator.serviceWorker.register("sw.js",{updateViaCache:"none"}).then(r=>{reg=r;
   if(r.waiting&&navigator.serviceWorker.controller)offer();
   r.addEventListener("updatefound",()=>{const w=r.installing;if(!w)return;
    w.addEventListener("statechange",()=>{if(w.state=="installed"&&navigator.serviceWorker.controller)offer()})});
   const check=()=>r.update().catch(()=>{});check();
   setInterval(check,30*60*1000);
   document.addEventListener("visibilitychange",()=>{if(!document.hidden)check()})
  }).catch(e=>console.warn("Service Worker non enregistré :",e))});
})();

