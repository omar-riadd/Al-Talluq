"use server";

import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import type { CmsActionResult } from "@/lib/admin/cms-actions";
import { CmsNotFoundError } from "@/lib/admin/cms-service";
import { MediaNotFoundError, MediaStateError } from "@/lib/admin/media-service";
import { switchAdminTheme, updateAdminSiteSettings } from "@/lib/admin/settings-service";
import {
  CmsValidationError,
  createAdminContentBlock,
  createAdminFleetItem,
  createAdminNewsPost,
  createAdminOrgNode,
  createAdminTimelineMilestone,
  deleteAdminContentBlock,
  deleteAdminFleetItem,
  deleteAdminNewsPost,
  deleteAdminOrgNode,
  deleteAdminTimelineMilestone,
  updateAdminContentBlock,
  updateAdminFleetItem,
  updateAdminNewsPost,
  updateAdminOrgNode,
  updateAdminTimelineMilestone,
} from "@/lib/admin/supporting-cms-service";
import { AuthError } from "@/lib/auth-guard";
import { getPgErrorCode, PG_UNIQUE_VIOLATION } from "@/lib/db/pg-error";
import type { ThemeId } from "@/lib/themes";
import type {
  ContentBlockInput,
  EquipmentFleetInput,
  NewsPostInput,
  OrgNodeInput,
  SiteSettingsInput,
  TimelineMilestoneInput,
} from "@/lib/validation/admin-cms";

function mapSupportingCmsError(err: unknown): { ok: false; code: string; error: string } {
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
    err instanceof CmsValidationError ||
    err instanceof MediaNotFoundError ||
    err instanceof MediaStateError
  ) {
    return { ok: false, code: err.code, error: err.message };
  }
  if (getPgErrorCode(err) === PG_UNIQUE_VIOLATION) {
    return {
      ok: false,
      code: "DUPLICATE_KEY",
      error: "A record with this unique key or slug already exists.",
    };
  }
  return { ok: false, code: "INTERNAL_ERROR", error: "Operation failed." };
}

// --- Site Settings & 1-Click Theme Switcher ---
export async function updateSiteSettingsAction(
  input: SiteSettingsInput,
): Promise<CmsActionResult<{ activeTheme: string }>> {
  try {
    const row = await updateAdminSiteSettings(input);
    revalidatePath("/admin/settings");
    revalidatePath("/admin");
    revalidatePath("/ar", "layout");
    revalidatePath("/en", "layout");
    return { ok: true, data: { activeTheme: row.activeTheme } };
  } catch (err) {
    return mapSupportingCmsError(err);
  }
}

export async function switchThemeAction(
  activeTheme: ThemeId,
): Promise<CmsActionResult<{ activeTheme: string }>> {
  try {
    const row = await switchAdminTheme(activeTheme);
    revalidatePath("/admin/settings");
    revalidatePath("/admin");
    revalidatePath("/ar", "layout");
    revalidatePath("/en", "layout");
    return { ok: true, data: { activeTheme: row.activeTheme } };
  } catch (err) {
    return mapSupportingCmsError(err);
  }
}

// --- Content Blocks ---
export async function createContentBlockAction(
  input: ContentBlockInput,
): Promise<CmsActionResult<{ id: string }>> {
  try {
    const row = await createAdminContentBlock(input);
    revalidatePath("/admin/content");
    revalidatePath("/admin");
    return { ok: true, data: { id: row.id } };
  } catch (err) {
    return mapSupportingCmsError(err);
  }
}

export async function updateContentBlockAction(
  id: string,
  input: ContentBlockInput,
): Promise<CmsActionResult<{ id: string }>> {
  try {
    const row = await updateAdminContentBlock(id, input);
    revalidatePath("/admin/content");
    revalidatePath("/admin");
    return { ok: true, data: { id: row.id } };
  } catch (err) {
    return mapSupportingCmsError(err);
  }
}

export async function deleteContentBlockAction(
  id: string,
): Promise<CmsActionResult<{ deletedId: string }>> {
  try {
    const res = await deleteAdminContentBlock(id);
    revalidatePath("/admin/content");
    revalidatePath("/admin");
    return { ok: true, data: res };
  } catch (err) {
    return mapSupportingCmsError(err);
  }
}

// --- Timeline Milestones ---
export async function createTimelineMilestoneAction(
  input: TimelineMilestoneInput,
): Promise<CmsActionResult<{ id: string }>> {
  try {
    const row = await createAdminTimelineMilestone(input);
    revalidatePath("/admin/timeline");
    revalidatePath("/admin");
    return { ok: true, data: { id: row.id } };
  } catch (err) {
    return mapSupportingCmsError(err);
  }
}

