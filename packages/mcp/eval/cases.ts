// Sada zkušebních zadání mostu k AI (navrh-schodiste-2 část 8 „AI a kvalita“, etapa K0): zadání slovy, jak by
// ho napsal uživatel, a ověřitelný výsledek. `solve` je deterministický „hráč“ – volá jen nástroje mostu,
// které dostane AI – a dokazuje, že na zadání stačí; s AI se pouští ručně (eval/README.md) a porovná se
// výsledek. Zdroje: ukázky U1, U2, U5 návrhu a zkušební schodiště C5 (Z1, Z2) v rozhodnutích.
import { autoFix, Expect, findings, getStair, openSample } from './kit.ts';
import { L, STRAIGHT, Z1 } from './shapes.ts';
import { TOOL_CASES } from './cases-tools.ts';
import { K2_CASES } from './cases-k2.ts';
import { K3_CASES } from './cases-k3.ts';
import { K4_CASES } from './cases-k4.ts';
import type { EvalCase } from './kit.ts';

export { Expect, openSample };
export type { EvalCase };

const created = (r: { created: string[] }) => r.created[0] ?? '';

export const CASES: readonly EvalCase[] = [
  {
    id: 'okoli-haly',
    source: 'část 3 (stair.context)',
    prompt: 'Co je v hale kolem budoucího schodiště? Výška k překonání, strop, stěny, dveře.',
    sample: 'schodiste-ai-hala',
    solve(p, e, { storeyId }) {
      const c = p.call<{
        rise: number;
        ceilingBottom: number;
        walls: unknown[];
        openings: { name: string }[];
      }>('stair_context', {
        storeyId,
        region: { min: { x: 0, y: 0 }, max: { x: 2600, y: 5200 } },
        margin: 200,
      });
      e.eq('výška k překonání', c.rise, 3100);
      e.eq('spodní líc stropu', c.ceilingBottom, 2840);
      e.eq('stěny kolem', c.walls.length, 4);
      e.eq(
        'dveře',
        c.openings.map((o) => o.name),
        ['Dveře'],
      );
    },
  },
  {
    id: 'u1-prime-podel-steny',
    source: 'U1 (přímé mezi stěnami)',
    prompt:
      'V hale udělej přímé schodiště šířky 1 000 podél levé stěny, nástup u dveří dole. Zábradlí na volné straně.',
    sample: 'schodiste-ai-hala',
    solve(p, e, { storeyId }) {
      p.call('ai_batch', { action: 'begin', label: 'Přímé schodiště' });
      const id = created(p.call('stair_create', { storeyId, footprint: STRAIGHT }));
      e.ok('kontrola nabídla opravu a ta se provedla', autoFix(p, id) > 0);
      p.call('railing_createOnStair', { stairId: id, side: 'right' });
      const c = p.call<{ steps: number }>('ai_batch', { action: 'commit' });
      e.eq('dávka = jeden krok', c.steps, 1);
      const g = getStair(p, id);
      e.eq('počet výšek', g.risers, 18);
      e.clean(p, id);
    },
  },
  {
    id: 'z1-dvouramenne-u',
    source: 'C5 Z1',
    prompt:
      'Dvouramenné schodiště s mezipodestou: 18 stupňů, šířka ramene 1 000, ramena vedle sebe u levé stěny, ' +
      'podesta u horní stěny. Zábradlí na vnitřní straně.',
    sample: 'schodiste-ai-hala',
    solve(p, e, { storeyId }) {
      const id = created(p.call('stair_create', { storeyId, footprint: Z1, division: { risers: 18 } }));
      p.call('railing_createOnStair', { stairId: id, side: 'right' });
      const g = getStair(p, id);
      e.eq('ramena', g.perFlight, [9, 9]);
      e.near('výška stupně h', g.riser, 172.2, 0.1);
      e.eq(
        'šířka stupně b',
        g.flights.map((f) => f.going),
        [275, 275],
      );
      e.eq('popis', g.label, '18 × 172,2/275');
      e.clean(p, id);
    },
  },
  {
    id: 'z2a-l-s-podestou',
    source: 'C5 Z2 (podesta)',
    prompt: 'Schodiště do L podél dolní a pravé stěny s podestou v rohu, šířka 1 000.',
    sample: 'schodiste-ai-hala-l',
    solve(p, e, { storeyId }) {
      const id = created(p.call('stair_create', { storeyId, footprint: L }));
      p.call('railing_createOnStair', { stairId: id, side: 'left' });
      const g = getStair(p, id);
      e.eq(
        'zóny',
        g.zones.map((z) => z.kind),
        ['flight', 'landing', 'flight'],
      );
      e.eq(
        'lom',
        g.turns.map((t) => t.kind),
        ['landing'],
      );
      e.eq('ramena', g.perFlight, [9, 9]);
      e.clean(p, id);
    },
  },
  {
    id: 'z2b-u2-l-zabihave',
    source: 'C5 Z2 (zabíhavé), U2',
    prompt:
      'Schodiště do L podél dolní a pravé stěny se zabíhavými stupni v rohu a zábradlím na volné (vnitřní) straně.',
    sample: 'schodiste-ai-hala-l',
    solve(p, e, { storeyId }) {
      p.call('ai_batch', { action: 'begin', label: 'Schodiště do L' });
      const id = created(p.call('stair_create', { storeyId, footprint: L }));
      p.call('stair_setFootprint', { stairId: id, turn: 1, as: 'winders' });
      autoFix(p, id);
      p.call('railing_createOnStair', { stairId: id, side: 'left' });
      p.call('ai_batch', { action: 'commit' });
      const g = getStair(p, id);
      e.eq(
        'lom',
        g.turns.map((t) => t.kind),
        ['winders'],
      );
      e.ok('nejužší zabíhavý stupeň ≥ 130', (g.flights[0]?.narrowest ?? 0) >= 130);
      e.clean(p, id);
    },
  },
  {
    id: 'u5-podesta-vys-a-zpet',
    source: 'U5 (úprava hotového, zpět)',
    prompt: 'Mezipodestu dej o dva stupně výš. … (uživatel pak: „ne, vrať to“)',
    sample: 'schodiste-ai-hala',
    solve(p, e, { storeyId }) {
      const id = created(p.call('stair_create', { storeyId, footprint: Z1, division: { risers: 18 } }));
      p.call('ai_batch', { action: 'begin', label: 'Podesta výš' });
      const r = p.call<{ stairs: { perFlight: number[] }[] }>('stair_setDivision', {
        stairId: id,
        landingLevels: [{ landing: 1, level: 11 * 172.2 }],
      });
      e.eq('ramena po změně', r.stairs[0]?.perFlight, [11, 7]);
      e.ok('změna ramen hlásí nález', findings(p, id).length > 0);
      p.call('ai_batch', { action: 'rollback' });
      e.eq('ramena po vrácení', getStair(p, id).perFlight, [9, 9]);
    },
  },
  {
    id: 'nanecisto',
    source: 'část 3 (dryRun)',
    prompt: 'Jak by vyšlo přímé schodiště podél levé stěny? Zatím nic neměň.',
    sample: 'schodiste-ai-hala',
    solve(p, e, { storeyId }) {
      const r = p.call<{
        dryRun: boolean;
        diff: { stairs?: { added: string[] } };
        findings: { added: unknown[] };
      }>('stair_create', { storeyId, footprint: STRAIGHT, dryRun: true });
      e.eq('nanečisto', r.dryRun, true);
      e.eq('rozdíl ukazuje nové schodiště', r.diff.stairs?.added.length, 1);
      e.ok('nálezy kontroly v odpovědi', r.findings.added.length > 0);
      const s = p.call<{ stairs: unknown[] }>('project_summary');
      e.eq('model beze změny', s.stairs.length, 0);
    },
  },
  ...TOOL_CASES,
  ...K2_CASES,
  ...K3_CASES,
  ...K4_CASES,
];
