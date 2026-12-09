// Testovací scény k posledním krokům a opravám (pokyn uživatele 2026-11-26): v každé je přesně to, co
// se naposledy dělalo, aby se nemuselo pokaždé kreslit znovu. Nová scéna = nová položka nahoře.
import type { Sample } from './types.ts';
import { DIMENSION_SCENES } from './scenes-koty.ts';
import { SLAB_SCENES } from './scenes-desky.ts';
import { ROOM_SCENES } from './scenes-mistnosti.ts';
import { VIEW3D_SCENES } from './scenes-3d.ts';
import { ELECTRO_SCENES } from './scenes-elektro.ts';
import { ROOF_SCENES, ROOF_TYPE_SCENES } from './scenes-strechy.ts';
import { ELEVATION_SCENES } from './scenes-pohledy.ts';
import { PRIORITY_SCENES } from './scenes-priority.ts';
import { CONFIRMED_SCENES } from './scenes-potvrzeni.ts';
import { KROV_HIDE_VIEW, KROV_SCENES } from './scenes-krov.ts';
import { KROV_GENERATOR, ROOF_WALLPLATE } from './scenes-krov-gen.ts';
import { MOVE_COPY_SCENE } from './scenes-presun.ts';
import { GROUP_SCENE } from './scenes-skupiny.ts';
import { EXTEND_TRIM, TRIM_CORNER } from './scenes-upravy.ts';
import { JOIN_STYLE_SCENE } from './scenes-napojeni.ts';
import { ROOF_STOREY_SCENE } from './scenes-strecha-podlazi.ts';
import { KROV_STOLICE } from './scenes-krov-k3.ts';
import { KROV_STOLICE2 } from './scenes-krov-stolice2.ts';
import { KROV_PASKY } from './scenes-krov-pasky.ts';
import { KROV_PASEK_VYSKA } from './scenes-krov-pasek-vyska.ts';
import { SECTION_SLAB_TYPE_SCENES } from './scenes-rezy-desky.ts';
import { WINDOWS_SCENE } from './scenes-okna.ts';
import { UI_NOTES_SCENE } from './scenes-ui.ts';
import { WINDOWS_ARC_SCENE } from './scenes-okna-oblouk.ts';
import { WINDOWS_OPENING_SCENE } from './scenes-okna-otevirani.ts';
import { WINDOWS_TAGS_SCENE } from './scenes-okna-popisky.ts';
import { OPENING_DIMS_SCENE } from './scenes-koty-oken.ts';
import { DIMENSION_SETTINGS_SCENE } from './scenes-nastaveni-kot.ts';
import { DIMENSION_FONT_SCENE } from './scenes-pismo-kot.ts';
import { KROV_LEZATA, KROV_VAZBY } from './scenes-krov-vazby.ts';
import { KROV_KUSOVNIK } from './scenes-krov-kusovnik.ts';
import { DORMER_SCENE } from './scenes-vikyr.ts';
import { DORMER_TYPE_SCENE } from './scenes-vikyr-typ.ts';
import { DORMER_ROOF_SCENE } from './scenes-vikyr-strecha.ts';
import { KROV_VIEW_HIDDEN } from './scenes-krov-pohled.ts';
import { BEAM_IN_SECTION } from './scenes-tram-v-rezu.ts';
import { TAB_CARD_SCENE } from './scenes-tab-karta.ts';
import { ROOM_LEADER_SCENE } from './scenes-mistnost-odkaz.ts';
import { LEVEL_ARROW_SCENE } from './scenes-vyskova-sipka.ts';
import { STOREYS_SCENE } from './scenes-podlazi.ts';
import { TRACE_SCENE } from './scenes-trasovani.ts';
import { TOOL_3D_SCENE } from './scenes-nastroj-3d.ts';
import { WALL_STEP_SCENES } from './scenes-steny-z.ts';
import { CEILING_ROOF_SCENE } from './scenes-strop-strecha.ts';
import { ROOF_OVERHANG_SCENE } from './scenes-presah-strechy.ts';
import { PLAN_CUT_SCENE } from './scenes-rovina-rezu.ts';
import { DRAFTING_SCENE } from './scenes-kresba-2d.ts';
import { LINE_TYPES_SCENE } from './scenes-typy-car.ts';
import { WALL_OUTLINE_SCENE, WALL_TAPER_SCENE } from './scenes-stena-tvar.ts';
import { STAIR_STRAIGHT_SCENE, STAIR_U_SCENE } from './scenes-schodiste.ts';
import { STAIR_K2_SCENES } from './scenes-schodiste-k2.ts';
import { STAIR_HOLE_SCENE, STAIR_PLAN_SCENE } from './scenes-schodiste-s2.ts';
import { RAILING_SCENE } from './scenes-zabradli.ts';
import { RAILING_EDIT_SCENE } from './scenes-zabradli-upravy.ts';
import { STAIR_STRUCTURE_SCENE } from './scenes-schodiste-konstrukce.ts';
import { STAIR_STEEL_SCENE } from './scenes-schodiste-ocelove.ts';
import { STAIR_THIN_SCENE } from './scenes-schodiste-tenke.ts';
import { STAIR_WINDERS_SCENE } from './scenes-schodiste-zabihave.ts';
import { STAIR_K1C_SYMBOL_SCENE, STAIR_WINDER_ZONES_SCENE } from './scenes-schodiste-k1c.ts';
import { GROUP_STAIR_SCENE } from './scenes-skupiny-schodiste.ts';
import { INTEGRITY_SCENE } from './scenes-kontrola-modelu.ts';
import { UNDO_SCENE } from './scenes-zpet-znovu.ts';
import { KIND_REGISTRY_SCENE } from './scenes-registr-druhu.ts';
import { MERGE_DIMS_SCENE, PASTE_STOREY_SCENE } from './scenes-schranka-koty.ts';
import { RAILING_EDGE_SCENE, SPLIT_REFS_SCENE } from './scenes-chyby-prikazu.ts';
import { ABOVE_CUT_SCENE } from './scenes-cara-nad-rezem.ts';
import { SAVED_VIEWS_SCENE } from './scenes-pohledy-upravy.ts';
import { TEMPLATE_SCENE } from './scenes-sablona.ts';
import { STANDARDS_SCENE } from './scenes-prevzit.ts';
import { STAIR_FOOTPRINT_SCENES } from './scenes-schodiste-stopa.ts';
import { STAIR_K1B_SCENES } from './scenes-schodiste-k1b.ts';
import { SECTION_3D_SCENE, SECTION_TERRAIN_SCENE } from './scenes-rezy-dal.ts';
import { SPARY_3D_SCENE } from './scenes-sparorez-3d.ts';
import {
  TILE_DRAWING_ORPHAN_SCENE,
  TILE_DRAWING_SCENE,
  WALL_VIEW_EDIT_SCENE,
} from './scenes-vykres-obkladu.ts';
import { COVERING_TYPES_SCENE } from './scenes-povrchy-typy.ts';
import {
  STAIR_AI_HALL,
  STAIR_AI_HALL_L,
  STAIR_AI_LIVE,
  STAIR_AI_SNAPSHOT,
  STAIR_AI_WINDOW,
} from './scenes-schodiste-ai.ts';
import { STAIR_K3_SCENES } from './scenes-schodiste-k3.ts';
import { STAIR_K3B_SCENES } from './scenes-schodiste-k3b.ts';
import { SECTION_WINDOWS_SCENE } from './scenes-rez-okna.ts';
import { STAIR_K4A_SCENES } from './scenes-schodiste-k4.ts';
import { STAIR_K4B_SCENES } from './scenes-schodiste-k4b.ts';
import { STAIR_K5A_SCENES, STAIR_K5B_SCENES } from './scenes-schodiste-k5.ts';
import { TILE_FEEDBACK_SCENES } from './scenes-obklad-pripominky.ts';
import { DIVISION_SCENE, ELEVATION_CONTROLS_SCENE } from './scenes-deleni-ploch.ts';
import { SLAB_CONTACT_SCENE, SLAB_FOLLOW_SCENE, SLAB_UI_SCENE } from './scenes-deska-sleduje-steny.ts';
import { MATERIALS_SCENE } from './scenes-materialy.ts';
import { STAIR_MATERIALS_SECTION_SCENE } from './scenes-schodiste-materialy.ts';
import { STAIR_PICTURE_SCENE } from './scenes-schodiste-obrazky.ts';
import { STAIR_LANDING_BODY_SCENE } from './scenes-schodiste-podesta.ts';
import { FINISH_BUILDUP_SCENE } from './scenes-skladba-uprava.ts';
import { COPY_BETWEEN_PROJECTS_SCENE } from './scenes-kopie.ts';
import { COMPOSITION_TAG_SCENE, SECTION_GRIPS_SCENE } from './scenes-rezy-starsi.ts';
import {
  DISPLAY_SETTINGS_SCENE,
  DISPLAY_WINDOW_SCENE,
  STYLE_SETS_SCENE,
} from './scenes-nastaveni-zobrazeni.ts';