export async function updateTimelineMilestoneAction(
  id: string,
  input: TimelineMilestoneInput,
): Promise<CmsActionResult<{ id: string }>> {
  try {
    const row = await updateAdminTimelineMilestone(id, input);
    revalidatePath("/admin/timeline");
    revalidatePath("/admin");
    return { ok: true, data: { id: row.id } };
  } catch (err) {
    return mapSupportingCmsError(err);
  }
}

export async function deleteTimelineMilestoneAction(
  id: string,
): Promise<CmsActionResult<{ deletedId: string }>> {
  try {
    const res = await deleteAdminTimelineMilestone(id);
    revalidatePath("/admin/timeline");
    revalidatePath("/admin");
    return { ok: true, data: res };
  } catch (err) {
    return mapSupportingCmsError(err);
  }
}

// --- Org Nodes ---
export async function createOrgNodeAction(
  input: OrgNodeInput,
): Promise<CmsActionResult<{ id: string }>> {
  try {
    const row = await createAdminOrgNode(input);
    revalidatePath("/admin/org-chart");
    revalidatePath("/admin");
    return { ok: true, data: { id: row.id } };
  } catch (err) {
    return mapSupportingCmsError(err);
  }
}

export async function updateOrgNodeAction(
  id: string,
  input: OrgNodeInput,
): Promise<CmsActionResult<{ id: string }>> {
  try {
    const row = await updateAdminOrgNode(id, input);
    revalidatePath("/admin/org-chart");
    revalidatePath("/admin");
    return { ok: true, data: { id: row.id } };
  } catch (err) {
    return mapSupportingCmsError(err);
  }
}

export async function deleteOrgNodeAction(
  id: string,
): Promise<CmsActionResult<{ deletedId: string }>> {
  try {
    const res = await deleteAdminOrgNode(id);
    revalidatePath("/admin/org-chart");
    revalidatePath("/admin");
    return { ok: true, data: res };
  } catch (err) {
    return mapSupportingCmsError(err);
  }
}

// --- Equipment Fleet ---
export async function createFleetItemAction(
  input: EquipmentFleetInput,
): Promise<CmsActionResult<{ id: string }>> {
  try {
    const row = await createAdminFleetItem(input);
    revalidatePath("/admin/fleet");
    revalidatePath("/admin");
    return { ok: true, data: { id: row.id } };
  } catch (err) {
    return mapSupportingCmsError(err);
  }
}

export async function updateFleetItemAction(
  id: string,
  input: EquipmentFleetInput,
): Promise<CmsActionResult<{ id: string }>> {
  try {
    const row = await updateAdminFleetItem(id, input);
    revalidatePath("/admin/fleet");
    revalidatePath("/admin");
    return { ok: true, data: { id: row.id } };
  } catch (err) {
    return mapSupportingCmsError(err);
  }
}

export async function deleteFleetItemAction(
  id: string,
): Promise<CmsActionResult<{ deletedId: string }>> {
  try {
    const res = await deleteAdminFleetItem(id);
    revalidatePath("/admin/fleet");
    revalidatePath("/admin");
    return { ok: true, data: res };
  } catch (err) {
    return mapSupportingCmsError(err);
  }
}

// --- News Posts ---
export async function createNewsPostAction(
  input: NewsPostInput,
): Promise<CmsActionResult<{ id: string }>> {
  try {
    const row = await createAdminNewsPost(input);
    revalidatePath("/admin/news");
    revalidatePath("/admin");
    revalidatePath("/ar", "layout");
    revalidatePath("/en", "layout");
    return { ok: true, data: { id: row.id } };
  } catch (err) {
    return mapSupportingCmsError(err);
  }
}

export async function updateNewsPostAction(
  id: string,
  input: NewsPostInput,
): Promise<CmsActionResult<{ id: string }>> {
  try {
    const row = await updateAdminNewsPost(id, input);
    revalidatePath("/admin/news");
    revalidatePath("/admin");
    revalidatePath("/ar", "layout");
    revalidatePath("/en", "layout");
    return { ok: true, data: { id: row.id } };
  } catch (err) {
    return mapSupportingCmsError(err);
  }
}

export async function deleteNewsPostAction(
  id: string,
): Promise<CmsActionResult<{ deletedId: string }>> {
  try {
    const res = await deleteAdminNewsPost(id);
    revalidatePath("/admin/news");
    revalidatePath("/admin");
    revalidatePath("/ar", "layout");
    revalidatePath("/en", "layout");
    return { ok: true, data: res };
  } catch (err) {
    return mapSupportingCmsError(err);
  }
}
