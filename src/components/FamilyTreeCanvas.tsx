import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Edge,
  type Node,
} from '@xyflow/react';
import {useCallback, useEffect, useMemo, useRef} from 'react';
import type {NormalizedFamily, RelationshipResult} from '../types/family';
import {buildFamilyGraph, type FamilyNodeData} from '../utils/layoutTree';
import {FamilyMemberNode} from './FamilyMemberNode';

const nodeTypes = {
  familyMember: FamilyMemberNode,
};

interface InnerCanvasProps {
  family: NormalizedFamily;
  selectedMemberId: string | null;
  pathFromId: string | null;
  pathToId: string | null;
  relationship: RelationshipResult | null;
  layoutNonce: number;
  onSelectMember: (id: string) => void;
}

function FamilyTreeCanvasInner({
  family,
  selectedMemberId,
  pathFromId,
  pathToId,
  relationship,
  layoutNonce,
  onSelectMember,
}: InnerCanvasProps) {
  const {fitView} = useReactFlow();
  const hasFittedInitial = useRef(false);

  const layout = useMemo(
    () =>
      buildFamilyGraph(family, {
        selectedMemberId,
        pathFromId,
        pathToId,
        relationship,
      }),
    [family, selectedMemberId, pathFromId, pathToId, relationship]
  );

  const [nodes, setNodes, onNodesChange] = useNodesState<Node<FamilyNodeData>>(layout.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(layout.edges);

  // Preserve manual drag positions across selection/highlight updates,
  // but reset positions cleanly when layoutNonce or family dataset changes.
  const prevNonceRef = useRef(layoutNonce);
  const prevFamilyRef = useRef(family);

  useEffect(() => {
    const forceReset =
      prevNonceRef.current !== layoutNonce || prevFamilyRef.current !== family;
    prevNonceRef.current = layoutNonce;
    prevFamilyRef.current = family;

    if (forceReset) {
      setNodes(layout.nodes);
      hasFittedInitial.current = false;
    } else {
      setNodes((current) => {
        const currentPos = new Map(current.map((n) => [n.id, n.position]));
        return layout.nodes.map((node) => ({
          ...node,
          position: currentPos.get(node.id) ?? node.position,
        }));
      });
    }
    setEdges(layout.edges);
  }, [layout, layoutNonce, family, setNodes, setEdges]);

  // Fit full view on initial mount or dataset reset
  useEffect(() => {
    if (!hasFittedInitial.current && nodes.length > 0) {
      hasFittedInitial.current = true;
      const timer = setTimeout(() => {
        fitView({padding: 0.14, duration: 240});
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [nodes.length, layoutNonce, family, fitView]);

  // Smoothly focus camera onto shortest path whenever both endpoints are resolved
  const pathKey = relationship?.connected ? relationship.pathNodeIds.join('|') : '';
  useEffect(() => {
    if (!pathKey || !relationship || !pathFromId || !pathToId) return;
    const timer = setTimeout(() => {
      fitView({
        nodes: relationship.pathNodeIds.map((id) => ({id})),
        padding: 0.38,
        maxZoom: 1.05,
        duration: 380,
      });
    }, 80);
    return () => clearTimeout(timer);
  }, [pathKey, pathFromId, pathToId, relationship, fitView]);

  const handleNodeClick = useCallback(
    (_event: React.MouseEvent, node: Node) => {
      onSelectMember(node.id);
    },
    [onSelectMember]
  );

  return (
    <div className="relative flex-1 min-h-0 bg-[#f6f7f8]">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={handleNodeClick}
        fitView
        fitViewOptions={{padding: 0.14}}
        minZoom={0.25}
        maxZoom={1.75}
        proOptions={{hideAttribution: true}}
        nodesConnectable={false}
        elementsSelectable={true}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={24}
          size={1.25}
          color="#d2dae2"
        />
        <Controls position="bottom-left" showInteractive={false} />
        <MiniMap
          position="bottom-right"
          pannable
          zoomable
          nodeColor={(n) => {
            const d = n.data as FamilyNodeData;
            if (d?.isPathStart || d?.isPathEnd) return '#1f5a52';
            if (d?.isOnPath) return '#4d8a81';
            if (d?.isSelected) return '#2c4154';
            return '#cbd4de';
          }}
          maskColor="rgba(246, 247, 248, 0.72)"
          className="hidden sm:block"
        />
      </ReactFlow>

      {/* Accessible Legend + Family Summary overlay (bottom center, quiet & crisp) */}
      <div className="pointer-events-none absolute top-3 left-4 right-4 flex flex-wrap items-center justify-between gap-2">
        <div className="bg-white/95 backdrop-blur-sm border border-[#dce2e8] rounded-md px-3 py-1.5 text-xs text-[#394552] flex flex-wrap items-center gap-x-4 gap-y-1 shadow-[0_1px_2px_rgba(20,26,33,0.04)]">
          <span className="font-display font-semibold text-[#141a21]">
            {family.meta.familyName}
          </span>
          <span className="font-mono-num text-[11px] text-[#5a6674]">
            {family.members.length} members · {family.maxGeneration + 1} generations
          </span>
        </div>

        <div className="hidden md:flex bg-white/95 backdrop-blur-sm border border-[#dce2e8] rounded-md px-3 py-1.5 text-[11px] text-[#4a5664] items-center gap-4 shadow-[0_1px_2px_rgba(20,26,33,0.04)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-[1.5px] bg-[#94a1af]" aria-hidden="true" />
            Parent / Child
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-[1.75px] border-dashed border-[#9a6b32]" aria-hidden="true" />
            Spouse / Partner
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-[2.5px] bg-[#1f5a52]" aria-hidden="true" />
            Shortest Path
          </span>
        </div>
      </div>
    </div>
  );
}

export function FamilyTreeCanvas(props: InnerCanvasProps) {
  return (
    <ReactFlowProvider>
      <FamilyTreeCanvasInner {...props} />
    </ReactFlowProvider>
  );
}
