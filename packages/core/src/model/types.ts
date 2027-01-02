// Model ve tvaru IFC (základy 1–3, 9, 17): Projekt → Budova → Podlaží → prvek.
// Vše jsou čistá JSON data v mm; mění se jen příkazy (základ 6).
import type { Item, ItemType } from '../item/types.ts';
import type { Composition } from '../composition/types.ts';
import type { Asset } from '../asset/types.ts';
import type { Id } from '../ids/index.ts';
import type { Site } from '../terrain/types.ts';
import type { Material } from '../material/types.ts';
import type { JoinPriorities } from '../join-priority/types.ts';
import type { Wall, WallType } from '../wall/types.ts';
import type { Relation } from '../relation/types.ts';
import type { Dimension } from '../dimension/types.ts';
import type { DisplaySettings, GraphicEffect } from '../style/types.ts';
import type { View } from '../view/types.ts';
import type { Opening } from '../opening/types.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import type { Drain, DrainageRules, DrainType } from '../flat-roof/types.ts';
import type { View3d } from '../view-3d/types.ts';
import type { Category } from './categories.ts';
import type { SurfaceOverrides } from '../surface-pattern/override.ts';
import type { ScheduleDef } from '../schedule/types.ts';
import type { TableStyle } from '../table-style/types.ts';
import type { WallTag } from '../tag/types.ts';
import type { Slab, SlabType } from '../slab/types.ts';
import type { Roof, RoofType } from '../roof/types.ts';
import type { Beam, BeamType } from '../beam/types.ts';
import type { RoofFrame } from '../roof-frame/types.ts';
import type { Dormer, DormerType } from '../dormer/types.ts';
import type { Room } from '../room/types.ts';
import type { RoomCategory } from '../room/category.ts';
import type { CoveringType } from '../covering/types.ts';
import type { ElevationsAround, Section, SectionPreset } from '../section/types.ts';
import type { LevelDimension } from '../level-dim/types.ts';
import type { PlanLevelDimension } from '../level-dim/plan.ts';
import type { RoomElevation } from '../room-elevation/types.ts';
import type { SectionDimension } from '../section-dim/types.ts';
import type { CompositionTag } from '../composition-tag/types.ts';
import type { Group, GroupType } from '../group/types.ts';
import type { WindowType } from '../window/types.ts';
import type { ElectroElement, ElectroGroup, ElectroType } from '../electro/types.ts';
import type { DraftItem } from '../drafting/types.ts';
import type { SymbolCategory, SymbolInstance } from '../symbol/types.ts';
import type { Stair, StairRules, StairType } from '../stair/types.ts';
import type { Railing, RailingRules, RailingType } from '../railing/types.ts';
import type { ProjectInfo } from '../project-info/types.ts';
import type { ViewFolder } from '../view-folder/types.ts';
import type { PieceDrawing } from '../piece-drawing/types.ts';
import type { Sheet, SheetFolder, TitleBlock } from '../sheet/types.ts';
import type { ProfileDef } from '../profile/types.ts';
import type { FrontStyle } from '../cabinet/front-style-types.ts';
import type { Block2D } from '../block/types.ts';
import type { Cabinet, CabinetType } from '../cabinet/types.ts';
import type { Worktop } from '../worktop/types.ts';
import type { Footing, FootingType, FoundationRules } from '../footing/types.ts';
import type { CeilingEdgeType } from '../ceiling/edge-types.ts';
import type { OwnCeilingPreset } from '../ceiling/own-presets.ts';
import type { BeamBox } from '../beam-box/types.ts';
import type { Ceiling, CeilingType } from '../ceiling/types.ts';
import type { AtypCategory, AtypLibraryItem } from '../atyp-library/types.ts';
import type { FurnitureAssembly } from '../furniture-assembly/types.ts';
import type { CustomTemplate } from '../item-template/custom-types.ts';
import type { SetHidden } from '../view/set-hidden.ts';
import type { ShelfSpanRule } from '../cabinet/spans.ts';

