import "./journal.css";
import { buildJournal, findLink, inspectFlag, linkFlag, type Entry, type JournalSource, type Kind, type Lang } from "./model";

const TABS: [Kind, string, string][] = [
  ["evidence", "Bằng chứng", "Evidence"], ["document", "Tài liệu", "Documents"], ["person", "Nhân vật", "People"],
  ["event", "Sự kiện", "Events"], ["question", "Câu hỏi", "Questions"], ["link", "Liên kết", "Connections"],
];

const node = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = "") => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};
const btn = (text: string, fn: () => void, cls = "btn small") => {
  const b = node("button", cls, text);
  b.type = "button";
  b.onclick = fn;
  return b;
};

/** Turn, zoom and flip one object. Flipping it is how the hidden detail is found. */
function inspector(entry: Entry, lang: Lang, onFound: () => void, back: () => void) {
  const L = (vi: string, en: string) => (lang === "vi" ? vi : en);
  const root = node("div", "tlj-inspect");
  const stage = node("div", "tlj-stage");
  const card = node("div", "tlj-card");
  const front = node("div", "tlj-face");
  if (entry.image) {
    const img = node("img");
    img.src = entry.image;
    img.alt = entry.title;
    front.append(img);
  } else front.append(node("strong", "", entry.title), node("p", "", entry.text));
  const rear = node("div", "tlj-face rear", entry.detail ?? "");
  card.append(front, rear);
  stage.append(card);
  let rx = 0, ry = 0, zoom = 1, found = false;
  const status = node("p", "tlj-status", L("Kéo để xoay · cuộn hoặc chụm để phóng to · lật mặt sau để xem kỹ", "Drag to turn · scroll or pinch to zoom · turn it over to look closer"));
  status.setAttribute("aria-live", "polite");
  const draw = () => {
    card.style.transform = `scale(${zoom}) rotateX(${rx}deg) rotateY(${ry}deg)`;
    if (!found && Math.cos((ry * Math.PI) / 180) < -0.6) {
      found = true;
      status.textContent = L("Đã ghi chú một chi tiết mới.", "A new detail has been noted.");
      onFound();
    }
  };
  const scale = (k: number) => { zoom = Math.max(0.7, Math.min(2.4, zoom * k)); draw(); };
  const pointers = new Map<number, [number, number]>();
  stage.onpointerdown = (e) => {
    stage.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
  };
  stage.onpointermove = (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    if (pointers.size === 2) {
      const other = [...pointers.entries()].find(([id]) => id !== e.pointerId)![1];
      const before = Math.hypot(prev[0] - other[0], prev[1] - other[1]);
      if (before > 4) scale(Math.hypot(e.clientX - other[0], e.clientY - other[1]) / before);
    } else {
      ry += (e.clientX - prev[0]) * 0.6;
      rx = Math.max(-35, Math.min(35, rx - (e.clientY - prev[1]) * 0.4));
      draw();
    }
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
  };
  stage.onpointerup = stage.onpointercancel = (e) => void pointers.delete(e.pointerId);
  stage.onwheel = (e) => { e.preventDefault(); scale(e.deltaY < 0 ? 1.1 : 0.9); };
  const bar = node("div", "tlj-tools");
  bar.append(
    btn("−", () => scale(0.85)), btn("+", () => scale(1.18)),
    btn(L("Lật", "Flip"), () => { ry += 180; rx = 0; draw(); }),
    btn(L("Quay lại", "Back"), back),
  );
  root.append(node("h3", "", entry.title), stage, status, bar);
  draw();
  return root;
}

export interface JournalOptions {
  source: JournalSource;
  lang: Lang;
  /** persist a link or an inspection in the chapter's save flags */
  onFlag(flag: string): void;
  close(): void;
  /** extra nodes above the tabs (inventory, hints) */
  header?: Node[];
  cls?: string;
}

