"""Usage: python tools/perf/lighthouse_routes.py <base-url> <chrome-path> <out.json>
Lighthouse 12.8.2 (npx), mobile form factor, default simulated throttling, all 8 routes; keeps category scores and key metrics only."""
import sys, json, subprocess, os, tempfile, datetime
BASE, CHROME, OUT = sys.argv[1:4]
R = ['', 'technology/', 'platform/', 'research/', 'roadmap/', 'collaborate/', 'about/', 'contact/']
env = dict(os.environ, CHROME_PATH=CHROME); rows = []
for r in R:
    tmp = os.path.join(tempfile.gettempdir(), 'lh.json')
    subprocess.run(f'npx -y lighthouse@12.8.2 {BASE}{r} --quiet --output=json --output-path="{tmp}" --chrome-flags="--headless=new --no-sandbox"', shell=True, env=env, check=True)
    d = json.load(open(tmp, encoding='utf-8')); a = d['audits']
    row = {'route': '/' + r, **{k: round(v['score'] * 100) if v['score'] is not None else None for k, v in d['categories'].items()},
           'lcp_ms': round(a['largest-contentful-paint']['numericValue']), 'tbt_ms': round(a['total-blocking-time']['numericValue']),
           'cls': round(a['cumulative-layout-shift']['numericValue'], 3), 'fcp_ms': round(a['first-contentful-paint']['numericValue']),
           'failing': sorted(k for k, v in a.items() if v.get('score') is not None and v['scoreDisplayMode'] in ('binary', 'metricSavings', 'numeric') and v['score'] < 0.9 and k not in ('largest-contentful-paint', 'total-blocking-time', 'cumulative-layout-shift', 'first-contentful-paint', 'speed-index', 'interactive', 'max-potential-fid'))}
    rows.append(row); print(json.dumps(row))
json.dump({'measured': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'), 'commit': subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip(), 'lighthouse': '12.8.2', 'rows': rows}, open(OUT, 'w'), indent=1)
