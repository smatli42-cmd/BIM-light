// Skupina Vzhled čel (schválená maketa var. A): dlaždice stylů s kresbou vlysů a výplně, úprava stylu
// (vlysy s kótami v obrázku, spoj, výplň) a úchytka. Styl je společný pro projekt, proto varování předem.
import {
  CABINET_HANDLE_KINDS,
  customHandleTemplateId,
  frontHandleTemplates,
  handleKindOf,
  handleRequest,
  FRONT_STYLE_TEMPLATES,
  GLASS_KINDS,
  GLASS_NAMES,
  type CabinetHandleKind,
  type CabinetSpace,
  type FrameFrontSpec,
  type FrontStyle,
  type Model,
} from '@bim-light/core';
import { Cap, More, Num, Select, Sub, Tiles, type TileItem } from './fields.tsx';
import { useLeaf } from './groups-fronts.tsx';
import { CustomHandlePic } from './handle-custom-pic.tsx';
import { HandlePic, JointPic, StilesPic, StylePic } from './pics-tiles.tsx';
import { hasFronts, leavesOf } from './summary.ts';
import { LookMore } from './space-more.tsx';
import type { PanelCtx } from './CabinetPanel.tsx';

type Set = (p: Record<string, unknown>) => void;

const HANDLES: Record<CabinetHandleKind | 'none', string> = {
  none: 'Bez',
  bar: 'Madlo',
  knob: 'Knoflík',
  edge: 'Lišta',
  push: 'Tlačný',
};
/** Dlaždice „Hladké“, když projekt hladký styl nemá = čelo bez stylu. */
const PLAIN = 'none';
const TPL = 'tpl:';
const soft = (name: string) => name.replace('Celoskleněn', 'Celo­skleněn');

/**
 * Dlaždice stylů ve stálém pořadí: šablony knihovny (styl projektu z téže šablony, jinak `tpl:klíč` – vznikne
 * až klikem) a za nimi vlastní styly projektu.
 */
export function styleItems(m: Model): TileItem<string>[] {
  const own = Object.values(m.frontStyles);
  const used = new Set<string>();
  const fromLibrary = FRONT_STYLE_TEMPLATES.map((t) => {
    const x = own.find((o) => o.source?.itemId === t.key);
    if (x) used.add(x.id);
    const v = x?.id ?? (t.spec.kind === 'solid' ? PLAIN : `${TPL}${t.key}`);
    return { v, name: soft(x?.name ?? t.name), pic: <StylePic spec={x ?? t.spec} /> };
  });
  const rest = own.filter((x) => !used.has(x.id));
  return [...fromLibrary, ...rest.map((x) => ({ v: x.id, name: soft(x.name), pic: <StylePic spec={x} /> }))];
}

/** Vybraná dlaždice: styl přihrádky; bez stylu Hladké, jen prosklení bez stylu neoznačí nic. */
export function styleValue(m: Model, sp: CabinetSpace): string | null {
  if (sp.styleId) return sp.styleId;
  if (sp.glazing) return null;
  return styleItems(m)[0]?.v ?? null;
}

const INFILLS = [
  ['panel', 'deska'],
  ['glass', 'sklo'],
  ['slats', 'lamely'],
] as const;
const GLASS = GLASS_KINDS.map((k) => [k, GLASS_NAMES[k]] as const);
const JOINTS = [
  { v: 'miter', name: 'Pokos 45°', pic: <JointPic joint="miter" /> },
  { v: 'butt', name: 'Tupý na čep', pic: <JointPic joint="butt" /> },
] as const;

/** Výplň rámu: druh, lamely nebo sklo, tloušťka (v maketě jen lamely, ostatní volby program už měl). */
function Infill({ f, set }: { f: FrameFrontSpec; set: Set }) {
  const i = f.infill;
  return (
    <>
      <div class="cp-row2">
        <Select
          label="Výplň"
          testid="cp-style-infill"
          value={i.kind}
          items={INFILLS}
          on={(infill) => set({ infill })}
        />
        <Num
          label="Tloušťka výplně"
          testid="cp-style-infill-t"
          value={i.thickness}
          on={(infillThickness) => set({ infillThickness })}
        />
      </div>
      {i.kind === 'glass' && (
        <Select
          label="Sklo"
          testid="cp-style-glass"
          value={i.glass}
          items={GLASS}
          on={(glass) => set({ glass })}
        />
      )}
    </>
  );
}

/** Šířky vlysů a u lamel šířka a mezera. */
function Sizes({ f, set }: { f: FrameFrontSpec; set: Set }) {
  const slats = f.infill.kind === 'slats' ? f.infill : null;
  return (
    <>
      <div class="cp-row2">
        <Num
          label="Svislé vlysy"
          testid="cp-style-stile"
          dim="S"
          value={f.stile}
          on={(stile) => set({ stile })}
        />
        <Num
          label="Vodorovné vlysy"
          testid="cp-style-rail"
          dim="R"
          value={f.rail}
          on={(rail) => set({ rail })}
        />
      </div>
      {slats && (
        <div class="cp-row2">
          <Num
            label="Šířka lamely"
            testid="cp-style-slat"
            value={slats.width}
            on={(slatWidth) => set({ slatWidth })}
          />
          <Num
            label="Mezera lamel"
            testid="cp-style-gap"
            value={slats.gap}
            on={(slatGap) => set({ slatGap })}
          />
        </div>
      )}
    </>
  );
}

