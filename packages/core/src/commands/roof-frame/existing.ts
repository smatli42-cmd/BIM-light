// Stávající (zaměřený) krov z generátoru (S4c, základ 16 a 2): vygenerovat podle typu stolice, plnou vazbu
// posunout na zaměřenou polohu (po hřebeni, výškově) a trámy zamknout – generátor je pak nepřepíše ani při
// změně střechy (nová krytina nad zachovaným krovem). Odemknout = beam.restoreGenerator / restoreAll.
import type { Beam, BeamPoint } from '../../beam/types.ts';
import { putElements } from '../../model/update.ts';
import { frameBeams, frameOfRoof } from '../../roof-frame/generate.ts';
import { frameTrusses, trussRidge } from '../../roof-frame/truss-list.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

const lock = (b: Beam): Beam => (b.generator ? { ...b, generator: { ...b.generator, locked: true } } : b);

export const roofFrameLock = defineCommand<{ roofId: string; beamIds?: string[] }>({
  name: 'roofFrame.lock',
  label: 'Zamknout krov',
  description:
    'Zamkne trámy krovu střechy roofId (všechny, nebo jen beamIds) – generátor je pak nepřepočítá (stávající ' +
    'zaměřený krov zůstane, i když se změní střecha). Odemknout: beam.restoreGenerator nebo roofFrame.update ' +
    'restoreAll.',
  group: 'Krov',
  params: S.object({ roofId: S.id, beamIds: { type: 'array', items: S.id } }, ['roofId']),
  run(model, p) {
    const f = frameOfRoof(model, p.roofId) ?? fail('not-found', `Střecha ${p.roofId} nemá krov`);
    const all = frameBeams(model, f.id);
    const ids = new Set(p.beamIds ?? all.map((b) => b.id));
    for (const id of ids)
      if (!all.some((b) => b.id === id)) fail('invalid', `Trám ${id} nepatří krovu střechy ${p.roofId}`);
    return { model: putElements(model, all.filter((b) => ids.has(b.id)).map(lock)) };
  },
});

const move = (p: BeamPoint, dx: number, dy: number, dz: number): BeamPoint => ({
  ...p,
  x: p.x + dx,
  y: p.y + dy,
  z: p.z + dz,
});

interface MoveTruss {
  roofId: string;
  truss: string;
  along?: number;
  to?: number;
  dz?: number;
}

export const roofFrameMoveTruss = defineCommand<MoveTruss>({
  name: 'roofFrame.moveTruss',
  label: 'Posunout plnou vazbu',
  description:
    'Posune celou plnou vazbu krovu (sloupky, pásky, vzpěry, kleštiny, hambalek – roofFrame.trusses) po ' +
    'hřebeni o along mm nebo na polohu to mm od začátku hřebene a svisle o dz mm (zaměření stávajícího ' +
    'krovu); posunuté trámy se zamknou.',
  group: 'Krov',
  params: S.object(
    {
      roofId: S.id,
      truss: { type: 'string', description: 'klíč vazby z roofFrame.trusses' },
      along: S.number('posun po hřebeni (mm, + ve směru hřebene)'),
      to: S.number('nová poloha vazby od začátku hřebene (mm); přednost před along'),
      dz: S.number('svislý posun (mm)'),
    },
    ['roofId', 'truss'],
  ),
  run(model, p) {
    const f = frameOfRoof(model, p.roofId) ?? fail('not-found', `Střecha ${p.roofId} nemá krov`);
    const t =
      frameTrusses(model, f).find((x) => x.truss === p.truss) ??
      fail('not-found', `Krov nemá plnou vazbu ${p.truss} (roofFrame.trusses)`);
    const r = trussRidge(model, f, p.truss) ?? fail('invalid', 'Hřeben vazby ve střeše už není');
    const k = p.to !== undefined ? p.to - t.along : (p.along ?? 0);
    const [dx, dy, dz] = [r.d.x * k, r.d.y * k, p.dz ?? 0];
    const moved = t.beamIds.map((id) => {
      const b = model.elements[id] as Beam;
      return lock({ ...b, start: move(b.start, dx, dy, dz), end: move(b.end, dx, dy, dz) });
    });
    return { model: putElements(model, moved) };
  },
});
