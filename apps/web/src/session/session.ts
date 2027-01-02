// Stav aplikace: editor (jediná cesta do dat, základ 6), pohled, výběr, aktivní nástroj
// a ovládací prvky. Změny modelu jdou jen přes `run` (příkazy z registru jádra).
import {
  createCoreRegistry,
  createEmptyProject,
  createGlobalId,
  Editor,
  ALL_CATEGORIES,
  type ExecuteResult,
  type Id,
  type Model,
  type PathEnd,
  type SelectionFilter,
  type SnapResult,
  type Vec2,
  type View,
  type WallGeometry,
  type ReferenceLine,
  type WallSide,
} from '@bim-light/core';
import { Viewport } from '../canvas/viewport.ts';
import type { Clipboard } from '../interaction/clipboard.ts';
import { createTool } from '../interaction/tools/index.ts';
import type { Tool, ToolId } from '../interaction/types.ts';
import { methodOfTool, wallToolFor, type WallMethod } from '../interaction/tools/wall-method.ts';
import { ChangeHub, type ChangeKind, type ChangeListener } from './notify.ts';
import { plainText } from './plain-text.ts';
import { readableError, readableNote } from './readable-error.ts';
import { newStatusByView } from './new-status.ts';
import { phaseNote } from './phase-note.ts';
import { stepWatch } from './step-log/types.ts';
import { checkStack, fallbackView } from './windows.ts';
import { oneStep, redoStep, restartTool, undoStep } from './history.ts';
import { editLocked } from './edit-lock.ts';
import { Selection } from './selection.ts';
import { SnapCache, snapPoint, type SnapRequest } from './snap-cache.ts';
import { keepNewTypes, newSlabDefaults, type SlabDefaults } from './slab-defaults.ts';
import { OPENING_DEFAULTS, TOOL_OPTIONS, type OpeningDefaults } from './opening-defaults.ts';
import type { Paper } from '../render/paper.ts';
import type { ScreenOptions, WindowState } from './screen.ts';
import { initialScreen } from './screen-stored.ts';
import { initialOsnap, type OsnapState } from './osnap.ts';
import { loadUi, type Theme } from '../ui/theme.ts';
import { applyUiSize, type UiSize } from './ui-scale.ts';
import { loadElevationEdit } from './elevation-edit.ts';
import type {
  MenuState,
  PetState,
  Toast,
  ToastAction,
  ToastKind,
  TypedInput,
  ValueEditState,
} from './ui-state.ts';

/** Tolerance přichycení a výběru v px (katalog kreslení 2, pravidla-interakce kóty 7). */
export const SNAP_PX = 10;
export const FACE_PX = 12;

