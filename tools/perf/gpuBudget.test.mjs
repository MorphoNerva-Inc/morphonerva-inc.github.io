// MORP-184 contract tests for the shared GPU budget (node:test, no deps).
// Node strips the erasable types in gpuBudget.ts natively — no build step.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DPR_CAP_DESKTOP, DPR_CAP_LITE, canvasGlAttribs, gpuBudget,
} from '../../src/components/heroes/shared/gpuBudget.ts';

describe('gpuBudget (MORP-184 laptop caps)', () => {
  it('caps desktop DPR at 1.5 even when the device reports 2-3', () => {
    assert.equal(gpuBudget({ lite: false, dpr: 2 }).dpr[1], DPR_CAP_DESKTOP);
    assert.equal(gpuBudget({ lite: false, dpr: 3 }).dpr[1], DPR_CAP_DESKTOP);
    assert.ok(DPR_CAP_DESKTOP <= 1.5);
  });
  it('caps lite DPR at 1.25', () => {
    assert.equal(gpuBudget({ lite: true, dpr: 3 }).dpr[1], DPR_CAP_LITE);
  });
  it('never exceeds the device DPR on 1x screens', () => {
    assert.equal(gpuBudget({ lite: false, dpr: 1 }).dpr[1], 1);
  });
  it('forbids heavy post on high-DPR laptops, weak CPUs, save-data', () => {
    assert.equal(gpuBudget({ lite: false, dpr: 2.5 }).heavyPost, false);
    assert.equal(gpuBudget({ lite: false, dpr: 2, cores: 4 }).heavyPost, false);
    assert.equal(gpuBudget({ lite: false, dpr: 2, saveData: true }).heavyPost, false);
  });
  it('allows heavy post only on capable desktop configs', () => {
    const b = gpuBudget({ lite: false, dpr: 2, cores: 8, deviceMemGB: 16 });
    assert.equal(b.heavyPost, true);
  });
  it('lite tier never gets heavy post', () => {
    assert.equal(gpuBudget({ lite: true, dpr: 1 }).heavyPost, false);
  });
  it('keeps MSAA off the default framebuffer and off high-performance', () => {
    for (const lite of [true, false]) {
      const g = canvasGlAttribs(lite);
      assert.equal(g.antialias, false);
      assert.notEqual(g.powerPreference, 'high-performance');
    }
  });
});
