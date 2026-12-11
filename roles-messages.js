
"use strict";
/* PIN, rôles, audit, notifications, messages, codes clients. */
/* ==================== 4c. PIN, RÔLES, AUDIT, NOTIFICATIONS, MESSAGES ==================== */
const TOK=(()=>{try{let t=sessionStorage.getItem("ed-tok");if(!t){t=uid();sessionStorage.setItem("ed-tok",t)}return t}catch(e){return uid()}})();
const LVN={1:"Agent",2:"MD",3:"CEO"};
const PE={bad:"Code PIN incorrect.",lock:"Trop d’essais. Réessayez dans 5 minutes.",role:"Action réservée.",pin_format:"Format invalide : 4 à 12 lettres ou chiffres.",pin_pris:"Ce code PIN est déjà utilisé.",dernier_ceo:"Impossible de supprimer le dernier CEO.",soi:"Impossible de supprimer votre propre profil."};
const AC={dossier_creer:"Dossier créé",doc_ajout:"Document ajouté",doc_modif:"Document modifié",doc_retrait:"Document retiré",etape_validee:"Étape validée",etape_ignoree:"Étape ignorée",etape_declaree:"Versement déclaré",etape_annulee:"Étape remise à faire",champ_modif:"Information modifiée",connexion:"Connexion",deconnexion:"Déconnexion",client_cree:"Client créé",code_client:"Nouveau code client",client_etat:"Statut client modifié",message_reponse:"Réponse à un client",message_client:"Message d’un client",pin_cree:"Profil créé",pin_modif:"Profil modifié",pin_supprime:"Profil supprimé"};
let PM=null,AL=[],bA=0,AF="",AQ="",NN=-1,HB=0,AUD=[];
try{AL=JSON.parse(localStorage.getItem("ed-audit-attente"))||[]}catch(e){}
const rpc=(f,a)=>retry(()=>sb.rpc(f,Object.assign({p_tok:TOK},a||{})));
const keepA=()=>{try{localStorage.setItem("ed-audit-attente",JSON.stringify(AL))}catch(e){}};

/* -- Accès : e-mail + mot de passe, puis PIN personnel (vérifié côté serveur) -- */
async function gate(me){PM=me;let p=null;try{p=ok_(await sb.rpc("ed_profil_actif",{p_tok:TOK}))}catch(e){}
 if(p&&p.id)return enter(me,p);
 $("login").classList.add("hidden");$("app").classList.add("hidden");$("pinscr").classList.remove("hidden");$("pinp").value="";$("pine").textContent="";$("pinp").focus()}
function afterEnter(){const E=U.r=="E",sh=(i,v)=>$(i).classList.toggle("hidden",!v);
 sh("bau",may("audit"));sh("bnt",may("notifs"));sh("bms",may("msgs"));sh("bpn",may("pins"));sh("bcl",may("clients"));sh("bmc",may("mymsg"));
 sh("bpw",may("password"));
 if(E){clearInterval(HB);const hb=()=>sb.rpc("ed_battement",{p_tok:TOK}).then(()=>0,()=>0);hb();HB=setInterval(hb,30000);pollN();sendA()}}
let polling=false;
async function pollN(){if(!U||!U.p||!may("notifs")||document.hidden||polling)return;polling=true;try{const n=ok_(await sb.rpc("ed_notifs_nb",{p_tok:TOK}));
 $("bnt").textContent="🔔 "+n;if(NN>=0&&n>NN)ui.toast("Nouvelle notification.");NN=n}catch(e){}finally{polling=false}}
setInterval(pollN,20000);

/* -- Journal d’audit : écrit côté serveur sous le nom du PIN actif -- */
function audit(a,d,t){if(!U||!U.p)return;const by=U.p.id;if(a=="champ_modif"){const i=AL.findIndex(x=>x.a==a&&x.d==d&&x.t==t&&x.by==by);if(i>=0)AL.splice(i,1)}
 AL.push({a,d,t,at:Date.now(),by});keepA();sendA()}