export function journalView(o: JournalOptions): HTMLElement {
  const L = (vi: string, en: string) => (o.lang === "vi" ? vi : en);
  const flags = o.source.data.flags;
  const panel = node("div", "panel tlj " + (o.cls ?? ""));
  panel.append(node("h2", "", L("Sổ tay điều tra", "Investigation Journal")), ...(o.header ?? []));
  const nav = node("div", "tlj-tabs");
  nav.setAttribute("role", "tablist");
  const page = node("div", "tlj-page");
  let current: Kind = "evidence";
  let picked: string[] = [];
  let message = "";

  const render = () => {
    const journal = buildJournal(o.source, o.lang);
    page.replaceChildren();
    page.classList.remove("turn");
    void page.offsetWidth;
    page.classList.add("turn");
    for (const b of nav.querySelectorAll("button")) b.setAttribute("aria-selected", String(b.dataset.tab === current));
    if (current === "link") {
      page.append(node("p", "dim", journal.links.length
        ? L("Chọn hai mục bạn cho là có liên quan.", "Pick two entries you think belong together.")
        : L("Chưa đủ manh mối để nối với nhau.", "Not enough to connect yet.")));
      const chips = node("div", "tlj-chips");
      for (const e of journal.entries.filter((e) => e.kind === "evidence" || e.kind === "document")) {
        const chip = btn(e.title, () => {
          picked = picked.includes(e.id) ? picked.filter((x) => x !== e.id) : [...picked, e.id];
          message = "";
          if (picked.length === 2) {
            const link = findLink(journal, picked[0], picked[1]);
            if (link) o.onFlag(linkFlag(link.id));
            message = link ? link.insight : L("Chưa thấy mối liên hệ giữa hai thứ này.", "No connection between these that you can see.");
            picked = [];
          }
          render();
        }, "tlj-chip");
        chip.setAttribute("aria-pressed", String(picked.includes(e.id)));
        chips.append(chip);
      }
      page.append(chips);
      const msg = node("p", "tlj-status", message);
      msg.setAttribute("aria-live", "polite");
      page.append(msg);
      for (const l of journal.links.filter((l) => flags[linkFlag(l.id)])) {
        const title = (id: string) => journal.entries.find((e) => e.id === id)?.title ?? id;
        const art = node("article", "tlj-entry");
        art.append(node("b", "", `${title(l.a)} ↔ ${title(l.b)}`), node("p", "", l.insight));
        page.append(art);
      }
      return;
    }
    const list = journal.entries.filter((e) => e.kind === current);
    if (!list.length) page.append(node("p", "dim", L("Chưa có ghi chép nào.", "Nothing recorded yet.")));
    for (const e of list) {
      const art = node(current === "document" ? "details" : "article", "tlj-entry");
      art.dataset.id = e.id;
      if (current === "document") art.append(node("summary", "", e.title));
      else art.append(node("b", "", e.title));
      if (e.image) {
        const img = node("img");
        img.src = e.image;
        img.alt = e.title;
        art.append(img);
      }
      art.append(node("p", "", e.text));
      if (e.detail && flags[inspectFlag(e.id)]) art.append(node("p", "tlj-note", "✎ " + e.detail));
      if (e.detail || e.image) art.append(btn(L("Quan sát", "Inspect"), () => {
        nav.hidden = true;
        page.replaceChildren(inspector(e, o.lang, () => { if (e.detail) o.onFlag(inspectFlag(e.id)); }, () => { nav.hidden = false; render(); }));
      }));
      page.append(art);
    }
  };

  const first = buildJournal(o.source, o.lang);
  current = TABS.find(([k]) => first.entries.some((e) => e.kind === k))?.[0] ?? "evidence";
  for (const [kind, vi, en] of TABS) {
    const b = btn(L(vi, en), () => { current = kind; message = ""; picked = []; render(); }, "tlj-tab");
    b.dataset.tab = kind;
    b.setAttribute("role", "tab");
    nav.append(b);
  }
  panel.append(nav, page, btn(L("Đóng", "Close"), o.close));
  render();
  return panel;
}
