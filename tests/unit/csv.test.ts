import { describe, expect, it } from "vitest";
import { buildFormulaSafeCsv, sanitizeCsvCell } from "@/lib/security/csv";

describe("Formula-safe CSV serialization", () => {
  it("prefixes cells starting with =, +, -, @, tab, or CR (even after leading spaces) with a single quote", () => {
    expect(sanitizeCsvCell("=SUM(A1:A5)")).toBe("'=SUM(A1:A5)");
    expect(sanitizeCsvCell("+96892244228")).toBe("'+96892244228");
    expect(sanitizeCsvCell("-10+20")).toBe("'-10+20");
    expect(sanitizeCsvCell("@cmd|'/C calc'!A0")).toBe("'@cmd|'/C calc'!A0");
    expect(sanitizeCsvCell("\t=1+1")).toBe("'\t=1+1");
    expect(sanitizeCsvCell("\r=1+1")).toBe(`"'\r=1+1"`);
    expect(sanitizeCsvCell('   =HYPERLINK("https://evil.example")')).toBe(
      `"'   =HYPERLINK(""https://evil.example"")"`,
    );
  });

  it("handles quotes, commas, newlines, and nullish values per RFC-4180", () => {
    expect(sanitizeCsvCell(null)).toBe("");
    expect(sanitizeCsvCell(undefined)).toBe("");
    expect(sanitizeCsvCell("Plain Name")).toBe("Plain Name");
    expect(sanitizeCsvCell('Salalah, "Dhofar"')).toBe('"Salalah, ""Dhofar"""');
    expect(sanitizeCsvCell("Line 1\nLine 2")).toBe('"Line 1\nLine 2"');
  });

  it("builds a complete CRLF-delimited CSV table", () => {
    const csv = buildFormulaSafeCsv(
      ["Name", "Formula"],
      [
        ["Jane Test", "=1+1"],
        ["John, Doe", "+cmd"],
      ],
    );
    expect(csv).toBe("Name,Formula\r\nJane Test,'=1+1\r\n\"John, Doe\",'+cmd\r\n");
  });
});
