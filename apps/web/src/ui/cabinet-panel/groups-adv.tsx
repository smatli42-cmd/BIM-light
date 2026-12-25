// Skupina Podrobnosti (schválená maketa var. A): řádky s dnešní hodnotou – šikmina, poloha, označení, čela
// nezávisle, lišty z profilu, ohýbané desky a kování. Klik na řádek pod ním otevře jeho nastavení.
import {
  boardBox,
  cabinetFittings,
  hingeCount,
  slopeFromRoof,
  slopeOf,
  type Cabinet,
  type Model,
} from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { SlopeFields } from '../cabinet/CabinetSlope.tsx';
import { Txt } from '../cabinet/fields.tsx';
import { FrontsToggle } from '../cabinet-editor/FrontProps.tsx';
import { PathParts } from '../cabinet-editor/PathParts.tsx';
import { ProfileParts } from '../cabinet-editor/ProfileParts.tsx';
import { Cap, Num } from './fields.tsx';
import { plural } from './summary.ts';
import type { PanelCtx } from './CabinetPanel.tsx';

type RowKey = 'slope' | 'place' | 'mark' | 'fronts' | 'profiles' | 'bent' | 'fittings';

const ROWS: readonly (readonly [RowKey, string, string])[] = [
  ['slope', 'Šikmina', 'skříň pod střechou, zaklopení'],
  ['place', 'Poloha', 'natočení, výška nad podlahou'],
  ['mark', 'Označení a název', 'do výkazů a na výkres'],
  ['fronts', 'Čela nezávisle na vnitřku', 'dvířka přes víc přihrádek'],
  ['profiles', 'Lišty z profilu', 'tvarovaný sokl, římsa'],
  ['bent', 'Ohýbané desky a lamely', 'oblé pulty, obklady'],
  ['fittings', 'Kování', 'konzole, háčky, výsuvy'],
];

/** Panty (podle výšky dvířek) a výsuvy (na zásuvku jeden pár) celé skříně. */
function moving(c: Cabinet) {
  const doors = c.boards.filter((b) => b.role === 'door');
  return {
    hinges: doors.reduce((n, b) => n + hingeCount(boardBox(b).dz), 0),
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

const count = (n: number) => (n ? String(n) : 'žádné');

/** Dnešní hodnota řádku vpravo. */
export function detailValue(m: Model, c: Cabinet, k: RowKey): string {
  switch (k) {
    case 'slope':
      return slopeOf(c).manual ? 'ruční' : slopeFromRoof(m, c) ? 'podle střechy' : 'žádná';
    case 'place':
      return `${c.elevation} mm`;
    case 'mark':
      return c.mark;
    case 'fronts':
      return c.fronts ? 'zapnuto' : 'vypnuto';
    case 'profiles':
      return count(c.profileParts?.length ?? 0);
    case 'bent':
      return count((c.bentBoards?.length ?? 0) + (c.slatClads?.length ?? 0));
    case 'fittings':
      return fittingsText(c);
  }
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
      <Cap>Úchytku nastavíš ve skupině Vzhled čel, háčky a konzole u vybraného dílce.</Cap>
    </>
  );
}

function body(ctx: PanelCtx, k: RowKey): ComponentChildren {
  const { s, c } = ctx;
  switch (k) {
    case 'slope':
      return <SlopeFields s={s} c={c} />;
    case 'place':
      return <Place ctx={ctx} />;
    case 'mark':
      return <Mark ctx={ctx} />;
    case 'fronts':
      return <FrontsToggle s={s} c={c} />;
    case 'profiles':
      return <ProfileParts s={s} c={c} />;
    case 'bent':
      return <PathParts s={s} c={c} />;
    case 'fittings':
      return <Fittings ctx={ctx} />;
  }
}

export function Details({ ctx }: { ctx: PanelCtx }) {
  const [open, setOpen] = useState<RowKey | null>(null);
  return (
    <ul class="cp-adv">
      {ROWS.map(([k, name, note]) => (
        <li key={k}>
          <button
            type="button"
            class="cp-b"
            aria-expanded={open === k}
            data-testid={`cp-adv-${k}`}
            onClick={() => setOpen(open === k ? null : k)}
          >
            <span>
              {name}
              <small>{note}</small>
            </span>
            <em data-testid={`cp-adv-${k}-value`}>{detailValue(ctx.s.model, ctx.c, k)}</em>
          </button>
          {open === k && <div class="cp-moreb cp-adv-body">{body(ctx, k)}</div>}
        </li>
      ))}
    </ul>
  );
}
