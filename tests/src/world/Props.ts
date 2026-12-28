import type { Builder } from "./Builder";
import type { MatName } from "./Materials";

/** Local-space helper: props are authored facing +Z and rotated by yaw. */
function at(b: Builder, x: number, z: number, ry: number) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const W = (lx: number, lz: number): [number, number] => [x + lx * c + lz * s, z - lx * s + lz * c];
  return {
    box(m: MatName, lx: number, y: number, lz: number, w: number, h: number, d: number, rx = 0, rz = 0, yaw = 0) {
      const [wx, wz] = W(lx, lz);
      b.box(m, wx, y, wz, w, h, d, ry + yaw, rx, rz);
    },
    soft(m: MatName, lx: number, y: number, lz: number, w: number, h: number, d: number, r = 0.06, rx = 0) {
      const [wx, wz] = W(lx, lz);
      b.soft(m, wx, y, wz, w, h, d, ry, r, rx);
    },
    cyl(m: MatName, lx: number, y: number, lz: number, r: number, h: number, rx = 0, rz = 0, seg = 10, rTop = r) {
      const [wx, wz] = W(lx, lz);
      b.cyl(m, wx, y, wz, r, h, seg, rx, rz, rTop, ry);
    },
    torus(m: MatName, lx: number, y: number, lz: number, R: number, r: number, rx = 0, yaw = 0) {
      const [wx, wz] = W(lx, lz);
      b.torus(m, wx, y, wz, R, r, rx, ry + yaw);
    },
    collide(w: number, d: number, h: number, lx = 0, lz = 0) {
      const [wx, wz] = W(lx, lz);
      const sw = Math.abs(w * c) + Math.abs(d * s), sd = Math.abs(w * s) + Math.abs(d * c);
      b.collide(wx, wz, sw, sd, 0, h);
    },
  };
}

export function bed(b: Builder, x: number, z: number, ry: number, tipped = false) {
  const p = at(b, x, z, ry);
  if (tipped) {
    p.box("metal", 0, 0.5, 0, 0.08, 0.95, 2);
    p.soft("sheet", 0.34, 0.14, 0.1, 0.9, 0.18, 1.85, 0.08);
    for (const lz of [-0.95, 0.95]) for (const y of [0.15, 0.85]) p.cyl("chrome", -0.25, y, lz, 0.025, 0.5, 0, Math.PI / 2);
    p.collide(0.7, 2, 1);
    return;
  }
  p.box("metal", 0, 0.46, 0, 0.94, 0.07, 2);
  p.soft("fabric", 0, 0.57, 0, 0.9, 0.16, 1.95, 0.07);
  p.soft("sheet", 0.02, 0.665, 0.3, 0.95, 0.05, 1.3, 0.025);
  p.soft("sheet", -0.46, 0.55, 0.35, 0.04, 0.25, 1.1, 0.02);
  p.soft("sheet", 0, 0.73, -0.72, 0.56, 0.13, 0.36, 0.06, 0.06);
  for (const lx of [-0.45, 0.45])
    for (const lz of [-0.99, 0.99]) {
      p.cyl("chrome", lx, lz < 0 ? 0.58 : 0.45, lz, 0.028, lz < 0 ? 1.05 : 0.8);
      p.cyl("rubber", lx, 0.06, lz, 0.06, 0.05, 0, Math.PI / 2);
    }
  for (const [lz, top] of [[-0.99, 1.08], [0.99, 0.83]]) {
    p.cyl("chrome", 0, top, lz, 0.028, 0.9, 0, Math.PI / 2);
    for (const lx of [-0.22, 0, 0.22]) p.cyl("chrome", lx, (top + 0.5) / 2, lz, 0.012, top - 0.5);
  }
  p.collide(1, 2.1, 0.8);
}

