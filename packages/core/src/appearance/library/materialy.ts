// Knihovna povrchů: povrchy materiálů a úprav povrchů (Rozhodl Code 27 – každý materiál má povrch, aby šla
// barva a velikost šrafy upravit všude). Barva = barva materiálu (3D vypadá stejně jako dřív); úpravy
// s dlaždicemi mají formát a barvu spáry (Rozhodl Code 24 – formát dlaždic je u povrchu, ne u typu úpravy).
import { make } from './make.ts';
import type { Appearance } from '../types.ts';

const m = make('materialy');

export const MATERIALY: readonly Appearance[] = [
  // Zdivo, beton, izolace, dřevo, omítky, kov, sklo, zeminy (knihovna materiálů).
  m('zdivo-keramicke', 'Zdivo keramické', '#b5694a', null),
  m('cihly-plne', 'Cihly plné', '#a4553a', null),
  m('zdivo-stavajici', 'Stávající zdivo', '#8f7f72', null),
  m('porobeton', 'Pórobeton', '#e3e0d8', null),
  m('zdivo-vapenopiskove', 'Zdivo vápenopískové', '#dcd8cc', null),
  m('zelezobeton', 'Železobeton', '#8c8c8c', null),
  m('beton-prosty', 'Beton prostý', '#a3a3a3', null),
  m('anhydrit', 'Anhydrit', '#c9c2a8', null),
  m('cementovy-poter', 'Cementový potěr', '#b4b0a6', null),
  m('mineralni-vata', 'Minerální vata', '#d9c24a', null),
  m('eps', 'Tepelná izolace EPS', '#e8e3b0', null),
  m('xps', 'Tepelná izolace XPS', '#b9d6e8', null),
  m('drevovlaknita-izolace', 'Dřevovláknitá izolace', '#b99868', null),
  m('hydroizolace-asfaltova', 'Hydroizolace asfaltová', '#3b3b3b', null),
  m('hydroizolace-pvc', 'Hydroizolace fólie PVC-P', '#56626d', null),
  m('nopova-folie', 'Drenážní nopová fólie', '#3f4a3a', null),
  m('terce', 'Terče rektifikační', '#d6d2c8', null),
  m('pojistna-hydroizolace', 'Pojistná hydroizolace', '#3f6f8f', null),
  m('parozabrana', 'Parozábrana', '#8a6fa8', null),
  m('krokve-izolace', 'Krokve s tepelnou izolací', '#d4b85a', null),
  m('drevo', 'Dřevo', '#a8783f', null),
  m('drevo-c24', 'Dřevo – rostlé C24', '#c49a5c', null),
  // Laminované desky nábytku (nábytek N1, E3): jedna barva na dekor.
  m('ltd-bila', 'LTD bílá', '#ece9e2', null),
  m('ltd-dub', 'LTD dub dekor', '#c49a6c', null),
  m('ltd-seda', 'LTD šedá', '#a7a9ab', null),
  m('ltd-antracit', 'LTD antracit', '#45484c', null),
  m('ltd-cerna', 'LTD černá', '#222325', null),
  m('ltd-buk', 'LTD buk dekor', '#dcb88e', null),
  m('ltd-orech', 'LTD ořech dekor', '#7b5538', null),
  m('ltd-dub-cerny', 'LTD dub černý dekor', '#2f2a26', null),
  // Ohýbané desky a filc pod lamely (atyp A3d).
  m('ohybana-preklizka', 'Ohýbaná překližka', '#d6b98c', null),
  m('flexi-mdf', 'Flexi MDF', '#b89c7a', null),
  m('filc-cerny', 'Filc akustický černý', '#26272a', null),
  m('pena-pur', 'Pěna PUR čalounická', '#e9dfb8', null),
  m('preklizka-podklad', 'Překližka podkladní', '#cfae7b', null),
  m('latka-potahova', 'Látka potahová', '#7d8a86', null),
  m('kuze-potahova', 'Kůže potahová', '#7a4a30', null),
  m('omitka', 'Omítka', '#d8cfc0', null),
  m('omitka-vapenna', 'Omítka vápenná', '#e6dfd0', null),
  m('sadrokarton', 'Sádrokarton', '#cfcfc8', null),
  m('ocel', 'Ocel', '#6f7c87', null),
  m('hlinik', 'Hliník', '#a7adb3', null),
  m('ocel-lakovana', 'Ocel lakovaná černá', '#2b2d30', null),
  m('sklo', 'Sklo', '#9cc7d6', null),
  // Sklo a zrcadlo nábytku (E4b, E4c).
  m('sklo-satinato', 'Sklo satinato', '#dfe9ec', null),
  m('sklo-kourove', 'Sklo kouřové', '#5d6266', null),
  m('sklo-reflexni', 'Sklo reflexní', '#7f97a3', null),
  m('zrcadlo', 'Zrcadlo', '#c9d3d8', null),
  // Zařizovací předměty (3D tvary T5).
  m('sanitarni-keramika', 'Sanitární keramika', '#f6f6f3', null),
  m('sanitarni-plast', 'Sanitární plast bílý', '#fbfbf9', null),
  m('chrom', 'Chrom lesklý', '#b4bac0', null),
  m('sterk-zasyp', 'Štěrk – zásyp', '#9c9483', null),
  m('zemina', 'Zemina', '#7a6045', null),
  m('substrat', 'Substrát vegetační', '#5f6b3a', null),
  m('kamen-prirodni', 'Kámen přírodní', '#9a948a', null),
  // Úpravy povrchů (knihovna úprav): malby, stěrky, obklad, dlažba, sokl, podhledy.
  m('malba-bila', 'Malba bílá', '#f3f1ea', null),
  m('malba-bezova', 'Malba béžová', '#e9dcc3', null),
  m('omitka-stukova', 'Omítka štuková', '#d8cfc0', null),
  m('sterka-seda', 'Stěrka cementová šedá', '#bdbab3', null),
  m('vinyl-dub', 'Vinyl dub', '#b8946a', null),
  m('obklad-300x600-bily', 'Obklad keramický bílý 300 × 600', '#e6edf0', 'obklad-600', {
    format: { width: 300, height: 600, joint: 2 },
    lineColor: '#c8c8c8',
  }),
  m('dlazba-600-seda', 'Dlažba keramická šedá 600 × 600', '#9b9890', 'dlazba-600', { lineColor: '#7a7a7a' }),
  m('sokl-600x80-sedy', 'Sokl z dlažby šedý 600 × 80', '#9b9890', 'dlazba-600', {
    format: { width: 600, height: 80, joint: 3 },
    lineColor: '#7a7a7a',
  }),
  m('kazety-600', 'Kazety minerální bílé 600 × 600', '#efeee8', 'kazety-1000', {
    format: { width: 600, height: 600, joint: 24 },
    lineColor: '#a8a8a8',
  }),
  m('kazety-600x1200', 'Kazety minerální bílé 600 × 1200', '#efeee8', 'kazety-1000', {
    format: { width: 600, height: 1200, joint: 24 },
    lineColor: '#a8a8a8',
  }),
];
