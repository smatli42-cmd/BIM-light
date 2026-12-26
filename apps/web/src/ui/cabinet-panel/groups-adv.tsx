// Obsah řádků panelu skříně s dnešní hodnotou: poloha, označení, kování.
import { boardBox, cabinetFittings, doorHingeCount, type Cabinet } from '@bim-light/core';
import { Txt } from '../cabinet/fields.tsx';
import { Cap, Num } from './fields.tsx';
import { plural } from './summary.ts';
import type { PanelCtx } from './ctx.ts';

/** Panty (podle výšky dvířek, u výklopu podle šířky) a výsuvy (na zásuvku jeden pár) celé skříně. */
function moving(c: Cabinet) {
  const doors = c.boards.filter((b) => b.role === 'door');
  return {
    hinges: doors.reduce((n, b) => n + doorHingeCount(b), 0),
    runners: c.boards.filter((b) => b.role === 'drawerFront').length,
  };
}

/** Panty a výsuvy do řádku Kování („4 panty, 3 výsuvy“). */
export function fittingsText(c: Cabinet): string {
  const { hinges, runners } = moving(c);
  const parts = [
    hinges && plural(hinges, 'pant', 'panty', 'pantů'),
    runners && plural(runners, 'výsuv', 'výsuvy', 'výsuvů'),
  ];
  return parts.filter(Boolean).join(', ') || 'žádné';
}

export function Place({ ctx }: { ctx: PanelCtx }) {
  const { s, c } = ctx;
  const upd = (key: string, v: number) => s.run('cabinet.update', { cabinetId: c.id, [key]: v });
  return (
    <div class="cp-row2">
      <Num
        label="Natočení"
        testid="cp-angle"
        unit="°"
        value={Math.round(c.angle * 10) / 10}
        on={(v) => upd('angle', v)}
      />
      <Num label="Nad podlahou" testid="cp-elevation" value={c.elevation} on={(v) => upd('elevation', v)} />
    </div>
  );
}

export function Mark({ ctx }: { ctx: PanelCtx }) {
  const { s, c } = ctx;
  const upd = (key: string, v: string) => s.run('cabinet.update', { cabinetId: c.id, [key]: v });
  return (
    <>
      <Txt label="Označení" testid="cp-mark" value={c.mark} on={(v) => upd('mark', v)} />
      <Txt label="Název" testid="cp-name" value={c.name} on={(v) => upd('name', v)} />
    </>
  );
}

export function Fittings({ ctx }: { ctx: PanelCtx }) {
  const { hinges, runners } = moving(ctx.c);
  const list = cabinetFittings(ctx.c, ctx.s.model);
  // Závěsy na sklo má výpis jako vlastní řádek.
  const onGlass = list.find((r) => r.kind === 'glassHinge')?.count ?? 0;
  const rows = [
    { kind: 'hinge', name: 'Pant dvířek', count: hinges - onGlass },
    { kind: 'runner', name: 'Výsuv zásuvky (pár)', count: runners },
    ...list,
  ].filter((r) => r.count > 0);
  return (
    <>
      {rows.map((r) => (
        <div key={`${r.kind}${r.name}`} class="cp-fit">
          <span>{r.name}</span>
          <b>{r.count}×</b>
        </div>
      ))}
      <Cap>Úchytku nastavíš ve skupině Úchytky, háčky a konzole u vybraného dílce.</Cap>
    </>
  );
}
