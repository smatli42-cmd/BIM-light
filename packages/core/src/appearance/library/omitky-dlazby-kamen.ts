// Knihovna povrchů: omítky, dlažby, obklady, kámen.
import { ambientcg, make } from './make.ts';
import type { Appearance } from '../types.ts';

const omitky = make('omitky');
const dlazby = make('dlazby');
const obklady = make('obklady');
const kamen = make('kamen');

export const OMITKY_DLAZBY_KAMEN: readonly Appearance[] = [
  omitky('omitka-bila', 'Omítka hladká bílá', '#f1ece1', null, {
    colorRef: 'RAL 9010',
    texture: ambientcg('PaintedPlaster017'),
  }),
  omitky('omitka-seda', 'Omítka hladká světle šedá', '#cbd0cc', null, { colorRef: 'RAL 7035' }),
  omitky('omitka-antracit', 'Omítka hladká antracit', '#383e42', null, { colorRef: 'RAL 7016' }),
  omitky('omitka-zrnita-bila', 'Omítka škrábaná bílá', '#ece7dc', 'omitka-zrnita', {
    texture: ambientcg('Plaster001'),
  }),
  omitky('omitka-zrnita-okrova', 'Omítka škrábaná okrová', '#d9b77e', 'omitka-zrnita'),
  dlazby('dlazba-300', 'Dlažba 300 × 300 šedá', '#a9a9a4', 'dlazba-300', { texture: ambientcg('Tiles139') }),
  dlazby('dlazba-600', 'Dlažba 600 × 600 béžová', '#d6cbb6', 'dlazba-600'),
  dlazby('dlazba-1200', 'Dlažba velkoformát 1200 × 600', '#c2bfb8', 'dlazba-1200'),
  dlazby('dlazba-600x300', 'Dlažba 600 × 300 na půl', '#8e8c87', 'dlazba-600x300'),
  dlazby('dlazba-betonova', 'Betonová dlažba 600 × 600', '#a2a29d', 'dlazba-600'),
  dlazby('mozaika', 'Mozaika 25 × 25 modrá', '#4f7fa8', 'mozaika-25'),
  obklady('obklad-600-bily', 'Obklad 600 × 300 bílý lesk', '#f4f4f2', 'obklad-600', {
    texture: ambientcg('Tiles143'),
  }),
  obklady('obklad-metro', 'Obklad metro 150 × 75 bílý', '#f0efea', 'obklad-metro'),
  obklady('obklad-200', 'Obklad 200 × 200 zelený', '#7c9a85', 'obklad-200'),
  obklady('mozaika-sklo', 'Mozaika skleněná 25 × 25', '#6fa6b6', 'mozaika-25', {
    texture: ambientcg('Tiles071'),
  }),
  obklady('fasadni-desky', 'Fasádní desky vláknocement 1200 × 600', '#8d8f8c', 'fasadni-desky'),
  kamen('piskovec', 'Pískovec – kvádry 600 × 300', '#cdb48a', 'kamen-kvadry'),
  kamen('zula', 'Žula – desky 600 × 400 na půl', '#8b8986', 'kamen-desky'),
  kamen('mramor', 'Mramor bílý – desky 600 × 600', '#e9e6e0', 'dlazba-600'),
  kamen('bridlice', 'Břidlice – desky 600 × 300 na půl', '#4d5157', 'dlazba-600x300'),
];
