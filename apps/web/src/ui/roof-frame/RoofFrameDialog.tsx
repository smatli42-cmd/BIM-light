// Okno průvodce krovem (krok S4b, koncepce rozhraní část 1 bod 3; vzor průvodce krovem Archicadu, vlastní
// kresba): záložky Krokve · Kleštiny, vazné trámy · Vaznice · Výměny · Nárožní krokve, vlevo pole záložky
// z popisu parametrů jádra, uprostřed schematická axonometrie se zvýrazněnou částí, dole vrstva, materiál,
// stav, počet trámů, Zrušit / OK. OK = jeden příkaz roofFrame.create / update (jedno Undo).
import {
  FRAME_FIELDS,
  FRAME_TABS,
  findRoof,
  frameOfRoof,
  roofGeometry,
  type BeamRole,
  type FramePart,
  type Model,
  type Roof,
  type RoofFrameSettings,
} from '@bim-light/core';
import { useRef, useState } from 'preact/hooks';
import { askChoice } from '../../session/choice.ts';
import type { Session } from '../../session/session.ts';
import { enterConfirms } from '../kit/enter-confirms.ts';
import { useSession } from '../use-session.ts';
import { plural } from '../content-list/types.ts';
import { FrameFields, type SetField } from './FrameFields.tsx';
import { FrameSchematic, type SchematicRoof } from './FrameSchematic.tsx';
import { BeamPicture } from '../beam-schema/BeamPicture.tsx';
import { picture } from '../beam-schema/pictures.ts';
import {
  FRAME_PRESET_NAMES,
  FRAME_PRESETS,
  presetPatch,
  TRUSS_DEFAULTS,
  type FramePreset,
} from '@bim-light/core';

/** Obrázek prvku k záložce průvodce (K3 bod 5 – stejné obrázky jako v panelu nástroje Trám). */
const TAB_PICTURE: Record<FramePart, BeamRole> = {
  rafters: 'rafter',
  collars: 'collar',
  purlins: 'purlin',
  trimmers: 'trimmer',
  hips: 'hip',
};

/** Předvolby skladby krovu: stojatá stolice podle schématu uživatele, ležatá stolice (S4c). */
function PresetButtons({ on }: { on: (p: FramePreset) => void }) {
  return (
    <>
      {FRAME_PRESETS.map((p) => (
        <button key={p} data-testid={`frame-preset-${p}`} onClick={() => on(p)}>
          Předvolba: {FRAME_PRESET_NAMES[p]}
        </button>
      ))}
    </>
  );
}

/** Vaznice s plnými vazbami ukáží celou vazbu (sloupky, vzpěry, kleštiny, hambalek). */
const pictureOf = (tab: FramePart, s: RoofFrameSettings): BeamRole =>
  tab === 'purlins' && s.trusses ? 'collarBeam' : TAB_PICTURE[tab];
import { closeFrameDialog, frameDialogRoof } from '../../session/frame-dialog.ts';

interface Preview {
  settings: RoofFrameSettings;
  roles: Record<string, number>;
}

const ROLE_WORDS: [string, string, string, string][] = [
  ['rafter', 'krokev', 'krokve', 'krokví'],
  ['collar', 'kleština', 'kleštiny', 'kleštin'],
  ['purlin', 'vaznice', 'vaznice', 'vaznic'],
  ['wallplate', 'pozednice', 'pozednice', 'pozednic'],
  ['hip', 'nárožní krokev', 'nárožní krokve', 'nárožních krokví'],
  ['valley', 'úžlabní krokev', 'úžlabní krokve', 'úžlabních krokví'],
];

/** „61 krokví, 1 vaznice, 4 pozednice“ – co průvodce vytvoří. */
export const frameCounts = (roles: Readonly<Record<string, number>>): string[] =>
  ROLE_WORDS.flatMap(([r, one, few, many]) => (roles[r] ? [plural(roles[r], one, few, many)] : []));

function schematicOf(model: Model, roof: Roof, s: RoofFrameSettings): SchematicRoof {
  const g = roofGeometry(model, roof);
  const xs = roof.outline.map((p) => p.x);
  const ys = roof.outline.map((p) => p.y);
  const dx = Math.max(...xs) - Math.min(...xs);
  const dy = Math.max(...ys) - Math.min(...ys);
  const ridge = Math.max(g.refZ, ...g.lines.filter((l) => l.kind === 'ridge').map((l) => l.a.z));
  const e = model.storeys[roof.storeyId]?.elevation ?? 0;
  const ratio = ridge > g.refZ ? (s.collarHeight + e - g.refZ) / (ridge - g.refZ) : 0.5;
  return {
    length: Math.max(dx, dy) / 1000,
    width: Math.min(dx, dy) / 1000,
    slope: roof.edges.find((x) => x.kind === 'slope')?.slope ?? 35,
    hip: g.lines.some((l) => l.kind === 'hip'),
    collarRatio: Math.max(0.1, Math.min(0.9, ratio)),
  };
}

const MAIN_TYPE: Partial<Record<FramePart, keyof RoofFrameSettings>> = {
  rafters: 'rafterTypeId',
  collars: 'collarTypeId',
  purlins: 'purlinTypeId',
  hips: 'hipTypeId',
};

