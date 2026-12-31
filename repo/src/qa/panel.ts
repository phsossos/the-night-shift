/** Secret Settings: access code, then the QA test panel. Loaded on demand. */
import "./qa.css";
import { SaveManager } from "../save/SaveManager";
import { Store } from "../chapter2/save";
import { Store3 } from "../chapter3/save";
import { ENDING_IDS, KILLER_CLUES, MISSIONS as MISSIONS2, SECRETS } from "../chapter2/story";
import { S as STRINGS2, tr } from "../chapter2/strings";
import { OBJECTIVES, newData as newData3, type Ch3Data } from "../chapter3/story";
import { BARKS, SCENES } from "../chapter3/script";
import { newGameData, type GameData, type Language } from "../game/GameState";
import { newData as newData2, type Ch2Data } from "../chapter2/story";
import {
  CH1_FLAGS, CH1_ITEMS, CH1_QUESTS, CH2_EVIDENCE, CH2_FLAGS, CH2_ITEMS, CH2_WEAPONS, CH3_FLAGS, CH3_ITEMS, SCENARIOS, type Group, type Scenario,
} from "./catalog";
import { cheats, getHost, requestLaunch } from "./host";
import { gameStorage, qaActive, qaSession } from "./storage";

type Chapter = 1 | 2 | 3;
type TabId = "a" | "b" | "c" | "d" | "e" | "f";
type Child = Node | string | null | undefined | false;

function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, ...children: Child[]) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const c of children) if (c) e.append(c);
  return e;
}

const CODE = "1836";
let unlocked = false;
let lastScenario: Scenario | null = null;
let open: HTMLElement | null = null;
let fpsBox: HTMLElement | null = null;
let fpsRaf = 0;
const fxOff = new Set<string>();

const lang = (): Language => getHost()?.language() ?? SaveManager.loadSettings().language;
const L = (vi: string, en: string) => (lang() === "vi" ? vi : en);

function toggleFps(on: boolean) {
  cancelAnimationFrame(fpsRaf);
  fpsBox?.remove();
  fpsBox = null;
  if (!on) return;
  const box = (fpsBox = h("div", "qa-fps"));
  document.body.append(box);
  let frames = 0, since = performance.now();
  const tick = (now: number) => {
    fpsRaf = requestAnimationFrame(tick);
    frames++;
    if (now - since < 500) return;
    const fps = Math.round((frames * 1000) / (now - since));
    box.textContent = [`${fps} FPS`, ...(getHost()?.info() ?? []).map(([k, v]) => `${k}: ${v}`)].join("\n");
    frames = 0;
    since = now;
  };
  fpsRaf = requestAnimationFrame(tick);
}

export function closeQaPanel() {
  open?.remove();
  open = null;
  removeEventListener("keydown", swallowKeys, true);
}
/** the game listens on window: keys typed into the panel must not reach it */
function swallowKeys(e: KeyboardEvent) {
  e.stopPropagation();
  if (e.key === "Escape") closeQaPanel();
}

export function openQaPanel() {
  closeQaPanel();
  if (document.pointerLockElement) document.exitPointerLock();
  addEventListener("keydown", swallowKeys, true);
  const root = (open = h("div", "qa-root"));
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", "Secret settings");
  document.body.append(root);
  if (unlocked) return dashboard(root);

  const input = h("input", "qa-input");
  Object.assign(input, { type: "password", inputMode: "numeric", maxLength: 4, placeholder: L("Mật mã 4 số", "4-digit password"), autocomplete: "off" });
  input.setAttribute("aria-label", "Access code");
  const status = h("p", "qa-status bad");
  status.setAttribute("aria-live", "polite");
  const submit = () => {
    if (input.value === CODE) {
      unlocked = true;
      root.replaceChildren();
      dashboard(root);
    } else {
      status.textContent = L("Sai mật khẩu.", "Incorrect password.");
      input.value = "";
      input.focus();
    }
  };
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") submit(); });
  // the capture-phase key guard stops propagation before the target, so Enter is handled by the form
  const form = h("form", "qa-box qa-gate", h("h2", "", "SECRET SETTINGS"), h("p", "qa-dim", L("Công cụ dành cho kiểm thử. Nhập mật mã để tiếp tục.", "Developer test controls. Enter the access code.")), input,
    h("button", "qa-btn primary", L("MỞ KHÓA", "UNLOCK")), status, button(L("Quay lại", "Back"), closeQaPanel));
  form.onsubmit = (e) => { e.preventDefault(); submit(); };
  root.append(form);
  input.focus();
}