export function ivStand(b: Builder, x: number, z: number) {
  const p = at(b, x, z, 0);
  p.cyl("chrome", 0, 0.95, 0, 0.015, 1.8);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    b.box("chrome", x + Math.cos(a) * 0.14, 0.0125, z + Math.sin(a) * 0.14, 0.28, 0.025, 0.025, -a);
  }
  p.cyl("chrome", 0, 0.9, 0, 0.015, 1.8);
  p.cyl("chrome", 0, 1.8, 0, 0.01, 0.3, 0, Math.PI / 2);
  p.soft("glass", 0.13, 1.6, 0, 0.11, 0.22, 0.05);
  b.tube("plastic", [[x + 0.13, 1.49, z], [x + 0.18, 0.95, z + 0.06], [x + 0.3, 0.65, z + 0.1]], 0.005);
}

export function wheelchair(b: Builder, x: number, z: number, ry: number) {
  const p = at(b, x, z, ry);
  p.soft("black", 0, 0.5, 0, 0.46, 0.06, 0.44, 0.02);
  p.soft("black", 0, 0.82, -0.23, 0.46, 0.5, 0.05, 0.02, -0.1);
  for (const s of [-1, 1]) {
    p.torus("rubber", s * 0.3, 0.32, -0.06, 0.3, 0.025, 0, Math.PI / 2);
    p.torus("chrome", s * 0.34, 0.32, -0.06, 0.25, 0.01, 0, Math.PI / 2);
    for (let i = 0; i < 4; i++) p.cyl("chrome", s * 0.3, 0.32, -0.06, 0.005, 0.58, (i * Math.PI) / 4);
    p.torus("rubber", s * 0.22, 0.09, 0.34, 0.08, 0.025, 0, Math.PI / 2);
    p.box("chrome", s * 0.25, 0.7, -0.02, 0.04, 0.03, 0.45);
    p.cyl("chrome", s * 0.23, 0.6, -0.24, 0.015, 0.8);
    p.cyl("chrome", s * 0.22, 0.3, 0.3, 0.015, 0.45, -0.2);
    p.box("metalDark", s * 0.12, 0.1, 0.44, 0.16, 0.02, 0.12);
  }
  p.collide(0.7, 0.8, 1);
}

export function cabinet(b: Builder, x: number, z: number, ry: number, m: MatName = "metal", h = 1.8) {
  const p = at(b, x, z, ry);
  p.box(m, 0, h / 2, 0, 0.9, h, 0.45);
  for (const s of [-1, 1]) {
    p.box(m, s * 0.222, h / 2, 0.232, 0.43, h - 0.08, 0.015);
    p.cyl("chrome", s * 0.05, h * 0.55, 0.25, 0.012, 0.16);
    for (let i = 0; i < 4; i++) p.box("black", s * 0.22, h - 0.2 - i * 0.05, 0.242, 0.22, 0.012, 0.004);
  }
  p.collide(0.9, 0.48, h);
}

export function drawerUnit(b: Builder, x: number, z: number, ry: number) {
  const p = at(b, x, z, ry);
  for (let i = 0; i < 4; i++) {
    p.box("metal", 0, 0.18 + i * 0.3, 0, 0.5, 0.28, 0.55);
    p.box("chrome", 0, 0.24 + i * 0.3, 0.29, 0.14, 0.025, 0.02);
    p.box("paper", 0, 0.15 + i * 0.3, 0.278, 0.11, 0.05, 0.003);
  }
  // Four small feet close the 4 cm gap under the lowest drawer.
  for (const lx of [-0.19, 0.19]) for (const lz of [-0.21, 0.21]) p.box("metalDark", lx, 0.02, lz, 0.045, 0.04, 0.045);
  p.collide(0.52, 0.58, 1.25);
}

