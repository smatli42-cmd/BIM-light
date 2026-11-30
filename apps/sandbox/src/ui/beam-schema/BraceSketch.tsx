// Náhled pásku s kótou (pokyn uživatele 2026-11-30: pásek se zadává výškou spodní hrany pásku napojené na
// sloupek od podlahy a úhlem): pohled ve svislé rovině vaznice – podlaha, sloupek s osou, vaznice, pásek pod
// zadaným úhlem; svislá kóta od podlahy ke spodní hraně pásku na líci sloupku a oblouk úhlu od vodorovné.
// Horní konec pásku se dopočítá k vaznici. Hodnoty z info boxu; barvy jen tokeny motivu (beam-schema.css).

const POST_X = 52;
const POST_HALF = 8;
const PURLIN_TOP = 18;
const PURLIN_BOTTOM = 36;
const FLOOR = 128;
/** Výška průřezu pásku v obrázku. */
const BAND = 8;
const DIM_X = 22;

const fmt = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');

/** Svislá kóta od podlahy ke spodní hraně pásku na líci sloupku. */
function HeightDim({ y, value }: { y: number; value: number }) {
  const mid = (FLOOR + y) / 2;
  return (
    <>
      <line class="bs-aux" x1={POST_X + POST_HALF} y1={y} x2={DIM_X - 4} y2={y} />
      <g class="bs-dim" data-testid="brace-sketch-height">
        <line x1={DIM_X} y1={FLOOR} x2={DIM_X} y2={y} />
        <line x1={DIM_X - 3} y1={FLOOR + 3} x2={DIM_X + 3} y2={FLOOR - 3} />
        <line x1={DIM_X - 3} y1={y + 3} x2={DIM_X + 3} y2={y - 3} />
        <text x={DIM_X - 3} y={mid} transform={`rotate(-90 ${DIM_X - 3} ${mid})`}>
          {fmt(value)}
        </text>
      </g>
    </>
  );
}

/** Vaznice, sloupek s osou, podlaha a popisky (nemění se se zadáním). */
function Frame() {
  return (
    <>
      <rect class="bs-part" x={8} y={PURLIN_TOP} width={186} height={PURLIN_BOTTOM - PURLIN_TOP} />
      <rect
        class="bs-part"
        x={POST_X - POST_HALF}
        y={PURLIN_BOTTOM}
        width={2 * POST_HALF}
        height={FLOOR - PURLIN_BOTTOM}
      />
      <line class="bs-axis" x1={POST_X} y1={PURLIN_TOP - 6} x2={POST_X} y2={FLOOR + 6} />
      <line class="bs-floor" x1={8} y1={FLOOR} x2={194} y2={FLOOR} />
      <text class="bs-label" x={POST_X + POST_HALF + 3} y={FLOOR - 4}>
        sloupek
      </text>
      <text class="bs-label" x={150} y={PURLIN_TOP - 4}>
        vaznice
      </text>
      <text class="bs-label" x={150} y={FLOOR + 10}>
        podlaha
      </text>
    </>
  );
}

export function BraceSketch({
  angle,
  footHeight,
  testid,
}: {
  angle: number;
  footHeight: number;
  testid?: string;
}) {
  const a = (Math.min(70, Math.max(20, angle)) * Math.PI) / 180;
  const tan = Math.tan(a);
  const x0 = POST_X + POST_HALF;
  // Spodní hrana na líci sloupku: co nejníž, ale pásek musí skončit na vaznici uvnitř obrázku.
  const y0 = Math.min(FLOOR - 26, PURLIN_BOTTOM + BAND / Math.cos(a) + (186 - x0) * tan * 0.7);
  const t = BAND / Math.cos(a);
  const reach = (y: number) => x0 + (y - PURLIN_BOTTOM) / tan;
  const band = `${x0},${y0} ${reach(y0)},${PURLIN_BOTTOM} ${reach(y0 - t)},${PURLIN_BOTTOM} ${x0},${y0 - t}`;
  const r = 16;
  const arc = `M${x0 + r} ${y0} A${r} ${r} 0 0 0 ${x0 + r * Math.cos(a)} ${y0 - r * Math.sin(a)}`;
  return (
    <svg
      class="beam-picture brace-sketch"
      viewBox="0 0 200 140"
      data-testid={testid}
      role="img"
      aria-label={`Pásek: spodní hrana na sloupku ${fmt(footHeight)} mm od podlahy, úhel ${fmt(angle)}°`}
    >
      <title>
        Výška napojení = od podlahy ke spodní hraně pásku v místě, kde protne líc sloupku; horní konec se
        dopočítá k vaznici
      </title>
      <Frame />
      <polygon class="bs-part bs-brace-band" points={band} />
      <line class="bs-brace" x1={x0} y1={y0} x2={reach(y0)} y2={PURLIN_BOTTOM} />
      <line class="bs-aux" x1={x0} y1={y0} x2={x0 + r + 8} y2={y0} />
      <path class="bs-aux" d={arc} />
      <text class="bs-label" x={x0 + r + 4} y={y0 + 10}>
        {fmt(angle)}°
      </text>
      <HeightDim y={y0} value={footHeight} />
      <text class="bs-label bs-on" x={(x0 + reach(y0)) / 2 + 8} y={(y0 + PURLIN_BOTTOM) / 2 + 10}>
        pásek
      </text>
    </svg>
  );
}
