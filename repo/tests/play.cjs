const H=require('./h.cjs');
const inPage=()=>{
 const g=__tls; const log=[]; window.LOG=log;
 window.key=(code)=>{window.dispatchEvent(new KeyboardEvent('keydown',{code}));window.dispatchEvent(new KeyboardEvent('keyup',{code}))};
 window.settle=()=>{for(let i=0;i<120&&(g.hands.busy||g.mode==='CUTSCENE');i++)sim(0.25)};
 window.closeDoc=()=>{if(g.mode==='INVENTORY')key('Escape')};
 // walk-check + aim + press E on a real interactable
 window.use=(id,expectFlag)=>{
  settle();closeDoc();
  const it=g.world.interactables.find(i=>i.id===id); if(!it){log.push('FAIL no interactable '+id);return false}
  if(it.zone!==g.data.zone){log.push('FAIL wrong zone '+id);return false}
  const nav=g.navs?g.navs[it.zone]:g['navs'][it.zone]; const cols=g.world.zones[it.zone].colliders; const V=g.player.pos.constructor;
  let tried=0,reach=0;
  for(const r of [0.8,1.0,0.65,1.25,1.5,1.75,0.5]) for(let a=0;a<24;a++){
   const x=it.pos.x+Math.cos(a/24*6.283)*r, z=it.pos.z+Math.sin(a/24*6.283)*r;
   const c=nav.cellOf(x,z); if(c<0) continue;
   const p=new V(x,0,z); const n=nav.nearest(x,z); if(n!==c) continue;
   tried++;
   const path=nav.path(g.player.pos,p); if(!path) continue; reach++;
   const save=g.player.pos.clone(), sy=g.player.yaw, sp=g.player.pitch;
   g.player.pos.copy(p); g.player.vel.set(0,0,0);
   const dx=it.pos.x-x,dz=it.pos.z-z; g.player.yaw=Math.atan2(-dx,-dz); g.player.pitch=Math.atan2(it.pos.y-1.66,Math.hypot(dx,dz));
   sim(0.05);
   if(g.mode==='PLAYING'&&g.focus&&g.focus.id===id){
     key('KeyE'); sim(1.4); if(g.mode!=='PUZZLE') settle();
     if(expectFlag&&!g.data.flags[expectFlag]){log.push('FAIL '+id+' did not set '+expectFlag+' prompt='+it.prompt()+' mode='+g.mode);return false}
     return true;}
   g.player.pos.copy(save);g.player.yaw=sy;g.player.pitch=sp;
  }
  log.push(`FAIL cannot target ${id} (spots ${tried}, reachable ${reach}) from ${g.player.pos.x.toFixed(1)},${g.player.pos.z.toFixed(1)} mode=${g.mode} flags=${it.active()}`);return false;
 };
 window.walk=(x,z)=>{settle();closeDoc();const nav=g.navs[g.data.zone];const V=g.player.pos.constructor;if(!nav.path(g.player.pos,new V(x,0,z))){log.push(`FAIL no path to ${x},${z} from ${g.player.pos.x.toFixed(1)},${g.player.pos.z.toFixed(1)}`)}g.player.pos.set(x,0,z);sim(0.3)};
 window.click=(txt)=>{const b=[...document.querySelectorAll('.modal button')].find(b=>b.textContent===txt);if(!b){log.push('FAIL no button '+txt+' in '+document.querySelector('.modal').textContent.slice(0,80));return}b.click()};
 window.code=(c)=>{for(const d of c)key('Digit'+d);sim(0.2)};
 g.ai.onCatch=()=>{LOG.push('note: caught at '+g.player.pos.x.toFixed(0)+','+g.player.pos.z.toFixed(0))};
};
const common=()=>{
 const g=__tls,f=()=>g.data.flags,m=()=>g.missions.view().id;
 const step=(s)=>LOG.push('--- '+s+' mission='+m());
 g.newGame();sim(14);step('start');
 use('gate','door_gate');use('entrance','door_entrance');walk(0,7);
 use('closure_report','got_closure_report');use('floor_plan','got_floor_plan');step('after M1');
 use('ward','door_ward');walk(0,-6);
 use('r101');use('insp_101','room_101');use('r102');use('curtain','room_102');
 walk(5,-8);g.player.yaw=-Math.PI/2;sim(12);
 use('r104');use('insp_104','room_104');sim(14);
 use('r103');use('patient07','got_patient07');use('scratches','saw_scratches');step('after M2 tasks');
 use('west','door_west');walk(-8,-30);g.player.yaw=Math.PI/2;sim(14);
 use('fuse_g1');use('fuse_g2');use('breaker','surf_power');use('equip','door_equip');walk(-17.5,-30);use('tile','tile_lifted');sim(2);walk(-19,-30);sim(6);sim(14);
 if(g.data.zone!=='basement')LOG.push('FAIL no fall '+g.data.zone+' '+g.mode);
 key('KeyF');sim(0.5);step('after fall');
 use('fallroom','door_fallroom');use('lab','door_lab');walk(109,-2);use('staff_badge','got_staff_badge');step('after M4');
 use('archive','door_archive');use('evelyn_notes','got_evelyn_notes');use('bloodtrail','saw_blood');
 sim(10);use('body','body_checked');g.player.yaw=-Math.PI/2;g.player.pitch=0;sim(25);if(!f().first_reveal)LOG.push('FAIL reveal '+g.director.running?.t);
 use('tape1','got_tape1');use('secroom','door_secroom');walk(92,-1);use('access_log','got_access_log');step('after M5');
 use('containment_protocol','got_containment_protocol');use('security_report','got_security_report');
 use('keydrawer','drawer_key');use('maint_key','got_maint_key');use('genroom','door_genroom');
 use('fuse1','got_fuse1');use('storage','door_storage');use('fuse2','got_fuse2');use('drive_belt','got_drive_belt');
 use('fusebox','fusebox_open');use('fusebox','fuses_in');use('generator','belt_fitted');use('generator');
 click('IGNITION');click('FUEL');click('COOLANT');click('IGNITION');sim(1);if(!f().power_on)LOG.push('FAIL power');step('after M6');
 use('terminal','saw_cameras');click('RELEASE NORTH WING');sim(0.5);use('terminal');click('RELEASE DEEP WING');sim(1);if(!f().route_released)LOG.push('FAIL release');step('after M7');
 use('control','door_control');sim(8);use('console','console_booted');walk(124,-11);sim(14);if(!f().sc_close)LOG.push('FAIL close encounter');
 use('senior_card','got_senior_card');sim(1);LOG.push('chase state='+g.ai.state+' sc_chase='+!!f().sc_chase);
 g.ai.despawn();g.director.chaseActive=false;f().route_released=false;
 use('keypad');code('1111');code('0723');if(!f().code_ok)LOG.push('FAIL code');
 use('deep','door_deep');walk(141,-6);step('after M8');
};
const routeA=()=>{const g=__tls,f=()=>g.data.flags;
 use('processor_warning','got_processor_warning');use('operating_procedure','got_operating_procedure');use('tape2','got_tape2');use('core3','got_core3');
 use('core1','got_core1');use('biolab','door_biolab');use('core2','got_core2');walk(141,-6);
 use('processor','cells_in');use('processor');code('1986');sim(2);LOG.push('mode='+g.mode);sim(40);
 LOG.push('END A mode='+g.mode+' text='+document.querySelector('.modal h1')?.textContent+' started='+!!f().processor_started);
};
const routeB=()=>{const g=__tls,f=()=>g.data.flags;
 use('tech','door_tech');use('sewer_blueprint','got_sewer_blueprint');
 use('secdrawer','drawer_pump');use('pump_key','got_pump_key');use('iso','door_iso');use('valve_handle','got_valve_handle');
 use('pump','door_pump');use('valve','valve_mounted');use('valve','drained');use('flood','door_flood');
 walk(70.3,-6);g.player.pos.set(69.4,0,-6);sim(0.5);if(g.data.zone!=='sewer')LOG.push('FAIL not in sewer');
 walk(200,-10);walk(195,-20);walk(185,-32);sim(10);walk(185,-40);walk(195,-40);sim(1);LOG.push('sewer hunt state='+g.ai.state+' sc_sewer='+!!f().sc_sewer);
 use('ladder');sim(36);
 LOG.push('END B mode='+g.mode+' text='+document.querySelector('.modal h1')?.textContent);
};
(async()=>{const {b,p,errs}=await H.open(320,180,'low');
 await p.evaluate(`(${inPage})()`);
 for(const [n,r] of [['A',routeA],['B',routeB]]){
  if(process.argv[2]&&process.argv[2]!==n)continue;
  await p.evaluate(`LOG.length=0;(${common})();(${r})()`);
  console.log('===== PLAYTHROUGH '+n+'\n'+(await p.evaluate(()=>LOG.join('\n'))));
 }
 console.log('endings',await p.evaluate(()=>localStorage.getItem('tls.endings')));
 console.log(errs.slice(0,15).join('\n'));await b.close()})();
