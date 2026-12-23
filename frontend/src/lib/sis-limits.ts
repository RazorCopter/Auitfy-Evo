type SisDimension = "F" | "D" | "T";

/** Massimi del modulo SIS diversi da 4. Stessa tabella in backend/app/evaluation_contract.py. */
const SIS_ITEM_LIMITS: Record<string, Partial<Record<SisDimension, number>>> = {
  ...Object.fromEntries(
    [
      "A3", "A7", "B1", "B2", "B3", "B4", "B5", "C1", "C9",
      "D1", "D2", "D3", "D4", "D5", "D6", "D8", "F1", "F2", "F4", "P1", "P8",
    ].map((item) => [item, { F: 3 }])
  ),
  A5: { D: 2 },
  C2: { F: 3, D: 3 },
  D7: { F: 2 },
  E3: { D: 2 },
};

export function sisMaxScore(item: string, dimension: SisDimension): number {
  return SIS_ITEM_LIMITS[item]?.[dimension] ?? 4;
}
