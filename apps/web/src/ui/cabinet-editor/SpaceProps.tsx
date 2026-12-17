// Panel Vlastnosti přihrádky v editoru skříně (navrh-editor-skrine 2.2–2.3): krátký obsah a velikost v dělení
// (pevná / rovnoměrná, srovnat na stejné). Dělení a obsah jsou v liště ikon nad pohledem (připomínka
// uživatele 2026-12-11 / 6: místo dlouhého rolování v panelu ikony).
import {
  drawerCount,
  laidSpaces,
  nodeAt,
  OVERLAY_NAMES,
  RAIL_KIND_NAMES,
  spacesOf,
  type Cabinet,
  type GridPath,
  type GridSplit,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';
import { Num, Pick } from '../stair/StairFields.tsx';
import { HandlePlace } from './HandlePlace.tsx';
import { GlazingProps } from './GlazingProps.tsx';
import { FrontStyleProps } from './FrontStyleProps.tsx';
import { flag } from '../../flags.ts';
import { SpaceAppliance } from './SpaceAppliance.tsx';

const FRONTS = [
  ['none', 'otevřená'],
  ['door', 'dvířka'],
  ['doors', 'pár dvířek'],
  ['filler', 'výplň'],
  ['drawers', 'zásuvky'],
  ['integrated', 'čelo spotřebiče'],
] as const;

const FRONT_NAME = Object.fromEntries(FRONTS);

/** Krátký obsah přihrádky (úpravy obsahu jsou v liště ikon nad pohledem). */
function Summary({ c, path }: { c: Cabinet; path: GridPath }) {
  const sp = laidSpaces(c).spaces.find((x) => x.path.join() === path.join())?.panel;
  if (!sp) return null;
  const more = sp.front === 'drawers' ? ` × ${drawerCount(sp)}` : sp.shelves ? `, police ${sp.shelves}` : '';
  const pant = sp.front !== 'none' ? `, pant ${OVERLAY_NAMES[sp.overlay ?? 'full']}` : '';
  return (
    <p class="cab-summary" data-testid="space-summary">
      {FRONT_NAME[sp.front]}
      {more}
      {pant}
    </p>
  );
}

const DEPTHS = [250, 300, 350, 400, 450, 500, 550, 600, 650];

/** Délka výsuvu zásuvek (E4e, za přepínačem): kratší zásuvka kolem sifonu; prázdné = podle hloubky. */
function DrawerDepth({ s, c, path }: { s: Session; c: Cabinet; path: GridPath }) {
  const sp = laidSpaces(c).spaces.find((x) => x.path.join() === path.join())?.panel;
  if (sp?.front !== 'drawers') return null;
  const items = [['', 'podle hloubky'] as const, ...DEPTHS.map((d) => [String(d), `${d} mm`] as const)];
  return (
    <Pick
      label="Délka výsuvu"
      testid="space-drawer-depth"
      value={sp.drawerDepth ? String(sp.drawerDepth) : ''}
      items={items}
      on={(v) => s.run('cabinet.setSpace', { cabinetId: c.id, path, drawerDepth: v ? Number(v) : null })}
    />
  );
}

/** Šatní tyče přihrádky (A2): počet, přidat pevnou / výsuvnou; úpravy po výběru tyče. */
function Rails({ s, c, path }: { s: Session; c: Cabinet; path: GridPath }) {
  const sp = laidSpaces(c).spaces.find((x) => x.path.join() === path.join())?.panel;
  if (!sp) return null;
  const list = sp.rails ?? [];
  const add = (kind: 'fixed' | 'pullout') =>
    s.run('cabinet.setRails', { cabinetId: c.id, path, rails: [...list, { kind }] });
  const names = list.map((t) => RAIL_KIND_NAMES[t.kind]).join(', ');
  return (
    <Section title="Šatní tyče" info="Výšku tyče změníte tahem v pohledu, kótou nebo po výběru tyče.">
      <p class="hint" data-testid="space-rails">
        {list.length ? `Tyče: ${names}` : 'Bez tyče'}
      </p>
      <button data-testid="space-rail-fixed" onClick={() => add('fixed')}>
        + Pevná tyč
      </button>
      <button data-testid="space-rail-pullout" onClick={() => add('pullout')}>
        + Výsuvná tyč
      </button>
    </Section>
  );
}

const name = (p: GridPath) => (p.length ? `Přihrádka ${p.map((i) => i + 1).join('.')}` : 'Celá skříň');

function Size({ s, c, path }: { s: Session; c: Cabinet; path: GridPath }) {
  if (!path.length) return null;
  const parent = nodeAt(spacesOf(c), path.slice(0, -1)) as GridSplit<never>;
  const i = path[path.length - 1] as number;
  const fixed = parent.sizes[i] != null;
  const r = laidSpaces(c).spaces.filter((x) => path.every((v, k) => x.path[k] === v));
  const cols = parent.dir === 'cols';
  const size = cols
    ? Math.max(...r.map((x) => x.rect.x1)) - Math.min(...r.map((x) => x.rect.x0))
    : Math.max(...r.map((x) => x.rect.z1)) - Math.min(...r.map((x) => x.rect.z0));
  const set = (v: Record<string, unknown>) => s.run('cabinet.setSpaceSize', { cabinetId: c.id, path, ...v });
  return (
    <Section title="Velikost" info="Světlost mezi deskami. Rovnoměrné přihrádky si dělí zbytek.">
      <Num
        label={cols ? 'Šířka (světlost)' : 'Výška (světlost)'}
        testid="space-size"
        value={Math.round(size)}
        on={(v) => set({ size: v })}
      />
      <label class="check">
        <input
          type="checkbox"
          data-testid="space-even"
          checked={!fixed}
          onChange={(e) => set({ size: e.currentTarget.checked ? null : Math.round(size) })}
        />
        Rovnoměrná
      </label>
      <button data-testid="space-equal" onClick={() => set({ equal: true })}>
        Srovnat na stejné
      </button>
    </Section>
  );
}

/** Vlastnosti vybraných přihrádek (první určuje velikost a dělení). */
export function SpaceProps({ s, c, paths }: { s: Session; c: Cabinet; paths: readonly GridPath[] }) {
  const [first] = paths;
  if (!first) return null;
  const leaf = nodeAt(spacesOf(c), first).kind === 'panel';
  return (
    <div data-testid="space-props">
      <h3>{paths.length > 1 ? `Přihrádek: ${paths.length}` : name(first)}</h3>
      {leaf && <Summary c={c} path={first} />}
      {leaf && <DrawerDepth s={s} c={c} path={first} />}
      {leaf && <HandlePlace s={s} c={c} path={first} />}
      {leaf && flag('a3c') && <FrontStyleProps s={s} c={c} path={first} />}
      {leaf && <GlazingProps s={s} c={c} path={first} />}
      {leaf && <SpaceAppliance s={s} c={c} path={first} />}
      {leaf && <Rails s={s} c={c} path={first} />}
      <Size s={s} c={c} path={first} />
    </div>
  );
}
