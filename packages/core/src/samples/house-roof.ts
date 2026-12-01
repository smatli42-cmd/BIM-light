// Střecha ukázkového domu (rozhodnutí 11, S1): valbová 35° nad 2.NP, referenční čára = vnější líc obvodové
// zdi 465 ve výšce 3000 nad podlahou 2.NP (vršek zdí), přesah 500 mm; obvodové zdi 2.NP připojené ke střeše;
// krov z generátoru (S4b); nárožní krokve jako skupina prvků; výměna mezi krokvemi (K3); strop podkroví
// napojený na střechu (2026-12-01).
import { vec } from '../geometry/index.ts';
import { endJoinInfo } from '../junction/join-style.ts';
import type { SampleContext } from './types.ts';
import type { Beam } from '../beam/types.ts';

export function houseRoof(c: SampleContext, w: number, h: number) {
  const upper = Object.values(c.model.storeys).find((st) => st.name === '2.NP');
  const typeId = Object.values(c.model.roofTypes).find((t) => t.mark === 'R1')?.id;
  if (!upper || !typeId) return;
  const d = 465;
  const [roofId] = c.run('roof.create', {
    storeyId: upper.id,
    typeId,
    rect: { a: vec(-d, -d), b: vec(w + d, h + d) },
    shape: 'hip',
    slope: 35,
    overhang: 500,
    refOffset: 3000,
  });
  // Střechy S3: obvodové stěny 2.NP mají vršek ke spodnímu líci střechy (vnitřní líc sahá pod krokve).
  const outer = c.type('Obvodová zateplená 465');
  const wallIds = Object.values(c.model.elements)
    .filter((e) => e.category === 'wall' && e.storeyId === upper.id && e.typeId === outer)
    .map((e) => e.id);
  if (roofId && wallIds.length) c.run('wall.attachRoof', { wallIds, roofId });
  // Napojení stěn (2026-11-29): jeden roh 2.NP na tupo – první obvodová zeď je průběžná (info box › Napojení).
  const first = wallIds[0];
  if (first && endJoinInfo(c.model, first, 'start').allowed.includes('through'))
    c.run('wall.setJoinStyle', { wallId: first, end: 'start', style: 'through' });
  if (roofId) atticCeiling(c, upper.id, roofId, w, h);
  // Krov z generátoru – skladba podle schématu uživatele (2026-11-29): stojatá stolice se 2 vaznicemi na
  // sloupcích, vzpěry, dolní a horní kleštiny, hambalek; pozednice, nárožní krokve, krokve a námětky po 900.
  if (!roofId) return;
  c.run('roofFrame.create', { roofId, preset: 'standing2', trussSpacing: 3500 });
  // Skupiny prvků (2026-11-29): nárožní krokve jako skupina „Nároží N1“ (výkaz je počítá po kusech).
  const hips = Object.values(c.model.elements)
    .filter((e) => e.category === 'beam' && e.role === 'hip')
    .map((e) => e.id);
  if (hips.length) c.run('group.create', { memberIds: hips, name: 'Nároží N1' });
  trimmer(c);
}

/** K3: výměna mezi dvěma sousedními krokvemi uprostřed nejdelší roviny (místo pro střešní okno). */
function trimmer(c: SampleContext) {
  const rafters = Object.values(c.model.elements).filter(
    (e): e is Beam => e.category === 'beam' && e.role === 'rafter',
  );
  const len = (b: Beam) => Math.hypot(b.end.x - b.start.x, b.end.y - b.start.y);
  const longest = Math.max(...rafters.map(len));
  const full = rafters.filter((b) => len(b) > longest - 1);
  const d = (b: Beam) => ({ x: (b.end.x - b.start.x) / len(b), y: (b.end.y - b.start.y) / len(b) });
  const first = full[0];
  if (!first) return;
  const dir = d(first);
  const across = (b: Beam) => -dir.y * b.start.x + dir.x * b.start.y;
  const row = full
    .filter((b) => d(b).x * dir.x + d(b).y * dir.y > 0.999)
    .sort((a, b) => across(a) - across(b));
  const [a, b] = [row[Math.floor(row.length / 2) - 1], row[Math.floor(row.length / 2)]];
  if (!a || !b) return;
  const at = { x: a.start.x + (a.end.x - a.start.x) * 0.45, y: a.start.y + (a.end.y - a.start.y) * 0.45 };
  c.run('beam.trimmer', { rafterIds: [a.id, b.id], at });
}

/**
 * Strop podkroví (pokyn uživatele 2026-12-01): S1 nad 2.NP ve výšce +4,300 nad podlahou, nakreslený po
 * vnitřním líci obvodových zdí, napojený na všechny čtyři roviny valbové střechy (slab.joinRoof).
 */
function atticCeiling(c: SampleContext, storeyId: string, roofId: string, w: number, h: number) {
  const typeId = Object.values(c.model.slabTypes).find((t) => t.slabFunction === 'ceiling')?.id;
  if (!typeId) return;
  const [slabId] = c.run('slab.create', {
    storeyId,
    typeId,
    rect: { a: vec(0, 0), b: vec(w, h) },
    topOffset: 4300,
  });
  if (slabId) c.run('slab.joinRoof', { slabId, roofId });
}
