"use client";

import NextLink from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";

import type { PublicShellLogo } from "@/lib/queries/shell";

export interface SiteHeaderProps {
  locale: AppLocale;
  companyName: string;
  logo?: PublicShellLogo | null;
  showNews: boolean;
  showGallery: boolean;
  showAdminLink: boolean;
}

interface NavItem {
  href: string;
  key: "home" | "about" | "services" | "projects" | "credentials" | "gallery" | "news" | "contact";
}

export function SiteHeader({
  locale,
  companyName,
  logo = null,
  showNews,
  showGallery,
  showAdminLink,
}: SiteHeaderProps) {
  const tNav = useTranslations("nav");
  const tCommon = useTranslations("common");
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  const toggleButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const otherLocale: AppLocale = locale === "ar" ? "en" : "ar";

  const navItems: NavItem[] = [
    { href: "/", key: "home" },
    { href: "/about", key: "about" },
    { href: "/services", key: "services" },
    { href: "/projects", key: "projects" },
    { href: "/credentials", key: "credentials" },
    ...(showGallery ? [{ href: "/gallery", key: "gallery" as const }] : []),
    ...(showNews ? [{ href: "/news", key: "news" as const }] : []),
    { href: "/contact", key: "contact" },
  ];

  const closeMenu = useCallback((returnFocus = false) => {
    setMenuOpen(false);
    if (returnFocus) {
      requestAnimationFrame(() => {
        toggleButtonRef.current?.focus();
      });
    }
  }, []);

  useEffect(() => {
    if (!menuOpen) return;

    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu(true);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen, closeMenu]);

  const isActivePath = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const logoAlt = (locale === "ar" ? logo?.altAr : logo?.altEn)?.trim() || companyName;

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/95 text-ink backdrop-blur-sm">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:start-2 focus:z-50 focus:bg-accent focus:px-4 focus:py-2 focus:font-semibold focus:text-on-accent"
      >
        {tCommon("skipToContent")}
      </a>

      <div className="theme-container flex h-20 items-center justify-between gap-4">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-3 font-semibold text-ink no-underline"
        >
          {logo?.publicUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={logo.publicUrl}
              alt={logoAlt}
              className="h-11 w-auto max-w-[120px] shrink-0 object-contain"
              data-testid="site-header-logo"
            />
          ) : (
            <span
              aria-hidden="true"
              className="grid h-10 w-10 shrink-0 place-items-center bg-accent text-on-accent"
              style={{ borderRadius: "var(--theme-radius)" }}
            >
              <svg viewBox="0 0 40 40" className="h-6 w-6" focusable="false">
                <path
                  d="M8 30 L20 9 L32 30 Z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3.2"
                />
                <line x1="14" y1="23" x2="26" y2="23" stroke="currentColor" strokeWidth="2.8" />
              </svg>
            </span>
          )}
          <span className="truncate text-sm font-bold sm:text-base">{companyName}</span>
        </Link>

        <nav
          aria-label={tCommon("menu")}
          className="ms-auto hidden items-center gap-6 lg:flex"
          data-testid="desktop-nav"
        >
          {navItems.map((item) => {
            const active = isActivePath(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`border-b-2 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "border-accent font-semibold text-ink"
                    : "border-transparent text-ink-muted hover:border-accent hover:text-ink"
                }`}
              >
                {tNav(item.key)}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-3">
          {showAdminLink ? (
            <NextLink
              href="/admin"
              className="hidden border border-line px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-accent hover:bg-accent hover:text-on-accent lg:inline-flex"
              style={{ borderRadius: "var(--theme-radius)" }}
            >
              {tNav("admin")}
            </NextLink>
          ) : null}

          <Link
            href={pathname}
            locale={otherLocale}
            aria-label={tCommon("switchLanguageAria")}
            data-testid="lang-switcher"
            className="inline-flex min-h-10 items-center border border-line px-3 py-1.5 text-sm font-semibold text-ink transition-colors hover:border-accent hover:bg-accent hover:text-on-accent"
            style={{ borderRadius: "var(--theme-radius)" }}
          >
            {tCommon("switchLanguage")}
          </Link>

          <button
            ref={toggleButtonRef}
            type="button"
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={menuOpen ? tCommon("closeMenu") : tCommon("openMenu")}
            data-testid="mobile-menu-toggle"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center border border-line text-ink lg:hidden"
            style={{ borderRadius: "var(--theme-radius)" }}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true" focusable="false">
              {menuOpen ? (
                <path
                  d="M6 6 L18 18 M18 6 L6 18"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              ) : (
                <path
                  d="M4 7 H20 M4 12 H20 M4 17 H20"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              )}
            </svg>
          </button>
        </div>
      </div>

      {menuOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-brand/60 backdrop-blur-[1px]"
            onClick={() => closeMenu(true)}
          />
          <div
            id="mobile-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={tCommon("menu")}
            data-testid="mobile-nav-drawer"
            className="fixed inset-y-0 end-0 z-50 flex w-[min(20rem,88vw)] flex-col border-s border-line bg-surface p-6 text-ink shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-line pb-4">
              <span className="font-display text-lg font-bold">{tCommon("menu")}</span>
              <button
                ref={closeButtonRef}
                type="button"
                aria-label={tCommon("closeMenu")}
                data-testid="mobile-menu-close"
                onClick={() => closeMenu(true)}
                className="inline-flex h-10 w-10 items-center justify-center border border-line text-ink"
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

            <nav aria-label={tCommon("menu")} className="mt-4 flex flex-1 flex-col gap-1">
              {navItems.map((item) => {
                const active = isActivePath(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => closeMenu(false)}
                    className={`border-s-4 px-3 py-3 text-start text-base font-medium transition-colors ${
                      active
                        ? "border-accent bg-surface-alt font-semibold text-ink"
                        : "border-transparent text-ink-muted hover:border-accent hover:text-ink"
                    }`}
                  >
                    {tNav(item.key)}
                  </Link>
                );
              })}

              {showAdminLink ? (
                <NextLink
                  href="/admin"
                  onClick={() => closeMenu(false)}
                  className="mt-2 border border-line px-3 py-2.5 text-center text-sm font-semibold text-ink hover:border-accent hover:bg-accent hover:text-on-accent"
                  style={{ borderRadius: "var(--theme-radius)" }}
                >
                  {tNav("admin")}
                </NextLink>
              ) : null}
            </nav>

            <div className="mt-4 border-t border-line pt-4">
              <Link
                href={pathname}
                locale={otherLocale}
                onClick={() => closeMenu(false)}
                className="inline-flex w-full items-center justify-center bg-accent px-4 py-2.5 text-sm font-semibold text-on-accent"
                style={{ borderRadius: "var(--theme-radius)" }}
              >
                {tCommon("switchLanguage")}
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
