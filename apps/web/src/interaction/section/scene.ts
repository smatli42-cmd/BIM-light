// Malá scéna pro testy okna řezu: místnost 6 × 4 m s oknem a stropem (ukázka rezy-uchopy), Řez A. Souřadnice
// výkresu: levá stěna u 2000–2300, pravá 5700–6000, zadní stěna za řezem mezi nimi, okno z 900–2400 v levé
// stěně, strop z 2740–3000 (u 1700–6300). Prázdné místo: u 1000, z 1500.
import { driveSection, sampleSession, sectionNamed } from '../../testing/section-driver.ts';

export const EMPTY = { x: 1000, y: 1500 };

export function room() {
  const s = sampleSession('rezy-uchopy');
  const sec = sectionNamed(s.model, 'Řez A');
  const d = driveSection(s, sec.id);
  const walls = Object.values(s.model.elements).filter((e) => e.category === 'wall');
  const slab = Object.values(s.model.elements).find((e) => e.category === 'slab')?.id ?? '';
  const win = Object.keys(s.model.openings)[0] ?? '';
  // Pořadí stěn ukázky dokola: s oknem (levá v řezu), za zády řezu, pravá, zadní (vidět za řezem).
  const [left, , right, back] = walls.map((w) => w.id) as [string, string, string, string];
  return { s, d, sec, left, back, right, slab, win };
}

/** Totéž navíc s anotacemi: výšková kóta na horním líci stropu, délková kóta výšky (u 6600), popis stropu a čára. */
export function dimensioned() {
  const r = room();
  const edge = (elementId: string, e: 'top' | 'bottom') => ({ kind: 'edge', elementId, edge: e });
  const made = (name: string, params: unknown): string => {
    const x = r.s.run(name, params);
    if (!x.ok) throw new Error(x.error.message);
    return x.created[0] as string;
  };
  const level = made('levelDim.create', { sectionId: r.sec.id, ref: edge(r.slab, 'top'), at: 5000 });
  const dim = made('sectionDim.create', {
    sectionId: r.sec.id,
    a: edge(r.right, 'bottom'),
    b: edge(r.slab, 'bottom'),
    offset: 6600,
  });
  const tag = made('compositionTag.create', {
    sectionId: r.sec.id,
    elementId: r.slab,
    at: { x: 3000, y: 2800 },
    points: [
      { x: 3000, y: 3600 },
      { x: 3500, y: 3600 },
    ],
  });
  const line = made('draft.create', {
    sectionId: r.sec.id,
    shape: { kind: 'line', a: { x: 500, y: 500 }, b: { x: 1500, y: 500 } },
  });
  r.d.names();
  return { ...r, level, dim, tag, line };
}
