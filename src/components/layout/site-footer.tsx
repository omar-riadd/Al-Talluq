import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { BidiLtr } from "@/lib/format";
import type { PublicShellSettings } from "@/lib/queries/shell";

export interface SiteFooterProps {
  locale: AppLocale;
  settings: PublicShellSettings;
}

export async function SiteFooter({ locale, settings }: SiteFooterProps) {
  const tCommon = await getTranslations({ locale, namespace: "common" });
  const tNav = await getTranslations({ locale, namespace: "nav" });
  const tFooter = await getTranslations({ locale, namespace: "footer" });

  const companyName = locale === "ar" ? settings.companyNameAr : settings.companyNameEn;
  const address = locale === "ar" ? settings.addressAr : settings.addressEn;
  const telHref = `tel:${settings.phone.replace(/\s+/g, "")}`;
  const currentYear = new Date().getUTCFullYear();

  const quickLinks = [
    { href: "/", label: tNav("home") },
    { href: "/about", label: tNav("about") },
    { href: "/services", label: tNav("services") },
    { href: "/projects", label: tNav("projects") },
    { href: "/credentials", label: tNav("credentials") },
    ...(settings.showGallerySection ? [{ href: "/gallery", label: tNav("gallery") }] : []),
    ...(settings.showNewsSection ? [{ href: "/news", label: tNav("news") }] : []),
    { href: "/contact", label: tNav("contact") },
  ];

  return (
    <footer className="border-t border-line bg-brand text-on-brand">
      <div className="theme-container grid gap-10 py-12 md:grid-cols-3">
        <div className="space-y-3">
          <h2 className="font-display text-lg font-bold text-on-brand">{companyName}</h2>
          <p className="text-sm text-on-brand/85">{address}</p>
          {settings.poBox || settings.postalCode ? (
            <p className="text-sm text-on-brand/80">
              {settings.poBox ? (
                <>
                  {tCommon("poBoxLabel")}: <BidiLtr>{settings.poBox}</BidiLtr>
                </>
              ) : null}
              {settings.poBox && settings.postalCode ? " · " : null}
              {settings.postalCode ? (
                <>
                  {tCommon("postalCodeLabel")}: <BidiLtr>{settings.postalCode}</BidiLtr>
                </>
              ) : null}
            </p>
          ) : null}
          <p className="text-sm text-on-brand/85">
            {tCommon("crLabel")}: <BidiLtr>{settings.crNumber}</BidiLtr>
            {settings.vatNumber ? (
              <>
                {" · "}
                {tCommon("vatLabel")}: <BidiLtr>{settings.vatNumber}</BidiLtr>
              </>
            ) : null}
          </p>
        </div>

        <div>
          <h2 className="font-display text-base font-bold text-brand-accent">
            {tFooter("quickLinks")}
          </h2>
          <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            {quickLinks.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="text-on-brand/85 transition-colors hover:text-brand-accent"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-3">
          <h2 className="font-display text-base font-bold text-brand-accent">
            {tFooter("contactInfo")}
          </h2>
          <p className="text-sm text-on-brand/90">
            {tCommon("phoneLabel")}:{" "}
            <a
              href={telHref}
              className="underline-offset-4 hover:text-brand-accent hover:underline"
            >
              <BidiLtr>{settings.phone}</BidiLtr>
            </a>
          </p>
          <div className="pt-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-on-brand/70">
              {tFooter("legal")}
            </h3>
            <ul className="mt-2 space-y-1 text-sm">
              <li>
                <Link
                  href="/privacy"
                  className="text-on-brand/85 underline-offset-4 hover:text-brand-accent hover:underline"
                >
                  {tNav("privacy")}
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="border-t border-on-brand/15">
        <div className="theme-container flex flex-wrap items-center justify-between gap-3 py-5 text-xs text-on-brand/75">
          <p>
            © <BidiLtr>{`${settings.foundedYear}–${currentYear}`}</BidiLtr> {companyName}.{" "}
            {tFooter("rightsReserved")}
          </p>
          <p>{tFooter("salalahOman")}</p>
        </div>
      </div>
    </footer>
  );
}
