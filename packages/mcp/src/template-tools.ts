// Nástroje mostu pro šablony projektu (návrh šablon a pohledů část 6, SP3): seznam šablon, uložení otevřeného
// projektu jako šablony a nový projekt ze šablony. Šablonu sestaví jádro (dotaz template.pack, TemplateStore),
// tady je jen disk: složka šablon jako Platform (základ 13) – výchozí Dokumenty/BIM-light/sablony.
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import {
  builtinTemplate,
  builtinTemplates,
  createGlobalId,
  projectFromTemplate,
  TemplateStore,
  type Model,
  type Platform,
  type ToolDescription,
} from '@bim-light/core';
import { FileError } from './files.ts';

const DIR = {
  type: 'string',
  description: 'úplná cesta ke složce šablon (výchozí Dokumenty/BIM-light/sablony nebo BIM_LIGHT_SABLONY)',
} as const;

export const TEMPLATE_TOOLS: readonly ToolDescription[] = [
  {
    name: 'template.list',
    description:
      'Šablony projektu: vestavěné (BIM-light – základní, Ukázková – rodinný dům) a uložené ve složce šablon ' +
      '(.bimtpl, i z webu: Soubor › Šablony… › Stáhnout). Vrací id, name, version, description; poškozené ' +
      'soubory s důvodem. Nový projekt ze šablony: project_newFromTemplate.',
    inputSchema: { type: 'object', properties: { dir: DIR }, additionalProperties: false },
    readOnly: true,
    examples: [{}],
  },
  {
    name: 'template.saveAs',
    description:
      'Uloží otevřený projekt jako šablonu (.bimtpl): nastavení zobrazení (styly, kombinace, pera, šrafy), typy, ' +
      'skladby, materiály, značky 2D, razítka, podlaží a uložené pohledy – bez prvků, georeference a údajů klienta. ' +
      'replaceId = přepsat šablonu (nová verze, stejné id). parts: storeys / views / elements / sheets jako u ' +
      'template.pack (elements ponechá všechna podlaží, sheets přidá prázdné výkresové listy). Na webu ji uživatel ' +
      'nahraje přes Soubor › Šablony… › Nahrát ze souboru.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'název šablony' },
        description: { type: 'string' },
        replaceId: { type: 'string', description: 'id šablony k přepsání (template_list)' },
        parts: {
          type: 'object',
          properties: {
            storeys: { type: 'boolean' },
            views: { type: 'boolean' },
            elements: { type: 'boolean' },
            sheets: { type: 'boolean' },
          },
        },
        dir: DIR,
      },
      required: ['name'],
      additionalProperties: false,
    },
    readOnly: false,
    examples: [{ name: 'Kancelář 2027' }, { name: 'Kancelář 2027', replaceId: 'TEMPLATE_ID' }],
  },
  {
    name: 'project.newFromTemplate',
    description:
      'Založí nový projektový soubor (.bim) ze šablony a otevře ho (jako project_open). templateId z template_list; ' +
      'bez něj BIM-light – základní. Projekt převezme styly, typy, podlaží a pohledy šablony a pamatuje si ji. ' +
      'Jen na výslovný pokyn uživatele, když je program připojený (jinak app.use; výsledek pak nese liveWarning).',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'úplná cesta k novému souboru .bim (nesmí existovat)' },
        templateId: { type: 'string', description: 'id šablony (template_list)' },
        name: { type: 'string', description: 'název projektu (výchozí podle souboru)' },
        discard: { type: 'boolean', description: 'zahodit neuložené změny dosud otevřeného souboru' },
        dir: DIR,
      },
      required: ['path'],
      additionalProperties: false,
    },
    readOnly: false,
    examples: [{ path: 'D:/projekty/lipova.bim', templateId: 'builtin-dum' }],
  },
];

/** Složka šablon: parametr, proměnná prostředí, jinak Dokumenty/BIM-light/sablony. */
export function templateDir(given: unknown): string {
  const dir =
    typeof given === 'string' && given
      ? given
      : (process.env['BIM_LIGHT_SABLONY'] ?? join(homedir(), 'Documents', 'BIM-light', 'sablony'));
  if (!isAbsolute(dir)) throw new FileError(`Složka šablon musí být úplná cesta: ${dir}`);
  return dir;
}

/** Platform nad složkou na disku (cesty „sablony/x“ se berou uvnitř `root`). */
export function diskPlatform(root: string): Platform {
  const at = (p: string) => join(root, p.replace(/^sablony\/?/, ''));
  return {
    readText: (p) => Promise.resolve(readFileSync(at(p), 'utf8')),
    writeTextAtomic(p, text) {
      mkdirSync(root, { recursive: true });
      const tmp = `${at(p)}.ukladani`;
      try {
        writeFileSync(tmp, text, 'utf8');
        renameSync(tmp, at(p));
      } catch (e) {
        rmSync(tmp, { force: true });
        throw new FileError(`Zápis šablony selhal: ${e instanceof Error ? e.message : String(e)}`);
      }
      return Promise.resolve();
    },
    writeBytes: () => Promise.reject(new Error('Šablony jsou textové soubory')),
    exists: (p) => Promise.resolve(existsSync(at(p))),
    list: () => Promise.resolve(existsSync(root) ? readdirSync(root) : []),
    remove: (p) => Promise.resolve(rmSync(at(p), { force: true })),
    now: () => new Date(),
    listFonts: () => Promise.resolve([]),
    readFont: () => Promise.resolve([]),
  };
}

const store = (args: Record<string, unknown>) => new TemplateStore(diskPlatform(templateDir(args['dir'])));

export async function listTemplates(args: Record<string, unknown>) {
  const dir = templateDir(args['dir']);
  const saved = await store(args).list();
  return { dir, builtin: builtinTemplates(), saved };
}

export async function saveTemplate(project: Model, args: Record<string, unknown>) {
  const t = await store(args).save(project, {
    name: String(args['name'] ?? ''),
    ...(typeof args['description'] === 'string' ? { description: args['description'] } : {}),
    ...(typeof args['replaceId'] === 'string' ? { replaceId: args['replaceId'] } : {}),
  });
  return { id: t.id, name: t.name, version: t.version, dir: templateDir(args['dir']) };
}

/** Model nového projektu ze šablony (vestavěné nebo uložené). */
export async function modelFromTemplate(args: Record<string, unknown>, name: string): Promise<Model> {
  const id = typeof args['templateId'] === 'string' ? args['templateId'] : 'builtin-zakladni';
  const newId = () => createGlobalId();
  const built = builtinTemplate(id, newId);
  if (built) return projectFromTemplate(built, newId, name);
  const r = await store(args).read(id);
  if (!r.ok) throw new FileError(r.error);
  return projectFromTemplate(r.template, newId, name);
}