function StyleEdit({ ctx, style }: { ctx: PanelCtx; style: FrontStyle | undefined }) {
  if (style?.kind !== 'frame') return <Cap>Tenhle styl nemá vlysy, není co upravovat.</Cap>;
  const set: Set = (p) => ctx.s.run('frontStyle.update', { styleId: style.id, ...p });
  return (
    <>
      <p class="cp-warn">{`Styl je společný pro celý projekt. Úprava změní všechna čela se stylem ${style.name}.`}</p>
      <div class="cp-pic">
        <StilesPic spec={style} w={ctx.w} h={178} />
      </div>
      <Sizes f={style} set={set} />
      <Tiles
        testid="cp-style-joint"
        label="Spoj vlysů"
        cols={2}
        value={style.joint}
        items={JOINTS}
        on={(joint) => set({ joint })}
      />
      {style.joint === 'butt' && (
        <Num
          label="Délka čepu"
          testid="cp-style-tenon"
          line
          value={style.tenon}
          on={(tenon) => set({ tenon })}
        />
      )}
      <Infill f={style} set={set} />
    </>
  );
}

const SWINGS = ['door', 'doors', 'drawers'];

/** Hodnota dlaždice úchytky: druh, nebo `tpl:<id>` u vlastního madla (KOV). */
function handleValue(m: Model, sp: CabinetSpace): string {
  const tpl = customHandleTemplateId(m, sp.handle);
  return tpl ? `${TPL}${tpl}` : (handleKindOf(m, sp.handle) ?? 'none');
}

export function Handles({ m, sp, set }: { m: Model; sp: CabinetSpace; set: Set }) {
  const handles = (['none', ...CABINET_HANDLE_KINDS] as const).map((v) => ({
    v: v as string,
    name: HANDLES[v],
    pic: <HandlePic kind={v} />,
  }));
  const own = frontHandleTemplates(m).map((t) => ({
    v: `${TPL}${t.id}`,
    name: t.name,
    pic: <CustomHandlePic m={m} templateId={t.id} />,
  }));
  const pick = (k: string) =>
    set({
      handle: k.startsWith(TPL)
        ? { template: k.slice(TPL.length) }
        : k === 'none'
          ? null
          : handleRequest(k as CabinetHandleKind),
    });
  return (
    <>
      <Sub>Úchytka</Sub>
      <Tiles
        testid="cp-handle"
        label="Úchytka"
        value={handleValue(m, sp)}
        items={[...handles, ...own]}
        on={pick}
      />
    </>
  );
}

/** Proč vzhled čela vybrané přihrádky nastavit nejde; null = jde. */
export function lookProblem(ctx: PanelCtx): string | null {
  const leaf = leavesOf(ctx.c)[ctx.sel];
  if (!leaf || !hasFronts(ctx.c))
    return 'Skříň je celá otevřená. Vzhled čel se nastaví, až jí ve skupině Čela dáš dvířka nebo zásuvky.';
  if (SWINGS.includes(leaf.panel.front)) return null;
  return `Přihrádka ${ctx.sel + 1} nemá dvířka ani zásuvky. Vyber jinou klikem do výkresu, nebo jí dej čelo ve skupině Čela.`;
}

/** Styl čela vybrané přihrádky a jeho úprava. */
export function Styles({ ctx }: { ctx: PanelCtx }) {
  const { s, c } = ctx;
  const { leaf } = useLeaf(ctx);
  if (!leaf) return null;
  const sp = leaf.panel;
  const pickStyle = (v: string) =>
    s.run('cabinet.setFrontStyle', {
      cabinetId: c.id,
      path: leaf.path,
      ...(v.startsWith(TPL) ? { template: v.slice(TPL.length) } : { styleId: v === PLAIN ? null : v }),
    });
  return (
    <>
      <Tiles
        testid="cp-style"
        label="Styl čela"
        value={styleValue(s.model, sp)}
        items={styleItems(s.model)}
        on={pickStyle}
      />
      <More label="Upravit styl: vlysy, spoj, výplň" testid="cp-style-more">
        <StyleEdit ctx={ctx} style={sp.styleId ? s.model.frontStyles[sp.styleId] : undefined} />
      </More>
    </>
  );
}

export function Look({ ctx }: { ctx: PanelCtx }) {
  const { leaf, set } = useLeaf(ctx);
  const why = lookProblem(ctx);
  if (!leaf || why) return <Cap>{why}</Cap>;
  const n = leavesOf(ctx.c).length;
  return (
    <>
      <Styles ctx={ctx} />
      <Handles m={ctx.s.model} sp={leaf.panel} set={set} />
      <LookMore ctx={ctx} path={leaf.path} sp={leaf.panel} />
      {n > 1 && (
        <Cap>
          Platí pro <b>přihrádku {ctx.sel + 1}</b> z {n}. Jinou vybereš klikem do výkresu.
        </Cap>
      )}
    </>
  );
}
