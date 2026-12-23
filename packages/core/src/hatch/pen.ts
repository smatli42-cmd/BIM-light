// Pero šrafy: obrazovka předá canvas, export do PDF svoje.
/** Kreslicí plocha šrafy: část plátna canvas, kterou má i pero PDF (osa y dolů). */
export interface HatchPen {
  strokeStyle: unknown;
  fillStyle: unknown;
  lineDashOffset: number;
  setLineDash(dash: number[]): void;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  closePath(): void;
  arc(x: number, y: number, r: number, from: number, to: number): void;
  stroke(): void;
  fill(): void;
  fillRect(x: number, y: number, w: number, h: number): void;
}
