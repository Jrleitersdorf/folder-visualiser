import { useEffect, useMemo, useRef, useState } from "react";
import * as d3 from "d3";
import type { LayoutType, FolderNode, Permission } from "@shared/types";
import {
  computeLayout,
  type LayoutResult,
  type PositionedNode,
} from "@shared/layout";
import { dotColor, type ColorScheme } from "@/lib/palette";

type RadialPoint = { angle: number; radius: number };
type RadialLink = { source: RadialPoint; target: RadialPoint };
type VerticalPoint = { x: number; y: number };
type VerticalLink = { source: VerticalPoint; target: VerticalPoint };

interface Props {
  folders: FolderNode[];
  rootId: string | null;
  layoutType: LayoutType;
  scheme: ColorScheme;
  isDark: boolean;
  /** When defined, render nodes tinted by permission instead of depth. */
  permissionMode?: {
    getPermission: (folderId: string) => Permission | null;
    onFolderClick: (folderId: string) => void;
  };
  onZipDrop?: (file: File) => void;
}

export function TreeView({
  folders,
  rootId,
  layoutType,
  scheme,
  isDark,
  permissionMode,
  onZipDrop,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const gRef = useRef<SVGGElement>(null);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  // ResizeObserver for responsive SVG.
  useEffect(() => {
    if (!containerRef.current) return;
    const ro = new ResizeObserver((entries) => {
      for (const e of entries) {
        const { width, height } = e.contentRect;
        setSize({ w: Math.max(400, width), h: Math.max(300, height) });
      }
    });
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  const layout: LayoutResult = useMemo(
    () => computeLayout(folders, rootId, layoutType),
    [folders, rootId, layoutType],
  );

  // Center the layout's bounding box and pick an initial zoom that fits.
  const initialTransform = useMemo(() => {
    const { minX, maxX, minY, maxY } = layout.bounds;
    const w = maxX - minX || 1;
    const h = maxY - minY || 1;
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const padding = 80;
    const k = Math.min(
      (size.w - padding * 2) / w,
      (size.h - padding * 2) / h,
      1,
    );
    return {
      x: size.w / 2 - cx * k,
      y: size.h / 2 - cy * k,
      k: Math.max(0.1, k),
    };
  }, [layout.bounds, size]);

  // d3-zoom on the SVG, applying transforms to the inner <g>.
  useEffect(() => {
    if (!svgRef.current || !gRef.current) return;
    const svg = d3.select(svgRef.current);
    const g = d3.select(gRef.current);

    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.05, 8])
      .on("zoom", (e) => {
        g.attr("transform", e.transform.toString());
      });

    svg.call(zoom);
    svg.call(
      zoom.transform,
      d3.zoomIdentity
        .translate(initialTransform.x, initialTransform.y)
        .scale(initialTransform.k),
    );

    return () => {
      svg.on(".zoom", null);
    };
  }, [initialTransform]);

  const lineColor = isDark ? "#52525b" : "#a1a1aa";
  const textColor = isDark ? "#f4f4f5" : "#18181b";
  const strokeColor = isDark ? "#0a0a0a" : "#ffffff";

  // Path generator differs by layout type.
  const linkPath = useMemo(() => {
    if (layoutType === "radial") {
      return (s: PositionedNode, t: PositionedNode) => {
        const radial = d3
          .linkRadial<RadialLink, RadialPoint>()
          .angle((d) => d.angle)
          .radius((d) => d.radius);
        const sR = Math.hypot(s.x, s.y);
        const tR = Math.hypot(t.x, t.y);
        return (
          radial({
            source: { angle: s.angle ?? 0, radius: sR },
            target: { angle: t.angle ?? 0, radius: tR },
          }) ?? ""
        );
      };
    }
    return (s: PositionedNode, t: PositionedNode) => {
      const link = d3
        .linkVertical<VerticalLink, VerticalPoint>()
        .x((d) => d.x)
        .y((d) => d.y);
      return (
        link({ source: { x: s.x, y: s.y }, target: { x: t.x, y: t.y } }) ?? ""
      );
    };
  }, [layoutType]);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (!onZipDrop) return;
    const file = Array.from(e.dataTransfer.files).find((f) =>
      f.name.toLowerCase().endsWith(".zip"),
    );
    if (file) onZipDrop(file);
  };

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden bg-background"
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
    >
      <svg
        ref={svgRef}
        width={size.w}
        height={size.h}
        className="absolute inset-0 cursor-grab active:cursor-grabbing"
      >
        <g ref={gRef}>
          {/* Edges */}
          <g
            fill="none"
            stroke={lineColor}
            strokeOpacity={0.6}
            strokeWidth={1.2}
          >
            {layout.edges.map((edge, i) => (
              <path key={i} d={linkPath(edge.source, edge.target)} />
            ))}
          </g>

          {/* Nodes */}
          <g>
            {layout.nodes.map((n) => {
              const perm = permissionMode?.getPermission(n.id) ?? null;
              const fill = permissionMode
                ? perm
                  ? scheme.permissionColors[perm]
                  : scheme.permissionColors.unassigned
                : dotColor(scheme, n.depth);
              const isHovered = hoveredId === n.id;
              return (
                <g
                  key={n.id}
                  transform={`translate(${n.x}, ${n.y})`}
                  className={permissionMode ? "cursor-pointer" : ""}
                  onMouseEnter={() => setHoveredId(n.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => permissionMode?.onFolderClick(n.id)}
                >
                  <circle
                    r={isHovered ? 6 : 4.5}
                    fill={fill}
                    stroke={strokeColor}
                    strokeWidth={1.2}
                  />
                  <NodeLabel
                    name={n.name}
                    angle={n.angle}
                    layoutType={layoutType}
                    textColor={textColor}
                    strokeColor={strokeColor}
                  />
                </g>
              );
            })}
          </g>
        </g>
      </svg>

      {dragOver && (
        <div className="pointer-events-none absolute inset-4 rounded-lg border-2 border-dashed border-primary bg-primary/5" />
      )}

      {folders.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="rounded-lg border-2 border-dashed border-muted-foreground/30 bg-card/50 px-12 py-8 text-center">
            <p className="text-lg font-medium text-muted-foreground">
              Drag a ZIP file here, or click "Upload ZIP" above
            </p>
            <p className="mt-1 text-sm text-muted-foreground/70">
              Folder hierarchies render as an interactive tree
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function NodeLabel({
  name,
  angle,
  layoutType,
  textColor,
  strokeColor,
}: {
  name: string;
  angle: number | undefined;
  layoutType: LayoutType;
  textColor: string;
  strokeColor: string;
}) {
  if (layoutType === "radial" && angle !== undefined) {
    const a = angle;
    const onLeftHalf = a >= Math.PI;
    const rotateDeg = (a * 180) / Math.PI - 90;
    const flip = onLeftHalf ? 180 : 0;
    return (
      <text
        transform={`rotate(${rotateDeg}) translate(0,0) rotate(${flip})`}
        x={onLeftHalf ? -10 : 10}
        dy="0.32em"
        textAnchor={onLeftHalf ? "end" : "start"}
        fontSize={11}
        fill={textColor}
        stroke={strokeColor}
        strokeWidth={3}
        paintOrder="stroke"
        style={{ pointerEvents: "none", userSelect: "none" }}
      >
        {name}
      </text>
    );
  }
  return (
    <text
      y={18}
      textAnchor="middle"
      fontSize={11}
      fill={textColor}
      stroke={strokeColor}
      strokeWidth={3}
      paintOrder="stroke"
      style={{ pointerEvents: "none", userSelect: "none" }}
    >
      {name}
    </text>
  );
}
