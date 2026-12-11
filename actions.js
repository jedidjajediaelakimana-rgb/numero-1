
"use strict";
/* Actions (délégation d'événements data-action / data-input). */
/* ---- actions (délégation d’événements : data-action / data-input) ---- */
const A={
 open(t){sel=t.dataset.id;renderDetail();scrollTo(0,0)},
 refus(){const l=refused();pvSeq++;$("pvt").textContent="Envois refusés (conservés sur cet appareil)";
  $("pvb").innerHTML=l.map(o=>{const p=o.p||{},names=[...Object.values(p.f||{}),...(p.rq||[])].map(x=>x&&x.name).filter(Boolean);
   return`<div class="cm"><b data-notr>${esc(o.d)} · ${esc(o.k)}</b> <span class="mut">${fmt(o.le)}</span><div data-notr>${esc(o.motif)}</div>${[p.num,p.cm,...names].filter(Boolean).map(v=>`<div class="mut" data-notr>${esc(v)}</div>`).join("")}</div>`}).join("")||'<div class="mut">Aucun.</div>';
  if(!$("pv").open)$("pv").showModal()},
 back(){sel=null;renderList()},
 tab(t){tab=t.dataset.tab;flt=t.dataset.flt;renderList()},
 new(){if(U.one)return ui.toast("Entrez avec votre PIN pour créer un dossier.",1);if(!allow("create"))return;showNew=true;renderList()},
 cancelnew(){showNew=false;delete drafts.new;delete dfiles.new;delete errs.new;renderList()},
 login(t){return connect(t,async()=>{ok_(await sb.auth.signInWithPassword({email:$("lid").value.trim(),password:$("cd").value}));
  const me=ok_(await sb.rpc("ed_moi"));if(!me||me.r!="E"){await sb.auth.signOut();throw new Error("Ce compte n’est pas un compte EasyDouanes.")}await sb.rpc("ed_pin_fermer",{p_tok:TOK});await gate(me)})},
 client(t){return connect(t,async()=>{const code=$("pin").value.trim();if(!code)throw new Error("Saisissez votre PIN ou numéro de dossier.");
  const s=ok_(await sb.auth.getSession()).session;if(!s||!s.user.is_anonymous)ok_(await sb.auth.signInAnonymously());
  const me=ok_(await sb.rpc("ed_entrer",{code}));if(!me||me.err)throw new Error(me?me.err:"Accès impossible.");await enter(me)})},
 mode(t){const m=t.dataset.m;["fc","fa"].forEach(i=>$(i).classList.toggle("hidden",i!=m));document.querySelectorAll('[data-action="mode"]').forEach(b=>b.classList.toggle("sec",b!=t));$("er").textContent="";$(m=="fc"?"pin":"lid").focus()},
 copycred(t){navigator.clipboard.writeText(t.dataset.txt).then(()=>ui.toast("Copié."),()=>ui.toast("Copie impossible : sélectionnez le texte à la main.",1))},
 pwd(){if(!allow("password"))return;const C=U.r=="C";$("pwd").querySelector("h3").textContent=C?"Changer mon PIN":"Changer mon mot de passe";$("pwd").querySelector("label").textContent=C?"Nouveau PIN (6 lettres ou chiffres minimum)":"Nouveau mot de passe (8 caractères minimum)";$("pw1").value="";$("pwe").textContent="";$("pwd").showModal()},
 pwclose(){$("pwd").close()},
 async pwsave(){if(!allow("password"))return;const n=$("pw1").value,e=$("pwe");
  try{if(U.r=="C"){const p=n.trim();if(!PIN_CLIENT.test(p)){e.textContent="6 lettres ou chiffres minimum.";return}
    const r=await sb.rpc("ed_changer_pin",{p_pin:p});if(r.error||r.data){e.textContent=r.error?r.error.message:r.data;return}$("pwd").close();$("pw1").value="";return ui.toast("PIN modifié. Utilisez-le à la prochaine connexion.")}
   if(n.trim().length<8){e.textContent="8 caractères minimum.";return}
   const r=await sb.auth.updateUser({password:n});if(r.error){e.textContent=r.error.message;return}$("pwd").close();$("pw1").value="";ui.toast("Mot de passe modifié.")}
  catch(x){e.textContent=storeMsg(x)}},
 async switch(){await flush();if(!await ui.confirm(box.length?"Des modifications ne sont pas encore envoyées. Elles partiront à votre prochaine connexion sur cet appareil. Se déconnecter ?":"Se déconnecter ?","Se déconnecter"))return;
  if(U.p){await sendA();try{await sb.rpc("ed_pin_fermer",{p_tok:TOK})}catch(e){}try{sessionStorage.removeItem("ed-tok")}catch(e){}}leaving=true;await sb.auth.signOut();location.reload()},
 draftfile(t){dfiles[t.dataset.draft]=t.files[0]||undefined;if(!t.files[0])delete dfiles[t.dataset.draft];t.nextElementSibling.innerHTML=dfl(t.dataset.draft);clearFieldErr(t)},
 async create(){if(!allow("create"))return;const t=(drafts.new||"").trim(),f=dfiles.new;
  if(!t||!f)return ui.toast("Intitulé et Proforma obligatoires.",1);
  if(t.length>200)return ui.toast("Intitulé trop long (200 caractères maximum).",1);
  try{await files.check(await shrink(f))}catch(e){return ui.toast(e.message,1)} // avant de créer : pas de dossier vide pour un mauvais fichier
  try{const id=ok_(await sb.rpc("ed_creer_dossier",{p_titre:t}));if(!id)throw new Error("Dossier non créé.");
   const d={id,cl:U.c,titre:t,t0:Date.now(),st:{}},cur=()=>{let z=D.find(x=>x.id==id);if(!z)D.unshift(z=d);return z};
   cur();delete drafts.new;delete dfiles.new;showNew=false;sel=id;
   try{const x=await files.ingest(f,id),z=cur();z.st["1"]={s:"done",t:Date.now(),by:"C",f:{pf:x}};await save(z,1);ui.toast("Dossier créé : "+id)}
   catch(e){ui.toast("Dossier créé, ajoutez le Proforma à l’étape 1. "+e.message,1)}
   if(sel==id&&onWork())renderDetail()}catch(e){ui.toast(storeMsg(e),1)}},
 async upload(t){const id=sel,k=t.dataset.k,sl=t.dataset.slot,f=t.files[0];t.value="";if(!f)return;
  const find=()=>D.find(z=>z.id==id),permitted=d=>mine(d)&&wf.canDeposit(d,k,U.r)&&(SK(k).sl||[]).some(x=>x[0]==sl);
  if(!permitted(find()))return deny();
  const key=id+"|"+k+"|"+sl;if(pending.has(key))return ui.toast("Un envoi est déjà en cours pour ce document.",1);pending.add(key);
  try{const x=await files.ingest(f,id),d=find();
   if(!permitted(d)){files.discard(x.id);throw new Error("L’étape a changé pendant l’envoi : le document n’a pas été rattaché.")}
   wf.rec(d,k).f[sl]=x;delete(errs[id+"|"+k]||{})["sl:"+sl];await save(d,1)}
  catch(e){const d=find();if(d)setErr(d,k,{["sl:"+sl]:e.message});ui.toast(e.message,1)}
  finally{pending.delete(key)}
  if(sel==id)renderStep(k)},
 async addrq(){const d=dos(),k="1.1";if(!mine(d)||!wf.canDeposit(d,k,U.r))return deny();
  const id=d.id,key="rq|"+id,ref=(drafts[key]||"").trim(),f=dfiles[key];if(!ref||!f)return ui.toast("Complétez la référence et le document.",1);
  if(ref.length>80)return ui.toast("Référence trop longue (80 caractères maximum).",1);
  try{const x=await files.ingest(f,id),z=D.find(y=>y.id==id);
   if(!mine(z)||!wf.canDeposit(z,k,U.r)){files.discard(x.id);throw new Error("L’étape a changé pendant l’envoi : le document n’a pas été rattaché.")}
   const r=wf.rec(z,k);(r.rq=r.rq||[]).push({ref,...x});delete drafts[key];delete dfiles[key];await save(z,1);if(sel==id&&onView("detail"))renderDetail();ui.toast("Requête ajoutée.")}catch(e){ui.toast(e.message,1)}},
 skip(t){const d=dos();if(!mine(d))return;const k=t.dataset.k,x=wf.toggleSkip(d,k,U.r);ui.toast(x.msg,!x.ok);if(x.ok){if(d.st[k].s)sign(d,k);save(d)}renderDetail()},
 fait(t){const d=dos();if(!mine(d))return;const k=t.dataset.k,x=wf.setFait(d,k,t.checked,U.r);if(x.ok){sign(d,k);clearErr(d,k);save(d);ui.toast(x.msg);renderDetail()}else if(x.missing)showMissing(d,k,x.missing);else{renderStep(k);ui.toast(x.msg,1)}},
 validate(t){const d=dos();if(!mine(d))return;const k=t.dataset.k,x=wf.validate(d,k,U.r);
  if(!x.ok){if(x.missing)showMissing(d,k,x.missing);else if(x.field){setErr(d,k,{[x.field]:x.msg});renderStep(k);ui.toast(x.msg,1)}else{renderDetail();ui.toast(x.msg,1)}return}
  sign(d,k);clearErr(d,k);save(d);renderDetail();ui.toast(x.status=="conf"?"Versement déclaré, en attente de confirmation.":"Étape enregistrée.")},
 async preview(t){const fid=t.dataset.fid,type=t.dataset.type,name=t.dataset.name,seq=++pvSeq;pvId=fid;
  $("pvt").textContent=name;$("pvb").innerHTML='<div class="mut" style="margin-top:10px">Chargement…</div>';if(!$("pv").open)$("pv").showModal();
  const u=await files.url(fid);if(seq!=pvSeq||!$("pv").open)return; // fermé ou autre aperçu entre-temps
  if(!u){$("pv").close();return ui.toast("Fichier introuvable.",1)}
  $("pvb").innerHTML=`<a class="btn sm" href="${esc(u)}" target="_blank" rel="noopener" style="display:inline-block;margin-top:10px;text-decoration:none">Ouvrir en plein écran</a>`+(type=="application/pdf"?`<iframe src="${esc(u)}" title="Aperçu du PDF"></iframe>`:`<img src="${esc(u)}" alt="">`)},
 async dl(t){const b=await files.blob(t.dataset.fid).catch(()=>null);if(!b)return ui.toast("Fichier introuvable.",1);
  try{const dls=window.claude&&await claude.use("downloads");
   if(dls){await dls.save({filename:t.dataset.name,data:b});return}
   const u=await files.url(t.dataset.fid);if(!u)throw 0;const a=document.createElement("a");a.href=u;a.download=t.dataset.name;document.body.appendChild(a);a.click();a.remove()}
  catch(e){if(e&&e.code=="declined")return;ui.toast(e&&e.code=="rejected_extension"?"Ce format ne peut pas être téléchargé depuis cette page : utilisez l’aperçu ou demandez le fichier à EasyDouanes.":"Téléchargement impossible.",1)}},
 closepv(){$("pv").close()}};