let tA;
// Chaque action part sous le profil PIN qui l’a faite ; celles d’un autre profil attendent son retour.
async function sendA(){if(bA||!U||!U.p)return;bA=1;clearTimeout(tA);const me=U.p.id;
 const done=o=>{const i=AL.indexOf(o);if(i>=0)AL.splice(i,1);keepA()};
 try{for(let o;(o=AL.find(x=>!x.by||x.by==me));){
  try{await retry(()=>sb.rpc("ed_log",{p_tok:TOK,p_action:o.a,p_dossier:o.d||null,p_detail:o.t||null,p_at:new Date(o.at).toISOString()}));done(o)}
  catch(e){if(e.code&&!/^PGRST30/.test(e.code)&&(e.code!="42501"||await hasSession())){done(o);continue}throw e}}}
 catch(e){tA=setTimeout(sendA,8000)}finally{bA=0}}
function diffLog(id,k,oj,nj){if(!U||!U.p)return;const s=SK(k);if(!s)return;let o,n;try{o=oj?JSON.parse(oj):{f:{}};n=JSON.parse(nj)}catch(e){return}
 const pre=k+"|",out=[];
 (s.sl||[]).forEach(([c,l])=>{const a=(o.f||{})[c],b=(n.f||{})[c];
  if(b&&!a)out.push(["doc_ajout",pre+l+"|"+b.name]);else if(a&&!b)out.push(["doc_retrait",pre+l+"|"+a.name]);else if(a&&b&&a.id!=b.id)out.push(["doc_modif",pre+l+"|"+b.name])});
 const ro=o.rq||[],rn=n.rq||[];
 rn.filter(x=>!ro.some(y=>y.id==x.id)).forEach(x=>out.push(["doc_ajout",pre+"Requête|"+x.ref+" — "+x.name]));
 ro.filter(x=>!rn.some(y=>y.id==x.id)).forEach(x=>out.push(["doc_retrait",pre+"Requête|"+x.ref+" — "+x.name]));
 if(o.s!=n.s)out.push([{done:"etape_validee",skip:"etape_ignoree",conf:"etape_declaree"}[n.s]||"etape_annulee",pre]);
 if((o.num||"")!=(n.num||"")||(o.cm||"")!=(n.cm||""))out.push(["champ_modif",pre+(s.cm?"Commentaire":"Numéro")]);
 out.forEach(([a,t])=>audit(a,id,t))}
const auD=a=>{const d=String(a.detail||""),p=d.split("|"),s=p.length>1&&SK(p[0]);
 if(s)return`<span>Étape ${esc(p[0])} — ${esc(s.n)}</span>`+(p[1]?` · <span>${esc(p[1])}</span>`:"")+(p[2]?` · <b data-notr>${esc(p.slice(2).join("|"))}</b>`:"");
 return d?`<span data-notr>${esc(d)}</span>`:""};
const act=a=>Object.hasOwn(AC,a)?AC[a]:esc(a);
const auRow=a=>`<tr><td>${fmt(a.cree)}</td><td><b data-notr>${esc(a.acteur)}</b> <span class="tag">${LVN[a.niveau]||""}</span></td><td>${act(a.action)}</td><td>${a.dossier?`<span class="code">${esc(a.dossier)}</span>`:""}</td><td>${auD(a)}</td></tr>`;

/* -- Onglet Audit (MD + CEO) -- */
function paintAudit(){const q=AQ.toLowerCase(),L=AUD.filter(a=>(!AF||a.acteur==AF)&&(!q||(a.acteur+" "+(AC[a.action]||a.action)+" "+(a.dossier||"")+" "+(a.detail||"")).toLowerCase().includes(q)));
 const t=$("aut");if(t)t.innerHTML=`<tr><th>Date et heure</th><th>Utilisateur</th><th>Action</th><th>Dossier</th><th>Détail</th></tr>`+(L.length?L.map(auRow).join(""):`<tr><td colspan="5" class="mut">Aucune action enregistrée.</td></tr>`)}
