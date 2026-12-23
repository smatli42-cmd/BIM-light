// Sekce povrchu (docs/maketa-editor-typu-ostatni.md 2.9): Barva a šrafa, Dílec a spára (nebo rozteč čar, u kazet
// rastr a profil), Kde se používá. Zápis je vždy appearance.update do jednoho povrchu.
import {
  appearanceHatch,
  findAppearance,
  HATCH_LIBRARY,
  LINES_TO_BLACK,
  mixColor,
  TILE_BONDS,
  type Appearance,
  type Hatch,
  type Model,
} from '@bim-light/core';
import { Btn, Pick, Row, Value } from '../../field-picture/parts.tsx';
import { appearanceLook, BOND_TILES } from '../../surface-picture/index.ts';
import { Note } from '../layer-types/controls.tsx';
import { TextField, Tiles } from '../shell/inputs.tsx';
import type { KindCtx } from '../shell/kind.ts';
import { Num } from '../shell/num.tsx';
import type { TypeSection } from '../shell/types.ts';
import { usesOf } from './look-list.ts';
import { BOND_SHORT, lookSub, jointText, sizeOf, bondOf } from './look-text.ts';
import { ColorField, counted, UseRows } from './parts.tsx';
import { lookUsers } from './users.ts';

interface P {
  readonly c: KindCtx;
  readonly a: Appearance;
}

const update = ({ c, a }: P, patch: object) =>
  void c.s.run('appearance.update', { appearanceId: a.id, ...patch });

/** Šrafy ve skutečných mm: z projektu a z knihovny. */
function modelHatches(m: Model): Hatch[] {
  const own = Object.values(m.display.hatches);
  const ids = new Set(own.map((h) => h.id));
  return [...own, ...HATCH_LIBRARY.filter((h) => !ids.has(h.id))]
    .filter((h) => h.units === 'model')
    .sort((x, y) => x.name.localeCompare(y.name, 'cs', { numeric: true }));
}

function Color(p: P) {
  const { c, a } = p;
  return (
    <>
      <Row label="Barva" k="col" v="pl" box>
        <ColorField
          testid="look-color"
          label="Barva povrchu"
          value={a.color}
          onPick={(color) => update(p, { color })}
        />
      </Row>
      <Row label="Odstín NCS / RAL" k="ncs" v="pl">
        <TextField
          testid="look-shade"
          value={a.colorRef ?? ''}
          placeholder="RAL 9010"
          onSet={(colorRef) => update(p, { colorRef })}
        />
      </Row>
      <Row label="Šrafa" k="col" v="pl">
        <Pick
          testid="look-hatch"
          value={a.hatchId ?? ''}
          options={[['', 'jen barva'], ...modelHatches(c.m).map((h) => [h.id, h.name] as const)]}
          onPick={(id) => update(p, { hatchId: id || null })}
        />
      </Row>
      <Note>
        Barva je ve 3D a v pohledu podle stylu. Šrafa určuje, jestli se nastavuje dílec, nebo jen rozteč čar.
      </Note>
    </>
  );
}

function Bond(p: P & { hatch: Hatch }) {
  return (
    <Tiles
      label="Vazba"
      testid="look-bond"
      k="bond"
      v="pl"
      cols={3}
      items={TILE_BONDS.map((b) => [b, BOND_SHORT[b], BOND_TILES[b]] as const)}
      value={p.hatch.module?.bond ?? 'stack'}
      onPick={(bond) => update(p, { format: { bond } })}
    />
  );
}

function Format(p: P) {
  const { c, a } = p;
  const hatch = appearanceHatch(c.m.display, a);
  if (!hatch)
    return (
      <Note>
        Povrch je jen barva. Dílec nebo rozteč čar nastavíš, když mu v sekci Barva a šrafa vybereš šrafu.
      </Note>
    );
  const { grid } = appearanceLook(c.m, a);
  const line = hatch.module ? (grid ? 'Barva profilu' : 'Barva spáry') : 'Barva čar';
  return (
    <>
      {['look-width', 'look-height', 'look-joint', 'look-pitch'].map((id) => (
        <Num key={id} c={c} id={id} />
      ))}
      <Row label={line} k="jcol gap" v="pl" box>
        <ColorField
          testid="look-line"
          label={line}
          value={a.lineColor ?? mixColor(a.color, 0, LINES_TO_BLACK)}
          onPick={(lineColor) => update(p, { lineColor })}
        />
      </Row>
      {hatch.module && <Bond {...p} hatch={hatch} />}
      <Num c={c} id="look-angle" />
    </>
  );
}

/** „1 materiál · 1 úprava · 2 plochy“. */
export function usesText(m: Model, id: string): string {
  const u = usesOf(m, id);
  return (
    [
      u.materials && counted(u.materials, ['materiál', 'materiály', 'materiálů']),
      u.types && counted(u.types, ['úprava', 'úpravy', 'úprav']),
      u.faces && counted(u.faces, ['plocha', 'plochy', 'ploch']),
    ]
      .filter(Boolean)
      .join(' · ') || 'zatím nikde'
  );
}

function Uses({ c, a }: P) {
  const u = usesOf(c.m, a.id);
  const own = !!c.m.display.appearances?.[a.id];
  return (
    <>
      <Value label="Materiály">{u.materials || '—'}</Value>
      <Value label="Úpravy povrchů">{u.types || '—'}</Value>
      <Value label="Plochy ve 3D">{u.faces || '—'}</Value>
      {u.total > 0 && <UseRows items={lookUsers(c.s, a.id)} />}
      {own && a.source && (
        <Btn
          testid="look-restore"
          kind="wide"
          title="Vrátí barvu, šrafu a míry z knihovny povrchů"
          onClick={() => void c.s.run('appearance.delete', { appearanceId: a.id })}
        >
          Vrátit původní podobu
        </Btn>
      )}
    </>
  );
}

function formatSum(m: Model, a: Appearance): string {
  const l = appearanceLook(m, a);
  if (!l.tile) return lookSub(l);
  return [sizeOf(l), jointText(l), l.grid ? '' : bondOf(l)].filter(Boolean).join(' · ');
}

export function lookSections(c: KindCtx): TypeSection[] {
  const a = findAppearance(c.m.display, c.id);
  if (!a) return [];
  const p = { c, a };
  const hatch = appearanceHatch(c.m.display, a);
  return [
    {
      id: 'col',
      icon: 'hatch',
      title: 'Barva a šrafa',
      sum: `${a.colorRef ?? a.color} · ${hatch?.name ?? 'jen barva'}`,
      view: 'pl',
      keys: 'col ncs',
      body: () => <Color {...p} />,
    },
    {
      id: 'fmt',
      icon: 'tiles-large',
      title: 'Dílec a spára',
      sum: formatSum(c.m, a),
      view: 'pl',
      keys: 'tw th gap jcol bond rot',
      body: () => <Format {...p} />,
    },
    {
      id: 'props',
      icon: 'contents',
      title: 'Kde se používá',
      sum: usesText(c.m, a.id),
      view: 'd3',
      keys: '',
      body: () => <Uses {...p} />,
    },
  ];
}
