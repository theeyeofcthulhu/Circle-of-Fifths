import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CIRCLE_SLICES,
  OVERLAY_SLOTS,
  type ChordCell,
  type RingType,
  getRomanNumeralForCell,
  isCellHighlighted,
  normalizeStep,
} from '../data/circleData';

export type MovablePart = 'overlay' | 'highlighter';

interface CircleWheelProps {
  overlayAngle: number;
  highlighterAngle: number;
  onOverlayAngleChange: (angle: number) => void;
  onHighlighterAngleChange: (angle: number) => void;
  grabbedPart: MovablePart | null;
  onGrabbedPartChange: (part: MovablePart | null) => void;
  onChordClick: (cell: ChordCell, roman: string, shiftKey: boolean) => void;
  activeChordId: string | null;
}

const CX = 400;
const CY = 400;

// Ring radii inside 800x800 viewBox
const R_HUB = 104;
const R_INNER_OUT = 178; // Major ring: 104..178
const R_MID_OUT = 252; // Minor ring: 178..252
const R_OUTER_OUT = 326; // Dim ring: 252..326
const R_MODE_IN = 330;
const R_MODE_OUT = 388; // Outer mode ring: 330..388

const RING_GEOMETRY: Record<RingType, { rIn: number; rOut: number; rMid: number; badgeSize: number }> = {
  major: { rIn: R_HUB, rOut: R_INNER_OUT, rMid: 141, badgeSize: 28 },
  minor: { rIn: R_INNER_OUT, rOut: R_MID_OUT, rMid: 215, badgeSize: 34 },
  dim: { rIn: R_MID_OUT, rOut: R_OUTER_OUT, rMid: 289, badgeSize: 37 },
};