let auBusy=false;
async function drawAudit(){if(auBusy||!may("audit"))return;auBusy=true;try{await paintPresence()}finally{auBusy=false}}
async function paintPresence(){let P=[];try{[AUD,P]=await Promise.all([rpc("ed_audit_liste",{p_limit:300}),rpc("ed_presence")]);AUD=AUD||[];P=P||[]}catch(e){return ui.toast(storeMsg(e),1)}
 const u=$("aup");if(!u)return;
 u.innerHTML=P.length?P.map(p=>`<div class="card"><div class="row"><b data-notr>${esc(p.nom)}</b><span class="tag">${LVN[p.niveau]||""}</span><span class="badge ok">En ligne</span></div><div class="mut"><span>Dernière activité :</span> ${fmt(p.vu)}</div></div>`).join(""):'<div class="mut">Aucun utilisateur connecté.</div>';
 const s=$("afa"),names=[...new Set(AUD.map(a=>a.acteur))];
 if(s&&s.options.length!=names.length+1){s.innerHTML='<option value="">Tous les utilisateurs</option>'+names.map(n=>`<option value="${esc(n)}" data-notr>${esc(n)}</option>`).join("");s.value=AF}
 paintAudit()}
function renderAudit(){if(!may("audit"))return renderList();const M=$("main");M.dataset.view="audit";
 M.innerHTML=`<button class="btn sm sec" data-action="back">← Retour</button><h2 style="margin-top:12px">Audit &amp; traçabilité</h2><div class="mut">Mise à jour automatique toutes les 15 secondes.</div><h3 style="margin-top:14px">Connectés en ce moment</h3><div id="aup" class="grid"></div><h3 style="margin-top:18px">Historique des actions</h3><div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0"><select id="afa" data-action="afilt"><option value="">Tous les utilisateurs</option></select><input type="text" id="afq" placeholder="Rechercher un dossier ou une action" style="max-width:280px" value="${esc(AQ)}"></div><div style="overflow-x:auto"><table class="aut" id="aut"></table></div>`;drawAudit()}
setInterval(()=>{if(U&&!document.hidden&&$("main").dataset.view=="audit")drawAudit()},15000);
document.addEventListener("input",e=>{if(e.target.id=="afq"){AQ=e.target.value;paintAudit()}});

/* -- Notifications (MD : actions des agents ; CEO : activité de la MD) -- */
async function renderNotifs(){if(!may("notifs"))return renderList();const M=$("main");M.dataset.view="notifs";let L=[];
 try{L=await rpc("ed_notifs_liste")||[];rpc("ed_notifs_lues").then(pollN,()=>0)}catch(e){ui.toast(storeMsg(e),1)}
 if(!onView("notifs"))return;
 M.innerHTML=`<button class="btn sm sec" data-action="back">← Retour</button><h2 style="margin-top:12px">Notifications</h2><div class="grid" style="margin-top:12px">${L.length?L.map(n=>`<div class="card ${n.lu?"":"me"}"><div class="row"><b data-notr>${esc(n.acteur)}</b><span class="mut">${fmt(n.cree)}</span></div><div>${act(n.action)} ${n.dossier?`<span class="code">${esc(n.dossier)}</span>`:""}</div><div class="mut">${auD(n)}</div></div>`).join(""):'<div class="mut">Aucune notification.</div>'}</div>`}

/* -- Commentaires clients : lus et traités par la MD uniquement -- */
async function renderMsgs(){if(!may("msgs"))return renderList();const M=$("main");M.dataset.view="msgs";let L=[];
 try{L=await rpc("ed_messages_liste")||[]}catch(e){ui.toast(/P0001/.test(e.code||"")?"Action réservée.":storeMsg(e),1)}
 if(!onView("msgs"))return;
 M.innerHTML=`<button class="btn sm sec" data-action="back">← Retour</button><h2 style="margin-top:12px">Messages des clients</h2><div class="grid" style="margin-top:12px">${L.length?L.map(m=>`<div class="card"><div class="row"><b data-notr>${esc(m.client_nom)}</b><span class="mut">${fmt(m.cree)}</span></div><p data-notr style="white-space:pre-wrap">${esc(m.texte)}</p>${m.reponse?`<div class="cm"><b>Réponse</b> <span class="mut" data-notr>${esc(m.repondu_par)} · ${fmt(m.repondu_le)}</span><br><span data-notr style="white-space:pre-wrap">${esc(m.reponse)}</span></div>`:`<label>Votre réponse</label><textarea rows="3" id="rp-${esc(m.id)}" maxlength="2000"></textarea><div style="margin-top:8px"><button class="btn sm" data-action="reply" data-id="${esc(m.id)}">Répondre</button></div>`}</div>`).join(""):'<div class="mut">Aucun message.</div>'}</div>`}