document.addEventListener("click",e=>{const t=e.target.closest("[data-action]");if(!t||/^(INPUT|SELECT)$/.test(t.tagName))return;if(A[t.dataset.action])A[t.dataset.action](t)});
document.addEventListener("change",e=>{const t=e.target;if(t.dataset&&t.dataset.action&&/^(INPUT|SELECT)$/.test(t.tagName))A[t.dataset.action](t)});
// Saisie : on met seulement l’état en mémoire à jour (aucun re-rendu) ; l’écriture en base est différée.
document.addEventListener("input",e=>{const t=e.target,f=t.dataset&&t.dataset.input;if(!f)return;
 if(t.dataset.draft)drafts[t.dataset.draft]=t.value;
 if(f!="draft"){const d=dos();if(mine(d)&&wf.canEdit(d,t.dataset.k,f,U.r)){wf.rec(d,t.dataset.k)[f]=t.value;queue(d.id)}else ui.toast("Cette étape a changé : la saisie n’est plus modifiable.",1)}clearFieldErr(t)});
["lid","cd","pin"].forEach(i=>$(i).addEventListener("keydown",e=>{if(e.key=="Enter")i=="pin"?A.client():A.login()}));
$("bq").addEventListener("input",()=>{if(sel||/^(clients|news|audit|notifs|msgs|pins|mymsg)$/.test($("main").dataset.view)){sel=null;renderList()}applySearch()});
$("pv").addEventListener("close",()=>{pvSeq++;pvId=null;$("pvb").innerHTML=""});
document.addEventListener("input",e=>{if(!e.target.dataset.sc)e.target.classList.remove("invalid")});
$("toast").addEventListener("click",()=>$("toast").classList.add("hidden"));

