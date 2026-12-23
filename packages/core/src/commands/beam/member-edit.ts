// Úprava hotového pásku a párové kleštiny (připomínka uživatele 2026-11-29: „po kliknutí na hotový pásek
// už nejde změnit úhel ani vzdálenost“). Mění se parametry uloženého umístění (Beam.place) a osa se spočítá
// stejnou funkcí jako při vytvoření (beam/members.ts). Pásek bez uloženého umístění (starší projekt) ho
// dostane ze zakončení konců (sloupek, vaznice). Kleština mění výšku obou fošen páru najednou.
import { braceAxis, inferBracePlace } from '../../beam/brace.ts';
import { collarAxis, inStorey } from '../../beam/members.ts';
import { beamSection } from '../../beam/geometry.ts';
import type { Beam } from '../../beam/types.ts';
import type { Model } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { ANGLE_TEXT, FOOT_TEXT, axisOrFail } from './members.ts';
import { BEAM_IDS, beamOf, lockIfGenerated } from './shared.ts';

const beamIn = (m: Model, id: string) => beamOf(m, id);

export const beamSetBrace = defineCommand<{
  beamIds: string[];
  angle?: number;
  footHeight?: number;
  side?: number;
}>({
  name: 'beam.setBrace',
  label: 'Upravit pásek',
  description:
    'Změní parametry hotových pásků beamIds: angle = ' +
    ANGLE_TEXT +
    ', footHeight = ' +
    FOOT_TEXT +
    ', side = +1 / −1 strana po vaznici. Pásek se přepočítá od sloupku k vaznici (konce k lícům) a dál je ' +
    'sleduje; když vaznici nezasáhne, příkaz vrátí chybu. Pásek bez uloženého umístění ho dostane ze ' +
    'zakončení konců.',
  group: 'Krov',
  params: S.object(
    {
      beamIds: BEAM_IDS,
      angle: S.number(ANGLE_TEXT),
      footHeight: S.number(FOOT_TEXT),
      side: S.number('+1 = ve směru vaznice (začátek → konec), −1 = opačně'),
    },
    ['beamIds'],
  ),
  run(model, p) {
    const out = p.beamIds.map((id) => {
      const b = beamOf(model, id);
      const old = inferBracePlace(model, b) ?? fail('invalid', 'Trám není pásek mezi sloupkem a vaznicí');
      const place = {
        ...old,
        ...(p.angle !== undefined && { angle: p.angle }),
        ...(p.footHeight !== undefined && { footHeight: p.footHeight }),
        ...(p.side !== undefined && { side: p.side >= 0 ? (1 as const) : (-1 as const) }),
      };
      const [post, purlin] = [beamIn(model, place.postId), beamIn(model, place.purlinId)];
      const ax = axisOrFail(
        inStorey(model, braceAxis(model, post, purlin, place, beamSection(model, b).height), post, b),
      );
      return lockIfGenerated({ ...b, ...ax, place });
    });
    return { model: putElements(model, out) };
  },
});

/** Druhá fošna téhož páru (stejné krokve, opačná strana). */
function partner(m: Model, b: Beam): Beam | undefined {
  const p = b.place;
  if (p?.kind !== 'collar') return undefined;
  return Object.values(m.elements).find(
    (e): e is Beam =>
      e.category === 'beam' &&
      e.id !== b.id &&
      e.place?.kind === 'collar' &&
      e.place.side !== p.side &&
      Math.abs(e.place.z - p.z) < 1 &&
      e.place.rafterIds[0] === p.rafterIds[0] &&
      e.place.rafterIds[1] === p.rafterIds[1],
  );
}

export const beamSetCollar = defineCommand<{ beamIds: string[]; z: number }>({
  name: 'beam.setCollar',
  label: 'Upravit kleštinu',
  description:
    'Změní výšku osy párové kleštiny (z nad podlažím první krokve, mm) – obě fošny páru se přepočítají ' +
    'mezi krokvemi (konce k hornímu líci krokví). beamIds = fošny kleštin vytvořených beam.collarPair.',
  group: 'Krov',
  params: S.object({ beamIds: BEAM_IDS, z: S.number('výška osy kleštin nad podlažím (mm)') }, [
    'beamIds',
    'z',
  ]),
  run(model, p) {
    const pairs = p.beamIds.map((id) => beamOf(model, id));
    const all = [
      ...new Map([...pairs, ...pairs.flatMap((b) => partner(model, b) ?? [])].map((b) => [b.id, b])).values(),
    ];
    const out = all.map((b) => {
      const pl = b.place;
      if (pl?.kind !== 'collar') return fail('invalid', 'Trám není fošna párové kleštiny');
      const [a, c] = [beamIn(model, pl.rafterIds[0]), beamIn(model, pl.rafterIds[1])];
      const ax = axisOrFail(
        inStorey(model, collarAxis(model, a, c, p.z, pl.side, beamSection(model, b).width), a, b),
      );
      return lockIfGenerated({ ...b, ...ax, place: { ...pl, z: p.z } });
    });
    return { model: putElements(model, out) };
  },
});
