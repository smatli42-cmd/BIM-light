// Skupiny panelu skříně R7 A: Čela (druh čela vybrané přihrádky, zásuvky, pant), Vzhled čel (styl
// a úchytka) a Dolištování (lišty kolem skříně a Dotáhnout). Vše volá příkazy jádra.
import {
  CABINET_HANDLE_KINDS,
  CABINET_HANDLE_NAMES,
  DOOR_OVERLAYS,
  FRONT_STYLE_TEMPLATES,
  MAX_DRAWERS,
  OVERLAY_NAMES,
  drawerCount,
  type CabinetSpace,
  type FrontStyleSpec,
} from '@bim-light/core';
import { fitFillers } from '../cabinet/CabinetFillers.tsx';
import { FrontStyleProps } from '../cabinet-editor/FrontStyleProps.tsx';
import { Button } from '../kit/Button.tsx';
import { Hint, More, NumRow, Step, Tiles } from './fields.tsx';
import { FrontPic } from './pics-cabinet.tsx';
import { FrontPic as FrontKindPic, HandlePic, OverlayPic, StylePic } from './pics-tiles.tsx';
import { leavesOf } from './summary.ts';
import type { PanelCtx } from './CabinetPanel.tsx';

const KINDS = [
  ['none', 'Otevřená'],
  ['left', 'Pant vlevo'],
  ['right', 'Pant vpravo'],
  ['doors', 'Pár dvířek'],
  ['drawers', 'Zásuvky'],
  ['filler', 'Pevná výplň'],
] as const;
type Kind = (typeof KINDS)[number][0];

function kindOf(sp: CabinetSpace): Kind | null {
  if (sp.front === 'door') return sp.hinge === 'right' ? 'right' : 'left';
  return sp.front === 'integrated' ? null : sp.front;
}

const patchOf = (k: Kind) => (k === 'left' || k === 'right' ? { front: 'door', hinge: k } : { front: k });

function useLeaf(ctx: PanelCtx) {
  const leaf = leavesOf(ctx.c)[ctx.sel];
  const set = (p: Record<string, unknown>) =>
    leaf && ctx.s.run('cabinet.setSpace', { cabinetId: ctx.c.id, path: leaf.path, ...p });
  return { leaf, set };
}

export function Fronts({ ctx }: { ctx: PanelCtx }) {
  const { leaf, set } = useLeaf(ctx);
  if (!leaf) return null;
  const sp = leaf.panel;
  const kinds = KINDS.map(([v, name]) => ({ v, name, pic: <FrontKindPic kind={v} /> }));
  const overlays = DOOR_OVERLAYS.map((v) => ({ v, name: OVERLAY_NAMES[v], pic: <OverlayPic kind={v} /> }));
  return (
    <>
      <div class="cp-pic-box">
        <FrontPic c={ctx.c} mode="front" sel={ctx.sel} pick={ctx.pick} />
      </div>
      <Hint>{`Čelo přihrádky ${ctx.sel + 1} – jinou vyberte klikem do obrázku.`}</Hint>
      <Tiles testid="cp-front" value={kindOf(sp)} items={kinds} on={(k) => set(patchOf(k))} />
      {sp.front === 'drawers' && (
        <Step
          label="Zásuvek nad sebou"
          testid="cp-drawers"
          value={drawerCount(sp)}
          min={1}
          max={MAX_DRAWERS}
          on={(drawers) => set({ drawers })}
        />
      )}
      {sp.front !== 'none' && sp.front !== 'filler' && (
        <>
          <p class="cp-label">Jak čelo kryje bok</p>
          <Tiles
            testid="cp-overlay"
            value={sp.overlay ?? 'full'}
            items={overlays}
            on={(overlay) => set({ overlay })}
          />
        </>
      )}
    </>
  );
}

const picOf = (spec: FrontStyleSpec) =>
  spec.kind === 'frame' ? (spec.infill.kind === 'glass' ? 'frame-glass' : 'frame') : spec.kind;

/** Styly: styly projektu, pak šablony knihovny, které projekt ještě nemá (tpl:klíč). */
function styleItems(ctx: PanelCtx) {
  const own = Object.values(ctx.s.model.frontStyles);
  const have = new Set(own.map((x) => x.source?.itemId));
  return [
    ...own.map((x) => ({ v: x.id, name: x.name, pic: <StylePic kind={picOf(x)} /> })),
    ...FRONT_STYLE_TEMPLATES.filter((t) => !have.has(t.key)).map((t) => ({
      v: `tpl:${t.key}`,
      name: t.name,
      note: 'ze šablony knihovny',
      pic: <StylePic kind={picOf(t.spec)} />,
    })),
  ];
}

export function Look({ ctx }: { ctx: PanelCtx }) {
  const { s, c } = ctx;
  const { leaf, set } = useLeaf(ctx);
  if (!leaf || !['door', 'doors', 'drawers'].includes(leaf.panel.front))
    return <Hint>Vybraná přihrádka nemá dvířka ani zásuvky – čelo nastavte ve skupině Čela.</Hint>;
  const sp = leaf.panel;
  const pickStyle = (v: string) =>
    s.run('cabinet.setFrontStyle', {
      cabinetId: c.id,
      path: leaf.path,
      ...(v.startsWith('tpl:') ? { template: v.slice(4) } : { styleId: v }),
    });
  const handles = [
    { v: 'none', name: 'Bez úchytky', pic: <HandlePic kind="none" /> },
    ...CABINET_HANDLE_KINDS.map((v) => ({ v, name: CABINET_HANDLE_NAMES[v], pic: <HandlePic kind={v} /> })),
  ];
  return (
    <>
      <Hint>{`Čela přihrádky ${ctx.sel + 1}.`}</Hint>
      <Tiles testid="cp-style" value={sp.styleId ?? null} items={styleItems(ctx)} on={pickStyle} />
      <More label="Upravit styl: vlysy, spoj, výplň" testid="cp-style-more">
        <FrontStyleProps s={s} c={c} path={leaf.path} />
      </More>
      <p class="cp-label">Úchytka</p>
      <Tiles
        testid="cp-handle"
        value={sp.handle?.kind ?? 'none'}
        items={handles}
        on={(k) => set({ handle: k === 'none' ? null : { kind: k } })}
      />
    </>
  );
}

const SIDES = [
  ['left', 'Vlevo'],
  ['top', 'Nahoře'],
  ['right', 'Vpravo'],
] as const;

export function Fillers({ ctx }: { ctx: PanelCtx }) {
  const { s, c } = ctx;
  if (!c.corpus) return <Hint>Dolištování má jen skříň s korpusem z parametrů.</Hint>;
  const f = c.corpus.fillers ?? {};
  return (
    <>
      {SIDES.map(([k, label]) => (
        <NumRow
          key={k}
          label={label}
          testid={`cp-filler-${k}`}
          value={f[k] ?? 0}
          on={(v) => s.run('cabinet.setCorpus', { cabinetId: c.id, fillers: { [k]: Math.max(0, v) } })}
        />
      ))}
      <Button testid="cp-fillers-fit" onClick={() => fitFillers(s, c)}>
        Dotáhnout ke stěně a stropu
      </Button>
      <Hint>0 = bez lišty. Dotáhnout najde stěnu, sousední skříň a strop do 300 mm.</Hint>
    </>
  );
}
