(() => {
  'use strict';
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const menu = document.querySelector('.mobile-menu');
  menu.addEventListener('click', e => { if(e.target.closest('a')) menu.open = false; });
  document.addEventListener('keydown', e => { if(e.key === 'Escape' && menu.open){menu.open=false;menu.querySelector('summary').focus();} });
  const progress = document.querySelector('.reading-progress span');
  let ticking=false;
  function update(){const height=document.documentElement.scrollHeight-innerHeight;progress.style.width=(height>0?Math.min(100,Math.max(0,100*scrollY/height)):0)+'%';ticking=false;}
  addEventListener('scroll',()=>{if(!ticking){ticking=true;requestAnimationFrame(update);}},{passive:true});addEventListener('resize',update);update();
  if('IntersectionObserver' in window && !motion.matches){
    document.documentElement.classList.add('js');
    const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('revealed');observer.unobserve(entry.target);}}),{threshold:.08});
    document.querySelectorAll('[data-reveal]').forEach(el=>{if(el.getBoundingClientRect().top>innerHeight-40)el.classList.add('reveal-ready');observer.observe(el);});
    const links=[...document.querySelectorAll('.header nav a[href^="#"]')];
    const navObs=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){links.forEach(a=>{const active=a.hash==='#'+e.target.id;a.classList.toggle('current',active);if(active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');});}}),{rootMargin:'-20% 0px -55% 0px'});
    document.querySelectorAll('main section[id]').forEach(s=>navObs.observe(s));
  }
  const tabs=[...document.querySelectorAll('.audience-tabs [role=tab]')], panels=[...document.querySelectorAll('.audience-panel')];
  const count=document.getElementById('aud-count'), play=document.getElementById('aud-play');
  let active=0,timer=null;
  function select(i,focus=false){active=(i+tabs.length)%tabs.length;tabs.forEach((tab,j)=>{tab.setAttribute('aria-selected',String(j===active));tab.tabIndex=j===active?0:-1;panels[j].hidden=j!==active;panels[j].classList.remove('is-entering');});if(!motion.matches){void panels[active].offsetWidth;panels[active].classList.add('is-entering');}count.textContent=`0${active+1} / 0${tabs.length}`;if(focus)tabs[active].focus();}
  function stop(){if(timer!==null)clearInterval(timer);timer=null;play.textContent='Reproducir';play.setAttribute('aria-pressed','false');play.setAttribute('aria-label','Activar recorrido automático');}
  tabs.forEach((tab,i)=>{tab.addEventListener('click',()=>{stop();select(i);});tab.addEventListener('keydown',e=>{let next;if(e.key==='ArrowRight')next=active+1;else if(e.key==='ArrowLeft')next=active-1;else if(e.key==='Home')next=0;else if(e.key==='End')next=tabs.length-1;else return;e.preventDefault();stop();select(next,true);});});
  document.getElementById('aud-prev').addEventListener('click',()=>{stop();select(active-1);});document.getElementById('aud-next').addEventListener('click',()=>{stop();select(active+1);});
  play.addEventListener('click',()=>{if(timer!==null){stop();return;}if(motion.matches)return;play.textContent='Pausar';play.setAttribute('aria-pressed','true');play.setAttribute('aria-label','Pausar recorrido automático');timer=setInterval(()=>select(active+1),6500);});
  function motionChange(){if(motion.matches){stop();play.disabled=true;document.querySelectorAll('.reveal-ready').forEach(el=>el.classList.add('revealed'));}else play.disabled=false;}
  motion.addEventListener('change',motionChange);motionChange();document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
})();
