import crypto from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { db } from "@/db";
import { account, rateLimit, session, user } from "@/db/schema/auth";
import { mediaAssets } from "@/db/schema/media";
import { auditLogs } from "@/db/schema/ops";
import {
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
  updateAdminProject,
  updateAdminService,
} from "@/lib/admin/cms-service";
import {
  deleteMediaAsset,
  makeMediaPrivate,
  MediaInUseError,
  MediaStateError,
  MediaVisibilityConflictError,
} from "@/lib/admin/media-service";
import { auth } from "@/lib/auth";
import { AuthError } from "@/lib/auth-guard";
import { getPublicGalleryItems, getPublicProjectBySlug } from "@/lib/queries/public";
import { deleteStorageObject, putStorageObject } from "@/lib/storage/r2";

const hasDatabase = Boolean(process.env.DATABASE_URL);
const runId = crypto.randomBytes(5).toString("hex");
const createdUserIds: string[] = [];
const createdMediaIds: string[] = [];

async function createStaffUser(params: {
  email: string;
  password: string;
  role: "admin" | "editor";
}) {
  const userId = crypto.randomUUID();
  const passwordHash = await hashPassword(params.password);
  await db.insert(user).values({
    id: userId,
    name: `CMS Test ${params.role}`,
    email: params.email,
    emailVerified: true,
    role: params.role,
    isActive: true,
    twoFactorEnabled: false,
  });
  await db.insert(account).values({
    id: crypto.randomUUID(),
    userId,
    accountId: userId,
    providerId: "credential",
    password: passwordHash,
  });
  createdUserIds.push(userId);
  return userId;
}

async function signInCookie(email: string, password: string): Promise<string> {
  const req = new Request("http://localhost:3000/api/auth/sign-in/email", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "cf-connecting-ip": `198.51.100.${Math.floor(Math.random() * 200) + 1}`,
    },
    body: JSON.stringify({ email, password }),
  });
  const res = await auth.handler(req);
  expect(res.status).toBe(200);
  return res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
}

async function createTestMedia(visibility: "public" | "private") {
  const ext = visibility === "public" ? "webp" : "pdf";
  const storageKey = `${visibility}/${crypto.randomUUID()}.${ext}`;
  const contentType = visibility === "public" ? "image/webp" : "application/pdf";
  const body =
    visibility === "public" ? Buffer.from("RIFF0000WEBPtest") : Buffer.from("%PDF-1.4\n%%EOF");

  const { publicUrl } = await putStorageObject({ visibility, storageKey, body, contentType });

  const [asset] = await db
    .insert(mediaAssets)
    .values({
      storageKey,
      bucketVisibility: visibility,
      publicUrl: visibility === "public" ? publicUrl : null,
      mimeType: contentType,
      sizeBytes: body.byteLength,
      altAr: "وسيط اختبار",
      altEn: "Test media",
      sourceOrigin: "company",
    })
    .returning();

  createdMediaIds.push(asset!.id);
  return asset!;
}

