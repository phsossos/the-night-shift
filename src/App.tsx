import { useEffect, useRef, useState } from "react";
import { Game } from "./game/Game";
import { Chapter2 } from "./chapter2/Chapter2";
import { Store } from "./chapter2/save";
import { tr } from "./chapter2/strings";
import { SaveManager } from "./save/SaveManager";

type View = "ch1" | "ch2" | "select";

/** Each chapter owns its renderer; switching disposes one before the other starts. */
function ChapterHost({ chapter, onSelect }: { chapter: 1 | 2; onSelect: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const game = chapter === 1 ? new Game(ref.current!) : new Chapter2(ref.current!, onSelect);
    if (game instanceof Game) game.onChapters = onSelect;
    game.init().catch((err) => {
      console.error(err);
      game.ui.open("loading", Object.assign(document.createElement("div"), { className: "panel center", textContent: "The game failed to start. Reload the page. (" + err.message + ")" }));
    });
    return () => game.dispose();
  }, [chapter, onSelect]);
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

const toSelect: { current: (v: View) => void } = { current: () => {} };
const openSelect = () => toSelect.current("select");

export default function App() {
  const [view, setView] = useState<View>("ch1");
  toSelect.current = setView;
  if (view === "select") return <ChapterSelect pick={setView} />;
  return <ChapterHost key={view} chapter={view === "ch1" ? 1 : 2} onSelect={openSelect} />;
}
