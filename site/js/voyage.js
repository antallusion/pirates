(() => {
 const by=id=>document.getElementById(id), ru=document.documentElement.lang==='ru';
 const film=document.querySelector('.voyage-vid'), motion=by('motion');
 if(film && motion){
  let active=false,seen=true;
  const label=()=>{motion.textContent=active?(ru?'Ⅱ Пауза':'Ⅱ Pause'):(ru?'▷ Оживить море':'▷ Play scenery')};
  const stop=()=>{active=false;film.pause();film.classList.remove('on');label()};
  function sync(){
   if(active && seen && !document.hidden)film.play().catch(e=>{if(e.name!=='AbortError')stop()});
   else film.pause();
  }
  motion.hidden=false;
  motion.onclick=()=>{
   if(active)return stop();
   if(!film.hasAttribute('src')){
    const cut=matchMedia(film.dataset.tall).matches?'v':innerWidth<=1000?'960':'1280';
    film.src=film.dataset.film+'-'+cut+(film.canPlayType('video/webm; codecs="vp9"')?'.webm':'.mp4');
   }
   active=true;label();sync()
  };
  film.addEventListener('playing',()=>film.classList.toggle('on',active));
  film.onerror=()=>{stop();film.removeAttribute('src');motion.textContent=ru?'Повторить':'Retry'};
  document.addEventListener('visibilitychange',sync);
  if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{seen=entry.isIntersecting;sync()}).observe(film)
 }
 const tools=by('fleet');
 if(!tools)return;
 const ships=[...document.querySelectorAll('.fleet-sec .ship')], q=by('vessel'), min=by('cargo'), dialog=by('duel');
 const name=s=>s.querySelector('.ship-art img').alt;
 const norm=s=>s.toLowerCase().trim().replaceAll('ё','е').replace(/[-–—\s]+/g,' ');
 function match(a,b){
  if(a.includes(b))return true;
  if(b.length<4||Math.abs(a.length-b.length)>1)return false;
  const cut=(s,i)=>s.slice(0,i)+s.slice(i+1);
  for(let i=0;i<Math.max(a.length,b.length);i++)if(cut(a,i)===b||cut(b,i)===a||cut(a,i)===cut(b,i))return true;
  return false
 }
 const picks=[...tools.querySelectorAll('[data-fl]')], sections=[...document.querySelectorAll('.fleet-sec')];
 const initial=ships.filter(s=>s.dataset.list==='trade').slice(0,2);
 const choices=initial.map((s,i)=>{
  const select=document.createElement('select');
  select.setAttribute('aria-label',(ru?'Корабль ':'Ship ')+(i+1));
  for(const item of ships)select.add(new Option(name(item),item.id));
  select.value=s.id;select.onchange=compare;
  by('choices').append(select);return select
 });
 function compare(){
  const pair=choices.map(el=>by(el.value));
  choices.forEach((c,i)=>{for(const o of c.options)o.disabled=o.value===pair[1-i].id});
  const box=by('spec');box.replaceChildren();
  const pics=document.createElement('div');pics.className='pictures';
  for(const ship of pair){
   const img=ship.querySelector('.ship-art img').cloneNode();img.loading='eager';pics.append(img)
  }
  box.append(pics);
  const list=pair.map(ship=>[
   [ru?'Покупка':'Purchase',ship.querySelector('.ship-buy').textContent],
   ...[...ship.querySelectorAll('.stats .stat')].map(el=>[el.querySelector('span').textContent,el.querySelector('b').textContent]),
   [ru?'Особенность':'Trait',ship.querySelector('.trait').textContent]
  ]);
  for(const [i,[key,a]] of list[0].entries()){
   const b=list[1][i][1];if(by('diff').checked&&a===b)continue;
   const row=document.createElement('div');row.className='parameter';
   for(const text of [key,a,b]){
    const el=document.createElement('span');el.textContent=text;row.append(el)
   }
   box.append(row)
  }
 }
 function open(){compare();dialog.showModal();dialog.scrollTop=0}
 by('versus').onclick=open;by('dismiss').onclick=()=>dialog.close();by('diff').onchange=compare;
 for(const ship of ships){
  const button=document.createElement('button');button.className='inspect';button.textContent=ru?'Сравнить':'Compare';
  button.setAttribute('aria-label',button.textContent+' · '+name(ship));
  button.onclick=()=>{
   choices[0].value=ship.id;
   if(choices[1].value===ship.id)choices[1].value=ships.find(x=>x!==ship&&x.dataset.list===ship.dataset.list).id;
   open()
  };
  ship.querySelector('.ship-txt').append(button)
 }
 for(const v of [0,50,100,200,300,400,500,600,800,1000].filter(v=>ships.some(s=>+s.dataset.hold>=v)))min.add(new Option('',String(v)));
 function apply(){
  const group=picks.find(el=>el.classList.contains('on'))?.dataset.fl;
  const possible=ships.filter(s=>match(norm(name(s)),norm(q.value)));
  const subset=possible.filter(s=>!group||s.dataset.list===group);
  for(const o of min.options)o.text=(+o.value?o.value+'+':ru?'Любой':'Any')+' · '+subset.filter(s=>+s.dataset.hold>=+o.value).length;
  const result=subset.filter(s=>+s.dataset.hold>=+min.value);
  for(const ship of ships)ship.hidden=!result.includes(ship);
  for(const section of sections)section.hidden=!section.querySelector('.ship:not([hidden])');
  for(const b of picks){
   b.setAttribute('aria-pressed',b.classList.contains('on'));
   b.querySelector('i').textContent=possible.filter(s=>(!b.dataset.fl||b.dataset.fl===s.dataset.list)&&+s.dataset.hold>=+min.value).length
  }
  by('found').textContent=result.length?(ru?'Найдено ':'Found ')+result.length+(ru?' из ':' of ')+ships.length:(ru?'Кораблей нет. Уменьшите трюм или сбросьте фильтры.':'No ships found. Try a smaller hold or reset filters.')
 }
 tools.addEventListener('click',e=>{if(e.target.closest('[data-fl]'))apply()});
 by('unfilter').onclick=()=>{q.value='';min.value='0';picks[0].click();q.focus()};
 min.onchange=q.oninput=apply;
 tools.querySelector('.navigator').hidden=false;apply()
})();
for(const portrait of document.querySelectorAll('.seal img')){
 const fallback=()=>{portrait.hidden=true};
 if(portrait.complete&&!portrait.naturalWidth)fallback();
 else portrait.addEventListener('error',fallback,{once:true})
}
if(document.querySelector('#crew')){
 const mark=()=>document.querySelectorAll('#crew a').forEach(a=>{
  if(location.hash===a.hash)a.setAttribute('aria-current','location');
  else a.removeAttribute('aria-current')
 });
 mark();addEventListener('hashchange',mark);
}
if(document.getElementById('island')){
 const by=id=>document.getElementById(id);
 const t=(ru,en)=>document.documentElement.lang==='ru'?ru:en;
 const a=by('silver'),b=by('timber'),built=by('built'),key='gt-island-plan-1';
 const valid=n=>Number.isInteger(n)&&n>=0&&n<=999999999;
 const parts=[...document.querySelectorAll('#island li')];
 function update(){
  by('saved').textContent='';
  parts[0].classList.toggle('built',built.checked);
  const rest=parts.slice(+built.checked);
  const left=el=>el.valueAsNumber-rest.reduce((sum,li)=>sum+Number(li.dataset[el.id]),0);
  const x=left(a),y=left(b);
  by('keep').disabled=![a,b].every(el=>valid(el.valueAsNumber));
  const fmt=n=>n<0?t('не хватает ','short by ')+(-n):t('останется ','left ')+n;
  by('balance').textContent=by('keep').disabled?t('Введите целые числа от 0 до 999999999.','Enter whole numbers from 0 to 999999999.'):
   t('Серебро — ','Silver — ')+fmt(x)+t('. Древесина — ','. Timber — ')+fmt(y)+'.';
 }
 const note=s=>by('saved').textContent=s;
 function read(){
  try{
   const v=JSON.parse(localStorage.getItem(key));
   if(Array.isArray(v)&&v.length===3&&valid(v[0])&&valid(v[1])&&typeof v[2]==='boolean')return v;
  }catch{}
 }
 const refresh=()=>by('resume').hidden=by('forget').hidden=!read();
 a.oninput=b.oninput=built.onchange=update;
 by('keep').onclick=()=>{
  try{localStorage.setItem(key,JSON.stringify([a.valueAsNumber,b.valueAsNumber,built.checked]));refresh();note(t('Сохранено в браузере','Saved in this browser'))}
  catch{note(t('Не удалось сохранить','Could not save'))}
 };
 by('resume').onclick=()=>{const v=read();if(v){[a.value,b.value,built.checked]=v;update();note(t('План открыт','Plan opened'))}else refresh()};
 by('forget').onclick=()=>{try{localStorage.removeItem(key);refresh();note(t('План удалён','Plan deleted'))}catch{note(t('Не удалось удалить','Could not delete'))}};
 document.querySelector('.stores').hidden=false;update();refresh();
}
const shot=document.querySelector('.isle-shot'), zoom=document.getElementById('zoom');
if(shot&&zoom?.showModal){
 shot.addEventListener('click',event=>{
  if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  event.preventDefault();zoom.showModal();
  const view=zoom.querySelector('div');
  view.scrollLeft=view.scrollWidth*.62-view.clientWidth/2
 });
 zoom.querySelector('button').onclick=()=>zoom.close()
}
