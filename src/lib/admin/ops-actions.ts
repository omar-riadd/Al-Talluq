"use server";

import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import type { CmsActionResult } from "@/lib/admin/cms-actions";
import { CmsNotFoundError } from "@/lib/admin/cms-service";
import {
  eraseAdminInquiryPdpl,
  purgeExpiredArchivedCvs,
  StorageDeletionError,
  updateAdminInquiry,
  type UpdateInquiryInput,
} from "@/lib/admin/inquiries-service";
import {
  changeOwnPassword,
  createAdminUser,
  resetAdminUserPassword,
  resetAdminUserTwoFactor,
  updateAdminUser,
  UserManagementError,
  type ChangeOwnPasswordInput,
  type CreateStaffUserInput,
  type ResetUserPasswordInput,
  type UpdateStaffUserInput,
} from "@/lib/admin/users-service";
import { AuthError } from "@/lib/auth-guard";

function mapOpsError(err: unknown): { ok: false; code: string; error: string } {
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
    err instanceof StorageDeletionError ||
    err instanceof UserManagementError
  ) {
    return { ok: false, code: err.code, error: err.message };
  }
  return { ok: false, code: "INTERNAL_ERROR", error: "Operation failed." };
}

// --- Inquiries ---
export async function updateInquiryAction(
  id: string,
  input: UpdateInquiryInput,
): Promise<CmsActionResult<{ id: string; status: string }>> {
  try {
    const row = await updateAdminInquiry(id, input);
    revalidatePath("/admin/inquiries");
    revalidatePath("/admin");
    return { ok: true, data: { id: row.id, status: row.status } };
  } catch (err) {
    return mapOpsError(err);
  }
}

export async function eraseInquiryPdplAction(
  id: string,
): Promise<CmsActionResult<{ erasedInquiryId: string; deletedAttachment: boolean }>> {
  try {
    const res = await eraseAdminInquiryPdpl(id);
    revalidatePath("/admin/inquiries");
    revalidatePath("/admin/audit-logs");
    revalidatePath("/admin");
    return { ok: true, data: res };
  } catch (err) {
    return mapOpsError(err);
  }
}

export async function purgeExpiredArchivedCvsAction(): Promise<
  CmsActionResult<{ purgedCount: number; cutoffIso: string }>
> {
  try {
    const res = await purgeExpiredArchivedCvs();
    revalidatePath("/admin/inquiries");
    revalidatePath("/admin/audit-logs");
    revalidatePath("/admin");
    return { ok: true, data: res };
  } catch (err) {
    return mapOpsError(err);
  }
}

// --- Staff Users ---
export async function createStaffUserAction(
  input: CreateStaffUserInput,
): Promise<CmsActionResult<{ id: string }>> {
  try {
    const row = await createAdminUser(input);
    revalidatePath("/admin/users");
    revalidatePath("/admin/audit-logs");
    revalidatePath("/admin");
    return { ok: true, data: { id: row.id } };
  } catch (err) {
    return mapOpsError(err);
  }
}

export async function updateStaffUserAction(
  id: string,
  input: UpdateStaffUserInput,
): Promise<CmsActionResult<{ id: string }>> {
  try {
    const row = await updateAdminUser(id, input);
    revalidatePath("/admin/users");
    revalidatePath("/admin/audit-logs");
    revalidatePath("/admin");
    return { ok: true, data: { id: row.id } };
  } catch (err) {
    return mapOpsError(err);
  }
}

export async function resetStaffPasswordAction(
  id: string,
  input: ResetUserPasswordInput,
): Promise<CmsActionResult<{ userId: string }>> {
  try {
    const res = await resetAdminUserPassword(id, input);
    revalidatePath("/admin/users");
    revalidatePath("/admin/audit-logs");
    return { ok: true, data: res };
  } catch (err) {
    return mapOpsError(err);
  }
}

export async function resetStaffTwoFactorAction(
  id: string,
): Promise<CmsActionResult<{ userId: string }>> {
  try {
    const res = await resetAdminUserTwoFactor(id);
    revalidatePath("/admin/users");
    revalidatePath("/admin/audit-logs");
    return { ok: true, data: res };
  } catch (err) {
    return mapOpsError(err);
  }
}

export async function changeOwnPasswordAction(
  input: ChangeOwnPasswordInput,
): Promise<CmsActionResult<{ userId: string; requires2fa: boolean }>> {
  try {
    const res = await changeOwnPassword(input);
    revalidatePath("/admin");
    revalidatePath("/admin/change-password");
    return { ok: true, data: res };
  } catch (err) {
    return mapOpsError(err);
  }
}
