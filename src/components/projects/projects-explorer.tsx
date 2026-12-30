"use client";

import { useCallback, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { PlaceholderFrame } from "@/components/placeholder-frame";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { BidiLtr, formatOMR, normalizeArabic, type NumeralStyle } from "@/lib/format";
import type {
  PublicClientEntityDTO,
  PublicProjectDTO,
  PublicProjectStatus,
  PublicServiceDTO,
} from "@/lib/queries/public";

export interface ProjectsInitialFilters {
  q: string;
  service: string;
  governorate: string;
  client: string;
  year: string;
  status: string;
  view: "grid" | "table";
}

export interface ProjectsExplorerProps {
  projects: PublicProjectDTO[];
  services: PublicServiceDTO[];
  clients: PublicClientEntityDTO[];
  governorates: Array<{ ar: string; en: string }>;
  years: number[];
  locale: AppLocale;
  numeralStyle: NumeralStyle;
  initialFilters: ProjectsInitialFilters;
}

const STATUSES: PublicProjectStatus[] = ["ongoing", "completed", "preparation", "paused"];

export function ProjectsExplorer({
  projects,
  services,
  clients,
  governorates,
  years,
  locale,
  numeralStyle,
  initialFilters,
}: ProjectsExplorerProps) {
  const tFilters = useTranslations("filters");
  const tStatus = useTranslations("projectStatus");
  const tProjects = useTranslations("projects");
  const tHome = useTranslations("home");
  const tEmpty = useTranslations("emptyStates");

  const router = useRouter();
  const pathname = usePathname();

  const [filters, setFilters] = useState<ProjectsInitialFilters>(initialFilters);

  const syncUrl = useCallback(
    (next: ProjectsInitialFilters) => {
      const params = new URLSearchParams();
      if (next.q.trim()) params.set("q", next.q.trim());
      if (next.service) params.set("service", next.service);
      if (next.governorate) params.set("governorate", next.governorate);
      if (next.client) params.set("client", next.client);
      if (next.year) params.set("year", next.year);
      if (next.status) params.set("status", next.status);
      if (next.view === "table") params.set("view", "table");

      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router],
  );

  const updateFilter = useCallback(
    <K extends keyof ProjectsInitialFilters>(key: K, value: ProjectsInitialFilters[K]) => {
      const next = { ...filters, [key]: value };
      setFilters(next);
      syncUrl(next);
    },
    [filters, syncUrl],
  );

  const resetFilters = useCallback(() => {
    const cleared: ProjectsInitialFilters = {
      q: "",
      service: "",
      governorate: "",
      client: "",
      year: "",
      status: "",
      view: filters.view,
    };
    setFilters(cleared);
    syncUrl(cleared);
  }, [filters.view, syncUrl]);

  const filteredProjects = useMemo(() => {
    const normalizedQuery = filters.q ? normalizeArabic(filters.q) : "";
    const targetGov = filters.governorate ? normalizeArabic(filters.governorate) : "";
    const targetYear = filters.year ? Number(filters.year) : null;

    return projects.filter((project) => {
      if (filters.service && project.serviceSlug !== filters.service) return false;
      if (filters.client && project.clientSlug !== filters.client) return false;
      if (filters.status && project.status !== filters.status) return false;
      if (targetYear && project.year !== targetYear) return false;
      if (targetGov) {
        if (
          normalizeArabic(project.governorateEn) !== targetGov &&
          normalizeArabic(project.governorateAr) !== targetGov
        ) {
          return false;
        }
      }
      if (normalizedQuery) {
        const haystack = normalizeArabic(
          [
            project.titleAr,
            project.titleEn,
            project.summaryAr,
            project.summaryEn,
            project.referenceCode ?? "",
            project.clientNameAr ?? "",
            project.clientNameEn ?? "",
            project.governorateAr,
            project.governorateEn,
            project.wilayatAr ?? "",
            project.wilayatEn ?? "",
          ].join(" "),
        );
        if (!haystack.includes(normalizedQuery)) return false;
      }
      return true;
    });
  }, [filters, projects]);

  const hasAnyPublicValue = useMemo(
    () => filteredProjects.some((p) => p.contractValueOmr !== null),
    [filteredProjects],
  );

  const hasActiveFilters = Boolean(
    filters.q ||
    filters.service ||
    filters.governorate ||
    filters.client ||
    filters.year ||
    filters.status,
  );

  const getLocation = (project: PublicProjectDTO) => {
    const gov = locale === "ar" ? project.governorateAr : project.governorateEn;
    const wilayat = locale === "ar" ? project.wilayatAr : project.wilayatEn;
    return wilayat ? `${wilayat}، ${gov}` : gov;
  };

  return (
    <div className="space-y-8">
      {/* Multi-Facet Filter Bar */}
      <div
        className="space-y-4 border border-line bg-surface p-5"
        style={{ borderRadius: "var(--theme-radius)" }}
      >
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          <div className="md:col-span-2">
            <label htmlFor="projects-search" className="sr-only">
              {tFilters("searchPlaceholder")}
            </label>
            <input
              id="projects-search"
              type="search"
              value={filters.q}
              onChange={(e) => updateFilter("q", e.target.value)}
              placeholder={tFilters("searchPlaceholder")}
              data-testid="projects-search-input"
              className="min-h-11 w-full border border-line bg-field px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted"
              style={{ borderRadius: "var(--theme-radius)" }}
            />
          </div>

          <select
            aria-label={tFilters("allServices")}
            value={filters.service}
            onChange={(e) => updateFilter("service", e.target.value)}
            data-testid="filter-service"
            className="min-h-11 w-full border border-line bg-field px-3 py-2 text-sm text-ink"
            style={{ borderRadius: "var(--theme-radius)" }}
          >
            <option value="">{tFilters("allServices")}</option>
            {services.map((s) => (
              <option key={s.id} value={s.slug}>
                {locale === "ar" ? s.titleAr : s.titleEn}
              </option>
            ))}
          </select>

          <select
            aria-label={tFilters("allGovernorates")}
            value={filters.governorate}
            onChange={(e) => updateFilter("governorate", e.target.value)}
            data-testid="filter-governorate"
            className="min-h-11 w-full border border-line bg-field px-3 py-2 text-sm text-ink"
            style={{ borderRadius: "var(--theme-radius)" }}
          >
            <option value="">{tFilters("allGovernorates")}</option>
            {governorates.map((g) => (
              <option key={g.en} value={g.en}>
                {locale === "ar" ? g.ar : g.en}
              </option>
            ))}
          </select>

          <select
            aria-label={tFilters("allClients")}
            value={filters.client}
            onChange={(e) => updateFilter("client", e.target.value)}
            data-testid="filter-client"
            className="lg:col-span-2 min-h-11 w-full border border-line bg-field px-3 py-2 text-sm text-ink"
            style={{ borderRadius: "var(--theme-radius)" }}
          >
            <option value="">{tFilters("allClients")}</option>
            {clients.map((c) => (
              <option key={c.id} value={c.slug}>
                {locale === "ar" ? c.nameAr : c.nameEn}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-3 lg:col-span-2">
            <select
              aria-label={tFilters("allYears")}
              value={filters.year}
              onChange={(e) => updateFilter("year", e.target.value)}
              data-testid="filter-year"
              className="min-h-11 w-full border border-line bg-field px-2.5 py-2 text-sm text-ink"
              style={{ borderRadius: "var(--theme-radius)" }}
            >
              <option value="">{tFilters("allYears")}</option>
              {years.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>

            <select
              aria-label={tFilters("allStatuses")}
              value={filters.status}
              onChange={(e) => updateFilter("status", e.target.value)}
              data-testid="filter-status"
              className="min-h-11 w-full border border-line bg-field px-2.5 py-2 text-sm text-ink"
              style={{ borderRadius: "var(--theme-radius)" }}
            >
              <option value="">{tFilters("allStatuses")}</option>
              {STATUSES.map((st) => (
                <option key={st} value={st}>
                  {tStatus(st)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="font-semibold text-ink" data-testid="projects-results-count">
              {tFilters("resultsCount", { count: filteredProjects.length })}
            </span>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                data-testid="reset-filters-btn"
                className="text-xs font-semibold text-accent-text underline-offset-4 hover:underline"
              >
                {tFilters("resetFilters")}
              </button>
            ) : null}
          </div>

          <div className="inline-flex border border-line" role="group" aria-label="View mode">
            <button
              type="button"
              aria-pressed={filters.view === "grid"}
              onClick={() => updateFilter("view", "grid")}
              data-testid="view-toggle-grid"
              className={`min-h-10 px-4 py-1.5 text-xs font-semibold transition-colors ${
                filters.view === "grid"
                  ? "bg-brand text-on-brand"
                  : "bg-paper text-ink hover:bg-surface-alt"
              }`}
            >
              {tFilters("viewGrid")}
            </button>
            <button
              type="button"
              aria-pressed={filters.view === "table"}
              onClick={() => updateFilter("view", "table")}
              data-testid="view-toggle-table"
              className={`min-h-10 border-s border-line px-4 py-1.5 text-xs font-semibold transition-colors ${
                filters.view === "table"
                  ? "bg-brand text-on-brand"
                  : "bg-paper text-ink hover:bg-surface-alt"
              }`}
            >
              {tFilters("viewTable")}
            </button>
          </div>
        </div>
      </div>

      {/* Results */}
      {filteredProjects.length === 0 ? (
        <p className="border border-line bg-surface p-10 text-center text-ink-muted">
          {tEmpty("noProjects")}
        </p>
      ) : filters.view === "table" ? (
        <div
          className="overflow-x-auto border border-line bg-surface"
          style={{ borderRadius: "var(--theme-radius)" }}
          data-testid="projects-register-table"
        >
          <table className="w-full border-collapse text-start text-sm">
            <thead className="border-b-2 border-brand bg-brand text-on-brand">
              <tr>
                <th className="px-4 py-3 text-start font-semibold">{tProjects("tableProject")}</th>
                <th className="px-4 py-3 text-start font-semibold">{tProjects("tableClient")}</th>
                <th className="px-4 py-3 text-start font-semibold">{tProjects("tableLocation")}</th>
                <th className="px-4 py-3 text-start font-semibold">
                  {tProjects("tableReference")}
                </th>
                <th className="px-4 py-3 text-start font-semibold">{tProjects("tableYear")}</th>
                <th className="px-4 py-3 text-start font-semibold">{tProjects("tableStatus")}</th>
                {hasAnyPublicValue ? (
                  <th className="px-4 py-3 text-end font-semibold">{tProjects("tableValue")}</th>
                ) : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredProjects.map((project) => (
                <tr key={project.id} className="hover:bg-paper/70">
                  <td className="px-4 py-3 font-semibold text-ink">
                    <Link href={`/projects/${project.slug}`} className="hover:underline">
                      {locale === "ar" ? project.titleAr : project.titleEn}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-ink-muted">
                    {(locale === "ar" ? project.clientNameAr : project.clientNameEn) ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-ink-muted">{getLocation(project)}</td>
                  <td className="px-4 py-3 tabular-nums text-ink-muted">
                    {project.referenceCode ? <BidiLtr>{project.referenceCode}</BidiLtr> : "—"}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-ink-muted">
                    {project.year ? <BidiLtr>{project.year}</BidiLtr> : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-block border border-accent/60 bg-accent/15 px-2 py-0.5 text-xs font-semibold text-ink">
                      {tStatus(project.status)}
                    </span>
                  </td>
                  {hasAnyPublicValue ? (
                    <td className="px-4 py-3 text-end font-semibold tabular-nums text-ink">
                      {project.contractValueOmr ? (
                        <BidiLtr>
                          {formatOMR(project.contractValueOmr, { locale, numeralStyle })}
                        </BidiLtr>
                      ) : (
                        "—"
                      )}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3" data-testid="projects-card-grid">
          {filteredProjects.map((project) => {
            const title = locale === "ar" ? project.titleAr : project.titleEn;
            const clientName = locale === "ar" ? project.clientNameAr : project.clientNameEn;

            return (
              <article
                key={project.id}
                className="flex flex-col border border-line bg-surface text-ink transition-colors hover:border-accent"
                style={{ borderRadius: "var(--theme-radius)" }}
              >
                {project.coverMedia ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={project.coverMedia.publicUrl}
                    alt={locale === "ar" ? project.coverMedia.altAr : project.coverMedia.altEn}
                    className="aspect-[16/10] w-full object-cover"
                  />
                ) : (
                  <PlaceholderFrame
                    variant={
                      project.serviceSlug?.includes("landscap")
                        ? "landscaping"
                        : project.serviceSlug?.includes("infra")
                          ? "infrastructure"
                          : "construction"
                    }
                    label={title}
                    aspectClassName="aspect-[16/10]"
                    showPreviewBadge={false}
                    className="border-0 border-b border-line"
                  />
                )}

                <div className="flex flex-1 flex-col p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="border border-accent/60 bg-accent/15 px-2.5 py-0.5 font-semibold text-ink">
                      {tStatus(project.status)}
                    </span>
                    {project.year ? (
                      <span className="tabular-nums text-ink-muted">
                        <BidiLtr>{project.year}</BidiLtr>
                      </span>
                    ) : null}
                  </div>

                  <h2 className="mt-3 font-display text-xl font-bold leading-snug text-ink">
                    <Link href={`/projects/${project.slug}`} className="hover:underline">
                      {title}
                    </Link>
                  </h2>

                  {clientName ? (
                    <p className="mt-2 text-sm font-medium text-ink-muted">{clientName}</p>
                  ) : null}
                  <p className="mt-1 text-xs text-ink-muted">{getLocation(project)}</p>

                  {project.referenceCode ? (
                    <p className="mt-2 text-xs text-ink-muted">
                      {tHome("referenceLabel")}: <BidiLtr>{project.referenceCode}</BidiLtr>
                    </p>
                  ) : null}

                  {project.progressPct !== null &&
                  (project.status === "ongoing" || project.progressPct < 100) ? (
                    <div className="mt-4 space-y-1">
                      <div className="flex items-center justify-between text-xs text-ink-muted">
                        <span>{tHome("progressLabel")}</span>
                        <span className="tabular-nums font-semibold text-ink">
                          <BidiLtr>{`${project.progressPct}%`}</BidiLtr>
                        </span>
                      </div>
                      <div className="h-2 w-full bg-surface-alt">
                        <div
                          className="h-full bg-accent"
                          style={{ width: `${project.progressPct}%` }}
                        />
                      </div>
                    </div>
                  ) : null}

                  {project.contractValueOmr ? (
                    <p className="mt-3 text-sm font-semibold tabular-nums text-ink">
                      <BidiLtr>
                        {formatOMR(project.contractValueOmr, { locale, numeralStyle })}
                      </BidiLtr>
                    </p>
                  ) : null}

                  <div className="mt-auto pt-5">
                    <Link
                      href={`/projects/${project.slug}`}
                      className="inline-flex min-h-6 items-center text-xs font-semibold text-ink underline-offset-4 hover:text-accent-text hover:underline"
                    >
                      {tHome("projectDetails")}
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
