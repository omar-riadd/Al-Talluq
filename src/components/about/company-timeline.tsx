"use client";

import { useState } from "react";
import type { AppLocale } from "@/i18n/routing";
import { BidiLtr } from "@/lib/format";
import type { PublicTimelineMilestoneDTO } from "@/lib/queries/public";

export interface CompanyTimelineProps {
  milestones: PublicTimelineMilestoneDTO[];
  locale: AppLocale;
}

export function CompanyTimeline({ milestones, locale }: CompanyTimelineProps) {
  const [selectedId, setSelectedId] = useState<string | null>(milestones[0]?.id ?? null);

  if (milestones.length === 0) return null;

  const active = milestones.find((m) => m.id === selectedId) ?? milestones[0]!;

  return (
    <div className="space-y-8" data-testid="company-timeline">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Timeline years">
        {milestones.map((milestone) => {
          const isSelected = milestone.id === active.id;
          return (
            <button
              key={milestone.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setSelectedId(milestone.id)}
              className={`min-h-11 border px-5 py-2 font-display text-base font-bold tabular-nums transition-colors ${
                isSelected
                  ? "border-accent bg-accent text-on-accent"
                  : "border-line bg-surface text-ink hover:border-accent"
              }`}
              style={{ borderRadius: "var(--theme-radius)" }}
            >
              <BidiLtr>{milestone.year}</BidiLtr>
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        className="border-s-4 border-accent bg-surface p-6 md:p-8"
        style={{ borderRadius: "var(--theme-radius)" }}
      >
        <p className="font-display text-3xl font-bold tabular-nums text-accent-text">
          <BidiLtr>{active.year}</BidiLtr>
        </p>
        <h3 className="mt-2 font-display text-2xl font-bold text-ink">
          {locale === "ar" ? active.titleAr : active.titleEn}
        </h3>
        <p className="mt-3 max-w-3xl text-base leading-relaxed text-ink-muted">
          {locale === "ar" ? active.descriptionAr : active.descriptionEn}
        </p>
      </div>

      <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {milestones.map((milestone) => {
          const isSelected = milestone.id === active.id;
          return (
            <li
              key={milestone.id}
              className={`border p-4 transition-colors ${
                isSelected ? "border-accent bg-surface" : "border-line bg-paper"
              }`}
              style={{ borderRadius: "var(--theme-radius)" }}
            >
              <span className="font-display text-lg font-bold tabular-nums text-accent-text">
                <BidiLtr>{milestone.year}</BidiLtr>
              </span>
              <p className="mt-1 text-sm font-semibold text-ink">
                {locale === "ar" ? milestone.titleAr : milestone.titleEn}
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
