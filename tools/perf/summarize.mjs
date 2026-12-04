// Prints a baseline-vs-fixed markdown table from docs/perf/receipts/{baseline-v31,after-fix}/<page>/run.json
import { readFileSync } from 'node:fs';
const R = (b, s) => JSON.parse(readFileSync(`docs/perf/receipts/${b}/${s}/run.json`, 'utf8'));
const slugs = process.argv.slice(2).length ? process.argv.slice(2) : ['root', 'technology', 'platform'];
const f = (v) => (v == null ? 'n/a' : v);
const rows = [];
for (const s of slugs) {
  const a = R('baseline-v31', s), b = R('after-fix', s);
  const [pa] = Object.values(a.pages), [pb] = Object.values(b.pages);
  const pg = Object.keys(a.pages)[0];
  const m = (n, fa, fb) => rows.push(`| ${pg} | ${n} | ${f(fa)} | ${f(fb)} |`);
  m('build sha', a.buildSha.slice(0, 12), b.buildSha.slice(0, 12));
  m('warm fps / p95 ms', `${pa.warm.fpsMean} / ${pa.warm.p95ms}`, `${pb.warm.fpsMean} / ${pb.warm.p95ms}`);
  m('DPR2 4x fps / p95 ms', `${pa.stress_dpr2_cpu4x.fpsMean} / ${pa.stress_dpr2_cpu4x.p95ms}`, `${pb.stress_dpr2_cpu4x.fpsMean} / ${pb.stress_dpr2_cpu4x.p95ms}`);
  m('DPR2 6x fps / p95 ms', `${pa.stress_dpr2_cpu6x.fpsMean} / ${pa.stress_dpr2_cpu6x.p95ms}`, `${pb.stress_dpr2_cpu6x.fpsMean} / ${pb.stress_dpr2_cpu6x.p95ms}`);
  m('long tasks 4x (n / ms)', `${pa.stress_dpr2_cpu4x.longtasks} / ${pa.stress_dpr2_cpu4x.longtaskMs}`, `${pb.stress_dpr2_cpu4x.longtasks} / ${pb.stress_dpr2_cpu4x.longtaskMs}`);
  const A = pa.probes, B = pb.probes;
  m('rAF/s visible | hidden(real) | hidden(emul) | offscreen', [A.visibleRate, A.hiddenRate, A.hiddenEmulated, A.offscreenRate].map((x) => x.rafPerSec).join(' / '), [B.visibleRate, B.hiddenRate, B.hiddenEmulated, B.offscreenRate].map((x) => x.rafPerSec).join(' / '));
  m('draws/s visible | offscreen', `${A.visibleRate.drawsPerSec} / ${A.offscreenRate.drawsPerSec}`, `${B.visibleRate.drawsPerSec} / ${B.offscreenRate.drawsPerSec}`);
  const th = (P) => `ctx created ${P.theme20x.before.created}->${P.theme20x.after.created}, live ${P.theme20x.before.liveWebglCanvases}->${P.theme20x.after.liveWebglCanvases}, lost ${P.theme20x.after.lost}, heap KiB ${P.theme20x.before.heapKiB}->${P.theme20x.after.heapKiB}, GPU proc MiB ${f(P.theme20x.gpuProcessMiBBefore)}->${f(P.theme20x.gpuProcessMiBAfter)}`;
  m('theme x20', th(A), th(B));
  const rs = (P) => `live ${P.resize12x.before.liveWebglCanvases}->${P.resize12x.after.liveWebglCanvases}, heap KiB ${P.resize12x.before.heapKiB}->${P.resize12x.after.heapKiB}, GPU proc MiB ${f(P.resize12x.gpuProcessMiBBefore)}->${f(P.resize12x.gpuProcessMiBAfter)}`;
  m('resize x12', rs(A), rs(B));
  const ix = (P) => ['cpu1x', 'cpu4x', 'cpu6x'].map((k) => { const i = P.interaction[k]; return i?.p98Ms != null ? `${i.p98Ms}` : 'n/a'; }).join(' / ');
  m('interaction p98 ms @1x/4x/6x', ix(A), ix(B));
  const tr = (P) => `${P.trace.runTasks} tasks, ${P.trace.runTaskMs} ms, max ${P.trace.maxRunTaskMs} ms, ${P.trace.gpuTasks} GPU tasks${P.trace.file ? ', gz trace' : ''}`;
  m('trace 3 s @4x', tr(A), tr(B));
}
console.log('| page | metric | baseline v3.1 | fixed |\n|---|---|---|---|\n' + rows.join('\n'));
