
"use strict";
/* Les 17 étapes + règles métier (sans DOM). */
const S=[
{k:"1",n:"PROFORMA",a:"C",sl:[["pf","Proforma"]]},
{k:"1.1",n:"REQUÊTE(S) — optionnelle",a:"E",rq:1,opt:1},
{k:"2",n:"ASSURANCE",a:"E",sl:[["as","Document d’assurance"]],skip:"Ignorée — Client déjà assuré"},
{k:"3",n:"NUMÉRO D.I.",a:"E",num:"Numéro D.I.",sl:[["di","Document D.I."]]},
{k:"4",n:"LICENCE",a:"C",sl:[["li","Licence"]]},
{k:"5",n:"DOCUMENTS DE BASE",a:"C",sl:[["fa","Facture"],["pl","Packing list"],["bl","BL"],["af","Attestation fiscale"],["co","Certificat d’origine (optionnel)",1]]},
{k:"6",n:"NUMÉRO DE LA DÉCLARATION",a:"E",num:"Numéro de la déclaration",sl:[["de","Document du numéro de la déclaration"]]},
{k:"7",n:"SÉLECTIVITÉ",a:"E",sl:[["se","Document justificatif"]]},
{k:"8",n:"SUIVI",a:"E",cm:1},
{k:"9",n:"PAIEMENT (Déclaration, BBN, PF)",a:"C",sl:[["qd","Quittance Déclaration"],["qb","Quittance BBN"],["qp","Quittance PF"]]},
{k:"10",n:"BON À ENLEVER",a:"E",sl:[["ba","Bon à enlever"]]},
{k:"11",n:"PLOMB",a:"C",sl:[["qpl","Quittance de plombage"]]},
{k:"12",n:"PAIEMENT GLOBAL PORT",a:"C",conf:1,num:"Montant versé (FBu)",numReq:1,sl:[["rc","Justificatif / reçu (optionnel)",1]]},
{k:"13",n:"PAIEMENT DÉCHARGEMENT + TRAVAIL EXTRA-ORDINAIRE",a:"C",sl:[["dc","Déchargement (bordereau / quittance / facture)"],["tx","Travail extra-ordinaire (bordereau / quittance / facture)"]]},
{k:"14",n:"DÉPÔT AUX SURVEILLANCES POUR LE DÉCHARGEMENT",a:"E",cm:1,fl:1},
{k:"15",n:"DÉCHARGEMENT",a:"E",cm:1,fl:1},
{k:"16",n:"SIGNATURE PV",a:"E",sl:[["pv","Document de signature PV"]]},
{k:"17",n:"ARCHIVAGE",a:"E",sl:[["ar","Document d’archivage"]]}];
const CLI={},WHO={C:"Client",E:"EasyDouanes"};

/* ==================== 3. WORKFLOW (règles métier, sans DOM) ====================
 Statuts d’une étape (r.s) : "done" | "skip" | "conf" (versement déclaré, à confirmer) | absent = à faire. */
