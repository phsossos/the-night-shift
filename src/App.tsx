import bundle from "./delivery/bundle";

const commands = `git clone https://github.com/phsossos/the-night-shift
cd the-night-shift
git fetch ../night-shift-fix.bundle fix/production-recovery:fix/production-recovery
git push origin fix/production-recovery`;

const results = [
  ["Single player and graphics presets", "17 / 17"],
  ["Co-op, up to four players", "28 / 28"],
  ["Phone sizes and touch", "36 / 36"],
  ["Chapter 2 playthrough, all endings", "45 / 45"],
  ["Chapter 2 UI and reachability", "52 / 52"],
  ["Chapter 1, both endings", "pass"],
  ["Assets over HTTP", "42 / 42"],
];

export default function App() {
  return (
    <main className="min-h-screen bg-stone-950 px-5 py-10 text-stone-200">
      <div className="mx-auto max-w-2xl space-y-8">
        <header className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-wide text-stone-50">The Night Shift: fix delivery</h1>
          <p className="text-stone-400">
            This page hands over the code; it is not the game. Nothing has been pushed to GitHub or deployed yet.
          </p>
        </header>

        <a
          href={bundle}
          download="night-shift-fix.bundle"
          className="inline-block rounded-md bg-emerald-700 px-5 py-3 font-medium text-white hover:bg-emerald-600"
        >
          Download night-shift-fix.bundle
        </a>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-stone-100">Apply it with git</h2>
          <p className="text-stone-400">
            Put the file in the folder where you run these commands, then open a pull request into main. Do not use
            GitHub's file upload: it drops deletions and moved binaries, which caused the last breakage.
          </p>
          <pre className="overflow-x-auto rounded-md bg-stone-900 p-4 text-sm leading-6">{commands}</pre>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-stone-100">Local test results</h2>
          <ul className="divide-y divide-stone-800">
            {results.map(([name, value]) => (
              <li key={name} className="flex justify-between gap-4 py-2">
                <span>{name}</span>
                <span className="whitespace-nowrap text-emerald-400">{value}</span>
              </li>
            ))}
          </ul>
          <p className="text-sm text-stone-500">
            Headless browser with software graphics. Real phones and the live sites are untested.
          </p>
        </section>
      </div>
    </main>
  );
}
