import type { GarmentInput, Category, Texture, Pattern, Season } from "./types";
import {
  CATEGORIES,
  SEASONS,
  FITS_BY_CATEGORY,
  SUBTYPES_BY_CATEGORY,
  SIZES_BY_CATEGORY,
  LENGTHS_BY_CATEGORY,
  TEXTURES_BY_CATEGORY,
  PATTERNS_BY_CATEGORY,
  CATEGORIES_WITH_OPTIONAL_COLOR,
  lengthRequired,
  canBeCropped,
} from "./types";

/**
 * A key under the `errors` namespace, not a sentence. Validation runs on
 * the server inside a Server Action, where the request's locale is known
 * but the form that renders the message is not — so it names the message
 * and lets the form translate it.
 */
export type ValidationError =
  | "requiredFields"
  | "minOneSeason"
  | "minOneColor"
  | "invalidColor";

export interface ValidationFailure {
  ok: false;
  error: ValidationError;
  field: keyof GarmentInput;
}

export type ValidationResult = { ok: true; data: GarmentInput } | ValidationFailure;

export function isHex(s: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(s);
}

type PickResult<T extends string> =
  | { ok: true; value: T | null }
  | { ok: false; error: ValidationError; field: keyof GarmentInput };

// A field is "not applicable" for a category when its valid-values list is
// empty (e.g. fit for ACCESSORI): it must then be absent from the form.
// Otherwise the submitted value must be one of the listed options, or, for
// a field that is allowed to stay empty (`optional`), no answer at all.
function pickOptional<T extends string>(
  value: string | null,
  validValues: readonly T[],
  field: keyof GarmentInput,
  { optional = false }: { optional?: boolean } = {},
): PickResult<T> {
  if (validValues.length === 0) {
    return value === null
      ? { ok: true, value: null }
      : { ok: false, error: "requiredFields", field };
  }
  if (value === null && optional) return { ok: true, value: null };
  return validValues.includes(value as T)
    ? { ok: true, value: value as T }
    : { ok: false, error: "requiredFields", field };
}

export function validateGarmentForm(formData: FormData): ValidationResult {
  const category = formData.get("category") as Category;
  const texture = (formData.get("texture") as string) || null;
  const pattern = (formData.get("pattern") as string) || null;
  const fit = (formData.get("fit") as string) || null;
  const subtype = (formData.get("subtype") as string) || null;
  const length = (formData.get("length") as string) || null;
  const cropped = formData.get("cropped") === "on";
  const size = (formData.get("size") as string)?.trim() || null;
  const notes = (formData.get("notes") as string) || undefined;
  const seasons = formData.getAll("season") as Season[];
  const hexColors = formData.getAll("color") as string[];

  if (!CATEGORIES.includes(category)) return { ok: false, error: "requiredFields", field: "category" };

  const textureResult = pickOptional<Texture>(texture, TEXTURES_BY_CATEGORY[category], "texture", {
    optional: true,
  });
  if (!textureResult.ok) return textureResult;

  const patternResult = pickOptional<Pattern>(pattern, PATTERNS_BY_CATEGORY[category], "pattern", {
    optional: true,
  });
  if (!patternResult.ok) return patternResult;

  const fitResult = pickOptional(fit, FITS_BY_CATEGORY[category], "fit", { optional: true });
  if (!fitResult.ok) return fitResult;

  const sizeResult = pickOptional(size, SIZES_BY_CATEGORY[category], "size", { optional: true });
  if (!sizeResult.ok) return sizeResult;

  const subtypeResult = pickOptional(subtype, SUBTYPES_BY_CATEGORY[category], "subtype");
  if (!subtypeResult.ok) return subtypeResult;

  const lengthResult = pickOptional(length, LENGTHS_BY_CATEGORY[category], "length", {
    optional: !lengthRequired(category),
  });
  if (!lengthResult.ok) return lengthResult;

  // A flag that does not apply to the category must not be smuggled in.
  if (cropped && !canBeCropped(category)) {
    return { ok: false, error: "requiredFields", field: "cropped" };
  }

  if (seasons.length === 0) return { ok: false, error: "minOneSeason", field: "seasons" };
  if (!seasons.every((s) => SEASONS.includes(s))) return { ok: false, error: "minOneSeason", field: "seasons" };

  const colorRequired = !CATEGORIES_WITH_OPTIONAL_COLOR.has(category);
  if (colorRequired && hexColors.length === 0) return { ok: false, error: "minOneColor", field: "hexColors" };
  if (!hexColors.every(isHex)) return { ok: false, error: "invalidColor", field: "hexColors" };

  // Normalize + dedupe so the Color [garmentId, hex] unique constraint
  // can never fail at write time from picker duplicates or case variants.
  const uniqueHexColors = [...new Set(hexColors.map((h) => h.toLowerCase()))];

  return {
    ok: true,
    data: {
      category,
      texture: textureResult.value,
      pattern: patternResult.value,
      fit: fitResult.value,
      cropped,
      subtype: subtypeResult.value,
      length: lengthResult.value,
      size: sizeResult.value,
      notes,
      seasons,
      hexColors: uniqueHexColors,
    },
  };
}
