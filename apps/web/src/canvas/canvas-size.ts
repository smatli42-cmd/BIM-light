/**
 * Rozměr plátna podle rámečku a hustoty pixelů displeje; výřez dostane velikost v bodech stránky. Počítá se
 * z hran zaokrouhlených na pixely displeje, stejně jako plátno umístí prohlížeč: rozdíl jediného pixelu by
 * kresbu roztáhl a rozmazal (poloviční body na 100 %, zvětšení Windows 125 %).
 */
export function fitCanvas(canvas: HTMLCanvasElement, v?: { resize(width: number, height: number): void }) {
  const ratio = window.devicePixelRatio || 1;
  const { left, top, right, bottom, width, height } = canvas.getBoundingClientRect();
  canvas.width = Math.round(right * ratio) - Math.round(left * ratio);
  canvas.height = Math.round(bottom * ratio) - Math.round(top * ratio);
  v?.resize(width, height);
}
