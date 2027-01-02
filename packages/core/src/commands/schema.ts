// Malá podmnožina JSON Schema pro popis parametrů příkazů (základy 6, 15).
// Z popisu vzniká kontrola parametrů, panel vlastností i seznam nástrojů pro AI.

export type JsonType = 'object' | 'array' | 'string' | 'number' | 'integer' | 'boolean' | 'null';

export interface JsonSchema {
  readonly type?: JsonType;
  readonly description?: string;
  readonly properties?: Readonly<Record<string, JsonSchema>>;
  readonly required?: readonly string[];
  /** false = jen popsané klíče; schéma = slovník, tvar hodnot pod libovolným klíčem. */
  readonly additionalProperties?: boolean | JsonSchema;
  readonly items?: JsonSchema;
  readonly minItems?: number;
  readonly maxItems?: number;
  /** Prvky pole se nesmí opakovat (jen jednoduché hodnoty). */
  readonly uniqueItems?: boolean;
  /** Nejkratší text (znaků bez mezer na krajích); 1 = nesmí být prázdný. */
  readonly minLength?: number;
  /** Nejdelší text (znaků). */
  readonly maxLength?: number;
  readonly enum?: readonly (string | number | boolean | null)[];
  readonly minimum?: number;
  readonly maximum?: number;
  readonly exclusiveMinimum?: number;
  /** Regulární výraz pro text (např. barva #rrggbb). */
  readonly pattern?: string;
  readonly oneOf?: readonly JsonSchema[];
}

function typeOf(v: unknown): JsonType {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  if (typeof v === 'number') return Number.isInteger(v) ? 'integer' : 'number';
  return typeof v as JsonType;
}

const typeMatches = (want: JsonType, got: JsonType) =>
  want === got || (want === 'number' && got === 'integer');

/** Číslo v hlášce: 10 000, od pěti míst s mezerou po tisících. */
const thousands = (v: number) =>
  Number.isInteger(v) && v >= 1e4 ? String(v).replace(/\B(?=(\d{3})+$)/g, ' ') : String(v);

function checkNumber(s: JsonSchema, v: number, at: string, out: string[]) {
  if (!Number.isFinite(v)) out.push(`${at}: musí být konečné číslo`);
  if (s.minimum !== undefined && v < s.minimum) out.push(`${at}: nejméně ${s.minimum}`);
  if (s.maximum !== undefined && v > s.maximum) out.push(`${at}: nejvýš ${thousands(s.maximum)}`);
  if (s.exclusiveMinimum !== undefined && v <= s.exclusiveMinimum)
    out.push(`${at}: víc než ${s.exclusiveMinimum}`);
}

function checkObject(s: JsonSchema, v: Record<string, unknown>, at: string, out: string[]) {
  for (const key of s.required ?? []) if (!Object.hasOwn(v, key)) out.push(`${at}.${key}: chybí`);
  // AI podle seznamu opraví volání napoprvé, nemusí znovu číst celé schéma.
  let allowed = ` (jde: ${Object.keys(s.properties ?? {}).join(', ') || 'žádný'})`;
  for (const [key, val] of Object.entries(v)) {
    // Jen vlastní klíče: `constructor` a spol. jsou zděděné, ne popsané parametry.
    const sub = s.properties && Object.hasOwn(s.properties, key) ? s.properties[key] : undefined;
    if (sub) validate(sub, val, `${at}.${key}`, out);
    else if (s.additionalProperties === false) {
      out.push(`${at}.${key}: neznámý parametr${allowed}`);
      allowed = '';
    } else if (typeof s.additionalProperties === 'object')
      validate(s.additionalProperties, val, `${at}.${key}`, out);
  }
}

function checkArray(s: JsonSchema, v: unknown[], at: string, out: string[]) {
  if (s.minItems !== undefined && v.length < s.minItems) out.push(`${at}: nejméně ${s.minItems} položek`);
  if (s.maxItems !== undefined && v.length > s.maxItems) out.push(`${at}: nejvýš ${s.maxItems} položek`);
  if (s.uniqueItems && new Set(v).size < v.length) out.push(`${at}: hodnoty se nesmí opakovat`);
  if (s.items) v.forEach((item, i) => validate(s.items as JsonSchema, item, `${at}[${i}]`, out));
}

