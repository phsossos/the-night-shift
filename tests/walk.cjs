const H=require('./h.cjs');(async()=>{const {b,p,errs}=await H.open(320,180,'low');
const out=await p.evaluate(()=>{const g=__tls,L=[];const V=g.player.pos.constructor;
 const kd=c=>dispatchEvent(new KeyboardEvent('keydown',{code:c})),ku=c=>dispatchEvent(new KeyboardEvent('keyup',{code:c}));
 function go(x,z,run){const nav=g.navs[g.data.zone];const path=nav.path(g.player.pos,new V(x,0,z));if(!path){L.push('FAIL nopath '+x+','+z);return false}
  kd('KeyW'); if(run)kd('ShiftLeft'); let t=0;
  for(const w of path){let stuck=0,last=g.player.pos.clone();
   while(Math.hypot(w.x-g.player.pos.x,w.z-g.player.pos.z)>0.22){
    if(g.mode!=='PLAYING'){ku('KeyW');ku('ShiftLeft');return false}
    for(const d of Object.values(g.world.doors)) if(d.zone===g.data.zone&&d.state==='closed'&&Math.hypot(d.pos.x-g.player.pos.x,d.pos.z-g.player.pos.z)<1.2)d.open();
    g.player.yaw=Math.atan2(-(w.x-g.player.pos.x),-(w.z-g.player.pos.z));sim(0.05);t+=0.05;stuck+=0.05;
    if(stuck>2){if(last.distanceTo(g.player.pos)<0.2){L.push(`FAIL stuck at ${g.player.pos.x.toFixed(2)},${g.player.pos.z.toFixed(2)} going ${w.x.toFixed(1)},${w.z.toFixed(1)}`);ku('KeyW');return false}stuck=0;last=g.player.pos.clone()}
   }}
  ku('KeyW');ku('ShiftLeft');sim(0.1);return true}
 const fresh=(fl)=>{g.newGame();g.cine.skip();g.cine=null;g.mode='PLAYING';delete g.data.flags.__intro;Object.assign(g.data.flags,fl)};
 // walk every zone with real movement
 fresh({sc_shadow:true,sc_patient:true,sc_hand:true,sc_close:true,sc_chase:true,sc_sewer:true,fell:true,first_reveal:true});g.director.hunts=()=>{};
 let ok=true;g.teleport('surface',0,31,0);for(const id of ['gate','entrance','ward','r101','r103','r104','r105','r106','west'])g.world.doors[id].open(false);sim(3);
 const Nav=g.navs.surface.constructor;const base=g.navs.surface;g.navs.surface=new Nav(g.world.zones.surface.colliders.filter(c=>!(c.door&&(c.door!=='leaf'||c.off))).map(c=>c.door==='leaf'?{...c,door:undefined}:c),-24,24,-33,41);
 for(const [x,z] of [[0,20],[0,7],[7.6,-1.2],[0,-6],[-5,-6.5],[-5,-15],[5,-15],[-5,-24],[5,-24],[0,-30],[-15,-30]]){g.data.flags.fell=true;ok=go(x,z,false)&&ok}
 L.push((ok?'PASS':'FAIL')+' surface walk');g.navs.surface=base;
 for(const d of Object.values(g.world.doors)){if(d.zone==='basement'){g.data.doors[d.id]='closed'}} g.world.sync();
 g.teleport('basement',101,2,0);ok=true;
 for(const [x,z] of [[101,-6],[109,0],[112,3],[124,0],[92,2],[84,3],[82,-6],[86,-11],[96,-14],[106,-11],[116,-13],[122,-11],[127,-10.5],[134,-6],[143,-6],[158,-13],[159,2],[75,-6],[71,-8]])ok=go(x,z,false)&&ok;
 L.push((ok?'PASS':'FAIL')+' basement walk');
 g.teleport('sewer',200,4,0);ok=true;for(const [x,z] of [[200,-20],[212,-16.5],[177,-20],[185,-24],[185,-40],[196,-40],[210.8,-40]])ok=go(x,z,false)&&ok;
 L.push((ok?'PASS':'FAIL')+' sewer walk');
 // real chase from the control room, escaping with real movement
 let survived=0;for(let trial=0;trial<3;trial++){
  fresh({fell:true,first_reveal:true,sc_close:true,console_booted:true,power_on:true,route_released:true,sc_shadow:true});g.director.hunts=()=>{};g.data.doors.control='closed';g.world.sync();
  g.teleport('basement',127.6,-10.4,Math.PI);g.director.cooldown=0;g.collect('senior_card');sim(0.3);if(g.ai.state!=='CHASE'){L.push('FAIL chase did not start '+g.ai.state);break}
  sim(0.6);const plan=trial===0?[[124,-3],[119.1,4.6]]:trial===1?[[122,-6],[109,-2],[112,3],[117.2,4.5]]:[[116,-6],[101,-1],[105,3.2]];
  let ok=true;for(const [x,z] of plan){ok=go(x,z,true);if(!ok)break}
  const lk=Object.values(g.world.lockers).filter(l=>l.zone==='basement').sort((a,b)=>a.outside.distanceTo(g.player.pos)-b.outside.distanceTo(g.player.pos))[0];
  for(const d of Object.values(g.world.doors))if(d.zone==='basement'&&d.state==='open'&&d.id!=='control'&&Math.hypot(d.pos.x-g.player.pos.x,d.pos.z-g.player.pos.z)<4){d.close(true)}sim(0.3);const seen=g.ai.seesPlayer;if(g.mode==='PLAYING'){g.hide(lk.id);sim(2);kd('KeyF');ku('KeyF');sim(25)}
  const res=g.mode==='HIDING';survived+=res;L.push(`chase trial ${trial}: ${res?'escaped':'caught'} (locker ${lk.id}, seen entering=${seen}, ai=${g.ai.state}, mode=${g.mode})`);
 }
 L.push((survived>0?'PASS':'FAIL')+' chase is escapable '+survived+'/3');
 // draw calls
 g.renderer.info.autoReset=false;
 for(const [z,x,y,yaw] of [['surface',0,31,0],['surface',0,-5,0],['basement',85,-6,-Math.PI/2],['basement',140,-6,-Math.PI/2],['sewer',200,4,0]]){g.teleport(z,x,y,yaw);g.mode='PLAYING';sim(0.1);g.renderer.info.reset();g.render();L.push(`perf ${z} ${x}: calls=${g.renderer.info.render.calls} tris=${g.renderer.info.render.triangles}`)}
 return L.join('\n')});
console.log(out);
// real-time loop with real mouse clicks
const p2=await b.newPage({viewport:{width:640,height:360}});p2.on('pageerror',e=>errs.push('P2 '+e.message));p2.on('console',m=>{if(m.type()==='error')errs.push('P2 '+m.text().slice(0,200))});
await p2.goto(require('url').pathToFileURL(require('path').join(__dirname,'..','dist','index.html')).href);await p2.getByText('New Game').click({timeout:90000});await p2.waitForTimeout(2500);await p2.mouse.click(320,180);await p2.waitForTimeout(2500);
const txt=await p2.evaluate(()=>document.querySelector('.objective').textContent.slice(0,40)+' | hud hidden='+document.querySelector('.hud').classList.contains('hidden')+' | lock='+!!document.pointerLockElement);
await p2.keyboard.down('w');await p2.waitForTimeout(1500);await p2.keyboard.up('w');await p2.keyboard.press('Tab');await p2.waitForTimeout(600);
console.log('realtime:',txt,'| inv open=',await p2.evaluate(()=>!!document.querySelector('.folder')),'| pause=',await p2.evaluate(()=>document.querySelector('.modal').textContent.includes('PAUSED')));
console.log('errors:',errs.slice(0,8).join('\n'));await b.close()})().catch(e=>console.log(e.message.slice(0,900)));
