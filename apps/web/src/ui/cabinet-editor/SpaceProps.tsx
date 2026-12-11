// Panel Vlastnosti přihrádky v editoru skříně (navrh-editor-skrine 2.2–2.3, E2): obsah (čelo, závěs, police, zásuvky),
// velikost v dělení (pevná / rovnoměrná, srovnat na stejné), rozdělit svisle / vodorovně na n, sloučit.
// Víc vybraných přihrádek: obsah se nastaví všem. Vše přes příkazy cabinet.* (jeden krok Zpět na akci).
import {
  drawerCount,
  laidSpaces,
  nodeAt,
  spacesOf,
  type Cabinet,
  type GridPath,
  type GridSplit,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import { pickSpaces } from '../../session/cabinet-board.ts';
import type { Session } from '../../session/session.ts';
import { OverlayPick } from '../cabinet/OverlayPick.tsx';
import { Section } from '../infobox/Section.tsx';
import { Num, Pick, Seg } from '../stair/StairFields.tsx';

const FRONTS = [
  ['none', 'otevřená'],
  ['door', 'dvířka'],
  ['doors', 'pár dvířek'],
  ['filler', 'výplň'],
  ['drawers', 'zásuvky'],
] as const;
const HINGES = [
  ['left', 'závěs vlevo'],
  ['right', 'závěs vpravo'],
] as const;

const name = (p: GridPath) => (p.length ? `Přihrádka ${p.map((i) => i + 1).join('.')}` : 'Celá skříň');

function Content({ s, c, paths }: { s: Session; c: Cabinet; paths: readonly GridPath[] }) {
  const lay = laidSpaces(c).spaces;
  const [first] = paths;
  const sp = lay.find((x) => first && x.path.join() === first.join())?.panel;
  if (!sp) return null;
  const set = (patch: Record<string, unknown>) =>
    paths.forEach((path) => s.run('cabinet.setSpace', { cabinetId: c.id, path, ...patch }));
  return (
    <Section title="Obsah">
      <Pick label="Čelo" testid="space-front" value={sp.front} items={FRONTS} on={(v) => set({ front: v })} />
      {sp.front !== 'none' && (
        <OverlayPick s={s} c={c} paths={paths} value={sp.overlay ?? 'full'} testid="space-overlay" />
      )}
      {sp.front === 'door' && (
        <Seg testid="space-hinge" value={sp.hinge ?? 'left'} items={HINGES} on={(v) => set({ hinge: v })} />
      )}
      {sp.front === 'drawers' ? (
        <Num
          label="Počet zásuvek"
          testid="space-drawers"
          value={drawerCount(sp)}
          on={(v) => set({ drawers: v })}
        />
      ) : (
        <Num
          label="Police (nastavitelné)"
          testid="space-shelves"
          value={sp.shelves}
          on={(v) => set({ shelves: v })}
        />
      )}
    </Section>
  );
}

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

/** Sloučit: list = dělení, ve kterém leží; dělení (po Tab) = samo. Výběr přejde na výsledek. */
function mergeSpace(s: Session, c: Cabinet, path: GridPath, leaf: boolean) {
  const r = s.run('cabinet.mergeSpace', { cabinetId: c.id, path });
  if (r.ok) pickSpaces(s, c.id, [leaf ? path.slice(0, -1) : path]);
}

function Split({ s, c, path, leaf }: { s: Session; c: Cabinet; path: GridPath; leaf: boolean }) {
  const [n, setN] = useState(2);
  const [frontOnly, setFrontOnly] = useState(false);
  const split = (dir: 'cols' | 'rows') => {
    const r = s.run('cabinet.splitSpace', { cabinetId: c.id, path, dir, count: n, frontOnly });
    if (r.ok) pickSpaces(s, c.id, [[...path, 0]]);
  };
  const merge = () => mergeSpace(s, c, path, leaf);

  return (
    <Section title={leaf ? 'Rozdělit' : 'Dělení'}>
      {leaf && (
        <>
          <Num
            label="Počet dílů"
            testid="space-count"
            value={n}
            on={(v) => setN(Math.max(2, Math.round(v)))}
          />
          <label class="check">
            <input
              type="checkbox"
              checked={frontOnly}
              onChange={(e) => setFrontOnly(e.currentTarget.checked)}
            />
            Jen čelo (bez desky)
          </label>
        </>
      )}
      <div class="row">
        {leaf && (
          <>
            <button data-testid="space-split-cols" onClick={() => split('cols')}>
              Svisle
            </button>
            <button data-testid="space-split-rows" onClick={() => split('rows')}>
              Vodorovně
            </button>
          </>
        )}
        {(path.length > 0 || !leaf) && (
          <button data-testid="space-merge" onClick={merge}>
            Sloučit
          </button>
        )}
      </div>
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
      {leaf && <Content s={s} c={c} paths={paths} />}
      <Size s={s} c={c} path={first} />
      <Split s={s} c={c} path={first} leaf={leaf} />
    </div>
  );
}
