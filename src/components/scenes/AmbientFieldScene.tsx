import { useEffect, useRef } from 'react';

/*
 * Lightweight full-bleed shader backgrounds for the quieter pages. One
 * full-screen triangle, one fragment shader, raw WebGL: no Three.js, so these
 * pages stay inside the route JS budget. Each variant carries the page's meaning:
 *   lattice  (About)       calm sparse synaptic lattice; an occasional pulse runs an edge
 *   converge (Collaborate) two hubs; signals converge on each and are exchanged across a bridge
 *   beacon   (Contact)     a low-amplitude beacon; rings expand and a dot field answers faintly
 * Decorative and aria-hidden. Paused offscreen and in hidden tabs; under
 * prefers-reduced-motion one static frame is drawn; without WebGL, or with software WebGL, nothing renders.
 */

export type AmbientVariant = 'lattice' | 'converge' | 'beacon';

interface AmbientFieldSceneProps {
  variant: AmbientVariant;
  /** Overall strength, 0..1. Default keeps text contrast untouched. */
  intensity?: number;
}

const VARIANT_ID: Record<AmbientVariant, number> = { lattice: 0, converge: 1, beacon: 2 };
const STATIC_TIME: Record<AmbientVariant, number> = { lattice: 23.4, converge: 11.7, beacon: 5.2 };

const VERT = /* glsl */ `
  attribute vec2 position;
  void main() { gl_Position = vec4(position, 0.0, 1.0); }
`;

