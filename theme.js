
"use strict";
(()=>{
const get=k=>{try{return localStorage.getItem(k)}catch(e){return null}},set=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}},root=document.documentElement;
if(get("ed-theme"))root.dataset.theme=get("ed-theme");
$("thm").onclick=()=>{const dark=root.dataset.theme?root.dataset.theme=="dark":matchMedia("(prefers-color-scheme:dark)").matches;root.dataset.theme=dark?"light":"dark";set("ed-theme",root.dataset.theme)};
["pin","cd","pw1","pinp"].forEach(id=>{const i=$(id),w=document.createElement("div"),b=document.createElement("button");w.className="eye";i.before(w);b.type="button";b.textContent="👁";b.setAttribute("aria-label","Afficher ou masquer");w.append(i,b);
 b.onclick=()=>{const hide=i.type=="text";i.type=hide?"password":"text";b.textContent=hide?"👁":"🙈"}});
document.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>{const[x,y]=b.dataset.go.split(",");scrollBy({left:x*innerWidth*.7,top:y*innerHeight*.7,behavior:"smooth"})});
$("lang").value=LG;$("lang").onchange=e=>setLang(e.target.value);setLang(LG,1);
const tick=()=>{if(document.hidden)return;$("clk").textContent=new Date().toLocaleTimeString(LG=="en"?"en-GB":"fr-FR");const h=root.scrollWidth>innerWidth+2;$("gl").hidden=$("gr").hidden=!h};tick();setInterval(tick,1000);
})();

