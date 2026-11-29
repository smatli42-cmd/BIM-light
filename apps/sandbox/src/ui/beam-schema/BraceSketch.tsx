// Náhled pásku s kótou (připomínka uživatele 2026-11-29: „rameno na vaznici“ nebylo srozumitelné): pohled
// ve svislé rovině vaznice – sloupek s osou, vaznice, pásek pod zadaným úhlem; kóta vodorovně od osy sloupku
// k místu, kde pásek dosedne na spodní líc vaznice, a oblouk úhlu od vodorovné. Hodnoty z info boxu.
// Barvy jen tokeny motivu (styles/beam-schema.css).

const POST_X = 46;
const POST_HALF = 8;
const PURLIN_TOP = 26;
const PURLIN_BOTTOM = 44;
const FLOOR = 132;

const DIM_Y = 12;

const fmt = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');

/** Kóta od osy sloupku k místu spoje s vaznicí (vynášecí čára dolů k vaznici). */
function ArmDim({ x, y, arm }: { x: number; y: number; arm: number }) {
  return (
    <>
      <line class="bs-aux" x1={x} y1={y} x2={x} y2={DIM_Y - 4} />
      <g class="bs-dim">
        <line x1={POST_X} y1={DIM_Y} x2={x} y2={DIM_Y} />
        <line x1={POST_X - 3} y1={DIM_Y + 3} x2={POST_X + 3} y2={DIM_Y - 3} />
        <line x1={x - 3} y1={DIM_Y + 3} x2={x + 3} y2={DIM_Y - 3} />
        <text x={(POST_X + x) / 2} y={DIM_Y - 3}>
          {fmt(arm)}
        </text>
      </g>
    </>
  );
}

export function BraceSketch({ angle, arm, testid }: { angle: number; arm: number; testid?: string }) {
  const a = (Math.min(70, Math.max(20, angle)) * Math.PI) / 180;
  // Délka ramene v obrázku: co nejdelší, ale pásek musí skončit nad podlahou.
  const reach = Math.min(118, (FLOOR - 16 - PURLIN_BOTTOM) / Math.tan(a) + POST_HALF);
  const top = { x: POST_X + reach, y: PURLIN_BOTTOM };
  const low = { x: POST_X + POST_HALF, y: PURLIN_BOTTOM + (reach - POST_HALF) * Math.tan(a) };
  const r = 16;
  const arc = `M${low.x + r} ${low.y} A${r} ${r} 0 0 0 ${low.x + r * Math.cos(a)} ${low.y - r * Math.sin(a)}`;
  return (
    <svg
      class="beam-picture brace-sketch"
      viewBox="0 0 200 140"
      data-testid={testid}
      role="img"
      aria-label={`Pásek: úhel ${fmt(angle)}°, spoj s vaznicí ${fmt(arm)} mm od osy sloupku`}
    >
      <title>
        Vzdálenost spoje s vaznicí = vodorovně od osy sloupku k místu, kde pásek dosedne na vaznici
      </title>
      <rect class="bs-part" x={8} y={PURLIN_TOP} width={186} height={PURLIN_BOTTOM - PURLIN_TOP} />
      <rect
        class="bs-part"
        x={POST_X - POST_HALF}
        y={PURLIN_BOTTOM}
        width={2 * POST_HALF}
        height={FLOOR - PURLIN_BOTTOM}
      />
      <line class="bs-axis" x1={POST_X} y1={DIM_Y - 6} x2={POST_X} y2={FLOOR + 6} />
      <line class="bs-brace" x1={low.x} y1={low.y} x2={top.x} y2={top.y} />
      <line class="bs-aux" x1={low.x} y1={low.y} x2={low.x + r + 8} y2={low.y} />
      <path class="bs-aux" d={arc} />
      <text class="bs-label" x={low.x + r + 4} y={low.y - 4}>
        {fmt(angle)}°
      </text>
      <ArmDim x={top.x} y={top.y} arm={arm} />
      <text class="bs-label" x={POST_X + POST_HALF + 3} y={FLOOR - 4}>
        sloupek
      </text>
      <text class="bs-label" x={150} y={PURLIN_BOTTOM - 5}>
        vaznice
      </text>
      <text class="bs-label bs-on" x={(low.x + top.x) / 2 + 6} y={(low.y + top.y) / 2 + 10}>
        pásek
      </text>
    </svg>
  );
}
