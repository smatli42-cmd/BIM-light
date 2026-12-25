// Položky kresby výškových kót (návrh nastavení zobrazení 2.5, rozhodnutí 12; etapa NZ6): značka (praporek, šipka,
// rámeček a kroužek v půdorysu), hodnota s formátem čísla, kóta terénu RT / UT a kóta nejvyššího bodu. Obdoba Revit
// Spot Elevation Type. Tovární hodnoty = ČSN 01 3420: relativní kóta nevyplněná, metry na 3 místa, ±0,000.
import { factorySize, fontOption, paperSize } from '../style/items/paper-option.ts';
import { sameIn, type DrawItem } from '../style/items/types.ts';

const base = { kind: 'levelDim', group: 'Výškové kóty', views: ['plan', 'section', 'elevation'] } as const;
const label = (name: string, description: string) => ({ label: name, description, type: 'text' }) as const;

export const LEVEL_DIM_ITEMS = [
  {
    ...base,
    key: 'levelDim.mark',
    label: 'Značka výškové kóty',
    description: 'Trojúhelník nebo šipka v řezu, rámeček a kroužek v půdorysu, odkazová čára.',
    line: 'projection',
    defaults: sameIn({
      visible: true,
      lineType: 'solid',
      options: { filled: false, size: factorySize('levelMark') },
    }),
    options: {
      filled: {
        label: 'Vždy plný trojúhelník',
        description: 'Vyplnit i relativní kótu. Absolutní kóta (Bpv) a terén jsou plné vždy (ČSN 01 3420).',
        type: 'boolean',
      },
      size: paperSize(
        'Velikost (mm)',
        'Výška trojúhelníku (mm na papíře); šipka polovina.',
        [0.5, 10],
        ['levelMark', 'labelText'],
      ),
    },
  },
  {
    ...base,
    key: 'levelDim.text',
    label: 'Hodnota výškové kóty',
    description: 'Text výškové kóty: písmo, velikost a zápis čísla.',
    line: 'projection',
    defaults: sameIn({
      visible: true,
      options: { size: factorySize('levelText'), font: '', decimals: 3, sign: 'always', zero: 'plusMinus' },
    }),
    options: {
      size: paperSize('Výška textu (mm)', 'Výška textu (mm na papíře).', [1, 10], ['levelText', 'labelText']),
      font: fontOption(),
      decimals: {
        label: 'Desetinná místa',
        description: 'Počet míst v metrech: 3 = „+2,750“ (ČSN 01 3420), 2 = „+2,75“.',
        type: 'number',
        min: 0,
        max: 3,
        integer: true,
      },
      sign: {
        label: 'Znaménko plus',
        description: 'always = kladná výška má „+“, never = bez znaménka. Minus se píše vždy.',
        enum: ['always', 'never'],
        names: { always: '+2,750', never: '2,750' },
      },
      zero: {
        label: 'Zápis nuly',
        description: 'plusMinus = „±0,000“ (ČSN 01 3420), plain = „0,000“.',
        enum: ['plusMinus', 'plain'],
        names: { plusMinus: '±0,000', plain: '0,000' },
      },
    },
  },
  {
    ...base,
    key: 'levelDim.terrain',
    label: 'Kóta terénu',
    description:
      'Kroužek u nároží v půdorysu a praporek v řezu a pohledu: slova rostlého a upraveného terénu. Čáru a písmo ' +
      'má podle značky a hodnoty výškové kóty.',
    defaults: sameIn({ visible: true, options: { rt: 'RT', ut: 'UT', show: 'both' } }),
    options: {
      rt: label('Rostlý terén', 'Slovo před výškou rostlého terénu („RT=-0,150“).'),
      ut: label('Upravený terén', 'Slovo před výškou upraveného terénu („UT=-0,150“).'),
      show: {
        label: 'Co se píše',
        description: 'both = oba řádky, rt = jen rostlý, ut = jen upravený terén.',
        enum: ['both', 'rt', 'ut'],
        names: { both: 'obojí', rt: 'jen rostlý', ut: 'jen upravený' },
      },
    },
  },
  {
    ...base,
    key: 'levelDim.top',
    label: 'Kóta nejvyššího bodu',
    description:
      'Řez a pohled: čára a výšková kóta nejvyššího bodu stavby vlevo od kresby. Velikost a zápis má podle ' +
      'ostatních výškových kót.',
    views: ['section', 'elevation'],
    line: 'projection',
    defaults: sameIn({ visible: true, lineType: 'solid' }),
  },
] as const satisfies readonly DrawItem[];
