// Info box situace (schválená maketa SA1, SA2, TP1, SI1): Pohled, Podklady, vybrané číslo parcely, podklad nebo přípojka
// a Pozemky, nebo tabulka pozemků. Se sítěmi a přípojkami jsou nahoře jejich skupiny.
import { isDrawn, planOf, siteGraphics, siteSheetOf, viewBackdrops, type View } from '@bim-light/core';
import { setLocalItems } from '../../session/local-items.ts';
import { openSheet } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { pickedParcel, pickedUtility, siteUi } from '../../session/site-ui.ts';
import { Group, Groups, InfoHead, Row } from '../infopanel/parts.tsx';
import { SavedViewGroups } from '../infopanel/saved-view.tsx';
import { Button } from '../kit/Button.tsx';
import { Check, cz, Value } from '../terrain/parts.tsx';
import { BackdropList, otherBackdrops, shortNames } from './BackdropList.tsx';
import { openAdd, openCheck } from './open.ts';
import { openPlotTable, PlotTableInfo } from './plot-table.tsx';
import { BackdropPart } from './site-backdrop.tsx';
import { Networks, networkRows } from './site-networks.tsx';
import { Limits } from './site-limits.tsx';
import { NumberPart } from './site-picked.tsx';
import { Plots } from './site-plots.tsx';
import { Utilities, UtilityPart } from './site-utilities.tsx';
import { PresetRow, ScaleRow, UpRow } from './site-preset.tsx';
import '../../styles/terrain.css';
import '../../styles/site.css';
import { slovo } from '../../session/sada-okna.ts';

/** Výkres pohledu s předvolbou: založí ho, nebo otevře ten, na kterém už pohled je. */
function SheetButton({ s, v }: { s: Session; v: View }) {
  const { preset } = planOf(v);
  if (!preset) return null;
  const { mark } = siteSheetOf(preset);
  const own = Object.values(s.model.sheets).find((sh) =>
    sh.drawings.some((d) => d.source.kind === 'view' && d.source.id === v.id),
  );
  const open = () => {
    if (own) return openSheet(s, own.id);
    const r = s.run('situace.createSheet', { viewId: v.id });
    if (r.ok && r.created[0]) openSheet(s, r.created[0]);
  };
  return (
    <Button small testid="site-sheet" onClick={open}>
      {own ? `Otevřít výkres ${mark}` : `Vytvořit výkres ${mark}`}
    </Button>
  );
}

function ViewPart({ s, v }: { s: Session; v: View }) {
  const d = s.model.display;
  const f = v.crop;
  const m = (mm: number) => Math.round(mm / 1000);
  return (
    <Group
      s={s}
      k="sit-pohled"
      icon="eye"
      title="Pohled"
      sum={`${slovo('styl', 'sada')} ${d.styles[v.styleId]?.name ?? ''}, 1 : ${v.scale}`}
    >
      <Row label={slovo('Styl', 'Sada')}>
        <select
          data-testid="site-style"
          value={v.styleId}
          onChange={(e) => s.run('view.setStyle', { viewId: v.id, styleId: e.currentTarget.value })}
        >
          {Object.values(d.styles).map((st) => (
            <option key={st.id} value={st.id}>
              {st.name}
            </option>
          ))}
        </select>
      </Row>
      <PresetRow s={s} v={v} />
      <ScaleRow s={s} v={v} />
      <UpRow s={s} v={v} />
      <Check
        on={siteGraphics(s.model, v).item('site.setback') !== null}
        testid="site-setbacks"
        title="Kóty od stavby k hranici řešeného pozemku; po posunu stavby se přepíšou"
        set={(visible) => setLocalItems(s, { 'site.setback': { visible } })}
      >
        Odstupy od hranic
      </Check>
      {f && (
        <Value label="Výřez na výkres">
          {m(f.max.x - f.min.x)} × {m(f.max.y - f.min.y)} m
        </Value>
      )}
      <SheetButton s={s} v={v} />
    </Group>
  );
}

const count = (n: number) => (n === 1 ? '1 podklad' : n < 5 ? `${n} podklady` : `${n} podkladů`);

/** `rest` = sítě a přípojky mají vlastní skupiny, tady je zbytek (maketa SI1). */
function Backdrops(p: { s: Session; v: View; picked: string | null; rest: boolean }) {
  const { s, v, picked, rest } = p;
  const site = s.model.site;
  const n = otherBackdrops(s.model, v).length;
  const chars =
    (site?.images ?? []).reduce((a, i) => a + i.data.length, 0) +
    (site?.parcels.length ? JSON.stringify(site.parcels).length : 0);
  const sum = rest
    ? shortNames(s.model, v)
    : n
      ? `${count(n)}, v projektu ${cz(Math.max(0.1, chars / 1e6), 1)} MB`
      : 'žádné';
  const checkable = site?.images.some((i) => i.origin === 'cuzk') || !!site?.parcels.length;
  return (
    <Group
      s={s}
      k={rest ? 'sit-ostatni' : 'sit-podklady'}
      icon="layers"
      title={rest ? 'Ostatní podklady' : 'Podklady'}
      sum={sum}
    >
      {n > 0 && <BackdropList s={s} v={v} picked={picked} />}
      <div class="sp-btns">
        <Button testid="site-add" onClick={() => openAdd(s, v.id)}>
          + Přidat
        </Button>
        {checkable && (
          <Button testid="site-check" onClick={() => void openCheck(s)}>
            Zkontrolovat
          </Button>
        )}
      </div>
    </Group>
  );
}

export function SiteInfo({ s, v }: { s: Session; v: View }) {
  if (siteUi(s).tableOf === v.id) return <PlotTableInfo s={s} />;
  const list = viewBackdrops(s.model, v);
  const p = pickedParcel(s);
  const u = pickedUtility(s);
  // Sítě a přípojky mají vlastní skupiny nahoře, ostatní podklady jsou pod nimi (maketa SI1).
  const nets = networkRows(s.model, v).length > 0;
  const rest = nets || !!s.model.site?.utilities?.length;
  // Bez výběru je po ruce viditelný snímek (maketa SA2).
  const b =
    p || u
      ? undefined
      : (list.find((x) => x.id === siteUi(s).backdropId) ??
        (rest ? undefined : list.find((x) => x.visible && !isDrawn(x.id))));
  return (
    <>
      <InfoHead
        icon="site"
        title={v.name}
        sub={
          list.length
            ? `pohled shora, ${planOf(v).up ? 'otočený podle domu' : 'sever nahoře'}`
            : 'zatím bez podkladů'
        }
      />
      <Groups>
        <Networks s={s} v={v} />
        {rest && <Utilities s={s} v={v} />}
        {u && <UtilityPart s={s} u={u} />}
        {rest && <Backdrops s={s} v={v} picked={b?.id ?? null} rest />}
        <ViewPart s={s} v={v} />
        <SavedViewGroups s={s} v={v} />
        {!rest && <Backdrops s={s} v={v} picked={b?.id ?? null} rest={false} />}
        {p && <NumberPart s={s} v={v} p={p} />}
        {b && <BackdropPart s={s} v={v} b={b} />}
        {!rest && list.length > 0 && <Utilities s={s} v={v} />}
        <Plots s={s} p={p} table={() => openPlotTable(s, v)} />
        <Limits s={s} />
      </Groups>
    </>
  );
}