export function medCabinet(b: Builder, x: number, z: number, ry: number) {
  const p = at(b, x, z, ry);
  p.box("white", 0, 1.55, -0.1, 0.8, 0.7, 0.04);
  for (const s of [-0.4, 0.4]) p.box("white", s, 1.55, 0, 0.03, 0.7, 0.22);
  for (const y of [1.22, 1.5, 1.88]) p.box("white", 0, y, 0, 0.8, 0.025, 0.22);
  for (let i = 0; i < 12; i++) {
    const lx = -0.32 + (i % 6) * 0.125, y = i < 6 ? 1.31 : 1.59;
    if ((i * 7) % 5 === 0) continue;
    p.cyl(i % 3 ? "rust" : "plastic", lx, y, 0, 0.032, 0.14);
    p.cyl("white", lx, y + 0.085, 0, 0.018, 0.03);
  }
  p.box("red", 0, 1.98, -0.05, 0.05, 0.16, 0.02);
  p.box("red", 0, 1.98, -0.05, 0.16, 0.05, 0.02);
}

export function desk(b: Builder, x: number, z: number, ry: number, m: MatName = "wood") {
  const p = at(b, x, z, ry);
  p.box(m, 0, 0.76, 0, 1.4, 0.06, 0.72);
  for (const lx of [-0.65, 0.65]) for (const lz of [-0.3, 0.3]) p.box("metalDark", lx, 0.36, lz, 0.05, 0.73, 0.05);
  p.box(m, 0.42, 0.52, 0, 0.42, 0.4, 0.66);
  for (const y of [0.42, 0.62]) p.box("chrome", 0.42, y, 0.34, 0.14, 0.02, 0.02);
  p.collide(1.4, 0.74, 0.8);
}

export function crt(b: Builder, x: number, y: number, z: number, ry: number, on = false) {
  const p = at(b, x, z, ry);
  p.soft("plastic", 0, y + 0.21, -0.02, 0.44, 0.36, 0.3, 0.04);
  p.soft("plastic", 0, y + 0.2, -0.22, 0.3, 0.26, 0.2, 0.04);
  p.box("black", 0, y + 0.22, 0.128, 0.36, 0.28, 0.01);
  p.box(on ? "screen" : "black", 0, y + 0.22, 0.136, 0.32, 0.24, 0.006);
  p.box("plastic", 0, y + 0.02, -0.02, 0.24, 0.04, 0.2);
  p.soft("plastic", 0, y + 0.018, 0.33, 0.46, 0.035, 0.17, 0.012);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 11; k++) p.box("black", -0.19 + k * 0.038, y + 0.04, 0.28 + r * 0.034, 0.028, 0.012, 0.024);
}

export function chair(b: Builder, x: number, z: number, ry: number, fallen = false) {
  const p = at(b, x, z, ry);
  if (fallen) {
    p.box("metalDark", 0, 0.24, 0, 0.45, 0.46, 0.05);
    p.box("black", 0, 0.05, 0.3, 0.45, 0.06, 0.5);
    for (const s of [-0.19, 0.19]) { p.cyl("chrome", s, 0.45, -0.22, 0.018, 0.45, Math.PI / 2); p.cyl("chrome", s, 0.05, -0.22, 0.018, 0.45, Math.PI / 2); }
    return;
  }
  p.soft("black", 0, 0.47, 0, 0.45, 0.06, 0.44, 0.025);
  p.soft("black", 0, 0.82, -0.2, 0.43, 0.34, 0.045, 0.02);
  for (const lx of [-0.19, 0.19]) {
    p.cyl("chrome", lx, 0.23, 0.18, 0.018, 0.46);
    p.cyl("chrome", lx, 0.5, -0.2, 0.018, 1.0);
  }
  p.collide(0.45, 0.45, 0.9);
}

export function benchRow(b: Builder, x: number, z: number, ry: number) {
  const p = at(b, x, z, ry);
  for (let i = -1; i <= 1; i++) {
    p.soft("plastic", i * 0.55, 0.46, 0, 0.5, 0.06, 0.46, 0.025);
    p.soft("plastic", i * 0.55, 0.8, -0.23, 0.5, 0.42, 0.05, 0.02, -0.12);
  }
  p.box("metalDark", 0, 0.4, 0, 1.75, 0.06, 0.08);
  for (const lx of [-0.8, 0.8]) p.box("metalDark", lx, 0.2, 0, 0.06, 0.4, 0.4);
  p.collide(1.7, 0.55, 0.9);
}

