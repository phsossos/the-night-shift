// node tests/chapter2/sheet.mjs out.png name1 name2 ...   (tiles test-output/<name>.png)
import fs from "fs";
import { createRequire } from "module";
const { chromium } = createRequire((process.env.PLAYWRIGHT_DIR ?? process.cwd()) + "/x.js")("playwright");
const [out, ...names] = process.argv.slice(2);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 360 } });
await page.setContent(`<body style="margin:0;background:#f0f;display:grid;grid-template-columns:640px 640px">${names.map((n) => `<figure style="margin:0;position:relative;height:360px;background:#333"><img style="width:640px;height:360px;object-fit:contain" src="data:image/png;base64,${fs.readFileSync(`test-output/${n}.png`).toString("base64")}"><figcaption style="position:absolute;left:0;bottom:0;background:#000;color:#ff0;font:12px monospace">${n}</figcaption></figure>`).join("")}</body>`);
await page.screenshot({ path: out, fullPage: true });
await browser.close();
