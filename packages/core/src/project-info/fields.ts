// Pevná pole informací o projektu (návrh výkresových listů 3.2, tabulka skupin; průzkum Ardit, Archicad
// Project Info, české zvyklosti). Klíče jsou trvalé – odkazuje na ně razítko a standard kanceláře.
import type { InfoFieldDef, InfoFieldKind, InfoGroupKey } from './types.ts';

export const INFO_GROUPS: readonly {
  readonly key: InfoGroupKey;
  readonly label: string;
  readonly help: string;
}[] = [
  { key: 'project', label: 'Projekt', help: 'Údaje dokumentace: název, zakázka, stupeň, datum a verze.' },
  { key: 'building', label: 'Stavba', help: 'Co a kde se staví (jde do razítka a do IFC).' },
  { key: 'client', label: 'Investor a objednatel', help: 'Stavebník (investor) a objednatel dokumentace.' },
  { key: 'office', label: 'Zpracovatel', help: 'Kancelář – patří do kancelářského standardu.' },
  { key: 'designers', label: 'Projektanti', help: 'Autorizovaní projektanti a lidé na výkresech.' },
  { key: 'owner', label: 'Vlastník dokumentu', help: 'Vlastník podle ISO 7200 (razítko).' },
  { key: 'presentation', label: 'Prezentace', help: 'Údaje do studie: partner a QR odkazy.' },
];

/** Klíč pole „logo kanceláře“ (obrázek jako data URL, výkresy V3). */
export const OFFICE_LOGO_KEY = 'officeLogo';
/** Největší logo (znaky data URL ≈ 300 kB obrázku v base64). */
export const LOGO_MAX_CHARS = 410_000;
/** Data URL loga: PNG, JPEG nebo SVG v base64. */
export const LOGO_PATTERN = /^data:image\/(png|jpeg|svg\+xml);base64,[A-Za-z0-9+/=]+$/;

/** Chyba loga (příliš velké / není obrázek PNG, JPEG, SVG jako data URL); v pořádku = null. */
export function logoError(value: string): string | null {
  if (value.length > LOGO_MAX_CHARS) return 'Logo je větší než 300 kB – zmenši obrázek';
  if (!LOGO_PATTERN.test(value)) return 'Logo musí být obrázek PNG, JPEG nebo SVG (data URL base64)';
  return null;
}

/** Klíč pole „název projektu“: hodnota je `project.name`. */
export const PROJECT_NAME_KEY = 'projectName';

/** Stupně dokumentace v nabídce; jiný text = vlastní stupeň. */
export const INFO_STAGES: readonly { readonly value: string; readonly label: string }[] = [
  { value: 'studie', label: 'Studie' },
  { value: 'DUR', label: 'DUR – územní rozhodnutí' },
  { value: 'DSP', label: 'DSP – stavební povolení' },
  { value: 'DPZ', label: 'DPZ – povolení záměru' },
  { value: 'DPS', label: 'DPS – provádění stavby' },
  { value: 'DSPS', label: 'DSPS – skutečné provedení' },
];

const f = (
  group: InfoGroupKey,
  kind: InfoFieldKind,
  key: string,
  label: string,
  help: string,
): InfoFieldDef => ({
  key,
  label,
  group,
  kind,
  help,
});

