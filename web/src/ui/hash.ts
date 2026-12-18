export type ViewName = "map" | "planetarium" | "horizon" | "space" | "objects";

const NAMES: Record<ViewName, string> = { map: "#map", planetarium: "#planetarium", horizon: "#tonight", space: "#3d", objects: "#objects" };

export function hashForView(v: ViewName): string { return NAMES[v]; }

export function viewFromHash(hash: string): ViewName | null {
  const hit = (Object.entries(NAMES) as [ViewName, string][]).find(([, h]) => h === hash);
  return hit ? hit[0] : null;
}
