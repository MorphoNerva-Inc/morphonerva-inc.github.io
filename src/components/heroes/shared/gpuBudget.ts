// MORP-184 shared GPU budget: one place that decides DPR caps and whether the
// heavy post-processing tier (DepthOfField, 4x MSAA) is allowed.
//
// Lab finding: the desktop hero tier (DPR up to 1.75 x multisampling 4 x
// DepthOfField bokeh) is gated only on viewport width / coarse pointer, so a
// laptop with a wide CSS viewport, a fine pointer and DPR 2-3 gets the
// heaviest config on integrated graphics. These helpers let every scene apply
// the same caps. Pure functions — safe to unit-test in node.

export interface GpuBudgetInput {
  /** True for small screens / touch (matches the existing 820px + coarse-pointer gate). */
  lite: boolean;
  /** window.devicePixelRatio. Defaults to 1 (SSR-safe). */
  dpr?: number;
  /** navigator.connection.saveData / Save-Data header. */
  saveData?: boolean;
  /** navigator.hardwareConcurrency. */
  cores?: number;
  /** navigator.deviceMemory (GB). */
  deviceMemGB?: number;
}

export interface GpuBudget {
  /** R3F `dpr` prop value: [min, max] backing-store multiplier. */
  dpr: [number, number];
  /** False => skip DepthOfField / MSAA resolve, use the lite composer chain. */
  heavyPost: boolean;
  /** Human-readable reason, for REPORT.md receipts. */
  why: string;
}

/** Absolute ceiling: no scene may exceed DPR 1.5 (was 1.75 on hero/neuron). */
export const DPR_CAP_DESKTOP = 1.5;
/** Small/touch screens stay cheaper. */
export const DPR_CAP_LITE = 1.25;

export function gpuBudget(input: GpuBudgetInput): GpuBudget {
  const dpr = input.dpr ?? 1;
  const cap = input.lite ? DPR_CAP_LITE : DPR_CAP_DESKTOP;
  const reasons: string[] = [input.lite ? 'lite tier' : 'desktop tier'];
  if (dpr > 2) reasons.push(`dpr ${dpr} > 2`);
  const weakCpu = input.cores !== undefined && input.cores <= 4;
  const weakMem = input.deviceMemGB !== undefined && input.deviceMemGB <= 4;
  if (weakCpu) reasons.push(`${input.cores} cores`);
  if (weakMem) reasons.push(`${input.deviceMemGB}GB mem`);
  if (input.saveData) reasons.push('save-data');
  const heavyPost =
    !input.lite && dpr <= 2 && !weakCpu && !weakMem && !input.saveData;
  if (!heavyPost && reasons.length === 1) reasons.push('heavy post off');
  return { dpr: [1, Math.min(dpr, cap)], heavyPost, why: reasons.join('; ') };
}

/** Conservative WebGL context attributes for pages with several islands. */
export function canvasGlAttribs(lite: boolean): {
  antialias: boolean;
  alpha: boolean;
  stencil: boolean;
  powerPreference: WebGLPowerPreference;
} {
  return {
    // Post-processing chains do their own AA via multisampling; MSAA on the
    // default framebuffer doubles the resolve cost on integrated GPUs.
    antialias: false,
    alpha: true,
    stencil: false,
    // 'high-performance' forces the discrete GPU on dual-GPU laptops (heat,
    // battery, switch jank). Scenes already readable on integrated graphics
    // should stay there; the OS upgrades the tier when the page needs it.
    powerPreference: lite ? 'low-power' : 'default',
  };
}