/** Schéma bodu: objekt s povinnými x a y (PM5-9 – bod jde zapsat i jako [x, y]). */
export const isPointSchema = (s: JsonSchema) =>
  s.type === 'object' && !!s.properties?.['x'] && !!s.properties['y'] && !!s.required?.includes('x');

/** Chyby nejbližší podoby z oneOf (stejný typ, nejméně chyb) – ať chyba řekne proč. */
function nearestOneOf(s: JsonSchema, v: unknown, at: string): string {
  const t = typeOf(v);
  const tries = (s.oneOf ?? [])
    .filter((alt) => !alt.type || typeMatches(alt.type, t))
    .map((alt) => validate(alt, v, at, []))
    .sort((a, b) => a.length - b.length);
  const best = tries[0];
  return best?.length ? ` (nejblíž: ${best.slice(0, 3).join('; ')})` : '';
}

/** Zkontroluje hodnotu podle schématu; vrací seznam chyb (prázdný = v pořádku). */
export function validate(s: JsonSchema, v: unknown, at = 'params', out: string[] = []): string[] {
  if (s.oneOf) {
    const ok = s.oneOf.some((alt) => validate(alt, v, at, []).length === 0);
    if (!ok) out.push(`${at}: neodpovídá žádné z povolených podob${nearestOneOf(s, v, at)}`);
    return out;
  }
  const t = typeOf(v);
  if (s.type && !typeMatches(s.type, t)) {
    const hint = isPointSchema(s) && t === 'array' ? ' (bod zapiš {x, y} nebo [x, y])' : '';
    out.push(`${at}: má být ${s.type}, je ${t}${hint}`);
    return out;
  }
  if (s.enum && !s.enum.includes(v as string)) out.push(`${at}: povoleno ${s.enum.join(' / ')}`);
  if (t === 'number' || t === 'integer') checkNumber(s, v as number, at, out);
  if (t === 'string' && s.pattern && !new RegExp(s.pattern).test(v as string))
    out.push(`${at}: neplatný tvar (${s.description ?? s.pattern})`);
  if (t === 'string' && s.maxLength !== undefined && (v as string).length > s.maxLength)
    out.push(`${at}: nejvýš ${s.maxLength} znaků`);
  if (t === 'string' && s.minLength !== undefined && (v as string).trim().length < s.minLength)
    out.push(`${at}: ${s.minLength === 1 ? 'nesmí být prázdné' : `nejméně ${s.minLength} znaků`}`);
  if (t === 'object') checkObject(s, v as Record<string, unknown>, at, out);
  if (t === 'array') checkArray(s, v as unknown[], at, out);
  return out;
}

// Společné části schémat.
export const S = {
  id: { type: 'string', description: 'GlobalId', minLength: 1 } as JsonSchema,
  number: (description: string, extra: Partial<JsonSchema> = {}): JsonSchema => ({
    type: 'number',
    description,
    ...extra,
  }),
  point: {
    type: 'object',
    description: 'Bod v mm',
    required: ['x', 'y'],
    additionalProperties: false,
    properties: { x: { type: 'number' }, y: { type: 'number' } },
  } as JsonSchema,
  object: (properties: Record<string, JsonSchema>, required: string[]): JsonSchema => ({
    type: 'object',
    properties,
    required,
    additionalProperties: false,
  }),
  enumOf: (values: readonly string[], description: string): JsonSchema => ({
    type: 'string',
    enum: values,
    description,
  }),
};

export const PATH_SCHEMA: JsonSchema = {
  description: 'Referenční čára: úsečka, nebo oblouk (bulge = tan(středový úhel/4))',
  oneOf: [
    S.object({ kind: S.enumOf(['line'], 'úsečka'), start: S.point, end: S.point }, ['kind', 'start', 'end']),
    S.object({ kind: S.enumOf(['arc'], 'oblouk'), start: S.point, end: S.point, bulge: { type: 'number' } }, [
      'kind',
      'start',
      'end',
      'bulge',
    ]),
  ],
};
