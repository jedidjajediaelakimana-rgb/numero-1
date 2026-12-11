
"use strict";
/* Petits utilitaires partagés (DOM, échappement, formats). */
const SK=k=>S.find(s=>s.k==k),$=i=>document.getElementById(i),uid=()=>(crypto.randomUUID&&crypto.randomUUID())||Date.now().toString(36)+Math.random().toString(36).slice(2);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=t=>{const d=new Date(t);return !t||isNaN(d)?"—":d.toLocaleString(LG=="en"?"en-GB":"fr-FR",{dateStyle:"short",timeStyle:"medium"})};
const PIN_CLIENT=/^[A-Za-z0-9]{6,}$/,PIN_PROFIL=/^[A-Za-z0-9]{4,12}$/;
const fmtSize=n=>{const u=LG=="en"?["B","KB","MB"]:["o","Ko","Mo"];return n<1024?n+" "+u[0]:n<1048576?Math.round(n/1024)+" "+u[1]:(n/1048576).toFixed(1).replace(".",LG=="en"?".":",")+" "+u[2]};
const previewable=t=>t=="application/pdf"||/^image\//.test(t);

