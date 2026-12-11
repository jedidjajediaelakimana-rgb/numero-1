
"use strict";
/* Droits d'interface + rendu (liste, détail, rendu ciblé d'une étape). */
/* Droits d’interface (confort et prévention d’erreurs). La sécurité réelle reste à la charge de Supabase. */
const level=()=>U&&U.r=="E"?+U.lv||0:0;
const RIGHTS={audit:()=>level()>=2,notifs:()=>level()>=2,msgs:()=>level()==2,clients:()=>level()==2,pins:()=>level()==3,
 news:()=>level()>=1,mymsg:()=>U.r=="C",password:()=>!U.one&&(U.r=="C"||level()==3),create:()=>U.r=="C"&&!U.one};
const may=a=>!!U&&RIGHTS[a]();
const deny=()=>{ui.toast("Action réservée.",1);return false};
const allow=a=>may(a)||deny();
const mine=d=>!!U&&!!d&&(U.r=="E"||d.cl==U.c);
const cli=id=>CLI[id]||"Client inconnu";
const who=k=>k=="C"||k=="E"?WHO[k]:"—";
const onView=v=>$("main").dataset.view==v;

/* ==================== 4. UI ==================== */
const ui={
 toast(t,err){const e=$("toast");e.textContent=t;e.classList.toggle("err",!!err);e.classList.remove("hidden");clearTimeout(ui.h);ui.h=setTimeout(()=>e.classList.add("hidden"),err?7000:3500)},
 status(t){$("sv").textContent=t},
 confirm(t,ok){return new Promise(r=>{const d=$("cf");if(d.open)return r(false);$("cft").textContent=t;$("cfy").textContent=ok||"Confirmer";d.returnValue="";d.onclose=()=>{$("cft").textContent="";r(d.returnValue=="y")};d.showModal()})}};
const fe=(sc,f)=>{const m=(errs[sc]||{})[f];return m?`<div class="ferr" role="alert" data-ferr="${f}">${esc(m)}</div>`:""};
const inv=(sc,f)=>(errs[sc]||{})[f]?"invalid":"";
const setErr=(d,k,o)=>{const sc=d.id+"|"+k;errs[sc]=Object.assign(errs[sc]||{},o)};
const clearErr=(d,k)=>{delete errs[d.id+"|"+k]};
function clearFieldErr(t){const sc=t.dataset.sc;if(!sc)return;if(errs[sc])delete errs[sc][t.dataset.ef];t.classList.remove("invalid");const r=t.closest(".slot,.card");if(r)r.querySelectorAll('.ferr[data-ferr="'+t.dataset.ef+'"]').forEach(x=>x.remove())}
function showMissing(d,k,m,fallback){const T={cm:"Commentaire obligatoire.",rq:"Ajoutez au moins une requête."},o={};
 (m||[]).forEach(([f,l])=>o[f]=T[f]||(f=="num"?l+" obligatoire.":"Document requis : "+l+"."));if(m)setErr(d,k,o);renderStep(k);
 const x=document.querySelector('[data-step="'+k+'"] .ferr');if(x){x.scrollIntoView({block:"center",behavior:"smooth"});const i=x.previousElementSibling;if(i&&/INPUT|TEXTAREA/.test(i.tagName)&&i.type!="file")i.focus({preventScroll:true})}
 ui.toast(m?"À compléter : "+m.map(x=>x[1]).join(", "):fallback,1)}
const dfl=key=>dfiles[key]?"📎 "+esc(dfiles[key].name)+" ("+fmtSize(dfiles[key].size)+")":"";
const lbl=c=>"étape "+c.k+" — "+c.n+(c.opt?" (hors compteur)":"");

const fileH=f=>`<div class="file">${/^image\//.test(f.type)?`<img data-fid="${esc(f.id)}" alt="">`:"📄"}<b>${esc(f.name)}<div class="mut">${fmtSize(Number(f.size)||0)} · Ajouté le ${fmt(f.t)}${pend.meta.has(f.id)?` <span data-pend="${esc(f.id)}" style="color:#b45309;font-weight:600">· ⏳ En attente d’envoi</span>`:""}</div></div>${previewable(f.type)?`<button class="btn sm sec" data-action="preview" data-fid="${esc(f.id)}" data-type="${esc(f.type)}" data-name="${esc(f.name)}">👁 Aperçu</button>`:""}<button class="btn sm sec" data-action="dl" data-fid="${esc(f.id)}" data-name="${esc(f.name)}">⬇ Télécharger</button></div>`;
async function hydrate(){for(const i of document.querySelectorAll("img[data-fid]:not([src])")){const u=await files.url(i.dataset.fid);if(u&&i.isConnected)i.src=u}}

