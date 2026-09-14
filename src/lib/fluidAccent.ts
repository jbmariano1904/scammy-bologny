/**
 * Shared, module-scoped target for the global FluidBackground's ambient tint (Phase 5,
 * 04-tcg-cor-adaptativa.html). A TCG card page calls setFluidAccentTarget(hex) on mount and
 * setFluidAccentTarget(null) on unmount; FluidBackground's own per-frame loop reads
 * getFluidAccentTarget() and eases its uTint uniform toward it at 3.5%/frame — never a hard cut.
 *
 * Brand rule: this only ever touches the ambient background tint. Buttons, badges and UI chrome
 * stay on the Scammy red defined by the design system's --neon tokens, unrelated to this value.
 */

export const BRAND_TINT: [number, number, number] = [1.0, 0.3, 0.16];

let target: [number, number, number] = BRAND_TINT;

export function setFluidAccentTarget(hex: string | null, intensity = 100) {
  if (!hex) {
    target = BRAND_TINT;
    return;
  }
  const rgb = hexToRgb01(hex);
  if (!rgb) {
    target = BRAND_TINT;
    return;
  }
  const t = Math.min(100, Math.max(0, intensity)) / 100;
  target = [
    BRAND_TINT[0] + (rgb[0] - BRAND_TINT[0]) * t,
    BRAND_TINT[1] + (rgb[1] - BRAND_TINT[1]) * t,
    BRAND_TINT[2] + (rgb[2] - BRAND_TINT[2]) * t,
  ];
}

export function getFluidAccentTarget(): [number, number, number] {
  return target;
}

function hexToRgb01(hex: string): [number, number, number] | null {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex.trim());
  if (!m) return null;
  return [parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255];
}
