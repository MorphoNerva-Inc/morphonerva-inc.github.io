"""Usage: python tools/perf/trace_long_tasks.py <url> <chromium-path> <out.json>
Lighthouse 12.8.2 with devtools throttling (real 4x CPU slowdown, not simulated). Saves the trace, then lists
the main-thread tasks over 50 ms with the JavaScript functions (by self time) that ran inside each."""
import sys, json, os, subprocess, tempfile, collections
url, chrome, out = sys.argv[1:4]
tmp = os.path.join(tempfile.gettempdir(), 'lh-trace')
subprocess.run(f'npx -y lighthouse@12.8.2 {url} --quiet --throttling-method=devtools --save-assets --output=json --output-path="{tmp}.json" --chrome-flags="--headless=new --no-sandbox"',
               shell=True, env=dict(os.environ, CHROME_PATH=chrome), check=True)
lh = json.load(open(tmp + '.json', encoding='utf-8'))
ev = json.load(open(tmp + '-0.trace.json', encoding='utf-8'))
ev = ev['traceEvents'] if isinstance(ev, dict) else ev
main = collections.Counter(e.get('tid') for e in ev if e.get('name') == 'RunTask' and e.get('dur', 0) > 50000).most_common(1)[0][0]
tasks = [e for e in ev if e.get('tid') == main and e.get('name') == 'RunTask' and e.get('dur', 0) > 50000]
inner = [e for e in ev if e.get('tid') == main and e.get('ph') == 'X' and e.get('name') in ('FunctionCall', 'EvaluateScript', 'v8.compile', 'v8.compileModule', 'ParseHTML', 'Layout', 'UpdateLayoutTree', 'Paint', 'GPUTask', 'v8.run', 'TimerFire', 'FireAnimationFrame', 'EventDispatch', 'MajorGC', 'MinorGC', 'V8.GC_SCAVENGER', 'RunMicrotasks', 'CommitLoad')]
rows = []
for t in sorted(tasks, key=lambda e: -e['dur'])[:6]:
    s, e = t['ts'], t['ts'] + t['dur']
    kids = collections.Counter()
    for k in inner:
        if s <= k['ts'] < e:
            d = k.get('args', {}).get('data', {})
            kids[(k['name'] + ' ' + str(d.get('functionName') or d.get('url', '') or '')[-60:]).strip()] += k.get('dur', 0) / 1000
    rows.append({'start_ms': round((s - ev[0]['ts']) / 1000), 'dur_ms': round(t['dur'] / 1000), 'inside': [(k, round(v)) for k, v in kids.most_common(8)]})
res = {'url': url, 'throttling': 'devtools', 'tbt_ms': round(lh['audits']['total-blocking-time']['numericValue']), 'long_tasks': rows}
json.dump(res, open(out, 'w'), indent=1); print(json.dumps(res, indent=1))
