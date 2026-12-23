// Nezávislá čela v panelu editoru skříně (atyp A2; navrh-atyp-nabytek-2 3.8): přepínač
// „Čela nezávisle na přihrádkách“ (vypnutí s potvrzením – ruční čela se ztratí) a vlastnosti vybraného čela
// z mřížky čel: obsah, pant, druh pantu, zásuvky, úchytka, prosklení, velikost, rozdělit / sloučit, hlášky.
import { useState } from 'preact/hooks';
import {
  customHandleTemplateId,
  frontHandleTemplates,
  frontProblems,
  handleKindOf,
  handleRequest,
  laidFronts,
  nodeAt,
  OVERLAY_NAMES,
  roleThickness,
  type Cabinet,
  type CabinetHandleKind,
  type FrontCell,
  type GridPath,
  type GridSplit,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Num, Pick } from '../stair/StairFields.tsx';

const FRONTS = [
  ['none', 'otevřené'],
  ['door', 'dvířka'],
  ['doors', 'pár dvířek'],
  ['filler', 'výplň'],
  ['drawers', 'zásuvky'],
] as const;
const HINGES = [
  ['left', 'vlevo'],
  ['right', 'vpravo'],
] as const;
const OVERLAYS = Object.entries(OVERLAY_NAMES) as [string, string][];
const HANDLES = [
  ['', 'bez úchytky'],
  ['bar', 'madlo'],
  ['knob', 'knoflík'],
  ['edge', 'úchytková lišta'],
  ['push', 'tlačný otvírač'],
] as const;
const GLAZING = [
  ['none', 'plná'],
  ['frame', 'rámová se sklem'],
  ['frameless', 'celoskleněná'],
] as const;

/** Přepínač nezávislých čel skříně (bez výběru dílce). */
export function FrontsToggle({ s, c }: { s: Session; c: Cabinet }) {
  const [ask, setAsk] = useState(false);
  const set = (on: boolean) => (
    setAsk(false),
    s.run('cabinet.setFrontsIndependent', { cabinetId: c.id, on })
  );
  return (
    <fieldset class="ib-sub" data-testid="fronts-toggle">
      <legend>Čela</legend>
      <label class="check">
        <input
          type="checkbox"
          data-testid="fronts-independent"
          checked={!!c.fronts}
          onChange={(e) => (e.currentTarget.checked ? set(true) : setAsk(true))}
        />
        Čela nezávisle na přihrádkách
      </label>
      {ask && (
        <p class="hint" data-testid="fronts-off-ask">
          Vrátit čela podle přihrádek? Ruční dělení čel se ztratí.{' '}
          <button data-testid="fronts-off-yes" onClick={() => set(false)}>
            Vrátit
          </button>{' '}
          <button data-testid="fronts-off-no" onClick={() => setAsk(false)}>
            Ponechat
          </button>
        </p>
      )}
    </fieldset>
  );
}

/** Hlášky nesouladu čel s vnitřkem (nezakazuje se). */
export function FrontProblems({ c, path }: { c: Cabinet; path?: GridPath }) {
  const label = path && `Čelo ${path.map((i) => i + 1).join('.') || '1'}`;
  const list = frontProblems(c).filter(
    (x) => !label || x.startsWith(`${label}:`) || x.startsWith(`${label} (`),
  );
  if (!list.length) return null;
  return (
    <ul class="hint warn" data-testid="front-problems">
      {list.map((x) => (
        <li key={x}>{x}</li>
      ))}
    </ul>
  );
}

function Size({ s, c, path }: { s: Session; c: Cabinet; path: GridPath }) {
  if (!path.length || !c.fronts || !c.corpus) return null;
  const parent = nodeAt(c.fronts, path.slice(0, -1)) as GridSplit<FrontCell>;
  const i = path[path.length - 1] as number;
  const cols = parent.dir === 'cols';
  const cells = laidFronts(c.corpus, roleThickness(c.roles, 'carcass'), c.fronts).panels.filter((x) =>
    path.every((v, k) => x.path[k] === v),
  );
  const lo = Math.min(...cells.map((x) => (cols ? x.rect.x0 : x.rect.z0)));
  const hi = Math.max(...cells.map((x) => (cols ? x.rect.x1 : x.rect.z1)));
  const set = (v: Record<string, unknown>) => s.run('cabinet.setFrontSize', { cabinetId: c.id, path, ...v });
  return (
    <>
      <Num
        label={cols ? 'Šířka čela' : 'Výška čela'}
        testid="front-size"
        of={`${c.id}/${path.join('.')}`}
        value={Math.round(hi - lo)}
        on={(size) => set({ size })}
      />
      <label class="check">
        <input
          type="checkbox"
          data-testid="front-even"
          checked={parent.sizes[i] == null}
          onChange={(e) => set({ size: e.currentTarget.checked ? null : Math.round(hi - lo) })}
        />
        Rovnoměrné
      </label>
    </>
  );
}

