
/* Accessibilité clavier : Entrée/Espace sur les cartes cliquables */
document.addEventListener("keydown",function(e){if(e.key!=="Enter"&&e.key!==" ")return;var t=e.target;if(!t||!t.matches||!t.matches('.dos[data-action]'))return;e.preventDefault();t.click()});
document.addEventListener("DOMContentLoaded",function(){var wait=0;new MutationObserver(function(){if(wait)return;wait=requestAnimationFrame(function(){wait=0;document.querySelectorAll('.dos[data-action]:not([tabindex])').forEach(function(n){n.setAttribute("tabindex","0");n.setAttribute("role","button")})})}).observe($("main"),{childList:true,subtree:true})});