export function extinguisher(b: Builder, x: number, z: number, wall: "negative-x" | "negative-z" = "negative-z") {
  // Mounted to the nearest wall rather than appearing to hover unsupported.
  if (wall === "negative-x") {
    b.box("metalDark", x - 0.13, 0.86, z, 0.04, 0.56, 0.22);
    for (const y of [0.72, 1.0]) b.box("chrome", x - 0.055, y, z, 0.13, 0.035, 0.2);
  } else {
    b.box("metalDark", x, 0.86, z - 0.13, 0.22, 0.56, 0.04);
    for (const y of [0.72, 1.0]) b.box("chrome", x, y, z - 0.055, 0.2, 0.035, 0.13);
  }
  b.cyl("red", x, 0.85, z, 0.085, 0.46, 14);
  b.ball("red", x, 1.08, z, 0.085, 0.6);
  b.cyl("chrome", x, 1.16, z, 0.025, 0.07);
  b.box("black", x + 0.04, 1.21, z, 0.13, 0.025, 0.03);
  b.tube("rubber", [[x, 1.17, z], [x + 0.13, 1.05, z + 0.03], [x + 0.11, 0.8, z + 0.06]], 0.012);
}

export function clock(b: Builder, x: number, y: number, z: number, ry: number) {
  const p = at(b, x, z, ry);
  p.cyl("black", 0, y, 0, 0.24, 0.06, Math.PI / 2, 0, 24);
  p.cyl("white", 0, y, 0.035, 0.21, 0.01, Math.PI / 2, 0, 24);
  p.box("black", 0.05, y - 0.028, 0.045, 0.13, 0.014, 0.006, 0, -0.5);
  p.box("black", 0.02, y + 0.075, 0.046, 0.012, 0.16, 0.006, 0, -0.25);
}

export function phone(b: Builder, x: number, y: number, z: number, ry: number) {
  const p = at(b, x, z, ry);
  p.soft("black", 0, y + 0.035, 0, 0.22, 0.07, 0.2, 0.025);
  p.soft("black", 0, y + 0.1, -0.05, 0.24, 0.045, 0.06, 0.02);
  for (const s of [-0.1, 0.1]) p.soft("black", s, y + 0.085, -0.05, 0.06, 0.05, 0.08, 0.02);
  for (let i = 0; i < 9; i++) p.box("white", -0.04 + (i % 3) * 0.04, y + 0.072, 0.02 + Math.floor(i / 3) * 0.028, 0.022, 0.008, 0.018);
}

export function gurney(b: Builder, x: number, z: number, ry: number) {
  const p = at(b, x, z, ry);
  p.box("chrome", 0, 0.82, 0, 0.72, 0.05, 1.9);
  p.soft("sheet", 0, 0.89, 0, 0.66, 0.09, 1.82, 0.04);
  for (const lx of [-0.3, 0.3]) for (const lz of [-0.82, 0.82]) {
    p.cyl("chrome", lx, 0.45, lz, 0.022, 0.72);
    p.torus("rubber", lx, 0.07, lz, 0.05, 0.022, 0, Math.PI / 2);
  }
  p.box("metal", 0, 0.3, 0, 0.6, 0.03, 1.6);
  p.collide(0.75, 1.95, 0.95);
}

export function trolley(b: Builder, x: number, z: number, ry: number) {
  const p = at(b, x, z, ry);
  for (const y of [0.35, 0.82]) p.box("chrome", 0, y, 0, 0.7, 0.025, 0.46);
  for (const lx of [-0.33, 0.33]) for (const lz of [-0.21, 0.21]) { p.cyl("chrome", lx, 0.48, lz, 0.013, 0.9); p.cyl("rubber", lx, 0.04, lz, 0.04, 0.04, 0, Math.PI / 2); }
  for (let i = 0; i < 5; i++) p.box("chrome", -0.22 + i * 0.09, 0.845, 0.02 * (i % 2), 0.018, 0.012, 0.2, 0, 0, i * 0.3);
  p.cyl("glass", 0.24, 0.91, -0.1, 0.05, 0.14);
  p.cyl("rust", -0.2, 0.42, 0.05, 0.08, 0.12);
  p.collide(0.72, 0.48, 0.9);
}