/** Verze tvaru dat; při změně tvaru přibude migrace (persistence/migrations.ts). */
export const SCHEMA_VERSION = 215;

/** Stav prvku (fáze): stávající / bourání / nový. IFC: Pset Status. */
export type Status = 'existing' | 'demolished' | 'new';
export const STATUSES: readonly Status[] = ['existing', 'demolished', 'new'];

/** Příslušnost k variantě: hlavní model, nebo jedna varianta z jedné sady. */
export type VariantRef =
  { readonly kind: 'main' } | { readonly kind: 'variant'; readonly setId: Id; readonly variantId: Id };

export const MAIN_MODEL: VariantRef = { kind: 'main' };

export interface VariantSet {
  readonly id: Id;
  readonly name: string;
  readonly variants: readonly { readonly id: Id; readonly name: string }[];
}

/** Poloha ve světě (základ 17): počátek v S-JTSK, natočení k severu, ±0,000 v Bpv. */
export interface Georeference {
  /** S-JTSK souřadnice Y počátku projektu (m). */
  readonly sjtskY: number;
  /** S-JTSK souřadnice X počátku projektu (m). */
  readonly sjtskX: number;
  /** Natočení osy Y projektu od severu ve stupních. */
  readonly rotationDeg: number;
  /** Absolutní výška ±0,000 v Bpv (m). */
  readonly elevationBpv: number;
}

export interface Project {
  readonly id: Id;
  readonly name: string;
  readonly georef: Georeference;
  /** Pravidla plochy místností (ČSN 73 4301); chybí = výchozí (hranice podkroví 1300 mm). */
  readonly roomArea?: RoomAreaRules;
  /** Hranice kontrol střešních oken (návrh střešních oken 3.5); chybí = výchozí (SH 850, HH 1850, odstup 100). */
  readonly roofWindowRules?: RoofWindowRules;
  /** Hranice kontroly odvodnění plochých střech (plocha-strecha P3); chybí = výchozí. */
  readonly drainageRules?: DrainageRules;
  /** Meze kontroly základů (návrh základů 3.12); chybí = výchozí. */
  readonly foundationRules?: FoundationRules;
  /** Tabulka rozpětí polic (nábytek E4b, hláška průhybu); chybí = výchozí SHELF_SPANS. */
  readonly shelfSpans?: readonly ShelfSpanRule[];
  /**
   * Šablona, ze které projekt vznikl (návrh šablon a pohledů 5.3; SP3 zapisuje, SP4 porovná verzi).
   * Nepovinné (starší projekty bez migrace).
   */
  readonly templateRef?: TemplateRef;
  /** Informace o projektu (návrh výkresových listů 3.2): hodnoty polí a vlastní pole; chybí = prázdné. */
  readonly info?: ProjectInfo;
}

/** Odkaz projektu na šablonu: trvalé id, název a verze v době vzniku (nebo posledního převzetí). */
export interface TemplateRef {
  readonly id: string;
  readonly name: string;
  readonly version: number;
  /**
   * Otisky položek při posledním převzetí ze šablony (klíč „část/id položky šablony“, standards/fingerprint.ts):
   * podle nich projekt pozná, co se od té doby změnilo v šabloně a co v něm (návrh 5.3). Nepovinné.
   */
  readonly items?: Readonly<Record<string, string>>;
}

/** Hranice kontrol střešních oken (mm): spodní a horní hrana nad podlahou, odstup dvou oken. */
export interface RoofWindowRules {
  readonly sillMin: number;
  readonly headMin: number;
  readonly gap: number;
}

/** Pravidla výpočtu plochy místností nastavitelná v projektu (prvky stavby 9). */
export interface RoomAreaRules {
  /** Světlá výška (mm), pod kterou se část půdorysu podkroví nezapočítá (ČSN 73 4301: 1300). */
  readonly atticLimit: number;
}

