const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../public/index.html'),'utf8');
function section(from,to){
 const a=html.indexOf(from),b=html.indexOf(to,a+from.length);
 assert.ok(a>=0&&b>a, 'No se encontró el bloque: '+from);
 return html.slice(a,b);
}
const input=section('// --- input ---','// --- game flow ---');
const playerFrame=section(' let lock=null;\n if(canPilot()){',' for(const s of ships){if(s.remote)');
const fire=section('function fire(s,dir){','function lockTarget(){');
const cleanup=section(' if(!canPilot()){if(mouse.active||mouse.held||mouse.queued)clearMouse();padEngaged=false}',' camera.up.lerp');
function target(){
 const listeners=new Map(),classes=new Set(),captures=new Set();
 return {
  style:{},
  classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k)},
  addEventListener(k,fn){if(!listeners.has(k))listeners.set(k,[]);listeners.get(k).push(fn)},
  emit(k,e={}){for(const fn of listeners.get(k)||[])fn({preventDefault(){},target:{tagName:'BODY'},...e})},
  setPointerCapture:id=>captures.add(id),hasPointerCapture:id=>captures.has(id),releasePointerCapture:id=>captures.delete(id)
 };
}
function setup(){
 const window=target(),document=target(),surface=target(),elements=new Map(),shots=[],packets=[],turns=[],moves=[];
 document.documentElement=target();
 document.hidden=false;
 const $=id=>{if(!elements.has(id))elements.set(id,target());return elements.get(id)};
 $('overlay').classList.add('off');
 const front={x:0,y:0,z:1,toArray(){return [this.x,this.y,this.z]}};
 const P={alive:true,man:null,cd:0,bot:false,rap:0,tri:0,dbl:0,pos:front,f:{clone:()=>({...front})}};
 const enemy={i:1,markT:0};
 const no=()=>{};
 let pad=null;
 const sandbox={P,state:'play',document,$,renderer:{domElement:surface},W:()=>1000,H:()=>800,
  addEventListener:window.addEventListener.bind(window),performance:{now:()=>1000},navigator:{getGamepads:()=>[pad]},
  clamp:(v,a=1)=>Math.max(-a,Math.min(a,v)),say:no,doRoll:no,startMan:no,useSpecial:no,cycleView:no,toggleTcam:no,
  zoomHeld:false,ST:()=>({agi:1}),steer:(s,yaw,pitch,dt,rate,bank)=>turns.push({yaw,pitch,dt,rate,bank}),
  moveShip:(s,dt,boost,brake)=>moves.push({boost,brake}),lockTarget:()=>enemy,
  sfx:no,online:false,gmode:'ffa',nsend:m=>packets.push(m),lastLock:null,markSend:0,
  local:()=>true,bidOf:()=>({}),r2:x=>x,r3:x=>x,
  spawnBullets:(s,o,dir,tri,damage)=>shots.push({dir,tri,damage}),
  leadDir:()=>{throw new Error('El láser humano no debe usar asistencia')},dt:1/60};
 const ctx=vm.createContext(sandbox);
 vm.runInContext(input+'\n'+fire+'\nfunction frame(){readPad();'+playerFrame+';return lock}\nfunction cleanup(){'+cleanup+'}',ctx);
 const run=code=>vm.runInContext(code,ctx);
 const tick=()=>{run('frame();cleanup()');return turns.at(-1)};
 const point=(x,y,more={})=>surface.emit('pointermove',{pointerType:'mouse',clientX:x,clientY:y,button:-1,buttons:0,...more});
 const down=key=>window.emit('keydown',{key});
 const up=key=>window.emit('keyup',{key});
 const click=()=>surface.emit('pointerdown',{pointerType:'mouse',button:0,buttons:1});
 const touch=(kind,x=100,y=200)=>surface.emit(kind,{pointerType:'touch',pointerId:7,clientX:x,clientY:y});
 const setPad=(x,y,buttons={})=>{pad={connected:true,axes:[x,y],buttons:Array.from({length:16},(_,i)=>({pressed:(buttons[i]||0)>.25,value:buttons[i]||0}))}};
 return {run,tick,point,down,up,click,touch,setPad,disconnect:()=>{pad=null;window.emit('gamepaddisconnected')},window,document,surface,$,P,enemy,shots,packets,moves,turns};
}
function approx(a,b){assert.ok(Math.abs(a-b)<1e-9,`${a} ≠ ${b}`)}
function vector(value,yaw,pitch){approx(value.yaw,yaw);approx(value.pitch,pitch)}
test('sintaxis del script completo de producción',()=>{
 for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(m[1]);
});
test('ratón: centro, zona muerta y saturación radial',()=>{
 const t=setup();vector(t.run('mouseSteer(500,400,1000,800)'),0,0);
 vector(t.run('mouseSteer(508,400,1000,800)'),0,0);
 vector(t.run('mouseSteer(660,400,1000,800)'),1,0);
 vector(t.run('mouseSteer(1000,0,1000,800)'),1/Math.hypot(1,.8),.8/Math.hypot(1,.8));
});
test('ratón: responde desde el primer frame con desplazamiento de 12 píxeles',()=>{
 const t=setup();t.point(512,400);const v=t.tick();assert.ok(v.yaw>.03&&v.yaw<.10);approx(v.pitch,0);
});
test('ratón: desplazamientos pequeños producen corrección útil sin superar la velocidad máxima',()=>{
 const t=setup();const small=t.run('mouseSteer(525,400,1000,800)'),medium=t.run('mouseSteer(550,400,1000,800)'),far=t.run('mouseSteer(600,400,1000,800)');
 assert.ok(small.yaw>.10&&small.yaw<.20);assert.ok(medium.yaw>.25&&medium.yaw<.40);assert.ok(far.yaw>.5&&far.yaw<.7);
 vector(t.run('mouseSteer(660,400,1000,800)'),1,0);
 vector(t.run('samplePadFlight(1,0,false)'),1,0);
});
test('ratón: idéntica sensibilidad física horizontal y vertical, incluso pantalla ancha',()=>{
 const t=setup();const x=t.run('mouseSteer(1060,400,1920,800)'),y=t.run('mouseSteer(960,300,1920,800)');
 approx(x.yaw,y.pitch);
});
test('mando: zona muerta, umbral de toma de control e histéresis',()=>{
 const t=setup();
 assert.equal(t.run('samplePadFlight(.19,0,false).active'),false);
 assert.equal(t.run('samplePadFlight(.20,0,false).active'),true);
 assert.equal(t.run('samplePadFlight(.19,0,true).active'),true);
 assert.equal(t.run('samplePadFlight(.15,0,true).active'),false);
 vector(t.run('samplePadFlight(0,-.95,false)'),0,1);
});
test('normalización: ningún dispositivo supera magnitud 1',()=>{
 const t=setup();
 for(let x=-1;x<=1;x+=.125)for(let y=-1;y<=1;y+=.125){
  const pad=t.run('samplePadFlight('+x+','+y+',true)');
  const mouse=t.run('mouseSteer('+(x*500+500)+','+(y*400+400)+',1000,800)');
  const touch=t.run('radialFlight('+x+','+y+',FLIGHT_TUNING.touchDead,FLIGHT_TUNING.touchFull)');
  for(const v of [pad,mouse,touch])assert.ok(Math.hypot(v.yaw,v.pitch)<=1+1e-12)
 }
 vector(t.run('keyboardFlight({w:true,d:true})'),Math.SQRT1_2,Math.SQRT1_2);
 vector(t.run('keyboardFlight({w:true,arrowup:true,d:true})'),Math.SQRT1_2,Math.SQRT1_2);
 vector(t.run('keyboardFlight({w:true,s:true})'),0,0);
});
test('teclado W sustituye los dos ejes del ratón y no restaura rumbo antiguo al soltar',()=>{
 const t=setup();t.point(900,400);vector(t.tick(),1,0);
 t.down('w');vector(t.tick(),0,1);assert.equal(t.run('mouse.active'),false);
 t.up('w');vector(t.tick(),0,0);
 t.point(900,400);vector(t.tick(),0,0);
 t.point(899,400);vector(t.tick(),1,0);
});
test('direcciones opuestas del teclado neutralizan también el ratón',()=>{
 const t=setup();t.point(900,400);t.down('w');t.down('s');vector(t.tick(),0,0);
});
test('mando activo tiene prioridad, pero un mando conectado en reposo no cancela ratón',()=>{
 const t=setup();t.setPad(.03,-.04);t.point(900,400);vector(t.tick(),1,0);
 t.down('d');t.setPad(0,-1);vector(t.tick(),0,1);
 t.up('d');t.setPad(0,0);vector(t.tick(),0,0);
 t.point(901,400);vector(t.tick(),1,0);
});
test('botón del mando y modificadores del teclado no desactivan ratón',()=>{
 const t=setup();t.point(900,400);t.setPad(0,0,{0:1});t.down('Shift');vector(t.tick(),1,0);
 assert.equal(t.shots.length,1);assert.ok(t.moves.at(-1).boost);assert.equal(t.run('mouse.active'),true);
 t.down('q');vector(t.tick(),1,0);assert.equal(t.run('mouse.active'),true);
});
test('disparo con clic persiste al tomar el control por teclado, sin reactivar giro obsoleto',()=>{
 const t=setup();t.point(900,400);t.click();t.down('w');vector(t.tick(),0,1);
 assert.equal(t.shots.length,1);t.P.cd=0;t.up('w');vector(t.tick(),0,0);assert.equal(t.shots.length,2);
 t.window.emit('mouseup',{button:0});t.P.cd=0;t.tick();assert.equal(t.shots.length,2);
});
test('touch centrado posee ambos ejes, mando activo le gana; soltar borra captura',()=>{
 const t=setup();t.point(900,400);t.touch('pointerdown');t.down('w');vector(t.tick(),0,0);
 t.touch('pointermove',170,200);vector(t.tick(),1,0);
 t.setPad(0,-1);vector(t.tick(),0,1);t.disconnect();vector(t.tick(),1,0);
 t.up('w');t.touch('pointerup',170,200);vector(t.tick(),0,0);
 assert.equal(t.run('stick.active'),false);
});
test('inversión vertical uniforme en ratón, teclado, mando y touch',()=>{
 function verify(fn){
  const t=setup();fn(t);vector(t.tick(),0,1);t.run('inv=true');vector(t.tick(),0,-1)
 }
 verify(t=>t.point(500,0));verify(t=>t.down('w'));verify(t=>t.setPad(0,-1));
 verify(t=>{t.touch('pointerdown');t.touch('pointermove',100,130)});
});
test('misma velocidad máxima de giro base y mismos modificadores de inclinación y zoom',()=>{
 for(const activate of [t=>t.point(900,400),t=>t.down('d'),t=>t.setPad(1,0),t=>{t.touch('pointerdown');t.touch('pointermove',170,200)}]){
  const t=setup();activate(t);let v=t.tick();vector(v,1,0);approx(v.rate,1.9);
  t.down('e');t.down('r');v=t.tick();vector(v,2.1,0);approx(v.rate,1.9*.6)
 }
 const t=setup();t.point(900,400);t.setPad(0,0,{7:.5});t.down('e');vector(t.tick(),1.55,0);
});
test('disparo humano siempre frontal aun con enemigo fijado: clic, espacio, mando y touch',()=>{
 for(const activate of [t=>t.click(),t=>t.down(' '),t=>t.setPad(0,0,{0:1}),t=>t.$('bFire').emit('pointerdown',{pointerId:8})]){
  const t=setup();activate(t);t.tick();
  assert.equal(t.shots.length,1);assert.deepEqual(t.shots[0].dir.toArray(),[0,0,1]);
  assert.equal(t.enemy.markT,4);approx(t.P.cd,.15);assert.equal(t.shots[0].damage,10)
 }
});
test('varios botones no duplican disparos; cooldown, daño doble, ráfaga rápida y triple intactos',()=>{
 const t=setup();t.click();t.down(' ');t.setPad(0,0,{0:1});t.P.dbl=1;t.P.rap=1;t.P.tri=1;t.tick();
 assert.equal(t.shots.length,1);approx(t.P.cd,.075);assert.equal(t.shots[0].damage,20);assert.equal(t.shots[0].tri,true);
 t.tick();assert.equal(t.shots.length,1);t.P.cd=0;t.tick();assert.equal(t.shots.length,2)
});
test('red: conserva paquete fire y dirección frontal',()=>{
 const t=setup();t.run('online=true');t.click();t.tick();
 const p=t.packets.find(x=>x.t==='fire');assert.ok(p);assert.deepEqual(Array.from(p.d),[0,0,1]);assert.equal(p.x,10);assert.equal(p.w,0);
});
test('blur, visibilitychange, resize y pagehide limpian mouse; cancelación táctil y teclas',()=>{
 for(const evt of ['blur','resize','pagehide','visibilitychange']){
  const t=setup();t.point(900,400);t.click();t.down('w');t.touch('pointerdown');
  if(evt==='visibilitychange'){t.document.hidden=true;t.document.emit(evt)}else t.window.emit(evt);
  assert.equal(t.run('mouse.active||mouse.held||mouse.queued||stick.active'),false);
  assert.equal(t.document.documentElement.classList.contains('mouse-piloting'),false);
  if(evt!=='resize')assert.equal(t.run('keyboardFlight(keys).active'),false)
 }
});
test('muerte, menú y overlay impiden disparos y eliminan entradas de ratón',()=>{
 for(const stop of [t=>t.P.alive=false,t=>t.run("state='menu'"),t=>t.$('overlay').classList.remove('off')]){
  const t=setup();t.point(900,400);t.click();t.down(' ');stop(t);t.tick();
  assert.equal(t.run('mouse.active||mouse.held||mouse.queued'),false);assert.equal(t.shots.length,0)
 }
});