async function renderMyMsg(){if(!may("mymsg"))return renderList();const M=$("main");M.dataset.view="mymsg";let L=[];
 try{L=ok_(await sb.rpc("ed_messages_client"))||[]}catch(e){ui.toast(storeMsg(e),1)}
 if(!onView("mymsg"))return;
 M.innerHTML=`<button class="btn sm sec" data-action="back">← Retour</button><h2 style="margin-top:12px">Écrire à Easy Douane</h2><div class="mut">Votre message sera lu par la direction, qui vous répondra ici.</div><div class="card" style="margin-top:12px"><label>Votre message</label><textarea rows="4" id="mt" maxlength="2000"></textarea><div style="margin-top:10px"><button class="btn" data-action="sendmsg">Envoyer</button></div></div><div class="grid" style="margin-top:14px">${L.map(m=>`<div class="card"><div class="mut">${fmt(m.cree)}</div><p data-notr style="white-space:pre-wrap">${esc(m.texte)}</p>${m.reponse?`<div class="cm"><b>Réponse</b><br><span data-notr style="white-space:pre-wrap">${esc(m.reponse)}</span></div>`:'<span class="badge">En attente de réponse</span>'}</div>`).join("")}</div>`}

/* -- Gestion des accès (CEO uniquement) -- */
const DX=[["ed_profil_actif"],["ed_audit_liste",{p_limit:1}],["ed_presence"],["ed_notifs_nb"],["ed_messages_liste"],["ed_md_codes"],["ed_profils_liste"],["ed_log"]];
async function renderPins(){if(!may("pins"))return renderList();const M=$("main");M.dataset.view="pins";let L=[];
 try{L=await rpc("ed_profils_liste")||[]}catch(e){ui.toast(storeMsg(e),1)}
 if(!onView("pins"))return;
 M.innerHTML=`<button class="btn sm sec" data-action="back">← Retour</button><h2 style="margin-top:12px">Accès &amp; PIN</h2><div class="mut">Seul le CEO modifie les codes PIN. Un PIN existant n’est jamais affiché.</div><div class="card" style="margin-top:12px"><label>Nom du profil</label><input type="text" id="pn" maxlength="40"><label>Niveau</label><select id="pl">${[1,2,3].map(n=>`<option value="${n}">${LVN[n]}</option>`).join("")}</select><label>Code PIN (4 à 12 lettres ou chiffres)</label><input type="text" id="pc" autocomplete="off" maxlength="12"><div style="margin-top:12px"><button class="btn" data-action="pincreate">Créer le profil</button></div></div><div class="grid" style="margin-top:14px">${L.map(p=>`<div class="card"><div class="row"><span class="tag">${LVN[p.niveau]||""}</span></div><label>Nom du profil</label><input type="text" id="pn-${esc(p.id)}" value="${esc(p.nom)}" maxlength="40"><div class="mut">${p.defini?"PIN défini":"PIN non défini"}</div><label>Nouveau PIN (laisser vide pour conserver l’actuel)</label><input type="text" id="pp-${esc(p.id)}" value="" placeholder="4 à 12 lettres ou chiffres" maxlength="12" autocomplete="off"><div style="margin-top:10px;display:flex;gap:8px"><button class="btn sm" data-action="pinsave" data-id="${esc(p.id)}">Enregistrer</button><button class="btn sm sec" data-action="pindel" data-id="${esc(p.id)}">Supprimer</button></div></div>`).join("")}</div><div class="card" style="margin-top:14px"><b>Vérifier la connexion Supabase</b><div id="dg" style="margin-top:8px"></div><div style="margin-top:10px"><button class="btn sm sec" data-action="diag">Lancer le test</button></div></div>`}
