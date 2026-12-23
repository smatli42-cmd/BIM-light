// Info box situace (schválená maketa SA1, SA2): Pohled, Podklady, vybrané číslo parcely nebo podklad a Pozemky.
// Skupiny dalších etap (sítě, přípojky, tabulka pozemků) se ukážou, až budou fungovat.
import { BOUNDARIES, NUMBERS, viewBackdrops, type View } from '@bim-light/core';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import { pickedParcel, siteUi } from '../../session/site-ui.ts';
import { Group, Groups, InfoHead, Row } from '../infopanel/parts.tsx';
import { Button } from '../kit/Button.tsx';
import { ScaleSelect } from '../ScaleSelect.tsx';
import { cz, Value } from '../terrain/parts.tsx';
import { BackdropList } from './BackdropList.tsx';
import { openAdd, openCheck } from './open.ts';
import { BackdropPart, NumberPart } from './site-picked.tsx';
import { Plots } from './site-plots.tsx';
import '../../styles/terrain.css';
import '../../styles/site.css';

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
      sum={`styl ${d.styles[v.styleId]?.name ?? ''}, 1 : ${v.scale}`}
    >
      <Row label="Styl">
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
      <Row label="Měřítko">
        <ScaleSelect
          value={v.scale}
          testid="site-scale"
          onPick={(scale) => s.run('view.setScale', { viewId: v.id, scale })}
        />
      </Row>
      {f && (
        <Value label="Výřez na výkres">
          {m(f.max.x - f.min.x)} × {m(f.max.y - f.min.y)} m
        </Value>
      )}
    </Group>
  );
}

const count = (n: number) => (n === 1 ? '1 podklad' : n < 5 ? `${n} podklady` : `${n} podkladů`);

function Backdrops({ s, v, picked }: { s: Session; v: View; picked: string | null }) {
  const site = s.model.site;
  const n = viewBackdrops(s.model, v).length;
  const chars =
    (site?.images ?? []).reduce((a, i) => a + i.data.length, 0) +
    (site?.parcels.length ? JSON.stringify(site.parcels).length : 0);
  const sum = n ? `${count(n)}, v projektu ${cz(Math.max(0.1, chars / 1e6), 1)} MB` : 'žádné';
  const checkable = site?.images.some((i) => i.origin === 'cuzk') || !!site?.parcels.length;
  return (
    <Group s={s} k="sit-podklady" icon="layers" title="Podklady" sum={sum}>
      {n > 0 && <BackdropList s={s} v={v} picked={picked} />}
      {flag('situace') && (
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
      )}
    </Group>
  );
}

export function SiteInfo({ s, v }: { s: Session; v: View }) {
  const list = viewBackdrops(s.model, v);
  const p = pickedParcel(s);
  // Bez výběru je po ruce viditelný snímek (maketa SA2).
  const b = p
    ? undefined
    : (list.find((x) => x.id === siteUi(s).backdropId) ??
      list.find((x) => x.visible && x.id !== NUMBERS && x.id !== BOUNDARIES));
  return (
    <>
      <InfoHead
        icon="site"
        title={v.name}
        sub={list.length ? 'pohled shora, sever nahoře' : 'zatím bez podkladů'}
      />
      <Groups>
        <ViewPart s={s} v={v} />
        <Backdrops s={s} v={v} picked={b?.id ?? null} />
        {p && <NumberPart s={s} v={v} p={p} />}
        {b && <BackdropPart s={s} v={v} b={b} />}
        <Plots s={s} p={p} />
      </Groups>
    </>
  );
}
