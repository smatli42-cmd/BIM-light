// Lišta záložek přes celé okno (revize rozhraní R2, schválená varianta A): záložky všech oken v jednom pruhu,
// dvě okna dělí svislá čára. Záložka = jeden rámeček: ikona, název, ×. Otevřená v okně, kde se pracuje, je
// plně modrá, otevřená v druhém okně světle modrá s modrým rámem. Šířky podle fitTabs, co se nevejde, je v „+N ▾“.
// Vpravo jen seznam záložek, nový pohled a měřítko okna, kde se pracuje.
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { sameTab, tabKey, type ViewTab } from '../../session/tabs.ts';
import { canStack, toggleTwoWindows } from '../../session/ceiling-view.ts';
import { canMakeCeilingSheet, ceilingSheetOf, openCeilingSheet } from '../../session/ceiling-sheet.ts';
import { isStacked } from '../../session/windows.ts';
import { newViewFromWindow } from '../../session/view-actions.ts';
import { shownView, windowSection } from '../../session/section-windows.ts';
import { Icon, IconButton } from '../icons/Icon.tsx';
import { Dropdown } from '../kit/Dropdown.tsx';
import { MenuHead, MenuItem, MenuSep } from '../kit/Menu.tsx';
import { useSession } from '../use-session.ts';
import { ScaleSelect } from '../ScaleSelect.tsx';
import { fitTabs, stripShares } from './fit-tabs.ts';
import { TAB_KINDS, tabGroups, type TabGroup } from './tab-groups.ts';
import { TabMark, tabIcon, tabLabel } from './WindowTabs.tsx';
import { slovo } from '../../session/sada-okna.ts';

/** Šířka textu v písmu lišty (tučně – otevřená záložka je tučná, ať se nic nezkrátí). */
let ctx: CanvasRenderingContext2D | null = null;
/** Písmo se zjistí jednou za překreslení lišty, ne pro každou záložku. */
function textMeter(): (text: string) => number {
  ctx ??= document.createElement('canvas').getContext('2d');
  const c = ctx;
  if (!c) return (text) => text.length * 8;
  const cs = getComputedStyle(document.body);
  c.font = `600 ${cs.fontSize} ${cs.fontFamily}`;
  return (text) => c.measureText(text).width;
}

/** Šířka plochy pro záložky (sleduje změnu okna i velikosti rozhraní). */
function useWidth(ref: { current: HTMLElement | null }): number {
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  return w;
}

function Tab(p: { s: Session; g: TabGroup; t: ViewTab; width: number; natural: number }) {
  const { s, g, t } = p;
  const label = tabLabel(s, t, g.index);
  const open = sameTab(t, g.current);
  const cls = open ? (g.focused ? ' on' : ' semi') : '';
  const working = t.kind === 'plan' && s.model.views[t.id]?.saved === false;
  return (
    <div
      class={`lt-tab${cls}`}
      // Nezužovanou záložku měří prohlížeč sám – změřené písmo se může lišit od vykresleného a krátký
      // název by se zbytečně zkrátil (snímek 11). Pevnou šířku dostane jen záložka, která se zužuje.
      style={p.width < p.natural - 0.5 ? { width: `${p.width}px` } : undefined}
      title={working ? `${label} · pracovní okno` : label}
    >
      <button
        type="button"
        role="tab"
        aria-selected={open}
        data-testid={`tab${g.suffix}-${label}`}
        onClick={() => g.pick(t)}
      >
        <Icon name={tabIcon(s, t)} size={16} />
        <span class="lt-name">{label}</span>
        <TabMark s={s} t={t} />
      </button>
      {g.tabs.length > 1 && (
        <button
          type="button"
          class="lt-x"
          aria-label={`Zavřít ${label}`}
          data-testid={`tab-close${g.suffix}-${label}`}
          onClick={() => g.close(t)}
        >
          ×
        </button>
      )}
    </div>
  );
}

/** „+N ▾“ (nebo počet): všechny otevřené záložky po skupinách a Zavřít ostatní. */
function AllTabs({ s, groups, hidden }: { s: Session; groups: readonly TabGroup[]; hidden: number }) {
  const all = groups.flatMap((g) => g.tabs.map((t) => ({ g, t })));
  return (
    <Dropdown
      right
      class="btn lt-all"
      testid="tabs-all"
      title="Všechny otevřené pohledy"
      button={<>{hidden ? `+${hidden}` : all.length} ▾</>}
    >
      {(close) => (
        <>
          {TAB_KINDS.map(([head, kinds]) => {
            const list = all.filter((x) => kinds.includes(x.t.kind));
            if (!list.length) return null;
            return [
              <MenuHead key={head}>{head}</MenuHead>,
              ...list.map(({ g, t }) => (
                <MenuItem
                  key={`${g.key}:${tabKey(t)}`}
                  testid={`tabs-all-${tabLabel(s, t, g.index)}`}
                  icon={tabIcon(s, t)}
                  label={tabLabel(s, t, g.index)}
                  checked={g.focused && sameTab(t, g.current)}
                  onClick={() => (close(), g.pick(t))}
                />
              )),
            ];
          })}
          <MenuSep />
          <MenuItem
            testid="tabs-close-others"
            icon="close"
            label="Zavřít ostatní"
            onClick={() => (close(), groups.forEach((g) => g.keepOnly()))}
          />
        </>
      )}
    </Dropdown>
  );
}

