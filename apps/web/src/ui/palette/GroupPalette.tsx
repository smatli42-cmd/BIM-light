// Paleta nástrojů C jako jedna komponenta (revize rozhraní R3, varianta B schválené makety): Výběr nahoře,
// skupiny s nadpisem ve dvou sloupcích, v nízkém okně rodiny s trojúhelníkem a sbalené skupiny (pal-model.ts).
// Klik na rodinu otevře vpravo od palety příbuzné nástroje; zapnutý nástroj rodiny nahradí její ikonu a název.
// Hlavní paleta, výkres, Editor 2D, razítko i editor skříně se liší jen sadou a mapou akcí.
import type { VNode } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';
import { Dropdown } from '../kit/Dropdown.tsx';
import { MenuHead, MenuItem } from '../kit/Menu.tsx';
import {
  flatTools,
  menuTools,
  paletteLayout,
  paletteLevels,
  type Level,
  type PalGroup,
  type PalTool,
} from './pal-model.ts';
import '../../styles/palette-b.css';

/** Akce jednoho nástroje palety. */
export interface PalEntry {
  readonly icon: IconName;
  /** Druhý řádek bubliny (popis z registru, „ve 3D zatím nejde“…). */
  readonly hint?: string | undefined;
  /** Zkratka do bubliny a nabídky. */
  readonly key?: string | undefined;
  readonly pressed?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  /** Stav (úchytka čela), ne zapnutý nástroj – zvýrazní se jen v nabídce. */
  readonly state?: boolean | undefined;
  readonly run: (e: MouseEvent) => void;
  /** Volba v nabídce, když má udělat víc než klik na ikonu (Kóta: zpět na jednotlivé líce). */
  readonly choose?: (() => void) | undefined;
  /** Obal tlačítka (rychlá volba typu stěny podržením). */
  readonly wrap?: ((button: VNode) => VNode) | undefined;
}

export type PalEntries = ReadonlyMap<string, PalEntry>;

const SIZE = 23 / 1.2;

const tip = (label: string, e: PalEntry) =>
  `${label}${e.key ? ` – ${e.key}` : ''}${e.hint && e.hint !== label ? `\n${e.hint}` : ''}`;

function Single({ tools, tool }: { tools: PalEntries; tool: PalTool }) {
  const e = tools.get(tool.id);
  if (!e) return null;
  const b = (
    <button
      type="button"
      class="cpal-b"
      data-testid={tool.id}
      aria-label={tool.label}
      aria-pressed={e.state ? undefined : e.pressed}
      disabled={e.disabled}
      title={tip(tool.label, e)}
      onClick={e.run}
    >
      <Icon name={e.icon} size={SIZE} />
    </button>
  );
  return e.wrap ? e.wrap(b) : b;
}

/** Nabídka rodiny: nadpis a příbuzné nástroje se zkratkou. */
function FamilyMenu(p: {
  tools: PalEntries;
  name: string;
  list: readonly PalTool[];
  arm?: string | undefined;
  close: () => void;
}) {
  return (
    <>
      <MenuHead>{p.name}</MenuHead>
      {p.list
        .flatMap((x) => x.menu ?? [x])
        .map((x) => {
          const t = p.tools.get(x.id);
          return (
            t && (
              <MenuItem
                key={x.id}
                testid={x.id}
                icon={t.icon}
                label={x.label}
                shortcut={t.key}
                title={t.hint}
                pressed={t.pressed}
                disabled={!!t.disabled}
                onClick={(e) => {
                  p.close();
                  // Nástroj zapnul už klik na ikonu; volba v nabídce ho nesmí zase vypnout.
                  if (t.choose) t.choose();
                  else if (!(x.id === p.arm && t.pressed)) t.run(e);
                }}
              />
            )
          );
        })}
    </>
  );
}