export class Session {
  readonly editor: Editor;
  readonly registry = createCoreRegistry();
  /** Okna vedle sebe (koncepce rozhraní, část 2 E, G); nástroje pracují v aktivním. */
  readonly windows: WindowState[] = [{ viewId: '', viewport: new Viewport() }];
  active = 0;
  readonly selection = new Selection();
  tool: Tool;
  wallTypeId: Id;
  wallSide: WallSide = 'left';
  /** Referenční čára nových stěn: podle ní se kreslí a od ní roste tloušťka (líc / osa / líc jádra). */
  wallRefLine: ReferenceLine = 'face';
  tempMode: 'face' | 'axis' = 'face';
  /** Konec stěny, který se hýbe při změně délky (uchopený, nebo přepnutý trojúhelníkem). */
  lenEnd: PathEnd = 'end';
  /** Směr nástroje Dělit podlahu v půdorysu (D3b; mezerník přepíná svisle → vodorovně → šikmo). */
  floorDivideDir: 'v' | 'h' | 'free' = 'v';
  private readonly offsets: { of: string; at: Record<string, number | undefined> } = { of: '', at: {} };
  filter: SelectionFilter = ALL_CATEGORIES;
  clipboard: Clipboard | null = null;
  /** Volby příkazů nad výběrem (session/opening-defaults.ts). */
  options = { ...TOOL_OPTIONS };
  /** Rozměry nového otvoru (nástroj Otvor, plán stěn Z4). */
  openingDefaults: OpeningDefaults = { ...OPENING_DEFAULTS };
  /** Výchozí nastavení nové desky (nástroj Deska, D2). */
  slab: SlabDefaults;
  typed: TypedInput = { field: 'len', len: '', ang: '' };
  menu: MenuState | null = null;
  /** Paleta u uzlu / hrany vybrané stěny (koncepce rozhraní, část 2 I). */
  pet: PetState | null = null;
  valueEdit: ValueEditState | null = null;
  /** Otevřené okno Editor typů: vybraný typ (null = zavřeno). */
  typeEditor: Id | null = null;
  /** Otevřené okno Nastavení → Priority spojování. */
  prioritiesOpen = false;
  toasts: Toast[] = [];
  /** Kóty, které brání změně (zvýrazní se červeně). */
  flashDims: Id[] = [];
  snapCycle = 0;
  cursor: { screen: Vec2; world: Vec2; inside: boolean } = {
    screen: { x: 0, y: 0 },
    world: { x: 0, y: 0 },
    inside: false,
  };
  /** Volby zobrazení okna ze spodní lišty (session/screen.ts). */
  screen: ScreenOptions = initialScreen();
  /** Nastavení úchopů F3 a jednorázový úchop (session/osnap.ts). */
  osnap: OsnapState = initialOsnap();
  /** Úpravy povrchů v okně výkresu obkladu: rozsah, přichycení, štětec (session/elevation-edit.ts). */
  elevationEdit = loadElevationEdit();
  /** Geometrická metoda nástroje Stěna (koncepce rozhraní, část 2 D). */
  wallMethod: WallMethod = 'chain';
  /** Motiv rozhraní a podklad výkresu (koncepce rozhraní, část 5). */
  theme: Theme;
  paper: Paper;
  uiSize: UiSize;
  private toastSeq = 0;
  readonly changes = new ChangeHub();
  private readonly snapCache = new SnapCache();

  constructor(model?: Model) {
    const newId = () => createGlobalId();
    const m = model ?? createEmptyProject(newId, 'Nový projekt');
    this.editor = new Editor(m, { registry: this.registry, newId, watch: stepWatch(this) });
    this.viewId = Object.keys(m.views)[0] as Id;
    this.wallTypeId = Object.values(m.wallTypes)[0]?.id ?? '';
    this.slab = newSlabDefaults(m);
    newStatusByView(this);
    this.tool = createTool('select', this);
    const ui = loadUi();
    this.theme = ui.theme;
    this.paper = ui.paper;
    this.uiSize = ui.size;
    applyUiSize(this.uiSize);
    this.editor.subscribe(() => {
      // Pohled mohl zmizet (Undo nového pohledu): přepne se na první existující.
      for (const w of this.windows) if (!this.model.views[w.viewId]) w.viewId = fallbackView(this, w);
      keepNewTypes(this);
      this.selection.prune(this.model);
      checkStack(this);
      this.changed();
    });
  }

  get model(): Model {
    return this.editor.model;
  }

  /** Výřez aktivního okna. */
  get viewport(): Viewport {
    return (this.windows[this.active] as WindowState).viewport;
  }

  /** Pohled aktivního okna. */
  get viewId(): Id {
    return (this.windows[this.active] as WindowState).viewId;
  }

  set viewId(id: Id) {
    (this.windows[this.active] as WindowState).viewId = id;
  }

  get view(): View {
    return this.model.views[this.viewId] as View;
  }

  get storeyId(): Id {
    return this.view.storeyId;
  }

  /** Přepne aktivní pohled (výběr se zruší, jiný pohled může mít jiné podlaží). */
  setView(id: Id) {
    if (!this.model.views[id] || id === this.viewId) return;
    const storey = this.storeyId;
    this.viewId = id;
    this.selection.clear();
    // Nový nástroj změnu oznámí sám.
    if (this.storeyId !== storey) restartTool(this);
    else this.changed();
  }

  subscribe(fn: ChangeListener): () => void {
    return this.changes.subscribe(fn);
  }

