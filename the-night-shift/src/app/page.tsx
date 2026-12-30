"use client";

import dynamic from "next/dynamic";

// The game needs WebGL, WebAudio and localStorage: it only ever runs in the browser.
const GameApp = dynamic(() => import("@/GameApp"), { ssr: false });

export default function HomePage() {
  return <GameApp />;
}
