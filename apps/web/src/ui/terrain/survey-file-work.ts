// Soubor od geodeta v průvodci (navrh-teren T1c, maketa PR2, DX1–DX3) bez obrazovky: jak se čte a co uživatel rozhodl
// o bodech. Změna čtení rozhodnutí zachová. Nic neposílá a projekt nemění.
import {
  breaklinesFrom,
  changeEdge,
  isBuildingCode,
  joined,
  openSurvey,
  readSurvey,
  settledWalls,
  type Breakline,
  type ColumnRole,
  type EdgeChange,
  type Ground,
  type LayerRole,
  type PointSource,
  type ReadOptions,
  type SurveyFile,
  type SurveyPoint,
  type SurveyResult,
} from '@bim-light/core';

export type SurveyTab = 'points' | 'issues' | 'edges' | 'cuzk';
export interface PickedFile {
  readonly name: string;
  readonly size: number;
  readonly text: string;
}

export abstract class SurveyFileWork {
  step: 1 | 2 | 3 = 1;
  tab: SurveyTab = 'points';
  file: PickedFile | null = null;
  doc: SurveyFile | null = null;
  result: SurveyResult | null = null;
  /** Soubor nejde přečíst nebo okolí stáhnout. */
  error: { readonly title: string; readonly detail: string; readonly net?: true } | null = null;
  /** Body, které při čtení čekaly: v seznamu zůstanou i po rozhodnutí. */
  asked: ReadonlyMap<number, SurveyPoint> = new Map();
  picked: number | null = null;
  /** Vybraná hrana; null = první, která čeká. */
  pickedEdge: string | null = null;
  /** Ruční spojování: null = nespojuje se, −1 = čeká na bod, jinak index bodu kresby. */
  joining: number | null = null;
  private user: NonNullable<ReadOptions['reading']> = {};
  private hint: ReadOptions['hint'];

  constructor(
    readonly changed: () => void,
    /** Načíst znovu: dosavadní zaměření, jeho čtení a rozhodnutí. */
    readonly old: PointSource | null,
    /** Dosavadní hrany toho zaměření. */
    private readonly oldEdges: readonly Breakline[] = [],
  ) {
    if (!old) return;
    const { format: _f, ...reading } = old.reading;
    this.user = reading;
  }

  /** Výška okolí v bodě, je-li. */
  abstract get ground(): Ground | undefined;
  /** Nový soubor: okolí a poloha dřívějšího neplatí. */
  protected abstract forget(): void;

  get points(): readonly SurveyPoint[] {
    return this.result?.points ?? [];
  }

  get waiting(): SurveyPoint[] {
    return this.points.filter((p) => p.state === 'waiting');
  }

  // --- Soubor a jeho čtení ---

  load(file: PickedFile) {
    this.error = null;
    try {
      const doc = openSurvey(file.text);
      if (this.old && this.old.reading.format !== doc.format)
        throw new Error('Je to jiný druh souboru než minule. Vlož ho jako nové zaměření.');
      if (!this.old) this.user = {};
      [this.file, this.doc, this.hint, this.tab, this.step] = [file, doc, undefined, 'points', 2];
      this.result = null;
      this.forget();
      this.pickedEdge = null;
      this.read(this.old?.points ?? [], this.oldEdges);
    } catch (e) {
      this.error = { title: 'Soubor nejde přečíst', detail: e instanceof Error ? e.message : String(e) };
    }
    this.changed();
  }

  protected read(old: readonly SurveyPoint[] = this.points, oldEdges = this.result?.edges ?? []) {
    if (!this.doc) return;
    this.result = readSurvey(this.doc, {
      reading: this.user,
      hint: this.hint,
      ground: this.ground,
      old,
      oldEdges,
    });
    const asked = this.points.flatMap((p, i) => (p.state === 'waiting' ? [[i, p] as const] : []));
    this.asked = new Map(asked);
    this.picked = asked.find(([, p]) => p.issue !== 'moved')?.[0] ?? null;
    this.joining = null;
  }

  private change(reading: NonNullable<ReadOptions['reading']>) {
    this.user = { ...this.user, ...reading };
    this.read();
    this.changed();
  }

