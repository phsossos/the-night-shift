import { useEffect, useRef } from "react";
import { Game } from "./game/Game";

export default function App() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const game = new Game(ref.current!);
    game.init().catch((err) => {
      console.error(err);
      game.ui.open("loading", Object.assign(document.createElement("div"), { className: "panel center", textContent: "The game failed to start. Reload the page. (" + err.message + ")" }));
    });
    return () => game.dispose();
  }, []);
  return <div id="game" ref={ref} />;
}