export function monitorHeart(b: Builder, x: number, z: number, ry: number) {
  const p = at(b, x, z, ry);
  p.cyl("chrome", 0, 0.55, 0, 0.025, 1.1);
  p.box("metalDark", 0, 0.03, 0, 0.45, 0.05, 0.45);
  p.soft("plastic", 0, 1.26, 0, 0.42, 0.3, 0.22, 0.03);
  p.box("black", -0.04, 1.28, 0.115, 0.28, 0.2, 0.008);
  for (let i = 0; i < 9; i++) p.box("screen", -0.16 + i * 0.03, 1.28 + (i === 4 ? 0.05 : i === 5 ? -0.03 : 0), 0.121, 0.028, i === 4 ? 0.08 : 0.008, 0.002);
  for (let i = 0; i < 3; i++) p.cyl("chrome", 0.16, 1.34 - i * 0.07, 0.12, 0.018, 0.02, Math.PI / 2);
  p.collide(0.45, 0.45, 1.4);
}

export function o2(b: Builder, x: number, z: number, m: MatName = "metal") {
  b.cyl(m, x, 0.6, z, 0.11, 1.2, 14);
  b.ball(m, x, 1.2, z, 0.11, 0.8);
  b.cyl("chrome", x, 1.33, z, 0.025, 0.1);
  b.torus("chrome", x, 1.4, z, 0.05, 0.01, Math.PI / 2);
  b.collide(x, z, 0.24, 0.24, 0, 1.3);
}

export function sink(b: Builder, x: number, z: number, ry: number) {
  const p = at(b, x, z, ry);
  p.soft("white", 0, 0.85, 0, 0.55, 0.16, 0.42, 0.06);
  p.box("black", 0, 0.935, 0.02, 0.4, 0.005, 0.26);
  p.cyl("chrome", 0, 1.02, -0.14, 0.018, 0.16);
  p.cyl("chrome", 0, 1.1, -0.07, 0.015, 0.14, Math.PI / 2);
  p.cyl("chrome", 0, 0.5, -0.1, 0.035, 0.6);
  p.box("metalDark", 0, 1.6, -0.19, 0.56, 0.74, 0.03);
  p.box("chrome", 0, 1.6, -0.17, 0.5, 0.68, 0.01);
}

export function labBench(b: Builder, x: number, z: number, ry: number) {
  const p = at(b, x, z, ry);
  p.box("metalDark", 0, 0.9, 0, 2.2, 0.07, 0.8);
  p.box("metal", 0, 0.43, -0.1, 2.1, 0.86, 0.55);
  for (let i = -2; i <= 2; i++) p.box("chrome", i * 0.42, 0.7, 0.19, 0.16, 0.02, 0.02);
  microscope(b, x + Math.cos(ry) * -0.7, 0.935, z - Math.sin(ry) * -0.7, ry);
  for (let i = 0; i < 6; i++) {
    const lx = 0.1 + i * 0.14;
    p.cyl("glass", lx, 1.02, -0.18 + (i % 2) * 0.1, 0.04, 0.16, 0, 0, 10, i % 3 ? 0.04 : 0.015);
  }
  p.box("paper", -0.15, 0.94, 0.18, 0.22, 0.004, 0.3, 0, 0, 0.3);
  p.collide(2.2, 0.82, 0.95);
}

export function microscope(b: Builder, x: number, y: number, z: number, ry: number) {
  const p = at(b, x, z, ry);
  p.soft("black", 0, y + 0.025, 0, 0.16, 0.05, 0.22, 0.02);
  p.box("black", 0, y + 0.17, -0.08, 0.05, 0.28, 0.05, 0.12);
  p.cyl("chrome", 0, y + 0.26, -0.01, 0.028, 0.18, -0.5);
  p.cyl("black", 0, y + 0.36, -0.07, 0.022, 0.07, -0.5);
  p.box("chrome", 0, y + 0.13, 0.02, 0.12, 0.012, 0.11);
}