function render(){if(!U)return;sel&&dos()?renderDetail():(sel=null,renderList())}
const nwHTML=()=>`<div class="card" style="margin-top:14px"><h3>Étape 1 — Proforma</h3><label>Intitulé du dossier</label><input type="text" placeholder="Ex. : Cargaison matériel électrique" value="${esc(drafts.new)}" data-draft="new" data-input="draft" data-sc="new" data-ef="t" class="${inv("new","t")}">${fe("new","t")}<label>Document Proforma (PDF, photo, Word)</label><input type="file" accept="${ACCEPT}" data-action="draftfile" data-draft="new" data-sc="new" data-ef="f"><div class="mut fname">${dfl("new")}</div>${fe("new","f")}<div style="margin-top:14px;display:flex;gap:8px"><button class="btn" data-action="create">Créer le dossier</button><button class="btn sec" data-action="cancelnew">Annuler</button></div></div>`;
function applySearch(){const v=$("bq").value.toLowerCase();document.querySelectorAll(".dos").forEach(c=>c.classList.toggle("hidden",!c.textContent.toLowerCase().includes(v)))}
function renderList(){if(!U)return;const M=$("main");M.dataset.view="list";
 const mine=D.filter(d=>U.r=="E"||d.cl==U.c),act=mine.filter(d=>!wf.archived(d)),ar=mine.filter(wf.archived),me=act.filter(d=>wf.actor(d)==U.r);
 let L=tab=="arc"?ar:act;if(tab!="arc"&&flt=="me")L=me;if(tab!="arc"&&flt=="wait")L=act.filter(d=>wf.actor(d)!=U.r);
 const T=(on,t,f,l)=>`<button class="${on?"on":""}" data-action="tab" data-tab="${t}" data-flt="${f}">${l}</button>`;
 const nx=me[0],avg=act.length?Math.round(act.reduce((a,d)=>{const p=wf.progress(d);return a+p.done/p.total},0)/act.length*100):0,C=U.r=="C",
  hero=`<section class="hero"><div><span class="eyebrow">${C?"Bonjour, "+cli(U.c):"Espace Easy Douane"}</span><h1>${C?"Vos dossiers de douane, étape par étape.":"Tous les dossiers, un seul tableau de bord."}</h1><p>${C?"Chaque étape est horodatée : vous voyez en temps réel ce que nous faisons et ce que nous attendons de vous.":"Repérez en un coup d’œil les dossiers qui attendent une action de votre part."}</p><div class="cta">${C?'<button class="btn" data-action="new">+ Nouveau dossier</button>':'<button class="btn" data-action="tab" data-tab="act" data-flt="me">Dossiers à traiter</button>'}<button class="btn ghost" data-action="tab" data-tab="arc" data-flt="all">Voir les archives</button></div></div>
  <div class="glass">${nx?`<div class="mut">À votre tour</div><h3>${esc(nx.titre)}</h3><div class="mut">${esc(nx.id)} · ${C?"":cli(nx.cl)+" · "}${lbl(wf.current(nx))}</div><div class="cta"><button class="btn sm" data-action="open" data-id="${esc(nx.id)}">Ouvrir le dossier</button></div>`:`<div class="mut">Prochaine action</div><h3>Rien à faire pour le moment ✓</h3><div class="mut">${C?"Nous vous prévenons dès qu’une étape vous attend.":"Aucun dossier n’attend votre action."}</div>`}</div>
  <div class="kpis"><div><b>${act.length}</b><span>dossiers actifs</span></div><div><b>${me.length}</b><span>à votre tour</span></div><div><b>${ar.length}</b><span>archivés</span></div><div><b>${avg} %</b><span>progression moyenne</span></div></div></section>`;
 let h=hero+`<div class="row" style="margin-top:22px"><div><h2>${U.r=="E"?"Tous les dossiers":"Mes dossiers"}</h2><div class="mut">${me.length} dossier(s) à votre tour</div></div>${U.r=="C"?'<button class="btn" data-action="new">+ Nouveau dossier</button>':""}</div><div id="nwf">${showNew&&U.r=="C"?nwHTML():""}</div><div class="tabs">${T(tab=="act"&&flt=="all","act","all","Actifs ("+act.length+")")}${T(tab=="act"&&flt=="me","act","me","À votre tour ("+me.length+")")}${T(tab=="act"&&flt=="wait","act","wait","En attente de l’autre partie")}${T(tab=="arc","arc","all","Archives ("+ar.length+")")}</div><div class="grid">`;
 L.forEach(d=>{const s=wf.current(d),a=wf.actor(d),m=a==U.r,p=wf.progress(d),ac=wf.archived(d);
  h+=`<div class="card dos ${m&&!ac?"me":""}" data-action="open" data-id="${esc(d.id)}"><div class="row"><span class="code">${esc(d.id)}</span>${ac?'<span class="badge ok">Archivé</span>':`<span class="badge ${m?"me":""}">${m?"À votre tour":"En attente : "+who(a)}</span>`}</div><h3 style="margin-top:10px;font-size:16px">${esc(d.titre)}</h3><div class="mut">${cli(d.cl)} · entré le ${fmt(d.t0)}</div><div class="bar"><i style="width:${p.done/p.total*100}%"></i></div><div class="mut">${p.done}/${p.total} · ${s?"Étape "+s.k+" — "+s.n+(s.opt?" (hors compteur)":""):"Terminé"}</div></div>`});
 M.innerHTML=h+(L.length?"":'<div class="mut">Aucun dossier.</div>')+"</div>";
 M.insertAdjacentHTML("beforeend",`<h2 style="margin-top:26px">Toutes les étapes</h2>`+S.map(s=>{const n=act.filter(d=>wf.current(d).k==s.k).length;return`<div class="card" style="margin-top:8px"><div class="row"><b>Étape ${s.k} — ${s.n}</b><span><span class="tag">${WHO[s.a]}</span> <span class="badge ${n?"me":""}">${n} dossier(s) ici</span></span></div></div>`}).join(""));if(U.r=="E")applySearch()}