const wf={
 rec:(d,k)=>d.st[k]||(d.st[k]={f:{}}),
 closed:r=>!!r&&(r.s=="done"||r.s=="skip"),
 current:d=>S.find(s=>!wf.closed(d.st[s.k])),
 archived:d=>!wf.current(d),
 actor(d){const s=wf.current(d);return!s?null:(d.st[s.k]&&d.st[s.k].s=="conf"?"E":s.a)},
 // Progression : 17 étapes obligatoires. L’étape optionnelle 1.1 n’est ni au numérateur ni au dénominateur.
 progress(d){const req=S.filter(s=>!s.opt),o=d.st["1.1"];return{done:req.filter(s=>wf.closed(d.st[s.k])).length,total:req.length,opt:o&&o.s||""}},
 missing(d,k){const s=SK(k),r=wf.rec(d,k),m=[];
  (s.sl||[]).forEach(x=>{if(!x[2]&&!r.f[x[0]])m.push(["sl:"+x[0],x[1]])});
  if(s.cm&&!(r.cm||"").trim())m.push(["cm","Commentaire"]);
  if(s.numReq&&!(r.num||"").trim())m.push(["num",s.num]);
  if(s.rq&&!(r.rq||[]).length)m.push(["rq","au moins une requête"]);return m},
 // Qui peut déposer un document / modifier un champ : mêmes règles que l’affichage.
 canAct(d,k,role){const c=wf.current(d);return !!c&&c.k==k&&wf.actor(d)==role},
 canDeposit(d,k,role){const s=SK(k),r=d.st[k]||{},c=wf.current(d);if(!s||!c)return false;
  return wf.canAct(d,k,role)||(role=="C"&&s.a=="C"&&r.s!="conf")||(role=="E"&&s.a=="E"&&r.s!="skip")},
 canEdit(d,k,field,role){const s=SK(k),r=d.st[k]||{};if(!s)return false;
  if(field=="num")return !!s.num&&r.s!="conf"&&wf.canAct(d,k,role);
  if(field=="cm")return !!s.cm&&(wf.canAct(d,k,role)||(role=="E"&&s.a=="E"&&!!wf.current(d)&&!wf.closed(r)));
  return false},
 validate(d,k,role){const s=SK(k),r=wf.rec(d,k),c=wf.current(d);
  if(!c||c.k!=k)return{ok:false,msg:"Cette étape n’est pas encore en cours."};
  if(wf.actor(d)!=role||s.fl)return{ok:false,msg:"Action réservée."};
  const m=wf.missing(d,k);if(m.length)return{ok:false,missing:m};
  if(s.conf&&s.numReq&&r.s!="conf"){const v=r.num.trim();if(!/^\d[\d\s.,]*(\s*(fbu|bif|f))?$/i.test(v)||!/[1-9]/.test(v))return{ok:false,field:"num",msg:"Montant invalide : saisissez des chiffres (ex. 500 000)."}}
  if(r.s=="conf"){r.s="done";r.t2=Date.now()}else{r.s=s.conf&&role=="C"?"conf":"done";r.t=Date.now();r.by=role}
  return{ok:true,status:r.s}},
 toggleSkip(d,k,role){const s=SK(k);if(role!="E")return{ok:false,msg:"Réservé à EasyDouanes."};
  if(!s||!(s.rq||s.skip)||!wf.current(d))return{ok:false,msg:"Action réservée."};const r=wf.rec(d,k);
  if(r.s=="done")return{ok:false,msg:"Étape déjà validée : elle ne peut plus être désactivée."};
  if(r.s=="skip"){delete r.s;delete r.t;delete r.by;return{ok:true,msg:"Étape réactivée."}}
  r.s="skip";r.t=Date.now();r.by="E";return{ok:true,msg:"Étape désactivée."}},
 setFait(d,k,v,role){if(role!="E")return{ok:false,msg:"Réservé à EasyDouanes."};
  if(!SK(k)||!SK(k).fl)return{ok:false,msg:"Action réservée."};const r=wf.rec(d,k);
  if(v){const c=wf.current(d);if(!c||c.k!=k)return{ok:false,msg:"Cette étape n’est pas encore en cours."};
   if(!(r.cm||"").trim())return{ok:false,msg:"Saisissez d’abord le commentaire pour le client.",missing:[["cm","Commentaire"]]};
   r.s="done";r.t=Date.now();r.by="E";r.fait=true;return{ok:true,msg:"Étape faite : le client la voit en vert."}}
  if(r.s=="done"){ // on ne peut défaire que la dernière étape validée, sinon l’étape courante « reculerait » sous des étapes déjà faites
   const later=S.slice(S.findIndex(s=>s.k==k)+1).find(s=>{const x=d.st[s.k];return x&&(x.s=="done"||x.s=="conf")});
   if(later)return{ok:false,msg:"Impossible de remettre l’étape "+k+" à faire : l’étape "+later.k+" est déjà validée. Annulez d’abord la plus récente."};
   delete r.s;delete r.t;delete r.by}
  r.fait=false;return{ok:true,msg:"Étape remise à faire."}}};

let ACC=[];

