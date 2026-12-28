// Nástroj Předmět (volný nábytek P1): kurzor ukazuje obrys předmětu podle šablony a typu z info boxu, bod =
// střed zadní hrany (záda ke stěně, čelo do místnosti), natočení z info boxu. Klik vloží kus příkazem
// item.place (typ šablony se použije, nebo založí). Spotřebič s nikou kliknutý do skříňky (přepínač
// spotrebice) jde do přihrádky, kterou vybere jádro; náhled ukáže kterou (spočítá se jednou na skříňku). Kus
// kliknutý nad pracovní desku nebo stůl dostane uložení na ploše (navrh-jednotny-predmet J1).
import {
  cabinetsAt,
  faceUnder,
  fullParams,
  itemFrame,
  itemOutline,
  itemToPlan,
  mountHostName,
  nicheProblem,
  slotOf,
  snapItemPlace,
  spaceLabel,
  sourceKey,
  sourceOf,
  templateFor,
  type FaceHost,
  type Item,
  type Model,
  type Vec2,
} from '@bim-light/core';
import { itemDefaults, newItemType, ownParams, type ItemDefaults } from '../../session/item-defaults.ts';
import type { Session } from '../../session/session.ts';
import { edgesFor, SNAP_PX } from './select/cabinet-ops.ts';
import { ghostTempViews } from '../furniture-temp.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';

export class ItemTool implements Tool {
  readonly id = 'item';
  private at: Vec2 | null = null;
  private label: string | null = null;
  /** Náhled vložení do skříňky: skříň, natočení a model, pro který platí. */
  private into: {
    base: string;
    near: string;
    byPoint: boolean;
    model: Model;
    ghost: Vec2[];
    label: string;
  } | null = null;

  /** `defaults` = čí druh, míry a natočení vkládá (nástroj Zařizovací předmět má vlastní). */
  constructor(
    private readonly s: Session,
    private readonly defaults: () => ItemDefaults = () => itemDefaults(s),
  ) {}

  hint(): string {
    return 'Klikni: předmět se vloží zadní hranou do bodu (čelo k natočení z info boxu). Šablonu, typ a natočení vyber v info boxu, mezerník otočí o 90°. Esc ukončí.';
  }

  /** Šablona, parametry a typ podle info boxu. */
  private spec() {
    const d = this.defaults();
    const m = this.s.model;
    const type = d.typeId ? m.itemTypes[d.typeId] : undefined;
    const source = type?.source ?? sourceOf(m, d.template) ?? { template: 'chair' as const };
    const template = sourceKey(source);
    const t = templateFor(m, source);
    const params = ownParams(d);
    return {
      ...{ d, type, template, t, own: params },
      params: fullParams(t, { ...newItemType(m, d)?.params, ...params }),
    };
  }

  /** Skříň pod bodem, když nástroj vkládá spotřebič s vestavnou nikou (jinak undefined). */
  private cabinetAt(at: Vec2): string | undefined {
    const { type, t } = this.spec();
    const niche = (type?.appliance ?? t.appliance)?.niche;
    return niche ? cabinetsAt(this.s.model, this.s.view, at)[0] : undefined;
  }

  /**
   * Plocha pod středem kusu (navrh-jednotny-predmet J1): pracovní deska, deska stolu, horní dílec skříně.
   * Digestoř na horní líc nejde – uložení jí dá jádro (pod horní skříňku / 650 nad deskou, Rozhodl Code J2 5).
   */
  private faceAt(at: Vec2): FaceHost | null {
    const { d, template, t, params } = this.spec();
    if (template === 'hood') return null;
    const half = t.build(params).depth / 2;
    const a = (d.rotation * Math.PI) / 180;
    const c = { x: at.x + Math.sin(a) * half, y: at.y - Math.cos(a) * half };
    return faceUnder(this.s.model, this.s.storeyId, c, 'top');
  }

  private params(at: Vec2) {
    const { d, type, template, own } = this.spec();
    const cabinetId = this.cabinetAt(at);
    const face = cabinetId ? null : this.faceAt(at);
    return {
      ...(type ? { typeId: type.id } : { template }),
      storeyId: this.s.storeyId,
      point: at,
      rotation: d.rotation,
      status: this.s.options.newStatus,
      ...(cabinetId && { mount: { kind: 'slot', cabinetId, rebuild: true } }),
      ...(face && { mount: { kind: 'face', host: face } }),
      ...(d.seating && { seating: d.seating }),
      ...(Object.keys(own).length > 0 && { params: own }),
    };
  }

