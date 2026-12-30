/** Rozměr plátna podle rámečku a hustoty pixelů displeje; výřez dostane velikost v bodech stránky. */
export function fitCanvas(canvas: HTMLCanvasElement, v: { resize(width: number, height: number): void }) {
  const ratio = window.devicePixelRatio || 1;
  const { width, height } = canvas.getBoundingClientRect();
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  v.resize(width, height);
}
