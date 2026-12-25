// Méně časté volby vybrané přihrádky (R7 A): rozbalovač ve skupině Vnitřek – přesná světlost, délka výsuvu
// zásuvek, šatní tyče a vestavný spotřebič – a ve skupině Vzhled čel poloha úchytky a prosklení dvířek.
import {
  handleKindOf,
  laidSpaces,
  nodeAt,
  RAIL_KIND_NAMES,
  spacesOf,
  type CabinetSpace,
  type GridPath,
  type GridSplit,
} from '@bim-light/core';
import { GlazingProps } from '../cabinet-editor/GlazingProps.tsx';
import { HandlePlace } from '../cabinet-editor/HandlePlace.tsx';
import { SpaceAppliance } from '../cabinet-editor/SpaceAppliance.tsx';
import { pickedSpacesOf } from '../../session/cabinet-board.ts';
import { Button } from '../kit/Button.tsx';
import { Cap, Check, More, Num, Select, Sub } from './fields.tsx';
import type { PanelCtx } from './CabinetPanel.tsx';

interface Props {
  ctx: PanelCtx;
  path: GridPath;
  sp: CabinetSpace;
}

const label = (p: GridPath) => `přihrádky ${p.map((i) => i + 1).join('.')}`;

/** Světlost mezi deskami: pevná, nebo rovnoměrná (dělí se o zbytek); Tab vybere i celé dělení. */
function Size({ ctx, path }: Omit<Props, 'sp'>) {
  const { s, c } = ctx;
  if (!path.length) return null;
  const parent = nodeAt(spacesOf(c), path.slice(0, -1)) as GridSplit<never>;
  const i = path[path.length - 1] as number;
  const r = laidSpaces(c).spaces.filter((x) => path.every((v, k) => x.path[k] === v));
  const cols = parent.dir === 'cols';
  const size = Math.round(
    cols
      ? Math.max(...r.map((x) => x.rect.x1)) - Math.min(...r.map((x) => x.rect.x0))
      : Math.max(...r.map((x) => x.rect.z1)) - Math.min(...r.map((x) => x.rect.z0)),
  );
  const set = (v: Record<string, unknown>) => s.run('cabinet.setSpaceSize', { cabinetId: c.id, path, ...v });
  return (
    <>
      <Num
        label={`${cols ? 'Šířka' : 'Výška'} ${label(path)} (světlost)`}
        testid="space-size"
        of={`${c.id}/${path.join('.')}`}
        value={size}
        on={(v) => set({ size: v })}
      />
      <Check
        label="Rovnoměrná – dělí se o zbytek"
        testid="space-even"
        on={parent.sizes[i] == null}
        set={(on) => set({ size: on ? null : size })}
      />
    </>
  );
}

const DEPTHS = [250, 300, 350, 400, 450, 500, 550, 600, 650];
const DEPTH_ITEMS = [['', 'podle hloubky'] as const, ...DEPTHS.map((d) => [String(d), `${d} mm`] as const)];

/** Délka výsuvu zásuvek: kratší zásuvka kolem sifonu; prázdné = podle hloubky skříně. */
export function DrawerDepth({ ctx, path, sp }: Props) {
  if (sp.front !== 'drawers') return null;
  const set = (v: string) =>
    ctx.s.run('cabinet.setSpace', { cabinetId: ctx.c.id, path, drawerDepth: v ? Number(v) : null });
  return (
    <Select
      label="Délka výsuvu zásuvek"
      testid="space-drawer-depth"
      value={sp.drawerDepth ? String(sp.drawerDepth) : ''}
      items={DEPTH_ITEMS}
      on={set}
    />
  );
}

/** Šatní tyče: přidat pevnou nebo výsuvnou; výška tahem v kresbě, kótou nebo po výběru tyče. */
function Rails({ ctx, path, sp }: Props) {
  const list = sp.rails ?? [];
  const add = (kind: 'fixed' | 'pullout') =>
    ctx.s.run('cabinet.setRails', { cabinetId: ctx.c.id, path, rails: [...list, { kind }] });
  const names = list.map((t) => RAIL_KIND_NAMES[t.kind]).join(', ');
  return (
    <>
      <Sub>Šatní tyče</Sub>
      <div data-testid="space-rails">
        <Cap>{names ? `Tyče: ${names}. Výšku změníš tahem v kresbě.` : 'Přihrádka je bez tyče.'}</Cap>
      </div>
      <div class="cp-row2">
        <Button small testid="space-rail-fixed" onClick={() => add('fixed')}>
          + Pevná tyč
        </Button>
        <Button small testid="space-rail-pullout" onClick={() => add('pullout')}>
          + Výsuvná tyč
        </Button>
      </div>
    </>
  );
}

/** Rozbalovač skupiny Vnitřek; velikost platí i pro celé vybrané dělení (Tab). */
export function SpaceMore(p: Props) {
  const { s, c } = p.ctx;
  const [picked] = pickedSpacesOf(c.id);
  return (
    <More label="Upřesnit: světlost, tyče, spotřebič" testid="cp-space-more">
      <Size ctx={p.ctx} path={picked ?? p.path} />
      <DrawerDepth {...p} />
      <Rails {...p} />
      <SpaceAppliance s={s} c={c} path={p.path} />
    </More>
  );
}

/** Rozbalovač skupiny Vzhled čel; bez úchytky s polohou a bez dvířek k prosklení se neukáže. */
export function LookMore({ ctx, path, sp }: Props) {
  const { s, c } = ctx;
  const kind = handleKindOf(s.model, sp.handle);
  const placed = kind === 'bar' || kind === 'knob';
  const glass = (sp.front === 'door' || sp.front === 'doors') && !sp.styleId;
  if (!placed && !glass) return null;
  return (
    <More label="Upřesnit: poloha úchytky, prosklení" testid="cp-look-more">
      <HandlePlace s={s} c={c} path={path} />
      <GlazingProps s={s} c={c} path={path} />
    </More>
  );
}
