import { useId } from 'react';
import type { DiagramSpec } from '../../types/workspace';

function trimLabel(label: string, max = 20): string {
  const clean = label.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

function ArrowDefs({ id }: { id: string }) {
  return (
    <defs>
      <marker id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M 0 0 L 10 5 L 0 10 z" fill="#40E0D0" />
      </marker>
    </defs>
  );
}

function Box({
  x,
  y,
  w,
  h,
  label,
  group,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  group?: string;
}) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={12}
        fill="#FFFFFF"
        stroke="#E2E8F0"
        strokeWidth={1}
      />
      <rect x={x} y={y} width={3.5} height={h} rx={2} fill="#00BFFF" />
      <text
        x={x + w / 2 + 2}
        y={y + h / 2}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={12.5}
        fontWeight={600}
        fill="#0F172A"
        fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
      >
        {label}
      </text>
      {group ? (
        <text
          x={x + w - 14}
          y={y + 13}
          textAnchor="end"
          fontSize={9}
          fontWeight={600}
          fill="#64748B"
          letterSpacing="0.08em"
          fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
        >
          {group.toUpperCase()}
        </text>
      ) : null}
    </g>
  );
}

export function DiagramView({ diagram }: { diagram: DiagramSpec }) {
  const rawId = useId();
  const markerId = `lc-arrow-${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const nodes = (diagram.nodes || []).slice(0, 10);
  if (nodes.length === 0) return null;

  if (diagram.type === 'layers') {
    const width = 720;
    const rowH = 64;
    const height = nodes.length * rowH + 24;
    return (
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full"
        role="img"
        aria-label={diagram.title}
      >
        <ArrowDefs id={markerId} />
        {nodes.map((node, i) => (
          <Box
            key={node.id}
            x={40}
            y={16 + i * rowH}
            w={500}
            h={44}
            label={trimLabel(node.label, 42)}
            group={node.group}
          />
        ))}
      </svg>
    );
  }

  if (diagram.type === 'cycle') {
    const cx = 250;
    const cy = 185;
    const radius = 122;
    const positions = nodes.map((_, i) => {
      const angle = (-90 + (360 / nodes.length) * i) * (Math.PI / 180);
      return { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
    });
    return (
      <svg
        viewBox="0 0 500 370"
        className="h-auto w-full"
        role="img"
        aria-label={diagram.title}
      >
        <ArrowDefs id={markerId} />
        {positions.map((p, i) => {
          const next = positions[(i + 1) % positions.length];
          if (i === positions.length - 1 && nodes.length < 3) return null;
          return (
            <line
              key={`edge-${nodes[i].id}`}
              x1={p.x}
              y1={p.y}
              x2={next.x}
              y2={next.y}
              stroke="#40E0D0"
              strokeWidth={1.6}
              markerEnd={`url(#${markerId})`}
              opacity={0.85}
            />
          );
        })}
        {nodes.map((node, i) => (
          <Box
            key={node.id}
            x={positions[i].x - 62}
            y={positions[i].y - 20}
            w={124}
            h={40}
            label={trimLabel(node.label, 16)}
          />
        ))}
      </svg>
    );
  }

  // flow
  const cols = nodes.length <= 5 ? nodes.length : Math.ceil(nodes.length / 2);
  const rows = Math.ceil(nodes.length / cols);
  const boxW = 126;
  const boxH = 44;
  const gapX = 26;
  const gapY = 44;
  const width = cols * boxW + (cols - 1) * gapX + 36;
  const height = rows * boxH + (rows - 1) * gapY + 40;
  const pos = nodes.map((_, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    return { x: 18 + col * (boxW + gapX), y: 20 + row * (boxH + gapY) };
  });
  const edges: Array<{ from: string; to: string; label?: string }> =
    diagram.edges && diagram.edges.length > 0
      ? diagram.edges
      : nodes.slice(0, -1).map((n, i) => ({ from: n.id, to: nodes[i + 1].id }));

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-auto w-full"
      role="img"
      aria-label={diagram.title}
    >
      <ArrowDefs id={markerId} />
      {edges.map((edge, i) => {
        const fromIdx = nodes.findIndex((n) => n.id === edge.from);
        const toIdx = nodes.findIndex((n) => n.id === edge.to);
        if (fromIdx < 0 || toIdx < 0) return null;
        const a = pos[fromIdx];
        const b = pos[toIdx];
        const ax = a.x + boxW / 2;
        const ay = a.y + boxH / 2;
        const bx = b.x + boxW / 2;
        const by = b.y + boxH / 2;
        return (
          <g key={`edge-${i}`}>
            <line
              x1={ax}
              y1={ay}
              x2={bx}
              y2={by}
              stroke="#40E0D0"
              strokeWidth={1.6}
              markerEnd={`url(#${markerId})`}
              opacity={0.85}
            />
            {edge.label ? (
              <text
                x={(ax + bx) / 2}
                y={(ay + by) / 2 - 6}
                textAnchor="middle"
                fontSize={9.5}
                fill="#64748B"
                fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
              >
                {trimLabel(edge.label, 14)}
              </text>
            ) : null}
          </g>
        );
      })}
      {nodes.map((node, i) => (
        <Box
          key={node.id}
          x={pos[i].x}
          y={pos[i].y}
          w={boxW}
          h={boxH}
          label={trimLabel(node.label, 16)}
        />
      ))}
    </svg>
  );
}