/** Měřítko okna, kde se pracuje: půdorys (view.setScale) nebo řez (section.update). */
function WindowScale({ s, g }: { s: Session; g: TabGroup | undefined }) {
  if (!g || g.key === '3d') return null;
  const sec = windowSection(s, s.active);
  if (sec)
    return (
      <ScaleSelect
        value={sec.scale}
        onPick={(scale) => s.run('section.update', { sectionId: sec.id, scale })}
        testid="section-scale"
      />
    );
  if (g.current.kind !== 'plan' && g.current.kind !== 'site') return null;
  const v = shownView(s);
  return (
    <ScaleSelect
      value={v.scale}
      onPick={(scale) => s.run('view.setScale', { viewId: v.id, scale })}
      testid="view-scale"
    />
  );
}

function rem(): number {
  return parseFloat(getComputedStyle(document.documentElement).fontSize) || 12;
}

/** Dvě okna (maketa podhledů): výkres nahoře, pod ním horní část řezu podhledem. */
function TwoWindows({ s }: { s: Session }) {
  if (!canStack(s)) return null;
  return (
    <button
      type="button"
      class="btn lt-two"
      data-testid="two-windows"
      aria-pressed={isStacked(s)}
      title="Výkres nahoře, pod ním horní část řezu podhledem"
      onClick={() => toggleTwoWindows(s)}
    >
      Dvě okna
    </button>
  );
}

/** Výkres podhledů (P6): založí list z pohledu na strop, hotový jen otevře. */
function CeilingSheet({ s }: { s: Session }) {
  if (!canMakeCeilingSheet(s)) return null;
  const done = !!ceilingSheetOf(s);
  return (
    <button
      type="button"
      class="btn lt-two"
      data-testid="ceiling-sheet"
      title={
        done
          ? 'Otevře list, který z tohoto pohledu už vznikl'
          : 'Založí list A3: půdorys 1 : 50, řez, detaily kaslíků, legenda a výpis'
      }
      onClick={() => openCeilingSheet(s)}
    >
      Výkres na list
    </button>
  );
}

export function TabStrip({ s }: { s: Session }) {
  useSession(s);
  const area = useRef<HTMLDivElement>(null);
  const width = useWidth(area);
  const groups = tabGroups(s);
  const r = rem();
  const gap = 0.4 * r;
  // Okraj 0,8 + ikona 1,3 + mezera 0,4 + × 2 rem + rámeček; uložený pohled má navíc značku ● / zámek.
  const mark = (t: ViewTab) =>
    (t.kind === 'plan' || t.kind === 'site') && s.model.views[t.id]?.saved ? 1.6 * r : 0;
  const textWidth = textMeter();
  const naturals = groups.map((g) =>
    g.tabs.map((t) => textWidth(tabLabel(s, t, g.index)) + 4.8 * r + 2 + mark(t)),
  );
  const strip = groups.map((g, i) => ({
    natural: naturals[i] ?? [],
    active: g.tabs.findIndex((t) => sameTab(t, g.current)),
  }));
  const size = { min: 10.5 * r, cap: 19 * r, gap };
  const shares = stripShares(strip, { ...size, total: width - (groups.length - 1) * (1.2 * r + 2) });
  const fits = strip.map((g, i) => fitTabs({ ...g, ...size, avail: shares[i] ?? 0 }));
  const hidden = groups.reduce((n, g, i) => n + g.tabs.length - (fits[i]?.shown.length ?? 0), 0);
  const focused = groups.find((g) => g.focused);
  return (
    <div class="lt-strip" data-testid="tab-strip">
      <div class="lt-area" ref={area}>
        {groups.map((g, i) => (
          <>
            {i > 0 && <span class="lt-split" />}
            <div class="lt-group" role="tablist" data-testid={`window-tabs${g.suffix}`} key={g.key}>
              {(fits[i]?.shown ?? []).map((k, j) => {
                const t = g.tabs[k];
                const w = fits[i]?.widths[j] ?? 0;
                const nat = naturals[i]?.[k] ?? w;
                return t ? <Tab key={tabKey(t)} s={s} g={g} t={t} width={w} natural={nat} /> : null;
              })}
            </div>
          </>
        ))}
      </div>
      <CeilingSheet s={s} />
      <TwoWindows s={s} />
      <AllTabs s={s} groups={groups} hidden={hidden} />
      <IconButton
        icon="view-new"
        label="Nový pohled z okna"
        description={slovo(
          'Uloží, co okno ukazuje, jako nový pohled (podlaží, styl, měřítko, úpravy; ze 3D okna i kameru) a hned ho otevře.',
          'Uloží, co okno ukazuje, jako nový pohled (podlaží, sada, měřítko, úpravy; ze 3D okna i kameru) a hned ho otevře.',
        )}
        testid="new-view-open"
        onClick={() => newViewFromWindow(s)}
      />
      <WindowScale s={s} g={focused} />
    </div>
  );
}
