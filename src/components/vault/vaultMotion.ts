/** Constantes e curvas do motor de scroll do vault, partilhadas entre a cena 3D e a navegação. */

/** Telemóvel = ecrã de toque na vertical. Igual à variante `phone:` do styles.css. */
export const PHONE_QUERY = "(pointer: coarse) and (max-aspect-ratio: 1/1)";

export const INTRO_VH = 1.5;
export const HOLD_A = 0.3;
export const HOLD_B = 0.7;

/**
 * Ritmo do scroll: quantos ecrãs ocupa cada peça e quão depressa a cena segue o scroll. No
 * telemóvel, cada swipe tem de valer mais e a carta tem de acompanhar o dedo. A pausa
 * (HOLD_A/HOLD_B) e a cascata de texto são frações da peça, por isso mantêm as proporções.
 * Cena, navegação e altura do wrapper leem todos o mesmo objeto.
 */
export type VaultPace = { segVh: number; damping: number };
export const DESKTOP_PACE: VaultPace = { segVh: 3.6, damping: 0.075 };
export const PHONE_PACE: VaultPace = { segVh: 2.2, damping: 0.12 };

export function easeInOut(t: number): number {
  const clamped = Math.min(1, Math.max(0, t));
  return clamped < 0.5 ? 2 * clamped * clamped : 1 - Math.pow(-2 * clamped + 2, 2) / 2;
}

/** Curva de movimento com plateau: -1 (a chegar) → 0 (pausa) → 1 (a sair). */
export function plateauCurve(u: number): number {
  if (u <= HOLD_A) return easeInOut(u / HOLD_A) - 1;
  if (u >= HOLD_B) return easeInOut((u - HOLD_B) / (1 - HOLD_B));
  return 0;
}

/** Progresso normalizado 0..1 da janela de pausa (para a cascata de info). */
export function pauseProgress(u: number): number {
  if (u <= HOLD_A) return 0;
  if (u >= HOLD_B) return 1;
  return (u - HOLD_A) / (HOLD_B - HOLD_A);
}

/**
 * Vh reservado à montra inicial. Com uma só peça em curadoria não há leque —
 * o capítulo 0 começa logo no topo da página.
 */
export function introVhFor(pieceCount: number): number {
  return pieceCount > 1 ? INTRO_VH : 0;
}

/** Converte um scroll local (px, relativo ao topo do wrapper) no valor alvo. */
export function scrollToTarget(
  localScrolledPx: number,
  viewportHeight: number,
  pieceCount: number,
  introVh: number,
  segVh: number,
): number {
  const introPx = introVh * viewportHeight;
  const segPx = segVh * viewportHeight;
  if (introPx > 0 && localScrolledPx < introPx) {
    return localScrolledPx / introPx;
  }
  const withinSegments = localScrolledPx - introPx;
  const segIndex = Math.min(pieceCount - 1, Math.floor(withinSegments / segPx));
  const frac = Math.min(1, (withinSegments - segIndex * segPx) / segPx);
  return 1 + segIndex + frac;
}

/** Scroll local (px) que aterra a meio da pausa do capítulo `index`. */
export function chapterCenterScrollPx(
  index: number,
  viewportHeight: number,
  introVh: number,
  segVh: number,
): number {
  const introPx = introVh * viewportHeight;
  const segPx = segVh * viewportHeight;
  const midU = (HOLD_A + HOLD_B) / 2;
  return introPx + index * segPx + midU * segPx;
}

export function wrapperHeightPx(
  viewportHeight: number,
  pieceCount: number,
  introVh: number,
  segVh: number,
): number {
  return (introVh + pieceCount * segVh) * viewportHeight;
}

/** actual → { phase, chapterIndex, u } */
export function decomposeScroll(
  actual: number,
  pieceCount: number,
): {
  phase: "showcase" | "chapter";
  chapterIndex: number;
  u: number;
} {
  if (actual < 1) {
    return { phase: "showcase", chapterIndex: -1, u: Math.min(1, Math.max(0, actual)) };
  }
  const local = actual - 1;
  const chapterIndex = Math.min(pieceCount - 1, Math.floor(local));
  const u = Math.min(1, Math.max(0, local - chapterIndex));
  return { phase: "chapter", chapterIndex, u };
}
