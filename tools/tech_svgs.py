"""Own explainer illustrations for the Technology page (made-up example values, not measurements).

Usage: python tools/tech_svgs.py assets/images
"""
import random
import sys

out_dir = sys.argv[1]
BG = ('<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">'
      '<stop offset="0" stop-color="#070b18"/><stop offset="1" stop-color="#14204a"/>'
      '</linearGradient></defs><rect width="{W}" height="{H}" fill="url(#bg)"/>')
FONT = 'font-family="Inter,Segoe UI,Helvetica,Arial,sans-serif"'
RM = '@media (prefers-reduced-motion:reduce){*{animation:none!important}.wipe{display:none}}'

# 1. Integrate-and-fire neuron
W, H = 1400, 600
random.seed(7)
T = 200
inputs = [sorted(random.sample(range(10, T - 10), k)) for k in (9, 6, 11)]
v, vs, outs = 0.0, [], []
for t in range(T):
    v *= 0.965
    v += sum(0.24 for row in inputs if t in row)
    if v >= 1.0:
        outs.append(t)
        vs.append(1.15)
        v = 0.0
    else:
        vs.append(v)
x0, x1 = 230, 1340


def X(t):
    return x0 + (x1 - x0) * t / (T - 1)


g = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" role="img" '
     'aria-label="Illustration of a spiking neuron: input events nudge the membrane potential up, it leaks back '
     'down, and when it crosses the threshold the neuron fires one output spike and resets (made-up example values)" '
     f'{FONT}>', BG.format(W=W, H=H)]
cols = ['#7ab8ff', '#9d8cff', '#5fd1c6']
g.append('<text x="40" y="95" fill="#c9d6f2" font-size="22" font-weight="600">Input events</text>')
for r, row in enumerate(inputs):
    y = 60 + r * 34
    g.append(f'<line x1="{x0}" y1="{y}" x2="{x1}" y2="{y}" stroke="#8aa4d6" stroke-opacity="0.15"/>')
    for t in row:
        g.append(f'<line x1="{X(t):.1f}" y1="{y-12}" x2="{X(t):.1f}" y2="{y+12}" stroke="{cols[r]}" '
                 'stroke-width="4" stroke-linecap="round"/>')
vy0, vy1 = 470, 210


def VY(val):
    return vy0 - (vy0 - vy1) * val / 1.15


g.append(f'<text x="40" y="{VY(0.55):.0f}" fill="#c9d6f2" font-size="22" font-weight="600">Membrane</text>'
         f'<text x="40" y="{VY(0.55)+28:.0f}" fill="#c9d6f2" font-size="22" font-weight="600">potential</text>')
g.append(f'<line x1="{x0}" y1="{VY(1):.1f}" x2="{x1}" y2="{VY(1):.1f}" stroke="#f778ba" stroke-width="2" '
         'stroke-dasharray="10 8"/>')
g.append(f'<text x="{x1}" y="{VY(1)-12:.1f}" fill="#f778ba" font-size="20" text-anchor="end">threshold</text>')
g.append(f'<line x1="{x0}" y1="{vy0}" x2="{x1}" y2="{vy0}" stroke="#8aa4d6" stroke-opacity="0.3"/>')
pts = ' '.join(f'{X(t):.1f},{VY(val):.1f}' for t, val in enumerate(vs))
g.append(f'<polyline points="{pts}" fill="none" stroke="#e6edff" stroke-width="3.5" stroke-linejoin="round"/>')
g.append('<text x="40" y="548" fill="#c9d6f2" font-size="22" font-weight="600">Output spikes</text>')
for t in outs:
    g.append(f'<line x1="{X(t):.1f}" y1="515" x2="{X(t):.1f}" y2="565" stroke="#f778ba" stroke-width="5" '
             'stroke-linecap="round"/>')
    g.append(f'<circle cx="{X(t):.1f}" cy="{VY(1.15):.1f}" r="7" fill="#f778ba"/>')
# reveal wipe: a background-coloured cover that shrinks left-to-right, so the trace "plays" in time
g.append(f'<rect class="wipe" x="{x0-10}" y="30" width="{x1-x0+30}" height="560" fill="#101a3c"/>')
g.append('<style>.wipe{transform-box:fill-box;transform-origin:right;animation:wipe 8s ease-in-out infinite}'
         '@keyframes wipe{0%{transform:scaleX(1)}65%{transform:scaleX(0)}100%{transform:scaleX(0)}}' + RM + '</style>')