export interface Building {
  readonly id: Id;
  readonly name: string;
}

/** Podlaží: výška úrovně nad ±0,000 a konstrukční výška (mm). IFC: IfcBuildingStorey. */
export interface Storey {
  readonly id: Id;
  readonly name: string;
  readonly buildingId: Id;
  readonly elevation: number;
  readonly height: number;
}

/** Odkaz na původ v knihovně (základ 21): typ i styl v projektu je kopie s odkazem. */
export interface LibraryRef {
  readonly libraryId: string;
  readonly itemId: string;
  readonly version: number;
}

/** Prvek vytvořený generátorem (základ 16); `locked` = ručně upraven, generátor ho nepřepíše. */
export interface GeneratorLink {
  readonly generatorId: Id;
  readonly locked: boolean;
  /** Klíč části v generátoru (např. krokev roviny 2 č. 5) – přepočet podle něj zachová id prvku. */
  readonly key?: string;
}

/** Povinné vlastnosti každého prvku (základy 1, 2). */
export interface ElementBase {
  readonly id: Id;
  readonly ifcClass: string;
  readonly category: Category;
  readonly discipline: string;
  readonly status: Status;
  readonly variant: VariantRef;
  readonly storeyId: Id;
  readonly typeId: Id;
  /** Přepis grafiky „ve všech pohledech“ (patro 5). */
  readonly graphicOverride?: GraphicEffect;
  readonly generator?: GeneratorLink;
  /** Přepisy ploch (přetření, ukotvení povrchové šrafy) podle klíče plochy – navrh-povrchove-srafy 4.4. */
  readonly surfaces?: SurfaceOverrides;
}

/** Všechny BIM prvky (stěny, desky, střechy, trámy krovu); přibudou okna, schodiště… */
export type Element = Wall | Slab | Roof | Beam;

