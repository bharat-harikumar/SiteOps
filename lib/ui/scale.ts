// Pure maths behind the slider and the charts.

/** A percentage a bar or arc can draw: 0 to 100, with nothing known as 0. */
export function clampPercent(value: number | null | undefined): number {
  if (value == null || Number.isNaN(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

/**
 * The scale of a counting slider: how far it goes, how many each mark stands
 * for, and the numbers written under it. Up to 40 there is one mark per
 * person; beyond that each mark is a round number of people.
 */
export function countScale(value: number, floor: 20 | 100 = 20): { max: number; step: number; labels: number[] } {
  let max: number = floor;
  if (Number.isFinite(value) && value > floor) {
    const magnitude = 10 ** Math.floor(Math.log10(value));
    max = [1, 2, 4, 6, 8, 10].map((n) => n * magnitude).find((n) => n >= value) ?? value;
  }
  const step = max <= 40 ? 1 : max <= 100 ? 5 : max / 20;
  return { max, step, labels: [0, 1, 2, 3, 4].map((quarter) => (max * quarter) / 4) };
}
