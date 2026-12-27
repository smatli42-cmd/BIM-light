// Úchytky podle makety: druh obrázkem včetně vlastních z AI, kde na čele obrázkem, míry. Tělo je společné pro skříň i
// sestavu; polohu ukazuje velká kresba hned, protože se zapisuje do modelu.
import {
  BAR_LENGTHS,
  frontHandleTemplates,
  handleInfo,
  type CabinetHandleKind,
  type CabinetHandleSpec,
  type HandlePlace,
} from '@bim-light/core';
import { Num } from '../../cabinet-panel/fields.tsx';
import { CustomHandlePic } from '../../cabinet-panel/handle-custom-pic.tsx';
import type { FnId } from '../fn-texts.ts';
import { applyLook, common, dropHandles, handleKey, handleParam, type Look } from '../look.ts';
import { Act, Grid, Note, Section, Tabs, Tile } from '../parts.tsx';
import { lessKey } from '../targets.ts';
import { FnTile, NO_FRONTS, ScopeTiles } from './look.tsx';

const KINDS: readonly (readonly [FnId, CabinetHandleKind | 'none'])[] = [
  ['uch_madlo', 'bar'],
  ['uch_knoflik', 'knob'],
  ['uch_lista', 'edge'],
  ['uch_tlacny', 'push'],
  ['uch_bez', 'none'],
];
const FLAT: readonly (readonly [FnId, HandlePlace])[] = [
  ['uchNah', 'top'],
  ['uchStr', 'middle'],
  ['uchDol', 'bottom'],
];
const HEIGHTS = [
  ['auto', 'Podle výšky'],
  ['top', 'Nahoře'],
  ['middle', 'Střed'],
  ['bottom', 'Dole'],
] as const;
/** Výchozí odstupy osy úchytky (cabinet/handles.ts). */
const SIDE = 40;
const EDGE = 60;

function Kinds({ l, now }: { l: Look; now: string | undefined }) {
  const m = l.s.model;
  /** Ctrl nebo Shift + klik úchytku ubere. */
  const set = (key: string, e: MouseEvent) =>
    lessKey(e) ? dropHandles(l) : applyLook(l, 'Úchytka', { handle: handleParam(key) });
  return (
    <Section title="Druh">
      <Grid>
        {KINDS.map(([id, key]) => (
          <FnTile key={id} id={id} on={now === key} run={(e) => set(key, e)} />
        ))}
        {frontHandleTemplates(m).map((t) => (
          <Tile
            key={t.id}
            testid={`cm-handle-${t.id}`}
            name={t.name}
            note="můj díl z AI"
            pic={<CustomHandlePic m={m} templateId={t.id} />}
            on={now === `tpl:${t.id}`}
            run={(e) => set(`tpl:${t.id}`, e)}
          />
        ))}
      </Grid>
    </Section>
  );
}

const orientOf = (h: CabinetHandleSpec | undefined, drawers: boolean) =>
  h?.orient ?? (drawers ? 'horizontal' : 'vertical');

/** Kde na čele: svisle u boku, nebo vodorovně nahoře, uprostřed a dole; knoflík jen výšku. */
function Where({ l, knob }: { l: Look; knob: boolean }) {
  const orient = common(l, (f) => orientOf(f.cell.handle, f.cell.front === 'drawers'));
  const place = common(l, (f) => f.cell.handle?.place ?? (f.cell.front === 'drawers' ? 'middle' : 'auto'));
  const flat = orient === 'horizontal';
  const set = (p: Record<string, unknown>) => applyLook(l, 'Místo úchytky', p);
  if (knob)
    return (
      <Section title="Kde na čele">
        <Height value={place} set={set} />
      </Section>
    );
  return (
    <Section title="Kde na čele">
      <div class="cm-dnes">
        <Grid kind="ctyri">
          <FnTile id="uchSvis" on={orient === 'vertical'} run={() => set({ orient: 'vertical' })} />
          {FLAT.map(([id, v]) => (
            <FnTile
              key={id}
              id={id}
              on={flat && place === v}
              run={() => set({ orient: 'horizontal', place: v })}
            />
          ))}
        </Grid>
        {orient === 'vertical' && <Height value={place} set={set} />}
      </div>
    </Section>
  );
}

const Height = (p: { value: string | undefined; set: (v: Record<string, unknown>) => void }) => (
  <Tabs
    testid="cm-handle-height"
    label="Výška na čele"
    value={(p.value ?? '') as (typeof HEIGHTS)[number][0]}
    items={HEIGHTS}
    on={(v) => p.set({ place: v === 'auto' ? null : v })}
  />
);

