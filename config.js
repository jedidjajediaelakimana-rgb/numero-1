
"use strict";
/* Configuration : limites, formats de fichiers autorisés, accès Supabase. */
const CFG={DB:"easydouanes",VER:2,MAX:10*1048576,SAVE_MS:350,LEGACY:"ed17"};
// Une seule table de formats : sert à la validation (extension + MIME + signature) ET à l'attribut accept.
const FT={
 pdf:{m:["application/pdf"],sig:b=>b[0]==37&&b[1]==80&&b[2]==68&&b[3]==70},
 jpg:{m:["image/jpeg"],sig:b=>b[0]==255&&b[1]==216},jpeg:{m:["image/jpeg"],sig:b=>b[0]==255&&b[1]==216},
 png:{m:["image/png"],sig:b=>b[0]==137&&b[1]==80&&b[2]==78&&b[3]==71},
 webp:{m:["image/webp"],sig:b=>b[0]==82&&b[1]==73&&b[8]==87&&b[9]==69},
 doc:{m:["application/msword"],sig:b=>b[0]==208&&b[1]==207},
 docx:{m:["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],sig:b=>b[0]==80&&b[1]==75}};
const ACCEPT=[...new Set([...Object.keys(FT).map(e=>"."+e),...Object.values(FT).flatMap(x=>x.m)])].join(",");
const SUPA={url:"https://wkqbniaipszqjymedhsi.supabase.co",key:"sb_publishable_KlH1TXz5WMpZlmS3RR8SXg_8PJGOFQM"},BUCKET="ed-documents";

