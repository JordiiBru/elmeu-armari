"use server";

import { revalidatePath } from "next/cache";
import { addGarment } from "@/lib/prendas/service";
import { validateGarmentForm } from "@/lib/prendas/validation";
import type { ValidationFailure } from "@/lib/prendas/validation";
import { requireUserId } from "@/lib/auth/session";

/** No redirect here: the form still has a photo to upload to the new id,
 * and may stay open for the next piece. */
export async function createGarmentAction(
  formData: FormData,
): Promise<ValidationFailure | { ok: true; id: string }> {
  const userId = await requireUserId();
  const result = validateGarmentForm(formData);
  if (!result.ok) return result;

  const garment = await addGarment(userId, result.data);

  revalidatePath("/add");
  revalidatePath("/armari");
  revalidatePath("/stats");
  revalidatePath("/settings");

  return { ok: true, id: garment.id };
}
