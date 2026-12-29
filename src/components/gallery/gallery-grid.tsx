"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { AppLocale } from "@/i18n/routing";
import type { PublicGalleryItemDTO } from "@/lib/queries/public";

export interface GalleryGridProps {
  items: PublicGalleryItemDTO[];
  locale: AppLocale;
}

const CATEGORIES: Array<PublicGalleryItemDTO["category"]> = [
  "construction",
  "landscaping",
  "supplies",
  "infrastructure",
  "fleet",
  "general",
];

export function GalleryGrid({ items, locale }: GalleryGridProps) {
  const tGallery = useTranslations("gallery");
  const tCommon = useTranslations("common");
  const tEmpty = useTranslations("emptyStates");

  const [selectedCategory, setSelectedCategory] = useState<
    "all" | PublicGalleryItemDTO["category"]
  >("all");
  const [activeItem, setActiveItem] = useState<PublicGalleryItemDTO | null>(null);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);

  const availableCategories = CATEGORIES.filter((cat) =>
    items.some((item) => item.category === cat),
  );
  const filteredItems =
    selectedCategory === "all" ? items : items.filter((item) => item.category === selectedCategory);

  const openLightbox = useCallback((item: PublicGalleryItemDTO, trigger: HTMLButtonElement) => {
    lastTriggerRef.current = trigger;
    setActiveItem(item);
  }, []);

  const closeLightbox = useCallback(() => {
    dialogRef.current?.close();
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (activeItem && !dialog.open) {
      dialog.showModal();
    }

    const handleClose = () => {
      setActiveItem(null);
      requestAnimationFrame(() => {
        lastTriggerRef.current?.focus();
      });
    };

    dialog.addEventListener("close", handleClose);
    return () => dialog.removeEventListener("close", handleClose);
  }, [activeItem]);

  if (items.length === 0) {
    return (
      <p className="border border-line bg-surface p-10 text-center text-ink-muted">
        {tEmpty("noGallery")}
      </p>
    );
  }

  return (
    <div className="space-y-8">
      {availableCategories.length > 1 ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label={tGallery("eyebrow")}>
          <button
            type="button"
            aria-pressed={selectedCategory === "all"}
            onClick={() => setSelectedCategory("all")}
            className={`min-h-10 border px-4 py-2 text-sm font-semibold transition-colors ${
              selectedCategory === "all"
                ? "border-brand bg-brand text-on-brand"
                : "border-line bg-surface text-ink hover:border-accent"
            }`}
            style={{ borderRadius: "var(--theme-radius)" }}
          >
            {tGallery("allCategories")}
          </button>
          {availableCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              aria-pressed={selectedCategory === cat}
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-10 border px-4 py-2 text-sm font-semibold transition-colors ${
                selectedCategory === cat
                  ? "border-brand bg-brand text-on-brand"
                  : "border-line bg-surface text-ink hover:border-accent"
              }`}
              style={{ borderRadius: "var(--theme-radius)" }}
            >
              {tGallery(`categories.${cat}`)}
            </button>
          ))}
        </div>
      ) : null}

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {filteredItems.map((item) => {
          const title = locale === "ar" ? item.titleAr : item.titleEn;
          const caption = locale === "ar" ? item.captionAr : item.captionEn;
          return (
            <button
              key={item.id}
              type="button"
              onClick={(e) => openLightbox(item, e.currentTarget)}
              className="group flex flex-col overflow-hidden border border-line bg-surface text-start transition-colors hover:border-accent"
              style={{ borderRadius: "var(--theme-radius)" }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.media.publicUrl}
                alt={locale === "ar" ? item.media.altAr || title : item.media.altEn || title}
                className="aspect-[16/10] w-full object-cover"
              />
              <div className="p-4">
                <p className="text-xs font-semibold text-accent-text">
                  {tGallery(`categories.${item.category}`)}
                </p>
                <p className="mt-1 font-display text-lg font-bold text-ink group-hover:underline">
                  {title}
                </p>
                {caption ? <p className="mt-1 text-xs text-ink-muted">{caption}</p> : null}
              </div>
            </button>
          );
        })}
      </div>

      <dialog
        ref={dialogRef}
        aria-labelledby="gallery-lightbox-title"
        onClick={(e) => {
          if (e.target === dialogRef.current) {
            closeLightbox();
          }
        }}
        className="m-auto w-[min(52rem,94vw)] border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-brand/80"
        style={{ borderRadius: "var(--theme-radius)" }}
      >
        {activeItem ? (
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeItem.media.publicUrl}
              alt={locale === "ar" ? activeItem.media.altAr : activeItem.media.altEn}
              className="max-h-[70vh] w-full object-contain bg-brand"
            />
            <div className="flex items-start justify-between gap-4 p-6">
              <div>
                <h2 id="gallery-lightbox-title" className="font-display text-xl font-bold text-ink">
                  {locale === "ar" ? activeItem.titleAr : activeItem.titleEn}
                </h2>
                {(locale === "ar" ? activeItem.captionAr : activeItem.captionEn) ? (
                  <p className="mt-1 text-sm text-ink-muted">
                    {locale === "ar" ? activeItem.captionAr : activeItem.captionEn}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={closeLightbox}
                className="min-h-10 shrink-0 border border-line px-4 py-2 text-xs font-semibold text-ink hover:border-accent"
                style={{ borderRadius: "var(--theme-radius)" }}
              >
                {tCommon("close")}
              </button>
            </div>
          </div>
        ) : null}
      </dialog>
    </div>
  );
}
