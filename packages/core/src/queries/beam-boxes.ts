// Dotaz na kaslíky na trám: rozměr, skladba, navázání na podhled a upozornění. Stejný výpočet jako kresba a řez.
import { boxIssues } from '../beam-box/check.ts';
import { partNames } from '../beam-box/part-names.ts';
import { solvedBox, type BoxSolved } from '../beam-box/solve.ts';
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;
const JOINS = { flat: 'rovný podhled', slope: 'šikmina', wall: 'stěna', open: 'bez podhledu' } as const;

function row(m: Model, s: BoxSolved) {
  const { box, hull } = s;
  const base = m.storeys[box.storeyId]?.elevation ?? 0;
  const side = (key: 'left' | 'right') => [
    ...new Set(s.spans.map((p) => `${JOINS[p[key].join]}${p[key].face ? ', čelo' : ''}`)),
  ];
  const names = partNames(m, s.parts);
  return {
    id: box.id,
    storeyId: box.storeyId,
    status: box.status,
    beamIds: box.host.kind === 'beams' ? box.host.beamIds : [],
    width: r1(s.width),
    widths: s.widths.map(r1),
    widthFrom:
      box.host.kind === 'beams' && box.width === undefined && !s.parts.some((p) => p.manual)
        ? 'trám'
        : 'ručně',
    parts: s.parts.map((p, i) => ({
      ...{ name: names[i] ?? '', beamIds: p.beamIds, length: r1(p.length) },
      ...{ width: r1(p.width), widthFrom: p.manual ? 'ručně' : 'trám', autoWidth: r1(p.auto) },
    })),
    bottom: r1(s.bottom - base),
    bottomFrom: box.bottom === undefined ? 'trám' : 'ručně',
    underBeam: hull.z0 === null ? null : r1(hull.z0 - s.bottom),
    gaps: box.gaps,
    length: r1(s.spans.reduce((a, p) => a + p.s1 - p.s0, 0)),
    layers: s.layers.map((l) => ({
      material: m.materials[l.materialId]?.name ?? '',
      thickness: l.thickness,
    })),
    layersFrom: box.typeId || box.boards || box.vapour !== undefined ? 'ručně' : 'podhled',
    left: side('left'),
    right: side('right'),
    upTo: { left: box.upTo?.left ?? 'ceiling', right: box.upTo?.right ?? 'ceiling' },
    issues: boxIssues(m, s).map((i) => i.message),
  };
}

export const beamBoxListQuery = defineQuery<{ storeyId?: Id; beamBoxId?: Id }, ReturnType<typeof row>[]>({
  name: 'beamBox.list',
  label: 'Kaslíky na trám',
  group: 'Podhledy',
  description:
    'Kaslíky kolem trámů pod podhledem: vnější šířka (width = největší; widths = všechny po délce, víc než jedna, když je ocel nebo trám jen na části délky), dno nad podlahou podlaží a kolik je pod trámem, parts = části po délce podle trámů v nich (name, beamIds pro partWidths v beamBox.update, šířka, kolik by byla podle trámu), mezery, délka, vrstvy, na co ' +
    'navazuje levá a pravá strana ve směru osy trámu, co dojde k čelu v šikmině (upTo: ceiling = rovný strop, slope = šikmina), a upozornění. widthFrom / bottomFrom / layersFrom říká, co je zadané ručně.',
  params: S.object({ storeyId: S.id, beamBoxId: S.id }, []),
  run(m, p) {
    if (p.beamBoxId && !m.beamBoxes[p.beamBoxId]) fail('not-found', `Kaslík ${p.beamBoxId} neexistuje`);
    return Object.values(m.beamBoxes)
      .filter((b) => (!p.storeyId || b.storeyId === p.storeyId) && (!p.beamBoxId || b.id === p.beamBoxId))
      .flatMap((b) => {
        const s = solvedBox(m, b.id);
        return s ? [row(m, s)] : [];
      });
  },
});
