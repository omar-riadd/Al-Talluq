"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { PlaceholderFrame } from "@/components/placeholder-frame";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { BidiLtr, formatOMR, type NumeralStyle } from "@/lib/format";
import type { PublicProjectDTO, PublicProjectStatus } from "@/lib/queries/public";

export interface FeaturedProjectsSectionProps {
  projects: PublicProjectDTO[];
  locale: AppLocale;
  numeralStyle: NumeralStyle;
}

const STATUS_ORDER: PublicProjectStatus[] = ["ongoing", "completed", "preparation", "paused"];

export function FeaturedProjectsSection({
  projects,
  locale,
  numeralStyle,
}: FeaturedProjectsSectionProps) {
  const tHome = useTranslations("home");
  const tFilters = useTranslations("filters");
  const tStatus = useTranslations("projectStatus");
  const tCommon = useTranslations("common");
  const tEmpty = useTranslations("emptyStates");

  const [selectedStatus, setSelectedStatus] = useState<"all" | PublicProjectStatus>("all");
  const [activeProject, setActiveProject] = useState<PublicProjectDTO | null>(null);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);

  const availableStatuses = STATUS_ORDER.filter((st) => projects.some((p) => p.status === st));

  const filteredProjects =
    selectedStatus === "all" ? projects : projects.filter((p) => p.status === selectedStatus);

  const openModal = useCallback((project: PublicProjectDTO, trigger: HTMLButtonElement) => {
    lastTriggerRef.current = trigger;
    setActiveProject(project);
  }, []);

  const closeModal = useCallback(() => {
    dialogRef.current?.close();
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (activeProject && !dialog.open) {
      dialog.showModal();
    }

    const handleClose = () => {
      setActiveProject(null);
      requestAnimationFrame(() => {
        lastTriggerRef.current?.focus();
      });
    };

    dialog.addEventListener("close", handleClose);
    return () => dialog.removeEventListener("close", handleClose);
  }, [activeProject]);

  const getProjectTitle = (project: PublicProjectDTO) =>
    locale === "ar" ? project.titleAr : project.titleEn;

  const getProjectSummary = (project: PublicProjectDTO) =>
    locale === "ar" ? project.summaryAr : project.summaryEn;

  const getProjectLocation = (project: PublicProjectDTO) => {
    const gov = locale === "ar" ? project.governorateAr : project.governorateEn;
    const wilayat = locale === "ar" ? project.wilayatAr : project.wilayatEn;
    return wilayat ? `${wilayat}، ${gov}` : gov;
  };

  const getClientName = (project: PublicProjectDTO) =>
    locale === "ar" ? project.clientNameAr : project.clientNameEn;

  return (
    <section className="border-b border-line bg-paper py-16 md:py-24">
      <div className="theme-container">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-accent-text">
              {tHome("projectsEyebrow")}
            </p>
            <h2 className="font-display text-3xl font-bold text-ink md:text-4xl">
              {tHome("projectsTitle")}
            </h2>
            <p className="text-base text-ink-muted">{tHome("projectsSubtitle")}</p>
          </div>

          <Link
            href="/projects"
            className="inline-flex min-h-11 items-center border border-line bg-surface px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-accent hover:bg-accent hover:text-on-accent"
            style={{ borderRadius: "var(--theme-radius)" }}
          >
            {tHome("projectsViewAll")}
          </Link>
        </div>

        {availableStatuses.length > 1 ? (
          <div
            className="mt-8 flex flex-wrap gap-2"
            role="group"
            aria-label={tHome("statusLabel")}
            data-testid="home-project-filters"
          >
            <button
              type="button"
              aria-pressed={selectedStatus === "all"}
              onClick={() => setSelectedStatus("all")}
              className={`min-h-10 border px-4 py-2 text-sm font-semibold transition-colors ${
                selectedStatus === "all"
                  ? "border-brand bg-brand text-on-brand"
                  : "border-line bg-surface text-ink hover:border-accent"
              }`}
              style={{ borderRadius: "var(--theme-radius)" }}
            >
              {tFilters("allStatuses")}
            </button>
            {availableStatuses.map((status) => (
              <button
                key={status}
                type="button"
                aria-pressed={selectedStatus === status}
                onClick={() => setSelectedStatus(status)}
                className={`min-h-10 border px-4 py-2 text-sm font-semibold transition-colors ${
                  selectedStatus === status
                    ? "border-brand bg-brand text-on-brand"
                    : "border-line bg-surface text-ink hover:border-accent"
                }`}
                style={{ borderRadius: "var(--theme-radius)" }}
              >
                {tStatus(status)}
              </button>
            ))}
          </div>
        ) : null}

        {filteredProjects.length === 0 ? (
          <p className="mt-10 border border-line bg-surface p-8 text-center text-ink-muted">
            {tEmpty("noProjects")}
          </p>
        ) : (
          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredProjects.map((project) => {
              const title = getProjectTitle(project);
              const clientName = getClientName(project);
              const location = getProjectLocation(project);

              return (
                <article
                  key={project.id}
                  data-testid="featured-project-card"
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

                    <h3 className="mt-3 font-display text-xl font-bold leading-snug text-ink">
                      <Link href={`/projects/${project.slug}`} className="hover:underline">
                        {title}
                      </Link>
                    </h3>

                    {clientName ? (
                      <p className="mt-2 text-sm font-medium text-ink-muted">{clientName}</p>
                    ) : null}
                    <p className="mt-1 text-xs text-ink-muted">{location}</p>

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

                    <div className="mt-auto flex flex-wrap items-center gap-3 pt-5">
                      <button
                        type="button"
                        data-testid={`quick-view-${project.slug}`}
                        onClick={(e) => openModal(project, e.currentTarget)}
                        className="min-h-10 border border-line bg-paper px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-accent hover:bg-accent hover:text-on-accent"
                        style={{ borderRadius: "var(--theme-radius)" }}
                      >
                        {tHome("quickView")}
                      </button>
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

      <dialog
        ref={dialogRef}
        aria-labelledby="project-quick-view-title"
        data-testid="project-quick-view-dialog"
        onClick={(e) => {
          if (e.target === dialogRef.current) {
            closeModal();
          }
        }}
        className="m-auto w-[min(42rem,94vw)] border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-brand/70"
        style={{ borderRadius: "var(--theme-radius)" }}
      >
        {activeProject ? (
          <div className="p-6 md:p-8">
            <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
              <div>
                <p className="text-xs font-semibold text-accent-text">
                  {tStatus(activeProject.status)}
                </p>
                <h3
                  id="project-quick-view-title"
                  className="mt-1 font-display text-2xl font-bold text-ink"
                >
                  {getProjectTitle(activeProject)}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label={tCommon("close")}
                data-testid="project-quick-view-close"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center border border-line text-ink hover:border-accent"
                style={{ borderRadius: "var(--theme-radius)" }}
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true" focusable="false">
                  <path
                    d="M6 6 L18 18 M18 6 L6 18"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>

            {getProjectSummary(activeProject) ? (
              <p className="mt-4 text-sm leading-relaxed text-ink-muted">
                {getProjectSummary(activeProject)}
              </p>
            ) : null}

            <dl className="mt-6 grid gap-4 border-y border-line py-5 sm:grid-cols-2">
              {getClientName(activeProject) ? (
                <div>
                  <dt className="text-xs text-ink-muted">{tHome("clientLabel")}</dt>
                  <dd className="mt-1 text-sm font-semibold text-ink">
                    {getClientName(activeProject)}
                  </dd>
                </div>
              ) : null}
              <div>
                <dt className="text-xs text-ink-muted">{tHome("locationLabel")}</dt>
                <dd className="mt-1 text-sm font-semibold text-ink">
                  {getProjectLocation(activeProject)}
                </dd>
              </div>
              {activeProject.year ? (
                <div>
                  <dt className="text-xs text-ink-muted">{tHome("yearLabel")}</dt>
                  <dd className="mt-1 tabular-nums text-sm font-semibold text-ink">
                    <BidiLtr>{activeProject.year}</BidiLtr>
                  </dd>
                </div>
              ) : null}
              {activeProject.referenceCode ? (
                <div>
                  <dt className="text-xs text-ink-muted">{tHome("referenceLabel")}</dt>
                  <dd className="mt-1 text-sm font-semibold text-ink">
                    <BidiLtr>{activeProject.referenceCode}</BidiLtr>
                  </dd>
                </div>
              ) : null}
              {activeProject.contractValueOmr ? (
                <div>
                  <dt className="text-xs text-ink-muted">{tHome("valueLabel")}</dt>
                  <dd className="mt-1 tabular-nums text-sm font-semibold text-ink">
                    <BidiLtr>
                      {formatOMR(activeProject.contractValueOmr, { locale, numeralStyle })}
                    </BidiLtr>
                  </dd>
                </div>
              ) : null}
            </dl>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={closeModal}
                className="min-h-10 border border-line px-4 py-2 text-sm font-semibold text-ink hover:border-accent"
                style={{ borderRadius: "var(--theme-radius)" }}
              >
                {tCommon("close")}
              </button>
              <Link
                href={`/projects/${activeProject.slug}`}
                onClick={closeModal}
                className="inline-flex min-h-10 items-center bg-accent px-5 py-2 text-sm font-semibold text-on-accent"
                style={{ borderRadius: "var(--theme-radius)" }}
              >
                {tHome("projectDetails")}
              </Link>
            </div>
          </div>
        ) : null}
      </dialog>
    </section>
  );
}
