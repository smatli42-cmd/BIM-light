// Zkušební zadání k chování nástrojů (dávka a Zpět, výjimka stupně, čitelná chyba, obrázek, uložení) –
// vyčleněno z cases.ts (základ 33).
import { Bridge } from '../src/bridge.ts';
import { isPng } from '../src/png.ts';
import { payload, Player } from './harness.ts';
import { findings, flight, getStair, type EvalCase } from './kit.ts';
import { STRAIGHT, Z1 } from './shapes.ts';

const created = (r: { created: string[] }) => r.created[0] ?? '';

export const TOOL_CASES: readonly EvalCase[] = [
  {
    id: 'davka-jeden-krok-zpet',
    source: 'část 3 (ai.batch)',
    prompt: 'Udělej schodiště Z1 se zábradlím. … (uživatel: „zpět“)',
    sample: 'schodiste-ai-hala',
    solve(p, e, { storeyId }) {
      p.call('ai_batch', { action: 'begin', label: 'Schodiště Z1' });
      const id = created(p.call('stair_create', { storeyId, footprint: Z1, division: { risers: 18 } }));
      p.call('railing_createOnStair', { stairId: id, side: 'both' });
      p.call('ai_batch', { action: 'commit' });
      p.call('history_undo');
      const s = p.call<{ stairs: unknown[]; counts: { railings: number } }>('project_summary');
      e.eq('schodiště po kroku zpět', s.stairs.length, 0);
      e.eq('zábradlí po kroku zpět', s.counts.railings, 0);
    },
  },
  {
    id: 'stavajici-prvni-stupen',
    source: 'rozhodnutí C2 (zásah do výpočtu)',
    prompt: 'Zaměřené schodiště: první stupeň je o 25 mm vyšší než ostatní.',
    sample: 'schodiste-ai-hala',
    solve(p, e, { storeyId }) {
      const id = created(p.call('stair_create', { storeyId, footprint: Z1, division: { risers: 18 } }));
      const first = getStair(p, id).riser + 25;
      p.call('stair_setStep', { stairId: id, step: 1, level: first });
      const g = p.call<{ stepOverrides: Record<string, { level: number }> }>('stair_get', { stairId: id });
      e.near('výjimka stupně 1', g.stepOverrides['1']?.level ?? 0, first, 0.01);
      e.ok(
        'kontrola hlásí nestejné výšky',
        findings(p, id).some((f) => f.key === 'rise'),
      );
    },
  },
  {
    id: 'chyba-prohozene-okraje',
    source: 'část 3 (čitelné chyby)',
    prompt: 'Schodiště podél levé stěny (AI napoprvé prohodí okraje).',
    sample: 'schodiste-ai-hala',
    solve(p, e, { storeyId }) {
      const bad = [
        flight(
          [
            [1000, 200],
            [1000, 5000],
          ],
          [
            [0, 200],
            [0, 5000],
          ],
        ),
      ];
      const r = p.raw('stair_create', { storeyId, footprint: bad });
      const err = payload(r) as { error?: { message: string } };
      e.ok('chyba zápisu', r.isError === true);
      e.ok('chyba říká, co je špatně', /prohozené/.test(err.error?.message ?? ''));
      created(p.call('stair_create', { storeyId, footprint: STRAIGHT }));
      e.eq('po opravě je schodiště jedno', p.call<{ stairs: unknown[] }>('project_summary').stairs.length, 1);
    },
  },
  {
    id: 'obrazek-pudorys-rez',
    source: 'část 3 (drawing.render)',
    prompt: 'Ukaž mi půdorys a řez schodiště Z1.',
    sample: 'schodiste-ai-hala',
    solve(p, e, { storeyId }) {
      const id = created(p.call('stair_create', { storeyId, footprint: Z1, division: { risers: 18 } }));
      const plan = p.call<{ width: number; caption: string }>('drawing_render', { stairId: id });
      p.call('drawing_render', { stairId: id, kind: 'section' });
      e.eq('dva obrázky', p.images.length, 2);
      e.ok(
        'PNG',
        p.images.every((i) => isPng(i.png)),
      );
      e.eq('šířka obrázku', plan.width, 1200);
      e.ok('popis obrázku', /18 výšek \(9 \+ 9\)/.test(plan.caption));
    },
  },
  {
    id: 'ulozit-otevrit',
    source: 'K0 (soubor pro web)',
    prompt: 'Udělej schodiště Z1 a ulož projekt, otevřu ho na webu.',
    sample: 'schodiste-ai-hala',
    solve(p, e, { storeyId, path }) {
      const id = created(p.call('stair_create', { storeyId, footprint: Z1, division: { risers: 18 } }));
      p.call('project_save');
      const again = new Player(new Bridge());
      const o = again.call<{ summary: { stairs: { id: string; label: string }[] } }>('project_open', {
        path,
      });
      e.eq('po otevření', o.summary.stairs, [{ id, storeyId, label: '18 × 172,2/275', findings: 1 }]);
    },
  },
];
