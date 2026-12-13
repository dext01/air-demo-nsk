'use strict'
const $=s=>document.querySelector(s), all=JSON.parse($('#data').textContent)
const find=id=>all.find(m=>m.id===+id)
const fmt=n=>n.toLocaleString('ru-RU')+' ₽'
const esc=v=>String(v).replace(/[<>&"']/g,c=>'&#'+c.charCodeAt(0)+';')
const modes=['Стандартный монтаж','Монтаж в два этапа','Только техника','Готовая трасса']
function read(key){try{const a=JSON.parse(localStorage.getItem('air-'+key));return Array.isArray(a)?a:[]}catch{return []}}
const cart=read('cart').filter(x=>x&&find(x.id)&&[x.id,x.k,x.qty,x.len].every(Number.isSafeInteger)&&x.qty>0&&x.qty<=20&&x.len>0&&x.len<=12&&x.k>=0&&x.k<4)
const groups={save:new Set(read('save').filter(Number.isSafeInteger)),compare:new Set(read('compare').filter(Number.isSafeInteger))}
function store(key,value){try{localStorage.setItem('air-'+key,JSON.stringify(value))}catch{alert('Включите хранение данных сайта, чтобы сохранить выбор.')}}
function update(){
 $('#badge').textContent=cart.reduce((n,x)=>n+x.qty,0)
 for(const k in groups)document.querySelectorAll('[data-'+k+']').forEach(b=>{
 let active=groups[k].has(+b.dataset[k])
 b.setAttribute('aria-pressed',active)
 b.textContent=k==='save'?(active?'В избранном':'В избранное'):(active?'В сравнении':'Сравнить')
 })
 if(/iPhone|iPad|iPod/.test(navigator.userAgent))document.querySelectorAll('.sms').forEach(a=>a.href=a.href.replace('?body=','&body='))
}
function showSelection(){
 if(!$('#selection'))return
 const fav=location.pathname.endsWith('/favorites/'),items=all.filter(m=>groups[fav?'save':'compare'].has(m.id))
 const row=(key,fn)=>'<tr><th>'+key+'</th>'+items.map(m=>'<td>'+fn(m)+'</td>').join('')+'</tr>'
 $('#selection').innerHTML=!items.length?'<p>Здесь пока пусто. <a href="/catalog">Выбрать кондиционер</a></p>':fav?'<div class="cards">'+items.map(m=>m.html).join('')+'</div>':'<div class="table"><table>'+row('Модель',m=>'<a href="/product/'+m.id+'">'+esc(m.name)+'</a>')+row('Площадь',m=>m.area+' м²')+row('Мощность',m=>m.kw+' кВт')+row('Шум',m=>m.noise?m.noise+' дБ':'Нет данных')+row('Инвертор',m=>m.inv?'Да':'Нет')+row('С монтажом',m=>fmt(m.price+m.prices[0][2]))+row('',m=>'<button data-compare="'+m.id+'">Убрать</button>')+'</table></div>'
}
function draw(){
 if(!$('#cart'))return
 let sum=0
 $('#cart').innerHTML=cart.map((x,i)=>{
 const m=find(x.id)
 x.price=m.price+m.prices[x.k][x.len-1]
 sum+=x.qty*x.price
 return '<div class="row"><div><a href="/product/'+m.id+'">'+esc(m.name)+'</a><small>'+modes[x.k]+(x.k<2?' · '+x.len+' м':'')+'</small></div><div class="tools"><button aria-label="Меньше" data-minus="'+i+'">−</button>'+x.qty+'<button aria-label="Больше" data-plus="'+i+'">+</button><strong>'+fmt(x.price*x.qty)+'</strong><button data-del="'+i+'">Удалить</button></div></div>'
 }).join('')+(cart.length?'<h2>Итого от '+fmt(sum)+'</h2><p>Согласуем наличие, доставку и итоговую цену до оплаты.</p>':'<p>Корзина пуста. <a href="/catalog">К моделям</a></p>')
 $('#checkout').hidden=!cart.length
 const msg=cart.map(x=>find(x.id).name+' × '+x.qty+' '+modes[x.k]+(x.k<2?' '+x.len+' м':'')).join(', ')
 $('#alternate').innerHTML='<a class="sms" href="sms:+79069941608'+(/iPhone|iPad/.test(navigator.userAgent)?'&':'?')+'body='+encodeURIComponent('Здравствуйте! Прошу подтвердить заказ: '+msg)+'">Заказать по SMS</a>'
}
function saveCart(){draw();store('cart',cart);update()}
document.addEventListener('click',event=>{
 const b=event.target.closest('button')
 if(!b)return
 const d=b.dataset
 if('print' in d)window.print()
 if('size' in d){area=+d.size;suggest()}
 for(const k in groups)if(k in d){
 const id=+d[k],set=groups[k]
 set.has(id)?set.delete(id):set.add(id)
 store(k,[...set]);showSelection();update()
 }
 if('del' in d)cart.splice(+d.del,1)
 if('plus' in d&&cart[d.plus].qty<20)cart[d.plus].qty++
 if('minus' in d&&cart[d.minus].qty>1)cart[d.minus].qty--
 if('del' in d||'minus' in d||'plus' in d)saveCart()
})
let area=20
function suggest(){
 const list=all.filter(m=>m.stock!==0&&m.area>=area&&(!$('#inv').checked||m.inv)).sort((a,b)=>(a.price+a.prices[0][2])-(b.price+b.prices[0][2]))
 document.querySelectorAll('[data-size]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.size===area))
 $('#suggest').innerHTML=list.slice(0,3).map(m=>m.html).join('')||'<a href="/contact">Подобрать с мастером</a>'
 update()
}
if($('#sizes')){$('#inv').onchange=suggest;suggest()}
if($('#search')){
 const norm=s=>s.toLowerCase().replace(/ё/g,'е').replace(/[^а-яa-z0-9]/g,'')
 const cards=[...document.querySelectorAll('.card')].map(c=>find(c.dataset.p))
 function filter(){
 const list=cards.filter(m=>norm(m.name).includes(norm($('#search').value))&&m.area>=+$('#area').value).sort((a,b)=>[a.price+a.prices[0][2]-b.price-b.prices[0][2],(a.noise||999)-(b.noise||999),b.kw-a.kw][$('#sort').selectedIndex])
 $('.cards').innerHTML=list.map(m=>m.html).join('')
 $('#none').hidden=list.length>0;update()
 }
 document.querySelectorAll('.filters input,.filters select').forEach(el=>el.oninput=filter)
 filter()
}
if($('#estimate')){
 const m=find($('#estimate').dataset.id)
 function calc(){
 const k=$('#mode').selectedIndex,len=$('#len').selectedIndex+1,c=m.prices[k][len-1]
 $('#route').hidden=k>1;$('#labor').textContent=fmt(c);$('#sum').textContent=fmt(m.price+c)
 return {id:m.id,k,len,price:m.price+c,qty:1}
 }
 $('#mode').onchange=$('#len').onchange=calc;calc()
 $('#add').onclick=()=>{
 const x=calc(),old=cart.find(y=>y.id===x.id&&y.k===x.k&&y.len===x.len)
 if(cart.length>=30||old?.qty>=20||m.stock!==null&&cart.filter(t=>t.id===m.id).reduce((a,t)=>a+t.qty,0)>=m.stock){$('#added').textContent='Достигнут предел количества. Уточните наличие у мастера.';return}
 old?old.qty++:cart.push(x);saveCart();location.assign('/cart/')
 }
}
document.addEventListener('submit',async event=>{
 if(event.target.matches('.quickair'))return
 event.preventDefault()
 const f=event.target,admin=!!f.dataset.action,button=f.querySelector('button')
 if(['delete','erase'].includes(f.dataset.action)&&!confirm('Удалить публикацию?'))return
 button.disabled=true
 try{
 let data
 if(f.id==='feedback'){
 const response=await fetch('/api/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:location.hash.slice(1),stars:Number(f.elements.stars.value),note:f.elements.note.value,consent:f.querySelector('input').checked})})
 if(!response.ok)throw Error(response.status===410?'Ссылка использована или истекла.':'Проверьте ссылку и текст отзыва.')
 f.innerHTML='<h2>Спасибо за отзыв!</h2><p>Он отправлен на модерацию.</p>'
 return
 }
 if(admin){
 data={action:f.dataset.action,id:+f.dataset.id||0}
 for(const [k,v] of new FormData(f)){
 if(typeof v==='string')data[k]=v
 else if(k==='csv')data.csv=await v.text()
 else if(v.size){
 if(v.size>5242880)throw Error('Файл больше 5 МБ')
 data.photo=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=no;r.readAsDataURL(v)})
 }
 }
 }else{
 const kind=f.dataset.kind,phone=f.elements.phone.value.replace(/[ ()-]/g,'').replace(/^8/,'+7')
 if(!/^\+7\d{10}$/.test(phone))throw Error('Проверьте номер телефона')
 data={phone,kind,consent:true,cart:kind==='order'?cart:kind==='service'?[+f.dataset.service]:[]}
 }
 const r=await fetch(admin?'/api/admin':'/api/order',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 if(!r.ok)throw Error(({403:'Проверьте пароль или обновите страницу',409:'Изменились цена или остаток. Обновите страницу и проверьте корзину.',429:'Слишком много запросов. Повторите позднее.'})[r.status]||'Не удалось сохранить. Проверьте данные.')
 if(admin){location.reload();return}
 const response=await r.json()
 if(data.kind==='order'){cart.length=0;saveCart()}
 $('main').innerHTML='<h1>Заявка № '+Number(response.id)+' принята</h1><p>Свяжемся с вами, чтобы уточнить детали.</p><a href="/">На главную</a>'
 }catch(err){if(admin)alert(err.message);else f.querySelector('[role=status]').textContent=err.message}finally{button.disabled=false}
})
draw();showSelection();update()
$('#menu').onclick=()=>$('#menu').setAttribute('aria-expanded',$('#menu').getAttribute('aria-expanded')!=='true')

const scenes=$('.switcher')
if(scenes){
 const buttons=[...scenes.querySelectorAll('button')]
 const shots=[...document.querySelectorAll('.sky .rig,.sky .inside')]
 const texts=[...document.querySelectorAll('.captions p')]
 let active=0,timer
 scenes.hidden=false
 function pick(i){
  active=i
  buttons.forEach((b,j)=>{
   b.setAttribute('aria-pressed',i===j)
   for(const el of [shots[j],texts[j]])el.setAttribute('aria-hidden',i!==j)
  })
  clearTimeout(timer)
  if(!document.hidden&&!matchMedia('(prefers-reduced-motion: reduce)').matches)timer=setTimeout(()=>pick((i+1)%3),6500)
 }
 buttons.forEach((b,i)=>b.onclick=()=>pick(i))
 document.addEventListener('visibilitychange',()=>pick(active))
 pick(0)
}
const rail=$('.voices')
if(rail&&rail.children.length>1){
 const box=document.createElement('div')
 box.className='slider'
 rail.before(box);box.append(rail)
 rail.tabIndex=0
 let timer
 const motion=matchMedia('(prefers-reduced-motion: reduce)')
 function shift(dir){
 const max=rail.scrollWidth-rail.clientWidth,step=rail.children[1].offsetLeft-rail.children[0].offsetLeft
 const dest=dir>0&&rail.scrollLeft>=max-3?0:dir<0&&rail.scrollLeft<3?max:rail.scrollLeft+dir*step
 rail.scrollTo({left:dest,behavior:motion.matches?'instant':'smooth'})
 }
 for(const dir of [-1,1]){
 const btn=document.createElement('button')
 btn.textContent=dir<0?'‹':'›'
 btn.setAttribute('aria-label',dir<0?'Предыдущий отзыв':'Следующий отзыв')
 btn.onclick=()=>shift(dir);box.append(btn)
 }
 function reset(){
 clearTimeout(timer)
 if(!motion.matches&&!document.hidden&&!box.matches(':focus-within')&&!box.matches(':hover'))timer=setTimeout(()=>{shift(1);reset()},4800)
 }
 for(const ev of ['mouseenter','mouseleave','focusin','focusout','touchend'])box.addEventListener(ev,()=>setTimeout(reset,20))
 document.addEventListener('visibilitychange',reset)
 reset()
}
if($('.pins')){
 const dots=[...document.querySelectorAll('.pins button')]
 const notes=[...document.querySelectorAll('.mechanicText article')]
 function selectPart(index){
  dots.forEach((dot,j)=>{
   dot.setAttribute('aria-pressed',String(index===j))
   notes[j].hidden=index!==j
  })
 }
 dots.forEach((dot,j)=>dot.addEventListener('click',()=>selectPart(j)))
 selectPart(0)
 $('.pins').hidden=false
}

const gallery=$('.rv-gallery')
if(gallery){
 const main=gallery.querySelector('.bigpic'), img=main.querySelector('img'), name=img.alt
 const views=Array.from(gallery.querySelectorAll('[data-view]'))
 const viewer=document.createElement('dialog')
 viewer.className='rv-viewer'
 viewer.setAttribute('aria-label',name)
 viewer.innerHTML='<button type="button" class="rv-dismiss">Закрыть ×</button><img alt=""><div><button type="button" aria-label="Предыдущее фото">Назад</button><span aria-live="polite"></span><button type="button" aria-label="Следующее фото">Далее</button></div>'
 document.body.append(viewer)
 const large=viewer.querySelector('img'),[close,prev,next]=viewer.querySelectorAll('button')
 let current=0
 function select(i){
  current=(i+views.length)%views.length
  const item=views[current], label=item.textContent
  views.forEach(v=>v.setAttribute('aria-pressed',String(item===v)))
  img.src=main.href=large.src=item.querySelector('img').src
  img.alt=large.alt=name+' — '+label
  viewer.querySelector('span').textContent=label+' · '+(current+1)+' / '+views.length
 }
 views.forEach((v,i)=>v.onclick=()=>select(i))
 main.onclick=e=>{
  if(!viewer.showModal||e.ctrlKey||e.metaKey)return
  e.preventDefault()
  select(current)
  viewer.showModal()
 }
 close.onclick=()=>viewer.close()
 viewer.onclick=e=>{if(e.target===viewer)viewer.close()}
 prev.onclick=()=>select(current-1)
 next.onclick=()=>select(current+1)
 for(const target of [viewer,gallery]){
  target.addEventListener('keydown',e=>{
   if(!['ArrowLeft','ArrowRight'].includes(e.key))return
   e.preventDefault()
   select(current+(e.key==='ArrowLeft'?-1:1))
   if(target===gallery)views[current].focus()
  })
  let point
  target.addEventListener('touchstart',e=>{point=e.touches.length===1?e.touches[0]:null},{passive:true})
  target.addEventListener('touchend',e=>{
   if(!point||e.touches.length)return
   const t=e.changedTouches[0],dx=t.clientX-point.clientX,dy=t.clientY-point.clientY
   if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.5)select(current+(dx<0?1:-1))
   point=null
  },{passive:true})
 }
}

const directory=$('footer .directory'),quickLinks=$('footer .airlinks')
if(directory&&quickLinks){
 const small=matchMedia('(max-width:760px)')
 const groups=Array.from(directory.children), links=Array.from(quickLinks.children)
 const compact=document.createElement('div')
 compact.className='rv-foot'
 function arrange(){
  if(!small.matches){
   compact.remove()
   quickLinks.hidden=false
   for(const group of groups)group.hidden=false
   return
  }
  if(compact.isConnected)return
  compact.replaceChildren()
  const section=(title,items)=>{
   const el=document.createElement('details'),head=document.createElement('summary')
   head.textContent=title
   el.append(head,...items.map(a=>a.cloneNode(true)))
   compact.append(el)
  }
  section('Кондиционеры',[...groups[1].querySelectorAll('a'),...links.slice(4)])
  section('Бренды',links.slice(0,3))
  section('Компания',[...groups[2].querySelectorAll('a'),links[3]])
  groups[1].hidden=groups[2].hidden=quickLinks.hidden=true
  groups[3].before(compact)
 }
 arrange()
 small.addEventListener('change',arrange)
}
function fallbackViewer(){
 const host=$('.machine'), canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
 canvas.width=1200;canvas.height=600;canvas.tabIndex=0
 canvas.setAttribute('aria-label','Вращайте деталь перетаскиванием или стрелками')
 const toolbar=document.createElement('div')
 toolbar.className='partbar'
 host.append(canvas,toolbar)
 let focus=-1,yaw=-.32,pitch=.25,frame,drag
 const {cos,sin,PI}=Math
 function draw(t){
 ctx.clearRect(0,0,1200,600)
 const polygons=[]
 function block(group,x,y,z,w,h,d,color,angle=0){
 const selected=focus===group
 const alpha=selected?1:Math.max(0,1-t*1.4)
 if(!alpha)return
 const level=[-.46,.26,.72,0][group]
 const pts=[]
 for(let i=0;i<8;i++){
 const a=x+(i&1?w:-w)/2,b=(i&2?h:-h)/2,c=(i&4?d:-d)/2
 const u=y+b*cos(angle)-c*sin(angle)+level*(selected?1-t:1+t*3)
 const v=z+b*sin(angle)+c*cos(angle)+(selected?1:-1)*t*.65
 const X=a*cos(yaw)+v*sin(yaw),Z=v*cos(yaw)-a*sin(yaw)
 const Y=u*cos(pitch)-Z*sin(pitch),D=u*sin(pitch)+Z*cos(pitch)
 const scale=1500/(10-D)
 pts.push([600+X*scale,300+Y*scale,D])
 }
 for(const ids of [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]]){
 const p=ids.map(i=>pts[i]),[A,B,C]=p
 const cross=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0])
 if(cross>=0)continue
 const f=.52+.46*Math.min(1,Math.abs(cross)/((Math.hypot(B[0]-A[0],B[1]-A[1])*Math.hypot(C[0]-A[0],C[1]-A[1]))||1))
 polygons.push([p.reduce((n,q)=>n+q[2],0),p,'rgb('+color.map(n=>Math.round(n*f)).join(',')+')',alpha])
 }
 }
 const silver=[195,222,242],white=[243,248,255],blue=[28,134,255],copper=[255,139,65]
 block(3,0,0,-.65,6.3,1.95,.13,white)
 for(const s of [-1,1])block(3,s*3.1,0,0,.14,1.95,1.37,white)
 for(let j=-2;j<=2;j++)block(0,0,j*.13,0,5.94,.09,.1,copper)
 for(let j=-47;j<=47;j++)block(0,j*.059,0,0,.027,.76,.48,silver)
 for(let i=0;i<32;i++){
 const a=i*PI/16
 block(1,0,.29*cos(a),.29*sin(a),5.52,.11,.025,blue,a+.5)
 }
 for(let i=-3;i<=3;i++)for(let j=0;j<20;j++){
 const a=j*PI/10
 block(1,i*.92,.17*cos(a),.17*sin(a),.042,.34,.11,[45,108,198],a)
 }
 block(1,0,0,0,5.96,.085,.085,silver)
 block(2,0,0,.35,5.8,.06,.72,white,-.23)
 for(let j=-5;j<=5;j++)block(2,j*.5,-.12,.12,.035,.25,.41,silver)
 polygons.sort((a,b)=>a[0]-b[0])
 for(const [,p,c,alpha] of polygons){
 ctx.globalAlpha=alpha;ctx.fillStyle=c;ctx.beginPath()
 for(const [x,y] of p)ctx.lineTo(x,y)
 ctx.closePath();ctx.fill()
 }
 }
 function choose(i){
 focus=i;cancelAnimationFrame(frame)
 host.classList.toggle('zoomed',i>=0)
 if(i<0)return
 const start=performance.now()
 function step(now){
 const t=matchMedia('(prefers-reduced-motion: reduce)').matches?1:Math.min(1,(now-start)/450)
 yaw=-.32+.59*t;pitch=.25+.23*t
 draw(t*t*(3-2*t))
 if(t<1)frame=requestAnimationFrame(step)
 }
 frame=requestAnimationFrame(step)
 }
 const pins=[...$('.pins').children]
 pins.forEach((p,i)=>p.addEventListener('click',()=>choose(i)))
 ;['Собрать','Радиатор','Вентилятор','Жалюзи'].forEach((name,i)=>{
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>i?pins[i-1].click():choose(-1);toolbar.append(b)
 })
 canvas.onpointerdown=e=>{cancelAnimationFrame(frame);canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY]}
 canvas.onpointermove=e=>{if(drag){yaw+=(e.clientX-drag[0])*.006;pitch-=(e.clientY-drag[1])*.006;drag=[e.clientX,e.clientY];draw(1)}}
 canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=()=>drag=null
 canvas.onkeydown=e=>{if(e.key==='Escape')choose(-1);if(e.key.startsWith('Arrow')){e.preventDefault();cancelAnimationFrame(frame);yaw+=({ArrowLeft:-.2,ArrowRight:.2}[e.key]||0);pitch+=({ArrowUp:.2,ArrowDown:-.2}[e.key]||0);draw(1)}}
}
if($('.pins'))import('/parts.js').then(m=>m.mount()).catch(fallbackViewer)
