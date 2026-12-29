import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export default function LocaleNotFoundPage() {
  const tErrors = useTranslations("errors");
  const tCommon = useTranslations("common");

  return (
    <main className="theme-container flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <p className="font-display text-5xl font-bold text-accent-text">404</p>
      <h1 className="mt-4 font-display text-3xl font-bold text-ink">{tErrors("notFoundTitle")}</h1>
      <p className="mt-3 max-w-md text-base text-ink-muted">{tErrors("notFoundDescription")}</p>
      <Link
        href="/"
        className="mt-8 inline-flex min-h-11 items-center bg-accent px-6 py-2.5 text-sm font-bold text-on-accent"
        style={{ borderRadius: "var(--theme-radius)" }}
      >
        {tCommon("backToHome")}
      </Link>
    </main>
  );
}