export const SCENES: readonly Sample[] = [
  ROOF_OVERHANG_SCENE,
  SLAB_UI_SCENE,
  STAIR_THIN_SCENE,
  SLAB_CONTACT_SCENE,
  SLAB_FOLLOW_SCENE,
  STANDARDS_SCENE,
  STAIR_LANDING_BODY_SCENE,
  STAIR_PICTURE_SCENE,
  TEMPLATE_SCENE,
  SAVED_VIEWS_SCENE,
  STAIR_MATERIALS_SECTION_SCENE,
  STYLE_SETS_SCENE,
  ELEVATION_CONTROLS_SCENE,
  DISPLAY_WINDOW_SCENE,
  DIVISION_SCENE,
  STAIR_AI_SNAPSHOT,
  STAIR_AI_LIVE,
  DISPLAY_SETTINGS_SCENE,
  COPY_BETWEEN_PROJECTS_SCENE,
  FINISH_BUILDUP_SCENE,
  STAIR_AI_WINDOW,
  MATERIALS_SCENE,
  ...STAIR_K5B_SCENES,
  ...STAIR_K5A_SCENES,
  ...TILE_FEEDBACK_SCENES,
  ...STAIR_K4B_SCENES,
  ...STAIR_K4A_SCENES,
  ...STAIR_K3B_SCENES,
  WALL_VIEW_EDIT_SCENE,
  ...STAIR_K3_SCENES,
  TILE_DRAWING_ORPHAN_SCENE,
  SECTION_WINDOWS_SCENE,
  ...STAIR_K2_SCENES,
  SECTION_TERRAIN_SCENE,
  SECTION_3D_SCENE,
  STAIR_AI_HALL,
  STAIR_AI_HALL_L,
  COVERING_TYPES_SCENE,
  STAIR_K1C_SYMBOL_SCENE,
  STAIR_WINDER_ZONES_SCENE,
  TILE_DRAWING_SCENE,
  ...STAIR_K1B_SCENES,
  SPARY_3D_SCENE,
  ...STAIR_FOOTPRINT_SCENES,
  ABOVE_CUT_SCENE,
  STAIR_WINDERS_SCENE,
  STAIR_STEEL_SCENE,
  SPLIT_REFS_SCENE,
  RAILING_EDGE_SCENE,
  MERGE_DIMS_SCENE,
  PASTE_STOREY_SCENE,
  KIND_REGISTRY_SCENE,
  UNDO_SCENE,
  INTEGRITY_SCENE,
  GROUP_STAIR_SCENE,
  STAIR_STRUCTURE_SCENE,
  RAILING_EDIT_SCENE,
  RAILING_SCENE,
  STAIR_PLAN_SCENE,
  STAIR_HOLE_SCENE,
  STAIR_STRAIGHT_SCENE,
  STAIR_U_SCENE,
  WALL_OUTLINE_SCENE,
  WALL_TAPER_SCENE,
  LINE_TYPES_SCENE,
  DRAFTING_SCENE,
  PLAN_CUT_SCENE,
  CEILING_ROOF_SCENE,
  TOOL_3D_SCENE,
  TRACE_SCENE,
  DORMER_ROOF_SCENE,
  STOREYS_SCENE,
  DORMER_TYPE_SCENE,
  LEVEL_ARROW_SCENE,
  ROOM_LEADER_SCENE,
  TAB_CARD_SCENE,
  BEAM_IN_SECTION,
  KROV_VIEW_HIDDEN,
  DORMER_SCENE,
  KROV_KUSOVNIK,
  KROV_VAZBY,
  KROV_LEZATA,
  DIMENSION_FONT_SCENE,
  DIMENSION_SETTINGS_SCENE,
  WINDOWS_TAGS_SCENE,
  OPENING_DIMS_SCENE,
  WINDOWS_OPENING_SCENE,
  WINDOWS_ARC_SCENE,
  KROV_PASEK_VYSKA,
  UI_NOTES_SCENE,
  WINDOWS_SCENE,
  KROV_PASKY,
  KROV_STOLICE2,
  KROV_STOLICE,
  ROOF_STOREY_SCENE,
  JOIN_STYLE_SCENE,
  TRIM_CORNER,
  GROUP_SCENE,
  EXTEND_TRIM,
  MOVE_COPY_SCENE,
  KROV_HIDE_VIEW,
  ROOF_WALLPLATE,
  KROV_GENERATOR,
  ...ROOF_TYPE_SCENES,
  ...KROV_SCENES,
  ...CONFIRMED_SCENES,
  ...PRIORITY_SCENES,
  COMPOSITION_TAG_SCENE,
  ...ELEVATION_SCENES,
  ...ROOF_SCENES,
  SECTION_GRIPS_SCENE,
  ...ELECTRO_SCENES,
  ...SECTION_SLAB_TYPE_SCENES,
  ...VIEW3D_SCENES,
  ...ROOM_SCENES,
  ...SLAB_SCENES,
  ...DIMENSION_SCENES,
  ...WALL_STEP_SCENES,
];