/** Vlastní madlo (KOV) má v nabídce hodnotu `tpl:<id šablony>`. */
const TPL = 'tpl:';
const handleValue = (s: Session, cell: FrontCell) => {
  const tpl = customHandleTemplateId(s.model, cell.handle);
  return tpl ? `${TPL}${tpl}` : (handleKindOf(s.model, cell.handle) ?? '');
};
const handleParam = (k: string) =>
  k.startsWith(TPL) ? { template: k.slice(TPL.length) } : k ? handleRequest(k as CabinetHandleKind) : null;

/** Dokončení čela: úchytka a prosklení. */
function Finish({ s, c, path, cell }: { s: Session; c: Cabinet; path: GridPath; cell: FrontCell }) {
  const base = { cabinetId: c.id, path };
  const set = (v: Record<string, unknown>) => s.run('cabinet.setFront', { ...base, ...v });
  const shut = cell.front !== 'none';
  return (
    <>
      {shut && (
        <Pick
          label="Úchytka"
          testid="front-handle"
          value={handleValue(s, cell)}
          items={[
            ...HANDLES,
            ...frontHandleTemplates(s.model).map((t) => [`${TPL}${t.id}`, t.name] as const),
          ]}
          on={(k) => set({ handle: handleParam(k) })}
        />
      )}
      {(cell.front === 'door' || cell.front === 'doors') && (
        <Pick
          label="Prosklení"
          testid="front-glazing"
          value={cell.glazing?.kind ?? 'none'}
          items={GLAZING}
          on={(kind) => s.run('cabinet.setGlazing', { ...base, kind, fronts: true })}
        />
      )}
    </>
  );
}

/** Obsah čela: druh, pant, druh pantu, zásuvky, úchytka, prosklení. */
function Content({ s, c, path, cell }: { s: Session; c: Cabinet; path: GridPath; cell: FrontCell }) {
  const base = { cabinetId: c.id, path };
  const set = (v: Record<string, unknown>) => s.run('cabinet.setFront', { ...base, ...v });
  const shut = cell.front !== 'none';
  return (
    <>
      <Pick
        label="Čelo"
        testid="front-kind"
        value={cell.front}
        items={FRONTS}
        on={(front) => set({ front })}
      />
      {cell.front === 'door' && (
        <Pick
          label="Pant"
          testid="front-hinge"
          value={cell.hinge ?? 'left'}
          items={HINGES}
          on={(hinge) => set({ hinge })}
        />
      )}
      {shut && (
        <Pick
          label="Druh pantu"
          testid="front-overlay"
          value={cell.overlay ?? 'full'}
          items={OVERLAYS}
          on={(overlay) => set({ overlay })}
        />
      )}
      {cell.front === 'drawers' && (
        <Num
          label="Zásuvek"
          testid="front-drawers"
          value={cell.drawers ?? 3}
          on={(drawers) => set({ drawers })}
        />
      )}
      <Finish s={s} c={c} path={path} cell={cell} />
    </>
  );
}

/** Vlastnosti pole nezávislých čel na cestě `path` (vybrané čelo). */
export function FrontProps({ s, c, path }: { s: Session; c: Cabinet; path: GridPath }) {
  if (!c.fronts) return null;
  const cell = nodeAt(c.fronts, path) as FrontCell;
  const base = { cabinetId: c.id, path };
  const split = (dir: string) => s.run('cabinet.splitFront', { ...base, dir });
  return (
    <fieldset class="ib-sub" data-testid="front-props">
      <legend>Čelo {path.map((i) => i + 1).join('.') || '1'} (nezávislé)</legend>
      <Content s={s} c={c} path={path} cell={cell} />
      <Size s={s} c={c} path={path} />
      <div class="row">
        <button data-testid="front-split-cols" onClick={() => split('cols')}>
          Rozdělit vedle sebe
        </button>
        <button data-testid="front-split-rows" onClick={() => split('rows')}>
          Rozdělit nad sebou
        </button>
        {path.length > 0 && (
          <button data-testid="front-merge" onClick={() => s.run('cabinet.mergeFront', base)}>
            Sloučit
          </button>
        )}
      </div>
      <FrontProblems c={c} path={path} />
    </fieldset>
  );
}