g.append('</svg>')
with open(f'{out_dir}/tech-neuron.svg', 'w', encoding='utf-8', newline='\n') as f:
    f.write('\n'.join(g))

# 2. Frames vs events, on one shared time axis
W, H = 1400, 720
N, cell = 10, 22
FW = N * cell
gap = (1240 - 4 * FW) / 3


def inside(i, j, fr):
    cx, cy = 2.5 + fr * 1.6, 5.0
    return (i + .5 - cx) ** 2 + (j + .5 - cy) ** 2 < 6.5


def fx(fr):
    return 80 + fr * (FW + gap)


g = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" role="img" '
     'aria-label="Illustration: a frame camera sends every pixel on every tick, while an event sensor sends only '
     f'the pixels that change between ticks, here the edges of a moving ball (made-up example)" {FONT}>', BG.format(W=W, H=H)]
g.append('<text x="80" y="62" fill="#e6edff" font-size="26" font-weight="700">Frame camera</text>'
         '<text x="290" y="62" fill="#9fb2d9" font-size="20">sends every pixel on every tick</text>')
for fr in range(4):
    ox, oy = fx(fr), 90
    g.append(f'<g class="fr" style="animation-delay:{fr*0.7:.1f}s">')
    g.append(f'<rect x="{ox-4}" y="{oy-4}" width="{FW+8}" height="{FW+8}" rx="4" fill="#0b1228" stroke="#4a5f8f"/>')
    for i in range(N):
        for j in range(N):
            c = '#cfd9f3' if inside(i, j, fr) else '#2c3d66'
            g.append(f'<rect x="{ox+i*cell+1}" y="{oy+j*cell+1}" width="{cell-2}" height="{cell-2}" rx="2" fill="{c}"/>')
    g.append(f'<text x="{ox+FW/2:.0f}" y="{oy+FW+30}" fill="#9fb2d9" font-size="18" text-anchor="middle">tick {fr+1}</text>')
    g.append('</g>')
ey = 420
g.append(f'<text x="80" y="{ey-22}" fill="#e6edff" font-size="26" font-weight="700">Event sensor</text>'
         f'<text x="282" y="{ey-22}" fill="#9fb2d9" font-size="20">sends only the pixels that changed</text>')
g.append(f'<rect x="76" y="{ey}" width="1248" height="{FW+8}" rx="4" fill="#0b1228" stroke="#4a5f8f"/>')
k = 0
for fr in range(1, 4):
    bx = (fx(fr - 1) + FW + fx(fr)) / 2 - FW / 2  # centred between the two ticks it compares
    for i in range(N):
        for j in range(N):
            a, b = inside(i, j, fr - 1), inside(i, j, fr)
            if a != b:
                col = '#7ab8ff' if b else '#f778ba'
                g.append(f'<circle class="ev" style="animation-delay:{fr*0.7:.1f}s" cx="{bx+i*cell+cell/2:.1f}" '
                         f'cy="{ey+4+j*cell+cell/2:.1f}" r="7.5" fill="{col}"/>')
                k += 1
ly = ey + FW + 50
g.append(f'<circle cx="90" cy="{ly}" r="7.5" fill="#7ab8ff"/><text x="106" y="{ly+7}" fill="#c9d6f2" font-size="19">got brighter</text>')
g.append(f'<circle cx="250" cy="{ly}" r="7.5" fill="#f778ba"/><text x="266" y="{ly+7}" fill="#c9d6f2" font-size="19">got darker</text>')
g.append(f'<text x="1320" y="{ly+7}" fill="#9fb2d9" font-size="19" text-anchor="end">'
         f'same motion: 4 &#215; {N*N} pixel values as frames, {k} events &#8594; time</text>')
g.append('<style>.ev{animation:pop 2.8s ease-out infinite both}'
         '@keyframes pop{0%{opacity:0}12%{opacity:1}100%{opacity:1}}'
         '.fr{animation:tick 2.8s steps(1) infinite}@keyframes tick{0%{opacity:.6}25%{opacity:1}100%{opacity:1}}'
         + RM + '</style>')
g.append('</svg>')
with open(f'{out_dir}/tech-sensor.svg', 'w', encoding='utf-8', newline='\n') as f:
    f.write('\n'.join(g))
print('output spikes at', outs, '| events', k)
