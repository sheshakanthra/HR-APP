import { memo } from "react";
import { departmentStyle } from "../../lib/departments";
import { linkPath, type OrgLayout } from "../../lib/orgLayout";
import { cx } from "../ui";

/**
 * The quiet part of the map: rings, every line, every person. It never changes
 * while you explore; whatever is in focus is drawn over the top.
 */
export default memo(function OrgBackdrop({ layout, dimmed }: { layout: OrgLayout; dimmed: boolean }) {
  return (
    <g aria-hidden="true">
      {layout.rings.map((r) => (
        <circle key={r} r={r} fill="none" className="stroke-border" strokeWidth={1} opacity={0.5} />
      ))}
      <g className={cx("transition-opacity duration-200", dimmed ? "opacity-[0.62]" : "opacity-100")}>
        {layout.people.map(
          (p) =>
            p.parent && (
              <path
                key={p.node.id}
                d={linkPath(p)}
                fill="none"
                className="stroke-border-strong"
                strokeWidth={1}
                opacity={0.45}
              />
            )
        )}
        {layout.people.map((p) => (
          <circle
            key={p.node.id}
            cx={p.x}
            cy={p.y}
            r={p.dot}
            className="dept-fill"
            style={departmentStyle(p.node.department_name)}
          />
        ))}
      </g>
    </g>
  );
});
