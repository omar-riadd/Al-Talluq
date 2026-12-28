import type { AppLocale } from "@/i18n/routing";
import type { PublicOrgNodeDTO } from "@/lib/queries/public";

export interface OrgChartProps {
  nodes: PublicOrgNodeDTO[];
  locale: AppLocale;
}

interface TreeNode {
  node: PublicOrgNodeDTO;
  children: TreeNode[];
}

function buildOrgTree(nodes: PublicOrgNodeDTO[]): TreeNode[] {
  const visibleIds = new Set(nodes.map((n) => n.id));
  const byParent = new Map<string | null, PublicOrgNodeDTO[]>();

  for (const item of nodes) {
    const effectiveParentId =
      item.parentId && visibleIds.has(item.parentId) && item.parentId !== item.id
        ? item.parentId
        : null;
    const list = byParent.get(effectiveParentId) ?? [];
    list.push(item);
    byParent.set(effectiveParentId, list);
  }

  const visited = new Set<string>();
  const buildBranch = (parentId: string | null, depth: number): TreeNode[] => {
    if (depth > 8) return [];
    const items = byParent.get(parentId) ?? [];
    const result: TreeNode[] = [];
    for (const node of items) {
      if (visited.has(node.id)) continue;
      visited.add(node.id);
      result.push({
        node,
        children: buildBranch(node.id, depth + 1),
      });
    }
    return result;
  };

  return buildBranch(null, 0);
}

function OrgTreeBranch({
  branch,
  locale,
  depth,
}: {
  branch: TreeNode;
  locale: AppLocale;
  depth: number;
}) {
  const title = locale === "ar" ? branch.node.titleAr : branch.node.titleEn;
  const department = locale === "ar" ? branch.node.departmentAr : branch.node.departmentEn;

  return (
    <li className="space-y-3">
      <div
        className={`border p-4 ${
          depth === 0
            ? "border-accent bg-brand text-on-brand"
            : depth === 1
              ? "border-line bg-surface text-ink"
              : "border-line bg-paper text-ink"
        }`}
        style={{ borderRadius: "var(--theme-radius)" }}
      >
        <p className="font-display text-base font-bold">{title}</p>
        {department ? (
          <p className={`mt-1 text-xs ${depth === 0 ? "text-on-brand/80" : "text-ink-muted"}`}>
            {department}
          </p>
        ) : null}
      </div>

      {branch.children.length > 0 ? (
        <ul
          className={
            depth === 0
              ? "grid gap-4 border-s-2 border-accent/60 ps-4 md:grid-cols-2 lg:grid-cols-3"
              : "space-y-2 border-s-2 border-line ps-4"
          }
        >
          {branch.children.map((child) => (
            <OrgTreeBranch key={child.node.id} branch={child} locale={locale} depth={depth + 1} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export function OrgChart({ nodes, locale }: OrgChartProps) {
  const roots = buildOrgTree(nodes);
  if (roots.length === 0) return null;

  return (
    <ul className="space-y-6" data-testid="org-chart-tree">
      {roots.map((root) => (
        <OrgTreeBranch key={root.node.id} branch={root} locale={locale} depth={0} />
      ))}
    </ul>
  );
}
