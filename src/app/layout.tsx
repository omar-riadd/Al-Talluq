import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Al-Ta'lluq Golden Trad. & Cont. Est.",
  description: "مؤسسة التألق الذهبية للتجارة والمقاولات — Al-Ta'lluq Golden Trad. & Cont. Est.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