  /**
   * Bod kliku po přichycení (Z3 opravy): kus se posune zády k líci stěny / bokem k nábytku, jinak bod
   * chytí body přichycení (osnap); ve skříni a na ploše bod platí, Alt přichycení vypne.
   */
  private snapped(p: PointerInfo): { point: Vec2; label: string | null } {
    if (p.alt || this.cabinetAt(p.world) || this.faceAt(p.world)) return { point: p.world, label: null };
    const { d, t, params } = this.spec();
    const sh = t.build(params);
    const at = { point: p.world, rotation: d.rotation, width: sh.width, depth: sh.depth };
    const v = snapItemPlace(
      this.s.model,
      this.s.storeyId,
      at,
      this.s.viewport.px(SNAP_PX),
      edgesFor(this.s, []),
    );
    if (v.x || v.y) return { point: { x: p.world.x + v.x, y: p.world.y + v.y }, label: 'Přichyceno k hraně' };
    const r = this.s.snap(p.world, { alt: p.alt });
    return { point: r.point, label: r.snap?.label ?? null };
  }

  down(p: PointerInfo) {
    if (p.button !== 0) return;
    this.s.run('item.place', this.params(this.snapped(p).point));
  }

  /**
   * Kam spotřebič ve skříni půjde: obrys v přihrádce a popisek. Počítá se jednou na skříň, typ a natočení;
   * když se spotřebič nikam nevejde (rozhoduje přihrádka nejbližší kurzoru), znovu po 50 mm pohybu.
   */
  private intoPreview(at: Vec2) {
    const cabinetId = this.cabinetAt(at);
    if (!cabinetId) return null;
    const { d, type, template } = this.spec();
    const base = `${cabinetId}|${d.rotation}|${type?.id ?? template}`;
    const near = `${Math.round(at.x / 50)}|${Math.round(at.y / 50)}`;
    const c = this.into;
    if (c && c.base === base && c.model === this.s.model && (!c.byPoint || c.near === near))
      return c.label ? c : null;
    const m = this.s.editor.preview('item.place', this.params(at));
    const made = m && Object.values(m.items).find((it) => !this.s.model.items[it.id]);
    const hosted = m && made && slotOf(made) ? made : null;
    const path = hosted && slotOf(hosted)?.path;
    const label = !made
      ? ''
      : path
        ? `Přihrádka ${spaceLabel(path)}`
        : 'Skříň nemá volnou přihrádku – stojí volně';
    const byPoint = !!(m && hosted && nicheProblem(m, hosted));
    const ghost = m && hosted ? itemOutline(m, hosted) : [];
    this.into = { base, near, byPoint, model: this.s.model, ghost, label };
    return label ? this.into : null;
  }

  move(p: PointerInfo) {
    const r = this.snapped(p);
    this.at = r.point;
    this.label = r.label;
  }

  up() {}

  /** Mezerník = natočení čela o 90° (Revit); hodnota je i v info boxu. */
  key(k: KeyInfo): boolean {
    if (k.key !== ' ') return false;
    const d = this.defaults();
    d.rotation = (((d.rotation + 90) % 360) + 360) % 360;
    this.s.changed();
    return true;
  }

  escape(): boolean {
    return false;
  }

  overlay(): Overlay {
    if (!this.at) return {};
    const into = this.intoPreview(this.at);
    if (into?.ghost.length) return { ghosts: [into.ghost], snap: { point: this.at, label: into.label } };
    const { d, t, params } = this.spec();
    const shape = t.build(params);
    const ghost = {
      point: this.at,
      rotation: d.rotation,
      mirrored: false,
      storeyId: this.s.storeyId,
      elevation: 0,
    } as Item;
    const f = itemFrame(this.s.model, ghost, shape.width);
    const at = (x: number, y: number) => itemToPlan(f, x, y);
    const box = [at(0, 0), at(shape.width, 0), at(shape.width, shape.depth), at(0, shape.depth)];
    const face = into ? null : this.faceAt(this.at);
    const label = into?.label ?? (face ? `Na ploše: ${mountHostName(this.s.model, face)}` : this.label);
    const look = { height: shape.height, elevation: t.elevation ?? 0, host: face, under: !!t.under };
    const tempDims = ghostTempViews(this.s, { outline: box, angle: d.rotation, ...look });
    return { ghosts: [box], tempDims, ...(label && { snap: { point: this.at, label } }) };
  }

  tracker(): readonly TrackerField[] | null {
    const { t, params } = this.spec();
    const s = t.build(params);
    return [{ label: t.name, value: `${s.width} × ${s.depth} × ${s.height}`, active: true }];
  }
}
