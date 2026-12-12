import type { CSSProperties } from "react";

// Hues (degrees) spread so neighbouring departments on the org map stay distinct.
const HUES: Record<string, number> = {
  "Customer Success": 165,
  Design: 330,
  Engineering: 235,
  Finance: 85,
  IT: 205,
  Legal: 300,
  Marketing: 45,
  "People & HR": 15,
  Product: 270,
  Sales: 125,
};

/** A department always gets the same hue, including ones added later. */
function departmentHue(name: string | null | undefined): number {
  if (!name) return 210;
  if (name in HUES) return HUES[name];
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) % 360;
  return hash;
}

/** Inline style for the .dept-* classes in index.css. */
export function departmentStyle(name: string | null | undefined): CSSProperties {
  return { "--hue": departmentHue(name) } as CSSProperties;
}

/** The department, unless the job title already says it ("Analyst, Design"). */
export function unsaidDepartment(title: string, department: string | null): string | null {
  return department && !title.toLowerCase().includes(department.toLowerCase()) ? department : null;
}
