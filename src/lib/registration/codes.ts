/**
 * Code 178 in field 14 («Halterwechsel verboten»): the vehicle may not be
 * registered to another holder until whoever had it entered – usually the
 * leasing company – has it removed.
 */
export const OWNER_CHANGE_BAN_CODE = "178";
export const CODE_178_SOURCE_URL = "https://www.zh.ch/de/mobilitaet/fahrzeuge-kontrollschilder/code-178-halterwechsel-verboten.html";

export function hasOwnerChangeBan(field14: string | null | undefined): boolean {
  return !!field14 && /(^|\D)178(\D|$)/.test(field14);
}
