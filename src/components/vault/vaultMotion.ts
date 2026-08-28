/** Constantes e curvas do motor de scroll do vault, partilhadas entre a cena 3D e a navegação. */

export const INTRO_VH = 1.5;
export const SEG_VH = 3.6;
export const PIECE_COUNT = 6;
export const HOLD_A = 0.3;
export const HOLD_B = 0.7;
export const SCROLL_DAMPING = 0.075;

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

/** 0 = no slot da fila, 1 = totalmente centrada — derivado da plateauCurve. */
export function centerAmount(u: number): number {
  return 1 - Math.abs(plateauCurve(u));
}

/** Progresso normalizado 0..1 da janela de pausa (para a cascata de info). */
export function pauseProgress(u: number): number {
  if (u <= HOLD_A) return 0;
  if (u >= HOLD_B) return 1;
  return (u - HOLD_A) / (HOLD_B - HOLD_A);
}

export const TOTAL_SCROLL_UNITS = 1 + PIECE_COUNT;

/** Converte um scroll local (px, relativo ao topo do wrapper) no valor alvo 0..7. */
export function scrollToTarget(localScrolledPx: number, viewportHeight: number): number {
  const introPx = INTRO_VH * viewportHeight;
  const segPx = SEG_VH * viewportHeight;
  if (localScrolledPx < introPx) {
    return localScrolledPx / introPx;
  }
  const withinSegments = localScrolledPx - introPx;
  const segIndex = Math.min(PIECE_COUNT - 1, Math.floor(withinSegments / segPx));
  const frac = Math.min(1, (withinSegments - segIndex * segPx) / segPx);
  return 1 + segIndex + frac;
}

/** Scroll local (px) que aterra a meio da pausa do capítulo `index` (0..5). */
export function chapterCenterScrollPx(index: number, viewportHeight: number): number {
  const introPx = INTRO_VH * viewportHeight;
  const segPx = SEG_VH * viewportHeight;
  const midU = (HOLD_A + HOLD_B) / 2;
  return introPx + index * segPx + midU * segPx;
}

export function wrapperHeightPx(viewportHeight: number): number {
  return (INTRO_VH + PIECE_COUNT * SEG_VH) * viewportHeight;
}

/** actual (0..7) → { phase, chapterIndex, u } */
export function decomposeScroll(actual: number): {
  phase: "showcase" | "chapter";
  chapterIndex: number;
  u: number;
} {
  if (actual < 1) {
    return { phase: "showcase", chapterIndex: -1, u: Math.min(1, Math.max(0, actual)) };
  }
  const local = actual - 1;
  const chapterIndex = Math.min(PIECE_COUNT - 1, Math.floor(local));
  const u = Math.min(1, Math.max(0, local - chapterIndex));
  return { phase: "chapter", chapterIndex, u };
}