/** Ikona s nabídkou příbuzných nástrojů vpravo od palety. */
function Family(p: {
  tools: PalEntries;
  id: string;
  name: string;
  list: readonly PalTool[];
  up: boolean;
  mark: boolean;
  /** Nástroj, který zapne už klik na ikonu (když žádný z rodiny zapnutý není). */
  arm?: string | undefined;
  quiet?: boolean | undefined;
}) {
  const { tools, list } = p;
  const on = list
    .flatMap((x) => x.menu ?? [x])
    .find((x) => !tools.get(x.id)?.state && tools.get(x.id)?.pressed);
  const icon = tools.get(on?.id ?? list[0]?.id ?? '')?.icon ?? 'select';
  const arm = p.arm ? tools.get(p.arm) : undefined;
  const face = (
    <>
      <Icon name={icon} size={SIZE} />
      {p.mark && <span class="flyout-mark" aria-hidden="true" />}
    </>
  );
  if (p.quiet && arm && !on && !arm.disabled)
    return (
      <div class="cpal-fam">
        <button
          type="button"
          class="cpal-b"
          data-testid={`pal-${p.id}`}
          aria-label={p.name}
          title={tip(p.name, arm)}
          onClick={arm.run}
        >
          {face}
        </button>
      </div>
    );
  return (
    <div class={`cpal-fam${p.up ? ' up' : ''}`}>
      <Dropdown
        fit
        class="cpal-b"
        testid={`pal-${p.id}`}
        title={on && on.label !== p.name ? `${p.name} – ${on.label}` : p.name}
        pressed={!!on}
        onOpen={() => arm && !on && !arm.disabled && arm.run(new MouseEvent('click'))}
        button={face}
      >
        {(close) => <FamilyMenu tools={tools} name={p.name} list={list} arm={p.arm} close={close} />}
      </Dropdown>
    </div>
  );
}

function Cell({ tools, tool, up }: { tools: PalEntries; tool: PalTool; up: boolean }) {
  const list = tool.menu ?? tool.family;
  if (!list) return <Single tools={tools} tool={tool} />;
  const arm = tool.arm ? list[0]?.id : undefined;
  return (
    <Family
      {...{ tools, list, up, arm }}
      id={tool.id}
      name={tool.label}
      mark={!tool.menu}
      quiet={tool.quiet}
    />
  );
}

function Group(p: { g: PalGroup; level: Level; up: boolean; tools: PalEntries }) {
  const { g, level, up, tools } = p;
  return (
    <>
      <div class="cpal-h">{g.name}</div>
      <div class="cpal-g" data-testid={`pal-group-${g.id}`}>
        {level === 2 ? (
          <Family tools={tools} id={g.id} name={g.name} list={menuTools(g)} up={up} mark />
        ) : (
          (level === 0 ? flatTools(g) : g.tools).map((x) => (
            <Cell key={x.id} tools={tools} tool={x} up={up} />
          ))
        )}
      </div>
    </>
  );
}

/** Volná výška palety v rem; měří se, ať rozhoduje i velikost rozhraní (Aa). */
function useHeight() {
  const ref = useRef<HTMLElement>(null);
  const [h, setH] = useState(60);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() =>
      setH(el.clientHeight / (parseFloat(getComputedStyle(document.documentElement).fontSize) || 12)),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, h };
}

export function GroupPalette(p: {
  label: string;
  testid: string;
  select: PalTool;
  groups: readonly PalGroup[];
  tools: PalEntries;
  class?: string;
}) {
  const { ref, h } = useHeight();
  const levels = paletteLevels(p.groups, h);
  const { cols, heads } = paletteLayout(p.groups, levels, h);
  return (
    <nav
      class={`cpal${heads ? '' : ' no-heads'}${p.class ? ` ${p.class}` : ''}`}
      ref={ref}
      aria-label={p.label}
      data-testid={p.testid}
      data-levels={levels.join('')}
      style={cols > 2 ? { '--cpal-cols': cols } : undefined}
    >
      <div class="cpal-g">
        <Single tools={p.tools} tool={p.select} />
      </div>
      {p.groups.map((g, i) => (
        <Group key={g.id} g={g} level={levels[i] ?? 0} up={i > 0} tools={p.tools} />
      ))}
    </nav>
  );
}
