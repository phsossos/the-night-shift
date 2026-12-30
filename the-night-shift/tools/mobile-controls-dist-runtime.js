/* Runtime touch layer for the prebuilt single-file dist/index.html.
 * The full editable implementation lives in src/ui/MobileControls.ts.
 */
(() => {
  const STORE = "tls.mobile-controls.v1";
  const defaults = {
    enabled: (navigator.maxTouchPoints > 0 || "ontouchstart" in window),
    size: 1,
    opacity: 0.78,
    layout: {
      move: { x: 15, y: 79 }, interact: { x: 88, y: 80 }, flashlight: { x: 71, y: 86 },
      crouch: { x: 71, y: 66 }, sprint: { x: 88, y: 63 }, jump: { x: 88, y: 46 },
      inventory: { x: 54, y: 89 }, reload: { x: 54, y: 74 }, pause: { x: 94, y: 10 }
    }
  };
  let cfg = load();
  let gameRoot, canvas, overlay, stick, thumb, lookZone, editor;
  let lookPointer = null, stickPointer = null, lookLast = { x: 0, y: 0 }, joyCenter = { x: 0, y: 0 };
  const held = new Set();
  const labels = { interact: "USE", flashlight: "LIGHT", crouch: "CROUCH", sprint: "RUN", jump: "JUMP", inventory: "BAG", reload: "RELOAD", pause: "Ⅱ" };

  function load() {
    try {
      const old = JSON.parse(localStorage.getItem(STORE) || "null");
      if (!old) return structuredClone(defaults);
      const next = { ...defaults, ...old, layout: { ...defaults.layout } };
      for (const id of Object.keys(defaults.layout)) {
        const p = old.layout && old.layout[id];
        if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) next.layout[id] = { x: clamp(p.x, 3, 97), y: clamp(p.y, 5, 95) };
      }
      next.size = clamp(Number(next.size) || 1, .72, 1.35);
      next.opacity = clamp(Number(next.opacity) || .78, .35, 1);
      next.enabled = !!next.enabled;
      return next;
    } catch { return structuredClone(defaults); }
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function save() { try { localStorage.setItem(STORE, JSON.stringify(cfg)); } catch {} applyConfig(); }
  function css() {
    const style = document.createElement("style");
    style.textContent = `
      .tls-touch-layer{position:absolute;inset:0;z-index:40;pointer-events:none;touch-action:none;user-select:none;-webkit-user-select:none;--tls-size:1;--tls-opacity:.78}
      .tls-touch-look{position:absolute;left:40%;right:0;top:17%;bottom:0;pointer-events:auto;touch-action:none;background:transparent}
      .tls-touch-btn{position:absolute;z-index:3;width:calc(58px * var(--tls-size));height:calc(58px * var(--tls-size));min-width:0;padding:0 3px;margin:0;transform:translate(-50%,-50%);border:1px solid rgba(190,207,194,.48);border-radius:50%;color:#edf0e8;background:rgba(8,15,14,var(--tls-opacity));box-shadow:0 2px 14px #0006,inset 0 0 12px #829b8c14;font:700 10px 'Trebuchet MS',sans-serif;letter-spacing:.03em;pointer-events:auto;touch-action:none;backdrop-filter:blur(3px);-webkit-tap-highlight-color:transparent}
      .tls-touch-btn.pressed{background:rgba(93,40,32,.94);border-color:#d2997c;transform:translate(-50%,-50%) scale(.94)}
      .tls-touch-btn[data-id=interact]{width:calc(70px * var(--tls-size));height:calc(70px * var(--tls-size));border-color:#c7ad7dbb}
      .tls-touch-btn[data-id=pause]{width:calc(42px * var(--tls-size));height:calc(42px * var(--tls-size));font-size:15px}
      .tls-touch-stick{position:absolute;z-index:3;width:calc(132px * var(--tls-size));height:calc(132px * var(--tls-size));transform:translate(-50%,-50%);border:1px solid #bccdc155;border-radius:50%;background:rgba(7,14,13,calc(var(--tls-opacity)*.52));box-shadow:inset 0 0 24px #96aa9d14,0 3px 14px #0004;pointer-events:auto;touch-action:none}
      .tls-touch-stick:before{content:'';position:absolute;inset:24%;border:1px dashed #c8d6cb33;border-radius:50%}
      .tls-touch-thumb{position:absolute;left:50%;top:50%;width:48%;height:48%;margin:-24% 0 0 -24%;border:1px solid #dbe2d685;border-radius:50%;background:#8b9d8f61;pointer-events:none}
      .tls-touch-settings{margin:10px 0 14px;padding:12px;border:1px solid #3c5048;background:#0b1211}
      .tls-touch-settings .tls-row{display:flex;justify-content:space-between;align-items:center;gap:12px;margin:8px 0;font-size:12px}
      .tls-touch-settings button,.tls-touch-editor button{background:#172320;border:1px solid #52675b;color:#dce5dc;padding:8px 12px;cursor:pointer;letter-spacing:.08em;text-transform:uppercase;font-size:10px}
      .tls-touch-editor{position:absolute;inset:0;z-index:1000;background:#030606f2;display:flex;align-items:center;justify-content:center;padding:3vh 3vw;box-sizing:border-box}
      .tls-touch-editor-panel{width:min(900px,96vw);max-height:94%;overflow:auto;background:#0b1211;border:1px solid #52675b;padding:16px;box-sizing:border-box;color:#dce5dc;font-family:'Trebuchet MS',sans-serif}
      .tls-touch-editor-panel h2{font-size:18px;letter-spacing:.16em;margin:0 0 8px}
      .tls-touch-editor-panel p{font-size:12px;color:#93a39a}
      .tls-touch-stage{position:relative;height:min(46vh,420px);min-height:230px;margin:12px 0;border:1px solid #52675b;border-radius:8px;overflow:hidden;background:linear-gradient(135deg,#18231f,#050909);touch-action:none;--tls-size:1;--tls-opacity:.78}
      .tls-touch-stage:after{content:'PHONE SCREEN PREVIEW · DRAG BUTTONS';position:absolute;top:8px;left:10px;color:#c7d6ca77;font:10px monospace;letter-spacing:.12em;pointer-events:none}
      .tls-touch-preview-btn,.tls-touch-preview-stick{position:absolute;z-index:2;display:grid;place-items:center;transform:translate(-50%,-50%);width:calc(54px * var(--tls-size));height:calc(54px * var(--tls-size));border:1px solid #bfd3c3a6;border-radius:50%;background:rgba(12,23,20,var(--tls-opacity));color:#e3e9e2;font-size:9px;font-weight:bold;cursor:grab;touch-action:none;user-select:none}
      .tls-touch-preview-stick{width:calc(116px * var(--tls-size));height:calc(116px * var(--tls-size));background:rgba(68,86,73,var(--tls-opacity))}
      .tls-touch-editor-panel label{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:9px 0;font-size:12px}
      .tls-touch-editor-panel input[type=range]{width:min(260px,48vw);accent-color:#9b5944}
      @media(max-width:700px){.tls-touch-editor{padding:2vh 2vw}.tls-touch-editor-panel{max-height:96%;padding:12px}.tls-touch-stage{height:42dvh;min-height:220px}}
    `;
    document.head.append(style);
  }
  function key(code, down) {
    if (down && !held.has(code)) { held.add(code); window.dispatchEvent(new KeyboardEvent("keydown", { code, bubbles: true })); }
    else if (!down && held.has(code)) { held.delete(code); window.dispatchEvent(new KeyboardEvent("keyup", { code, bubbles: true })); }
  }
  function tap(code) {
    window.dispatchEvent(new KeyboardEvent("keydown", { code, bubbles: true }));
    if (code === "Space") setTimeout(() => window.dispatchEvent(new KeyboardEvent("keyup", { code, bubbles: true })), 140);
  }
  function action(id) {
    const map = { interact: "KeyE", flashlight: "KeyF", jump: "Space", inventory: "Tab", reload: "KeyR", pause: "Escape" };
    tap(map[id]);
  }
  function releaseAll() {
    for (const code of [...held]) key(code, false);
    stickPointer = lookPointer = null;
    if (thumb) thumb.style.transform = "translate(0,0)";
  }
  function applyConfig() {
    if (!overlay) return;
    overlay.style.setProperty("--tls-size", String(cfg.size));
    overlay.style.setProperty("--tls-opacity", String(cfg.opacity));
    stick.style.left = cfg.layout.move.x + "%"; stick.style.top = cfg.layout.move.y + "%";
    overlay.querySelectorAll(".tls-touch-btn").forEach(b => { const p = cfg.layout[b.dataset.id]; b.style.left = p.x + "%"; b.style.top = p.y + "%"; });
  }
  function buildOverlay() {
    if (overlay) return;
    overlay = document.createElement("div"); overlay.className = "tls-touch-layer";
    lookZone = document.createElement("div"); lookZone.className = "tls-touch-look"; overlay.append(lookZone);
    stick = document.createElement("div"); stick.className = "tls-touch-stick"; stick.setAttribute("aria-label", "Movement joystick");
    thumb = document.createElement("div"); thumb.className = "tls-touch-thumb"; stick.append(thumb); overlay.append(stick);
    stick.addEventListener("pointerdown", e => {
      e.preventDefault(); e.stopPropagation(); if (stickPointer !== null) return;
      stickPointer = e.pointerId; try { stick.setPointerCapture(e.pointerId); } catch {}
      const r = stick.getBoundingClientRect(); joyCenter = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; moveJoy(e.clientX, e.clientY);
    });
    stick.addEventListener("pointermove", e => { if (e.pointerId === stickPointer) { e.preventDefault(); moveJoy(e.clientX, e.clientY); } });
    const stopJoy = e => { if (e.pointerId !== stickPointer) return; stickPointer = null; thumb.style.transform = "translate(0,0)"; ["KeyW","KeyA","KeyS","KeyD"].forEach(k => key(k,false)); };
    stick.addEventListener("pointerup", stopJoy); stick.addEventListener("pointercancel", stopJoy); stick.addEventListener("lostpointercapture", stopJoy);
    lookZone.addEventListener("pointerdown", e => {
      e.preventDefault(); if (lookPointer !== null) return; lookPointer = e.pointerId; lookLast = { x:e.clientX,y:e.clientY }; try { lookZone.setPointerCapture(e.pointerId); } catch {}
    });
    lookZone.addEventListener("pointermove", e => {
      if (e.pointerId !== lookPointer) return; e.preventDefault();
      const dx=e.clientX-lookLast.x,dy=e.clientY-lookLast.y; lookLast={x:e.clientX,y:e.clientY};
      gameRoot.dispatchEvent(new CustomEvent("tls-touch-look",{detail:{dx,dy}}));
    });
    const stopLook = e => { if(e.pointerId===lookPointer) lookPointer=null; };
    lookZone.addEventListener("pointerup",stopLook);lookZone.addEventListener("pointercancel",stopLook);lookZone.addEventListener("lostpointercapture",stopLook);
    for (const id of Object.keys(labels)) {
      const b = document.createElement("button"); b.type="button"; b.className="tls-touch-btn"; b.textContent=labels[id]; b.dataset.id=id; b.setAttribute("aria-label",labels[id]); overlay.append(b);
      if (id === "sprint" || id === "crouch") {
        const code=id==="sprint"?"ShiftLeft":"KeyC";
        b.addEventListener("pointerdown",e=>{e.preventDefault();e.stopPropagation();b.classList.add("pressed");try{b.setPointerCapture(e.pointerId)}catch{}key(code,true)});
        const rel=e=>{e.preventDefault();b.classList.remove("pressed");key(code,false)};b.addEventListener("pointerup",rel);b.addEventListener("pointercancel",rel);
      } else {
        b.addEventListener("pointerdown",e=>{e.preventDefault();e.stopPropagation();b.classList.add("pressed");try{b.setPointerCapture(e.pointerId)}catch{}action(id)});
        const rel=e=>{e.preventDefault();b.classList.remove("pressed")};b.addEventListener("pointerup",rel);b.addEventListener("pointercancel",rel);
      }
    }
    gameRoot.append(overlay); applyConfig();
  }
  function moveJoy(x,y) {
    let dx=x-joyCenter.x,dy=y-joyCenter.y;const max=48*cfg.size,d=Math.hypot(dx,dy);if(d>max){dx*=max/d;dy*=max/d;}
    thumb.style.transform=`translate(${dx}px,${dy}px)`;const nx=dx/max,ny=dy/max,dead=.22;
    key("KeyW",ny< -dead);key("KeyS",ny>dead);key("KeyA",nx< -dead);key("KeyD",nx>dead);
  }
  function activeGameplay() {
    const hud=gameRoot && gameRoot.querySelector(".hud");
    const modal=gameRoot && gameRoot.querySelector(".modal");
    return !!(hud && !hud.classList.contains("hidden") && modal && modal.classList.contains("hidden"));
  }
  function sync() {
    if (!overlay) return;
    const show=cfg.enabled && activeGameplay() && !editor;
    overlay.classList.toggle("hidden",!show);
    if(!show) releaseAll();
  }
  function ensureTouchSettings() {
    const panel=gameRoot && gameRoot.querySelector(".panel.settings");
    if(!panel || panel.dataset.touchSettingsAdded) return;
    panel.dataset.touchSettingsAdded="1";
    const group=document.createElement("div");group.className="tls-touch-settings";
    group.innerHTML=`<div class="tls-row"><span>Enable mobile touch controls</span><input type="checkbox" class="tls-enable"></div><div class="tls-row"><span>Touch controls</span><button type="button" class="tls-customize">Customize buttons</button></div><p style="font-size:11px;color:#8f9d95;margin:6px 0 0">Virtual joystick, swipe-to-look and movable action buttons for phones/tablets.</p>`;
    const check=group.querySelector(".tls-enable");check.checked=cfg.enabled;check.addEventListener("change",()=>{cfg.enabled=check.checked;save();sync();});
    group.querySelector(".tls-customize").addEventListener("click",openEditor);
    const h=panel.querySelector("h2");if(h&&h.nextSibling)panel.insertBefore(group,h.nextSibling);else panel.prepend(group);
  }
  function openEditor() {
    if(editor)editor.remove();
    editor=document.createElement("div");editor.className="tls-touch-editor";
    const panel=document.createElement("div");panel.className="tls-touch-editor-panel";
    panel.innerHTML=`<h2>CUSTOMIZE TOUCH BUTTONS</h2><p>Drag each button to move it. Your layout is saved on this device.</p><div class="tls-touch-stage"><div style="position:absolute;left:42%;right:0;top:18%;bottom:0;border:1px dashed #aabbaa22;display:grid;place-items:center;color:#c5d2c533;font-size:10px;letter-spacing:.12em;pointer-events:none">SWIPE AREA · LOOK AROUND</div></div><label>Button size <input class="tls-size" type="range" min=".72" max="1.35" step=".05"></label><label>Button opacity <input class="tls-opacity" type="range" min=".35" max="1" step=".05"></label><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="tls-reset" type="button">Reset layout</button><button class="tls-close" type="button">Back to settings</button></div>`;
    editor.append(panel);gameRoot.append(editor);
    const stage=panel.querySelector(".tls-touch-stage");
    const names={move:"MOVE",interact:"USE",flashlight:"LIGHT",crouch:"CROUCH",sprint:"RUN",jump:"JUMP",inventory:"BAG",reload:"RELOAD",pause:"Ⅱ"};
    const items={};
    function applyStage(){stage.style.setProperty("--tls-size",cfg.size);stage.style.setProperty("--tls-opacity",cfg.opacity);for(const id of Object.keys(names)){const p=cfg.layout[id];items[id].style.left=p.x+"%";items[id].style.top=p.y+"%";}}
    for(const id of Object.keys(names)){
      const el=document.createElement("div");el.className=id==="move"?"tls-touch-preview-stick":"tls-touch-preview-btn";el.textContent=names[id];stage.append(el);items[id]=el;
      let drag=false;el.addEventListener("pointerdown",e=>{e.preventDefault();drag=true;try{el.setPointerCapture(e.pointerId)}catch{}});
      el.addEventListener("pointermove",e=>{if(!drag)return;const r=stage.getBoundingClientRect();cfg.layout[id]={x:clamp((e.clientX-r.left)/r.width*100,3,97),y:clamp((e.clientY-r.top)/r.height*100,5,95)};applyStage();save();});
      const stop=()=>drag=false;el.addEventListener("pointerup",stop);el.addEventListener("pointercancel",stop);el.addEventListener("lostpointercapture",stop);
    }
    const size=panel.querySelector(".tls-size"),opacity=panel.querySelector(".tls-opacity");size.value=cfg.size;opacity.value=cfg.opacity;
    size.addEventListener("input",()=>{cfg.size=+size.value;applyStage();save();});
    opacity.addEventListener("input",()=>{cfg.opacity=+opacity.value;applyStage();save();});
    panel.querySelector(".tls-reset").addEventListener("click",()=>{const enabled=cfg.enabled;cfg=structuredClone(defaults);cfg.enabled=enabled;save();size.value=cfg.size;opacity.value=cfg.opacity;applyStage();});
    panel.querySelector(".tls-close").addEventListener("click",()=>{editor.remove();editor=null;sync();});
    applyStage();sync();
  }
  function boot() {
    gameRoot=document.getElementById("game");if(!gameRoot)return false;
    canvas=gameRoot.querySelector("canvas.view");if(!canvas)return false;
    // Avoid requesting mouse pointer-lock on touch devices; swipe look is bridged below.
    if (navigator.maxTouchPoints > 0 || "ontouchstart" in window) {
      try { canvas.requestPointerLock = () => Promise.resolve(); } catch {}
    }
    css();buildOverlay();
    // Desktop source uses pointer lock for mouse look. Mobile touch uses the native touch-look callback in the source build.
    // The prebuilt distribution already has mouse-look bound to pointerLockElement, so emulate it only during a right-side swipe.
    const desc=Object.getOwnPropertyDescriptor(Document.prototype,"pointerLockElement");
    if(desc && desc.get){try{Object.defineProperty(document,"pointerLockElement",{configurable:true,get(){return lookPointer!==null?canvas:desc.get.call(document);}});}catch{}}
    gameRoot.addEventListener("tls-touch-look",e=>{
      const detail=e.detail||{};
      if(lookPointer===null)return;
      const mv=new MouseEvent("mousemove",{bubbles:true,movementX:detail.dx||0,movementY:detail.dy||0});
      canvas.dispatchEvent(mv);
    });
    const observer=new MutationObserver(()=>{ensureTouchSettings();sync();});
    observer.observe(gameRoot,{subtree:true,childList:true,attributes:true,attributeFilter:["class"]});
    ensureTouchSettings();sync();
    return true;
  }
  css();
  const wait=setInterval(()=>{if(boot())clearInterval(wait);},300);
})();
