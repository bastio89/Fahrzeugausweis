import type { VehicleType } from "./constants";

const RULES: [RegExp, VehicleType][] = [
  [/wohnmobil|camping|autocaravan|motorhome/i, "wohnmobil"],
  [/anh[äa]nger|remorque|rimorchio|semi-?remorque|sattelanh/i, "anhaenger"],
  [/motorfahrrad|cyclomoteur|ciclomotore|lastwagen|sattelschlepper|traktor|tracteur|trattore|gesellschaftswagen|autocar/i, "andere"],
  [/motorrad|motocycle|motocyclette|motociclo|motoveicolo/i, "motorrad"],
  [/lieferwagen|camionnette|furgone|leichter motorwagen|voiture de livraison/i, "lieferwagen"],
  [/personenwagen|voiture automobile|autovettura|voiture|automobile/i, "pw"],
];

/** Vehicle type from the text of field 19 ("Art des Fahrzeugs"); defaults to passenger car. */
export function guessVehicleType(category: string | null | undefined): VehicleType {
  if (!category) return "pw";
  for (const [re, type] of RULES) if (re.test(category)) return type;
  return "andere";
}
