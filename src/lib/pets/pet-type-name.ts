/**
 * Pet type names are free text set by each condominium. Common ones ("cat",
 * "gato", "dog", …) are in the `PetTypeNames` messages and show translated in
 * the active language. Any other name is shown exactly as it was written.
 */

type Translate = (key: string) => string;
type Has = (key: string) => boolean;

/** Lowercase, no accents, spaces as underscores: "Gató" → "gato", "Guinea pig" → "guinea_pig". */
export function petTypeDictionaryKey(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, "_");
}

export function translatePetTypeName(name: string, translate: Translate, has: Has): string {
  const key = petTypeDictionaryKey(name);
  return has(key) ? translate(key) : name;
}
