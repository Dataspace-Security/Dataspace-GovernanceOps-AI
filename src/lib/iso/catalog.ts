// Re-export the ISO 27001:2022 catalog (authored under prisma/seed-data) so all
// of `src` imports it from one stable path.
export {
  ISO_27001_FRAMEWORK,
  ISO_27001_ANNEX_A,
  ISO_27001_CLAUSES,
  ISO_THEME,
  type IsoTheme,
  type IsoControl,
  type IsoClause,
} from "../../../prisma/seed-data/iso-27001-catalog";
