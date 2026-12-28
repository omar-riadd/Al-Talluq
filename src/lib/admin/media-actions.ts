"use server";

import { revalidatePath } from "next/cache";
import {
  deleteMediaAsset,
  MediaInUseError,
  MediaNotFoundError,
  MediaStateError,
  publishPrivatePdf,
  updateMediaAlt,
} from "@/lib/admin/media-service";
import { AuthError } from "@/lib/auth-guard";

export type MediaActionResult<T = unknown> =
  { ok: true; data: T } | { ok: false; code: string; error: string };

function mapError(err: unknown): { ok: false; code: string; error: string } {
  if (err instanceof AuthError) {
    return { ok: false, code: err.code, error: err.message };
  }
  if (
    err instanceof MediaInUseError ||
    err instanceof MediaNotFoundError ||
    err instanceof MediaStateError
  ) {
    return { ok: false, code: err.code, error: err.message };
  }
  return { ok: false, code: "INTERNAL_ERROR", error: "Operation failed." };
}

export async function updateMediaAltAction(input: {
  id: string;
  altAr: string;
  altEn: string;
}): Promise<MediaActionResult<{ id: string }>> {
  try {
    const updated = await updateMediaAlt(input);
    revalidatePath("/admin/media");
    return { ok: true, data: { id: updated.id } };
  } catch (err) {
    return mapError(err);
  }
}

export async function publishPrivatePdfAction(
  id: string,
): Promise<MediaActionResult<{ id: string; publicUrl: string | null }>> {
  try {
    const updated = await publishPrivatePdf({ id });
    revalidatePath("/admin/media");
    return { ok: true, data: { id: updated.id, publicUrl: updated.publicUrl } };
  } catch (err) {
    return mapError(err);
  }
}

export async function deleteMediaAssetAction(
  id: string,
): Promise<MediaActionResult<{ deletedId: string }>> {
  try {
    const res = await deleteMediaAsset({ id });
    revalidatePath("/admin/media");
    return { ok: true, data: res };
  } catch (err) {
    return mapError(err);
  }
}
