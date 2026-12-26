// Monta i ritagli del navigatore in un solo mp3 con il suo indice { id: [inizio, durata] }. node tools/voce.mjs <elenco.json> <cartella wav> [altro elenco, altra cartella...]
// Ogni elenco è [{ id, text }], i wav si chiamano 001.wav, 002.wav... I ritagli si generano a parte (VoxCPM2, voce clonata dai primi).
import { execFileSync as run } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const SR = 44100, GAP = SR * .09 | 0, W = SR * .01 | 0, map = {}, parts = [new Float32Array(GAP)], args = process.argv.slice(2), DROP = /^(m\d+|c\d|cunetta|stretto|care|nocut|ready|finish|best|good|late|ahead|jump|off)$/, KEEP = /^m(30|40|50|60|80|100|150|200|300)$/; let t = GAP;
const read = (f, k) => { const b = run('ffmpeg', ['-v', 'error', '-i', f, '-af', `highpass=f=70,atempo=${k}`, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const trim = a => { let pk = 0; for (const v of a) pk = Math.max(pk, Math.abs(v)); const on = []; for (let k = 0; k + W < a.length; k += W) { let e = 0; for (let j = 0; j < W; j++) e += a[k + j] ** 2; on.push(Math.sqrt(e / W) > pk * .02); } return { pk, a: a.slice(Math.max(0, on.indexOf(true) - 2) * W, Math.min(a.length, (on.lastIndexOf(true) + 6) * W)) }; };
while (args.length) { const list = JSON.parse(readFileSync(args.shift())), dir = args.shift(); list.forEach((b, i) => {
  if (DROP.test(b.id) && !KEEP.test(b.id)) return; const f = `${dir}/${String(i + 1).padStart(3, '0')}.wav`; let { pk, a } = trim(read(f, b.id.length <= 2 ? 1.18 : 1.1)); if (a.length < SR * .42) ({ pk, a } = trim(read(f, .97))); // le parole brevissime accelerate non si capiscono
  let e = 0, n = 0; for (const v of a) if (Math.abs(v) > pk * .05) { e += v * v; n++; } const g = .18 / Math.sqrt(e / n), fade = SR * .012 | 0; for (let k = 0; k < a.length; k++) a[k] = Math.tanh(a[k] * g * 1.15) * .95 * Math.min(1, k / 60, (a.length - k) / fade);
  map[b.id] = [+(t / SR).toFixed(3), +(a.length / SR).toFixed(3)]; parts.push(a, new Float32Array(GAP)); t += a.length + GAP;
}); }
const all = new Float32Array(t); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
run('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k', 'voce/navigatore.mp3'], { input: Buffer.from(all.buffer) }); writeFileSync('voce/navigatore.json', JSON.stringify(map)); console.log(Object.keys(map).length, 'ritagli,', (t / SR).toFixed(1), 's');
