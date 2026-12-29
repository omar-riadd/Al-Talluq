import { serializeJsonLd } from "@/lib/seo/json-ld";

export interface JsonLdProps {
  data: Record<string, unknown>;
}

/**
 * Renders JSON-LD structured data using a plain React 19 text child
 * (no raw HTML injection) with script-breakout characters escaped.
 */
export function JsonLd({ data }: JsonLdProps) {
  return <script type="application/ld+json">{serializeJsonLd(data)}</script>;
}
