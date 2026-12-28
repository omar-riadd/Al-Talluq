import { getTranslations, setRequestLocale } from "next-intl/server";
import { BidiLtr } from "@/lib/format";

export default async function LocaleHomePage({
  params,
}: Readonly<{
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("common");

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8 text-center">
      <h1 className="text-2xl font-bold">{t("companyName")}</h1>
      <p className="mt-2 text-sm opacity-80">
        {t("crLabel")}: <BidiLtr>1066362</BidiLtr>
      </p>
    </main>
  );
}