const VW={audit:renderAudit,notifs:renderNotifs,msgs:renderMsgs,pins:renderPins,mymsg:renderMyMsg};
const pinDone=async(r,m)=>{if(r&&r.err)return ui.toast(PE[r.err]||r.err,1);ui.toast(m);renderPins()};
Object.assign(A,{
 async pin(){const v=$("pinp").value.trim();if(!v){$("pine").textContent="Saisissez votre code PIN personnel.";return}
  $("pine").textContent="Vérification…";
  try{const p=ok_(await sb.rpc("ed_pin_verifier",{p_tok:TOK,p_pin:v}));if(!p||p.err){$("pine").textContent=PE[p&&p.err]||"Code PIN incorrect.";$("pinp").select();return}
   $("pinscr").classList.add("hidden");$("pinp").value="";$("pine").textContent="";await enter(PM,p)}
  catch(e){$("pinscr").classList.remove("hidden");$("pine").textContent=storeMsg(e)}}, // jamais d’écran vide
 async pinback(){try{await sb.auth.signOut()}catch(e){}location.reload()},
 audit(){if(allow("audit"))renderAudit()},notifs(){if(allow("notifs"))renderNotifs()},msgs(){if(allow("msgs"))renderMsgs()},pins(){if(allow("pins"))renderPins()},mymsg(){if(allow("mymsg"))renderMyMsg()},
 afilt(t){AF=t.value;paintAudit()},
 async reply(t){if(!allow("msgs"))return;const id=t.dataset.id,v=(($("rp-"+id)||{}).value||"").trim();if(!v)return ui.toast("Message obligatoire.",1);
  try{ok_(await sb.rpc("ed_message_repondre",{p_tok:TOK,p_id:id,p_texte:v}));ui.toast("Réponse envoyée.");renderMsgs()}catch(e){ui.toast(storeMsg(e),1)}},
 async sendmsg(){if(!allow("mymsg"))return;const v=($("mt").value||"").trim();if(!v)return ui.toast("Message obligatoire.",1);
  try{ok_(await sb.rpc("ed_message_envoyer",{p_texte:v}));ui.toast("Message envoyé.");renderMyMsg()}catch(e){ui.toast(storeMsg(e),1)}},
 async pincreate(){if(!allow("pins"))return;const nom=$("pn").value.trim(),pin=$("pc").value.trim();
  if(!nom)return invalid("pn","Nom du profil obligatoire.");if(!PIN_PROFIL.test(pin))return invalid("pc",PE.pin_format);
  try{pinDone(await rpc("ed_profil_creer",{p_nom:nom,p_niveau:+$("pl").value,p_pin:pin}),"Profil créé.")}catch(e){ui.toast(storeMsg(e),1)}},
 async pinsave(t){if(!allow("pins"))return;const id=t.dataset.id,nom=$("pn-"+id).value.trim(),pin=$("pp-"+id).value.trim();
  if(!nom)return invalid("pn-"+id,"Nom du profil obligatoire.");if(pin&&!PIN_PROFIL.test(pin))return invalid("pp-"+id,PE.pin_format);
  try{pinDone(await rpc("ed_profil_modifier",{p_id:id,p_nom:nom,p_pin:pin}),"Profil modifié.")}catch(e){ui.toast(storeMsg(e),1)}},
 async pindel(t){if(!allow("pins")||!await ui.confirm("Supprimer ce profil ? Cet utilisateur ne pourra plus se connecter.","Supprimer"))return;
  try{pinDone(await rpc("ed_profil_supprimer",{p_id:t.dataset.id}),"Profil supprimé.")}catch(e){ui.toast(storeMsg(e),1)}},
 async diag(){if(!allow("pins"))return;const o=[];
  for(const[n,a]of DX){const r=await sb.rpc(n,Object.assign({p_tok:TOK},a||{}));const c=(r.error&&r.error.code)||"";
   o.push([!r.error||c=="P0001",n,/^(PGRST202|42883)$/.test(c)])}
  for(const t of["ed_dossiers","ed_clients","ed_nouvelles"]){const r=await sb.from(t).select("*",{count:"exact",head:true});o.push([!r.error,t,false])}
  const s=await sb.storage.from(BUCKET).list("",{limit:1});o.push([!s.error,BUCKET,false]);
  $("dg").innerHTML=o.map(([k,n,m])=>`<div data-notr>${k?"✅":"❌"} ${esc(n)}${m?" — "+esc(tc("Fonction absente : exécutez easydouane_pin_roles.sql")):""}</div>`).join("");
  sync();const used=JSON.stringify([D,box]),lost=ledger.read().filter(x=>!used.includes(x.id));
  if(lost.length)$("dg").insertAdjacentHTML("beforeend",`<div style="margin-top:8px"><b>Fichiers envoyés mais non rattachés (cet appareil)</b> : ${lost.length}${lost.map(x=>`<div class="mut" data-notr>${esc(x.id)} — ${esc(x.name)}</div>`).join("")}</div>`)}});

