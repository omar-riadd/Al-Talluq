import type { ComponentPropsWithoutRef } from "react";

export type BidiLtrProps = Omit<ComponentPropsWithoutRef<"bdi">, "dir">;

/**
 * Isolates LTR tokens (phone numbers, emails, C.R. numbers, tender codes, URLs, OMR values)
 * inside Arabic RTL prose so signs, slashes, and digits never visually reorder.
 */
export function BidiLtr({ children, style, ...rest }: BidiLtrProps) {
  return (
    <bdi dir="ltr" style={{ unicodeBidi: "isolate", ...style }} {...rest}>
      {children}
    </bdi>
  );
}