export interface Model {
  readonly schemaVersion: number;
  readonly project: Project;
  readonly buildings: Readonly<Record<Id, Building>>;
  readonly storeys: Readonly<Record<Id, Storey>>;
  readonly materials: Readonly<Record<Id, Material>>;
  /** Priority spojování vrstev: seřazené úrovně, výchozí úroveň kategorií a zásady řazení. */
  readonly joinPriorities: JoinPriorities;
  readonly wallTypes: Readonly<Record<Id, WallType>>;
  /** Typy desek (strop, podlaha); skladbu berou z `compositions`. */
  readonly slabTypes: Readonly<Record<Id, SlabType>>;
  /** Typy střech (rozhodnutí 11); skladbu berou z `compositions` (vrstvy odspodu, nosná = krokve). */
  readonly roofTypes: Readonly<Record<Id, RoofType>>;
  /** Typy trámů krovu (S4a): průřez šířka × výška + materiál (např. 80/160 C24). */
  readonly beamTypes: Readonly<Record<Id, BeamType>>;
  /** Generátory krovu (S4b): nastavení navázané na střechu; trámy z nich nesou `generator`. */
  readonly roofFrames: Readonly<Record<Id, RoofFrame>>;
  /** Vikýře (prvky stavby 15): nastavení navázané na rovinu hlavní střechy; díly z nich nesou `generator`. */
  readonly dormers: Readonly<Record<Id, Dormer>>;
  /** Typy vikýřů (etapa 1 návrhu vikýře, základ 21): tvar a skladby dílů; vikýř odkazuje `settings.typeId`. */
  readonly dormerTypes: Readonly<Record<Id, DormerType>>;
  /** Schodiště (katalog-schodiste, S1): zadaná čára + vazba výšky; ramena a stupně se počítají. */
  readonly stairs: Readonly<Record<Id, Stair>>;
  /** Typy schodišť (IfcStairType): max. výška a min. hloubka stupně, konstrukce, zobrazení v půdorysu. */
  readonly stairTypes: Readonly<Record<Id, StairType>>;
  /** Sady normových pravidel ČSN 73 4130 (data k ověření uživatelem). */
  readonly stairRules: Readonly<Record<Id, StairRules>>;
  /** Zábradlí (katalog-schodiste, S3): trasa z úseků (strana schodiště, hrana desky, volně) + typ. */
  readonly railings: Readonly<Record<Id, Railing>>;
  /** Typy zábradlí (IfcRailingType): madlo, sloupky, výplň. */
  readonly railingTypes: Readonly<Record<Id, RailingType>>;
  /** Sady pravidel ČSN 74 3305 (data k ověření uživatelem). */
  readonly railingRules: Readonly<Record<Id, RailingRules>>;
  /** Skříně na míru (návrh nábytku N1, IfcFurniture): sestava dílců v lokální soustavě skříně. */
  readonly cabinets: Readonly<Record<Id, Cabinet>>;
  /** Knihovna skříní (typy skříní, připomínka uživatele 2026-12-11 – 2): uložená těla skříní k vložení. */
  readonly cabinetTypes: Readonly<Record<Id, CabinetType>>;
  /** Předměty – volný nábytek (návrh volného nábytku P1, IfcFurniture): kus se šablonou a parametry. */
  readonly items: Readonly<Record<Id, Item>>;
  /** Typy předmětů: šablona, výchozí parametry nových kusů, materiály podle role. */
  readonly itemTypes: Readonly<Record<Id, ItemType>>;
  /** Vlastní šablony předmětů jako data (navrh-p2b-sablony PS2): míry, vztahy, díly; typy na ně odkazují. */
  readonly itemTemplates: Readonly<Record<Id, CustomTemplate>>;
  /** Pracovní desky (navrh-editor-skrine 7.2 bod 4, E4e): deska přes víc skříněk, obrys ze skříněk. */
  readonly worktops: Readonly<Record<Id, Worktop>>;
  /** Sestavy nábytku (A5, IfcElementAssembly): kuchyňská linka, pracovní místo; členové = atypy. */
  readonly furnitureAssemblies: Readonly<Record<Id, FurnitureAssembly>>;
  /** Základy (návrh základů, IfcFooting): pas pod stěnou; obrys se počítá ze stěn a jejich napojení. */
  readonly footings: Readonly<Record<Id, Footing>>;
  /** Typy základů: části po výšce, osa, přesah volného konce. */
  readonly footingTypes: Readonly<Record<Id, FootingType>>;
  /** Podhledy (návrh podhledů, IfcCovering CEILING): obrys z místnosti nebo vlastní, výška, typ. */
  readonly ceilings: Readonly<Record<Id, Ceiling>>;
  /** Kaslíky na trám (navrh-rovny-podhled.md, IfcCovering CEILING): obložení trámů pod podhledem. */
  readonly beamBoxes: Readonly<Record<Id, BeamBox>>;
  /** Typy podhledů: skladba desek, rošt, závěsy, tmelení. */
  readonly ceilingTypes: Readonly<Record<Id, CeilingType>>;
  /** Druhy hran podhledů: LED kaslík, záclonový kaslík, šikmé čelo… s mírami a světlem. */
  readonly ceilingEdgeTypes: Readonly<Record<Id, CeilingEdgeType>>;
  /** Vlastní předlohy podhledů (ceiling/own-presets.ts): nese je projekt i šablona, ne jen prohlížeč. */
  readonly ceilingPresets: Readonly<Record<Id, OwnCeilingPreset>>;
  /** Moje atypy v projektu (atyp-library/project.ts): uložené skříně, stoly a sestavy s celým obsahem. */
  readonly atypLibrary: Readonly<Record<Id, AtypLibraryItem>>;
  /** Vlastní kategorie Moje atypy, i prázdné. */
  readonly atypCategories: Readonly<Record<Id, AtypCategory>>;
  /** Skladby společné pro stěny, desky a střechy (koncepce rozhraní 11a); pásy typů na ně odkazují. */
  readonly compositions: Readonly<Record<Id, Composition>>;
  readonly elements: Readonly<Record<Id, Element>>;
  /** Otvory v hostitelích (základ 19, plán stěn Z4); hostitel je uložený odkaz `hostId`. */
  readonly openings: Readonly<Record<Id, Opening>>;
  /** Typy oken a dveří (etapa 4, IfcWindowType / IfcDoorType): sada parametrů O1, D1…; instance = výplň otvoru. */
  readonly windowTypes: Readonly<Record<Id, WindowType>>;
  /** Otvory v deskách (D3, základ 19): svislý řez, obrys v půdorysu, hostitelé = desky. */
  readonly slabOpenings: Readonly<Record<Id, SlabOpening>>;
  /** Vpusti plochých střech (plocha-strecha P1): bod v desce s funkcí Střecha, hostitel `hostId`. */
  readonly drains: Readonly<Record<Id, Drain>>;
  /** Typy vpustí (plocha-strecha P3): značka, druh, DN; vpusť odkazuje `typeId`. */
  readonly drainTypes: Readonly<Record<Id, DrainType>>;
  /** Místnosti (IfcSpace, prvky stavby 9): bod uvnitř, číslo, název; obrys se počítá ze stěn. */
  readonly rooms: Readonly<Record<Id, Room>>;
  /** Kategorie (funkce) místností: barva a druh plochy (Archicad Zone Category). */
  readonly roomCategories: Readonly<Record<Id, RoomCategory>>;
  /** Typy úprav povrchů (IfcCovering: malba, obklad, dlažba…); přiřazení je v místnostech. */
  readonly coveringTypes: Readonly<Record<Id, CoveringType>>;
  /** Vztahy jako samostatné objekty (základ 1, 24). */
  readonly relations: Readonly<Record<Id, Relation>>;
  /** Kóty patří podlaží a mají skupinu anotací (základ 28). */
  readonly dimensions: Readonly<Record<Id, Dimension>>;
  readonly variantSets: Readonly<Record<Id, VariantSet>>;
  /** Nastavení zobrazení (základ 31): vrstvy, styly, pravidla, pera. */
  readonly display: DisplaySettings;
  readonly views: Readonly<Record<Id, View>>;
  /** 3D pohledy (Revit 3D pohled se Section Boxem): grafika jako u půdorysu + podlaží a ořezový kvádr. */
  readonly views3d: Readonly<Record<Id, View3d>>;
  /** Řezy a pohledy (fasády) generované z modelu (rozhodnutí 19); značka řezu je anotace v půdorysu. */
  readonly sections: Readonly<Record<Id, Section>>;
  /** Rozvinuté pohledy místností (výkres obkladu): pohled zevnitř na stěny se spárořezem. */
  readonly roomElevations: Readonly<Record<Id, RoomElevation>>;
  /** Styly řezu: pojmenované předvolby hloubky a vzdálené oblasti (Ardit „Styl“ u nástroje Řez). */
  readonly sectionPresets: Readonly<Record<Id, SectionPreset>>;
  /** Automatické pohledy 1–4 kolem budovy: odstup a smazané (vznikají a přepočítávají se samy). */
  readonly elevationsAround: ElevationsAround;
  /** Výškové kóty v řezech a pohledech (ČSN 01 3420): anotace řezu asociativní k modelu. */
  readonly levelDims: Readonly<Record<Id, LevelDimension>>;
  /** Výškové kóty v půdorysu (anotace podlaží): hodnota horního líce podlahy v rámečku nebo s kroužkem. */
  readonly planLevelDims: Readonly<Record<Id, PlanLevelDimension>>;
  /** Délkové kóty v řezech (svislé mezi úrovněmi, vodorovné mezi boky prvků), asociativní. */
  readonly sectionDims: Readonly<Record<Id, SectionDimension>>;
  /** Popisy skladby v řezech (odkazová čára od řezané stěny / desky k vrstvám typu), text z modelu. */
  readonly compositionTags: Readonly<Record<Id, CompositionTag>>;
  /** Výkazy a legendy (základ 8, plán stěn Z8): definice tabulek z modelu. */
  readonly schedules: Readonly<Record<Id, ScheduleDef>>;
  /** Styly tabulek výkazů: vlastní a změněné předvolby programu (table-style/presets.ts). */
  readonly tableStyles: Readonly<Record<Id, TableStyle>>;
  /** Značky typu stěn v půdorysu (plán stěn Z8): popisky podlaží se skupinou anotací (základ 28). */
  readonly wallTags: Readonly<Record<Id, WallTag>>;
  /** Elektro (koncepce 3): skupiny legendy, typy značek (knihovna ČSN EN 60617) a prvky (instance). */
  readonly electroGroups: Readonly<Record<Id, ElectroGroup>>;
  readonly electroTypes: Readonly<Record<Id, ElectroType>>;
  readonly electroElements: Readonly<Record<Id, ElectroElement>>;
  /** Skupiny prvků (IfcGroup) a jejich typy; propojené instance sdílejí typ (pravidla-interakce: Skupiny). */
  readonly groups: Readonly<Record<Id, Group>>;
  readonly groupTypes: Readonly<Record<Id, GroupType>>;
  /** 2D kresba (základ 22): čáry, oblouky, kružnice, šrafy; patří podlaží nebo řezu, skupina anotací. */
  readonly drafts: Readonly<Record<Id, DraftItem>>;
  /** Výkresy (listy) s razítkem a kresbami pohledů (návrh výkresových listů, V2). */
  readonly sheets: Readonly<Record<Id, Sheet>>;
  /** Složky výkresů = části dokumentace s předponou čísla (V2). */
  readonly sheetFolders: Readonly<Record<Id, SheetFolder>>;
  /** Složky v Obsah › Pohledy s pořadím a pohledy všech druhů (view-folder/). */
  readonly viewFolders: Readonly<Record<Id, ViewFolder>>;
  /** Výkresy jednoho kusu nábytku; jejich pohledy jsou v `sections` a `views3d` (piece-drawing/). */
  readonly pieceDrawings: Readonly<Record<Id, PieceDrawing>>;
  /** Vlastní razítka projektu (výkresy V3): rozměr a logo; kresba razítka = 2D kresba s vlastníkem razítko. */
  readonly titleBlocks: Readonly<Record<Id, TitleBlock>>;
  /** Bloky Editoru 2D (ED2): symboly, později profily, značky, detaily; kresba = 2D kresba s vlastníkem blok. */
  readonly blocks: Readonly<Record<Id, Block2D>>;
  /** Značky 2D (návrh Značky 2D, Z1): kusy bloků účelu Značka v jednom místě; nevykazují se, nejsou v IFC. */
  readonly symbols: Readonly<Record<Id, SymbolInstance>>;
  /** Kategorie značek (Doplňky, Štafáž… / Orientace, Výkres…); výchozí `DEFAULT_SYMBOL_CATEGORIES`. */
  readonly symbolCategories: Readonly<Record<Id, SymbolCategory>>;
  /** Profily (průřezy) – knihovna projektu sdílená programem (navrh-atyp-nabytek-2 3.2; Editor 2D ED5). */
  readonly profiles: Readonly<Record<Id, ProfileDef>>;
  /** Styly čel nábytku (atyp A3c, front-style-types.ts). */
  readonly frontStyles: Readonly<Record<Id, FrontStyle>>;
  /** Nahraná loga a obrázky pro grafiku na dílcích (atyp A6, asset/). */
  readonly assets: Readonly<Record<Id, Asset>>;
  /** Pozemek a terén (navrh-teren kap. 4); chybí = projekt bez terénu. Není v podlaží. */
  readonly site?: Site;
  /** Prvky skryté sadou zobrazení (id sady → prvky, view/set-hidden.ts); chybí = žádné. */
  readonly setHidden?: SetHidden;
}
