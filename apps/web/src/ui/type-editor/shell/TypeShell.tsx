// Kostra okna Editor typů, varianta A „Náhled uprostřed“ (docs/maketa-editor-typu.md): seznam · hlava a velký
// náhled · sekce se souhrnem. Druh typu dodá data (shell/types.ts); první je okno a dveře (window-types/).
import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { FieldScope } from '../../field-picture/FieldScope.tsx';
import type { PanelStore } from '../../field-picture/panel-memory.ts';
import { Fold } from '../../field-picture/parts.tsx';
import { fieldOf, useBackLink } from './back-link.ts';
import { bestMatch } from './keys.ts';
import { ShellHead, type HeadProps } from './ShellHead.tsx';
import { ShellList } from './ShellList.tsx';
import { ShellPreview, type PreviewProps } from './ShellPreview.tsx';
import type { DimEditing, StageTools, TypeGroup, TypeSection } from './types.ts';

export interface TypeShellProps extends Pick<
  PreviewProps,
  'subject' | 'views' | 'help' | 'field' | 'onDraft' | 'aside'
> {
  readonly groups: readonly TypeGroup[];
  readonly current: string | null;
  readonly onOpen: (id: string) => void;
  readonly create: (close: () => void) => ComponentChildren;
  /** Nápověda v poli hledání („Cihla, dub, RAL…“). */
  readonly find?: string | undefined;
  /** Text, ve kterém se hledá navíc k názvu a míře (poznámka materiálu). */
  readonly findIn?: ((id: string) => string) | undefined;
  readonly head: HeadProps | null;
  /** Hodnota psaná do kóty v náhledu (null = konec) – pole vpravo ji ukáže zároveň. */
  readonly onDim: (id: string, v: number | null) => void;
  readonly sections: readonly TypeSection[];
  /** Otevřená sekce a zvolený pohled (přežijí zavření okna). */
  readonly memory: PanelStore;
  /** Pohled, ve kterém přepínač Zevnitř / Zvenku něco mění; v ostatních se náhled přepne na první z nich. */
  readonly sided: readonly string[];
  /** Klik na díl nebo kótu v náhledu (klíče dílu) – kromě otevření jeho sekce. */
  readonly onPart?: (d: string) => void;
  /** Úprava přímo v náhledu, když je otevřená její sekce. */
  readonly tools?: StageTools | null;
  /** Která sekce je otevřená (stav pro AI). */
  readonly onSection?: (id: string | null) => void;
  /** Co ukázat, když projekt žádný typ nemá. */
  readonly empty: string;
}

/** Otevřená sekce, záložka a strana pohledu; sekce při otevření přepne náhled na svůj pohled. */
function useShellState(p: TypeShellProps) {
  const [, redraw] = useState(0);
  const [outside, setOutside] = useState(false);
  const { open, tab } = p.memory.get();
  // Sekci, kterou jiný druh typu nemá (parapety u střešního okna), nahradí první.
  const id = open[0] === undefined ? null : (p.sections.find((s) => s.id === open[0]) ?? p.sections[0])?.id;
  const setTab = (v: string) => (p.memory.setTab(v), redraw((n) => n + 1));
  return {
    openId: id ?? null,
    tab,
    outside,
    setTab,
    setOpen: (s: TypeSection | null, keepView = false) => {
      p.memory.only(s?.id ?? null);
      if (s && !keepView) p.memory.setTab(s.view);
      redraw((n) => n + 1);
    },
    setSide: (o: boolean) => {
      setOutside(o);
      const at = p.views.find((v) => v.id === tab) ?? p.views[0];
      if (at && !p.sided.includes(at.id)) setTab(p.sided[0] ?? at.id);
    },
  };
}

type State = ReturnType<typeof useShellState>;

function Sections({ p, st }: { p: TypeShellProps; st: State }) {
  return (
    <div class="ts-sections" data-testid="window-type-fields">
      {p.sections.map((x) => (
        <div key={x.id} class="ts-section" data-keys={x.keys}>
          <Fold
            id={x.id}
            icon={x.icon}
            title={x.title}
            sum={x.sum}
            open={x.id === st.openId}
            onToggle={() => st.setOpen(x.id === st.openId ? null : x)}
          >
            {x.id === st.openId && x.body()}
          </Fold>
        </div>
      ))}
    </div>
  );
}

function Center({ p, st, onOver }: { p: TypeShellProps; st: State; onOver: (d: string | null) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [edit, setEdit] = useState<DimEditing | null>(null);
  const [scrollTo, setScrollTo] = useState<string | null>(null);
  const sectionOf = (d: string) =>
    p.sections[
      bestMatch(
        d,
        p.sections.map((s) => s.keys),
      )
    ] ?? null;
  // Klik na díl nebo kótu: sekce se otevře a její pole najede do záběru.
  useLayoutEffect(() => {
    const root = box.current?.closest('.ts-shell');
    if (!scrollTo || !root) return;
    fieldOf(root, scrollTo)?.scrollIntoView({ block: 'nearest' });
    setScrollTo(null);
  }, [scrollTo]);
  const show = (d: string) => {
    const s = sectionOf(d);
    if (s && s.id !== st.openId) st.setOpen(s, true);
    p.onPart?.(d);
    setScrollTo(d);
  };
  return (
    <div class="ts-center" ref={box}>
      {p.head && <ShellHead key={p.current} p={p.head} />}
      {p.head ? (
        <ShellPreview
          subject={p.subject}
          views={p.views}
          view={st.tab}
          onView={st.setTab}
          outside={st.outside}
          onSide={p.sided.length ? st.setSide : null}
          idle={p.sections.find((s) => s.id === st.openId)?.cap}
          help={p.help}
          field={p.field}
          edit={edit}
          onEdit={(e) => (setEdit(e), e && show(e.d))}
          onDraft={(id, v) => (p.onDraft(id, v), p.onDim(id, v))}
          onOver={onOver}
          onPart={show}
          tools={p.tools?.section === st.openId ? p.tools : null}
          aside={p.aside}
        />
      ) : (
        <p class="ts-empty">{p.empty}</p>
      )}
    </div>
  );
}

export function TypeShell(p: TypeShellProps) {
  const root = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState<string | null>(null);
  const st = useShellState(p);
  useBackLink(root, over);
  useLayoutEffect(() => p.onSection?.(st.openId), [st.openId]);
  return (
    <div class="ts-shell" ref={root}>
      <FieldScope help={p.help} setDraft={p.onDraft} onHint={() => undefined}>
        <ShellList
          groups={p.groups}
          current={p.current}
          onOpen={p.onOpen}
          create={p.create}
          find={p.find}
          findIn={p.findIn}
        />
        <Center key={p.current} p={p} st={st} onOver={setOver} />
        <Sections key={`s${p.current}`} p={p} st={st} />
      </FieldScope>
    </div>
  );
}
