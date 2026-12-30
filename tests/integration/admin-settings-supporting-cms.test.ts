import crypto from "node:crypto";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { eq, inArray } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { OrgChart } from "@/components/about/org-chart";
import { db } from "@/db";
import { account, rateLimit, session, user } from "@/db/schema/auth";
import {
  contentBlocks,
  equipmentFleet,
  newsPosts,
  orgNodes,
  timelineMilestones,
} from "@/db/schema/cms";
import { mediaAssets, siteSettings } from "@/db/schema/media";
import { auditLogs } from "@/db/schema/ops";
import { runSeed } from "@/db/seed";
import { MediaStateError } from "@/lib/admin/media-service";
import {
  getAdminSiteSettings,
  switchAdminTheme,
  updateAdminSiteSettings,
} from "@/lib/admin/settings-service";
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
  updateAdminOrgNode,
} from "@/lib/admin/supporting-cms-service";
import { auth } from "@/lib/auth";
import { AuthError } from "@/lib/auth-guard";
import {
  getPublicContentBlockByKey,
  getPublicNewsPostBySlug,
  getPublicNewsPosts,
  getPublicOrgNodes,
  getPublicPublishedSlugs,
  getPublicSiteSettings,
} from "@/lib/queries/public";
import { getPublicShellSettings } from "@/lib/queries/shell";
import { deleteStorageObject, putStorageObject } from "@/lib/storage/r2";
import {
  kpiOverridesSchema,
  placeholderFieldsSchema,
  siteSettingsInputSchema,
  socialLinksSchema,
} from "@/lib/validation/admin-cms";

const hasDatabase = Boolean(process.env.DATABASE_URL);
const runId = crypto.randomBytes(5).toString("hex");
const createdUserIds: string[] = [];
const createdMediaIds: string[] = [];
const createdContentIds: string[] = [];
const createdTimelineIds: string[] = [];
const createdOrgIds: string[] = [];
const createdFleetIds: string[] = [];
const createdNewsIds: string[] = [];

