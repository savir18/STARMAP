export type ViewName = "map" | "planetarium" | "horizon" | "space" | "objects";

const NAMES: Record<ViewName, string> = { map: "#map", planetarium: "#planetarium", horizon: "#tonight", space: "#3d", objects: "#objects" };

export function hashForView(v: ViewName): string { return NAMES[v]; }

export function viewFromHash(hash: string): ViewName | null {
  const hit = (Object.entries(NAMES) as [ViewName, string][]).find(([, h]) => h === hash.split("/")[0]);
  return hit ? hit[0] : null;
}
/** "#objects/m31" is the page of one object. */
export const objectFromHash = (hash: string): string | null => /^#objects\/([a-z0-9-]+)$/.exec(hash)?.[1] ?? null;