describe.skipIf(!hasDatabase)(
  "Step 4.3 — Admin CMS CRUD, Publish Guards, showValuePublicly & Media Guards",
  () => {
    const password = "CmsCrudPassword!2026#";
    const adminEmail = `cms-admin-${runId}@test.local`;
    const editorEmail = `cms-editor-${runId}@test.local`;

    let adminHeaders = new Headers();
    let editorHeaders = new Headers();

    beforeAll(async () => {
      const adminId = await createStaffUser({ email: adminEmail, password, role: "admin" });
      await createStaffUser({ email: editorEmail, password, role: "editor" });

      const adminCookie = await signInCookie(adminEmail, password);
      const editorCookie = await signInCookie(editorEmail, password);
      await db.update(user).set({ twoFactorEnabled: true }).where(eq(user.id, adminId));

      adminHeaders = new Headers({ cookie: adminCookie });
      editorHeaders = new Headers({ cookie: editorCookie });
    });

    afterAll(async () => {
      if (createdMediaIds.length > 0) {
        const assets = await db
          .select()
          .from(mediaAssets)
          .where(inArray(mediaAssets.id, createdMediaIds));
        for (const a of assets) {
          await deleteStorageObject({
            visibility: a.bucketVisibility === "private" ? "private" : "public",
            storageKey: a.storageKey,
          });
        }
        await db.delete(mediaAssets).where(inArray(mediaAssets.id, createdMediaIds));
      }
      if (createdUserIds.length > 0) {
        await db.delete(auditLogs).where(inArray(auditLogs.userId, createdUserIds));
        await db.delete(session).where(inArray(session.userId, createdUserIds));
        await db.delete(account).where(inArray(account.userId, createdUserIds));
        await db.delete(user).where(inArray(user.id, createdUserIds));
      }
      await db.delete(rateLimit);
    });

    it("enforces Strict Publish Translation Guard while allowing incomplete drafts", async () => {
      // Missing English title -> CANNOT publish
      await expect(
        createAdminService(
          {
            slug: `incomplete-svc-${runId}`,
            pillarCode: "construction",
            titleAr: "خدمة عربية فقط",
            titleEn: "",
            summaryAr: "ملخص",
            summaryEn: "Summary",
            descriptionAr: "",
            descriptionEn: "",
            capabilitiesAr: [],
            capabilitiesEn: [],
            iconKey: null,
            coverMediaId: null,
            sortOrder: 0,
            isFeatured: false,
            publicationStatus: "published",
            isPlaceholder: false,
          },
          { headers: editorHeaders },
        ),
      ).rejects.toBeInstanceOf(ZodError);

      // Same incomplete record CAN be saved as draft
      const draftSvc = await createAdminService(
        {
          slug: `incomplete-svc-${runId}`,
          pillarCode: "construction",
          titleAr: "خدمة عربية فقط",
          titleEn: "",
          summaryAr: "ملخص",
          summaryEn: "",
          descriptionAr: "",
          descriptionEn: "",
          capabilitiesAr: [],
          capabilitiesEn: [],
          iconKey: null,
          coverMediaId: null,
          sortOrder: 0,
          isFeatured: false,
          publicationStatus: "draft",
          isPlaceholder: false,
        },
        { headers: editorHeaders },
      );

      // Editor cannot delete it -> 403
      await expect(
        deleteAdminService(draftSvc.id, { headers: editorHeaders }),
      ).rejects.toMatchObject({ status: 403, code: "FORBIDDEN_ROLE" } satisfies Partial<AuthError>);

      // Admin deletes it cleanly
      await deleteAdminService(draftSvc.id, { headers: adminHeaders });
    });

    it("restricts turning on showValuePublicly strictly to admin on both create and update", async () => {
      const slug = `value-guard-proj-${runId}`;
      const baseProject = {
        slug,
        referenceCode: "REF-100",
        titleAr: "مشروع اختبار القيمة",
        titleEn: "Value Guard Test Project",
        summaryAr: "ملخص",
        summaryEn: "Summary",
        descriptionAr: "",
        descriptionEn: "",
        serviceId: null,
        clientEntityId: null,
        governorateAr: "محافظة ظفار",
        governorateEn: "Dhofar",
        wilayatAr: "صلالة",
        wilayatEn: "Salalah",
        status: "completed" as const,
        progressPct: 100,
        contractValueOmr: "12500.500",
        showValuePublicly: true,
        startDate: null,
        completionDate: null,
        year: 2025,
        isFeatured: false,
        publicationStatus: "draft" as const,
        isPlaceholder: false,
        sortOrder: 0,
      };

      // 1. Editor CANNOT create a project with showValuePublicly = true
      await expect(
        createAdminProject(baseProject, { headers: editorHeaders }),
      ).rejects.toMatchObject({ status: 403, code: "FORBIDDEN_ROLE" } satisfies Partial<AuthError>);

      // 2. Editor CAN create with showValuePublicly = false
      const created = await createAdminProject(
        { ...baseProject, showValuePublicly: false },
        { headers: editorHeaders },
      );

      try {
        // 3. Editor CANNOT flip showValuePublicly from false -> true
        await expect(
          updateAdminProject(
            created.id,
            { ...baseProject, showValuePublicly: true },
            { headers: editorHeaders },
          ),
        ).rejects.toMatchObject({
          status: 403,
          code: "FORBIDDEN_ROLE",
        } satisfies Partial<AuthError>);

        // 4. Admin CAN enable showValuePublicly = true, clear progressPct to null, and publish
        const published = await updateAdminProject(
          created.id,
          {
            ...baseProject,
            status: "ongoing",
            progressPct: null,
            completionDate: null,
            showValuePublicly: true,
            publicationStatus: "published",
          },
          { headers: adminHeaders },
        );
        expect(published.showValuePublicly).toBe(true);
        expect(published.progressPct).toBeNull();
        expect(published.completionDate).toBeNull();
        expect(published.publicationStatus).toBe("published");

        // Public DAL now returns the published project
        const pubProj = await getPublicProjectBySlug(slug);
        expect(pubProj?.slug).toBe(slug);
      } finally {
        await deleteAdminProject(created.id, { headers: adminHeaders });
      }
    });

    it("hides published gallery items linked to a draft or private project from public queries", async () => {
      const pubMedia = await createTestMedia("public");
      const slug = `draft-linked-proj-${runId}`;

      const draftProject = await createAdminProject(
        {
          slug,
          referenceCode: null,
          titleAr: "مشروع مسودة للمعرض",
          titleEn: "Draft Project for Gallery",
          summaryAr: "",
          summaryEn: "",
          descriptionAr: "",
          descriptionEn: "",
          serviceId: null,
          clientEntityId: null,
          governorateAr: "محافظة ظفار",
          governorateEn: "Dhofar",
          wilayatAr: null,
          wilayatEn: null,
          status: "ongoing",
          progressPct: 40,
          contractValueOmr: null,
          showValuePublicly: false,
          startDate: null,
          completionDate: null,
          year: 2025,
          isFeatured: false,
          publicationStatus: "draft",
          isPlaceholder: false,
          sortOrder: 0,
        },
        { headers: adminHeaders },
      );

      const galleryItem = await createAdminGalleryItem(
        {
          mediaId: pubMedia.id,
          projectId: draftProject.id,
          category: "construction",
          titleAr: "صورة لمشروع مسودة",
          titleEn: "Photo for Draft Project",
          captionAr: "",
          captionEn: "",
          sortOrder: 0,
          publicationStatus: "published",
          isPlaceholder: false,
        },
        { headers: adminHeaders },
      );

      try {
        // Gallery item is published, but linked project is DRAFT -> MUST NOT appear publicly
        const publicWhileDraft = await getPublicGalleryItems();
        expect(publicWhileDraft.some((g) => g.id === galleryItem.id)).toBe(false);

        // Change project to PRIVATE -> STILL must not appear publicly
        await updateAdminProject(
          draftProject.id,
          {
            slug,
            referenceCode: null,
            titleAr: "مشروع خاص للمعرض",
            titleEn: "Private Project for Gallery",
            summaryAr: "",
            summaryEn: "",
            descriptionAr: "",
            descriptionEn: "",
            serviceId: null,
            clientEntityId: null,
            governorateAr: "محافظة ظفار",
            governorateEn: "Dhofar",
            wilayatAr: null,
            wilayatEn: null,
            status: "ongoing",
            progressPct: 40,
            contractValueOmr: null,
            showValuePublicly: false,
            startDate: null,
            completionDate: null,
            year: 2025,
            isFeatured: false,
            publicationStatus: "private",
            isPlaceholder: false,
            sortOrder: 0,
          },
          { headers: adminHeaders },
        );
        const publicWhilePrivate = await getPublicGalleryItems();
        expect(publicWhilePrivate.some((g) => g.id === galleryItem.id)).toBe(false);

        // Publish project -> gallery item now appears publicly!
        await updateAdminProject(
          draftProject.id,
          {
            slug,
            referenceCode: null,
            titleAr: "مشروع منشور للمعرض",
            titleEn: "Published Project for Gallery",
            summaryAr: "",
            summaryEn: "",
            descriptionAr: "",
            descriptionEn: "",
            serviceId: null,
            clientEntityId: null,
            governorateAr: "محافظة ظفار",
            governorateEn: "Dhofar",
            wilayatAr: null,
            wilayatEn: null,
            status: "ongoing",
            progressPct: 40,
            contractValueOmr: null,
            showValuePublicly: false,
            startDate: null,
            completionDate: null,
            year: 2025,
            isFeatured: false,
            publicationStatus: "published",
            isPlaceholder: false,
            sortOrder: 0,
          },
          { headers: adminHeaders },
        );
        const publicAfterPublish = await getPublicGalleryItems();
        expect(publicAfterPublish.some((g) => g.id === galleryItem.id)).toBe(true);
      } finally {
        await deleteAdminGalleryItem(galleryItem.id, { headers: adminHeaders });
        await deleteAdminProject(draftProject.id, { headers: adminHeaders });
      }
    });

    it("blocks attaching private media, blocks making public-referenced media private, and blocks deleting referenced cover/single images", async () => {
      const privateAsset = await createTestMedia("private");
      const serviceCoverAsset = await createTestMedia("public");
      const clientLogoAsset = await createTestMedia("public");
      const projectCoverAsset = await createTestMedia("public");
      const awardMediaAsset = await createTestMedia("public");

      // 1. Reject attaching private media to Service cover, Client logo, Award media, Project gallery, and Gallery item
      await expect(
        createAdminService(
          {
            slug: `priv-svc-${runId}`,
            pillarCode: "construction",
            titleAr: "خدمة",
            titleEn: "Service",
            summaryAr: "ملخص",
            summaryEn: "Summary",
            descriptionAr: "",
            descriptionEn: "",
            capabilitiesAr: [],
            capabilitiesEn: [],
            iconKey: null,
            coverMediaId: privateAsset.id,
            sortOrder: 0,
            isFeatured: false,
            publicationStatus: "draft",
            isPlaceholder: false,
          },
          { headers: adminHeaders },
        ),
      ).rejects.toBeInstanceOf(MediaStateError);

      await expect(
        createAdminClient(
          {
            slug: `priv-client-${runId}`,
            nameAr: "عميل",
            nameEn: "Client",
            sector: "government",
            governorateAr: null,
            governorateEn: null,
            logoMediaId: privateAsset.id,
            sortOrder: 0,
            publicationStatus: "draft",
            isPlaceholder: false,
          },
          { headers: adminHeaders },
        ),
      ).rejects.toBeInstanceOf(MediaStateError);

      await expect(
        createAdminAward(
          {
            slug: `priv-award-${runId}`,
            category: "award",
            titleAr: "جائزة",
            titleEn: "Award",
            issuerAr: "جهة",
            issuerEn: "Issuer",
            summaryAr: "",
            summaryEn: "",
            awardYear: 2025,
            clientEntityId: null,
            mediaId: privateAsset.id,
            sortOrder: 0,
            publicationStatus: "draft",
            isPlaceholder: false,
          },
          { headers: adminHeaders },
        ),
      ).rejects.toBeInstanceOf(MediaStateError);

      await expect(
        createAdminGalleryItem(
          {
            mediaId: privateAsset.id,
            projectId: null,
            category: "general",
            titleAr: "صورة",
            titleEn: "Photo",
            captionAr: "",
            captionEn: "",
            sortOrder: 0,
            publicationStatus: "draft",
            isPlaceholder: false,
          },
          { headers: adminHeaders },
        ),
      ).rejects.toBeInstanceOf(MediaStateError);

      // 2. Create published records referencing public cover/logo/project_media/award media
      const svc = await createAdminService(
        {
          slug: `pub-svc-${runId}`,
          pillarCode: "construction",
          titleAr: "خدمة منشورة",
          titleEn: "Published Service",
          summaryAr: "ملخص",
          summaryEn: "Summary",
          descriptionAr: "",
          descriptionEn: "",
          capabilitiesAr: [],
          capabilitiesEn: [],
          iconKey: null,
          coverMediaId: serviceCoverAsset.id,
          sortOrder: 0,
          isFeatured: true,
          publicationStatus: "published",
          isPlaceholder: false,
        },
        { headers: adminHeaders },
      );

      const client = await createAdminClient(
        {
          slug: `pub-client-${runId}`,
          nameAr: "عميل منشور",
          nameEn: "Published Client",
          sector: "government",
          governorateAr: null,
          governorateEn: null,
          logoMediaId: clientLogoAsset.id,
          sortOrder: 0,
          publicationStatus: "published",
          isPlaceholder: false,
        },
        { headers: adminHeaders },
      );

      const project = await createAdminProject(
        {
          slug: `pub-proj-${runId}`,
          referenceCode: null,
          titleAr: "مشروع بغلاف",
          titleEn: "Project With Cover",
          summaryAr: "",
          summaryEn: "",
          descriptionAr: "",
          descriptionEn: "",
          serviceId: svc.id,
          clientEntityId: client.id,
          governorateAr: "ظفار",
          governorateEn: "Dhofar",
          wilayatAr: null,
          wilayatEn: null,
          status: "completed",
          progressPct: 100,
          contractValueOmr: null,
          showValuePublicly: false,
          startDate: null,
          completionDate: null,
          year: 2025,
          isFeatured: false,
          publicationStatus: "published",
          isPlaceholder: false,
          sortOrder: 0,
          mediaItems: [
            {
              mediaId: projectCoverAsset.id,
              captionAr: "غلاف",
              captionEn: "Cover",
              isCover: true,
              sortOrder: 0,
            },
          ],
        },
        { headers: adminHeaders },
      );

      const award = await createAdminAward(
        {
          slug: `pub-award-${runId}`,
          category: "award",
          titleAr: "جائزة منشورة",
          titleEn: "Published Award",
          issuerAr: "جهة",
          issuerEn: "Issuer",
          summaryAr: "",
          summaryEn: "",
          awardYear: 2025,
          clientEntityId: client.id,
          mediaId: awardMediaAsset.id,
          sortOrder: 0,
          publicationStatus: "published",
          isPlaceholder: false,
        },
        { headers: adminHeaders },
      );

      try {
        // Every one of those 4 public media assets MUST be blocked from turning private AND from deletion!
        for (const [assetId, expectedTable] of [
          [serviceCoverAsset.id, "services"],
          [clientLogoAsset.id, "client_entities"],
          [projectCoverAsset.id, "project_media"],
          [awardMediaAsset.id, "awards"],
        ] as const) {
          await expect(
            makeMediaPrivate({ id: assetId, headers: adminHeaders }),
          ).rejects.toMatchObject({
            name: "MediaVisibilityConflictError",
            status: 409,
            code: "MEDIA_USED_BY_PUBLIC_RECORD",
            references: [expectedTable],
          } satisfies Partial<MediaVisibilityConflictError>);

          await expect(
            deleteMediaAsset({ id: assetId, headers: adminHeaders }),
          ).rejects.toMatchObject({
            name: "MediaInUseError",
            status: 409,
            code: "MEDIA_IN_USE",
            references: [expectedTable],
          } satisfies Partial<MediaInUseError>);
        }

        // Unpublish the service (draft) -> serviceCoverAsset can now be changed to private,
        // but STILL cannot be deleted while referenced by the draft service!
        await updateAdminService(
          svc.id,
          {
            slug: `pub-svc-${runId}`,
            pillarCode: "construction",
            titleAr: "خدمة مسودة",
            titleEn: "Draft Service",
            summaryAr: "ملخص",
            summaryEn: "Summary",
            descriptionAr: "",
            descriptionEn: "",
            capabilitiesAr: [],
            capabilitiesEn: [],
            iconKey: null,
            coverMediaId: serviceCoverAsset.id,
            sortOrder: 0,
            isFeatured: false,
            publicationStatus: "draft",
            isPlaceholder: false,
          },
          { headers: adminHeaders },
        );

        const movedToPrivate = await makeMediaPrivate({
          id: serviceCoverAsset.id,
          headers: adminHeaders,
        });
        expect(movedToPrivate.bucketVisibility).toBe("private");
        expect(movedToPrivate.publicUrl).toBeNull();

        await expect(
          deleteMediaAsset({ id: serviceCoverAsset.id, headers: adminHeaders }),
        ).rejects.toBeInstanceOf(MediaInUseError);

        // Editor denied delete across all entities
        await expect(
          deleteAdminClient(client.id, { headers: editorHeaders }),
        ).rejects.toMatchObject({
          status: 403,
          code: "FORBIDDEN_ROLE",
        } satisfies Partial<AuthError>);
        await expect(deleteAdminAward(award.id, { headers: editorHeaders })).rejects.toMatchObject({
          status: 403,
          code: "FORBIDDEN_ROLE",
        } satisfies Partial<AuthError>);
      } finally {
        await deleteAdminAward(award.id, { headers: adminHeaders });
        await deleteAdminProject(project.id, { headers: adminHeaders });
        await deleteAdminClient(client.id, { headers: adminHeaders });
        await deleteAdminService(svc.id, { headers: adminHeaders });
      }
    });
  },
);