const FRAG = /* glsl */ `
  precision highp float;
  uniform vec2 uRes;
  uniform float uTime;
  uniform int uVariant;
  uniform float uIntensity;
  uniform vec3 uLine;
  uniform vec3 uSignal;
  uniform vec3 uSignal2;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

  // Distance to segment ab; t = position along it.
  float segDist(vec2 p, vec2 a, vec2 b, out float t) {
    vec2 pa = p - a, ba = b - a;
    t = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * t);
  }

  // Fixed-width antialiasing (fwidth is undefined inside the divergent loops below).
  float aa(float d, float w) { float px = 1.0 / uRes.y; return 1.0 - smoothstep(w, w + px * 1.5, d); }

  // ---- About: sparse synaptic lattice --------------------------------------
  const float CELL = 0.16;
  bool nodeOn(vec2 c) { return hash(c + 3.1) < 0.46; }
  vec2 nodePos(vec2 c) { return (c + 0.5 + (vec2(hash(c), hash(c + 7.7)) - 0.5) * 0.55) * CELL; }

  vec4 lattice(vec2 p, float t) {
    vec2 c0 = floor(p / CELL);
    float line = 0.0, dots = 0.0, sig = 0.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 c = c0 + vec2(i, j);
      if (!nodeOn(c)) continue;
      vec2 a = nodePos(c);
      float dn = length(p - a);
      float breathe = 0.6 + 0.4 * sin(t * 0.35 + hash(c) * 6.28);
      dots = max(dots, aa(dn, 0.0042) * breathe);
      vec2 nb[3]; nb[0] = vec2(1, 0); nb[1] = vec2(0, 1); nb[2] = vec2(1, 1);
      for (int k = 0; k < 3; k++) {
        vec2 c2 = c + nb[k];
        if (!nodeOn(c2)) continue;
        if (k == 2 && hash(c + 9.3) > 0.35) continue;
        vec2 b = nodePos(c2);
        float s;
        float d = segDist(p, a, b, s);
        line = max(line, aa(d, 0.0009) * 0.55);
        // Rare, slow pulse along this edge.
        float eh = hash(c * 1.7 + float(k) * 13.1);
        float period = 9.0 + eh * 9.0;
        float ph = fract(t / period + eh);
        float on = step(ph, 0.22);
        float pos = ph / 0.22;
        float g = exp(-pow((s - pos) * 9.0, 2.0)) * exp(-d * d / 0.00003);
        sig = max(sig, g * on);
      }
    }
    return vec4(line, dots, sig, 0.0);
  }

  // ---- Collaborate: converging signal exchange ------------------------------
  vec4 converge(vec2 p, float t, float aspect) {
    vec2 hubA = vec2(aspect * 0.06, 0.02);
    vec2 hubB = vec2(aspect * 0.33, -0.04);
    float line = 0.0, dots = 0.0, sig = 0.0, sig2 = 0.0;
    for (int h = 0; h < 2; h++) {
      vec2 hub = h == 0 ? hubA : hubB;
      for (int i = 0; i < 9; i++) {
        float fi = float(i) + float(h) * 17.0;
        float ang = fi * 2.399 + float(h);
        float len = 0.18 + hash(vec2(fi, 2.0)) * 0.2;
        vec2 a = hub + vec2(cos(ang), sin(ang)) * len;
        float s;
        float d = segDist(p, a, hub, s);
        line = max(line, aa(d, 0.0008) * 0.45);
        dots = max(dots, aa(length(p - a), 0.004));
        // Signals travel inward to the hub.
        float sp = 0.16 + hash(vec2(fi, 5.0)) * 0.1;
        float pos = fract(t * sp + hash(vec2(fi, 9.0)));
        float g = exp(-pow((s - pos) * 14.0, 2.0)) * exp(-d * d / 0.00003);
        if (h == 0) sig = max(sig, g); else sig2 = max(sig2, g);
      }
      float hd = length(p - hub);
      float arrive = 0.75 + 0.25 * sin(t * 1.3 + float(h) * 2.0);
      dots = max(dots, aa(hd, 0.008) * arrive);
      dots = max(dots, aa(abs(hd - 0.024), 0.0008) * 0.7);
    }
    // Bridge: exchange in both directions.
    float s;
    float d = segDist(p, hubA, hubB, s);
    line = max(line, aa(d, 0.0009) * 0.7);
    float ab = exp(-pow((s - fract(t * 0.11)) * 12.0, 2.0)) * exp(-d * d / 0.00004);
    float ba = exp(-pow((s - (1.0 - fract(t * 0.11 + 0.5))) * 12.0, 2.0)) * exp(-d * d / 0.00004);
    sig = max(sig, ab);
    sig2 = max(sig2, ba);
    return vec4(line, dots, sig, sig2);
  }

  // ---- Contact: low-amplitude beacon ----------------------------------------
  vec4 beacon(vec2 p, float t, float aspect) {
    vec2 src = vec2(aspect * 0.28, 0.0);
    float r = length(p - src);
    // Dot field.
    vec2 g = fract(p / 0.05) - 0.5;
    float field = aa(length(g) * 0.05, 0.0016) * 0.5;
    float ring = 0.0, lift = 0.0;
    for (int k = 0; k < 4; k++) {
      float age = mod(t + float(k) * 3.2, 12.8);
      float rad = age * 0.075;
      float amp = exp(-age * 0.28);
      float dd = r - rad;
      ring = max(ring, aa(abs(dd), 0.0008) * amp);
      lift = max(lift, exp(-dd * dd / 0.0012) * amp);
    }
    float core = aa(r, 0.006) * (0.7 + 0.3 * sin(t * 1.96));
    return vec4(field * (0.5 + 1.2 * lift), core, ring, 0.0);
  }

  void main() {
    float aspect = uRes.x / uRes.y;
    vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
    vec4 f;
    if (uVariant == 0) f = lattice(p, uTime);
    else if (uVariant == 1) f = converge(p, uTime, aspect);
    else f = beacon(p, uTime, aspect);

    // Calm the left side, where the page heading sits.
    float xn = gl_FragCoord.x / uRes.x;
    float mask = mix(0.35, 1.0, smoothstep(0.15, 0.6, xn));
    // Fade at top and bottom so the field never meets the nav or content with an edge.
    float yn = gl_FragCoord.y / uRes.y;
    mask *= smoothstep(0.0, 0.25, yn) * smoothstep(1.0, 0.75, yn);

    vec3 col = uLine * (f.x + f.y);
    float alpha = max(f.x, f.y) * 0.55;
    col += uSignal * f.z * 1.4;
    col += uSignal2 * f.w * 1.4;
    alpha = max(alpha, max(f.z, f.w) * 0.9);
    alpha *= mask * uIntensity;
    gl_FragColor = vec4(col / max(max(f.x + f.y, max(f.z, f.w)), 1e-3), alpha);
  }
`;

