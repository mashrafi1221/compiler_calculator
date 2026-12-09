import type {AstNode} from '../compiler/calculator';

interface PositionedNode {
  node: AstNode;
  x: number;
  y: number;
  children: PositionedNode[];
}

const H_STEP = 86;
const V_STEP = 76;
const PAD_X = 48;
const PAD_Y = 38;

function layoutTree(root: AstNode): {
  positioned: PositionedNode;
  width: number;
  height: number;
} {
  let leafIndex = 0;
  let maxDepth = 0;

  function assignPositions(node: AstNode, depth: number): PositionedNode {
    if (depth > maxDepth) {
      maxDepth = depth;
    }

    if (node.children.length === 0) {
      const x = PAD_X + leafIndex * H_STEP;
      const y = PAD_Y + depth * V_STEP;
      leafIndex++;
      return {node, x, y, children: []};
    }

    const placedChildren = node.children.map((child) => assignPositions(child, depth + 1));
    const firstX = placedChildren[0].x;
    const lastX = placedChildren[placedChildren.length - 1].x;
    const x = (firstX + lastX) / 2;
    const y = PAD_Y + depth * V_STEP;
    return {node, x, y, children: placedChildren};
  }

  const positioned = assignPositions(root, 0);
  const width = Math.max(320, leafIndex * H_STEP + PAD_X * 2 - H_STEP + 40);
  const height = Math.max(160, (maxDepth + 1) * V_STEP + PAD_Y);

  return {positioned, width, height};
}

function collectEdges(node: PositionedNode): Array<{from: PositionedNode; to: PositionedNode}> {
  const edges: Array<{from: PositionedNode; to: PositionedNode}> = [];
  for (const child of node.children) {
    edges.push({from: node, to: child});
    edges.push(...collectEdges(child));
  }
  return edges;
}

function collectNodes(node: PositionedNode): PositionedNode[] {
  return [node, ...node.children.flatMap(collectNodes)];
}

export function ParseTreeSvg({ast}: {ast: AstNode}) {
  const {positioned, width, height} = layoutTree(ast);
  const edges = collectEdges(positioned);
  const nodes = collectNodes(positioned);

  return (
    <div className="w-full overflow-x-auto py-2">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="mx-auto block"
        role="img"
        aria-label="Yacc expression parse tree"
      >
        {edges.map(({from, to}) => (
          <line
            key={`${from.node.id}-${to.node.id}`}
            x1={from.x}
            y1={from.y + 18}
            x2={to.x}
            y2={to.y - 18}
            stroke="#CBD5E1"
            strokeWidth="1.5"
          />
        ))}

        {nodes.map(({node, x, y}) => {
          const isLeaf = node.children.length === 0;
          const displayLabel = node.label === '- (unary)' ? '−u' : node.label;
          return (
            <g key={node.id} transform={`translate(${x}, ${y})`}>
              <rect
                x={-28}
                y={-18}
                width={56}
                height={36}
                rx={8}
                fill={isLeaf ? '#F1F5F9' : '#FFFFFF'}
                stroke={isLeaf ? '#CBD5E1' : '#0284C7'}
                strokeWidth={isLeaf ? 1 : 1.5}
              />
              <text
                x={0}
                y={-1}
                textAnchor="middle"
                dominantBaseline="central"
                className="font-mono text-[13px] font-semibold"
                fill="#0F172A"
              >
                {displayLabel}
              </text>
              {!isLeaf && (
                <text
                  x={0}
                  y={28}
                  textAnchor="middle"
                  className="font-mono text-[11px]"
                  fill="#0284C7"
                >
                  ={node.value}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
