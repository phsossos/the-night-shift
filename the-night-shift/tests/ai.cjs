const H=require('./h.cjs');(async()=>{const {b,p,errs}=await H.open(320,180,'low');
const out=await p.evaluate(async()=>{const g=__tls,L=[];const V=g.player.pos.constructor;const ok=(n,c,x='')=>L.push((c?'PASS ':'FAIL ')+n+' '+x);
 window.key=(code)=>{dispatchEvent(new KeyboardEvent('keydown',{code}));dispatchEvent(new KeyboardEvent('keyup',{code}))};
 const fresh=()=>{g.newGame();sim(14);g.data.flags.fell=true;g.data.flags.sc_chase=true;g.data.flags.first_reveal=true;g.flashlight.on=true};
 const patrol=[[84,-6],[126,-6]];
 fresh();g.teleport('basement',109,3,0);g.spawnEntity(90,-6,patrol);let x0=g.ai.pos.x;sim(6);
 ok('patrol moves',Math.abs(g.ai.pos.x-x0)>3,g.ai.state+' x='+g.ai.pos.x.toFixed(1));
 ok('does not detect through walls',!g.ai.chasing&&!g.ai.seesPlayer);
 // hearing
 g.spawnEntity(90,-6,patrol);g.ai.facing=-Math.PI/2;g.ai.hear(new V(104,0,-6),16);ok('hears running noise',g.ai.state==='INVESTIGATE');
 g.spawnEntity(90,-6,patrol);g.ai.hear(new V(104,0,-6),4);ok('ignores quiet distant step',g.ai.state==='PATROL');
 g.spawnEntity(90,-6,patrol);g.ai.hear(new V(112,0,2),40);sim(14);
 const d=Math.hypot(g.ai.pos.x-112,g.ai.pos.z-2);ok('navigates through a door to a noise',d<9&&g.world.doors.lab.state==='open',g.ai.state+' d='+d.toFixed(1)+' lab='+g.world.doors.lab.state);
 ok('never inside a wall',g.navs.basement.nearest(g.ai.pos.x,g.ai.pos.z)>=0);
 // vision & chase
 fresh();g.teleport('basement',100,-6,Math.PI/2);g.spawnEntity(92,-6,[[126,-6],[84,-6]]);g.ai.facing=Math.PI/2;sim(2);
 ok('sees player in front and chases',g.ai.chasing,g.ai.state);
 // break line of sight
 g.teleport('basement',115,3,0);sim(1.2);g.teleport('basement',83,3,0);sim(1.5);ok('keeps last known position, not omniscient',g.ai.lastSeen.x>100,'last='+g.ai.lastSeen.x.toFixed(1)+','+g.ai.lastSeen.z.toFixed(1)+' '+g.ai.state);
 sim(10);ok('lost target -> search/return',['SEARCH','RETURN','PATROL','IDLE'].includes(g.ai.state),g.ai.state);
 sim(45);ok('returns to patrol',['PATROL','IDLE','RETURN'].includes(g.ai.state),g.ai.state);
 // hiding unseen
 fresh();g.teleport('basement',118.9,4.2,0);g.spawnEntity(86,-6,patrol);g.ai.facing=-Math.PI/2;g.world.doors.archive.state='open';g.world.sync();
 g.hide('lk_archive');sim(2.5);ok('enters locker',g.mode==='HIDING',g.mode);
 g.ai.lastSeen.set(119,0,4);g.ai.hear(new V(119,0,3),60);sim(14);ok('hidden player is not found if never seen entering',g.mode==='HIDING',g.mode+' ai='+g.ai.state);
 g.ai.despawn();key('KeyE');sim(3);ok('can leave locker',g.mode==='PLAYING',g.mode);
 // hiding in front of it
 fresh();g.teleport('basement',119.2,4.3,0);g.spawnEntity(119.2,-1,patrol);g.ai.facing=0;sim(1.2);ok('chase before hiding',g.ai.chasing,g.ai.state);
 g.hide('lk_archive');sim(10);ok('seen entering locker -> dragged out',g.mode==='GAME_OVER',g.mode+' '+g.ai.state);
 const btn=[...document.querySelectorAll('.modal button')].find(b=>b.textContent==='Restart Checkpoint');ok('game over screen',!!btn);btn?.click();sim(1);
 ok('restart checkpoint works',g.mode==='PLAYING'&&g.ai.state==='DORMANT'&&g.data.zone==='surface',g.mode+' '+g.ai.state+' '+g.data.zone);
 // save / load state
 g.collect('closure_report');key('Escape');sim(0.1);g.world.doors.gate.open();g.requestSave('t',true);const inv=g.data.inv.length;
 g.showMenu();sim(0.5);g.loadCheckpoint();sim(1);ok('continue restores inventory/doors/flags',g.data.inv.length===inv&&g.world.doors.gate.state==='open'&&g.data.flags.got_closure_report&&!g.world.refs.item_closure_report.visible);
 g.collect('closure_report');ok('item cannot be collected twice',g.data.inv.filter(i=>i==='closure_report').length===1);
 // pause / inventory freeze
 g.teleport('basement',109,3,0);g.spawnEntity(90,-6,patrol);key('Escape');const a=g.ai.pos.clone();sim(3);ok('pause freezes AI',g.mode==='PAUSED'&&a.distanceTo(g.ai.pos)===0,g.mode);
 key('Escape');ok('resume',g.mode==='PLAYING');
 key('Tab');ok('inventory opens',g.mode==='INVENTORY');const z=g.player.pos.z;g.player.keys.add('KeyW');sim(1);ok('no movement in inventory',g.player.pos.z===z);
 key('Escape');ok('esc closes inventory without opening pause',g.mode==='PLAYING',g.mode);
 // movement & collision
 g.ai.despawn();fresh();g.teleport('surface',0,5,Math.PI/2);dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}));sim(12);
 ok('cannot walk through wall',g.player.pos.x>-9,'x='+g.player.pos.x.toFixed(2));dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW'}));
 g.teleport('surface',0,5,0);for(const c of ['KeyW','ShiftLeft'])dispatchEvent(new KeyboardEvent('keydown',{code:c}));sim(1);ok('sprint',g.player.running&&g.player.speed>3);
 dispatchEvent(new KeyboardEvent('keyup',{code:'ShiftLeft'}));dispatchEvent(new KeyboardEvent('keydown',{code:'ControlLeft'}));sim(1);ok('crouch',g.player.eye<1.2);
 for(const c of ['KeyW','ControlLeft'])dispatchEvent(new KeyboardEvent('keyup',{code:c}));
 const on=g.flashlight.on;key('KeyF');ok('flashlight toggle',g.flashlight.on!==on);key('KeyF');
 g.data.battery=30;g.data.inv.push('battery_a');key('KeyR');sim(2.5);ok('battery reload',g.data.battery>95&&!g.data.inv.includes('battery_a'),g.data.battery.toFixed(0));
 localStorage.setItem('tls.save','{broken');g.showMenu();sim(0.2);ok('corrupt save handled',g.mode==='MENU');
 for(const q of ['high','low','medium']){g.settings.quality=q;g.applySettings();g.render();}
 ok('quality switching',true);
 return L.join('\n')});
console.log(out);console.log(errs.slice(0,10).join('\n'));await b.close()})().catch(e=>console.log(e.message.slice(0,800)));
