"use client";

import { useEffect, useRef, useState } from "react";
import { Game } from "./game/Game";
import { Chapter2 } from "./chapter2/Chapter2";
import { Store } from "./chapter2/save";
import { tr } from "./chapter2/strings";
import { SaveManager } from "./save/SaveManager";
import type { Multiplayer } from "./net/Multiplayer";

type View = "ch1" | "ch2" | "select";

/** Each chapter owns its renderer; switching disposes one before the other starts. */
function ChapterHost({ chapter, onSelect, onNext, sessionRef, onAdvance }: {
  chapter: 1 | 2; onSelect: () => void; onNext: () => void; sessionRef: { current: Multiplayer | null }; onAdvance: (mp: Multiplayer) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // the co-op room is handed over exactly once
    const mp = chapter === 2 ? sessionRef.current : null;
    sessionRef.current = null;
    const game = chapter === 1 ? new Game(ref.current!) : new Chapter2(ref.current!, onSelect, mp);
    if (game instanceof Game) {
      game.onChapters = onSelect;
      game.onAdvance = onAdvance;
      game.onNextChapter = onNext;
    }
    game.init().catch((err) => {
      console.error(err);
      game.ui.open("loading", Object.assign(document.createElement("div"), { className: "panel center", textContent: "The game failed to start. Reload the page. (" + err.message + ")" }),
        Object.assign(document.createElement("button"), { className: "btn", textContent: "Chapter Selection", onclick: onSelect }));
    });
    return () => game.dispose();
  }, [chapter, onSelect, onNext, sessionRef, onAdvance]);
  return <div id="game" ref={ref} />;
}

function ChapterSelect({ pick }: { pick: (v: View) => void }) {
  const lang = SaveManager.loadSettings().language;
  const found = Store.endings().length;
  const card = "chapter-card";
  return (
    <main className="chapter-select">
      <h1>THE LAST SHIFT</h1>
      <h2>{tr("chapters", lang)}</h2>
      <div className="chapter-cards">
        <button type="button" className={card + " one"} data-chapter="1" onClick={() => pick("ch1")}>
          <small>{lang === "vi" ? "Chương 1" : "Chapter 1"}</small>
          <strong>{lang === "vi" ? "Bệnh viện bỏ hoang" : "The Abandoned Hospital"}</strong>
        </button>
        <button type="button" className={card + " two"} data-chapter="2" onClick={() => pick("ch2")}>
          <small>{lang === "vi" ? "Chương 2" : "Chapter 2"}</small>
          <strong>{lang === "vi" ? "Khu chung cư" : "The Residential Complex"}</strong>
          <em>{found}/4</em>
        </button>
      </div>
      <button type="button" className="btn" onClick={() => pick("ch1")}>{tr("mainMenu", lang)}</button>
    </main>
  );
}

export default function GameApp() {
  const [view, setView] = useState<View>("ch1");
  const session = useRef<Multiplayer | null>(null);
  const [handlers] = useState(() => ({
    select: () => setView("select"),
    next: () => setView("ch2"),
    advance: (mp: Multiplayer) => {
      session.current = mp;
      setView("ch2");
    },
  }));
  if (view === "select") return <ChapterSelect pick={setView} />;
  return <ChapterHost key={view} chapter={view === "ch1" ? 1 : 2} onSelect={handlers.select} onNext={handlers.next} sessionRef={session} onAdvance={handlers.advance} />;
}
