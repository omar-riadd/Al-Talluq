"use server";

import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import {
  CmsNotFoundError,
  createAdminAward,
  createAdminClient,
  createAdminGalleryItem,
  createAdminProject,
  createAdminService,
  deleteAdminAward,
  deleteAdminClient,
  deleteAdminGalleryItem,
  deleteAdminProject,
  deleteAdminService,
  updateAdminAward,
  updateAdminClient,
  updateAdminGalleryItem,
  updateAdminProject,
  updateAdminService,
} from "@/lib/admin/cms-service";
import { MediaNotFoundError, MediaStateError } from "@/lib/admin/media-service";
import { AuthError } from "@/lib/auth-guard";
import { getPgErrorCode, PG_UNIQUE_VIOLATION } from "@/lib/db/pg-error";
import type {
  AwardInput,
  ClientEntityInput,
  GalleryItemInput,
  ProjectInput,
  ServiceInput,
} from "@/lib/validation/admin-cms";

export type CmsActionResult<T = unknown> =
  { ok: true; data: T } | { ok: false; code: string; error: string };

function mapCmsError(err: unknown): { ok: false; code: string; error: string } {
  if (err instanceof AuthError) {
    return { ok: false, code: err.code, error: err.message };
  }
  if (err instanceof ZodError) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: err.issues.map((i) => i.message).join(" "),
    };
  }
  if (
    err instanceof CmsNotFoundError ||
    err instanceof MediaNotFoundError ||
    err instanceof MediaStateError
  ) {
    return { ok: false, code: err.code, error: err.message };
  }
  if (getPgErrorCode(err) === PG_UNIQUE_VIOLATION) {
    return { ok: false, code: "DUPLICATE_SLUG", error: "A record with this slug already exists." };
  }
  return { ok: false, code: "INTERNAL_ERROR", error: "Operation failed." };
}

// --- Services ---
export async function createServiceAction(
  input: ServiceInput,
): Promise<CmsActionResult<{ id: string }>> {
  try {
    const row = await createAdminService(input);
    revalidatePath("/admin/services");
    revalidatePath("/admin");
    return { ok: true, data: { id: row.id } };
  } catch (err) {
    return mapCmsError(err);
  }
}

export async function updateServiceAction(
  id: string,
  input: ServiceInput,
): Promise<CmsActionResult<{ id: string }>> {
  try {
    const row = await updateAdminService(id, input);
    revalidatePath("/admin/services");
    revalidatePath("/admin");
    return { ok: true, data: { id: row.id } };
  } catch (err) {
    return mapCmsError(err);
  }
}

export async function deleteServiceAction(
  id: string,
): Promise<CmsActionResult<{ deletedId: string }>> {
  try {
    const res = await deleteAdminService(id);
    revalidatePath("/admin/services");
    revalidatePath("/admin");
    return { ok: true, data: res };
  } catch (err) {
    return mapCmsError(err);
  }
}

// --- Projects ---
export async function createProjectAction(
  input: ProjectInput,
): Promise<CmsActionResult<{ id: string }>> {
  try {
    const row = await createAdminProject(input);
    revalidatePath("/admin/projects");
    revalidatePath("/admin");
    return { ok: true, data: { id: row.id } };
  } catch (err) {
    return mapCmsError(err);
  }
}

export async function updateProjectAction(
  id: string,
  input: ProjectInput,
): Promise<CmsActionResult<{ id: string }>> {
  try {
    const row = await updateAdminProject(id, input);
    revalidatePath("/admin/projects");
    revalidatePath("/admin");
    return { ok: true, data: { id: row.id } };
  } catch (err) {
    return mapCmsError(err);
  }
}

export async function deleteProjectAction(
  id: string,
): Promise<CmsActionResult<{ deletedId: string }>> {
  try {
    const res = await deleteAdminProject(id);
    revalidatePath("/admin/projects");
    revalidatePath("/admin");
    return { ok: true, data: res };
  } catch (err) {
    return mapCmsError(err);
  }
}

// --- Awards ---
export async function createAwardAction(
  input: AwardInput,
): Promise<CmsActionResult<{ id: string }>> {
  try {
    const row = await createAdminAward(input);
    revalidatePath("/admin/awards");
    revalidatePath("/admin");
    return { ok: true, data: { id: row.id } };
  } catch (err) {
    return mapCmsError(err);
  }
}

export async function updateAwardAction(
  id: string,
  input: AwardInput,
): Promise<CmsActionResult<{ id: string }>> {
  try {
    const row = await updateAdminAward(id, input);
    revalidatePath("/admin/awards");
    revalidatePath("/admin");
    return { ok: true, data: { id: row.id } };
  } catch (err) {
    return mapCmsError(err);
  }
}

export async function deleteAwardAction(
  id: string,
): Promise<CmsActionResult<{ deletedId: string }>> {
  try {
    const res = await deleteAdminAward(id);
    revalidatePath("/admin/awards");
    revalidatePath("/admin");
    return { ok: true, data: res };
  } catch (err) {
    return mapCmsError(err);
  }
}

// --- Clients ---
export async function createClientAction(
  input: ClientEntityInput,
): Promise<CmsActionResult<{ id: string }>> {
  try {
    const row = await createAdminClient(input);
    revalidatePath("/admin/clients");
    revalidatePath("/admin");
    return { ok: true, data: { id: row.id } };
  } catch (err) {
    return mapCmsError(err);
  }
}

export async function updateClientAction(
  id: string,
  input: ClientEntityInput,
): Promise<CmsActionResult<{ id: string }>> {
  try {
    const row = await updateAdminClient(id, input);
    revalidatePath("/admin/clients");
    revalidatePath("/admin");
    return { ok: true, data: { id: row.id } };
  } catch (err) {
    return mapCmsError(err);
  }
}

export async function deleteClientAction(
  id: string,
): Promise<CmsActionResult<{ deletedId: string }>> {
  try {
    const res = await deleteAdminClient(id);
    revalidatePath("/admin/clients");
    revalidatePath("/admin");
    return { ok: true, data: res };
  } catch (err) {
    return mapCmsError(err);
  }
}

// --- Gallery ---
export async function createGalleryItemAction(
  input: GalleryItemInput,
): Promise<CmsActionResult<{ id: string }>> {
  try {
    const row = await createAdminGalleryItem(input);
    revalidatePath("/admin/gallery");
    revalidatePath("/admin");
    return { ok: true, data: { id: row.id } };
  } catch (err) {
    return mapCmsError(err);
  }
}

export async function updateGalleryItemAction(
  id: string,
  input: GalleryItemInput,
): Promise<CmsActionResult<{ id: string }>> {
  try {
    const row = await updateAdminGalleryItem(id, input);
    revalidatePath("/admin/gallery");
    revalidatePath("/admin");
    return { ok: true, data: { id: row.id } };
  } catch (err) {
    return mapCmsError(err);
  }
}

export async function deleteGalleryItemAction(
  id: string,
): Promise<CmsActionResult<{ deletedId: string }>> {
  try {
    const res = await deleteAdminGalleryItem(id);
    revalidatePath("/admin/gallery");
    revalidatePath("/admin");
    return { ok: true, data: res };
  } catch (err) {
    return mapCmsError(err);
  }
}
