
"use strict";
/* ==================== CONFLITS D'ÉDITION (CONFLIT_ETAPE) ====================
   Le serveur refuse l'écriture si l'étape a été modifiée par quelqu'un d'autre depuis la version
   sur laquelle l'utilisateur travaillait (p_expected_maj). Rien n'est écrasé, la file continue,
   et la version locale est mise de côté (comme le journal « -refus ») pour que l'utilisateur décide. */
const conflictKey=()=>boxKey()+"-conflit";
const conflictList=()=>{try{const l=JSON.parse(localStorage.getItem(conflictKey()));return Array.isArray(l)?l:[]}catch(e){return[]}};
const conflictWrite=l=>{try{if(l.length)localStorage.setItem(conflictKey(),JSON.stringify(l));else localStorage.removeItem(conflictKey());return true}catch(e){return false}};
// Une seule entrée par étape : la plus récente version locale remplace la précédente.
function conflictSave(o,e){const l=conflictList().filter(x=>!(x.d==o.d&&x.k==o.k));
 l.push({d:o.d,k:o.k,p:o.p,em:o.em||null,motif:String((e&&e.message)||"CONFLIT_ETAPE"),le:Date.now()});return conflictWrite(l)}
function showConflicts(){const b=$("bcf");if(!b)return;const n=U?conflictList().length:0;
 b.textContent="⚠ Conflits ("+n+")";b.classList.toggle("hidden",!n)}
const conflictStepName=k=>{const s=SK(k);return "Étape "+k+(s?" — "+s.n:"")};
function conflictSummary(p){const v=[];p=p||{};
 if(p.s)v.push({done:"Étape validée",skip:"Étape ignorée",conf:"Versement déclaré"}[p.s]||p.s);
 if(p.num)v.push(p.num);if(p.cm)v.push(p.cm);
 [...Object.values(p.f||{}),...(p.rq||[])].forEach(x=>{if(x&&x.name)v.push("📎 "+x.name)});return v}
function conflictDialog(){const l=conflictList();pvSeq++;
 $("pvt").textContent="Conflits d’édition (conservés sur cet appareil)";
 $("pvb").innerHTML='<div class="mut" style="margin:8px 0">Un autre utilisateur a modifié ces étapes avant l’envoi de vos changements. Rien n’a été écrasé. Choisissez : reprendre la version à jour du serveur, ou remplacer volontairement par la vôtre.</div>'+
  (l.map((o,i)=>`<div class="cm" data-notr><b>${esc(o.d)} · ${esc(conflictStepName(o.k))}</b> <span class="mut">${fmt(o.le)}</span>
   ${conflictSummary(o.p).map(v=>`<div class="mut">${esc(v)}</div>`).join("")||'<div class="mut">(aucune valeur)</div>'}
   <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="btn sm sec" data-action="cfserver" data-i="${i}">Garder la version à jour</button><button class="btn sm" data-action="cfmine" data-i="${i}">Remplacer par ma version</button></div></div>`).join("")||'<div class="mut">Aucun.</div>');
 if(!$("pv").open)$("pv").showModal()}
// Rafraîchit l'écran sans jamais interrompre une saisie (typing()).
function repaintStep(d,k){if(typing())return;if(sel==d&&onView("detail"))renderStep(k);else if(onWork())render()}
const confByIndex=t=>{const o=conflictList()[+t.dataset.i];return o||null};
function conflictDrop(o){conflictWrite(conflictList().filter(x=>!(x.d==o.d&&x.k==o.k)));showConflicts()}
Object.assign(A,{
 conflits(){conflictDialog()},
 // Abandonne la version locale de cette étape : on recharge celle du serveur.
 async cfserver(t){const o=confByIndex(t);if(!o)return;conflictDrop(o);
  try{await load()}catch(e){ui.toast(storeMsg(e),1)}
  repaintStep(o.d,o.k);conflictList().length?conflictDialog():$("pv").close();ui.toast("Version à jour rechargée.")},
 // Réapplique la version locale par-dessus celle du serveur : choix explicite de l'utilisateur.
 async cfmine(t){const o=confByIndex(t);if(!o)return;
  if(!await ui.confirm("Remplacer la version du serveur par la vôtre ? Les changements faits par l’autre utilisateur sur cette étape seront perdus.","Remplacer"))return;
  let em=null;try{em=await fetchMaj(o.d,o.k)}catch(e){ui.toast("Impossible de lire la version à jour : réessayez en ligne.",1);return}
  sync();box=box.filter(x=>!(x.d==o.d&&x.k==o.k));box.push({id:uid(),d:o.d,k:o.k,p:o.p,em});keep();
  const d=D.find(x=>x.id==o.d);if(d){d.st[o.k]=norm(o.p);snap[o.d+"|"+o.k]=JSON.stringify(d.st[o.k])}
  conflictDrop(o);repaintStep(o.d,o.k);conflictList().length?conflictDialog():$("pv").close();flush()}});
// Traductions des textes ajoutés (le moteur FR/EN lit la table EN)
[["Garder la version à jour","Keep the up-to-date version"],["Remplacer par ma version","Replace with my version"],
 ["Conflits d’édition (conservés sur cet appareil)","Edit conflicts (kept on this device)"],
 ["Un autre utilisateur a modifié ces étapes avant l’envoi de vos changements. Rien n’a été écrasé. Choisissez : reprendre la version à jour du serveur, ou remplacer volontairement par la vôtre.","Another user changed these steps before your changes were sent. Nothing was overwritten. Choose: take the server’s up-to-date version, or deliberately replace it with yours."],
 ["Version à jour rechargée.","Up-to-date version reloaded."],["Remplacer","Replace"]].forEach(([f,e])=>EN.set(f,e));

