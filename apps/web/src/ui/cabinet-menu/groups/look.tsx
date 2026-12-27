// Vzhled čel podle makety: styl obrázkem, usazení, míry stylu, „Použít na“, nový a smazaný vlastní styl. Stejné tělo má
// panel skříně i panel sestavy, liší se jen rozsahem (look.ts).
import {
  FRONT_STYLE_TEMPLATES,
  frontStyleFieldCount,
  type DoorOverlay,
  type FrontStyle,
  type Model,
} from '@bim-light/core';
import { StylePic } from '../../cabinet-panel/pics-tiles.tsx';
import { FN, type FnId, type FnText } from '../fn-texts.ts';
import { applyLook, common, type Look } from '../look.ts';
import { Act, Grid, Note, Section, Tile } from '../parts.tsx';
import { StyleFields } from './look-style.tsx';

export const NO_FRONTS = 'Není tu žádné čelo. Dejte přihrádce dvířka nebo zásuvky ve skupině Čela.';

/** Dlaždice šablon v pořadí makety. */
const STYLES: readonly (readonly [FnId, string])[] = [
  ['st_hladke', 'hladke'],
  ['st_ramova', 'ramove-dub'],
  ['st_cep', 'ramove-cep'],
  ['st_sklo', 'ramove-sklo'],
  ['st_lamely', 'ramove-lamely'],
  ['st_celosklo', 'celosklenene'],
];
export const PANT = 'Pant (usazení na korpusu)';
export const SEATS: readonly (readonly [FnId, DoorOverlay])[] = [
  ['pantN', 'full'],
  ['pantP', 'half'],
  ['pantV', 'inset'],
];

/** Styl projektu ze šablony knihovny. */
const fromTemplate = (m: Model, key: string) =>
  Object.values(m.frontStyles).find((x) => x.source?.itemId === key);
/** Vlastní styly projektu: všechny kromě prvního z každé šablony. */
const ownStyles = (m: Model) => {
  const lib = FRONT_STYLE_TEMPLATES.map((t) => fromTemplate(m, t.key)?.id);
  return Object.values(m.frontStyles).filter((x) => !lib.includes(x.id));
};

/** „Použít na“: na která čela změna působí. */
export function ScopeTiles({ l }: { l: Look }) {
  if (l.scopes.length < 2) return null;
  return (
    <Section title="Použít na">
      <div class="cm-tlac" role="group" aria-label="Použít na">
        {l.scopes.map(([v, name]) => (
          <Act key={v} testid={`cm-scope-${v}`} on={l.scope === v} run={() => l.setScope(v)}>
            {name}
          </Act>
        ))}
      </div>
    </Section>
  );
}

/** Dlaždice funkce s vlastní akcí (stejné jméno, obrázek a místo jako v hledání). */
export function FnTile(p: { id: FnId; on: boolean; name?: string; run: (e: MouseEvent) => void }) {
  const t: FnText = FN[p.id];
  return (
    <Tile
      testid={`cm-fn-${p.id}`}
      name={p.name ?? t.name}
      note={t.note}
      pic={t.pic ?? p.id}
      on={p.on}
      run={p.run}
    />
  );
}

/** Styl čel v rozsahu: null = hladké, undefined = liší se nebo jen prosklení bez stylu. */
export function styleNow(l: Look): FrontStyle | null | undefined {
  const id = common(l, (f) => f.cell.styleId ?? (f.cell.glazing ? '?' : ''));
  if (id === undefined || id === '?') return undefined;
  return id ? l.s.model.frontStyles[id] : null;
}

function Styles({ l, now }: { l: Look; now: FrontStyle | null | undefined }) {
  const m = l.s.model;
  const isOn = (key: string) =>
    now ? fromTemplate(m, key)?.id === now.id : now === null && key === 'hladke';
  return (
    <Section title="Styl">
      <Grid>
        {STYLES.map(([id, key]) => (
          <FnTile
            key={id}
            id={id}
            on={isOn(key)}
            run={() => applyLook(l, 'Styl čela', key === 'hladke' ? { styleId: null } : { template: key })}
          />
        ))}
        {ownStyles(m).map((t) => (
          <Tile
            key={t.id}
            testid={`cm-style-${t.id}`}
            name={t.name}
            note="vlastní"
            pic={<StylePic spec={t} />}
            on={now?.id === t.id}
            run={() => applyLook(l, 'Styl čela', { styleId: t.id })}
          />
        ))}
      </Grid>
    </Section>
  );
}

