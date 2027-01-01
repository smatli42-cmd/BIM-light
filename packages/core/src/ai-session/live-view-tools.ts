// Nástroje mostu naživo pro ověření snímkem (navrh-most-nazivo část 3, etapa M2): snímek plátna, přepnutí pohledu
// a výběr. Model nemění (mění jen pohled a výběr – jako myš v rozhraní); popisy ve tvaru ToolDescription, aby
// šly do seznamu pro AI stejnou cestou jako nástroje registru (základ 15). Obsluhu má stránka (apps/web/src/ai/live).
import type { ToolDescription } from '../commands/registry.ts';
import type { JsonSchema } from '../commands/schema.ts';
import { ALL_OSNAP } from '../snap/osnap.ts';

/** Delší strana snímku nejvýš (px) – víc obrázek AI nezlepší a stojí tokeny (jako kresba v okně AI, RC 19). */
export const CAPTURE_MAX_PX = 1600;

const OSNAP_LIST: JsonSchema = { type: 'array', items: { type: 'string', enum: [...ALL_OSNAP] } };

const IDS: JsonSchema = {
  type: 'array',
  items: { type: 'string' },
  description: 'id prvků (stair_get, project_summary)',
};

export const LIVE_VIEW_TOOLS: readonly ToolDescription[] = [
  {
    name: 'app.capture',
    description:
      'Snímek plátna programu, jak ho vidí uživatel (PNG): kresba pohledu, výběr, úchopy, kóty, 3D. Po každém ' +
      'zápisu si výsledek prohlédni a porovnej se zadáním; čísla ber dál z stair_get / stair_check. target: ' +
      'active (kde se pracuje, i otevřený řez), plan (aktivní 2D okno), 3d (3D okno – musí být otevřené, app_view mode 3d), ' +
      'nebo id pohledu. Vrací obrázek a popis (pohled, podlaží, měřítko, velikost).',
    inputSchema: {
      type: 'object',
      properties: {
        target: { type: 'string', description: "'active' | 'plan' | '3d' | id pohledu; výchozí active" },
        maxSize: {
          type: 'integer',
          minimum: 200,
          maximum: CAPTURE_MAX_PX,
          description: `delší strana obrázku v px (nejvýš ${CAPTURE_MAX_PX})`,
        },
      },
      additionalProperties: false,
    },
    readOnly: true,
    examples: [{}, { target: '3d' }, { target: 'plan', maxSize: 1000 }],
  },
  {
    name: 'app.view',
    description:
      'Přepne, co program ukazuje, aby sis mohl výsledek prohlédnout (app_capture): pohled (viewId), podlaží ' +
      '(storey = id nebo název), 2D / 3D (mode) a přiblížení (zoomTo = id prvků, nebo all). Mění jen pohled, ' +
      'model ani Zpět ne. Vrací nový stav pohledu.',
    inputSchema: {
      type: 'object',
      properties: {
        viewId: {
          type: 'string',
          description: 'id půdorysu, řezu / pohledu fasády (section.list) nebo 3D pohledu',
        },
        storey: { type: 'string', description: 'id nebo název podlaží – otevře jeho půdorys' },
        mode: { type: 'string', enum: ['2d', '3d'] },
        zoomTo: {
          oneOf: [IDS, { type: 'string', enum: ['all'] }],
          description: 'přiblížit na prvky (id), nebo all = celý obsah',
        },
      },
      additionalProperties: false,
    },
    readOnly: true,
    examples: [{ mode: '3d', zoomTo: 'all' }, { storey: '1NP', zoomTo: ['stair-1'] }, { mode: '2d' }],
  },
  {
    name: 'app.selection',
    description:
      'Vybere prvky v programu (jako klik myší): uživatel vidí, o čem mluvíš, a snímek ukáže úchopy. Prázdné ids ' +
      '= zrušit výběr. Prvek jiného podlaží se vybere, ale půdorys ho neukáže – přepni podlaží app_view. Model ani Zpět nemění.',
    inputSchema: {
      type: 'object',
      properties: { ids: IDS },
      required: ['ids'],
      additionalProperties: false,
    },
    readOnly: true,
    examples: [{ ids: ['stair-1'] }, { ids: [] }],
  },
  {
    name: 'app.editor',
    description:
      'Přepne editor typu okna / dveří (jako tlačítka ⇄ v editorech): types = editor typů (všechny ' +
      'parametry typu a velký náhled), graphic = grafický editor okna (členění, křídla), none = ' +
      'zavřít. typeId chybí = typ otevřeného editoru, jinak typ vybraného okna. cabinet = editor skříně ' +
      '(čelo, řez, půdorys, vlastnosti a dílce) v pracovním okně pro cabinetId (cabinet_list) a skříň vybere. ' +
      'editor2d = okno Editoru 2D přes celou pracovní plochu pro blockId (block_list; ED2, jen se zapnutým ' +
      'přepínačem ed2), editor2d-close = zavřít ho (Hotovo). assembly = editor celé sestavy nábytku pro ' +
      'assemblyId (assembly_list; A5d). itemTemplate = editor vlastní šablony nábytku (míry, díly, zkouška rozsahů) ' +
      'pro templateId (vrací ho itemTemplate.create, neznámé id vypíše šablony projektu). ' +
      'Model ani Zpět nemění.',
    inputSchema: {
      type: 'object',
      properties: {
        open: {
          type: 'string',
          enum: [
            'types',
            'graphic',
            'none',
            'cabinet',
            'editor2d',
            'editor2d-close',
            'assembly',
            'itemTemplate',
          ],
        },
        typeId: { type: 'string', description: 'id typu okna / dveří (windowType_list)' },
        cabinetId: { type: 'string', description: 'id skříně pro open: cabinet (cabinet_list)' },
        blockId: { type: 'string', description: 'id bloku pro open: editor2d (block_list)' },
        assemblyId: { type: 'string', description: 'id sestavy pro open: assembly (assembly_list)' },
        templateId: { type: 'string', description: 'id vlastní šablony pro open: itemTemplate' },
      },
      required: ['open'],
      additionalProperties: false,
    },
    readOnly: true,
    examples: [
      { open: 'types' },
      { open: 'graphic', typeId: 'wt-1' },
      { open: 'none' },
      { open: 'cabinet', cabinetId: 'cab-1' },
      { open: 'editor2d', blockId: 'blk-1' },
      { open: 'assembly', assemblyId: 'asm-1' },
      { open: 'itemTemplate', templateId: 'tpl-1' },
    ],
  },
  {
    name: 'app.osnap',
    description:
      'Nastavení úchopů objektů F3 (jako nabídka ▾ u F3, AutoCAD OSNAP): které body prvků se při kreslení ' +
      'nabízejí v celém programu. modes = celá sada, add / remove = přidat / ubrat, preset all | none | default. ' +
      'Bez parametrů vrátí současnou sadu. Druhy: ' +
      ALL_OSNAP.join(', ') +
      '. Pamatuje se v nastavení uživatele, model ani Zpět nemění (jen s přepínačem osnap).',
    inputSchema: {
      type: 'object',
      properties: {
        modes: OSNAP_LIST,
        add: OSNAP_LIST,
        remove: OSNAP_LIST,
        preset: { type: 'string', enum: ['all', 'none', 'default'] },
      },
      additionalProperties: false,
    },
    readOnly: true,
    examples: [{}, { modes: ['endpoint', 'intersection'] }, { remove: ['nearest'] }, { preset: 'all' }],
  },
];

/** Odpověď stránky na `app.capture` (most z ní udělá obrázek MCP a popis). */
export interface LiveCapture {
  /** PNG v base64 (bez předpony data:). */
  readonly png: string;
  readonly width: number;
  readonly height: number;
  /** Co snímek ukazuje: 2D půdorys nebo řez, nebo 3D okno. */
  readonly kind: '2d' | '3d';
  readonly view: { readonly id: string; readonly name: string };
  readonly storey: string | null;
  /** Měřítko půdorysu nebo řezu (1:n); ve 3D null. */
  readonly scale: number | null;
  readonly selection: number;
}

/**
 * Chyba programu od připojení (hranice chyb, console.error, nezachycená výjimka), nebo `drawing` = co teď nejde
 * spočítat nebo nakreslit (místnost, prvek v otevřeném okně) – do `app.state`.
 */
export interface LiveAppError {
  readonly at: string;
  readonly source: 'boundary' | 'console' | 'exception' | 'drawing';
  readonly message: string;
}

/** Kolik posledních chyb programu `app.state` ukáže. */
export const LIVE_ERRORS_SHOWN = 20;