/* -- Codes clients : réservés à la MD (contrôle aussi côté serveur) -- */
const invalid=(id,msg)=>{const e=$(id);if(e){e.classList.add("invalid");e.focus()}ui.toast(msg,1)};
const answered=r=>{if(r&&r.err)throw new Error(PE[r.err]||r.err);return r};
Object.assign(A,{
 clients(){if(allow("clients"))renderClients()},
 async addclient(){if(!allow("clients"))return;const nom=$("cn").value.trim(),tel=$("ct").value.trim(),num=$("cnum").value.trim(),pin=$("cp").value.trim();
  if(!nom)return invalid("cn","Nom de l’entreprise obligatoire.");
  if(tel&&!/^\+?[0-9 ().\/-]{6,30}$/.test(tel))return invalid("ct","Numéro de téléphone invalide.");
  if(pin&&!PIN_CLIENT.test(pin))return invalid("cp","PIN client : 6 lettres ou chiffres minimum.");
  try{answered(ok_(await sb.rpc("ed_md_ajouter_client",{p_tok:TOK,p_nom:nom,p_tel:tel,p_num:num,p_pin:pin})));await load();await renderClients();ui.toast("Client enregistré.")}catch(e){ui.toast(storeMsg(e),1)}},
 async newpw(t){if(!allow("clients")||!await ui.confirm("Générer un nouveau PIN ? L’ancien ne fonctionnera plus.","Générer"))return;try{const n=answered(ok_(await sb.rpc("ed_md_regenerer_pin",{p_tok:TOK,p_c:t.dataset.id})));let copied=true;try{await navigator.clipboard.writeText(n)}catch(e){copied=false}await renderClients();await ui.confirm("Nouveau PIN : "+n+(copied?" — copié.":" —")+" Notez-le maintenant : il ne sera plus affiché.","J’ai noté le PIN")}catch(e){ui.toast(storeMsg(e),1)}},
 async toggleacc(t){const a=ACC.find(x=>x.id==t.dataset.id);if(!a||!allow("clients"))return;try{answered(ok_(await sb.rpc("ed_md_client_actif",{p_tok:TOK,p_c:a.id,p_actif:!a.actif})));await load();await renderClients()}catch(e){ui.toast(storeMsg(e),1)}}});
// Le nom de l’agent est inscrit sur chaque étape qu’il valide, ignore ou coche.
function sign(d,k){if(U.r=="E"&&U.n)wf.rec(d,k).ag=U.n}
// Anti double-clic : une action en cours ne peut pas être relancée.
const pending=new Set();
["create","addrq","addclient","newpw","toggleacc","pincreate","pinsave","pindel","reply","sendmsg","addnews","delnews","pwsave","pin","login","client","news","switch","dl","diag"].forEach(n=>{const f=A[n];
 A[n]=async function(t){const key=n+"|"+((t&&t.dataset&&(t.dataset.id||t.dataset.fid))||"");if(pending.has(key))return;pending.add(key);try{return await f.apply(this,arguments)}finally{pending.delete(key)}}});
$("pinp").addEventListener("keydown",e=>{if(e.key=="Enter")A.pin()});