  /** Role sloupce; sloupec, který ji měl, dostane tu původní. */
  setColumn(i: number, role: ColumnRole) {
    const roles = [...(this.result?.reading.columns ?? [])];
    const count = this.doc?.format === 'txt' ? Math.max(...this.doc.table.rows.map((r) => r.length)) : 0;
    while (roles.length < count) roles.push('skip');
    const [was, other] = [roles[i] ?? 'skip', role === 'skip' ? -1 : roles.indexOf(role)];
    roles[i] = role;
    if (other >= 0 && other !== i) roles[other] = was;
    const [y, x] = [roles.indexOf('y'), roles.indexOf('x')];
    this.change({ columns: roles, ...(y >= 0 && x >= 0 && { order: y < x ? 'yx' : 'xy' }) });
  }

  setLayer(key: string, role: LayerRole) {
    this.change({ layers: { ...this.result?.reading.layers, [key]: role } });
  }

  setBase(base: number) {
    this.change({ base });
  }

  setShift(shift: readonly [number, number]) {
    this.change({ shift });
  }

  setOrder(order: 'yx' | 'xy') {
    const was = this.result?.reading.columns;
    const swap: Partial<Record<ColumnRole, ColumnRole>> = { y: 'x', x: 'y' };
    const now = was && was.indexOf('y') < was.indexOf('x') ? 'yx' : 'xy';
    this.change({ order, ...(was && now !== order && { columns: was.map((r) => swap[r] ?? r) }) });
  }

  setEdgeCode(code: string, on: boolean) {
    this.setEdgeCodes([code], on);
  }

  setEdgeCodes(list: readonly string[], on: boolean) {
    const codes = (this.result?.reading.edgeCodes ?? []).filter((c) => !list.includes(c));
    this.change({ edgeCodes: on ? [...codes, ...list] : codes });
  }

  setCode(code: string, on: boolean) {
    this.setCodes([code], on);
  }

  /** Kódy do terénu, nebo ven; kód na stavbě se do terénu vrací výslovně. */
  setCodes(codes: readonly string[], on: boolean) {
    const { skipCodes = [], keepCodes = [] } = this.result?.reading ?? {};
    const [skip, keep] = [skipCodes, keepCodes].map((l) => l.filter((c) => !codes.includes(c))) as [string[], string[]]; // prettier-ignore
    const building = codes.filter(isBuildingCode);
    const others = codes.filter((c) => !isBuildingCode(c));
    this.change({
      skipCodes: on ? skip : [...skip, ...others],
      keepCodes: on ? [...keep, ...building] : keep,
    });
  }

  // --- Body k rozhodnutí ---

  decide(at: readonly number[], f: (p: SurveyPoint) => SurveyPoint) {
    if (!this.result) return;
    const set = new Set(at);
    this.put(this.points.map((p, i) => (set.has(i) ? f(this.asked.get(i) ?? p) : p)));
  }

  private put(points: readonly SurveyPoint[]) {
    if (this.result) this.edgesOver(points, this.result.edges);
    this.changed();
  }

  /** Hrany podle bodů: opravená výška bodu může hranu přidat, zídka vyřeší bod se dvěma výškami. */
  private edgesOver(points: readonly SurveyPoint[], edges: readonly Breakline[]) {
    if (!this.result) return;
    const next = breaklinesFrom(this.result.drawn, points, edges);
    this.result = { ...this.result, points: settledWalls(points, next), edges: next };
  }

  changeEdge(id: string, change: EdgeChange) {
    if (!this.result) return;
    this.pickedEdge = id;
    const { points, edges } = this.result;
    this.edgesOver(points, edges.map((l) => (l.id === id ? changeEdge(l, change) : l))); // prettier-ignore
    this.changed();
  }

  pickEdge(id: string) {
    this.pickedEdge = id;
    this.changed();
  }

  pick(i: number | null) {
    this.picked = i;
    this.changed();
  }

  startJoin() {
    this.joining = this.joining === null ? -1 : null;
    this.changed();
  }

  /** Klik v kresbě při spojování: nejdřív bod, pak jeho výška. */
  joinMark(mark: number) {
    this.joining = mark;
    this.changed();
  }

  joinText(text: number) {
    const { doc, result, joining } = this;
    if (doc?.format !== 'dxf' || !result || joining === null || joining < 0) return;
    if (!result.pairing?.offset) {
      this.hint = { mark: joining, text };
      this.read();
      this.tab = 'points';
      return this.changed();
    }
    const points = joined(result, doc.drawing, joining, text);
    if (!points) return;
    this.picked = result.ofMark.get(joining) ?? null;
    this.joining = null;
    this.put(points);
  }
}
