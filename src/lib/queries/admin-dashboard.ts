import { db } from "@/db";
import { user } from "@/db/schema/auth";
import {
  awards,
  clientEntities,
  contentBlocks,
  equipmentFleet,
  galleryItems,
  newsPosts,
  orgNodes,
  projects,
  services,
  timelineMilestones,
} from "@/db/schema/cms";
import { siteSettings } from "@/db/schema/media";
import { inquiries } from "@/db/schema/ops";
import { requireAuth } from "@/lib/auth-guard";

export type PublicationStatusCounts = {
  published: number;
  draft: number;
  private: number;
  total: number;
};

export type CmsEntityKey =
  | "projects"
  | "services"
  | "awards"
  | "clients"
  | "gallery"
  | "content"
  | "timeline"
  | "orgNodes"
  | "fleet"
  | "news";

export interface IncompleteTranslationItem {
  entity: CmsEntityKey;
  id: string;
  label: string;
  publicationStatus: string;
  missingFields: string[];
  editHref: string;
}

export interface PlaceholderRecordItem {
  entity: CmsEntityKey;
  id: string;
  label: string;
  publicationStatus: string;
  editHref: string;
}

export interface AdminDashboardData {
  cmsCounts: Record<CmsEntityKey, PublicationStatusCounts>;
  totals: PublicationStatusCounts;
  inquiryCounts: {
    total: number;
    newTotal: number;
    byType: {
      quote: number;
      vendor: number;
      career: number;
      general: number;
    };
    newByType: {
      quote: number;
      vendor: number;
      career: number;
      general: number;
    };
    oldUnarchivedCount: number;
    oldUnarchivedWithCvCount: number;
  };
  incompleteTranslations: IncompleteTranslationItem[];
  placeholderSettingsFields: string[];
  placeholderRecords: PlaceholderRecordItem[];
  totalPlaceholdersRemaining: number;
}

export interface AdminSecurityOverview {
  totalStaff: number;
  activeStaff: number;
  inactiveStaff: number;
  totalAdmins: number;
  adminsWith2FA: number;
}

function emptyCounts(): PublicationStatusCounts {
  return { published: 0, draft: 0, private: 0, total: 0 };
}

function tallyStatuses(rows: Array<{ publicationStatus: string }>): PublicationStatusCounts {
  const counts = emptyCounts();
  for (const row of rows) {
    counts.total += 1;
    if (row.publicationStatus === "published") counts.published += 1;
    else if (row.publicationStatus === "draft") counts.draft += 1;
    else if (row.publicationStatus === "private") counts.private += 1;
  }
  return counts;
}

function isBlank(value: string | null | undefined): boolean {
  return !value || value.trim().length === 0;
}

const ENTITY_EDIT_ROUTES: Record<CmsEntityKey, string> = {
  projects: "/admin/projects",
  services: "/admin/services",
  awards: "/admin/awards",
  clients: "/admin/clients",
  gallery: "/admin/gallery",
  content: "/admin/content",
  timeline: "/admin/timeline",
  orgNodes: "/admin/org-chart",
  fleet: "/admin/fleet",
  news: "/admin/news",
};

/**
 * Fetches live CMS counts, inquiry inbox totals, incomplete bilingual translations,
 * and all remaining placeholder fields/records.
 * Enforces session, active status, role, and mandatory admin 2FA directly on the server.
 */
