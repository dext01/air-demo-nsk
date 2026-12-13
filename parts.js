import * as T from './three.js'
export function mount(){
 const host=document.querySelector('.machine'),pins=[...host.querySelectorAll('.pins button')]
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true}),canvas=renderer.domElement
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,2,.1,50)
 camera.position.z=7.1
 const groups=[0,1,2,3].map(()=>new T.Group())
 scene.add(...groups,new T.HemisphereLight(0xe9f6ff,0x61799d,1.7))
 for(const [x,y,z,p] of [[4,5,4,2.4],[-4,2,-3,3],[0,-3,2,1]]){
 const l=new T.DirectionalLight(0xffffff,p);l.position.set(x,y,z);scene.add(l)
 }
 const mat=(color,metalness=.15)=>new T.MeshStandardMaterial({color,metalness,roughness:.32,side:T.DoubleSide})
 const white=mat(0xdde9f4),blue=mat(0x1166dc),alu=mat(0xb8d0e3,.49),cu=mat(0xf58642,.46),dark=mat(0x223450)
 function add(i,g,m,x=0,y=0,z=0){
 const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);groups[i].add(mesh);return mesh
 }
 function box(i,x,y,z,w,h,d,m){return add(i,new T.BoxGeometry(w,h,d),m,x,y,z)}
 function rod(i,x,y,z,r,len,m){add(i,new T.CylinderGeometry(r,r,len,48),m,x,y,z).rotation.z=Math.PI/2}
 // Extruded curved profiles run along the horizontal axis
 function blade(i,len,depth,bend,m){
 const shape=new T.Shape()
 shape.moveTo(0,-depth);shape.quadraticCurveTo(bend,0,0,depth)
 shape.lineTo(.024,depth);shape.quadraticCurveTo(bend+.035,0,.024,-depth);shape.closePath()
 const part=add(i,new T.ExtrudeGeometry(shape,{depth:len,bevelSegments:3,bevelSize:.009,bevelThickness:.009,curveSegments:12}),m,-len/2)
 part.rotation.y=Math.PI/2
 return part
 }
 for(let i=-68;i<=68;i++)box(0,i*.039,0,0,.014,.91,.46,alu)
 for(let j=-2;j<=2;j++){
 rod(0,0,j*.17,0,.057,5.6,cu)
 if(j<2){
 const side=j%2?1:-1
 const pts=Array.from({length:17},(_,i)=>new T.Vector3(side*(2.8+.105*Math.sin(i*Math.PI/16)),(j+.5)*.17-.085*Math.cos(i*Math.PI/16),0))
 add(0,new T.TubeGeometry(new T.CatmullRomCurve3(pts),24,.057,12,false),cu)
 }}
 for(let side of [-1,1])box(0,side*2.68,0,0,.035,.96,.5,alu)
 rod(1,0,0,0,.065,6,alu)
 for(let j=0;j<=7;j++)rod(1,(j-3.5)*.76,0,0,.444,.041,blue)
 for(let j=0;j<32;j++){
 const angle=j*Math.PI/16
 const b=blade(1,5.31,.066,.06,blue)
 b.position.y=.377*Math.cos(angle);b.position.z=.377*Math.sin(angle)
 b.rotateOnWorldAxis(new T.Vector3(1,0,0),angle+.43)
 }
 rod(1,2.77,0,0,.18,.17,dark)
 const flap=blade(2,5.65,.48,.28,white)
 flap.rotateOnWorldAxis(new T.Vector3(1,0,0),-.94)
 for(let i=-5;i<=5;i++){
 const vane=box(2,i*.49,.18,-.15,.028,.43,.37,white)
 vane.rotation.y=.32;vane.rotation.x=-.16
 }
 rod(2,0,.02,-.32,.045,5.95,alu)
 for(let side of [-1,1])rod(2,side*2.88,.02,-.32,.085,.105,dark)
 box(3,0,0,-.6,6.2,2.25,.09,white)
 for(let s of [-1,1])box(3,s*3.08,0,0,.12,2.25,1.2,white)
 box(3,0,1.12,0,6.25,.08,1.2,white)
 const bar=document.createElement('div');bar.className='partbar'
 const controls=[]
 function button(label,fn){
 const b=document.createElement('button');b.textContent=label;b.onclick=fn;bar.append(b);return b
 }
 let selected=-1,raf,drag,yaw,pitch
 const draw=()=>renderer.render(scene,camera)
 function rotate(x,y){
 if(selected<0)return
 cancelAnimationFrame(raf)
 yaw+=x;pitch+=y
 update(1)
 }
 function update(t){
 groups.forEach((g,i)=>{
 const chosen=i===selected,v=[.54,-.33,-.9,0][i]
 g.visible=chosen||t<.86
 const k=chosen?1+.07*t:Math.max(.001,1-t*1.16)
 g.scale.setScalar(k)
 g.position.set(chosen?0:(i%2?1:-1)*t*1.1,v*(chosen?1-t:1+2*t),chosen?.4*t:-3*t)
 g.rotation.set(chosen?pitch*t:.08,chosen?yaw*t:-.15,0,'YXZ')
 })
 draw()
 }
 function choose(i){
 cancelAnimationFrame(raf);selected=i
 host.classList.toggle('zoomed',i>=0)
 controls.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
 if(i<0)return
 yaw=-.47;pitch=[.32,.22,.61][i]
 const start=performance.now()
 function tick(now){
 const t=matchMedia('(prefers-reduced-motion: reduce)').matches?1:Math.min(1,(now-start)/460)
 update(t*t*(3-2*t))
 if(t<1)raf=requestAnimationFrame(tick)
 }
 tick(start)
 }
 button('← Собрать',()=>choose(-1))
 pins.forEach((p,i)=>controls.push(button(p.getAttribute('aria-label'),()=>p.click())))
 button('↶ Сбросить ракурс',()=>{if(selected>=0)choose(selected)})
 canvas.tabIndex=0;canvas.setAttribute('aria-label','Поворот модели мышью, пальцем или стрелками')
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY]}
 canvas.onpointermove=e=>{if(drag){rotate((e.clientX-drag[0])*.007,(e.clientY-drag[1])*.007);drag=[e.clientX,e.clientY]}}
 canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=()=>drag=null
 canvas.onkeydown=e=>{if(e.key==='Escape')choose(-1);if(e.key.startsWith('Arrow')){e.preventDefault();rotate(({ArrowLeft:-.15,ArrowRight:.15}[e.key]||0),({ArrowUp:-.15,ArrowDown:.15}[e.key]||0))}}
 renderer.setPixelRatio(Math.min(2,devicePixelRatio))
 renderer.setSize(800,400,false)
 draw()
 host.append(canvas,bar)
 pins.forEach((p,i)=>p.addEventListener('click',()=>choose(i)))
}