function Tabs({ tab, on }: { tab: FramePart; on: (t: FramePart) => void }) {
  return (
    <div class="frame-tabs" role="tablist">
      {FRAME_TABS.map((t) => (
        <button
          key={t.part}
          role="tab"
          aria-selected={t.part === tab}
          class={t.part === tab ? 'active' : ''}
          data-testid={`frame-tab-${t.part}`}
          onClick={() => on(t.part)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

interface FootProps {
  s: Session;
  roof: Roof;
  tab: FramePart;
  draft: RoofFrameSettings;
  set: SetField;
  ok: () => void;
}

/** Spodní lišta: vrstva, materiál hlavní části záložky, stav, co vznikne, Zrušit / OK. */
function Foot({ s, roof, tab, draft, set, ok }: FootProps) {
  const pv = s.editor.query('roofFrame.preview', { roofId: roof.id, ...draft });
  const roles = pv.ok ? (pv.data as Preview).roles : {};
  const key = MAIN_TYPE[tab];
  const mat = key && s.model.materials[s.model.beamTypes[String(draft[key])]?.materialId ?? ''];
  const counts = frameCounts(roles);
  return (
    <div class="frame-foot">
      <span class="muted">Vrstva: Krov</span>
      <span class="muted">Materiál: {mat ? mat.name : '—'}</span>
      <FrameFields
        model={s.model}
        fields={FRAME_FIELDS.filter((f) => f.key === 'status')}
        values={draft}
        elevation={0}
        set={set}
      />
      <span class="muted" data-testid="frame-counts">
        Vznikne: {counts.join(', ') || 'nic'}
      </span>
      <span class="spacer" />
      <button data-testid="frame-cancel" onClick={() => closeFrameDialog(s)}>
        Zrušit
      </button>
      <button class="primary" data-testid="frame-ok" onClick={ok}>
        OK
      </button>
    </div>
  );
}

function Body({ s, roof, changed }: { s: Session; roof: Roof; changed: () => void }) {
  const frame = frameOfRoof(s.model, roof.id);
  const start = (): RoofFrameSettings => {
    const r = s.editor.query('roofFrame.preview', { roofId: roof.id });
    // Starší krov nemá pole plných vazeb – doplní se výchozí (truss-settings.ts).
    const base = {
      ...TRUSS_DEFAULTS,
      ...((r.ok ? (r.data as Preview).settings : null) as RoofFrameSettings),
    };
    return frame ? base : { ...base, status: s.options.newStatus };
  };
  const [draft, setDraft0] = useState<RoofFrameSettings>(start);
  const setDraft = (d: RoofFrameSettings) => (changed(), setDraft0(d));
  const [tab, setTab] = useState<FramePart>('rafters');
  const set: SetField = (key, v) => setDraft({ ...draft, [key]: v });
  const elevation = s.model.storeys[roof.storeyId]?.elevation ?? 0;
  const fields = FRAME_FIELDS.filter((f) => f.tab === tab && f.where !== 'infobox' && f.key !== 'status');
  const ok = () => {
    const name = frame ? 'roofFrame.update' : 'roofFrame.create';
    if (s.run(name, { roofId: roof.id, ...draft }).ok) closeFrameDialog(s);
  };
  return (
    <>
      <Tabs tab={tab} on={setTab} />
      <div class="frame-body">
        <div class="frame-fields">
          <FrameFields model={s.model} fields={fields} values={draft} elevation={elevation} set={set} />
          {tab === 'purlins' && <PresetButtons on={(p) => setDraft({ ...draft, ...presetPatch(p) })} />}
          {tab === 'trimmers' && (
            <p class="muted">Výměny přijdou s otvory ve střeše (komín, střešní okno, vikýř).</p>
          )}
          <BeamPicture
            prisms={picture(pictureOf(tab, draft))}
            active={[pictureOf(tab, draft)]}
            dims
            label="Prvek krovu v kontextu"
            testid="frame-picture"
            class="bp-detail"
            view={{ az: 125, el: 28 }}
          />
        </div>
        <FrameSchematic roof={schematicOf(s.model, roof, draft)} settings={draft} part={tab} />
      </div>
      <Foot s={s} roof={roof} tab={tab} draft={draft} set={set} ok={ok} />
    </>
  );
}

/** Esc s rozdělaným nastavením se zeptá; Zrušit zavírá bez ptaní (řekl si o to uživatel). */
async function leave(s: Session, changed: boolean) {
  if (!changed) return closeFrameDialog(s);
  const answer = await askChoice(s, {
    title: 'Zavřít nastavení krovu?',
    text: 'Změny v okně ještě nejsou použité.',
    options: [
      { id: 'stay', label: 'Pokračovat v úpravách' },
      { id: 'drop', label: 'Zahodit změny', danger: true },
    ],
  });
  if (answer === 'drop') closeFrameDialog(s);
}

export function RoofFrameDialog({ s }: { s: Session }) {
  useSession(s);
  const roofId = frameDialogRoof(s);
  const changed = useRef<string | null>(null);
  if (!roofId) changed.current = null;
  const roof = roofId ? findRoof(s.model, roofId) : undefined;
  if (!roof) return null;
  return (
    <div class="dialog-back" onMouseDown={(e) => e.stopPropagation()}>
      <div
        class="dialog frame-dialog panel"
        role="dialog"
        tabIndex={-1}
        aria-label="Nastavení krovu"
        data-testid="frame-dialog"
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Escape') void leave(s, changed.current === roof.id);
          enterConfirms(e, 'outside');
        }}
      >
        <h2>{frameOfRoof(s.model, roof.id) ? 'Nastavení krovu' : 'Vytvořit krov'} – průvodce</h2>
        <Body key={roof.id} s={s} roof={roof} changed={() => (changed.current = roof.id)} />
      </div>
    </div>
  );
}