function readColor(name: string, fallback: string): [number, number, number] {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
  const m = raw.match(/^#([0-9a-f]{6})$/i);
  const hex = m ? m[1] : fallback.slice(1);
  return [
    parseInt(hex.slice(0, 2), 16) / 255,
    parseInt(hex.slice(2, 4), 16) / 255,
    parseInt(hex.slice(4, 6), 16) / 255,
  ];
}

export default function AmbientFieldScene({ variant, intensity = 0.8 }: AmbientFieldSceneProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false, powerPreference: 'low-power', premultipliedAlpha: true });
    if (!gl) return; // No WebGL: the page simply has no ambient field.
    // Software WebGL (no usable GPU): this full-screen shader costs over a second of main thread on a
    // throttled phone profile, so decorative fields are skipped, as without WebGL.
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    if (/SwiftShader|llvmpipe|softpipe|Software/i.test(rendererName)) {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return;
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lite = window.matchMedia('(max-width: 820px), (pointer: coarse)').matches;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, lite ? 1 : 1.5);

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    const program = gl.createProgram()!;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    // Everything after the link. Kept out of the first frame: asking for LINK_STATUS before the GPU has
    // finished compiling blocks the main thread for the whole compile (about 1.4 s in a Lighthouse mobile run).
    const setup = (): (() => void) | undefined => {
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return undefined;
      gl.useProgram(program);

      // One triangle that covers the viewport.
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(program, 'position');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      // Straight-alpha shader output onto a cleared, premultiplied canvas.
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.clearColor(0, 0, 0, 0);

      const u = (name: string) => gl.getUniformLocation(program, name);
      const uRes = u('uRes'), uTime = u('uTime'), uLine = u('uLine'), uSignal = u('uSignal'), uSignal2 = u('uSignal2');
      gl.uniform1i(u('uVariant'), VARIANT_ID[variant]);
      gl.uniform1f(u('uIntensity'), intensity);
      let time = STATIC_TIME[variant];

      canvas.setAttribute('aria-hidden', 'true');
      host.appendChild(canvas);

      const syncTheme = () => {
        gl.uniform3fv(uLine, readColor('--text-subtle', '#475569'));
        gl.uniform3fv(uSignal, readColor('--accent-teal', '#0f766e'));
        gl.uniform3fv(uSignal2, readColor('--signal-amber', '#b45309'));
      };
      syncTheme();

      const draw = () => {
        gl.uniform1f(uTime, time);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };

      const resize = () => {
        const w = host.clientWidth;
        const h = host.clientHeight;
        if (!w || !h) return;
        canvas.width = Math.floor(w * pixelRatio);
        canvas.height = Math.floor(h * pixelRatio);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(uRes, canvas.width, canvas.height);
        draw();
      };
      const ro = new ResizeObserver(resize);
      ro.observe(host);
      resize();

      let visible = true;
      let raf = 0;
      let last = performance.now();
      const loop = (now: number) => {
        time += Math.min((now - last) / 1000, 0.05);
        last = now;
        draw();
        raf = requestAnimationFrame(loop);
      };
      const start = () => {
        if (reduced || raf || !visible || document.hidden) return;
        last = performance.now();
        raf = requestAnimationFrame(loop);
      };
      const stop = () => { cancelAnimationFrame(raf); raf = 0; };

      const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); else stop(); });
      io.observe(host);
      const onVis = () => (document.hidden ? stop() : start());
      document.addEventListener('visibilitychange', onVis);
      const mo = new MutationObserver(() => { syncTheme(); draw(); });
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

      start();
      host.classList.add('is-live');

      return () => {
        stop();
        io.disconnect();
        ro.disconnect();
        mo.disconnect();
        document.removeEventListener('visibilitychange', onVis);
        gl.deleteBuffer(buffer);
      };
    };

    // With KHR_parallel_shader_compile, wait for the compile without blocking; otherwise set up at once.
    const parallel = gl.getExtension('KHR_parallel_shader_compile');
    let teardown: (() => void) | undefined;
    let poll = 0;
    let done = false;
    const tryInit = () => {
      if (done) return;
      if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) { poll = requestAnimationFrame(tryInit); return; }
      done = true;
      teardown = setup();
    };
    tryInit();

    return () => {
      done = true;
      cancelAnimationFrame(poll);
      teardown?.();
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.remove();
    };
  }, [variant, intensity]);

  return <div ref={hostRef} className={`ambient-field ambient-${variant}`} aria-hidden="true" />;
}