export const INFO_FIELDS: readonly InfoFieldDef[] = [
  f('project', 'text', PROJECT_NAME_KEY, 'Název projektu', 'Název v programu, v souboru a v razítku.'),
  f('project', 'text', 'jobNumber', 'Číslo zakázky', 'Číslo zakázky kanceláře.'),
  f('project', 'stage', 'stage', 'Stupeň dokumentace', 'Studie, DUR, DSP, DPZ, DPS, DSPS nebo vlastní.'),
  f('project', 'text', 'documentKind', 'Druh dokumentu', 'Např. Dokumentace pro povolení stavby.'),
  f('project', 'text', 'status', 'Status', 'Např. Rozpracováno, Ke schválení, Vydáno.'),
  f('project', 'date', 'date', 'Datum', 'Datum dokumentace (výkres ho přebírá jako výchozí).'),
  f('project', 'text', 'documentVersion', 'Verze dokumentu', 'Číslo nebo písmeno verze.'),
  f('building', 'text', 'buildingName', 'Název stavby', 'Název stavby podle žádosti.'),
  f('building', 'text', 'site', 'Místo stavby', 'Obec nebo místo.'),
  f('building', 'text', 'region', 'Kraj', 'Kraj, kde stavba leží.'),
  f('building', 'text', 'cadastralArea', 'Katastrální území', 'Název katastrálního území.'),
  f('building', 'multiline', 'parcels', 'Parcelní čísla', 'Každé číslo nebo skupina na vlastní řádek.'),
  f('building', 'multiline', 'address', 'Adresa a č. p.', 'Ulice, číslo popisné, obec.'),
  f('building', 'multiline', 'subject', 'Předmět', 'Nová stavba / změna stavby a účel.'),
  f('client', 'text', 'clientName', 'Investor / stavebník', 'Jméno nebo název investora.'),
  f('client', 'multiline', 'clientAddress', 'Adresa investora', 'Adresa investora.'),
  f('client', 'text', 'ordererName', 'Objednatel', 'Kdo dokumentaci objednal, liší-li se od investora.'),
  f('client', 'multiline', 'ordererAddress', 'Adresa objednatele', 'Adresa objednatele.'),
  f('office', 'text', 'officeName', 'Kancelář', 'Název kanceláře nebo firmy.'),
  f('office', 'multiline', 'officeAddress', 'Adresa', 'Adresa kanceláře.'),
  f('office', 'text', 'officeId', 'IČ', 'Identifikační číslo.'),
  f('office', 'text', 'officeEmail', 'E-mail', 'E-mail kanceláře.'),
  f('office', 'text', 'officePhone', 'Telefon', 'Telefon kanceláře.'),
  f('office', 'text', 'officeWeb', 'Web', 'Webová adresa kanceláře.'),
  f(
    'office',
    'image',
    OFFICE_LOGO_KEY,
    'Logo',
    'Obrázek PNG, JPEG nebo SVG do 300 kB; razítko ho vloží do obdélníku loga.',
  ),
  f('designers', 'text', 'chiefDesigner', 'Hlavní projektant', 'Hlavní inženýr / architekt projektu.'),
  f('designers', 'text', 'authorizationNumber', 'Číslo ČKA / ČKAIT', 'Číslo autorizace.'),
  f('designers', 'text', 'authorizationField', 'Obor autorizace', 'Např. A.1 – architektura.'),
  f('designers', 'multiline', 'designerDetails', 'Projektant – údaje', 'Další údaje projektanta, víc řádků.'),
  f('designers', 'text', 'designerEmail', 'E-mail projektanta', 'Kontakt na projektanta.'),
  f('designers', 'text', 'drawnBy', 'Vypracoval', 'Výchozí „vypracoval“ výkresů.'),
  f('designers', 'text', 'checkedBy', 'Kontroloval', 'Výchozí „kontroloval“ výkresů.'),
  f('owner', 'text', 'ownerName', 'Vlastník', 'Vlastník dokumentu (ISO 7200).'),
  f('owner', 'multiline', 'ownerAddress', 'Adresa vlastníka', 'Adresa vlastníka dokumentu.'),
  f('presentation', 'text', 'partnerName', 'Partner', 'Spolupracující firma ve studii.'),
  f('presentation', 'text', 'partnerWeb', 'Partner – web', 'Web partnera.'),
  f('presentation', 'text', 'qrStudy', 'QR odkaz na PDF studie', 'Adresa, kterou QR kód otevře.'),
  f('presentation', 'text', 'qrModel', 'QR odkaz na model', 'Adresa modelu (prohlížeč).'),
];

export const infoFieldDef = (key: string): InfoFieldDef | undefined => INFO_FIELDS.find((d) => d.key === key);

/** Skupiny kancelářského standardu (kancelář, projektanti, vlastník – nemění se s projektem). */
export const STANDARD_GROUPS: readonly InfoGroupKey[] = ['office', 'designers', 'owner'];

export const INFO_GROUP_KEYS: readonly InfoGroupKey[] = INFO_GROUPS.map((g) => g.key);
