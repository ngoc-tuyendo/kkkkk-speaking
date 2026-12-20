import React from 'react';
import type { ChunkSegment, ChunkSegmentType } from '../types/kkkkk';

interface ChunkSegmentViewProps {
  segments: ChunkSegment[];
  showSlashes?: boolean;
  className?: string;
}

const SEGMENT_STYLES: Record<ChunkSegmentType, string> = {
  fixed:
    'bg-violet-50 dark:bg-violet-950/60 text-violet-800 dark:text-violet-200 border border-violet-200/80 dark:border-violet-800 font-semibold px-1.5 py-0.5 rounded-md',
  'semi-fixed':
    'bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200 border border-blue-200/80 dark:border-blue-800 font-semibold px-1.5 py-0.5 rounded-md',
  core: 'bg-orange-100 dark:bg-orange-950/70 text-orange-900 dark:text-orange-200 border border-orange-300/80 dark:border-orange-800 font-bold px-1.5 py-0.5 rounded-md',
  closer:
    'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 border border-teal-200/80 dark:border-teal-800 font-semibold px-1.5 py-0.5 rounded-md',
  text: 'text-slate-800 dark:text-slate-200',
};

export const ChunkSegmentView: React.FC<ChunkSegmentViewProps> = ({
  segments,
  showSlashes = true,
  className = '',
}) => {
  const visibleSegments = segments
    .map((seg) => ({ ...seg, text: seg.text.trim() }))
    .filter((seg) => seg.text.length > 0);

  return (
    <div className={`text-[13.5px] leading-7 flex flex-wrap items-baseline gap-y-1 min-w-0 max-w-full ${className}`}>
      {visibleSegments.map((seg, idx) => {
        const next = visibleSegments[idx + 1];
        const shouldSlash =
          showSlashes &&
          next &&
          (seg.type !== 'text' || next.type !== 'text');

        return (
          <React.Fragment key={`${seg.type}-${idx}`}>
            <span className={`max-w-full break-words ${SEGMENT_STYLES[seg.type]}`}>{seg.text}</span>
            {next &&
              (shouldSlash ? (
                <span
                  aria-hidden="true"
                  className="mx-1.5 text-slate-300 dark:text-slate-600 font-bold text-xs select-none"
                >
                  /
                </span>
              ) : (
                <span>&nbsp;</span>
              ))}
          </React.Fragment>
        );
      })}
    </div>
  );
};

export const ChunkColorLegend: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 ${className}`}>
    <span className="inline-flex items-center gap-1">
      <span className="w-2.5 h-2.5 rounded-xs bg-violet-200 border border-violet-400" />
      <span>Fixed</span>
    </span>
    <span className="inline-flex items-center gap-1">
      <span className="w-2.5 h-2.5 rounded-xs bg-blue-200 border border-blue-400" />
      <span>Semi-fixed</span>
    </span>
    <span className="inline-flex items-center gap-1">
      <span className="w-2.5 h-2.5 rounded-xs bg-orange-300 border border-orange-500" />
      <span>Core</span>
    </span>
    <span className="inline-flex items-center gap-1">
      <span className="w-2.5 h-2.5 rounded-xs bg-teal-200 border border-teal-400" />
      <span>Closer</span>
    </span>
  </div>
);
