import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Eye,
  GripVertical,
  Maximize2,
  Minus,
  Move,
  Plus,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  BRANCH_PALETTES,
  BranchColor,
  BranchPosition,
  isLeafPracticed,
  LeafItem,
  MindmapBranch,
  MindmapDeck,
} from '../types/kkkkk';
import { isSpeechSupported, speakEnglish, stopSpeaking } from '../utils/speech';

interface MindmapCanvasProps {
  deck: MindmapDeck;
  selectedLeafId: string | null;
  highlightedLeafIds?: string[];
  comboPickMode?: boolean;
  pickedLeafIds?: string[];
  isVisualRecall: boolean;
  activeAxisId: number | null;
  onSelectAxis: (axisId: number | null) => void;
  onSelectLeaf: (branchId: string, leafId: string) => void;
  onTogglePickLeaf?: (leafId: string) => void;
  onAddLeafToBranch: (branchId: string) => void;
  onMoveLeaf?: (leafId: string, targetBranchId: string, targetIndex?: number) => void;
  onClearHighlight?: () => void;
}

type LeafOffsetMap = Record<string, { dx: number; dy: number }>;

interface PositionedLeaf {
  leaf: LeafItem;
  branch: MindmapBranch;
  indexInBranch: number;
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  width: number;
  height: number;
  anchorX: number;
  anchorY: number;
  branchAttachX: number;
  branchAttachY: number;
  hasCustomOffset: boolean;
}

interface PositionedBranch {
  branch: MindmapBranch;
  branchIndex: number;
  side: 'left' | 'right';
  isCollapsed: boolean;
  headerX: number;
  headerY: number;
  headerW: number;
  headerH: number;
  hubAttachX: number;
  hubAttachY: number;
  leafAttachX: number;
  leafAttachY: number;
  leaves: PositionedLeaf[];
}

type DragDropIntent =
  | { kind: 'branch'; branchId: string; branchTitle: string }
  | {
      kind: 'slot';
      branchId: string;
      branchTitle: string;
      insertIndex: number;
      indicatorX: number;
      indicatorY: number;
      indicatorWidth: number;
      isSnapBack: boolean;
    }
  | { kind: 'free' };

interface ActiveLeafDrag {
  leafId: string;
  sourceBranchId: string;
  sourceIndex: number;
  baseX: number;
  baseY: number;
  currentX: number;
  currentY: number;
  intent: DragDropIntent;
}

const WORLD_W = 1496;
const LEAF_W = 294;
const LEAF_H = 66;
const LEAF_GAP = 10;
const HEADER_W = 204;
const HEADER_H = 92;
const QUAD_GAP = 72;
const PAD_Y = 32;
const HUB_CENTER_X = WORLD_W / 2;
const HUB_DIAMETER = 176;
const HUB_RADIUS = HUB_DIAMETER / 2;
const HUB_RING_RADIUS = HUB_RADIUS - 5;
const HUB_RING_CIRCUMFERENCE = 2 * Math.PI * HUB_RING_RADIUS;
const OFFSET_STORAGE_PREFIX = 'kkkkk_mindmap_offsets_v1:';

function bezierPath(x1: number, y1: number, x2: number, y2: number, tension = 0.52): string {
  const dx = x2 - x1;
  const cx1 = x1 + dx * tension;
  const cx2 = x2 - dx * tension;
  return `M ${x1} ${y1} C ${cx1} ${y1}, ${cx2} ${y2}, ${x2} ${y2}`;
}

