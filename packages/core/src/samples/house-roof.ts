// Střecha ukázkového domu (rozhodnutí 11, S1): valbová 35° nad 2.NP, referenční čára = vnější líc obvodové
// zdi 465 ve výšce 3000 nad podlahou 2.NP (vršek zdí), přesah 500 mm; obvodové zdi 2.NP připojené ke střeše;
// krov z generátoru (S4b); nárožní krokve jako skupina prvků.
import { vec } from '../geometry/index.ts';
import { endJoinInfo } from '../junction/join-style.ts';
import type { SampleContext } from './types.ts';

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
  // Krov S4b z generátoru (dřív ruční trámy S4a): pozednice, vrcholová vaznice, nárožní krokve, krokve
  // a námětky v rozteči 900, kleštiny ve výšce 2400 nad podlahou 2.NP.
  if (!roofId) return;
  c.run('roofFrame.create', { roofId, collarHeight: 2400 });
  // Skupiny prvků (2026-11-29): nárožní krokve jako skupina „Nároží N1“ (výkaz je počítá po kusech).
  const hips = Object.values(c.model.elements)
    .filter((e) => e.category === 'beam' && e.role === 'hip')
    .map((e) => e.id);
  if (hips.length) c.run('group.create', { memberIds: hips, name: 'Nároží N1' });
}
