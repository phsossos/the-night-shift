import { button, el, UI } from "../ui/UI";

/** Four-digit entry used by the deep-lab door and the processor console. */
export function codePuzzle(ui: UI, title: string, hint: string, code: string, o: { beep(f: number): void; ok(): void; fail(): void; close(): void }) {
  let entry = "", tries = 0, lockedUntil = 0;
  const panel = el("div", "panel keypad");
  const screen = el("div", "lcd", "_ _ _ _");
  const msg = el("p", "dim", hint);
  const show = () => (screen.textContent = [0, 1, 2, 3].map((i) => entry[i] ?? "_").join(" "));
  const press = (k: string) => {
    if (performance.now() < lockedUntil) return;
    if (k === "C") entry = "";
    else if (entry.length < 4) entry += k;
    o.beep(600 + +k * 60 || 400);
    show();
    if (entry.length === 4) {
      if (entry === code) return o.ok();
      o.fail();
      entry = "";
      // a short lockout after three misses: never a permanent lock
      if (++tries % 3 === 0) {
        lockedUntil = performance.now() + 5000;
        msg.textContent = "TOO MANY ATTEMPTS — keypad resets in 5 seconds.";
      } else msg.textContent = "ACCESS DENIED. " + hint;
      setTimeout(show, 250);
    }
  };
  const grid = el("div", "keys");
  for (const k of ["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0"]) grid.append(button(k, () => press(k), "key"));
  panel.append(el("h2", "", title), screen, grid, msg, button("Step back [Esc]", o.close, "btn small"));
  ui.open("dim-bg", panel);
  return press;
}

export function generatorPuzzle(ui: UI, o: { valve(): void; ok(): void; fail(): void; close(): void }) {
  const order = ["FUEL", "COOLANT", "IGNITION"];
  let step = 0;
  const panel = el("div", "panel");
  const msg = el("p", "dim", "A plate above the switches has the start order.");
  const row = el("div", "switches");
  const btns: HTMLElement[] = [];
  for (const name of ["IGNITION", "FUEL", "COOLANT"]) {
    const b = button(name, () => {
      if (name === order[step]) {
        step++;
        b.classList.add("lit");
        o.valve();
        msg.textContent = `${name} engaged.`;
        if (step === 3) o.ok();
      } else {
        step = 0;
        btns.forEach((x) => x.classList.remove("lit"));
        msg.textContent = "The manifold vents with a shriek. Sequence reset.";
        o.fail();
      }
    }, "switch");
    btns.push(b);
    row.append(b);
  }
  panel.append(el("h2", "", "AUXILIARY GENERATOR"), el("p", "", "FUEL → COOLANT → IGNITION"), row, msg, button("Step back [Esc]", o.close, "btn small"));
  ui.open("dim-bg", panel);
}

export function cameraPuzzle(ui: UI, feeds: { label: string; canvas: HTMLCanvasElement }[], routes: string[], released: boolean, o: { choose(i: number): void; close(): void }) {
  const panel = el("div", "panel cams");
  const grid = el("div", "cam-grid");
  for (const f of feeds) {
    const c = el("figure");
    c.append(f.canvas, el("figcaption", "", f.label + " ● REC"));
    grid.append(c);
  }
  panel.append(el("h2", "", "SECURITY — LIVE FEEDS"), grid);
  if (!released) {
    panel.append(el("p", "", "Releasing a shutter will sound it open. Release the route the intruder is <b>not</b> watching."));
    const row = el("div", "switches");
    routes.forEach((r, i) => row.append(button("RELEASE " + r, () => o.choose(i), "btn small")));
    panel.append(row);
  } else panel.append(el("p", "dim", "Shutters released. It is moving between the north wing and the corridor. Stay out of its sight."));
  panel.append(button("Step back [Esc]", o.close, "btn small"));
  ui.open("dim-bg", panel);
}