function loadLeafOffsets(deckId: string): LeafOffsetMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(`${OFFSET_STORAGE_PREFIX}${deckId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean: LeafOffsetMap = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (v && typeof v === 'object') {
        const obj = v as { dx?: unknown; dy?: unknown };
        if (
          typeof obj.dx === 'number' &&
          Number.isFinite(obj.dx) &&
          typeof obj.dy === 'number' &&
          Number.isFinite(obj.dy)
        ) {
          clean[k] = { dx: obj.dx, dy: obj.dy };
        }
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function saveLeafOffsets(deckId: string, offsets: LeafOffsetMap): void {
  if (typeof window === 'undefined') return;
  try {
    const key = `${OFFSET_STORAGE_PREFIX}${deckId}`;
    if (Object.keys(offsets).length === 0) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, JSON.stringify(offsets));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export const MindmapCanvas: React.FC<MindmapCanvasProps> = ({
  deck,
  selectedLeafId,
  highlightedLeafIds = [],
  comboPickMode = false,
  pickedLeafIds = [],
  isVisualRecall,
  activeAxisId,
  onSelectAxis,
  onSelectLeaf,
  onTogglePickLeaf,
  onAddLeafToBranch,
  onMoveLeaf,
  onClearHighlight,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [transform, setTransform] = useState({ x: 0, y: 0, scale: 0.85 });
  const transformRef = useRef({ x: 0, y: 0, scale: 0.85 });
  const [isDragging, setIsDragging] = useState(false);
  const [isAnimatingCamera, setIsAnimatingCamera] = useState(false);
  const [hoveredLeafId, setHoveredLeafId] = useState<string | null>(null);
  const [hoveredBranchId, setHoveredBranchId] = useState<string | null>(null);
  const [hoveredAxisId, setHoveredAxisId] = useState<number | null>(null);
  const [spotlightBranchId, setSpotlightBranchId] = useState<string | null>(null);
  const [collapsedBranchIds, setCollapsedBranchIds] = useState<Set<string>>(() => new Set());
  const [speakingLeafId, setSpeakingLeafId] = useState<string | null>(null);
  const [leafOffsets, setLeafOffsets] = useState<LeafOffsetMap>(() => loadLeafOffsets(deck.id));
  const [activeLeafDrag, setActiveLeafDrag] = useState<ActiveLeafDrag | null>(null);

  const dragOriginRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const suppressClickUntilRef = useRef(0);
  const hasFittedDeckRef = useRef<string | null>(null);
  const cameraAnimTimerRef = useRef<number | null>(null);
  const prevSelectedLeafIdRef = useRef<string | null>(null);
  const pendingFocusBranchIdRef = useRef<string | null>(null);

  const leafOffsetsRef = useRef<LeafOffsetMap>(leafOffsets);
  leafOffsetsRef.current = leafOffsets;

  const speechAvailable = isSpeechSupported();
  const highlightSet = useMemo(() => new Set(highlightedLeafIds), [highlightedLeafIds]);
  const hasStoryHighlight = highlightSet.size > 0;

  const axisMap = useMemo(() => {
    const map = new Map<number, { label: string; color: BranchColor }>();
    for (const axis of deck.coreAxes) {
      map.set(axis.id, { label: axis.label, color: axis.color });
    }
    return map;
  }, [deck.coreAxes]);

  const deckProgress = useMemo(() => {
    let total = 0;
    let practiced = 0;
    for (const br of deck.branches) {
      for (const leaf of br.leaves) {
        total += 1;
        if (isLeafPracticed(leaf)) practiced += 1;
      }
    }
    const percent = total > 0 ? Math.round((practiced / total) * 100) : 0;
    return { total, practiced, percent };
  }, [deck]);

  // Reset local view state, load saved custom offsets & stop audio when switching word decks
  useEffect(() => {
    setSpotlightBranchId(null);
    setCollapsedBranchIds(new Set());
    setHoveredLeafId(null);
    setHoveredBranchId(null);
    setSpeakingLeafId(null);
    setActiveLeafDrag(null);
    setLeafOffsets(loadLeafOffsets(deck.id));
    stopSpeaking();
  }, [deck.id]);

  // Cleanup timers & TTS on unmount
  useEffect(() => {
    return () => {
      if (cameraAnimTimerRef.current !== null) {
        window.clearTimeout(cameraAnimTimerRef.current);
      }
      stopSpeaking();
    };
  }, []);

  const updateOffsets = useCallback(
    (updater: (prev: LeafOffsetMap) => LeafOffsetMap) => {
      setLeafOffsets((prev) => {
        const next = updater(prev);
        saveLeafOffsets(deck.id, next);
        return next;
      });
    },
    [deck.id]
  );

  const layout = useMemo(() => {
    const positionOrder: BranchPosition[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
    const buckets: Record<BranchPosition, MindmapBranch[]> = {
      'top-left': [],
      'top-right': [],
      'bottom-left': [],
      'bottom-right': [],
    };

    deck.branches.forEach((branch, index) => {
      const pos = positionOrder.includes(branch.position)
        ? branch.position
        : positionOrder[index % 4];
      buckets[pos].push(branch);
    });

    const leftTopBranches = buckets['top-left'];
    const leftBottomBranches = buckets['bottom-left'];
    const rightTopBranches = buckets['top-right'];
    const rightBottomBranches = buckets['bottom-right'];

    const calcStackHeight = (branches: MindmapBranch[]) => {
      if (branches.length === 0) return HEADER_H;
      return branches.reduce((acc, br, idx) => {
        const collapsed = collapsedBranchIds.has(br.id);
        const count = collapsed ? 0 : Math.max(br.leaves.length, 1);
        const h = count > 0 ? count * LEAF_H + (count - 1) * LEAF_GAP : HEADER_H;
        return acc + Math.max(h, HEADER_H) + (idx > 0 ? 24 : 0);
      }, 0);
    };

    const leftTopH = calcStackHeight(leftTopBranches);
    const leftBottomH = calcStackHeight(leftBottomBranches);
    const rightTopH = calcStackHeight(rightTopBranches);
    const rightBottomH = calcStackHeight(rightBottomBranches);

    const topRowH = Math.max(leftTopH, rightTopH, 240);
    const bottomRowH = Math.max(leftBottomH, rightBottomH, 240);
    const hubCenterY = PAD_Y + topRowH + QUAD_GAP / 2;
    const worldH = Math.max(
      PAD_Y * 2 + topRowH + QUAD_GAP + bottomRowH,
      hubCenterY + HUB_RADIUS + 220,
      720
    );

    const positionedBranches: PositionedBranch[] = [];
    let runningBranchIdx = 0;

    const placeSideGroup = (
      branches: MindmapBranch[],
      side: 'left' | 'right',
      bandStartY: number,
      bandHeight: number
    ) => {
      const groupH = calcStackHeight(branches);
      let cursorY = bandStartY + (bandHeight - groupH) / 2;

      branches.forEach((branch) => {
        const isCollapsed = collapsedBranchIds.has(branch.id);
        const count = isCollapsed ? 0 : Math.max(branch.leaves.length, 1);
        const blockH =
          count > 0 ? Math.max(count * LEAF_H + (count - 1) * LEAF_GAP, HEADER_H) : HEADER_H;
        const headerY = cursorY + (blockH - HEADER_H) / 2;
        const headerX = side === 'left' ? 368 : WORLD_W - 368 - HEADER_W;
        const leafX = side === 'left' ? 20 : WORLD_W - 20 - LEAF_W;
        const defaultLeafAttachX = side === 'left' ? headerX : headerX + HEADER_W;
        const defaultLeafAttachY = headerY + HEADER_H / 2;

        const leaves: PositionedLeaf[] = isCollapsed
          ? []
          : branch.leaves.map((leaf, lIdx) => {
              const baseY = cursorY + lIdx * (LEAF_H + LEAF_GAP);
              const offset = leafOffsets[leaf.id];
              const isBeingDragged = activeLeafDrag?.leafId === leaf.id;
              const x = isBeingDragged
                ? activeLeafDrag.currentX
                : leafX + (offset?.dx ?? 0);
              const y = isBeingDragged
                ? activeLeafDrag.currentY
                : baseY + (offset?.dy ?? 0);

              // Pick nearest edge of branch header & leaf so curved wire never slices through cards
              const headerCenterX = headerX + HEADER_W / 2;
              const leafCenterX = x + LEAF_W / 2;
              const leafIsLeftOfHeader = leafCenterX < headerCenterX;
              const branchAttachX = leafIsLeftOfHeader ? headerX : headerX + HEADER_W;
              const anchorX = leafIsLeftOfHeader ? x + LEAF_W : x;

              return {
                leaf,
                branch,
                indexInBranch: lIdx,
                baseX: leafX,
                baseY,
                x,
                y,
                width: LEAF_W,
                height: LEAF_H,
                anchorX,
                anchorY: y + LEAF_H / 2,
                branchAttachX,
                branchAttachY: defaultLeafAttachY,
                hasCustomOffset: Boolean(offset && (Math.abs(offset.dx) > 2 || Math.abs(offset.dy) > 2)),
              };
            });

        positionedBranches.push({
          branch,
          branchIndex: runningBranchIdx++,
          side,
          isCollapsed,
          headerX,
          headerY,
          headerW: HEADER_W,
          headerH: HEADER_H,
          hubAttachX: side === 'left' ? headerX + HEADER_W : headerX,
          hubAttachY: headerY + HEADER_H / 2,
          leafAttachX: defaultLeafAttachX,
          leafAttachY: defaultLeafAttachY,
          leaves,
        });

        cursorY += blockH + 24;
      });
    };

    placeSideGroup(leftTopBranches, 'left', PAD_Y, topRowH);
    placeSideGroup(rightTopBranches, 'right', PAD_Y, topRowH);
    placeSideGroup(leftBottomBranches, 'left', PAD_Y + topRowH + QUAD_GAP, bottomRowH);
    placeSideGroup(rightBottomBranches, 'right', PAD_Y + topRowH + QUAD_GAP, bottomRowH);

    return {
      worldW: WORLD_W,
      worldH,
      hubCenterX: HUB_CENTER_X,
      hubCenterY,
      branches: positionedBranches,
    };
  }, [deck, collapsedBranchIds, leafOffsets, activeLeafDrag]);

  const layoutRef = useRef(layout);
  layoutRef.current = layout;

  const computeDropIntent = useCallback(
    (
      leafId: string,
      sourceBranchId: string,
      sourceIndex: number,
      dragX: number,
      dragY: number
    ): DragDropIntent => {
      const currentLayout = layoutRef.current;
      const cx = dragX + LEAF_W / 2;
      const cy = dragY + LEAF_H / 2;

      // 1. Direct drop onto ANOTHER branch header card -> cross-branch move
      for (const pb of currentLayout.branches) {
        if (pb.branch.id === sourceBranchId) continue;
        if (
          cx >= pb.headerX - 18 &&
          cx <= pb.headerX + pb.headerW + 18 &&
          cy >= pb.headerY - 18 &&
          cy <= pb.headerY + pb.headerH + 18
        ) {
          return {
            kind: 'branch',
            branchId: pb.branch.id,
            branchTitle: pb.branch.title,
          };
        }
      }

      // 2. Column alignment with any expanded branch's leaf list -> reorder / move to exact slot
      for (const pb of currentLayout.branches) {
        if (pb.isCollapsed) continue;
        const colX = pb.side === 'left' ? 20 : WORLD_W - 20 - LEAF_W;
        const colCenterX = colX + LEAF_W / 2;
        if (Math.abs(cx - colCenterX) > 74) continue;

        const otherLeaves = pb.leaves.filter((pl) => pl.leaf.id !== leafId);
        if (otherLeaves.length === 0) {
          if (
            pb.branch.id !== sourceBranchId &&
            Math.abs(cy - (pb.headerY + pb.headerH / 2)) <= 70
          ) {
            return {
              kind: 'slot',
              branchId: pb.branch.id,
              branchTitle: pb.branch.title,
              insertIndex: 0,
              indicatorX: colX,
              indicatorY: pb.headerY + pb.headerH / 2,
              indicatorWidth: LEAF_W,
              isSnapBack: false,
            };
          }
          continue;
        }

        const firstY = otherLeaves[0].baseY;
        const lastY = otherLeaves[otherLeaves.length - 1].baseY + LEAF_H;
        if (cy < firstY - 28 || cy > lastY + 28) continue;

        let insertIndex = 0;
        for (const pl of otherLeaves) {
          if (cy > pl.baseY + LEAF_H / 2) {
            insertIndex += 1;
          }
        }

        let indicatorY: number;
        if (insertIndex === 0) {
          indicatorY = otherLeaves[0].baseY - LEAF_GAP / 2;
        } else if (insertIndex >= otherLeaves.length) {
          indicatorY = otherLeaves[otherLeaves.length - 1].baseY + LEAF_H + LEAF_GAP / 2;
        } else {
          indicatorY =
            (otherLeaves[insertIndex - 1].baseY + LEAF_H + otherLeaves[insertIndex].baseY) / 2;
        }

        const isSameSlot = pb.branch.id === sourceBranchId && insertIndex === sourceIndex;
        const hadCustomOffset = Boolean(leafOffsetsRef.current[leafId]);

        if (isSameSlot && !hadCustomOffset) {
          // Near original slot with no custom offset -> let user drag slightly out to go free-form, or snap cleanly back
          continue;
        }

        return {
          kind: 'slot',
          branchId: pb.branch.id,
          branchTitle: pb.branch.title,
          insertIndex,
          indicatorX: colX,
          indicatorY,
          indicatorWidth: LEAF_W,
          isSnapBack: isSameSlot && hadCustomOffset,
        };
      }

      return { kind: 'free' };
    },
    []
  );

  const clampTransform = useCallback(
    (x: number, y: number, scale: number) => {
      const prev = transformRef.current;
      const safeScale = Number.isFinite(scale) ? Math.max(0.22, Math.min(1.6, scale)) : prev.scale;
      let safeX = Number.isFinite(x) ? x : prev.x;
      let safeY = Number.isFinite(y) ? y : prev.y;

      const el = containerRef.current;
      if (el) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const scaledW = layout.worldW * safeScale;
          const scaledH = layout.worldH * safeScale;
          const marginX = Math.min(120, rect.width * 0.35);
          const marginY = Math.min(120, rect.height * 0.35);
          const minX = marginX - scaledW;
          const maxX = rect.width - marginX;
          const minY = marginY - scaledH;
          const maxY = rect.height - marginY;
          safeX = Math.max(minX, Math.min(maxX, safeX));
          safeY = Math.max(minY, Math.min(maxY, safeY));
        }
      }

      return { x: safeX, y: safeY, scale: safeScale };
    },
    [layout.worldH, layout.worldW]
  );

  const commitTransform = useCallback(
    (next: { x: number; y: number; scale: number }, options?: { animate?: boolean }) => {
      const animate = Boolean(options?.animate);
      if (cameraAnimTimerRef.current !== null) {
        window.clearTimeout(cameraAnimTimerRef.current);
        cameraAnimTimerRef.current = null;
      }

      if (animate) {
        setIsAnimatingCamera(true);
        cameraAnimTimerRef.current = window.setTimeout(() => {
          setIsAnimatingCamera(false);
          cameraAnimTimerRef.current = null;
        }, 380);
      } else {
        setIsAnimatingCamera(false);
      }

      const clamped = clampTransform(next.x, next.y, next.scale);
      transformRef.current = clamped;
      setTransform(clamped);
    },
    [clampTransform]
  );

  const fitToViewport = useCallback(
    (animate = false) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const padX = 24;
      const padY = 24;
      const scaleX = (rect.width - padX * 2) / layout.worldW;
      const scaleY = (rect.height - padY * 2) / layout.worldH;
      const nextScale = Math.max(0.22, Math.min(scaleX, scaleY, 1.05));
      const nextX = (rect.width - layout.worldW * nextScale) / 2;
      const nextY = (rect.height - layout.worldH * nextScale) / 2;

      commitTransform({ x: nextX, y: nextY, scale: nextScale }, { animate });
    },
    [commitTransform, layout.worldH, layout.worldW]
  );

  const focusBranch = useCallback(
    (pb: PositionedBranch) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      let minX = pb.headerX;
      let maxX = pb.headerX + pb.headerW;
      let minY = pb.headerY;
      let maxY = pb.headerY + pb.headerH;

      for (const pl of pb.leaves) {
        minX = Math.min(minX, pl.x);
        maxX = Math.max(maxX, pl.x + pl.width);
        minY = Math.min(minY, pl.y);
        maxY = Math.max(maxY, pl.y + pl.height);
      }

      const boxW = Math.max(maxX - minX, 240);
      const boxH = Math.max(maxY - minY, 140);
      const padX = 48;
      const padY = 56;
      const scaleX = (rect.width - padX * 2) / boxW;
      const scaleY = (rect.height - padY * 2) / boxH;
      const nextScale = Math.max(0.45, Math.min(scaleX, scaleY, 1.12));
      const centerX = (minX + maxX) / 2;
      const centerY = (minY + maxY) / 2;

      commitTransform(
        {
          x: rect.width / 2 - centerX * nextScale,
          y: rect.height / 2 - centerY * nextScale,
          scale: nextScale,
        },
        { animate: true }
      );
    },
    [commitTransform]
  );

  // Smoothly pan selected leaf into comfortable view when selecting or stepping Next/Prev in drawer
  useEffect(() => {
    if (!selectedLeafId || selectedLeafId === prevSelectedLeafIdRef.current) {
      prevSelectedLeafIdRef.current = selectedLeafId;
      return;
    }
    prevSelectedLeafIdRef.current = selectedLeafId;

    const owningBranch = deck.branches.find((b) =>
      b.leaves.some((l) => l.id === selectedLeafId)
    );
    if (owningBranch && collapsedBranchIds.has(owningBranch.id)) {
      setCollapsedBranchIds((prev) => {
        const next = new Set(prev);
        next.delete(owningBranch.id);
        return next;
      });
      return;
    }

    const frame = requestAnimationFrame(() => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      let targetLeaf: PositionedLeaf | null = null;
      for (const pb of layout.branches) {
        const hit = pb.leaves.find((pl) => pl.leaf.id === selectedLeafId);
        if (hit) {
          targetLeaf = hit;
          break;
        }
      }
      if (!targetLeaf) return;

      const cur = transformRef.current;
      const leafCenterX = targetLeaf.x + targetLeaf.width / 2;
      const leafCenterY = targetLeaf.y + targetLeaf.height / 2;
      const screenX = cur.x + leafCenterX * cur.scale;
      const screenY = cur.y + leafCenterY * cur.scale;

      const marginX = Math.min(130, rect.width * 0.22);
      const marginY = Math.min(110, rect.height * 0.22);
      const outOfComfortZone =
        screenX < marginX ||
        screenX > rect.width - marginX ||
        screenY < marginY ||
        screenY > rect.height - marginY;

      if (outOfComfortZone) {
        commitTransform(
          {
            x: rect.width / 2 - leafCenterX * cur.scale,
            y: rect.height / 2 - leafCenterY * cur.scale,
            scale: cur.scale,
          },
          { animate: true }
        );
      }
    });

    return () => cancelAnimationFrame(frame);
  }, [selectedLeafId, deck.branches, collapsedBranchIds, layout.branches, commitTransform]);

  // Execute deferred branch zoom once a collapsed branch finishes expanding into layout
  useEffect(() => {
    const targetId = pendingFocusBranchIdRef.current;
    if (!targetId) return;
    const pb = layout.branches.find((b) => b.branch.id === targetId);
    if (!pb || pb.isCollapsed) return;
    pendingFocusBranchIdRef.current = null;
    requestAnimationFrame(() => focusBranch(pb));
  }, [layout.branches, focusBranch]);

  useEffect(() => {
    if (hasFittedDeckRef.current !== deck.id) {
      hasFittedDeckRef.current = deck.id;
      const frame = requestAnimationFrame(() => fitToViewport(false));
      return () => cancelAnimationFrame(frame);
    }
  }, [deck.id, fitToViewport]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let lastW = el.clientWidth;
    let lastH = el.clientHeight;

    const handleResize = () => {
      const nextW = el.clientWidth;
      const nextH = el.clientHeight;
      if (nextW === 0 || nextH === 0) return;
      const becameVisible = lastW === 0 || lastH === 0;
      const changedSignificantly = Math.abs(nextW - lastW) > 48 || Math.abs(nextH - lastH) > 80;
      if (becameVisible || changedSignificantly) {
        lastW = nextW;
        lastH = nextH;
        fitToViewport(!becameVisible);
      }
    };

    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    observer?.observe(el);

    return () => {
      observer?.disconnect();
    };
  }, [fitToViewport]);

  // Desktop Wheel Zoom + Mobile/iOS Native Touch Pinch & Pan
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const pointerX = e.clientX - rect.left;
      const pointerY = e.clientY - rect.top;
      const prev = transformRef.current;
      const zoomFactor = e.deltaY < 0 ? 1.08 : 0.925;
      const nextScale = Math.max(0.22, Math.min(1.6, prev.scale * zoomFactor));
      const ratio = nextScale / prev.scale;
      commitTransform({
        x: pointerX - (pointerX - prev.x) * ratio,
        y: pointerY - (pointerY - prev.y) * ratio,
        scale: nextScale,
      });
    };

    const preventGesture = (e: Event) => {
      e.preventDefault();
    };

    let touchPan: {
      startX: number;
      startY: number;
      origX: number;
      origY: number;
      moved: boolean;
      startedOnControl: boolean;
    } | null = null;

    let touchPinch: {
      startDist: number;
      startScale: number;
      startMidX: number;
      startMidY: number;
      origX: number;
      origY: number;
    } | null = null;

    const startPinchFromTouches = (touches: TouchList) => {
      if (touches.length < 2) return;
      const rect = el.getBoundingClientRect();
      const t0 = touches[0];
      const t1 = touches[1];
      const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      const midX = (t0.clientX + t1.clientX) / 2 - rect.left;
      const midY = (t0.clientY + t1.clientY) / 2 - rect.top;
      const cur = transformRef.current;
      touchPan = null;
      touchPinch = {
        startDist: Math.max(dist, 12),
        startScale: cur.scale,
        startMidX: midX,
        startMidY: midY,
        origX: cur.x,
        origY: cur.y,
      };
      setIsDragging(true);
    };

    const handleTouchStart = (e: TouchEvent) => {
      const target = e.target as HTMLElement | null;
      const isToolbarControl = Boolean(
        target?.closest('[data-canvas-control="true"]') ||
          target?.closest('[data-leaf-drag-handle="true"]')
      );

      if (e.touches.length >= 2) {
        e.preventDefault();
        startPinchFromTouches(e.touches);
        return;
      }

      if (e.touches.length === 1) {
        touchPinch = null;
        const t = e.touches[0];
        const cur = transformRef.current;
        touchPan = {
          startX: t.clientX,
          startY: t.clientY,
          origX: cur.x,
          origY: cur.y,
          moved: false,
          startedOnControl: isToolbarControl,
        };
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        e.preventDefault();
        if (!touchPinch) {
          startPinchFromTouches(e.touches);
          return;
        }
        const rect = el.getBoundingClientRect();
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
        const midX = (t0.clientX + t1.clientX) / 2 - rect.left;
        const midY = (t0.clientY + t1.clientY) / 2 - rect.top;
        if (!Number.isFinite(dist) || dist < 4) return;

        const nextScale = Math.max(
          0.22,
          Math.min(1.6, touchPinch.startScale * (dist / touchPinch.startDist))
        );
        const ratio = nextScale / touchPinch.startScale;
        commitTransform({
          x: midX - (touchPinch.startMidX - touchPinch.origX) * ratio,
          y: midY - (touchPinch.startMidY - touchPinch.origY) * ratio,
          scale: nextScale,
        });
        suppressClickUntilRef.current = Date.now() + 350;
        return;
      }

      if (e.touches.length === 1 && touchPan && !touchPan.startedOnControl) {
        const t = e.touches[0];
        const dx = t.clientX - touchPan.startX;
        const dy = t.clientY - touchPan.startY;
        if (!touchPan.moved && Math.hypot(dx, dy) > 8) {
          touchPan.moved = true;
          setIsDragging(true);
        }
        if (touchPan.moved) {
          e.preventDefault();
          commitTransform({
            x: touchPan.origX + dx,
            y: touchPan.origY + dy,
            scale: transformRef.current.scale,
          });
          suppressClickUntilRef.current = Date.now() + 300;
        }
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        startPinchFromTouches(e.touches);
        return;
      }
      if (e.touches.length === 1) {
        touchPinch = null;
        const t = e.touches[0];
        const cur = transformRef.current;
        touchPan = {
          startX: t.clientX,
          startY: t.clientY,
          origX: cur.x,
          origY: cur.y,
          moved: true,
          startedOnControl: false,
        };
        suppressClickUntilRef.current = Date.now() + 300;
        return;
      }
      touchPan = null;
      touchPinch = null;
      setIsDragging(false);
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    el.addEventListener('gesturestart', preventGesture, { passive: false });
    el.addEventListener('gesturechange', preventGesture, { passive: false });
    el.addEventListener('gestureend', preventGesture, { passive: false });
    el.addEventListener('touchstart', handleTouchStart, { passive: false });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', handleTouchEnd, { passive: true });
    el.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    return () => {
      el.removeEventListener('wheel', handleWheel);
      el.removeEventListener('gesturestart', preventGesture);
      el.removeEventListener('gesturechange', preventGesture);
      el.removeEventListener('gestureend', preventGesture);
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', handleTouchEnd);
      el.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [commitTransform]);

  // Hybrid Leaf Dragging: free-form 2D placement + column reorder + cross-branch drop
  const startLeafDrag = useCallback(
    (e: React.PointerEvent, pl: PositionedLeaf, fromHandle: boolean) => {
      if (e.button !== 0 && e.pointerType !== 'touch') return;
      if (e.pointerType === 'touch' && !fromHandle) return;
      if (comboPickMode) return;
      const target = e.target as HTMLElement | null;
      if (!fromHandle && target?.closest('button')) return;

      e.stopPropagation();
      const pointerId = e.pointerId;
      const startClientX = e.clientX;
      const startClientY = e.clientY;
      const startWorldX = pl.x;
      const startWorldY = pl.y;
      const baseX = pl.baseX;
      const baseY = pl.baseY;
      const leafId = pl.leaf.id;
      const sourceBranchId = pl.branch.id;
      const sourceIndex = pl.indexInBranch;
      let started = fromHandle && e.pointerType === 'touch';
      let latestDrag: ActiveLeafDrag | null = started
        ? {
            leafId,
            sourceBranchId,
            sourceIndex,
            baseX,
            baseY,
            currentX: startWorldX,
            currentY: startWorldY,
            intent: { kind: 'free' },
          }
        : null;

      if (started && latestDrag) {
        setActiveLeafDrag(latestDrag);
      }

      const handleMove = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        const dxScreen = ev.clientX - startClientX;
        const dyScreen = ev.clientY - startClientY;

        if (!started) {
          if (Math.hypot(dxScreen, dyScreen) < 6) return;
          started = true;
          setIsAnimatingCamera(false);
        }

        const scale = Math.max(transformRef.current.scale, 0.22);
        const rawX = startWorldX + dxScreen / scale;
        const rawY = startWorldY + dyScreen / scale;
        const clampedX = Math.max(-220, Math.min(WORLD_W + 220 - LEAF_W, rawX));
        const clampedY = Math.max(
          -140,
          Math.min(layoutRef.current.worldH + 160 - LEAF_H, rawY)
        );
        const intent = computeDropIntent(leafId, sourceBranchId, sourceIndex, clampedX, clampedY);

        latestDrag = {
          leafId,
          sourceBranchId,
          sourceIndex,
          baseX,
          baseY,
          currentX: clampedX,
          currentY: clampedY,
          intent,
        };
        setActiveLeafDrag(latestDrag);
      };

      const handleFinish = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', handleFinish);
        window.removeEventListener('pointercancel', handleFinish);

        if (!started || !latestDrag) {
          setActiveLeafDrag(null);
          return;
        }

        suppressClickUntilRef.current = Date.now() + 260;
        const finalDrag = latestDrag;
        setActiveLeafDrag(null);

        if (finalDrag.intent.kind === 'branch') {
          const targetBranchId = finalDrag.intent.branchId;
          updateOffsets((prev) => {
            if (!(leafId in prev)) return prev;
            const next = { ...prev };
            delete next[leafId];
            return next;
          });
          setCollapsedBranchIds((prev) => {
            if (!prev.has(targetBranchId)) return prev;
            const next = new Set(prev);
            next.delete(targetBranchId);
            return next;
          });
          onMoveLeaf?.(leafId, targetBranchId);
        } else if (finalDrag.intent.kind === 'slot') {
          const { branchId, insertIndex, isSnapBack } = finalDrag.intent;
          updateOffsets((prev) => {
            if (!(leafId in prev)) return prev;
            const next = { ...prev };
            delete next[leafId];
            return next;
          });
          if (!isSnapBack) {
            onMoveLeaf?.(leafId, branchId, insertIndex);
          }
        } else {
          // Free-form 2D placement
          const dx = Math.round(finalDrag.currentX - baseX);
          const dy = Math.round(finalDrag.currentY - baseY);
          updateOffsets((prev) => {
            if (Math.abs(dx) < 8 && Math.abs(dy) < 8) {
              if (!(leafId in prev)) return prev;
              const next = { ...prev };
              delete next[leafId];
              return next;
            }
            return { ...prev, [leafId]: { dx, dy } };
          });
        }
      };

      window.addEventListener('pointermove', handleMove);
      window.addEventListener('pointerup', handleFinish);
      window.addEventListener('pointercancel', handleFinish);
    },
    [comboPickMode, computeDropIntent, onMoveLeaf, updateOffsets]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-interactive="true"]')) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    setIsAnimatingCamera(false);
    const cur = transformRef.current;
    dragOriginRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: cur.x,
      origY: cur.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    if (!dragOriginRef.current) return;
    const dx = e.clientX - dragOriginRef.current.startX;
    const dy = e.clientY - dragOriginRef.current.startY;
    if (!dragOriginRef.current.moved && Math.hypot(dx, dy) > 4) {
      dragOriginRef.current.moved = true;
    }
    commitTransform({
      x: dragOriginRef.current.origX + dx,
      y: dragOriginRef.current.origY + dy,
      scale: transformRef.current.scale,
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    if (dragOriginRef.current?.moved) {
      suppressClickUntilRef.current = Date.now() + 200;
    }
    setIsDragging(false);
    dragOriginRef.current = null;
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (Date.now() < suppressClickUntilRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const handleCanvasDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-interactive="true"]')) return;
    setSpotlightBranchId(null);
    fitToViewport(true);
  };

  const zoomToScale = (targetScale: number, animate = true) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const prev = transformRef.current;
    const nextScale = Math.max(0.22, Math.min(1.6, targetScale));
    const ratio = nextScale / prev.scale;
    commitTransform(
      {
        x: cx - (cx - prev.x) * ratio,
        y: cy - (cy - prev.y) * ratio,
        scale: nextScale,
      },
      { animate }
    );
  };

  const zoomBy = (factor: number) => {
    zoomToScale(transformRef.current.scale * factor, true);
  };

  const toggleBranchCollapsed = (branchId: string) => {
    setCollapsedBranchIds((prev) => {
      const next = new Set(prev);
      if (next.has(branchId)) {
        next.delete(branchId);
      } else {
        next.add(branchId);
      }
      return next;
    });
  };

  const handleSpeakLeaf = (e: React.MouseEvent, leaf: LeafItem) => {
    e.stopPropagation();
    if (!speechAvailable) return;
    if (speakingLeafId === leaf.id) {
      stopSpeaking();
      setSpeakingLeafId(null);
      return;
    }
    const cleanPhrase = leaf.phrase.replace(/\[[^\]]+\]/g, 'something').replace(/\s+/g, ' ').trim();
    speakEnglish(cleanPhrase, {
      onStart: () => setSpeakingLeafId(leaf.id),
      onEnd: () => setSpeakingLeafId((prev) => (prev === leaf.id ? null : prev)),
      onError: () => setSpeakingLeafId(null),
    });
  };

  const handleHubClick = () => {
    setSpotlightBranchId(null);
    if (activeAxisId !== null) onSelectAxis(null);
    if (hasStoryHighlight && onClearHighlight) onClearHighlight();
    fitToViewport(true);
  };

  const handleResetOffsets = () => {
    updateOffsets(() => ({}));
    requestAnimationFrame(() => fitToViewport(true));
  };

  const customOffsetCount = Object.keys(leafOffsets).length;
  const effectiveAxisFilter = activeAxisId ?? hoveredAxisId;
  const spotlightBranch = spotlightBranchId
    ? deck.branches.find((b) => b.id === spotlightBranchId) ?? null
    : null;
  const dotStep = Math.max(14, Math.min(44, 24 * transform.scale));
  const progressOffset = HUB_RING_CIRCUMFERENCE * (1 - deckProgress.percent / 100);

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onClickCapture={handleClickCapture}
      onDoubleClick={handleCanvasDoubleClick}
      style={{
        backgroundPosition: `${transform.x}px ${transform.y}px`,
        backgroundSize: `${dotStep}px ${dotStep}px`,
      }}
      className={`relative flex-1 min-w-0 w-full h-full overflow-hidden mindmap-dot-grid select-none touch-none ${
        activeLeafDrag || isDragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      {/* Top-Center Contextual Banner */}
      {activeLeafDrag ? (
        <div
          data-interactive="true"
          className={`absolute top-3 left-1/2 -translate-x-1/2 z-30 max-w-[calc(100%-24px)] flex items-center gap-2 px-3.5 py-1.5 rounded-xl shadow-sm text-xs font-semibold app-flip-reveal ${
            activeLeafDrag.intent.kind === 'branch'
              ? 'bg-emerald-600 text-white'
              : activeLeafDrag.intent.kind === 'slot'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
          }`}
        >
          <Move className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">
            {activeLeafDrag.intent.kind === 'branch'
              ? `Move to ${activeLeafDrag.intent.branchTitle}`
              : activeLeafDrag.intent.kind === 'slot'
                ? activeLeafDrag.intent.isSnapBack
                  ? 'Snap back to slot'
                  : activeLeafDrag.intent.branchId === activeLeafDrag.sourceBranchId
                    ? 'Reorder in branch'
                    : `Move into ${activeLeafDrag.intent.branchTitle}`
                : 'Free 2D position'}
          </span>
        </div>
      ) : comboPickMode ? (
        <div
          data-interactive="true"
          className="absolute top-3 left-1/2 -translate-x-1/2 z-20 max-w-[calc(100%-24px)] flex items-center gap-2 px-3.5 py-1.5 bg-orange-600 text-white rounded-xl shadow-sm text-xs font-semibold app-flip-reveal"
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate tabular-nums">
            Combo Pick ({pickedLeafIds.length}/4)
          </span>
        </div>
      ) : hasStoryHighlight ? (
        <div
          data-interactive="true"
          className="absolute top-3 left-1/2 -translate-x-1/2 z-20 max-w-[calc(100%-24px)] flex items-center gap-3 px-3.5 py-1.5 bg-amber-50 dark:bg-amber-950/80 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 rounded-xl shadow-sm text-xs font-medium app-flip-reveal"
        >
          <span className="truncate tabular-nums">
            Highlight: <strong>{highlightSet.size}</strong>
          </span>
          {onClearHighlight && (
            <button
              type="button"
              onClick={onClearHighlight}
              className="text-amber-800 dark:text-amber-300 hover:text-amber-950 dark:hover:text-amber-100 font-bold underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      ) : activeAxisId !== null ? (
        <div
          data-interactive="true"
          className="absolute top-3 left-1/2 -translate-x-1/2 z-20 max-w-[calc(100%-24px)] flex items-center gap-3 px-3.5 py-1.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border border-slate-200 dark:border-slate-700 rounded-xl shadow-sm text-xs text-slate-700 dark:text-slate-200 app-flip-reveal"
        >
          <span className="truncate">
            Axis:{' '}
            <strong className="text-slate-900 dark:text-white">
              {deck.coreAxes.find((a) => a.id === activeAxisId)?.label}
            </strong>
          </span>
          <button
            type="button"
            onClick={() => onSelectAxis(null)}
            className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            All
          </button>
        </div>
      ) : spotlightBranch ? (
        <div
          data-interactive="true"
          className="absolute top-3 left-1/2 -translate-x-1/2 z-20 max-w-[calc(100%-24px)] flex items-center gap-3 px-3.5 py-1.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border border-slate-200 dark:border-slate-700 rounded-xl shadow-sm text-xs text-slate-700 dark:text-slate-200 app-flip-reveal"
        >
          <span className="truncate">
            Focus: <strong className="text-slate-900 dark:text-white">{spotlightBranch.title}</strong>
          </span>
          <button
            type="button"
            onClick={() => {
              setSpotlightBranchId(null);
              fitToViewport(true);
            }}
            className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            All
          </button>
        </div>
      ) : isVisualRecall ? (
        <div
          data-interactive="true"
          className="absolute top-3 left-1/2 -translate-x-1/2 z-20 max-w-[calc(100%-24px)] flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 rounded-xl shadow-sm text-xs font-semibold app-flip-reveal"
        >
          <Eye className="w-3.5 h-3.5 text-amber-300 dark:text-slate-950 shrink-0" />
          <span>Recall</span>
        </div>
      ) : null}

      {/* Transformed Spatial Mindmap World (2D translate+scale avoids iOS WebKit GPU tile eviction) */}
      <div
        style={{
          width: `${layout.worldW}px`,
          height: `${layout.worldH}px`,
          transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
          transformOrigin: '0 0',
        }}
        className={`relative ${isAnimatingCamera ? 'mindmap-camera-glide' : ''}`}
      >
        {/* SVG Curved Connector Layer + Active Energy Pulses + Anchor Ports */}
        <svg
          width={layout.worldW}
          height={layout.worldH}
          viewBox={`0 0 ${layout.worldW} ${layout.worldH}`}
          className="absolute inset-0 pointer-events-none overflow-visible"
          aria-hidden="true"
        >
          {layout.branches.map((pb) => {
            const palette = BRANCH_PALETTES[pb.branch.color];
            const isTopBranch = pb.hubAttachY < layout.hubCenterY;
            const hubAttachOffsetY = isTopBranch ? -22 : 22;
            const hubEdgeDx =
              Math.sqrt(HUB_RADIUS * HUB_RADIUS - hubAttachOffsetY * hubAttachOffsetY) - 2;
            const hubEdgeX =
              pb.side === 'left'
                ? layout.hubCenterX - hubEdgeDx
                : layout.hubCenterX + hubEdgeDx;
            const hubEdgeY = layout.hubCenterY + hubAttachOffsetY;

            const isBranchSpotlighted = spotlightBranchId === pb.branch.id;
            const isDimmedByBranch = spotlightBranchId !== null && !isBranchSpotlighted;
            const isBranchHovered = hoveredBranchId === pb.branch.id;
            const isDropTargetBranch =
              activeLeafDrag?.intent.kind === 'branch' &&
              activeLeafDrag.intent.branchId === pb.branch.id;
            const hasFocusedLeaf = pb.leaves.some(
              (pl) =>
                pl.leaf.id === selectedLeafId ||
                pl.leaf.id === hoveredLeafId ||
                pl.leaf.id === activeLeafDrag?.leafId ||
                highlightSet.has(pl.leaf.id) ||
                pickedLeafIds.includes(pl.leaf.id)
            );
            const trunkActive =
              hasFocusedLeaf || isBranchSpotlighted || isBranchHovered || isDropTargetBranch;
            const trunkPath = bezierPath(
              hubEdgeX,
              hubEdgeY,
              pb.hubAttachX,
              pb.hubAttachY,
              0.48
            );

            return (
              <g key={`svg-${deck.id}-${pb.branch.id}`}>
                {/* Base Trunk Curve */}
                <path
                  d={trunkPath}
                  fill="none"
                  stroke={palette.stroke}
                  strokeWidth={trunkActive ? 3.5 : 2.5}
                  strokeOpacity={isDimmedByBranch ? 0.2 : trunkActive ? 0.95 : 0.6}
                  strokeLinecap="round"
                  className="transition-all duration-200"
                />

                {/* Flowing Signal Pulse on Active Trunk */}
                {trunkActive && !isDimmedByBranch && (
                  <path
                    d={trunkPath}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth={1.8}
                    strokeOpacity={0.78}
                    strokeLinecap="round"
                    className="mindmap-flow-line"
                  />
                )}

                {/* Trunk Anchor Dots */}
                <circle
                  cx={hubEdgeX}
                  cy={hubEdgeY}
                  r={trunkActive ? 4 : 3}
                  fill={palette.stroke}
                  fillOpacity={isDimmedByBranch ? 0.25 : 0.95}
                  className="transition-all duration-200"
                />
                <circle
                  cx={pb.hubAttachX}
                  cy={pb.hubAttachY}
                  r={trunkActive ? 4 : 3}
                  fill={palette.stroke}
                  fillOpacity={isDimmedByBranch ? 0.25 : 0.95}
                  className="transition-all duration-200"
                />

                {/* Branch Outer Anchor Dot */}
                {!pb.isCollapsed && pb.leaves.length > 0 && (
                  <circle
                    cx={pb.leafAttachX}
                    cy={pb.leafAttachY}
                    r={trunkActive ? 3.5 : 2.75}
                    fill={palette.stroke}
                    fillOpacity={isDimmedByBranch ? 0.2 : 0.85}
                    className="transition-all duration-200"
                  />
                )}

                {/* Leaf Connector Curves */}
                {pb.leaves.map((pl) => {
                  const isStoryHit = highlightSet.has(pl.leaf.id);
                  const isPicked = pickedLeafIds.includes(pl.leaf.id);
                  const isDraggedLeaf = activeLeafDrag?.leafId === pl.leaf.id;
                  const isFocused =
                    pl.leaf.id === selectedLeafId ||
                    pl.leaf.id === hoveredLeafId ||
                    isDraggedLeaf ||
                    isStoryHit ||
                    isPicked;
                  const isDimmedByAxis =
                    effectiveAxisFilter !== null && pl.leaf.axisId !== effectiveAxisFilter;
                  const isDimmedByStory = hasStoryHighlight && !isStoryHit;
                  const isDimmed =
                    !isDraggedLeaf && (isDimmedByAxis || isDimmedByStory || isDimmedByBranch);
                  const linePath = bezierPath(
                    pl.branchAttachX,
                    pl.branchAttachY,
                    pl.anchorX,
                    pl.anchorY,
                    0.52
                  );
                  const activeStroke = isStoryHit || isPicked ? '#EA580C' : palette.stroke;

                  return (
                    <g key={`line-${deck.id}-${pl.leaf.id}`}>
                      <path
                        d={linePath}
                        fill="none"
                        stroke={isFocused ? activeStroke : palette.strokeSoft}
                        strokeWidth={
                          isDraggedLeaf || isStoryHit || isPicked ? 3.2 : isFocused ? 2.6 : 1.75
                        }
                        strokeOpacity={isDimmed ? 0.16 : isFocused ? 1 : 0.8}
                        strokeLinecap="round"
                        className={isDraggedLeaf ? '' : 'transition-all duration-200'}
                      />
                      {isFocused && !isDimmed && (
                        <path
                          d={linePath}
                          fill="none"
                          stroke="#FFFFFF"
                          strokeWidth={1.5}
                          strokeOpacity={0.75}
                          strokeLinecap="round"
                          className="mindmap-flow-line"
                        />
                      )}
                      <circle
                        cx={pl.anchorX}
                        cy={pl.anchorY}
                        r={isFocused ? 3.5 : 2.25}
                        fill={isFocused ? activeStroke : palette.strokeSoft}
                        fillOpacity={isDimmed ? 0.16 : isFocused ? 1 : 0.85}
                        className={isDraggedLeaf ? '' : 'transition-all duration-200'}
                      />
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>

        {/* Slot Reorder / Insertion Indicator Bar */}
        {activeLeafDrag?.intent.kind === 'slot' && (
          <div
            style={{
              left: `${activeLeafDrag.intent.indicatorX}px`,
              top: `${activeLeafDrag.intent.indicatorY - 2}px`,
              width: `${activeLeafDrag.intent.indicatorWidth}px`,
            }}
            className="absolute h-1 rounded-full bg-blue-500 shadow-[0_0_0_3px_rgba(59,130,246,0.2)] pointer-events-none z-35 flex items-center justify-between"
          >
            <span className="w-2.5 h-2.5 -ml-1 rounded-full bg-blue-500 ring-2 ring-white dark:ring-slate-900" />
            <span className="w-2.5 h-2.5 -mr-1 rounded-full bg-blue-500 ring-2 ring-white dark:ring-slate-900" />
          </div>
        )}

        {/* Central Hub Circle with Live SVG Mastery Progress Ring */}
        <div
          key={`hub-${deck.id}`}
          data-interactive="true"
          style={{
            left: `${layout.hubCenterX}px`,
            top: `${layout.hubCenterY}px`,
          }}
          className="absolute -translate-x-1/2 -translate-y-1/2 z-10"
        >
          <button
            type="button"
            onClick={handleHubClick}
            title="Fit view & clear filters"
            className="group relative flex flex-col items-center justify-center w-[176px] h-[176px] rounded-full bg-white dark:bg-slate-900 shadow-[0_14px_34px_-10px_rgba(15,23,42,0.16)] dark:shadow-[0_14px_36px_-10px_rgba(0,0,0,0.6)] ring-8 ring-slate-200/65 dark:ring-slate-800/75 px-5 text-center overflow-hidden transition-transform duration-200 hover:scale-[1.03] active:scale-[0.99] cursor-pointer mindmap-hub-bloom"
          >
            {/* Live Progress Ring Perimeter */}
            <svg
              width={HUB_DIAMETER}
              height={HUB_DIAMETER}
              viewBox={`0 0 ${HUB_DIAMETER} ${HUB_DIAMETER}`}
              className="absolute inset-0 pointer-events-none -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx={HUB_RADIUS}
                cy={HUB_RADIUS}
                r={HUB_RING_RADIUS}
                fill="none"
                strokeWidth={4}
                className="stroke-slate-200/90 dark:stroke-slate-800"
              />
              <circle
                cx={HUB_RADIUS}
                cy={HUB_RADIUS}
                r={HUB_RING_RADIUS}
                fill="none"
                strokeWidth={4}
                strokeLinecap="round"
                strokeDasharray={HUB_RING_CIRCUMFERENCE}
                strokeDashoffset={progressOffset}
                className="stroke-emerald-500 dark:stroke-emerald-400 transition-[stroke-dashoffset] duration-500 ease-out"
              />
            </svg>

            <span className="relative text-[11px] font-semibold tracking-wider text-slate-400 dark:text-slate-400 uppercase tabular-nums shrink-0">
              {deckProgress.percent > 0 ? `Core · ${deckProgress.percent}%` : 'Core'}
            </span>
            <h1
              className={`relative ${
                deck.word.length > 7
                  ? 'text-[24px]'
                  : deck.word.length > 5
                    ? 'text-[30px]'
                    : 'text-[36px]'
              } leading-none font-extrabold tracking-tight text-slate-900 dark:text-white mt-1 max-w-full truncate`}
            >
              {deck.word}
            </h1>
            <p className="relative text-[11px] leading-snug text-slate-500 dark:text-slate-400 mt-2 line-clamp-2 max-w-full break-words">
              {deck.subtitle}
            </p>
          </button>
        </div>

        {/* Interactive Core Axes (anchored cleanly below the Hub Circle) */}
        {deck.coreAxes.length > 0 && (
          <div
            key={`axes-${deck.id}`}
            data-interactive="true"
            style={{
              left: `${layout.hubCenterX}px`,
              top: `${layout.hubCenterY + HUB_RADIUS + 18}px`,
            }}
            className="absolute -translate-x-1/2 flex flex-col items-center gap-1.5 w-[220px] z-10"
          >
            <div className="flex flex-col gap-1.5 w-full">
              {deck.coreAxes.map((axis, idx) => {
                const palette = BRANCH_PALETTES[axis.color];
                const isSelected = activeAxisId === axis.id;
                return (
                  <button
                    key={axis.id}
                    type="button"
                    style={{ '--bloom-delay': `${50 + idx * 35}ms` } as React.CSSProperties}
                    onClick={() => onSelectAxis(isSelected ? null : axis.id)}
                    onMouseEnter={() => setHoveredAxisId(axis.id)}
                    onMouseLeave={() => setHoveredAxisId(null)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-full border text-xs font-semibold transition-all duration-150 cursor-pointer mindmap-node-bloom ${
                      isSelected
                        ? `${palette.badgeBg} ${palette.badgeText} border-transparent shadow-sm scale-[1.02]`
                        : `bg-white/95 dark:bg-slate-900/95 ${palette.headerText} ${palette.headerBorder} hover:bg-slate-50 dark:hover:bg-slate-800 shadow-xs`
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          isSelected ? 'bg-white' : palette.dot
                        }`}
                      />
                      <span className="truncate">{axis.label}</span>
                    </span>
                    <span
                      className={`text-[11px] font-semibold tabular-nums shrink-0 ${
                        isSelected ? 'text-white/90' : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {deck.branches.reduce(
                        (count, br) =>
                          count + br.leaves.filter((l) => l.axisId === axis.id).length,
                        0
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 4 Colored Branch Headers + Draggable Leaf Cards */}
        {layout.branches.map((pb) => {
          const palette = BRANCH_PALETTES[pb.branch.color];
          const totalInBranch = pb.branch.leaves.length;
          const practicedInBranch = pb.branch.leaves.filter(isLeafPracticed).length;
          const branchPct =
            totalInBranch > 0 ? Math.round((practicedInBranch / totalInBranch) * 100) : 0;
          const isBranchSpotlighted = spotlightBranchId === pb.branch.id;
          const isDimmedByBranch = spotlightBranchId !== null && !isBranchSpotlighted;
          const isDropTargetBranch =
            activeLeafDrag?.intent.kind === 'branch' &&
            activeLeafDrag.intent.branchId === pb.branch.id;

          return (
            <React.Fragment key={`${deck.id}-${pb.branch.id}`}>
              {/* Interactive Branch Card: Click = Spotlight, Double-Click = Zoom Focus, Drop = Move Leaf */}
              <div
                data-interactive="true"
                onClick={() =>
                  setSpotlightBranchId((prev) =>
                    prev === pb.branch.id ? null : pb.branch.id
                  )
                }
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  setSpotlightBranchId(pb.branch.id);
                  if (pb.isCollapsed) {
                    pendingFocusBranchIdRef.current = pb.branch.id;
                    toggleBranchCollapsed(pb.branch.id);
                  } else {
                    focusBranch(pb);
                  }
                }}
                onMouseEnter={() => setHoveredBranchId(pb.branch.id)}
                onMouseLeave={() => setHoveredBranchId(null)}
                style={
                  {
                    left: `${pb.headerX}px`,
                    top: `${pb.headerY}px`,
                    width: `${pb.headerW}px`,
                    height: `${pb.headerH}px`,
                    '--bloom-delay': `${40 + pb.branchIndex * 35}ms`,
                  } as React.CSSProperties
                }
                className={`absolute flex flex-col justify-between p-2.5 rounded-xl border bg-white dark:bg-slate-900 overflow-hidden box-border transition-all duration-200 cursor-pointer mindmap-node-bloom ${
                  isDropTargetBranch
                    ? 'border-emerald-500 border-dashed ring-4 ring-emerald-500/25 shadow-lg scale-[1.04] z-30'
                    : isBranchSpotlighted
                      ? `ring-2 ${palette.accentRing} shadow-md z-10`
                      : `${palette.headerBorder} shadow-sm hover:shadow-md z-10`
                } ${isDimmedByBranch && !isDropTargetBranch ? 'opacity-35' : 'opacity-100'}`}
              >
                <div className="flex items-start justify-between gap-1.5 min-w-0">
                  <h2
                    title={pb.branch.title}
                    className={`text-xs font-bold leading-snug tracking-tight line-clamp-2 min-w-0 ${palette.headerText}`}
                  >
                    {pb.branch.title}
                  </h2>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleBranchCollapsed(pb.branch.id);
                    }}
                    title={pb.isCollapsed ? 'Expand branch' : 'Collapse branch'}
                    aria-label={
                      pb.isCollapsed
                        ? `Expand ${pb.branch.title}`
                        : `Collapse ${pb.branch.title}`
                    }
                    className="w-6 h-6 inline-flex items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors shrink-0 cursor-pointer"
                  >
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        pb.isCollapsed ? '-rotate-90' : 'rotate-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Mini Branch Progress Bar */}
                <div className="w-full h-1 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0">
                  <div
                    style={{ width: `${branchPct}%` }}
                    className={`h-full rounded-full transition-all duration-300 ${
                      branchPct === 100 ? 'bg-emerald-500' : palette.dot
                    }`}
                  />
                </div>

                <div className="flex items-center justify-between gap-1 shrink-0 min-w-0">
                  <span className="text-[11px] font-semibold tabular-nums text-slate-500 dark:text-slate-400 truncate">
                    {isDropTargetBranch
                      ? 'Drop to move'
                      : `${practicedInBranch}/${totalInBranch}${pb.isCollapsed ? ' · folded' : ''}`}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAddLeafToBranch(pb.branch.id);
                    }}
                    title={`Add to ${pb.branch.title}`}
                    aria-label={`Add phrase to ${pb.branch.title}`}
                    className={`inline-flex items-center gap-0.5 text-[11px] font-semibold px-1.5 py-0.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer ${palette.accentText}`}
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add</span>
                  </button>
                </div>
              </div>

              {pb.leaves.map((pl, lIdx) => {
                const { leaf } = pl;
                const isSelected = leaf.id === selectedLeafId;
                const isHovered = leaf.id === hoveredLeafId;
                const isStoryHit = highlightSet.has(leaf.id);
                const pickIndex = pickedLeafIds.indexOf(leaf.id);
                const isPicked = pickIndex >= 0;
                const practiced = isLeafPracticed(leaf);
                const exampleCount = leaf.userExamples.length;
                const isSpeaking = speakingLeafId === leaf.id;
                const isDraggedLeaf = activeLeafDrag?.leafId === leaf.id;
                const isDimmedByAxis =
                  effectiveAxisFilter !== null && leaf.axisId !== effectiveAxisFilter;
                const isDimmedByStory = hasStoryHighlight && !isStoryHit;
                const isDimmed =
                  !isDraggedLeaf && (isDimmedByAxis || isDimmedByStory || isDimmedByBranch);
                const hidePhrase =
                  isVisualRecall &&
                  !isHovered &&
                  !isSelected &&
                  !isStoryHit &&
                  !isPicked &&
                  !isDraggedLeaf;
                const axisInfo = axisMap.get(leaf.axisId);
                const axisDotClass = axisInfo
                  ? BRANCH_PALETTES[axisInfo.color].dot
                  : palette.dot;

                return (
                  <div
                    key={`${deck.id}-${leaf.id}`}
                    role="button"
                    tabIndex={0}
                    data-interactive="true"
                    onPointerDown={(e) => startLeafDrag(e, pl, false)}
                    onClick={() => {
                      if (comboPickMode && onTogglePickLeaf) {
                        onTogglePickLeaf(leaf.id);
                      } else {
                        onSelectLeaf(pb.branch.id, leaf.id);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (comboPickMode && onTogglePickLeaf) {
                          onTogglePickLeaf(leaf.id);
                        } else {
                          onSelectLeaf(pb.branch.id, leaf.id);
                        }
                      }
                    }}
                    onMouseEnter={() => setHoveredLeafId(leaf.id)}
                    onMouseLeave={() => setHoveredLeafId(null)}
                    style={
                      {
                        left: `${pl.x}px`,
                        top: `${pl.y}px`,
                        width: `${pl.width}px`,
                        height: `${pl.height}px`,
                        '--bloom-delay': `${80 + pb.branchIndex * 35 + lIdx * 22}ms`,
                      } as React.CSSProperties
                    }
                    className={`group absolute p-0 rounded-xl bg-white dark:bg-slate-900 border text-left box-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      isDraggedLeaf
                        ? 'z-40 scale-[1.03] shadow-xl ring-2 ring-blue-500/60 border-blue-500 cursor-grabbing'
                        : `transition-all duration-150 cursor-pointer mindmap-node-bloom ${
                            isStoryHit || isPicked
                              ? 'ring-3 ring-orange-500/45 border-orange-500 shadow-lg -translate-y-0.5 scale-[1.02] z-25'
                              : isSelected
                                ? `ring-2 ${palette.accentRing} shadow-md -translate-y-0.5 z-20`
                                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-600 hover:shadow-md hover:-translate-y-0.5 z-10'
                          }`
                    } ${isDimmed ? 'opacity-25 scale-[0.98]' : 'opacity-100'}`}
                  >
                    {/* Combo Pick Order Badge */}
                    {isPicked && (
                      <span className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-orange-600 text-white text-[11px] font-bold tabular-nums flex items-center justify-center shadow-sm z-10">
                        {pickIndex + 1}
                      </span>
                    )}

                    {/* Strictly Contained Inner Box */}
                    <div className="w-full h-full flex items-center gap-2 pl-1.5 pr-3 py-2 rounded-[11px] overflow-hidden box-border">
                      {/* Drag Handle (supports touch drag + double-click to reset single leaf position) */}
                      <div
                        data-leaf-drag-handle="true"
                        onPointerDown={(e) => startLeafDrag(e, pl, true)}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          if (!pl.hasCustomOffset) return;
                          updateOffsets((prev) => {
                            const next = { ...prev };
                            delete next[leaf.id];
                            return next;
                          });
                        }}
                        title={
                          pl.hasCustomOffset
                            ? 'Drag to move · Double-click to snap back'
                            : 'Drag to move or reorder'
                        }
                        className={`w-4 h-9 flex items-center justify-center rounded-md shrink-0 touch-none transition-colors ${
                          isDraggedLeaf
                            ? 'text-blue-500 cursor-grabbing'
                            : pl.hasCustomOffset
                              ? 'text-blue-500/70 hover:text-blue-600 cursor-grab'
                              : 'text-slate-300 dark:text-slate-700 group-hover:text-slate-400 dark:group-hover:text-slate-500 cursor-grab'
                        }`}
                      >
                        <GripVertical className="w-3.5 h-3.5" />
                      </div>

                      {/* Visual Memory Icon with Axis Color Indicator */}
                      <div className="relative shrink-0">
                        <div
                          className={`w-10 h-10 rounded-lg flex items-center justify-center text-[20px] overflow-hidden transition-transform duration-150 group-hover:scale-105 ${
                            isStoryHit || isPicked
                              ? 'bg-orange-100 dark:bg-orange-950/60'
                              : palette.accentBg
                          }`}
                          aria-hidden="true"
                        >
                          {leaf.icon}
                        </div>
                        <span
                          title={axisInfo?.label}
                          className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-slate-900 ${axisDotClass}`}
                        />
                      </div>

                      {/* Phrase & Meaning */}
                      <div className="min-w-0 flex-1 overflow-hidden">
                        <div className="flex items-center justify-between gap-1.5 min-w-0">
                          <span
                            className={`text-[13.5px] font-bold text-slate-900 dark:text-slate-100 truncate block min-w-0 transition-all duration-150 ${
                              hidePhrase ? 'blur-[6px] opacity-25 select-none' : 'blur-0 opacity-100'
                            }`}
                          >
                            {leaf.phrase}
                          </span>

                          {speechAvailable && (
                            <button
                              type="button"
                              onClick={(e) => handleSpeakLeaf(e, leaf)}
                              title="Listen"
                              aria-label={`Listen to ${leaf.phrase}`}
                              className={`w-6 h-6 inline-flex items-center justify-center rounded-md transition-all shrink-0 cursor-pointer ${
                                isSpeaking
                                  ? 'bg-blue-600 text-white opacity-100'
                                  : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'
                              }`}
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 mt-0.5 min-w-0">
                          <span className="text-xs text-slate-500 dark:text-slate-400 truncate min-w-0 flex-1">
                            {leaf.meaning}
                          </span>

                          {practiced && (
                            <span
                              className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 shrink-0 tabular-nums"
                              title={exampleCount > 0 ? `${exampleCount} notes` : 'Quiz passed'}
                            >
                              <Check className="w-3 h-3 stroke-[2.5]" />
                              <span>{exampleCount > 0 ? `${exampleCount} ex` : 'Done'}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </React.Fragment>
          );
        })}
      </div>

      {/* Floating Bottom-Left Zoom, Fit & Layout Controls */}
      <div
        data-interactive="true"
        data-canvas-control="true"
        className="absolute bottom-4 left-4 z-20 flex items-center gap-1 p-1 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border border-slate-200 dark:border-slate-700 rounded-xl shadow-sm"
      >
        <button
          type="button"
          onClick={() => zoomBy(0.88)}
          title="Zoom out"
          aria-label="Zoom out"
          className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => zoomToScale(1, true)}
          title="Reset 100%"
          aria-label="Reset zoom to 100%"
          className="px-2 h-8 text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer min-w-[48px]"
        >
          {Math.round(transform.scale * 100)}%
        </button>
        <button
          type="button"
          onClick={() => zoomBy(1.14)}
          title="Zoom in"
          aria-label="Zoom in"
          className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
        </button>
        <div className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-0.5" aria-hidden="true" />
        <button
          type="button"
          onClick={() => fitToViewport(true)}
          title="Fit view"
          className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          <span>Fit</span>
        </button>
        {customOffsetCount > 0 && (
          <>
            <div className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-0.5" aria-hidden="true" />
            <button
              type="button"
              onClick={handleResetOffsets}
              title="Reset custom leaf positions"
              className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </>
        )}
        {collapsedBranchIds.size > 0 && (
          <>
            <div className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-0.5" aria-hidden="true" />
            <button
              type="button"
              onClick={() => {
                setCollapsedBranchIds(new Set());
                requestAnimationFrame(() => fitToViewport(true));
              }}
              title="Expand all branches"
              className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Expand ({collapsedBranchIds.size})</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
};
