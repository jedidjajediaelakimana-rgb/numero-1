
"use strict";
/* Archivage : un dossier archivé = un seul PDF (récapitulatif + documents). */
const clean=t=>String(t==null?"":t).replace(/\s/g," ").replace(/[^\x20-\x7e\xa1-\xff’‘“”–—•…€œŒ]/g,"?");
const fname=t=>String(t).replace(/[\\/:*?"<>|\x00-\x1f]+/g," ").replace(/\s+/g," ").trim().slice(0,100);
async function toJpeg(blob){const im=await createImageBitmap(blob),c=document.createElement("canvas");c.width=im.width;c.height=im.height;
 const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0);
 const b=await new Promise(r=>c.toBlob(r,"image/jpeg",.9));return{data:await b.arrayBuffer(),w:im.width,h:im.height}}
function zip(list){const T=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0}),
 crc=d=>{let c=~0;for(const b of d)c=T[(c^b)&255]^(c>>>8);return~c>>>0},le=(...v)=>{const o=[];for(const[n,s]of v)for(let i=0;i<s;i++)o.push(n>>>8*i&255);return new Uint8Array(o)},parts=[],dir=[];let at=0;
 for(const f of list){const n=new TextEncoder().encode(f.name),m=[[20,2],[0x800,2],[0,2],[0,2],[33,2],[crc(f.data),4],[f.data.length,4],[f.data.length,4],[n.length,2],[0,2]];
  parts.push(le([0x04034b50,4],...m),n,f.data);dir.push(le([0x02014b50,4],[20,2],...m,[0,2],[0,2],[0,2],[0,4],[at,4]),n);at+=30+n.length+f.data.length}
 const size=dir.reduce((a,x)=>a+x.length,0);
 return new Blob([...parts,...dir,le([0x06054b50,4],[0,4],[list.length,2],[list.length,2],[size,4],[at,4],[0,2])],{type:"application/zip"})}
async function saveFile(name,blob){const d=window.claude&&await claude.use("downloads");if(d)return d.save({filename:name,data:blob});
 const u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}
async function buildArchive(d){
 const{PDFDocument,StandardFonts}=PDFLib,pdf=await PDFDocument.create(),font=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold);
 const docs=[],others=[],lines=[],add=(t,o={})=>{let s=clean(t);do{lines.push({t:s.slice(0,92),...o});s=s.slice(92)}while(s)};
 for(const s of S){const r=d.st[s.k]||{};
  for(const[sl,label]of s.sl||[])if(r.f&&r.f[sl])docs.push({k:s.k,label,f:r.f[sl]});
  for(const q of r.rq||[])docs.push({k:s.k,label:"Requête "+q.ref,f:q})}
 let n=0;for(const x of docs){ui.status("Préparation du dossier : document "+(++n)+"/"+docs.length);
  const blob=await files.blob(x.f.id).catch(()=>null);if(!blob)throw new Error("Document introuvable : "+x.f.name+". Archive non créée.");
  const bytes=new Uint8Array(await blob.arrayBuffer()),head=bytes.slice(0,12),type=["pdf","jpg","png","webp"].find(t=>FT[t].sig(head)),start=pdf.getPageCount();
  try{if(type=="pdf"){const src=await PDFDocument.load(bytes);(await pdf.copyPages(src,src.getPageIndices())).forEach(p=>pdf.addPage(p))}
   else if(type){const j=await toJpeg(new Blob([bytes])),img=await pdf.embedJpg(j.data),wide=j.w>j.h,p=pdf.addPage(wide?[842,595]:[595,842]),W=p.getWidth()-40,H=p.getHeight()-40,k=Math.min(W/j.w,H/j.h);
    p.drawImage(img,{x:20+(W-j.w*k)/2,y:20+(H-j.h*k)/2,width:j.w*k,height:j.h*k})}
   else throw 0;x.page=start}
  catch(e){x.file=fname(String(n).padStart(2,"0")+" - "+x.label+" - "+x.f.name);others.push({name:x.file,data:bytes})}}
 const cl=ACC.find(c=>c.id==d.cl),client=(cl&&cl.nom)||"Client";
 add("DOSSIER "+d.id,{b:1});add(d.titre,{b:1});add("Client : "+client);add("Entré le "+fmt(d.t0));add("Archive créée le "+fmt(Date.now()));add("");add("ÉTAPES",{b:1});
 for(const s of S){const r=d.st[s.k]||{};add(s.k+". "+s.n+" : "+(r.s=="done"?"faite":r.s=="skip"?"ignorée":"—")+(r.t?" le "+fmt(r.t2||r.t):"")+(r.ag?" ("+r.ag+")":""));
  if(r.num)add("     "+s.num+" : "+r.num);if(r.cm)add("     Commentaire : "+r.cm)}
 add("");add("DOCUMENTS",{b:1});docs.forEach(x=>add(x.k+" - "+x.label+" : "+x.f.name,{doc:x}));
 const PER=48,N=Math.ceil(lines.length/PER);
 for(let i=0;i<N;i++){const p=pdf.insertPage(i,[595,842]);lines.slice(i*PER,(i+1)*PER).forEach((l,j)=>{const y=800-j*16;p.drawText(l.t,{x:40,y,size:10,font:l.b?bold:font});
   if(l.doc)p.drawText(l.doc.file?"fichier joint":"p. "+(l.doc.page+N+1),{x:515,y:y-0,size:8,font:bold})})}
 const base=fname(client+" - "+d.id+" - "+d.titre),out=await pdf.save();
 return others.length?{name:base+".zip",blob:zip([{name:base+".pdf",data:out},...others]),n:others.length}:{name:base+".pdf",blob:new Blob([out],{type:"application/pdf"}),n:0}}
let archiving=false;
A.archive=async function(){const d=dos();if(!d||U.r!="E"||!wf.archived(d)||archiving)return;archiving=true;
 try{const r=await buildArchive(d);await saveFile(r.name,r.blob);ui.status("Dossier prêt ✓");
  ui.toast(r.n?"Archive ZIP créée : le PDF du dossier et "+r.n+" fichier(s) à part.":"Dossier PDF créé.")}
 catch(e){ui.status("⚠ Archive non créée");ui.toast(e.message||"Archive non créée.",1)}finally{archiving=false}};
EN.set("⬇ Télécharger le dossier complet","⬇ Download the full file");