/** Rozteč, průměr nebo délka úchytky; vlastní díl z AI má míry ve své šabloně. */
const SIZE_LABEL = { bar: 'Rozteč madla', knob: 'Průměr', edge: 'Délka lišty' } as const;

function Size({ l, kind }: { l: Look; kind: 'bar' | 'knob' | 'edge' }) {
  const size = common(l, (f) => (f.cell.handle && handleInfo(l.s.model, f.cell.handle)?.size) ?? 0);
  const set = (v: number) => applyLook(l, 'Rozměr úchytky', { handle: handleParam(kind, v) });
  return (
    <Num
      label={SIZE_LABEL[kind]}
      testid="cm-handle-length"
      value={size ?? 0}
      mixed={size === undefined}
      on={set}
    />
  );
}

/** Řada roztečí jedním klikem. */
function Series({ l }: { l: Look }) {
  const size = common(l, (f) => (f.cell.handle && handleInfo(l.s.model, f.cell.handle)?.size) ?? 0);
  return (
    <div class="cm-tlac male" role="group" aria-label="Rozteč madla z řady">
      {BAR_LENGTHS.map((v) => (
        <Act
          key={v}
          testid={`cm-handle-length-${v}`}
          on={size === v}
          run={() => applyLook(l, 'Rozteč madla', { handle: handleParam('bar', v) })}
        >
          {String(v)}
        </Act>
      ))}
    </div>
  );
}

/** Odstupy osy od boku a od horní nebo dolní hrany. */
function Offsets({ l }: { l: Look }) {
  const side = common(l, (f) => f.cell.handle?.side ?? SIDE);
  const edge = common(l, (f) => f.cell.handle?.edge ?? EDGE);
  const place = common(l, (f) => f.cell.handle?.place ?? null);
  const flat = common(l, (f) => orientOf(f.cell.handle, f.cell.front === 'drawers')) === 'horizontal';
  const num = (key: 'side' | 'edge', label: string, v: number | undefined) => (
    <Num
      label={label}
      testid={`cm-handle-${key}`}
      value={v ?? 0}
      mixed={v === undefined}
      on={(mm) => applyLook(l, 'Místo úchytky', { [key]: mm })}
    />
  );
  return (
    <>
      {!flat && num('side', 'Od boku', side)}
      {(place === 'top' || place === 'bottom') && num('edge', 'Od kraje', edge)}
    </>
  );
}

const DEFAULT_PLACE = { orient: null, place: null, side: null, edge: null };

/** Zpět na pravidlo programu: dvířka svisle u hrany, zásuvka vodorovně uprostřed. Bez vlastní polohy se neukáže. */
function Reset({ l }: { l: Look }) {
  const own = l.fields.some(
    ({ cell: { handle: h } }) => h?.orient || h?.place || h?.side != null || h?.edge != null,
  );
  if (!own) return null;
  return (
    <div class="cm-tlac">
      <Act testid="cm-handle-reset" run={() => applyLook(l, 'Místo úchytky', DEFAULT_PLACE)}>
        Vrátit výchozí místo
      </Act>
    </div>
  );
}

export function HandleBody({ l, onAi }: { l: Look; onAi: () => void }) {
  if (!l.fields.length)
    return (
      <>
        <ScopeTiles l={l} />
        <Note>{NO_FRONTS}</Note>
      </>
    );
  const now = common(l, (f) => handleKey(l, f));
  const own = now?.startsWith('tpl:') ?? false;
  const placed = now === 'bar' || now === 'knob' || own;
  return (
    <>
      <ScopeTiles l={l} />
      <Kinds l={l} now={now} />
      {now === undefined && <Note>Čela mají různé úchytky. Klik na druh je sjednotí.</Note>}
      {placed && <Where l={l} knob={now === 'knob'} />}
      {placed && <Reset l={l} />}
      {(placed || now === 'edge') && (
        <Section title="Míry">
          <div class="cm-dnes">
            <div class="cp-row3">
              {placed && <Offsets l={l} />}
              {!own && <Size l={l} kind={now as 'bar' | 'knob' | 'edge'} />}
            </div>
            {now === 'bar' && <Series l={l} />}
            {now === 'edge' && <Note>Délka 0 je lišta přes celou hranu čela.</Note>}
          </div>
        </Section>
      )}
      <div class="cm-tlac">
        <Act testid="cm-handle-ai" run={onAi}>
          Další úchytka z AI…
        </Act>
      </div>
    </>
  );
}
