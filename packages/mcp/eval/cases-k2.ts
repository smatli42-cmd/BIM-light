// Zkušební zadání etapy K2 – skladba a díly schodiště (rozhodnutí C6, C7, zkouška Z3, body 5–7 uživatele).
// „Hráč“ volá jen nástroje mostu: knihovnu skladeb, stair_setAssembly / setPart a stair_parts.
import { autoFix, type EvalCase } from './kit.ts';
import { STRAIGHT, Z1 } from './shapes.ts';

const created = (r: { created: string[] }) => r.created[0] ?? '';

interface Part {
  id: string;
  kind: string;
  thickness?: number;
  pieces: number;
  volume: number;
  lines?: number;
  treads?: number;
  risers?: number;
  foot?: { shape: string; depth: number; length: number };
  head?: { shape: string; depth: number; length: number };
}
interface Parts {
  assembly: { key: string | null; name: string } | null;
  parts: Part[];
}

export const K2_CASES: readonly EvalCase[] = [
  {
    id: 'z3-stredove-pasy',
    source: 'C5 Z3, C7 (bod 5)',
    prompt:
      'Přímé schodiště podél levé stěny se dvěma ocelovými pásy pod stupni a dřevěnými stupnicemi bez ' +
      'podstupnic, stupnice přesahují 20 do stran. Pásy dole i nahoře na nosnou desku pod podlahou 100. ' +
      'Zábradlí na volné straně.',
    sample: 'schodiste-ai-hala',
    solve(p, e, { storeyId }) {
      p.call('ai_batch', { action: 'begin', label: 'Schodiště Z3' });
      const id = created(p.call('stair_create', { storeyId, footprint: STRAIGHT }));
      autoFix(p, id);
      const lib = p.call<{ key: string }[]>('stairAssembly_library', {});
      e.ok(
        'knihovna má středové pásy',
        lib.some((a) => a.key === 'stredove-pasy'),
      );
      const end = { shape: 'horizontal', depth: 100, length: 150 };
      p.call('stair_setAssembly', {
        stairId: id,
        from: 'stredove-pasy',
        parts: [
          { part: 'stringer', foot: end, head: end },
          { part: 'tread', sideOffset: -20 },
        ],
      });
      // Stupnice přesahují 20 do stran – u stěny by šly do zdi: kontrola (K3) nabídne posun od stěny.
      autoFix(p, id);
      p.call('railing_createOnStair', { stairId: id, side: 'right' });
      p.call('ai_batch', { action: 'commit' });
      const r = p.call<Parts>('stair_parts', { stairId: id });
      e.eq('skladba', r.assembly?.key, 'stredove-pasy');
      e.eq(
        'díly',
        r.parts.map((x) => x.kind),
        ['stringer', 'tread'],
      );
      e.eq('pásy', r.parts[0]?.lines, 2);
      e.eq('stupnice na každém stupni', r.parts[1]?.treads, 17);
      e.clean(p, id);
    },
  },
  {
    id: 'z1-obklad-zvlast',
    source: 'C5 Z1, C7 (bod 6 – monolit a dřevo upravitelné zvlášť)',
    prompt:
      'Dvouramenné železobetonové schodiště Z1 s dřevěným obkladem. Potom: stupnice z obkladu dej tlustší 30 ' +
      's přesahem 30, deska ať zůstane.',
    sample: 'schodiste-ai-hala',
    solve(p, e, { storeyId }) {
      const id = created(p.call('stair_create', { storeyId, footprint: Z1, division: { risers: 18 } }));
      p.call('stair_setAssembly', { stairId: id, from: 'zb-deska-obklad' });
      const before = p.call<Parts>('stair_parts', { stairId: id }).parts.find((x) => x.id === 'body');
      p.call('stair_setPart', { stairId: id, part: 'tread', thickness: 30, nosing: 30 });
      const r = p.call<Parts>('stair_parts', { stairId: id });
      const body = r.parts.find((x) => x.id === 'body');
      e.eq('tloušťka desky beze změny', body?.thickness, 150);
      e.eq('stupnice 30', r.parts.find((x) => x.id === 'tread')?.thickness, 30);
      e.ok('deska je pod tenčím obkladem objemnější', (body?.volume ?? 0) > (before?.volume ?? 0));
      e.ok('podstupnice obkladu', (r.parts.find((x) => x.id === 'riser')?.risers ?? 0) >= 17);
    },
  },
  {
    id: 'k2-zakonceni-deska',
    source: 'C6 (bod 7 – nosná na nosnou)',
    prompt:
      'ŽB deska schodiště: dole uložit na nosnou desku 120 pod podlahou s dosedací plochou 300, nahoře ozubem ' +
      'na stropní desku (podlaha 120, ozub 200).',
    sample: 'schodiste-ai-hala',
    solve(p, e, { storeyId }) {
      const id = created(p.call('stair_create', { storeyId, footprint: STRAIGHT }));
      p.call('stair_setAssembly', { stairId: id, from: 'zb-deska' });
      p.call('stair_setPart', {
        stairId: id,
        part: 'body',
        foot: { shape: 'horizontal', depth: 120, length: 300 },
        head: { shape: 'notch', depth: 120, length: 200 },
      });
      const body = p.call<Parts>('stair_parts', { stairId: id, part: 'body' }).parts[0];
      e.eq('zakončení dole', body?.foot, { shape: 'horizontal', depth: 120, length: 300 });
      e.eq('zakončení nahoře', body?.head, { shape: 'notch', depth: 120, length: 200 });
      e.ok('těleso má díly zakončení', (body?.pieces ?? 0) > 17);
    },
  },
];