function button(text: string, fn: () => void, cls = "") {
  const b = h("button", "qa-btn " + cls, text);
  b.type = "button";
  b.onclick = fn;
  return b;
}
/** destructive actions take two presses */
function confirmButton(text: string, fn: () => void) {
  let armed = 0;
  const b = button(text, () => {
    if (performance.now() - armed < 4000 && armed) { armed = 0; b.textContent = text; return fn(); }
    armed = performance.now();
    b.textContent = L("Bấm lần nữa để xác nhận", "Press again to confirm");
    setTimeout(() => { b.textContent = text; armed = 0; }, 4000);
  }, "danger");
  return b;
}
function check(text: string, value: boolean, fn: (v: boolean) => void, disabled = false, id = "") {
  const i = h("input", "");
  i.type = "checkbox";
  i.checked = value;
  i.disabled = disabled;
  if (id) i.id = id;
  i.onchange = () => fn(i.checked);
  return h("label", "qa-check", i, h("span", "", text));
}

function dashboard(root: HTMLElement) {
  let tab: TabId = "a";
  let chapter: Chapter = getHost()?.chapter ?? 2;
  let search = "";
  let draft: { chapter: Chapter; data: GameData | Ch2Data | Ch3Data } | null = null;

  const status = h("p", "qa-status");
  status.setAttribute("aria-live", "polite");
  const say = (msg: string, ok = true) => {
    status.textContent = (ok ? "✓ " : "✕ ") + msg;
    status.className = "qa-status " + (ok ? "good" : "bad");
  };
  const badge = h("span", "qa-badge");
  const body = h("div", "qa-body");
  const nav = h("div", "qa-tabs");
  nav.setAttribute("role", "tablist");

  /** every change to game state happens inside a test session, never on the player's save or a shared room */
  const ensureSession = () => {
    if (getHost()?.inRoom()) {
      say(L("Đang trong phòng co-op: hãy rời phòng trước khi dùng công cụ test.", "You are in a co-op room: leave it before using test tools."), false);
      return false;
    }
    if (!qaActive()) {
      try { qaSession.start("copy"); } catch { say(L("Trình duyệt chặn bộ nhớ lưu.", "Browser storage is unavailable."), false); return false; }
      say(L("Đã tạo phiên test riêng (bản sao save của bạn).", "Test session created (a copy of your save)."));
    }
    paintBadge();
    return true;
  };
  const paintBadge = () => {
    badge.textContent = qaActive() ? L("PHIÊN TEST — save chính được giữ nguyên", "TEST SESSION — your save is untouched") : L("SAVE CHÍNH", "MAIN SAVE");
    badge.classList.toggle("on", qaActive());
  };

  const launch = (s: Scenario) => {
    if (!ensureSession()) return;
    lastScenario = s;
    closeQaPanel();
    requestLaunch(s);
  };

  const chapterPicker = () => h("div", "qa-row", ...([1, 2, 3] as const).map((n) => {
    const b = button(`${L("Chương", "Chapter")} ${n}`, () => { chapter = n; render(); }, "seg");
    b.setAttribute("aria-pressed", String(n === chapter));
    return b;
  }));

  const scenarioLabel = (s: Scenario) => {
    if (s.chapter === 3 && s.group === "cinematic") {
      const id = s.id.slice("c3_cine_".length), line = SCENES[id]?.lines[0];
      return `${id} — “${(line ? (lang() === "vi" ? line.vi : line.en) : "").slice(0, 48)}…”`;
    }
    return s.label[lang() === "vi" ? 0 : 1];
  };

  const list = (groups: Group[], only: Chapter | null) => {
    const wrap = h("div", "qa-list");
    const items = SCENARIOS.filter((s) => groups.includes(s.group) && (!only || s.chapter === only));
    for (const s of items) {
      const row = h("div", "qa-item", h("div", "", h("b", "", (only ? "" : `C${s.chapter} · `) + scenarioLabel(s)), s.note && h("small", "", s.note[lang() === "vi" ? 0 : 1])),
        button(s.group === "checkpoint" ? L("Tải", "Load") : L("Chạy", "Run"), () => launch(s), "primary"));
      row.dataset.scenario = s.id;
      row.hidden = !row.textContent!.toLowerCase().includes(search);
      wrap.append(row);
    }
    if (!items.length) wrap.append(h("p", "qa-dim", L("Không có mục nào.", "Nothing here.")));
    return wrap;
  };
  const searchBox = () => {
    const i = h("input", "qa-input wide");
    Object.assign(i, { type: "search", placeholder: L("Tìm checkpoint / cảnh…", "Search checkpoints / scenes…"), value: search });
    i.setAttribute("aria-label", "Search");
    i.oninput = () => {
      search = i.value.trim().toLowerCase();
      for (const row of body.querySelectorAll<HTMLElement>(".qa-item")) row.hidden = !row.textContent!.toLowerCase().includes(search);
    };
    return i;
  };

  const storedData = (n: Chapter): GameData | Ch2Data | Ch3Data | null => (n === 1 ? SaveManager.loadGame() : n === 2 ? Store.load() : Store3.load());
  const currentData = (n: Chapter): GameData | Ch2Data | Ch3Data => {
    const host = getHost();
    const live = host?.chapter === n ? host.data() : null;
    return structuredClone((live as GameData | null) ?? storedData(n) ?? (n === 1 ? newGameData() : n === 2 ? newData2() : newData3()));
  };
  const resume = (n: Chapter, data: GameData | Ch2Data | Ch3Data): Scenario => {
    const copy = () => structuredClone(data);
    const base = { id: "qa_custom", group: "checkpoint" as const, label: ["Trạng thái test", "Test state"] as [string, string] };
    if (n === 1) return { ...base, chapter: 1, data: copy as () => GameData };
    if (n === 2) return { ...base, chapter: 2, data: copy as () => Ch2Data };
    return { ...base, chapter: 3, data: copy as () => Ch3Data };
  };

  // ------------------------------------------------------------ A
  const tabChapters = () => {
    body.append(chapterPicker(), h("div", "qa-row",
      button(L("Chơi lại từ checkpoint đã lưu", "Reload saved checkpoint"), () => {
        const d = storedData(chapter);
        if (!d) return say(L("Chương này chưa có checkpoint.", "This chapter has no checkpoint yet."), false);
        launch(resume(chapter, d));
      }),
      confirmButton(L("Reset tiến trình chương (test)", "Reset chapter progress (test)"), () => {
        if (!ensureSession()) return;
        if (chapter === 1) SaveManager.clearGame();
        else if (chapter === 2) Store.clear();
        else Store3.clear();
        draft = null;
        say(L("Đã xoá tiến trình test của chương.", "Test progress for this chapter cleared."));
      })),
      searchBox(), list(["checkpoint"], chapter));
  };

  // ------------------------------------------------------------ B
  const tabEndings = () => {
    const found = [...SaveManager.endings(), ...Store.endings()];
    body.append(h("p", "qa-dim", L("Mỗi nút chỉ chuẩn bị dữ liệu test; điều kiện ending thật quyết định kết quả.", "Each button only prepares test data; the real ending rules decide the outcome.")),
      h("p", "qa-dim", L("Đã mở khóa: ", "Unlocked: ") + (found.join(", ") || "—") + (Store3.completed() ? " · Ch3 ✓" : "")),
      chapterPicker(), searchBox(), list(["ending"], chapter));
  };

  // ------------------------------------------------------------ C
  const tabFlags = () => {
    if (draft?.chapter !== chapter) draft = { chapter, data: currentData(chapter) };
    const d = draft.data;
    const d2 = d as Ch2Data, d3 = d as Ch3Data;
    const section = (title: string, ...kids: Child[]) => body.append(h("details", "qa-section", h("summary", "", title), h("div", "qa-grid", ...kids)));
    const listToggle = (arr: () => string[], set: (v: string[]) => void, ids: readonly string[], name: (id: string) => string) =>
      ids.map((id) => check(name(id), arr().includes(id), (on) => set(on ? [...new Set([...arr(), id])] : arr().filter((x) => x !== id))));

    body.append(chapterPicker(), h("p", "qa-dim", L("Sửa bản nháp rồi bấm “Áp dụng” để tải lại chương trong phiên test.", "Edit the draft, then press Apply to reload the chapter in the test session.")),
      h("div", "qa-row",
        button(L("Áp dụng và tải lại", "Apply & reload"), () => launch(resume(chapter, draft!.data)), "primary"),
        button(L("Đọc lại trạng thái hiện tại", "Re-read current state"), () => { draft = null; render(); }),
        confirmButton(L("Khôi phục trạng thái test mặc định", "Restore default test state"), () => {
          if (!qaActive()) return say(L("Chưa có phiên test.", "There is no test session."), false);
          qaSession.reset();
          draft = { chapter, data: structuredClone(storedData(chapter) ?? (chapter === 1 ? newGameData() : chapter === 2 ? newData2() : newData3())) };
          render();
          say(L("Đã khôi phục. Bấm “Áp dụng” để tải lại.", "Restored. Press Apply to reload."));
        })));

    const quests: { id: string; name: string; done: boolean; set(on: boolean): void }[] =
      chapter === 1 ? CH1_QUESTS.map((q) => ({ id: q.id, name: q.title, done: q.flags.every((f) => d.flags[f]), set: (on) => q.flags.forEach((f) => (on ? (d.flags[f] = true) : delete d.flags[f])) }))
      : chapter === 3 ? OBJECTIVES.map((o) => ({ id: o.id, name: o.text[lang() === "vi" ? 0 : 1], done: !!d.flags[o.done], set: (on) => (on ? (d.flags[o.done] = true) : delete d.flags[o.done]) }))
      : MISSIONS2.filter((m) => m.id !== "m13").map((m) => ({ id: m.id, name: tr(m.id, lang()), done: m.done(d2).every(Boolean), set: (on) => setMission2(d2, m.id, on) }));
    section(L("Nhiệm vụ", "Quests"), ...quests.map((q) => check(q.name, q.done, (on) => { q.set(on); })));

    if (chapter === 1) {
      const d1 = d as GameData;
      section(L("Vật phẩm (give / remove)", "Items (give / remove)"), ...listToggle(() => d1.inv, (v) => (d1.inv = v), CH1_ITEMS, (id) => id));
    } else if (chapter === 2) {
      section(L("Vật phẩm (give / remove)", "Items (give / remove)"), ...listToggle(() => d2.inv, (v) => (d2.inv = v), CH2_ITEMS, (id) => tr(id === "torch" ? "torchItem" : "camItem", lang())),
        ...CH2_WEAPONS.map((w) => check(w, d2.weapon === w, (on) => { d2.weapon = on ? w : null; d2.weaponUses = on ? 4 : 0; render(); })));
      section(L("Bằng chứng", "Evidence"), ...listToggle(() => d2.evidence, (v) => (d2.evidence = v), CH2_EVIDENCE, (id) => tr(id, lang())));
      section(L("Manh mối và bí mật", "Clues & secrets"), ...listToggle(() => d2.clues, (v) => (d2.clues = v), KILLER_CLUES, (id) => id), ...listToggle(() => d2.secrets, (v) => (d2.secrets = v), SECRETS, (id) => id));
      const strikes = h("select", "qa-input");
      for (const [v, t] of [[0, L("Chưa đánh hắn (có thể tin)", "Never struck him (can trust)")], [1, L("Một lần đánh", "Struck once")], [2, L("Mất lòng tin", "Trust lost")]] as const) strikes.add(new Option(t, String(v)));
      strikes.value = String(Math.min(2, d2.strikes));
      strikes.onchange = () => (d2.strikes = +strikes.value);
      section(L("Quan hệ với An · đồng hồ", "Relationship with An · clock"), h("label", "qa-check", h("span", "", L("Lòng tin", "Trust")), strikes),
        check(L("Đã quá hạn cứu hộ (30 phút)", "Past the rescue deadline (30 min)"), d2.elapsed > 1800, (on) => (d2.elapsed = on ? 1900 : 300)));
    } else {
      section(L("Vật phẩm (give / remove)", "Items (give / remove)"), ...listToggle(() => d3.inv, (v) => (d3.inv = v), CH3_ITEMS, (id) => id));
      section(L("NPC và quan hệ", "NPCs & relationship"),
        check(L("Linh đã được cứu (đi cùng)", "Linh rescued (with you)"), !!d.flags.linh_freed, (on) => (d.flags.linh_freed = on)),
        check(L("Đã thoát, An ở lại", "Escaped, An stayed behind"), !!d.flags.escaped, (on) => (d.flags.escaped = on)));
    }
    const flagIds = [...new Set([...(chapter === 1 ? CH1_FLAGS : chapter === 2 ? CH2_FLAGS : CH3_FLAGS), ...Object.keys(d.flags)])].filter((f) => !f.startsWith("__")).sort();
    section(L("Story flags (lựa chọn, sự kiện)", "Story flags (choices, events)"), ...flagIds.map((f) => check(f, !!d.flags[f], (on) => { if (on) d.flags[f] = true; else delete d.flags[f]; })));

    const unlock = (on: boolean, key: string, id: string) => {
      if (!ensureSession()) return;
      const have = new Set<string>(key === "tls.endings" ? SaveManager.endings() : Store.endings());
      if (on) have.add(id); else have.delete(id);
      storageSet(key, [...have]);
    };
    section(L("Ending đã mở khóa · Mở chương", "Unlocked endings · Chapter unlock"),
      ...["good", "bad"].map((id) => check("Ch1 " + id, SaveManager.endings().includes(id), (on) => unlock(on, "tls.endings", id))),
      ...ENDING_IDS.map((id) => check("Ch2 " + id, Store.endings().includes(id), (on) => unlock(on, "tls.ch2.endings", id))),
      button(L("Mở khóa Chương 3 (cả 3 mở đầu)", "Unlock Chapter 3 (all 3 openings)"), () => {
        if (!ensureSession()) return;
        storageSet("tls.ch2.endings", [...new Set([...Store.endings(), "normal", "simp", "true"])]);
        render();
        say(L("Đã mở Chương 3 trong phiên test.", "Chapter 3 unlocked in the test session."));
      }));
  };

  // ------------------------------------------------------------ D
  const tabCinema = () => {
    const select = h("select", "qa-input");
    select.add(new Option("Tiếng Việt", "vi"));
    select.add(new Option("English", "en"));
    select.value = lang();
    select.onchange = () => {
      if (!ensureSession()) return;
      const next = select.value as Language;
      const host = getHost();
      if (host) host.setLanguage(next);
      else SaveManager.saveSettings({ ...SaveManager.loadSettings(), language: next });
      render();
    };
    body.append(chapterPicker(), h("div", "qa-row", h("label", "qa-check", h("span", "", L("Ngôn ngữ khi test", "Test language")), select),
      button(L("Bỏ qua cảnh đang phát", "Skip current cinematic"), () => {
        if (!getHost()?.tool("skip")) return say(L("Không có cảnh nào đang phát.", "No cinematic is playing."), false);
        closeQaPanel();
      }),
      button(L("Chạy lại cảnh vừa test", "Restart last cinematic"), () => (lastScenario ? launch(lastScenario) : say(L("Chưa chạy cảnh nào.", "Nothing has been run yet."), false)))),
      searchBox(), h("h3", "", "Cinematics"), list(["cinematic"], chapter), h("h3", "", L("Lựa chọn", "Choices")), list(["choice"], chapter), h("h3", "", L("Hội thoại", "Dialogue")));

    const lines: [string, string][] =
      chapter === 2 ? Object.entries(STRINGS2 as Record<string, [string, string]>).filter(([, v]) => /^[A-Z][A-Z ]+:/.test(v[0])).map(([k, v]) => [k, v[lang() === "vi" ? 1 : 0]])
      : chapter === 3 ? Object.entries(BARKS).map(([k, b]) => [k, `${b[0]}: ${lang() === "vi" ? b[1] : b[2]}`])
      : [["tape1", "Audio log — Dr. Vale"], ["tape2", "Audio log — Dr. Marsh"]];
    const wrap = h("div", "qa-list");
    for (const [key, text] of lines) {
      const row = h("div", "qa-item", h("div", "", h("small", "", key), h("span", "", text)), button("▶", () => {
        const host = getHost();
        if (host?.chapter !== chapter || !host.say) return say(L(`Hãy tải một checkpoint Chương ${chapter} trước.`, `Load a Chapter ${chapter} checkpoint first.`), false);
        closeQaPanel();
        host.say(key);
      }));
      row.hidden = !row.textContent!.toLowerCase().includes(search);
      wrap.append(row);
    }
    body.append(wrap);
    if (chapter === 3) for (const [id, scene] of Object.entries(SCENES))
      body.append(h("details", "qa-section", h("summary", "", `${id} (${scene.lines.length})`), ...scene.lines.map((l) => h("p", "qa-dim", `${l.who}: ${lang() === "vi" ? l.vi : l.en}`))));
  };

  // ------------------------------------------------------------ E
  const tabPlay = () => {
    const host = getHost();
    if (!host) return void body.append(h("p", "qa-dim", L("Hãy vào một chương trước (tab A).", "Enter a chapter first (tab A).")));
    if (host.entity) {
      const e = host.entity;
      body.append(check("Disable regular entity spawning", e.disabled(), (v) => e.set(v), !e.canControl(), "disable-entity-spawning"),
        h("p", "qa-dim", L("Tắt quái tuần tra thường để test đường đi; cảnh kịch bản vẫn chạy.", "Stops normal encounters and patrols; scripted cinematic appearances stay.")));
      if (!e.canControl()) body.append(h("p", "qa-status bad", "Only the room's current host can change this in multiplayer."));
    }
    if (host.inRoom()) return void body.append(h("p", "qa-status bad", L("Đang trong phòng co-op: các công cụ khác bị khóa để không ảnh hưởng người chơi khác.", "In a co-op room: the other tools are locked so no other player is affected.")));
    const tool = (name: string, vi: string, en: string) => button(L(vi, en), () => {
      if (!ensureSession()) return;
      if (host.tool(name)) say(L(vi, en));
      else say(L("Chương này không có chức năng đó ở trạng thái hiện tại.", "Not available in this chapter or state."), false);
    });
    body.append(
      check(L("Bất tử", "Invincible"), cheats.god, (v) => { if (ensureSession()) cheats.god = v; }),
      check(L("Stamina vô hạn", "Infinite stamina"), cheats.stamina, (v) => { if (ensureSession()) cheats.stamina = v; }),
      h("div", "qa-row", tool("heal", "Hồi phục HP", "Restore HP"), tool("hurt", "Trạng thái bị thương", "Injured state"), tool("critical", "Nguy kịch", "Critical"), tool("die", "Test chết / respawn", "Test death / respawn")),
      h("div", "qa-row", tool("torch", "Đưa / thu đèn pin", "Give / take torch"), tool("battery", "Đầy pin", "Full battery"), tool("lowBattery", "Pin yếu", "Low battery"), tool("reset", "Reset vị trí & trạng thái", "Reset position & state")),
      h("h3", "", L("Hiệu ứng hình ảnh", "Visual effects")),
      h("div", "qa-row", ...(["bloom", "fog", "overlay"] as const).map((n) => check(n, !fxOff.has(n), (on) => {
        if (!ensureSession()) return;
        if (on) fxOff.delete(n); else fxOff.add(n);
        host.fx(n, on);
      }))),
      check(L("Hiện FPS và thông tin debug", "Show FPS & debug info"), !!fpsBox, toggleFps),
      h("p", "qa-dim qa-info", host.info().map(([k, v]) => `${k}: ${v}`).join(" · ")),
      h("h3", "", L("Dịch chuyển", "Teleport")),
      h("div", "qa-row", ...host.waypoints().map((w) => button(w.id, () => {
        if (!ensureSession()) return;
        closeQaPanel();
        w.go();
      }))));
  };

  // ------------------------------------------------------------ F
  const tabSave = () => {
    const out = h("pre", "qa-pre", qaSession.export());
    const create = (seed: "copy" | "empty") => {
      if (getHost()?.inRoom()) return say(L("Rời phòng co-op trước.", "Leave the co-op room first."), false);
      qaSession.start(seed);
      draft = null;
      render();
      say(seed === "copy" ? L("Đã tạo test save từ save hiện tại.", "Test save created from your progress.") : L("Đã tạo test save trống.", "Empty test save created."));
    };
    body.append(h("p", "qa-dim", L("Test save nằm ở khóa riêng (qa:*). Save chính không bị đọc-ghi khi đang test.", "Test saves live under separate qa:* keys. Your main save is never written while testing.")));
    if (!qaActive()) body.append(h("div", "qa-row", button(L("Tạo test save (bản sao)", "New test save (copy)"), () => create("copy"), "primary"), button(L("Tạo test save trống", "New empty test save"), () => create("empty"))));
    else body.append(h("div", "qa-row",
      confirmButton(L("Reset test save", "Reset test save"), () => { qaSession.reset(); draft = null; render(); say(L("Đã reset test save.", "Test save reset.")); }),
      // ending the session reloads the page, so nothing from the test run can leak into the real save
      confirmButton(L("Xóa test save & khôi phục trạng thái trước khi test", "Delete test save & restore pre-test state"), () => { qaSession.end(); location.reload(); })));
    body.append(h("div", "qa-row",
      button(L("Tải file trạng thái", "Download state"), () => {
        const a = h("a", "");
        a.href = URL.createObjectURL(new Blob([qaSession.export()], { type: "application/json" }));
        a.download = "last-shift-qa-state.json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        say(L("Đã xuất trạng thái.", "State exported."));
      }),
      button(L("Sao chép", "Copy"), () => void navigator.clipboard?.writeText(qaSession.export()).then(() => say(L("Đã sao chép.", "Copied.")), () => say(L("Không sao chép được.", "Copy failed."), false)))), out);
  };

  const TABS: [TabId, string, string, () => void][] = [
    ["a", "Chương", "Chapters", tabChapters], ["b", "Ending", "Endings", tabEndings], ["c", "Cờ & Đồ", "Flags & items", tabFlags],
    ["d", "Cảnh phim", "Cinematics", tabCinema], ["e", "Gameplay", "Gameplay", tabPlay], ["f", "Save", "Save", tabSave],
  ];
  const tabs = TABS.map(([id]) => {
    const b = button("", () => { tab = id; search = ""; status.textContent = ""; body.scrollTop = 0; render(); }, "tab");
    b.dataset.tab = id;
    b.setAttribute("role", "tab");
    nav.append(b);
    return b;
  });
  const render = () => {
    const top = body.scrollTop, openSections = [...body.querySelectorAll("details")].map((d) => d.open);
    TABS.forEach(([id, vi, en], i) => {
      tabs[i].textContent = `${id.toUpperCase()} · ${L(vi, en)}`;
      tabs[i].setAttribute("aria-selected", String(id === tab));
    });
    body.replaceChildren();
    body.dataset.tab = tab;
    paintBadge();
    TABS.find((t) => t[0] === tab)![3]();
    body.querySelectorAll("details").forEach((d, i) => (d.open = openSections[i] ?? false));
    body.scrollTop = top;
  };

  root.append(h("div", "qa-box", h("header", "qa-head", h("h2", "", "SECRET SETTINGS · QA"), badge, button(L("Đóng", "Close"), closeQaPanel, "close")), nav, status, body));
  render();
}

function storageSet(key: "tls.endings" | "tls.ch2.endings" | string, value: string[]) {
  // only reachable after ensureSession(): gameStorage writes go to the qa:* namespace
  gameStorage.setItem(key, JSON.stringify(value));
}

/** mark a Chapter 2 mission done / not done by setting exactly the state its own rule reads */
function setMission2(d: Ch2Data, id: string, on: boolean) {
  const flags: Record<string, string[]> = {
    m1: ["paid", "left_office"], m2: ["packed"], m3: ["read_notice"], m4: ["left_flat"], m5: ["at_lobby", "saw_map"], m6: ["read_guard", "at_f7"],
    m7: ["security_open", "saw_cctv"], m8: ["first_contact"], m10: ["had_weapon"], m11: ["at_parking"], m12: ["relay_on", "transmitted"],
  };
  for (const f of flags[id] ?? []) if (on) d.flags[f] = true; else delete d.flags[f];
  if (id === "m4") d.inv = on ? [...new Set([...d.inv, "camera", "torch"])] : [];
  if (id === "m9") d.evidence = on ? [...new Set([...d.evidence, ...CH2_EVIDENCE.slice(0, 5)])] : [];
  if (id === "m10" && !on) d.weapon = null;
}
