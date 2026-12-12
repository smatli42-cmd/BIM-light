// Dotaz pro AI: atika a oplechování koruny stěny (STAV-plocha-strecha P2).
import { S } from '../commands/schema.ts';
import { wallOf } from '../commands/lookup.ts';
import { wallCopingReport } from '../parapet/report.ts';
import { defineQuery } from './types.ts';

export const wallCoping = defineQuery<{ wallId: string }, unknown>({
  name: 'wall.coping',
  label: 'Oplechování a atika',
  description:
    'Oplechování koruny stěny: nastavení (materialId, outside, inside mm, slope °), název materiálu, vršek ' +
    'stěny a výška vnější a vnitřní hrany plechu (mm nad ±0); parapet = ploché střechy, jejichž je stěna ' +
    'atikou (hrana desky navázaná na stěnu): aboveSurface = koruna nad povrchem střechy (mm), upturn = ' +
    'vytažení hydroizolace z typu, membrane = skladba má hydroizolaci, walkable = pochozí; issues = nálezy ' +
    'kontroly (parapet nízká atika, fallGuard chybí ochrana 1000 mm).',
  group: 'Plochá střecha',
  params: S.object({ wallId: S.id }, ['wallId']),
  run: (m, p) => wallCopingReport(m, wallOf(m, p.wallId)),
});