function describeFullAnnulus(cx: number, cy: number, rIn: number, rOut: number): string {
  return [
    `M ${cx - rOut} ${cy}`,
    `A ${rOut} ${rOut} 0 1 0 ${cx + rOut} ${cy}`,
    `A ${rOut} ${rOut} 0 1 0 ${cx - rOut} ${cy}`,
    `M ${cx - rIn} ${cy}`,
    `A ${rIn} ${rIn} 0 1 1 ${cx + rIn} ${cy}`,
    `A ${rIn} ${rIn} 0 1 1 ${cx - rIn} ${cy}`,
    'Z',
  ].join(' ');
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeAnnularSector(
  cx: number,
  cy: number,
  rIn: number,
  rOut: number,
  startDeg: number,
  endDeg: number
): string {
  const p1 = polarToCartesian(cx, cy, rOut, startDeg);
  const p2 = polarToCartesian(cx, cy, rOut, endDeg);
  const p3 = polarToCartesian(cx, cy, rIn, endDeg);
  const p4 = polarToCartesian(cx, cy, rIn, startDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;

  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOut} ${rOut} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rIn} ${rIn} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

// 3-3-1 stepped window for the 7-chord key highlighter (centered at 0 deg)
function describeHighlighterPath(): string {
  const p1 = polarToCartesian(CX, CY, R_HUB, -45);
  const p2 = polarToCartesian(CX, CY, R_HUB, 45);
  const p3 = polarToCartesian(CX, CY, R_MID_OUT, 45);
  const p4 = polarToCartesian(CX, CY, R_MID_OUT, 15);
  const p5 = polarToCartesian(CX, CY, R_OUTER_OUT, 15);
  const p6 = polarToCartesian(CX, CY, R_OUTER_OUT, -15);
  const p7 = polarToCartesian(CX, CY, R_MID_OUT, -15);
  const p8 = polarToCartesian(CX, CY, R_MID_OUT, -45);

  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${R_HUB} ${R_HUB} 0 0 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${R_MID_OUT} ${R_MID_OUT} 0 0 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    `L ${p5.x.toFixed(2)} ${p5.y.toFixed(2)}`,
    `A ${R_OUTER_OUT} ${R_OUTER_OUT} 0 0 0 ${p6.x.toFixed(2)} ${p6.y.toFixed(2)}`,
    `L ${p7.x.toFixed(2)} ${p7.y.toFixed(2)}`,
    `A ${R_MID_OUT} ${R_MID_OUT} 0 0 0 ${p8.x.toFixed(2)} ${p8.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function describeModeArcPath(offset: number, flipBottom: boolean): string {
  const centerDeg = offset * 30;
  const r = 357;
  const startDeg = centerDeg - 14;
  const endDeg = centerDeg + 14;

  if (!flipBottom) {
    const p1 = polarToCartesian(CX, CY, r, startDeg);
    const p2 = polarToCartesian(CX, CY, r, endDeg);
    return `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${r} ${r} 0 0 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }

  // Flip arc direction when in bottom half so mode names stay upright
  const rBottom = 363;
  const p1 = polarToCartesian(CX, CY, rBottom, endDeg);
  const p2 = polarToCartesian(CX, CY, rBottom, startDeg);
  return `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${rBottom} ${rBottom} 0 0 0 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
}

const HIGHLIGHTER_PATH = describeHighlighterPath();

export const CircleWheel: React.FC<CircleWheelProps> = ({
  overlayAngle,
  highlighterAngle,
  onOverlayAngleChange,
  onHighlighterAngleChange,
  grabbedPart,
  onGrabbedPartChange,
  onChordClick,
  activeChordId,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoverHint, setHoverHint] = useState<string | null>(null);

  const prevPointerAngleRef = useRef<number>(0);
  const startPartAngleRef = useRef<number>(0);
  const accumulatedDeltaRef = useRef<number>(0);
  const activePointerIdRef = useRef<number | null>(null);

  const overlayStep = normalizeStep(Math.round(overlayAngle / 30));
  const highlighterStep = normalizeStep(Math.round(highlighterAngle / 30));

  const getPointerAngleDeg = useCallback((clientX: number, clientY: number): number => {
    const svg = svgRef.current;
    if (!svg) return 0;
    const rect = svg.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const dx = clientX - centerX;
    const dy = clientY - centerY;
    // 0 deg at top, clockwise positive
    return (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  }, []);

  const pickUpPart = (part: MovablePart, e: React.PointerEvent) => {
    if (grabbedPart) return;
    e.stopPropagation();
    e.preventDefault();
    activePointerIdRef.current = e.pointerId;
    const initialPointerAngle = getPointerAngleDeg(e.clientX, e.clientY);
    prevPointerAngleRef.current = initialPointerAngle;
    accumulatedDeltaRef.current = 0;
    startPartAngleRef.current = part === 'overlay' ? overlayAngle : highlighterAngle;
    onGrabbedPartChange(part);
  };

  const handleFollowPointerMove = useCallback(
    (e: PointerEvent) => {
      if (!grabbedPart || e.pointerId !== activePointerIdRef.current) return;
      const nextAngle = getPointerAngleDeg(e.clientX, e.clientY);
      let delta = nextAngle - prevPointerAngleRef.current;
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;
      accumulatedDeltaRef.current += delta;
      prevPointerAngleRef.current = nextAngle;

      const updated = startPartAngleRef.current + accumulatedDeltaRef.current;
      if (grabbedPart === 'overlay') {
        onOverlayAngleChange(updated);
      } else {
        onHighlighterAngleChange(updated);
      }
    },
    [grabbedPart, getPointerAngleDeg, onOverlayAngleChange, onHighlighterAngleChange]
  );

  const dropPart = useCallback(
    (e: PointerEvent) => {
      if (!grabbedPart || e.pointerId !== activePointerIdRef.current) return;
      activePointerIdRef.current = null;
      if (grabbedPart === 'overlay') {
        onOverlayAngleChange(Math.round(overlayAngle / 30) * 30);
      } else {
        onHighlighterAngleChange(Math.round(highlighterAngle / 30) * 30);
      }
      onGrabbedPartChange(null);
    },
    [
      grabbedPart,
      overlayAngle,
      highlighterAngle,
      onOverlayAngleChange,
      onHighlighterAngleChange,
      onGrabbedPartChange,
    ]
  );

  // Escape key cancels rotation back to starting angle
  useEffect(() => {
    if (!grabbedPart) return;
    window.addEventListener('pointermove', handleFollowPointerMove);
    window.addEventListener('pointerup', dropPart);
    window.addEventListener('pointercancel', dropPart);
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        activePointerIdRef.current = null;
        if (grabbedPart === 'overlay') {
          onOverlayAngleChange(startPartAngleRef.current);
        } else {
          onHighlighterAngleChange(startPartAngleRef.current);
        }
        onGrabbedPartChange(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointermove', handleFollowPointerMove);
      window.removeEventListener('pointerup', dropPart);
      window.removeEventListener('pointercancel', dropPart);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [grabbedPart, handleFollowPointerMove, dropPart, onOverlayAngleChange, onHighlighterAngleChange, onGrabbedPartChange]);

  const snapPreviewAngle =
    grabbedPart === 'overlay'
      ? Math.round(overlayAngle / 30) * 30
      : grabbedPart === 'highlighter'
        ? Math.round(highlighterAngle / 30) * 30
        : null;

  return (
    <div className="relative flex w-full max-w-[600px] flex-col items-center select-none">
      <svg
        ref={svgRef}
        viewBox="0 0 800 800"
        className="w-full max-w-[600px] aspect-square touch-none drop-shadow-[0_24px_48px_rgba(0,0,0,0.45)]"
      >
        <defs>
          <radialGradient id="hubGradient" cx="45%" cy="40%" r="65%">
            <stop offset="0%" stopColor="#ECEEF2" />
            <stop offset="65%" stopColor="#D6D9DF" />
            <stop offset="100%" stopColor="#B8BDC6" />
          </radialGradient>

          <radialGradient id="modeRingGrad" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor="#E5E8ED" />
            <stop offset="75%" stopColor="#CFD3DA" />
            <stop offset="100%" stopColor="#B7BCC5" />
          </radialGradient>

          <filter id="badgeShadow" x="-15%" y="-15%" width="130%" height="130%">
            <feDropShadow dx="0" dy="1" stdDeviation="1.2" floodColor="#000000" floodOpacity="0.24" />
          </filter>

          <filter id="highlighterGlow" x="-10%" y="-10%" width="120%" height="120%">
            <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#000000" floodOpacity="0.35" />
          </filter>

          {/* Arc text paths for mode names */}
          {OVERLAY_SLOTS.map((slot) => {
            if (!slot.mode) return null;
            const worldDeg = (((overlayAngle + slot.offset * 30) % 360) + 360) % 360;
            const flipBottom = worldDeg > 95 && worldDeg < 265;
            return (
              <path
                key={`mode-arc-${slot.offset}`}
                id={`mode-arc-${slot.offset}`}
                d={describeModeArcPath(slot.offset, flipBottom)}
              />
            );
          })}
        </defs>

        {/* Outer disc subtle backing */}
        <circle cx={CX} cy={CY} r={R_MODE_OUT + 4} fill="#9EA3AD" />

        {/* Stationary Base Chord Disc */}
        <g>
          <circle cx={CX} cy={CY} r={R_MODE_IN} fill="#FAFAFC" />

          {CIRCLE_SLICES.map((slice) => {
            const startDeg = slice.sliceIndex * 30 - 15;
            const endDeg = slice.sliceIndex * 30 + 15;
            const badgeAngle = slice.sliceIndex * 30 + 5.8;

            return (
              <g key={`slice-${slice.sliceIndex}`}>
                {(['major', 'minor', 'dim'] as RingType[]).map((ring) => {
                  const cell = slice[ring];
                  const geom = RING_GEOMETRY[ring];
                  const highlighted = isCellHighlighted(
                    slice.sliceIndex,
                    ring,
                    highlighterStep
                  );
                  const isPlaying = activeChordId === cell.id;
                  const sectorPath = describeAnnularSector(
                    CX,
                    CY,
                    geom.rIn,
                    geom.rOut,
                    startDeg,
                    endDeg
                  );
                  const badgeCenter = polarToCartesian(CX, CY, geom.rMid, badgeAngle);
                  const half = geom.badgeSize / 2;
                  const roman = getRomanNumeralForCell(
                    slice.sliceIndex,
                    ring,
                    overlayStep
                  );

                  return (
                    <g
                      key={cell.id}
                      onClick={(e) => {
                        if (grabbedPart) return;
                        e.stopPropagation();
                        onChordClick(cell, roman, e.shiftKey);
                      }}
                      onMouseEnter={() => {
                        if (!grabbedPart) {
                          const label = cell.secondary
                            ? `${cell.primary}/${cell.secondary}`
                            : cell.primary;
                          setHoverHint(
                            `Click to play ${label} (${roman}) · Shift+Click to add to song`
                          );
                        }
                      }}
                      onMouseLeave={() => setHoverHint(null)}
                      className="cursor-pointer group"
                    >
                      {/* Wedge background */}
                      <path
                        d={sectorPath}
                        fill={
                          isPlaying
                            ? '#FFF5D6'
                            : highlighted
                              ? '#FFFFFF'
                              : '#F1F2F6'
                        }
                        stroke="#2D3139"
                        strokeWidth="1.3"
                        className="transition-colors duration-150 group-hover:fill-[#EDF2FF]"
                      />

                      {/* Chord badge (Square or Circle) */}
                      <g
                        opacity={grabbedPart ? 0.92 : highlighted ? 1 : 0.56}
                        className="transition-opacity duration-200"
                        filter="url(#badgeShadow)"
                      >
                        {cell.shape === 'square' ? (
                          <rect
                            x={badgeCenter.x - half}
                            y={badgeCenter.y - half}
                            width={geom.badgeSize}
                            height={geom.badgeSize}
                            rx={4}
                            fill={cell.color}
                            stroke={isPlaying ? '#111827' : '#1F2329'}
                            strokeWidth={isPlaying ? 2.8 : 1.5}
                          />
                        ) : (
                          <circle
                            cx={badgeCenter.x}
                            cy={badgeCenter.y}
                            r={half}
                            fill={cell.color}
                            stroke={isPlaying ? '#111827' : '#1F2329'}
                            strokeWidth={isPlaying ? 2.8 : 1.5}
                          />
                        )}

                        {/* Active playing pulse ring */}
                        {isPlaying && (
                          <circle
                            cx={badgeCenter.x}
                            cy={badgeCenter.y}
                            r={half + 5}
                            fill="none"
                            stroke={cell.color}
                            strokeWidth="2.5"
                            opacity="0.85"
                          />
                        )}

                        {/* Chord Name Label (kept upright for effortless reading) */}
                        {cell.secondary ? (
                          <g>
                            <text
                              x={badgeCenter.x}
                              y={badgeCenter.y - 4}
                              textAnchor="middle"
                              dominantBaseline="central"
                              fill={cell.lightText ? '#FFFFFF' : '#181A1F'}
                              fontSize={ring === 'major' ? 9.5 : 10.5}
                              fontWeight="700"
                              letterSpacing="-0.02em"
                              className="pointer-events-none"
                            >
                              {cell.primary}
                            </text>
                            <line
                              x1={badgeCenter.x - half * 0.58}
                              y1={badgeCenter.y + 1.2}
                              x2={badgeCenter.x + half * 0.58}
                              y2={badgeCenter.y + 1.2}
                              stroke={
                                cell.lightText
                                  ? 'rgba(255,255,255,0.65)'
                                  : 'rgba(24,26,31,0.5)'
                              }
                              strokeWidth="1"
                            />
                            <text
                              x={badgeCenter.x}
                              y={badgeCenter.y + 7.5}
                              textAnchor="middle"
                              dominantBaseline="central"
                              fill={cell.lightText ? '#FFFFFF' : '#181A1F'}
                              fontSize={ring === 'major' ? 9 : 10}
                              fontWeight="700"
                              letterSpacing="-0.02em"
                              className="pointer-events-none"
                            >
                              {cell.secondary}
                            </text>
                          </g>
                        ) : (
                          <text
                            x={badgeCenter.x}
                            y={badgeCenter.y + 0.5}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill={cell.lightText ? '#FFFFFF' : '#181A1F'}
                            fontSize={
                              cell.primary.length >= 3
                                ? ring === 'major'
                                  ? 10.5
                                  : 11.5
                                : ring === 'major'
                                  ? 13
                                  : 14
                            }
                            fontWeight="700"
                            letterSpacing="-0.02em"
                            className="pointer-events-none"
                          >
                            {cell.primary}
                          </text>
                        )}
                      </g>
                    </g>
                  );
                })}
              </g>
            );
          })}
        </g>

        {/* Snap Preview Ghost when rotating */}
        {snapPreviewAngle !== null && (
          <g
            transform={`rotate(${snapPreviewAngle} ${CX} ${CY})`}
            className="pointer-events-none"
          >
            {grabbedPart === 'highlighter' ? (
              <path
                d={HIGHLIGHTER_PATH}
                fill="rgba(97, 175, 239, 0.08)"
                stroke="#61AFEF"
                strokeWidth="2.5"
                strokeDasharray="6 5"
              />
            ) : (
              <path
                d={describeAnnularSector(
                  CX,
                  CY,
                  R_HUB,
                  R_MODE_OUT,
                  -15,
                  15
                )}
                fill="rgba(97, 175, 239, 0.09)"
                stroke="#61AFEF"
                strokeWidth="2.5"
                strokeDasharray="6 5"
              />
            )}
          </g>
        )}

        {/* MOVABLE PART A: Roman Numerals Overlay + Outer Mode Ring */}
        <g
          transform={`rotate(${overlayAngle} ${CX} ${CY})`}
          style={{
            transition:
              grabbedPart === 'overlay' ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          {/* Outer Mode Ring */}
          <g
            onPointerDown={(e) => pickUpPart('overlay', e)}
            onMouseEnter={() => {
              if (!grabbedPart) {
                setHoverHint('Press and drag Mode Ring to rotate key & Roman numerals');
              }
            }}
            onMouseLeave={() => setHoverHint(null)}
            className={grabbedPart === 'overlay' ? 'cursor-grabbing' : 'cursor-grab'}
          >
            <path
              d={describeFullAnnulus(CX, CY, R_MODE_IN, R_MODE_OUT)}
              fillRule="evenodd"
              fill="url(#modeRingGrad)"
              stroke={grabbedPart === 'overlay' ? '#61AFEF' : '#8A909B'}
              strokeWidth={grabbedPart === 'overlay' ? 3 : 2}
            />

            {/* Subtle inner bevel on the mode ring */}
            <circle
              cx={CX}
              cy={CY}
              r={R_MODE_IN + 2}
              fill="none"
              stroke="rgba(255,255,255,0.6)"
              strokeWidth="1.5"
            />

            {/* Subtle tick separators for the 12 slots on the mode ring */}
            {OVERLAY_SLOTS.map((slot) => {
              const tickAngle = slot.offset * 30 - 15;
              const pIn = polarToCartesian(CX, CY, R_MODE_IN + 3, tickAngle);
              const pOut = polarToCartesian(CX, CY, R_MODE_OUT - 3, tickAngle);
              return (
                <line
                  key={`tick-${slot.offset}`}
                  x1={pIn.x}
                  y1={pIn.y}
                  x2={pOut.x}
                  y2={pOut.y}
                  stroke="rgba(65, 72, 84, 0.2)"
                  strokeWidth="1"
                />
              );
            })}

            {/* Mode Labels */}
            {OVERLAY_SLOTS.map((slot) => {
              if (!slot.mode) return null;
              const isSelectedMode =
                normalizeStep(highlighterStep - overlayStep) === slot.offset;
              return (
                <text
                  key={`mode-label-${slot.offset}`}
                  fill={isSelectedMode ? '#1E293B' : '#4B5260'}
                  fontSize="19"
                  fontWeight={isSelectedMode ? '800' : '600'}
                  letterSpacing="0.02em"
                >
                  <textPath
                    href={`#mode-arc-${slot.offset}`}
                    startOffset="50%"
                    textAnchor="middle"
                  >
                    {slot.mode}
                  </textPath>
                </text>
              );
            })}

            {/* Subtle grip dots at 6 o'clock of the outer mode ring */}
            <g opacity="0.45">
              {[-6, 0, 6].map((dx) => (
                <circle
                  key={dx}
                  cx={CX + dx}
                  cy={CY + (R_MODE_IN + R_MODE_OUT) / 2}
                  r={2}
                  fill="#4B5260"
                />
              ))}
            </g>
          </g>

          {/* Roman Numerals Overlay (moves with Outer Mode Ring) */}
          {OVERLAY_SLOTS.map((slot) => {
            const numeralAngle = slot.offset * 30 - 7.5;
            return (['major', 'minor', 'dim'] as RingType[]).map((ring) => {
              const geom = RING_GEOMETRY[ring];
              const pos = polarToCartesian(CX, CY, geom.rMid, numeralAngle);
              const numeral = slot.numerals[ring];
              const isRoot =
                (ring === 'major' && numeral === 'I') ||
                (ring === 'minor' && numeral === 'i') ||
                (ring === 'dim' && numeral === 'i°');

              return (
                <g
                  key={`roman-${slot.offset}-${ring}`}
                  onPointerDown={(e) => pickUpPart('overlay', e)}
                  onMouseEnter={() => {
                    if (!grabbedPart) {
                      setHoverHint('Press and drag Roman numerals or Mode Ring to rotate key');
                    }
                  }}
                  onMouseLeave={() => setHoverHint(null)}
                  className={grabbedPart === 'overlay' ? 'cursor-grabbing' : 'cursor-grab'}
                >
                  {/* Invisible comfortable click target around Roman numeral */}
                  <circle cx={pos.x} cy={pos.y} r={14} fill="transparent" />
                  <text
                    x={pos.x}
                    y={pos.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={isRoot ? '#111827' : '#2D3139'}
                    fontSize={ring === 'major' ? 14 : 13.5}
                    fontWeight={isRoot ? '800' : '700'}
                    transform={`rotate(${-overlayAngle} ${pos.x} ${pos.y})`}
                    className="pointer-events-none"
                  >
                    {numeral}
                  </text>
                </g>
              );
            });
          })}
        </g>

        {/* MOVABLE PART B: 7-Chord Key Highlighter */}
        <g
          transform={`rotate(${highlighterAngle} ${CX} ${CY})`}
          style={{
            transition:
              grabbedPart === 'highlighter'
                ? 'none'
                : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          {/* Soft crisp white outer halo so black border reads clearly against dark colors */}
          <path
            d={HIGHLIGHTER_PATH}
            fill="none"
            stroke="rgba(255, 255, 255, 0.85)"
            strokeWidth="7.5"
            strokeLinejoin="round"
            className="pointer-events-none"
          />

          {/* Bold black 7-chord highlighter frame */}
          <path
            d={HIGHLIGHTER_PATH}
            fill="none"
            stroke={grabbedPart === 'highlighter' ? '#61AFEF' : '#111318'}
            strokeWidth="4.2"
            strokeLinejoin="round"
            filter="url(#highlighterGlow)"
            className="pointer-events-none"
          />

          {/* Wide invisible stroke hit target along the frame */}
          <path
            d={HIGHLIGHTER_PATH}
            fill="none"
            stroke="transparent"
            strokeWidth="20"
            strokeLinejoin="round"
            pointerEvents="stroke"
            onPointerDown={(e) => pickUpPart('highlighter', e)}
            onMouseEnter={() => {
              if (!grabbedPart) {
                setHoverHint('Press and drag the 7-Chord Highlighter frame to move across modes');
              }
            }}
            onMouseLeave={() => setHoverHint(null)}
            className={grabbedPart === 'highlighter' ? 'cursor-grabbing' : 'cursor-grab'}
          />

          {/* Subtle top grab tab on the outer tip of the 7-chord highlighter */}
          <g
            onPointerDown={(e) => pickUpPart('highlighter', e)}
            onMouseEnter={() => {
              if (!grabbedPart) {
                setHoverHint('Press and drag to move the 7-Chord Key Highlighter');
              }
            }}
            onMouseLeave={() => setHoverHint(null)}
            className={grabbedPart === 'highlighter' ? 'cursor-grabbing' : 'cursor-grab'}
          >
            <rect
              x={CX - 22}
              y={CY - R_OUTER_OUT - 9}
              width={44}
              height={16}
              rx={8}
              fill={grabbedPart === 'highlighter' ? '#61AFEF' : '#181B22'}
              stroke="#FFFFFF"
              strokeWidth="1.5"
            />
            <text
              x={CX}
              y={CY - R_OUTER_OUT - 1}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#FFFFFF"
              fontSize="9.5"
              fontWeight="700"
              letterSpacing="0.04em"
              className="pointer-events-none"
            >
              KEY
            </text>
          </g>
        </g>

        {/* Center Hub */}
        <g className="pointer-events-none">
          <circle
            cx={CX}
            cy={CY}
            r={R_HUB}
            fill="url(#hubGradient)"
            stroke="#323741"
            strokeWidth="2"
          />
          <circle
            cx={CX}
            cy={CY}
            r={R_HUB - 6}
            fill="none"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="1"
          />
        </g>
      </svg>

      {/* Subtle Contextual Interaction Hint */}
      <div className="mt-3 h-6 flex items-center justify-center text-xs tracking-wide text-slate-300/90">
        {grabbedPart === 'overlay' ? (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/20 text-blue-200 border border-blue-400/30 font-medium">
            Dragging Mode Ring &amp; Roman Numerals — release to drop (Esc to cancel)
          </span>
        ) : grabbedPart === 'highlighter' ? (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/20 text-blue-200 border border-blue-400/30 font-medium">
            Dragging 7-Chord Highlighter — release to drop (Esc to cancel)
          </span>
        ) : (
          <span className="text-slate-400">
            {hoverHint ??
              'Click any chord to hear it · Click and drag the Mode Ring or 7-Chord frame to move'}
          </span>
        )}
      </div>
    </div>
  );
};
