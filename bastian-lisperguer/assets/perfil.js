(()=>{
 'use strict';
 const $=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s)), root=document.documentElement;
 const menu=$('#navLinks'),toggle=$('#navToggle'),shade=$('.bl-shade'),navLinks=all('#navLinks a'),small=matchMedia('(max-width:900px)'),top=$('#backTop');
 const sections=all('section[id]'), anchors=new Map(navLinks.map(a=>[a.hash.slice(1),a]));
 function openMenu(show,focus=true){
   menu.classList.toggle('open',show);root.classList.toggle('bl-locked',show);
   toggle.setAttribute('aria-expanded',String(show));
   toggle.setAttribute('aria-label',show?'Cerrar menú':'Abrir menú');
   shade.hidden=!show;
   if(show){menu.scrollTop=0;navLinks[0].focus({preventScroll:true});}
   else if(focus&&small.matches)toggle.focus({preventScroll:true});
 }
 toggle.addEventListener('click',()=>openMenu(shade.hidden));
 shade.addEventListener('click',()=>openMenu(false));
 navLinks.forEach(a=>a.addEventListener('click',()=>{
   if(!shade.hidden)openMenu(false,false);
   const section=document.getElementById(a.hash.slice(1));
   if(section){section.tabIndex=-1;section.focus({preventScroll:true});}
 }));
 small.addEventListener('change',()=>openMenu(false,false));
 document.addEventListener('keydown',e=>{
   if(shade.hidden)return;
   if(e.key==='Escape'){e.preventDefault();openMenu(false);return;}
   if(e.key!=='Tab')return;
   const last=navLinks[navLinks.length-1];
   if(e.shiftKey&&document.activeElement===toggle){e.preventDefault();last.focus();}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();toggle.focus();}
 });
 let current,queued=false;
 function mark(){
   queued=false;
   const y=Math.min(innerHeight*.31,235);let active='';
   for(const s of sections){const b=s.getBoundingClientRect();if(b.top<=y&&b.bottom>y)active=s.id}
   if(scrollY+innerHeight>=root.scrollHeight-3)active='contacto';
   if(current!==active){
     anchors.get(current)?.removeAttribute('aria-current');
     anchors.get(active)?.setAttribute('aria-current','location');
     current=active;
   }
   top.hidden=scrollY<Math.max(500,innerHeight*.85);
   $('#siteNav').classList.toggle('scrolled',scrollY>40);
 }
 function update(){if(!queued){queued=true;requestAnimationFrame(mark)}}
 window.addEventListener('scroll',update,{passive:true});
 window.addEventListener('resize',update);
 window.addEventListener('pageshow',update);
 top.addEventListener('click',()=>$('#top').focus({preventScroll:true}));
 const archive=$('#newsArchive'),more=$('#newsMore'),less=$('#newsLess'),total=archive.querySelectorAll('.news-card').length;
 function expand(yes,fromEnd=false){
   more.setAttribute('aria-expanded',String(yes));more.textContent=yes?'Mostrar solo destacadas':'Ver más noticias ('+total+')';
   if(!yes&&fromEnd){more.focus({preventScroll:true});$('#featuredNews').scrollIntoView({behavior:'instant',block:'start'})}
   if(!yes&&archive.contains(document.getElementById(location.hash.slice(1)))){
     try{history.replaceState(history.state,'','#noticias')}catch(e){}
   }
   archive.hidden=!yes;
   if(yes)more.scrollIntoView({block:'start'});
   update();
 }
 more.addEventListener('click',()=>expand(archive.hidden));less.addEventListener('click',()=>expand(false,true));
 const editorial=$('#noticias'),newsPanel=$('#newsPanel'),articlesPanel=$('#articlesPanel'),showNews=$('#viewNews'),showArticles=$('#viewArticles');
 function switchPanel(reading){
   newsPanel.hidden=reading;
   articlesPanel.hidden=!reading;
   showArticles.setAttribute('aria-pressed',String(reading));
   showNews.setAttribute('aria-pressed',String(!reading));
   update();
 }
 function choose(reading){
   switchPanel(reading);
   const target=reading?'#articulos':'#noticias';
   if(location.hash!==target){
     try{history.replaceState(history.state,'',target)}catch(e){location.hash=target}
   }
   if($('.news-switch').getBoundingClientRect().top<80)$('#articulos').scrollIntoView({block:'start'});
 }
 showNews.addEventListener('click',()=>choose(false));
 showArticles.addEventListener('click',()=>choose(true));
 function fromHash(){
   const target=document.getElementById(location.hash.substring(1));
   if(!target||!editorial.contains(target))return;
   switchPanel(target.id==='articulos'||articlesPanel.contains(target));
   if(archive.contains(target)){
     archive.hidden=false;more.setAttribute('aria-expanded','true');more.textContent='Mostrar solo destacadas';
     requestAnimationFrame(()=>target.scrollIntoView({block:'start',behavior:'instant'}));
   }
 }
 all('a[href="#noticias"]').forEach(a=>a.addEventListener('click',()=>switchPanel(false)));
 window.addEventListener('hashchange',fromHash);
 fromHash();
 const viewer=$('#blViewer'),viewPhoto=$('#blPhoto'),caption=$('#blCaption'),count=$('#blCount');
 const icon='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M16 16l5 5M8 10.5h5m-2.5-2.5v5"/></svg>';
 let images=[],position=0,previousFocus;
 function show(i){
   position=(i+images.length)%images.length;
   const img=images[position];
   viewPhoto.src=img.currentSrc||img.src;viewPhoto.alt=img.alt;
   caption.textContent=img.alt;count.textContent=(position+1)+' / '+images.length;
 }
 function openViewer(img,control){
   if(typeof viewer.showModal!=='function'){window.open(img.src,'_blank','noopener,noreferrer');return;}
   images=all(img.matches('.gallery-photo')?'.gallery-photo':'.news-photo').filter(i=>!i.closest('[hidden]'));
   previousFocus=control;show(images.indexOf(img));viewer.showModal();root.classList.add('bl-photo-open');
 }
 all('.news-card').forEach(card=>{
   const tile=document.createElement('div');
   tile.className='news-tile';card.parentNode.insertBefore(tile,card);tile.appendChild(card);
   const img=card.querySelector('.news-photo');if(!img)return;
   const isReading=articlesPanel.contains(card);
   const zoom=document.createElement('button');zoom.className='news-enlarge';zoom.type='button';zoom.innerHTML=icon;
   zoom.setAttribute('aria-label',(isReading?'Ampliar portada. ':'Ampliar imagen de la noticia. ')+img.alt);
   zoom.setAttribute('aria-haspopup','dialog');tile.appendChild(zoom);
   zoom.addEventListener('click',()=>openViewer(img,zoom));
   if(!isReading)img.addEventListener('click',e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();openViewer(img,zoom)});
 });
 all('.gallery-tile').forEach(tile=>{
   const img=tile.querySelector('img');tile.setAttribute('role','button');tile.tabIndex=0;
   tile.setAttribute('aria-label','Ampliar fotografía. '+img.alt);tile.setAttribute('aria-haspopup','dialog');
   const zoom=document.createElement('span');zoom.setAttribute('aria-hidden','true');zoom.className='tile-zoom';
   zoom.innerHTML=icon;tile.appendChild(zoom);
   tile.addEventListener('click',()=>openViewer(img,tile));
   tile.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openViewer(img,tile)}});
 });
 $('#blPrev').addEventListener('click',()=>show(position-1));$('#blNext').addEventListener('click',()=>show(position+1));
 $('.viewer-close').addEventListener('click',()=>viewer.close());
 viewer.addEventListener('click',e=>{
    if(e.target!==viewer)return;const b=viewer.getBoundingClientRect();
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)viewer.close();
 });
 viewer.addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();show(position+(e.key==='ArrowRight'?1:-1))}
 });
 let touch=null;const frame=$('#blFrame');
 frame.addEventListener('touchstart',e=>{touch=e.touches.length===1?e.touches[0]:null},{passive:true});
 frame.addEventListener('touchend',e=>{
    if(!touch||!e.changedTouches.length)return;
    const dx=e.changedTouches[0].clientX-touch.clientX,dy=e.changedTouches[0].clientY-touch.clientY;
    if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5)show(position+(dx<0?1:-1));touch=null;
 },{passive:true});
 viewer.addEventListener('close',()=>{root.classList.remove('bl-photo-open');previousFocus?.focus({preventScroll:true});viewPhoto.removeAttribute('src')});
 mark();
})();
