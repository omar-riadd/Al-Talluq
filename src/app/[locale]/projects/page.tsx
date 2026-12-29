import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import {
  ProjectsExplorer,
  type ProjectsInitialFilters,
} from "@/components/projects/projects-explorer";
import { JsonLd } from "@/components/seo/json-ld";
import type { AppLocale } from "@/i18n/routing";
import {
  getPublicClientEntities,
  getPublicProjects,
  getPublicServices,
  getPublicSiteSettings,
} from "@/lib/queries/public";
import { buildBreadcrumbJsonLd } from "@/lib/seo/json-ld";
import { buildLocalizedPageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: Readonly<{
  params: Promise<{ locale: string }>;
}>): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: AppLocale = rawLocale === "en" ? "en" : "ar";
  const [tProjects, settings] = await Promise.all([
    getTranslations({ locale, namespace: "projects" }),
    getPublicSiteSettings(),
  ]);

  return buildLocalizedPageMetadata({
    locale,
    path: "/projects",
    title: tProjects("eyebrow"),
    description: tProjects("subtitle"),
    settings,
  });
}

function readParam(value: string | string[] | undefined): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value[0] ?? "";
  return "";
}

export default async function ProjectsPage({
  params,
  searchParams,
}: Readonly<{
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
  const [{ locale: rawLocale }, resolvedSearchParams] = await Promise.all([params, searchParams]);
  const locale: AppLocale = rawLocale === "en" ? "en" : "ar";
  setRequestLocale(locale);

  const [tProjects, tNav, settings, projectsList, servicesList, clientsList] = await Promise.all([
    getTranslations("projects"),
    getTranslations("nav"),
    getPublicSiteSettings(),
    getPublicProjects(),
    getPublicServices(),
    getPublicClientEntities(),
  ]);

  const governorateMap = new Map<string, { ar: string; en: string }>();
  const yearSet = new Set<number>();

  for (const project of projectsList) {
    if (!governorateMap.has(project.governorateEn)) {
      governorateMap.set(project.governorateEn, {
        ar: project.governorateAr,
        en: project.governorateEn,
      });
    }
    if (project.year) {
      yearSet.add(project.year);
    }
  }

  const governorates = Array.from(governorateMap.values()).sort((a, b) => a.en.localeCompare(b.en));
  const years = Array.from(yearSet).sort((a, b) => b - a);

  const initialFilters: ProjectsInitialFilters = {
    q: readParam(resolvedSearchParams.q),
    service: readParam(resolvedSearchParams.service),
    governorate: readParam(resolvedSearchParams.governorate),
    client: readParam(resolvedSearchParams.client),
    year: readParam(resolvedSearchParams.year),
    status: readParam(resolvedSearchParams.status),
    view: readParam(resolvedSearchParams.view) === "table" ? "table" : "grid",
  };

  const breadcrumbJsonLd = buildBreadcrumbJsonLd({
    locale,
    items: [
      { name: tNav("home"), path: "" },
      { name: tNav("projects"), path: "/projects" },
    ],
  });

  return (
    <main>
      <JsonLd data={breadcrumbJsonLd} />
      <section className="border-b border-line bg-brand py-16 text-on-brand md:py-20">
        <div className="theme-container space-y-4">
          <p className="text-xs font-bold uppercase tracking-wider text-brand-accent">
            {tProjects("eyebrow")}
          </p>
          <h1 className="max-w-3xl font-display text-3xl font-bold leading-tight md:text-5xl">
            {tProjects("title")}
          </h1>
          <p className="max-w-2xl text-base text-on-brand/85">{tProjects("subtitle")}</p>
        </div>
      </section>

      <section className="bg-paper py-12 md:py-16">
        <div className="theme-container">
          <ProjectsExplorer
            projects={projectsList}
            services={servicesList}
            clients={clientsList}
            governorates={governorates}
            years={years}
            locale={locale}
            numeralStyle={settings.numeralStyle}
            initialFilters={initialFilters}
          />
        </div>
      </section>
    </main>
  );
}
