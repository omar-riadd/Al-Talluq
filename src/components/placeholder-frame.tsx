import type { ComponentPropsWithoutRef } from "react";

export type PlaceholderVariant =
  "hero" | "construction" | "landscaping" | "infrastructure" | "logo" | "general";

export interface PlaceholderFrameProps extends ComponentPropsWithoutRef<"figure"> {
  variant?: PlaceholderVariant;
  label: string;
  aspectClassName?: string;
  /**
   * Renders a subtle `[PLACEHOLDER]` badge in non-production preview builds
   * so unconfirmed media slots are unmistakably identifiable before M6 replacement.
   */
  showPreviewBadge?: boolean;
}

function PlaceholderGraphic({ variant }: { variant: PlaceholderVariant }) {
  switch (variant) {
    case "construction":
      return (
        <svg viewBox="0 0 640 400" className="h-full w-full" aria-hidden="true" focusable="false">
          <rect width="640" height="400" fill="var(--theme-brand)" />
          <g stroke="var(--theme-brand-accent)" strokeWidth="2" opacity="0.35">
            <line x1="0" y1="80" x2="640" y2="80" />
            <line x1="0" y1="160" x2="640" y2="160" />
            <line x1="0" y1="240" x2="640" y2="240" />
            <line x1="0" y1="320" x2="640" y2="320" />
            <line x1="160" y1="0" x2="160" y2="400" />
            <line x1="320" y1="0" x2="320" y2="400" />
            <line x1="480" y1="0" x2="480" y2="400" />
          </g>
          <rect
            x="170"
            y="130"
            width="180"
            height="190"
            fill="none"
            stroke="var(--theme-brand-accent)"
            strokeWidth="4"
          />
          <rect
            x="350"
            y="180"
            width="120"
            height="140"
            fill="none"
            stroke="var(--theme-on-brand)"
            strokeWidth="3"
            opacity="0.7"
          />
          <line
            x1="120"
            y1="320"
            x2="520"
            y2="320"
            stroke="var(--theme-brand-accent)"
            strokeWidth="4"
          />
        </svg>
      );
    case "landscaping":
      return (
        <svg viewBox="0 0 640 400" className="h-full w-full" aria-hidden="true" focusable="false">
          <rect width="640" height="400" fill="var(--theme-brand)" />
          <path
            d="M0 300 Q160 220 320 280 T640 260 L640 400 L0 400 Z"
            fill="var(--theme-brand-accent)"
            opacity="0.22"
          />
          <circle
            cx="240"
            cy="210"
            r="54"
            fill="none"
            stroke="var(--theme-brand-accent)"
            strokeWidth="3.5"
          />
          <line
            x1="240"
            y1="210"
            x2="240"
            y2="320"
            stroke="var(--theme-brand-accent)"
            strokeWidth="4"
          />
          <circle
            cx="400"
            cy="235"
            r="38"
            fill="none"
            stroke="var(--theme-on-brand)"
            strokeWidth="3"
            opacity="0.7"
          />
          <line
            x1="400"
            y1="235"
            x2="400"
            y2="320"
            stroke="var(--theme-on-brand)"
            strokeWidth="3"
            opacity="0.7"
          />
        </svg>
      );
    case "infrastructure":
      return (
        <svg viewBox="0 0 640 400" className="h-full w-full" aria-hidden="true" focusable="false">
          <rect width="640" height="400" fill="var(--theme-brand)" />
          <path
            d="M120 340 L270 110 L370 110 L520 340 Z"
            fill="none"
            stroke="var(--theme-brand-accent)"
            strokeWidth="4"
          />
          <line
            x1="320"
            y1="130"
            x2="320"
            y2="330"
            stroke="var(--theme-on-brand)"
            strokeWidth="4"
            strokeDasharray="18 14"
            opacity="0.75"
          />
        </svg>
      );
    case "logo":
      return (
        <svg viewBox="0 0 120 120" className="h-full w-full" aria-hidden="true" focusable="false">
          <rect width="120" height="120" fill="var(--theme-accent)" />
          <path
            d="M28 84 L60 28 L92 84 Z"
            fill="none"
            stroke="var(--theme-on-accent)"
            strokeWidth="7"
          />
          <line x1="43" y1="66" x2="77" y2="66" stroke="var(--theme-on-accent)" strokeWidth="6" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 640 400" className="h-full w-full" aria-hidden="true" focusable="false">
          <rect width="640" height="400" fill="var(--theme-brand)" />
          <rect
            x="40"
            y="40"
            width="560"
            height="320"
            fill="none"
            stroke="var(--theme-brand-accent)"
            strokeWidth="2"
            strokeDasharray="10 8"
            opacity="0.55"
          />
          <circle
            cx="320"
            cy="200"
            r="68"
            fill="none"
            stroke="var(--theme-brand-accent)"
            strokeWidth="3.5"
          />
        </svg>
      );
  }
}

export function PlaceholderFrame({
  variant = "general",
  label,
  aspectClassName = "aspect-[16/10]",
  showPreviewBadge = process.env.NODE_ENV !== "production",
  className = "",
  ...rest
}: PlaceholderFrameProps) {
  return (
    <figure
      role="img"
      aria-label={label}
      className={`relative overflow-hidden border border-line bg-brand text-on-brand ${aspectClassName} ${className}`.trim()}
      style={{ borderRadius: "var(--theme-radius)" }}
      {...rest}
    >
      <PlaceholderGraphic variant={variant} />
      {showPreviewBadge ? (
        <figcaption className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-brand/85 px-3 py-2 text-xs text-on-brand">
          <span className="truncate">{label}</span>
          <span className="shrink-0 border border-brand-accent px-1.5 py-0.5 font-semibold text-brand-accent">
            [PLACEHOLDER]
          </span>
        </figcaption>
      ) : null}
    </figure>
  );
}