  /** Překreslit výkres i ovládání; 'cursor' = pohnul se jen kurzor nebo výřez (session/notify.ts). */
  changed(kind: ChangeKind = 'state') {
    this.changes.emit(kind);
  }

  /**
   * Spustí příkaz jádra; chybu ukáže hláškou a zvýrazní kóty, které brání (katalog kreslení 4).
   * `quiet` = prohlížení, ne úprava: krok Zpět nevznikne (session/sets.ts); funkce vybírá, kterých starších
   * modelů v historii se příkaz týká.
   */
  run(name: string, params: unknown, quiet: boolean | ((m: Model) => boolean) = false): ExecuteResult {
    // Ruční úpravy stojí, dokud AI upravuje projekt (most naživo, RC 2); pohled jde dál.
    const r =
      editLocked(this) ??
      (quiet
        ? this.editor.executeQuiet(name, params, quiet === true ? undefined : quiet)
        : this.editor.execute(name, params));
    if (!r.ok) {
      const ids = [...(r.error.dimensionIds ?? [])];
      const unlock = ids.length ? { label: 'Odemknout kótu', run: () => this.unlock(ids) } : undefined;
      this.toast(readableError(r.error.message, this.registry.get(name)?.params), 'bad', unlock);
      this.flashDims = ids;
      this.changed();
    } else {
      this.flashDims = [];
      // Upozornění navázaných přepočtů (co příkaz cestou smazal – revize 39-1): nikdy potichu.
      r.notes?.forEach((n) => this.toast(readableNote(n)));
      const unseen = phaseNote(this, r.created);
      if (unseen) this.toast(unseen);
    }
    return r;
  }

  /** Zpět / Znovu: jediná cesta z rozhraní, pravidla (hranice, rozdělaný nástroj) v session/history.ts. */
  undo = (): boolean => undoStep(this);
  redo = (): boolean => redoStep(this);

  /** Odtažené čáry dočasných kót; patří právě vybraným prvkům, jiný výběr začíná bez nich. */
  get tempOffsets(): Record<string, number | undefined> {
    const of = this.selection.ids().join();
    if (of !== this.offsets.of) Object.assign(this.offsets, { of, at: {} });
    return this.offsets.at;
  }

  setTool(id: ToolId) {
    this.menu = null;
    this.pet = null;
    this.valueEdit = null;
    this.snapCycle = 0;
    this.osnap = { ...this.osnap, once: null };
    this.typed = { field: 'len', len: '', ang: '' };
    // Obdélník, oblouk a z čáry jsou metody nástroje Stěna: zkratky B / A / V metodu přepnou.
    this.wallMethod = methodOfTool(id) ?? this.wallMethod;
    this.tool = createTool(id === 'wall' ? wallToolFor(this.wallMethod) : id, this);
    this.changed();
  }

  /** Odemkne kóty, které bránily změně (katalog kreslení 4: nabídne se odemknutí). */
  private unlock(ids: readonly Id[]) {
    oneStep(this, 'Odemknout kóty', () => {
      for (const id of ids) this.run('dimension.setLocked', { dimensionId: id, locked: false });
    });
    this.flashDims = [];
    this.toasts = [];
    this.changed();
  }

  toast(message: string, kind: ToastKind = 'ok', action?: ToastAction) {
    const id = ++this.toastSeq;
    const text = plainText(message);
    this.toasts = [...this.toasts.slice(-2), { id, text, kind, action }];
    this.changed();
    setTimeout(
      () => {
        this.toasts = this.toasts.filter((t) => t.id !== id);
        this.changed();
      },
      action ? 8000 : 4000,
    );
  }

  /** Geometrie stěn podlaží pro přichytávání (mezipaměť podle modelu). */
  geometry(exclude?: ReadonlySet<Id>): WallGeometry[] {
    return this.snapCache.get(this.model, this.storeyId, exclude).geoms;
  }

  /** Přichytí bod (základ 20); tolerance z px, Alt vypne, C střídá kandidáty. */
  snap(raw: Vec2, o: SnapRequest = {}): SnapResult {
    return snapPoint(this, this.snapCache, raw, o, this.viewport.px(SNAP_PX));
  }
}