export function specimenTank(b: Builder, x: number, z: number, broken = false) {
  b.cyl("metalDark", x, 0.2, z, 0.5, 0.4, 18);
  b.cyl("metalDark", x, 2.45, z, 0.5, 0.25, 18);
  b.cyl("glass", x, broken ? 0.6 : 1.37, z, 0.43, broken ? 0.45 : 1.95, 18);
  if (!broken) {
    b.ball("bone", x, 1.55, z, 0.13, 1.3);
    b.tube("bone", [[x, 1.45, z], [x + 0.08, 1.15, z + 0.04], [x - 0.05, 0.85, z], [x + 0.03, 0.6, z]], 0.05);
  }
  b.tube("rubber", [[x + 0.3, 2.55, z], [x + 0.55, 2.9, z], [x + 0.6, 3.2, z]], 0.04);
  b.collide(x, z, 0.95, 0.95, 0, 2.6);
}

export function serverRack(b: Builder, x: number, z: number, ry: number) {
  const p = at(b, x, z, ry);
  p.box("black", 0, 1, 0, 0.8, 2, 0.6);
  for (let i = 0; i < 9; i++) {
    p.box("metalDark", 0, 0.2 + i * 0.2, 0.31, 0.72, 0.17, 0.015);
    for (let k = 0; k < 3; k++) p.box((i + k) % 4 === 0 ? "screen" : "black", -0.26 + k * 0.07, 0.2 + i * 0.2, 0.322, 0.025, 0.025, 0.004);
    p.box("chrome", 0.2, 0.2 + i * 0.2, 0.32, 0.18, 0.015, 0.01);
  }
  p.collide(0.8, 0.62, 2);
}

export function freezer(b: Builder, x: number, z: number, ry: number) {
  const p = at(b, x, z, ry);
  p.soft("white", 0, 0.9, 0, 0.9, 1.8, 0.7, 0.05);
  p.box("black", 0, 0.62, 0.355, 0.86, 0.012, 0.004);
  p.cyl("chrome", 0.34, 1.2, 0.39, 0.018, 0.5);
  p.box("screen", -0.2, 1.6, 0.356, 0.18, 0.07, 0.004);
  p.collide(0.92, 0.72, 1.8);
}

export function crates(b: Builder, x: number, z: number, n = 4, m: MatName = "wood") {
  const pos = [[0, 0, 0], [0.66, 0, 0.05], [0.25, 0.6, 0], [-0.05, 0, 0.68], [0.7, 0, 0.7]];
  for (let i = 0; i < n && i < pos.length; i++) {
    const [dx, dy, dz] = pos[i], r = (i * 0.37) % 0.4 - 0.2;
    b.box(m, x + dx, 0.3 + dy, z + dz, 0.6, 0.58, 0.6, r);
    for (const y of [0.04, 0.56]) b.box("metalDark", x + dx, y + dy, z + dz, 0.62, 0.05, 0.62, r);
  }
  b.collide(x + 0.3, z + 0.3, 1.35, 1.35, 0, 1.1);
}

export function barrel(b: Builder, x: number, z: number, m: MatName = "rust") {
  b.cyl(m, x, 0.45, z, 0.3, 0.9, 16);
  for (const y of [0.05, 0.3, 0.62, 0.88]) b.torus("metalDark", x, y, z, 0.302, 0.014, Math.PI / 2);
  b.collide(x, z, 0.6, 0.6, 0, 0.92);
}