async function createStaffUser(params: {
  email: string;
  password: string;
  role: "admin" | "editor";
}) {
  const userId = crypto.randomUUID();
  const passwordHash = await hashPassword(params.password);
  await db.insert(user).values({
    id: userId,
    name: `Step44 Test ${params.role}`,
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
  const { publicUrl } = await putStorageObject({
    visibility,
    storageKey,
    contentType,
    body,
  });
  const [row] = await db
    .insert(mediaAssets)
    .values({
      storageKey,
      bucketVisibility: visibility,
      publicUrl: visibility === "public" ? publicUrl : null,
      mimeType: contentType,
      sizeBytes: body.byteLength,
      altAr: "اختبار",
      altEn: "Test",
      sourceOrigin: visibility === "public" ? "company" : "document",
    })
    .returning();
  createdMediaIds.push(row!.id);
  return row!;
}

describe.skipIf(!hasDatabase)("Step 4.4 — Settings, Theme Switcher & Supporting CMS CRUD", () => {
  let adminHeaders: Headers;
  let editorHeaders: Headers;
  let originalSettings: typeof siteSettings.$inferSelect;
  let publicMediaId: string;
  let privateMediaId: string;

  beforeAll(async () => {
    await runSeed(process.env.DATABASE_URL!);

    const adminEmail = `step44-admin-${runId}@altalluq.test`;
    const editorEmail = `step44-editor-${runId}@altalluq.test`;
    const password = "TestPassword!2026#Strong";

    const adminId = await createStaffUser({ email: adminEmail, password, role: "admin" });
    await createStaffUser({ email: editorEmail, password, role: "editor" });

    const adminCookie = await signInCookie(adminEmail, password);
    const editorCookie = await signInCookie(editorEmail, password);
    await db.update(user).set({ twoFactorEnabled: true }).where(eq(user.id, adminId));

    adminHeaders = new Headers({ cookie: adminCookie });
    editorHeaders = new Headers({ cookie: editorCookie });

    const [settingsRow] = await db.select().from(siteSettings).where(eq(siteSettings.id, 1));
    originalSettings = settingsRow!;

    const pub = await createTestMedia("public");
    const priv = await createTestMedia("private");
    publicMediaId = pub.id;
    privateMediaId = priv.id;
  });

  afterAll(async () => {
    // Restore original site_settings so subsequent E2E tests see clean seeded state
    if (originalSettings) {
      await db
        .update(siteSettings)
        .set({
          activeTheme: originalSettings.activeTheme,
          companyNameAr: originalSettings.companyNameAr,
          companyNameEn: originalSettings.companyNameEn,
          crNumber: originalSettings.crNumber,
          vatNumber: originalSettings.vatNumber,
          foundedYear: originalSettings.foundedYear,
          addressAr: originalSettings.addressAr,
          addressEn: originalSettings.addressEn,
          poBox: originalSettings.poBox,
          postalCode: originalSettings.postalCode,
          phone: originalSettings.phone,
          whatsapp: originalSettings.whatsapp,
          fax: originalSettings.fax,
          email: originalSettings.email,
          workingHoursAr: originalSettings.workingHoursAr,
          workingHoursEn: originalSettings.workingHoursEn,
          googleMapsUrl: originalSettings.googleMapsUrl,
          mapLat: originalSettings.mapLat,
          mapLng: originalSettings.mapLng,
          socialLinks: originalSettings.socialLinks,
          kpiOverrides: originalSettings.kpiOverrides,
          numeralStyle: originalSettings.numeralStyle,
          heroTitleAr: originalSettings.heroTitleAr,
          heroTitleEn: originalSettings.heroTitleEn,
          heroSubtitleAr: originalSettings.heroSubtitleAr,
          heroSubtitleEn: originalSettings.heroSubtitleEn,
          logoMediaId: originalSettings.logoMediaId,
          ogImageMediaId: originalSettings.ogImageMediaId,
          profilePdfMediaId: originalSettings.profilePdfMediaId,
          showRoyalTribute: originalSettings.showRoyalTribute,
          showNewsSection: originalSettings.showNewsSection,
          showFleetSection: originalSettings.showFleetSection,
          showGallerySection: originalSettings.showGallerySection,
          showProjectValues: originalSettings.showProjectValues,
          showAdminNavLink: originalSettings.showAdminNavLink,
          placeholderFields: originalSettings.placeholderFields,
          updatedAt: new Date(),
        })
        .where(eq(siteSettings.id, 1));
    }

    if (createdNewsIds.length > 0) {
      await db.delete(newsPosts).where(inArray(newsPosts.id, createdNewsIds));
    }
    if (createdFleetIds.length > 0) {
      await db.delete(equipmentFleet).where(inArray(equipmentFleet.id, createdFleetIds));
    }
    if (createdOrgIds.length > 0) {
      await db.delete(orgNodes).where(inArray(orgNodes.id, createdOrgIds));
    }
    if (createdTimelineIds.length > 0) {
      await db.delete(timelineMilestones).where(inArray(timelineMilestones.id, createdTimelineIds));
    }
    if (createdContentIds.length > 0) {
      await db.delete(contentBlocks).where(inArray(contentBlocks.id, createdContentIds));
    }
    if (createdMediaIds.length > 0) {
      const rows = await db
        .select()
        .from(mediaAssets)
        .where(inArray(mediaAssets.id, createdMediaIds));
      await db.delete(mediaAssets).where(inArray(mediaAssets.id, createdMediaIds));
      for (const m of rows) {
        await deleteStorageObject({
          visibility: m.bucketVisibility as "public" | "private",
          storageKey: m.storageKey,
        }).catch(() => {});
      }
    }
    if (createdUserIds.length > 0) {
      await db.delete(auditLogs).where(inArray(auditLogs.userId, createdUserIds));
      await db.delete(session).where(inArray(session.userId, createdUserIds));
      await db.delete(account).where(inArray(account.userId, createdUserIds));
      await db.delete(user).where(inArray(user.id, createdUserIds));
    }
    await db.delete(rateLimit);
  });

  // -------------------------------------------------------------------
  // 1. Site Settings & 1-Click Theme Switcher + RBAC
  // -------------------------------------------------------------------
  it("allows admin 1-click theme switching, writes theme_change audit log, and blocks editor with 403", async () => {
    // Editor can read settings
    const editorView = await getAdminSiteSettings({ headers: editorHeaders });
    expect(editorView.id).toBe(1);

    // Editor cannot switch theme or update settings
    await expect(switchAdminTheme("design-2", { headers: editorHeaders })).rejects.toMatchObject({
      status: 403,
    });
    await expect(
      updateAdminSiteSettings(
        {
          activeTheme: "design-2",
          companyNameAr: originalSettings.companyNameAr,
          companyNameEn: originalSettings.companyNameEn,
          crNumber: originalSettings.crNumber,
          foundedYear: originalSettings.foundedYear,
          addressAr: originalSettings.addressAr,
          addressEn: originalSettings.addressEn,
          phone: originalSettings.phone,
          email: originalSettings.email,
          heroTitleAr: originalSettings.heroTitleAr,
          heroTitleEn: originalSettings.heroTitleEn,
        },
        { headers: editorHeaders },
      ),
    ).rejects.toBeInstanceOf(AuthError);

    // Unauthenticated gets 401
    await expect(getAdminSiteSettings({ headers: new Headers() })).rejects.toMatchObject({
      status: 401,
    });

    // Admin switches theme to design-3
    const updated = await switchAdminTheme("design-3", { headers: adminHeaders });
    expect(updated.activeTheme).toBe("design-3");

    const publicSettings = await getPublicSiteSettings();
    expect(publicSettings.activeTheme).toBe("design-3");

    const [auditRow] = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.action, "theme_change"))
      .limit(1);
    expect(auditRow).toBeDefined();
  });

  // -------------------------------------------------------------------
  // 2. Addition #1 — URL fields accept ONLY https:// (reject javascript:, data:, http:)
  // -------------------------------------------------------------------
  it("accepts https:// URLs and rejects javascript:, data:, and http:// in Google Maps and social links", async () => {
    const baseSettings = {
      activeTheme: "design-1" as const,
      companyNameAr: originalSettings.companyNameAr,
      companyNameEn: originalSettings.companyNameEn,
      crNumber: originalSettings.crNumber,
      foundedYear: originalSettings.foundedYear,
      addressAr: originalSettings.addressAr,
      addressEn: originalSettings.addressEn,
      phone: originalSettings.phone,
      email: originalSettings.email,
      heroTitleAr: originalSettings.heroTitleAr,
      heroTitleEn: originalSettings.heroTitleEn,
    };

    for (const badUrl of [
      "javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "http://maps.google.com/?q=17.02,54.09",
      "vbscript:msgbox(1)",
    ]) {
      expect(() =>
        siteSettingsInputSchema.parse({ ...baseSettings, googleMapsUrl: badUrl }),
      ).toThrow(ZodError);
      expect(() => socialLinksSchema.parse({ instagram: badUrl })).toThrow(ZodError);
      expect(() => socialLinksSchema.parse({ linkedin: badUrl })).toThrow(ZodError);
      expect(() => socialLinksSchema.parse({ x: badUrl })).toThrow(ZodError);
    }

    // Valid https URLs succeed
    const ok = await updateAdminSiteSettings(
      {
        ...baseSettings,
        googleMapsUrl: "https://maps.google.com/?q=17.02260,54.09309",
        socialLinks: {
          instagram: "https://instagram.com/altalluq",
          linkedin: "https://linkedin.com/company/altalluq",
          x: "https://x.com/altalluq",
        },
      },
      { headers: adminHeaders },
    );
    expect(ok.googleMapsUrl).toBe("https://maps.google.com/?q=17.02260,54.09309");
    expect(ok.socialLinks).toEqual({
      instagram: "https://instagram.com/altalluq",
      linkedin: "https://linkedin.com/company/altalluq",
      x: "https://x.com/altalluq",
    });

    // Defense-in-depth: public DAL strips any dirty non-https URLs in DB
    await db
      .update(siteSettings)
      .set({
        googleMapsUrl: "javascript:alert(1)",
        socialLinks: { instagram: "data:text/html,evil", x: "https://x.com/safe" },
      })
      .where(eq(siteSettings.id, 1));
    const pubSettings = await getPublicSiteSettings();
    expect(pubSettings.googleMapsUrl).toBeNull();
    expect(pubSettings.socialLinks).toEqual({ x: "https://x.com/safe" });
  });

  // -------------------------------------------------------------------
  // 3. Addition #3 — Strict schemas reject unknown keys in kpiOverrides, socialLinks, placeholderFields
  // -------------------------------------------------------------------
  it("rejects unknown keys in kpiOverrides, socialLinks, and placeholderFields", () => {
    expect(() => kpiOverridesSchema.parse({ yearsInBusiness: 26, unknownMetric: 999 })).toThrow(
      ZodError,
    );
    expect(() =>
      socialLinksSchema.parse({
        instagram: "https://instagram.com/a",
        tiktok: "https://tiktok.com/@a",
      }),
    ).toThrow(ZodError);
    expect(() => placeholderFieldsSchema.parse(["whatsapp", "bogus_unknown_field"])).toThrow(
      ZodError,
    );

    // Valid known keys pass
    expect(kpiOverridesSchema.parse({ yearsInBusiness: 26 })).toEqual({ yearsInBusiness: 26 });
    expect(placeholderFieldsSchema.parse(["whatsapp", "whatsapp", "social_links"])).toEqual([
      "whatsapp",
      "social_links",
    ]);
  });

  // -------------------------------------------------------------------
  // 4. Private media rejection on site_settings, content_blocks, news_posts
  // -------------------------------------------------------------------
  it("rejects private media IDs on site_settings, content_blocks, and news_posts", async () => {
    const baseSettings = {
      activeTheme: "design-1" as const,
      companyNameAr: originalSettings.companyNameAr,
      companyNameEn: originalSettings.companyNameEn,
      crNumber: originalSettings.crNumber,
      foundedYear: originalSettings.foundedYear,
      addressAr: originalSettings.addressAr,
      addressEn: originalSettings.addressEn,
      phone: originalSettings.phone,
      email: originalSettings.email,
      heroTitleAr: originalSettings.heroTitleAr,
      heroTitleEn: originalSettings.heroTitleEn,
    };

    await expect(
      updateAdminSiteSettings(
        { ...baseSettings, profilePdfMediaId: privateMediaId },
        { headers: adminHeaders },
      ),
    ).rejects.toBeInstanceOf(MediaStateError);

    await expect(
      createAdminContentBlock(
        {
          sectionKey: `priv-media-${runId}`,
          groupName: "about",
          titleAr: "عنوان",
          titleEn: "Title",
          bodyAr: "نص",
          bodyEn: "Body",
          mediaId: privateMediaId,
          sortOrder: 1,
          publicationStatus: "draft",
          isPlaceholder: false,
        },
        { headers: adminHeaders },
      ),
    ).rejects.toBeInstanceOf(MediaStateError);

    await expect(
      createAdminNewsPost(
        {
          slug: `priv-news-${runId}`,
          titleAr: "خبر",
          titleEn: "News",
          excerptAr: "",
          excerptEn: "",
          bodyAr: "نص الخبر",
          bodyEn: "News body",
          coverMediaId: privateMediaId,
          publicationStatus: "draft",
          isPlaceholder: false,
        },
        { headers: adminHeaders },
      ),
    ).rejects.toBeInstanceOf(MediaStateError);
  });

  // -------------------------------------------------------------------
  // 5. Addition #2 — Plain text rendering (never raw HTML) + Strict Publish Guard
  // -------------------------------------------------------------------
  it("enforces Strict Publish Translation Guard and stores/renders content & news as plain text (never raw HTML)", async () => {
    // Incomplete bilingual content block cannot be published
    await expect(
      createAdminContentBlock(
        {
          sectionKey: `incomplete-${runId}`,
          groupName: "about",
          titleAr: "عنوان فقط",
          titleEn: "",
          bodyAr: "نص فقط",
          bodyEn: "",
          mediaId: null,
          sortOrder: 1,
          publicationStatus: "published",
          isPlaceholder: false,
        },
        { headers: adminHeaders },
      ),
    ).rejects.toBeInstanceOf(ZodError);

    const xssPayload = `<script>alert("xss")</script><img src=x onerror=alert(1)>`;
    const block = await createAdminContentBlock(
      {
        sectionKey: `plain-text-${runId}`,
        groupName: "about",
        titleAr: "عنوان آمن",
        titleEn: "Safe Plain Title",
        bodyAr: xssPayload,
        bodyEn: xssPayload,
        mediaId: publicMediaId,
        sortOrder: 99,
        publicationStatus: "published",
        isPlaceholder: false,
      },
      { headers: adminHeaders },
    );
    createdContentIds.push(block.id);

    const publicBlock = await getPublicContentBlockByKey(block.sectionKey);
    expect(publicBlock?.bodyEn).toBe(xssPayload);

    // Rendering via React text node escapes all HTML tags cleanly
    const renderedHtml = renderToStaticMarkup(createElement("p", null, publicBlock!.bodyEn));
    expect(renderedHtml).not.toContain("<script>");
    expect(renderedHtml).toContain("&lt;script&gt;");
  });

  // -------------------------------------------------------------------
  // 6. Addition #4 — Future publishedAt news stays hidden until that date, despite caching
  // -------------------------------------------------------------------
  it("hides future-scheduled published news until publishedAt and reveals it once that time arrives", async () => {
    const futureDate = new Date(Date.now() + 2 * 60 * 60 * 1000); // +2 hours
    const futureSlug = `future-news-${runId}`;

    const futurePost = await createAdminNewsPost(
      {
        slug: futureSlug,
        titleAr: "خبر مستقبلي",
        titleEn: "Future Scheduled News",
        excerptAr: "مقتطف",
        excerptEn: "Excerpt",
        bodyAr: "محتوى الخبر المستقبلي",
        bodyEn: "Future news body <script>alert(1)</script>",
        coverMediaId: publicMediaId,
        publishedAt: futureDate.toISOString(),
        publicationStatus: "published",
        isPlaceholder: false,
      },
      { headers: adminHeaders },
    );
    createdNewsIds.push(futurePost.id);

    // At current time: MUST be hidden from list, detail, and sitemap slugs
    const nowList = await getPublicNewsPosts();
    expect(nowList.some((p) => p.slug === futureSlug)).toBe(false);

    const nowDetail = await getPublicNewsPostBySlug(futureSlug);
    expect(nowDetail).toBeNull();

    const slugs = await getPublicPublishedSlugs();
    expect(slugs.news).not.toContain(futureSlug);

    // Even if showNewsSection flag is enabled, future-only news MUST NOT activate public News nav
    await db.update(siteSettings).set({ showNewsSection: true }).where(eq(siteSettings.id, 1));
    const shellNow = await getPublicShellSettings();
    if (nowList.length === 0) {
      expect(shellNow.showNewsSection).toBe(false);
    }
    await db
      .update(siteSettings)
      .set({ showNewsSection: originalSettings.showNewsSection })
      .where(eq(siteSettings.id, 1));

    // At futureDate + 1 minute: MUST become visible without any DB mutation
    const afterSchedule = new Date(futureDate.getTime() + 60_000);
    const laterList = await getPublicNewsPosts(undefined, afterSchedule);
    expect(laterList.some((p) => p.slug === futureSlug)).toBe(true);

    const laterDetail = await getPublicNewsPostBySlug(futureSlug, afterSchedule);
    expect(laterDetail?.slug).toBe(futureSlug);

    // Verify plain text rendering of news body escapes script tag
    const renderedNewsHtml = renderToStaticMarkup(createElement("div", null, laterDetail!.bodyEn));
    expect(renderedNewsHtml).not.toContain("<script>");
    expect(renderedNewsHtml).toContain("&lt;script&gt;");
  });

  // -------------------------------------------------------------------
  // 7. Addition #5 — Published org node under a draft parent must not break or leak public chart
  // -------------------------------------------------------------------
  it("promotes published org node under a draft parent without breaking or leaking the draft parent, and blocks cycles", async () => {
    const draftParent = await createAdminOrgNode(
      {
        parentId: null,
        titleAr: "قسم مسودة سري",
        titleEn: "Secret Draft Parent Dept",
        departmentAr: null,
        departmentEn: null,
        sortOrder: 90,
        publicationStatus: "draft",
        isPlaceholder: false,
      },
      { headers: adminHeaders },
    );
    createdOrgIds.push(draftParent.id);

    const publishedChild = await createAdminOrgNode(
      {
        parentId: draftParent.id,
        titleAr: "فريق عام منشور",
        titleEn: "Public Published Child Team",
        departmentAr: "العمليات",
        departmentEn: "Operations",
        sortOrder: 91,
        publicationStatus: "published",
        isPlaceholder: false,
      },
      { headers: adminHeaders },
    );
    createdOrgIds.push(publishedChild.id);

    // Self-parenting & ancestor cycles must be rejected
    await expect(
      updateAdminOrgNode(
        draftParent.id,
        {
          parentId: draftParent.id,
          titleAr: draftParent.titleAr,
          titleEn: draftParent.titleEn,
          departmentAr: null,
          departmentEn: null,
          sortOrder: 90,
          publicationStatus: "draft",
          isPlaceholder: false,
        },
        { headers: adminHeaders },
      ),
    ).rejects.toBeInstanceOf(CmsValidationError);

    await expect(
      updateAdminOrgNode(
        draftParent.id,
        {
          parentId: publishedChild.id,
          titleAr: draftParent.titleAr,
          titleEn: draftParent.titleEn,
          departmentAr: null,
          departmentEn: null,
          sortOrder: 90,
          publicationStatus: "draft",
          isPlaceholder: false,
        },
        { headers: adminHeaders },
      ),
    ).rejects.toMatchObject({ code: "ORG_CYCLE" });

    // Public query MUST NOT include draftParent and MUST sanitize child.parentId to null
    const publicNodes = await getPublicOrgNodes();
    expect(publicNodes.some((n) => n.id === draftParent.id)).toBe(false);
    const pubChild = publicNodes.find((n) => n.id === publishedChild.id);
    expect(pubChild).toBeDefined();
    expect(pubChild!.parentId).toBeNull();

    // Public OrgChart renders publishedChild cleanly and never leaks draftParent
    const chartHtml = renderToStaticMarkup(
      createElement(OrgChart, { nodes: publicNodes, locale: "en" }),
    );
    expect(chartHtml).toContain("Public Published Child Team");
    expect(chartHtml).not.toContain("Secret Draft Parent Dept");
    expect(chartHtml).not.toContain(draftParent.id);
  });

  // -------------------------------------------------------------------
  // 8. Editor 403 on DELETE for all supporting CMS tables
  // -------------------------------------------------------------------
  it("blocks editor from permanently deleting supporting CMS records (403)", async () => {
    const milestone = await createAdminTimelineMilestone(
      {
        year: 2026,
        titleAr: "محطة اختبار",
        titleEn: "Test Milestone",
        descriptionAr: "وصف",
        descriptionEn: "Desc",
        sortOrder: 99,
        publicationStatus: "published",
        isPlaceholder: false,
      },
      { headers: editorHeaders },
    );
    createdTimelineIds.push(milestone.id);

    const fleet = await createAdminFleetItem(
      {
        nameAr: "رافعة اختبار",
        nameEn: "Test Crane",
        categoryAr: "معدات",
        categoryEn: "Equipment",
        capacitySpecAr: "20 طن",
        capacitySpecEn: "20 Ton",
        modelYear: 2024,
        ownership: "owned",
        quantity: 2,
        sortOrder: 99,
        publicationStatus: "published",
        isPlaceholder: false,
      },
      { headers: editorHeaders },
    );
    createdFleetIds.push(fleet.id);

    await expect(
      deleteAdminTimelineMilestone(milestone.id, { headers: editorHeaders }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(deleteAdminFleetItem(fleet.id, { headers: editorHeaders })).rejects.toMatchObject({
      status: 403,
    });
    await expect(
      deleteAdminContentBlock(createdContentIds[0]!, { headers: editorHeaders }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      deleteAdminOrgNode(createdOrgIds[0]!, { headers: editorHeaders }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      deleteAdminNewsPost(createdNewsIds[0]!, { headers: editorHeaders }),
    ).rejects.toMatchObject({ status: 403 });
  });

  // -------------------------------------------------------------------
  // 9. Addition #6 — Seed must NOT overwrite or restore admin edits or deletions
  // -------------------------------------------------------------------
  it("preserves admin edits and deletions across site_settings, theme, content, timeline, org, fleet, and news when runSeed() is re-executed", async () => {
    // 1. Edit site_settings & switch theme to design-4
    await switchAdminTheme("design-4", { headers: adminHeaders });

    // 2. Edit a content block
    const blockToEdit = createdContentIds[0]!;
    await updateAdminContentBlock(
      blockToEdit,
      {
        sectionKey: `plain-text-${runId}`,
        groupName: "about",
        titleAr: "عنوان معدّل بواسطة الأدمن",
        titleEn: "Admin Edited Content Title",
        bodyAr: "نص معدّل",
        bodyEn: "Admin edited body",
        mediaId: publicMediaId,
        sortOrder: 99,
        publicationStatus: "published",
        isPlaceholder: false,
      },
      { headers: adminHeaders },
    );

    // 3. Edit a fleet item
    const fleetToEdit = createdFleetIds[0]!;
    await updateAdminFleetItem(
      fleetToEdit,
      {
        nameAr: "رافعة معدّلة",
        nameEn: "Admin Edited Crane",
        categoryAr: "معدات",
        categoryEn: "Equipment",
        capacitySpecAr: "30 طن",
        capacitySpecEn: "30 Ton",
        modelYear: 2025,
        ownership: "owned",
        quantity: 5,
        sortOrder: 99,
        publicationStatus: "published",
        isPlaceholder: false,
      },
      { headers: adminHeaders },
    );

    // 4. Delete a timeline milestone and an org node as admin
    const deletedTimelineId = createdTimelineIds.pop()!;
    await deleteAdminTimelineMilestone(deletedTimelineId, { headers: adminHeaders });

    const deletedOrgId = createdOrgIds.pop()!;
    await deleteAdminOrgNode(deletedOrgId, { headers: adminHeaders });

    // 5. Re-run seed — MUST be a strict no-op
    const seedResult = await runSeed(process.env.DATABASE_URL!);
    expect(seedResult).toEqual({ seeded: false });

    // 6. Verify all edits and deletions survived intact
    const [settingsAfter] = await db.select().from(siteSettings).where(eq(siteSettings.id, 1));
    expect(settingsAfter!.activeTheme).toBe("design-4");

    const [blockAfter] = await db
      .select()
      .from(contentBlocks)
      .where(eq(contentBlocks.id, blockToEdit));
    expect(blockAfter!.titleEn).toBe("Admin Edited Content Title");

    const [fleetAfter] = await db
      .select()
      .from(equipmentFleet)
      .where(eq(equipmentFleet.id, fleetToEdit));
    expect(fleetAfter!.nameEn).toBe("Admin Edited Crane");
    expect(fleetAfter!.quantity).toBe(5);

    const [deletedTimelineAfter] = await db
      .select()
      .from(timelineMilestones)
      .where(eq(timelineMilestones.id, deletedTimelineId));
    expect(deletedTimelineAfter).toBeUndefined();

    const [deletedOrgAfter] = await db.select().from(orgNodes).where(eq(orgNodes.id, deletedOrgId));
    expect(deletedOrgAfter).toBeUndefined();
  });
});
