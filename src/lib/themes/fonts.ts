import {
  Alexandria,
  Almarai,
  IBM_Plex_Sans_Arabic,
  Lalezar,
  Markazi_Text,
  Noto_Kufi_Arabic,
  Readex_Pro,
} from "next/font/google";

export const alexandria = Alexandria({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "600", "700"],
  variable: "--font-alexandria",
  display: "swap",
});

export const ibmPlexSansArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "700"],
  variable: "--font-ibm-plex-arabic",
  display: "swap",
});

export const notoKufiArabic = Noto_Kufi_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["500", "700", "800"],
  variable: "--font-noto-kufi-arabic",
  display: "swap",
});

export const markaziText = Markazi_Text({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600"],
  variable: "--font-markazi-text",
  display: "swap",
});

export const readexPro = Readex_Pro({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "600"],
  variable: "--font-readex-pro",
  display: "swap",
});

export const almarai = Almarai({
  subsets: ["arabic"],
  weight: ["400", "700", "800"],
  variable: "--font-almarai",
  display: "swap",
});

export const lalezar = Lalezar({
  subsets: ["arabic", "latin"],
  weight: "400",
  variable: "--font-lalezar",
  display: "swap",
});

export const THEME_FONT_CLASSNAMES = [
  alexandria.variable,
  ibmPlexSansArabic.variable,
  notoKufiArabic.variable,
  markaziText.variable,
  readexPro.variable,
  almarai.variable,
  lalezar.variable,
].join(" ");