function banInner(d){const c=wf.current(d),a=wf.actor(d),m=a==U.r,p=wf.progress(d),o={done:"traitée",skip:"ignorée"}[p.opt]||"en attente";
 return `<div class="row"><span class="code" style="color:var(--tx)">${esc(d.id)}</span><span class="mut">${cli(d.cl)}</span></div><h2 style="margin-top:8px">${esc(d.titre)}</h2><div style="margin-top:6px">🕒 Entrée dans la plateforme : <b>${fmt(d.t0)}</b></div><div class="bar"><i style="width:${p.done/p.total*100}%"></i></div><div class="mut">Progression : ${p.done}/${p.total} étapes obligatoires</div><div class="mut">Étape 1.1 (requêtes) : optionnelle, non comptée dans les ${p.total} étapes — ${o}.</div><div class="turn ${m?"me":""}">${!c?"✅ Dossier archivé — consultable en lecture et téléchargement":m?"👉 À votre tour d’agir : "+lbl(c):"⏳ En attente de "+WHO[a]+" : "+lbl(c)}</div>${!c&&U.r=="E"?'<button class="btn" data-action="archive" style="margin-top:10px">⬇ Télécharger le dossier complet</button>':""}`}
function stepHTML(d,s,c,a){
 const k=s.k,r=d.st[k]||{f:{}},m=a==U.r,isC=!!c&&c.k==k,st=r.s=="done"?"done":r.s=="skip"?"skip":isC?"cur":"lock",can=isC&&m,own=r.s=="conf"?"E":s.a,mine=st!="done"&&st!="skip"&&own==U.r,
  cc=can||(U.r=="C"&&s.a=="C"&&!!c&&r.s!="conf"),ei=U.r=="E"&&s.a=="E"&&!!c&&r.s!="skip",ci=cc||ei,ea=U.r=="E"&&s.a=="E"&&!!c&&!can&&st!="done"&&st!="skip",sc=esc(d.id+"|"+k),rawSc=d.id+"|"+k,F=f=>fe(rawSc,f),I=f=>inv(rawSc,f),EA=f=>`data-sc="${sc}" data-ef="${f}"`;
 let h=`<div class="step ${st} ${mine?"mine":"other"}" data-step="${k}"><div class="dot">${st=="done"?"✓":st=="skip"?"↷":k}</div><div class="card"><div class="row"><b>Étape ${k} — ${s.n}</b><span>${s.opt?'<span class="tag" title="Non comptée dans les 17 étapes">hors compteur</span> ':""}<span class="tag">${WHO[s.a]}</span> ${st=="done"?`<span class="badge ok">Faite</span>`:st=="skip"?`<span class="badge sk">${s.skip||"Ignorée — Aucune requête nécessaire"}</span>`:r.s=="conf"?'<span class="badge sk">Versement déclaré</span>':mine?'<span class="badge me">À faire'+(isC?" — maintenant":"")+"</span>":'<span class="badge">'+(isC?"En attente de "+WHO[own]:"Pas encore")+"</span>"}</span></div>`;
 if(U.r=="E"&&c&&(s.rq||s.skip)&&st!="done")h+=`<label class="sw"><input type="checkbox" ${st=="skip"?"":"checked"} data-action="skip" data-k="${k}"><span class="trk"></span><span>${st=="skip"?"Étape désactivée — cliquer pour activer":"Étape activée — cliquer pour désactiver"}</span></label>`;
 if(r.t&&(st=="done"||st=="skip"||r.s=="conf"))h+=`<div class="mut">Validée le ${fmt(r.t2||r.t)} par ${who(r.by)}${r.t2?" (confirmée par EasyDouanes)":""}</div>`;
 if(r.ag&&(st=="done"||st=="skip"||r.s=="conf"))h+=`<div class="mut">Agent : <b data-notr>${esc(r.ag)}</b></div>`;
 if(r.num&&!can)h+=`<div style="margin-top:6px">${s.num} : <b>${esc(r.num)}</b></div>`;
 (r.rq||[]).forEach(q=>h+=`<div style="margin-top:8px"><span class="code">${esc(q.ref)}</span>${fileH(q)}</div>`);
 if(ci&&s.rq){const key="rq|"+d.id,ek=esc(key);h+=`<div class="slot"><label>Ajouter une requête (référence + document)</label><input type="text" placeholder="Référence" maxlength="80" value="${esc(drafts[key])}" data-draft="${ek}" data-input="draft" ${EA("rr")} class="${I("rr")}">${F("rr")}<input type="file" style="margin-top:6px" accept="${ACCEPT}" data-action="draftfile" data-draft="${ek}" ${EA("rf")}><div class="mut fname">${dfl(key)}</div>${F("rf")}${F("rq")}<div style="margin-top:8px"><button class="btn sm sec" data-action="addrq">Ajouter</button></div></div>`}
 (s.sl||[]).forEach(x=>{const f=r.f&&r.f[x[0]];if(f)h+=`<div class="slot"><div class="mut">${x[1]}</div>${fileH(f)}</div>`;
  if(ci)h+=`<div class="slot"><label>${f?"Remplacer — ":""}${x[1]}${x[2]?"":" *"}</label><label class="btn sm" style="display:inline-block;margin:0;color:#fff;cursor:pointer">📎 Importer le document<input type="file" hidden accept="${ACCEPT}" data-action="upload" data-k="${k}" data-slot="${x[0]}"></label>${F("sl:"+x[0])}</div>`});
 if(can&&s.num&&r.s!="conf")h+=`<label>${s.num}${s.numReq?" *":""}</label><input type="text" value="${esc(r.num)}" data-input="num" data-k="${k}" ${EA("num")} class="${I("num")}">${F("num")}`;
 if((can||ea)&&s.cm)h+=`<label>Commentaire visible par le client *</label><textarea rows="3" data-input="cm" data-k="${k}" ${EA("cm")} class="${I("cm")}">${esc(r.cm)}</textarea>${F("cm")}`;
 else if(r.cm)h+=`<div class="cm"><b>✔ Commentaire EasyDouanes :</b><br>${esc(r.cm)}</div>`;
 if(s.fl&&U.r=="E"&&(can||ea||st=="done"))h+=`<label class="sw" style="${ea?"opacity:.55":""}"><input type="checkbox" ${ea?"disabled":""} ${st=="done"?"checked":""} data-action="fait" data-k="${k}"><span class="trk"></span><span>${st=="done"?"Fait — le client voit l’étape en vert":ea?"Case « Fait » — disponible quand cette étape sera en cours":"Cocher quand l’étape est faite (le client la verra en vert)"}</span></label>`;
 if(can){h+=`<div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">`;
  if(r.s=="conf")h+=`<button class="btn ok" data-action="validate" data-k="${k}">Confirmer le versement reçu</button>`;
  else if(!s.fl)h+=`<button class="btn ok" data-action="validate" data-k="${k}">${s.conf?"Déclarer le versement":"Valider l’étape"}</button>`;
  h+="</div>"}
 else if(ea)h+=(s.fl?"":`<div style="margin-top:14px"><button class="btn ok" disabled style="opacity:.5">Valider l’étape</button></div>`)+`<div class="mut" style="margin-top:8px">Vous pouvez déjà préparer ce qui est à votre charge ; la validation sera possible quand les étapes précédentes seront terminées.</div>`;
 else if(isC)h+=`<div class="mut" style="margin-top:8px">En attente de ${WHO[a]}.</div>`;
 return h+"</div></div>"}