export function pipeRun(b: Builder, axis: "x" | "z", from: number, to: number, at_: number, y: number, r: number, m: MatName = "rust") {
  const len = to - from, c = (from + to) / 2;
  if (axis === "x") b.cyl(m, c, y, at_, r, len, 10, 0, Math.PI / 2);
  else b.cyl(m, at_, y, c, r, len, 10, Math.PI / 2);
  for (let t = from + 0.6; t < to; t += 2.3) {
    if (axis === "x") { b.cyl("metalDark", t, y, at_, r * 1.35, 0.1, 10, 0, Math.PI / 2); b.box("metalDark", t + 0.4, (y + 3.2) / 2, at_, 0.03, 3.2 - y, 0.03); }
    else { b.cyl("metalDark", at_, y, t, r * 1.35, 0.1, 10, Math.PI / 2); b.box("metalDark", at_, (y + 3.2) / 2, t + 0.4, 0.03, 3.2 - y, 0.03); }
  }
}

/** Paper, glass shards, plaster chunks and fallen ceiling tiles. */
export function litter(b: Builder, x0: number, x1: number, z0: number, z1: number, n: number, seed = 1) {
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < n; i++) {
    const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0), k = rnd(), a = rnd() * 6.3;
    if (k < 0.35) b.box("paper", x, 0.006 + rnd() * 0.008, z, 0.21, 0.002, 0.29, a);
    else if (k < 0.6) b.box("glass", x, 0.012, z, 0.04 + rnd() * 0.1, 0.008, 0.02 + rnd() * 0.06, a);
    else if (k < 0.93) b.box("concrete", x, 0.02, z, 0.03 + rnd() * 0.11, 0.02 + rnd() * 0.05, 0.03 + rnd() * 0.09, a, rnd() * 0.5);
    else b.box("ceiling", x, 0.05, z, 0.55, 0.025, 0.55, a, rnd() * 0.12);
  }
}

export function labCoat(b: Builder, x: number, z: number, ry: number) {
  const p = at(b, x, z, ry);
  p.soft("sheet", 0, 0.045, 0, 0.48, 0.07, 0.75, 0.035);
  p.box("sheet", -0.38, 0.03, 0.05, 0.14, 0.04, 0.6, 0, 0, 0.001);
  p.box("sheet", 0.4, 0.03, -0.18, 0.55, 0.04, 0.13);
  p.box("black", 0.02, 0.085, -0.28, 0.1, 0.004, 0.14);
}

/** A dead researcher: lab coat, trousers, shoes, a greying head and arm. */
export function corpse(b: Builder, x: number, z: number, ry: number) {
  const p = at(b, x, z, ry);
  p.soft("sheet", 0, 0.15, 0, 0.5, 0.24, 0.72, 0.1);
  for (const s of [-0.13, 0.15]) {
    p.soft("black", s, 0.1, 0.62, 0.18, 0.15, 0.6, 0.07);
    p.soft("black", s * 1.4, 0.08, 1.1, 0.15, 0.13, 0.46, 0.06);
    p.soft("rubber", s * 1.5, 0.11, 1.38, 0.13, 0.2, 0.14, 0.05);
  }
  p.soft("bone", 0.06, 0.15, -0.54, 0.22, 0.22, 0.26, 0.1);
  p.soft("black", 0.07, 0.19, -0.6, 0.24, 0.2, 0.2, 0.09);
  p.soft("sheet", -0.36, 0.08, -0.15, 0.14, 0.12, 0.55, 0.06);
  p.soft("bone", -0.42, 0.05, -0.52, 0.09, 0.05, 0.2, 0.025);
  for (let i = 0; i < 4; i++) p.box("bone", -0.46 + i * 0.027, 0.04, -0.66, 0.018, 0.02, 0.11);
}

export function surgeryTable(b: Builder, x: number, z: number, ry: number) {
  const p = at(b, x, z, ry);
  p.cyl("chrome", 0, 0.42, 0, 0.16, 0.84, 0, 0, 14);
  p.box("metalDark", 0, 0.04, 0, 0.8, 0.07, 0.8);
  p.soft("chrome", 0, 0.9, 0, 0.75, 0.1, 2, 0.04);
  for (const lz of [-0.55, 0.15, 0.7]) p.box("black", 0, 0.955, lz, 0.8, 0.01, 0.07);
  p.cyl("metal", 0.1, 2.7, 0, 0.03, 0.9);
  p.cyl("metal", 0.1, 2.2, 0, 0.35, 0.16, 0, 0, 20, 0.16);
  p.cyl("white", 0.1, 2.11, 0, 0.3, 0.02, 0, 0, 20);
  p.collide(0.8, 2.05, 1);
}