export async function getAdminDashboardData(options?: {
  headers?: Headers;
}): Promise<AdminDashboardData> {
  await requireAuth({
    roles: ["admin", "editor"],
    require2FA: true,
    headers: options?.headers,
  });

  const [
    settingsRows,
    serviceRows,
    projectRows,
    awardRows,
    clientRows,
    galleryRows,
    contentRows,
    timelineRows,
    orgRows,
    fleetRows,
    newsRows,
    inquiryRows,
  ] = await Promise.all([
    db.select({ placeholderFields: siteSettings.placeholderFields }).from(siteSettings).limit(1),
    db
      .select({
        id: services.id,
        slug: services.slug,
        titleAr: services.titleAr,
        titleEn: services.titleEn,
        summaryAr: services.summaryAr,
        summaryEn: services.summaryEn,
        publicationStatus: services.publicationStatus,
        isPlaceholder: services.isPlaceholder,
      })
      .from(services),
    db
      .select({
        id: projects.id,
        slug: projects.slug,
        titleAr: projects.titleAr,
        titleEn: projects.titleEn,
        governorateAr: projects.governorateAr,
        governorateEn: projects.governorateEn,
        publicationStatus: projects.publicationStatus,
        isPlaceholder: projects.isPlaceholder,
      })
      .from(projects),
    db
      .select({
        id: awards.id,
        slug: awards.slug,
        titleAr: awards.titleAr,
        titleEn: awards.titleEn,
        issuerAr: awards.issuerAr,
        issuerEn: awards.issuerEn,
        publicationStatus: awards.publicationStatus,
        isPlaceholder: awards.isPlaceholder,
      })
      .from(awards),
    db
      .select({
        id: clientEntities.id,
        slug: clientEntities.slug,
        nameAr: clientEntities.nameAr,
        nameEn: clientEntities.nameEn,
        publicationStatus: clientEntities.publicationStatus,
        isPlaceholder: clientEntities.isPlaceholder,
      })
      .from(clientEntities),
    db
      .select({
        id: galleryItems.id,
        titleAr: galleryItems.titleAr,
        titleEn: galleryItems.titleEn,
        publicationStatus: galleryItems.publicationStatus,
        isPlaceholder: galleryItems.isPlaceholder,
      })
      .from(galleryItems),
    db
      .select({
        id: contentBlocks.id,
        sectionKey: contentBlocks.sectionKey,
        titleAr: contentBlocks.titleAr,
        titleEn: contentBlocks.titleEn,
        bodyAr: contentBlocks.bodyAr,
        bodyEn: contentBlocks.bodyEn,
        publicationStatus: contentBlocks.publicationStatus,
        isPlaceholder: contentBlocks.isPlaceholder,
      })
      .from(contentBlocks),
    db
      .select({
        id: timelineMilestones.id,
        year: timelineMilestones.year,
        titleAr: timelineMilestones.titleAr,
        titleEn: timelineMilestones.titleEn,
        descriptionAr: timelineMilestones.descriptionAr,
        descriptionEn: timelineMilestones.descriptionEn,
        publicationStatus: timelineMilestones.publicationStatus,
        isPlaceholder: timelineMilestones.isPlaceholder,
      })
      .from(timelineMilestones),
    db
      .select({
        id: orgNodes.id,
        titleAr: orgNodes.titleAr,
        titleEn: orgNodes.titleEn,
        publicationStatus: orgNodes.publicationStatus,
        isPlaceholder: orgNodes.isPlaceholder,
      })
      .from(orgNodes),
    db
      .select({
        id: equipmentFleet.id,
        nameAr: equipmentFleet.nameAr,
        nameEn: equipmentFleet.nameEn,
        publicationStatus: equipmentFleet.publicationStatus,
        isPlaceholder: equipmentFleet.isPlaceholder,
      })
      .from(equipmentFleet),
    db
      .select({
        id: newsPosts.id,
        slug: newsPosts.slug,
        titleAr: newsPosts.titleAr,
        titleEn: newsPosts.titleEn,
        bodyAr: newsPosts.bodyAr,
        bodyEn: newsPosts.bodyEn,
        publicationStatus: newsPosts.publicationStatus,
        isPlaceholder: newsPosts.isPlaceholder,
      })
      .from(newsPosts),
    db
      .select({
        inquiryType: inquiries.inquiryType,
        status: inquiries.status,
        createdAt: inquiries.createdAt,
        attachmentMediaId: inquiries.attachmentMediaId,
      })
      .from(inquiries),
  ]);

  const cmsCounts: Record<CmsEntityKey, PublicationStatusCounts> = {
    projects: tallyStatuses(projectRows),
    services: tallyStatuses(serviceRows),
    awards: tallyStatuses(awardRows),
    clients: tallyStatuses(clientRows),
    gallery: tallyStatuses(galleryRows),
    content: tallyStatuses(contentRows),
    timeline: tallyStatuses(timelineRows),
    orgNodes: tallyStatuses(orgRows),
    fleet: tallyStatuses(fleetRows),
    news: tallyStatuses(newsRows),
  };

  const totals = Object.values(cmsCounts).reduce<PublicationStatusCounts>((acc, cur) => {
    acc.published += cur.published;
    acc.draft += cur.draft;
    acc.private += cur.private;
    acc.total += cur.total;
    return acc;
  }, emptyCounts());

  const byType = { quote: 0, vendor: 0, career: 0, general: 0 };
  const newByType = { quote: 0, vendor: 0, career: 0, general: 0 };
  let newTotal = 0;
  let oldUnarchivedCount = 0;
  let oldUnarchivedWithCvCount = 0;
  const oldUnarchivedCutoff = new Date();
  oldUnarchivedCutoff.setUTCFullYear(oldUnarchivedCutoff.getUTCFullYear() - 1);

  for (const row of inquiryRows) {
    const t = row.inquiryType;
    if (t === "quote" || t === "vendor" || t === "career" || t === "general") {
      byType[t] += 1;
      if (row.status === "new") {
        newByType[t] += 1;
        newTotal += 1;
      }
      if (row.status !== "archived" && row.createdAt <= oldUnarchivedCutoff) {
        oldUnarchivedCount += 1;
        if (row.attachmentMediaId) {
          oldUnarchivedWithCvCount += 1;
        }
      }
    }
  }

  const incompleteTranslations: IncompleteTranslationItem[] = [];
  const placeholderRecords: PlaceholderRecordItem[] = [];

  const checkBilingual = (
    entity: CmsEntityKey,
    id: string,
    label: string,
    publicationStatus: string,
    isPlaceholder: boolean,
    fields: Record<string, string | null | undefined>,
  ) => {
    const editHref = `${ENTITY_EDIT_ROUTES[entity]}?id=${id}`;
    const missing = Object.entries(fields)
      .filter(([, val]) => isBlank(val))
      .map(([name]) => name);

    if (missing.length > 0) {
      incompleteTranslations.push({
        entity,
        id,
        label,
        publicationStatus,
        missingFields: missing,
        editHref,
      });
    }

    if (isPlaceholder) {
      placeholderRecords.push({
        entity,
        id,
        label,
        publicationStatus,
        editHref,
      });
    }
  };

  for (const r of projectRows) {
    checkBilingual(
      "projects",
      r.id,
      r.titleEn || r.titleAr || r.slug,
      r.publicationStatus,
      r.isPlaceholder,
      {
        title_ar: r.titleAr,
        title_en: r.titleEn,
        governorate_ar: r.governorateAr,
        governorate_en: r.governorateEn,
      },
    );
  }
  for (const r of serviceRows) {
    checkBilingual(
      "services",
      r.id,
      r.titleEn || r.titleAr || r.slug,
      r.publicationStatus,
      r.isPlaceholder,
      {
        title_ar: r.titleAr,
        title_en: r.titleEn,
        summary_ar: r.summaryAr,
        summary_en: r.summaryEn,
      },
    );
  }
  for (const r of awardRows) {
    checkBilingual(
      "awards",
      r.id,
      r.titleEn || r.titleAr || r.slug,
      r.publicationStatus,
      r.isPlaceholder,
      {
        title_ar: r.titleAr,
        title_en: r.titleEn,
        issuer_ar: r.issuerAr,
        issuer_en: r.issuerEn,
      },
    );
  }
  for (const r of clientRows) {
    checkBilingual(
      "clients",
      r.id,
      r.nameEn || r.nameAr || r.slug,
      r.publicationStatus,
      r.isPlaceholder,
      {
        name_ar: r.nameAr,
        name_en: r.nameEn,
      },
    );
  }
  for (const r of galleryRows) {
    checkBilingual(
      "gallery",
      r.id,
      r.titleEn || r.titleAr || r.id,
      r.publicationStatus,
      r.isPlaceholder,
      {
        title_ar: r.titleAr,
        title_en: r.titleEn,
      },
    );
  }
  for (const r of contentRows) {
    checkBilingual(
      "content",
      r.id,
      `${r.sectionKey} — ${r.titleEn || r.titleAr}`,
      r.publicationStatus,
      r.isPlaceholder,
      {
        title_ar: r.titleAr,
        title_en: r.titleEn,
        body_ar: r.bodyAr,
        body_en: r.bodyEn,
      },
    );
  }
  for (const r of timelineRows) {
    checkBilingual(
      "timeline",
      r.id,
      `${r.year} — ${r.titleEn || r.titleAr}`,
      r.publicationStatus,
      r.isPlaceholder,
      {
        title_ar: r.titleAr,
        title_en: r.titleEn,
        description_ar: r.descriptionAr,
        description_en: r.descriptionEn,
      },
    );
  }
  for (const r of orgRows) {
    checkBilingual("orgNodes", r.id, r.titleEn || r.titleAr, r.publicationStatus, r.isPlaceholder, {
      title_ar: r.titleAr,
      title_en: r.titleEn,
    });
  }
  for (const r of fleetRows) {
    checkBilingual("fleet", r.id, r.nameEn || r.nameAr, r.publicationStatus, r.isPlaceholder, {
      name_ar: r.nameAr,
      name_en: r.nameEn,
    });
  }
  for (const r of newsRows) {
    checkBilingual(
      "news",
      r.id,
      r.titleEn || r.titleAr || r.slug,
      r.publicationStatus,
      r.isPlaceholder,
      {
        title_ar: r.titleAr,
        title_en: r.titleEn,
        body_ar: r.bodyAr,
        body_en: r.bodyEn,
      },
    );
  }

  const placeholderSettingsFields = Array.isArray(settingsRows[0]?.placeholderFields)
    ? settingsRows[0].placeholderFields.filter((f): f is string => typeof f === "string")
    : [];

  return {
    cmsCounts,
    totals,
    inquiryCounts: {
      total: inquiryRows.length,
      newTotal,
      byType,
      newByType,
      oldUnarchivedCount,
      oldUnarchivedWithCvCount,
    },
    incompleteTranslations,
    placeholderSettingsFields,
    placeholderRecords,
    totalPlaceholdersRemaining: placeholderSettingsFields.length + placeholderRecords.length,
  };
}

/**
 * Admin-only staff security overview.
 * Strictly enforces `roles: ["admin"]` and `require2FA: true` directly on the server.
 */
export async function getAdminSecurityOverview(options?: {
  headers?: Headers;
}): Promise<AdminSecurityOverview> {
  await requireAuth({
    roles: ["admin"],
    require2FA: true,
    headers: options?.headers,
  });

  const rows = await db
    .select({
      role: user.role,
      isActive: user.isActive,
      twoFactorEnabled: user.twoFactorEnabled,
    })
    .from(user);

  let activeStaff = 0;
  let inactiveStaff = 0;
  let totalAdmins = 0;
  let adminsWith2FA = 0;

  for (const row of rows) {
    if (row.isActive) activeStaff += 1;
    else inactiveStaff += 1;

    if (row.role === "admin") {
      totalAdmins += 1;
      if (row.twoFactorEnabled) adminsWith2FA += 1;
    }
  }

  return {
    totalStaff: rows.length,
    activeStaff,
    inactiveStaff,
    totalAdmins,
    adminsWith2FA,
  };
}