function renderDetail(){if(!U)return;const d=dos();if(!mine(d)){sel=null;return renderList()}
 const M=$("main");if(M.dataset.view!="detail"){M.dataset.view="detail";M.innerHTML=`<button class="btn sm sec" data-action="back">← Retour</button><div class="ban" id="ban" style="margin-top:12px"></div><div id="steps"></div>`}
 const c=wf.current(d),a=wf.actor(d);$("ban").innerHTML=banInner(d);$("steps").innerHTML=S.map(s=>stepHTML(d,s,c,a)).join("");hydrate()}
// Rendu ciblé : une seule étape + bandeau, sans toucher aux autres étapes (ni à leurs champs en cours de saisie).
function renderStep(k){if(!onView("detail"))return;const d=dos(),el=document.querySelector('[data-step="'+k+'"]');if(!mine(d)||!el)return renderDetail();
 el.outerHTML=stepHTML(d,SK(k),wf.current(d),wf.actor(d));$("ban").innerHTML=banInner(d);hydrate()}

async function renderClients(){if(!may("clients"))return renderList();const M=$("main");M.dataset.view="clients";
 let P={};try{(await retry(()=>sb.rpc("ed_md_codes",{p_tok:TOK}))).forEach(x=>P[x.client_id]=x.defini)}catch(e){ui.toast(storeMsg(e),1)}
 if(!onView("clients")||!may("clients"))return;
 M.innerHTML=`<button class="btn sm sec" data-action="back">← Retour</button><h2 style="margin-top:12px">Clients</h2><div class="card" style="margin-top:12px"><label>Nom de l’entreprise</label><input type="text" id="cn"><label>Téléphone</label><input type="text" id="ct" inputmode="tel"><label>Numéro de dossier</label><input type="text" id="cnum"><label>Code PIN (6 lettres ou chiffres minimum)</label><input type="text" id="cp" autocomplete="off"><div style="margin-top:12px"><button class="btn" data-action="addclient">Créer le client</button></div></div><div class="grid" style="margin-top:14px">${ACC.map(a=>`<div class="card"><div class="row"><b>${esc(a.nom)}</b><span class="badge ${a.actif?"ok":""}">${a.actif?"Actif":"Désactivé"}</span></div><div class="mut">${esc(a.tel||"")}</div><div style="margin-top:8px">PIN : <span class="code">${P[a.id]?"••••••":"—"}</span> <span class="mut">${P[a.id]?"PIN défini":"PIN non défini"}</span></div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn sm sec" data-action="newpw" data-id="${esc(a.id)}">Nouveau PIN</button><button class="btn sm sec" data-action="toggleacc" data-id="${esc(a.id)}">${a.actif?"Désactiver":"Réactiver"}</button></div></div>`).join("")}</div>`}