export function tree(b: Builder, x: number, z: number, s = 1) {
  b.cyl("bark", x, 1.6 * s, z, 0.22 * s, 3.2 * s, 9, 0, 0, 0.12 * s);
  let k = x * 13.7 + z * 7.3;
  const rnd = () => ((k = Math.sin(k + 1.7) * 43758.5) - Math.floor(k));
  for (let i = 0; i < 7; i++) {
    const a = rnd() * 6.3, h = (2 + rnd() * 1.6) * s;
    b.tube("bark", [[x, h * 0.8, z], [x + Math.cos(a) * s, h + 0.5 * s, z + Math.sin(a) * s], [x + Math.cos(a) * 1.8 * s, h + 0.7 * s, z + Math.sin(a) * 1.7 * s]], 0.045 * s);
  }
  for (let i = 0; i < 260; i++) {
    const a = rnd() * 6.3, r = rnd() * 2 * s, y = (2.8 + rnd() * 1.9) * s;
    b.box("foliage", x + Math.cos(a) * r, y, z + Math.sin(a) * r, 0.28, 0.005, 0.16, a, rnd() * 2, rnd());
  }
  b.collide(x, z, 0.45, 0.45, 0, 3);
}

export function bush(b: Builder, x: number, z: number) {
  let k = x * 3.1 + z;
  const rnd = () => ((k = Math.sin(k + 2.3) * 9631.7) - Math.floor(k));
  for (let i = 0; i < 110; i++) b.box("foliage", x + (rnd() - 0.5) * 1.3, rnd() * 0.75, z + (rnd() - 0.5) * 1.3, 0.2, 0.004, 0.09, rnd() * 6, rnd() * 2, rnd());
}

export function car(b: Builder, x: number, z: number, ry: number, ambulance = false) {
  const p = at(b, x, z, ry);
  const body: MatName = ambulance ? "white" : "metalDark";
  p.soft(body, 0, 0.85, 0, 2, 0.8, 4.4, 0.18);
  if (ambulance) {
    p.soft("white", 0, 1.75, -0.55, 2.1, 1.3, 3.1, 0.14);
    p.soft("white", 0, 1.5, 1.45, 1.9, 0.62, 1, 0.2);
    for (const s of [-1.056, 1.056]) {
      p.box("red", s, 1.5, -0.55, 0.012, 0.22, 3);
      p.box("red", s, 2.05, -0.55, 0.012, 0.55, 0.17);
      p.box("red", s, 2.05, -0.55, 0.012, 0.17, 0.55);
    }
    p.box("red", 0, 2.48, 0.6, 1.3, 0.13, 0.28);
    p.box("black", 0, 1.56, 1.955, 1.6, 0.4, 0.02);
  } else {
    p.soft("black", 0, 1.42, -0.3, 1.75, 0.55, 2.1, 0.22);
    p.soft(body, 0, 1.7, -0.4, 1.7, 0.1, 1.5, 0.05);
  }
  for (const lx of [-0.95, 0.95]) for (const lz of [-1.45, 1.45]) {
    p.cyl("rubber", lx, 0.42, lz, 0.43, 0.3, 0, Math.PI / 2, 18);
    p.cyl("rust", lx * 1.17, 0.42, lz, 0.2, 0.03, 0, Math.PI / 2, 14);
  }
  for (const s of [-0.7, 0.7]) p.box("glass", s, 0.95, 2.21, 0.35, 0.18, 0.02);
  p.box("chrome", 0, 0.62, 2.22, 2, 0.14, 0.08);
  p.collide(2.15, 4.5, 2.4);
}
