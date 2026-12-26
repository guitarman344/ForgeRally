// Giro record: dieci pose al secondo, salvate accanto al tempo. Servono per l'auto fantasma e per il distacco in diretta.
const HZ = 10, KEY = (stage, car) => `forge-fantasma-${stage}-${car}`, Q = [20, 20, 20, 500, 5]; // precisione di x, y, z, direzione, strada fatta
const lerp = (a, b, t) => a + (b - a) * t;
export function createGhostLap() {
  let rec = [], best = null, id = '';
  const pose = t => { if (!best) return null; const f = Math.min(t * HZ, best.n - 1.001), i = Math.max(0, Math.floor(f)), k = f - i, a = i * 5, d = best.d, v = j => lerp(d[a + j], d[a + 5 + j], k) / Q[j], h0 = d[a + 3] / Q[3], dh = d[a + 8] / Q[3] - h0; return { x: v(0), y: v(1), z: v(2), h: h0 + Math.atan2(Math.sin(dh), Math.cos(dh)) * k, s: v(4) }; };
  return {
    load(stage, car, time) { id = KEY(stage, car); best = null; rec = []; try { const o = JSON.parse(localStorage.getItem(id)); if (o && Math.abs(o.t - time) < .02) best = { t: o.t, d: o.d, n: o.d.length / 5 }; } catch { /* nessun fantasma */ } },
    get has() { return !!best; }, pose, start() { rec = []; },
    step(c, lapT) { if (rec.length / 5 <= lapT * HZ && rec.length < 5 * HZ * 180) rec.push(...[c.x, c.y, c.z, c.h, c.q.s].map((v, i) => Math.round(v * Q[i]))); },
    // giro finito: se è il record, prende il posto di quello vecchio
    keep(time) { if (rec.length < 50) return; best = { t: time, d: rec, n: rec.length / 5 }; try { localStorage.setItem(id, JSON.stringify({ t: time, d: rec })); } catch { /* memoria piena: vale solo per ora */ } },
    // secondi di vantaggio (negativi) o di ritardo rispetto al record nello stesso punto della pista
    delta(s, lapT) { if (!best) return null; const d = best.d, goal = s * Q[4]; let a = 0, b = best.n - 1; if (goal < d[4] || goal > d[b * 5 + 4]) return null; while (b - a > 1) { const m = (a + b) >> 1; if (d[m * 5 + 4] <= goal) a = m; else b = m; } const p = d[a * 5 + 4], q = d[b * 5 + 4]; return lapT - (a + (q > p ? (goal - p) / (q - p) : 0)) / HZ; },
  };
}
