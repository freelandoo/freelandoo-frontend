// Clique no print abre ampliado; clique de novo (ou Esc) fecha.
(function(){
  var z=document.getElementById('zoom'); if(!z) return; var zi=z.querySelector('img');
  document.addEventListener('click',function(e){
    var t=e.target;
    if(t.tagName==='IMG' && t.closest('figure')){ zi.src=t.currentSrc||t.src; zi.alt=t.alt; z.classList.add('on'); }
    else if(z.contains(t)){ z.classList.remove('on'); }
  });
  document.addEventListener('keydown',function(e){ if(e.key==='Escape') z.classList.remove('on'); });
})();
