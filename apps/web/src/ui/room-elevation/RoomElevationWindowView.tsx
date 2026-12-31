import { orderedStyles } from '@bim-light/core';
// Výkres obkladu (rozvinutý pohled místnosti) v pracovním okně místo půdorysu, jako řez: záhlaví se
// záložkami, výběrem pohledu, stylem, podrobností a měřítkem (příkaz roomElevation.update), pod ním kresba.
import type { RoomElevation } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { openRoomElevation } from '../../session/section-windows.ts';
import { activate } from '../../session/windows.ts';
import { Icon } from '../icons/Icon.tsx';
import { ScaleSelect } from '../ViewControls.tsx';
import { SavedFrame, SavedTag } from '../SavedFrame.tsx';
import { framedView } from '../../session/saved-window.ts';
import { CanvasOverlays } from '../Overlays.tsx';
import { RoomElevationCanvas } from './RoomElevationCanvas.tsx';
import { FaceMissingBar } from './FaceMissingBar.tsx';
import { ZonePalette } from './ZonePalette.tsx';
import { PartMenu } from './PartMenu.tsx';
import { HiddenViews, ViewportMenu } from './ViewportMenus.tsx';
import { ElevationTools, ToolBadge } from './ElevationTools.tsx';
import { ElevationProps } from './ElevationProps.tsx';
import '../../styles/elevation-tools.css';

const DETAILS = [
  ['coarse', 'Hrubá'],
  ['medium', 'Střední'],
  ['fine', 'Jemná'],
] as const;

function DetailSelect(p: { value: string; suffix: string; onPick: (d: string) => void }) {
  return (
    <select
      data-testid={`elevation-detail${p.suffix}`}
      title="Podrobnost: hrubá = zóny a kóty, střední = + spárořez a počátek, jemná = + rozměry řezů"
      value={p.value}
      onChange={(ev) => p.onPick(ev.currentTarget.value)}
    >
      {DETAILS.map(([k, label]) => (
        <option key={k} value={k}>
          {label}
        </option>
      ))}
    </select>
  );
}

/** Zvýraznění úzkých řezů (rozhodnutí uživatele 2026-12-07 / 3: výchozí vypnuto). */
function NarrowToggle(p: { on: boolean; suffix: string; onSet: (v: boolean) => void }) {
  return (
    <label
      class="muted"
      title="Zvýraznit úzké řezy dlaždic výplní (výchozí vypnuto; počet úzkých řezů je v info boxu vždy)"
    >
      <input
        type="checkbox"
        data-testid={`elevation-narrow${p.suffix}`}
        checked={p.on}
        onChange={(ev) => p.onSet(ev.currentTarget.checked)}
      />
      Úzké řezy
    </label>
  );
}

/** Návrat výřezů na automatické rozmístění (fronta PR1210-2); bez ručních posunů nedostupné. */
function ResetLayout(p: { s: Session; e: RoomElevation; suffix: string }) {
  return (
    <button
      type="button"
      data-testid={`elevation-reset-layout${p.suffix}`}
      disabled={!p.e.offsets}
      title="Vrátí pohledy, legendu a orientační půdorys na automatické rozmístění (výřezy jdou táhnout myší)"
      onClick={() => p.s.run('roomElevation.resetLayout', { roomElevationId: p.e.id })}
    >
      Rozmístit znovu automaticky
    </button>
  );
}

/** Výběr stylu zobrazení výkresu. */
function StyleSelect(p: { s: Session; value: string; suffix: string; onPick: (id: string) => void }) {
  return (
    <select
      data-testid={`elevation-style${p.suffix}`}
      value={p.value}
      onChange={(ev) => p.onPick(ev.currentTarget.value)}
    >
      {orderedStyles(p.s.model.display).map((x) => (
        <option key={x.id} value={x.id}>
          {x.name}
        </option>
      ))}
    </select>
  );
}

/** Nástroje, štítek nástroje, lišta úprav, menu dílu a překryvy jen v aktivním okně (návrh VO1). */
function ActiveOverlays({ s, id }: { s: Session; id: string }) {
  return (
    <>
      <ElevationTools s={s} />
      <ToolBadge s={s} />
      <ZonePalette s={s} />
      <PartMenu s={s} />
      <ViewportMenu s={s} id={id} />
      <CanvasOverlays session={s} />
    </>
  );
}

export function RoomElevationWindowView(p: { s: Session; index: number; e: RoomElevation; cls: string }) {
  const { s, index, e } = p;
  const suffix = index === s.active ? '' : '-passive';
  const upd = (patch: Record<string, unknown>) =>
    s.run('roomElevation.update', { roomElevationId: e.id, ...patch });
  const room = s.model.rooms[e.roomId];
  const saved = framedView(s, { kind: 'roomElevation', id: e.id });
  const detail = e.local.detail ?? s.model.display.styles[e.styleId]?.detail ?? 'medium';
  return (
    <section class={p.cls} data-testid={`window${suffix}`}>
      <div class="window-head" onMouseDown={() => activate(s, index)}>
        <span class="window-tab">
          <Icon name="elevation" size={16} />
          <select
            data-testid={`elevation-select${suffix}`}
            value={e.id}
            onChange={(ev) => openRoomElevation(s, ev.currentTarget.value)}
          >
            {Object.values(s.model.roomElevations).map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </span>
        <StyleSelect s={s} value={e.styleId} suffix={suffix} onPick={(styleId) => upd({ styleId })} />
        <DetailSelect value={detail} suffix={suffix} onPick={(d) => upd({ detail: d })} />
        <NarrowToggle on={e.narrowCuts === true} suffix={suffix} onSet={(v) => upd({ narrowCuts: v })} />
        <ResetLayout s={s} e={e} suffix={suffix} />
        <HiddenViews s={s} e={e} suffix={suffix} />
        <span class="spacer" />
        <ScaleSelect value={e.scale} onPick={(scale) => upd({ scale })} testid={`elevation-scale${suffix}`} />
      </div>
      <div class="elev-body">
        <main class="workspace">
          <span class="view-label" data-testid={`elevation-label${suffix}`}>
            Výkres obkladu · {e.name} · 1:{e.scale}
            <SavedTag s={s} index={index} saved={saved} />
          </span>
          <SavedFrame saved={saved} />
          <FaceMissingBar s={s} e={e} />
          <RoomElevationCanvas s={s} id={e.id} index={index} />
          {!suffix && <ActiveOverlays s={s} id={e.id} />}
        </main>
        {!suffix && room && <ElevationProps s={s} r={room} e={e} />}
      </div>
    </section>
  );
}