/** Kopie dnešního stylu, kterou čela v rozsahu hned dostanou. */
function copyStyle(l: Look, now: FrontStyle | null | undefined) {
  const { s } = l;
  if (now === undefined)
    return s.toast('Čela mají různé styly. Nejdřív vyberte jeden, z něj se udělá kopie.');
  const mark = s.editor.mark();
  const {
    id: _id,
    source: _s,
    name,
    ...spec
  } = now ?? { id: '', source: null, name: 'Hladké', kind: 'solid' };
  const r = s.run('frontStyle.create', { ...flat(spec as FrontStyle), name: `${name} – vlastní` });
  if (!r.ok || !applyLook(l, 'Nový styl', { styleId: r.created[0] })) return s.editor.rollback(mark);
  s.editor.squash(mark, 'Nový styl čela');
  s.changed();
}

/** Styl jako ploché parametry příkazu frontStyle.create. */
function flat(f: FrontStyle): Record<string, unknown> {
  const base = { kind: f.kind, ...(f.materialId !== undefined && { materialId: f.materialId }) };
  if (f.kind === 'glass') return { ...base, glass: f.glass, thickness: f.thickness };
  if (f.kind === 'solid') return base;
  const i = f.infill;
  return {
    ...{ ...base, stile: f.stile, rail: f.rail, joint: f.joint, tenon: f.tenon },
    ...(f.profileId && { profileId: f.profileId }),
    ...{ infill: i.kind, infillThickness: i.thickness },
    ...(i.materialId !== undefined && { infillMaterialId: i.materialId }),
    ...(i.kind === 'glass' && { glass: i.glass }),
    ...(i.kind === 'slats' && { slatWidth: i.width, slatGap: i.gap }),
  };
}

/** Kolik polí čel v projektu styl má. */
const used = (m: Model, id: string) =>
  Object.values(m.cabinets).reduce((n, c) => n + frontStyleFieldCount(c, id), 0);

function StyleActions({ l, now }: { l: Look; now: FrontStyle | null | undefined }) {
  const own = now && ownStyles(l.s.model).some((x) => x.id === now.id);
  return (
    <div class="cm-tlac">
      <Act testid="cm-style-new" run={() => copyStyle(l, now)}>
        Nový styl
      </Act>
      {own && (
        <Act
          testid="cm-style-delete"
          run={() => l.s.run('frontStyle.delete', { styleId: now.id, detach: true })}
        >
          Smazat styl
        </Act>
      )}
    </div>
  );
}

function Seats({ l }: { l: Look }) {
  const now = common(l, (f) => f.cell.overlay ?? 'full');
  return (
    <Section title={PANT}>
      <Grid>
        {SEATS.map(([id, overlay]) => (
          <FnTile
            key={id}
            id={id}
            on={now === overlay}
            run={() => applyLook(l, 'Usazení dvířek', { overlay })}
          />
        ))}
      </Grid>
    </Section>
  );
}

export function LookBody({ l }: { l: Look }) {
  if (!l.fields.length)
    return (
      <>
        <ScopeTiles l={l} />
        <Note>{NO_FRONTS}</Note>
      </>
    );
  const now = styleNow(l);
  const n = now ? used(l.s.model, now.id) : 0;
  return (
    <>
      <ScopeTiles l={l} />
      <Styles l={l} now={now} />
      <Seats l={l} />
      {now && now.kind !== 'solid' && (
        <StyleFields s={l.s} style={now} others={Math.max(0, n - l.fields.length)} />
      )}
      {now === undefined && <Note>Čela mají různé styly. Klik na styl je sjednotí.</Note>}
      <StyleActions l={l} now={now} />
      <Note>Nový styl je kopie dnešního, kterou si upravíte. Smazaný styl čela vymění za hladké.</Note>
    </>
  );
}
