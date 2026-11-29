// Schéma krovu v panelu nástroje Trám (K3, zadání koordinátora 2026-11-29, bod 5): zjednodušená izometrie
// stojaté stolice kreslená v kódu (bez podkladů) s českými popisky; aktivní role je zvýrazněná, klik na prvek
// přepne roli nástroje (a metodu podle role). Samostatný modul – jde nahradit 3D náhledem generátoru.
// Barvy jen přes tokeny motivu (styles/beam-schema.css), funguje ve světlém i tmavém motivu.
import { BEAM_ROLE_NAMES, type BeamRole } from '@bim-light/core';

type P = readonly [number, number, number];
interface Member {
  readonly role: BeamRole;
  readonly a: P;
  readonly b: P;
}

// Krov 6 × 8 m (x podél, y napříč), pozednice z = 0, hřeben z = 4, strop z = −1, vaznice z = 2.
const [L, B, H, ZP] = [6, 8, 4, 2];
const yAt = (z: number) => ((B / 2) * z) / H;

function members(): Member[] {
  const out: Member[] = [];
  const add = (role: BeamRole, a: P, b: P) => out.push({ role, a, b });
  for (const y of [0, B]) add('wallplate', [0, y, 0], [L, y, 0]);
  for (const x of [0, 2, 4, 6]) {
    add('rafter', [x, 0, 0], [x, B / 2, H]);
    add('rafter', [x, B, 0], [x, B / 2, H]);
  }
  for (const y of [yAt(ZP), B - yAt(ZP)]) {
    add('purlin', [0, y, ZP], [L, y, ZP]);
    add('post', [3, y, -1], [3, y, ZP]);
    add('brace', [3, y, ZP - 0.7], [3.7, y, ZP]);
    add('brace', [3, y, ZP - 0.7], [2.3, y, ZP]);
  }
  const zc = ZP + 0.25;
  add('collar', [3, yAt(zc), zc], [3, B - yAt(zc), zc]);
  add('trimmer', [4, yAt(3), 3], [6, yAt(3), 3]);
  return out;
}

const A = (28 * Math.PI) / 180;
const proj = ([x, y, z]: P): [number, number] => [
  x * Math.cos(A) + y * Math.sin(A) * 0.95,
  (y * Math.cos(A) - x * Math.sin(A)) * 0.42 - z,
];

/** Kde stojí popisek role (bod v prostoru) a zarovnání textu. */
const LABELS: Partial<Record<BeamRole, { at: P; anchor: 'start' | 'end' | 'middle' }>> = {
  rafter: { at: [6, 1.2, 1.4], anchor: 'start' },
  wallplate: { at: [6, 0, 0], anchor: 'start' },
  purlin: { at: [6, B - yAt(ZP), ZP], anchor: 'start' },
  post: { at: [3, yAt(ZP), -0.6], anchor: 'end' },
  brace: { at: [2.3, B - yAt(ZP), ZP - 0.5], anchor: 'end' },
  collar: { at: [3, B / 2, ZP + 0.55], anchor: 'middle' },
  trimmer: { at: [5, yAt(3), 3.3], anchor: 'middle' },
};

export function BeamSchema({ active, onPick }: { active: BeamRole; onPick: (r: BeamRole) => void }) {
  const ms = members();
  const pts = ms.flatMap((m) => [proj(m.a), proj(m.b)]);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const pad = 1.2;
  const box = [Math.min(...xs) - pad * 2.2, Math.min(...ys) - pad, 0, 0];
  box[2] = Math.max(...xs) - (box[0] as number) + pad * 2.6;
  box[3] = Math.max(...ys) - (box[1] as number) + pad;
  const line = (m: Member, i: number, cls: string) => {
    const [a, b] = [proj(m.a), proj(m.b)];
    return <line key={`${cls}${i}`} class={cls} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />;
  };
  return (
    <svg
      class="beam-schema"
      data-testid="beam-schema"
      viewBox={box.join(' ')}
      role="img"
      aria-label="Schéma krovu – klikni na prvek"
    >
      {ms.map((m, i) => line(m, i, m.role === active ? 'bs-member bs-on' : 'bs-member'))}
      {ms.map((m, i) => (
        <g key={`h${i}`} data-testid={`beam-schema-${m.role}`} onClick={() => onPick(m.role)}>
          <title>{BEAM_ROLE_NAMES[m.role]}</title>
          {line(m, i, 'bs-hit')}
        </g>
      ))}
      {Object.entries(LABELS).map(([role, l]) => {
        const [x, y] = proj(l.at);
        const on = role === active;
        return (
          <text
            key={role}
            class={on ? 'bs-label bs-on' : 'bs-label'}
            x={x}
            y={y}
            text-anchor={l.anchor}
            onClick={() => onPick(role as BeamRole)}
          >
            {BEAM_ROLE_NAMES[role as BeamRole]}
          </text>
        );
      })}
    </svg>
  );
}
