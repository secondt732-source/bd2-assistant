import React from 'react';
import { BattleActionStep, BattleGridCell } from '../types/bd2';

interface Props {
  grid: Array<BattleGridCell | null>;
  actionOrder: BattleActionStep[];
  title?: string;
  compact?: boolean;
}

/**
 * Visualizes Brown Dust 2's 3x4 (12-cell) tactical battle grid + 1..5 action order bar.
 */
export const TacticalGrid3x4: React.FC<Props> = ({ grid, actionOrder, title, compact = false }) => {
  // Map characterName -> action order number for overlay badge on grid
  const orderMap = new Map<string, number>();
  for (const act of actionOrder) {
    if (!orderMap.has(act.characterName)) {
      orderMap.set(act.characterName, act.order);
    }
  }

  const cells = Array.from({ length: 12 }, (_, idx) => grid[idx] ?? null);

  return (
    <div className="space-y-3">
      {title && <div className="text-xs font-semibold text-slate-500">{title}</div>}

      {/* 3x4 Grid */}
      <div className="grid grid-cols-4 gap-2 bg-slate-100/80 p-3 rounded-2xl border border-slate-200/80">
        {cells.map((cell, idx) => {
          if (!cell) {
            return (
              <div
                key={idx}
                className={`${
                  compact ? 'h-14' : 'h-20'
                } rounded-xl border border-dashed border-slate-200/90 bg-white/40 flex items-center justify-center text-[10px] text-slate-300`}
              >
                {idx + 1}
              </div>
            );
          }

          const orderNum = orderMap.get(cell.characterName);
          const isSkill = cell.actionType !== 'attack' && cell.actionType !== 'dead';

          return (
            <div
              key={idx}
              className={`${
                compact ? 'h-14 p-1.5' : 'h-20 p-2'
              } relative rounded-xl border bg-white border-indigo-200 shadow-sm flex flex-col items-center justify-center text-center overflow-hidden`}
              title={`${cell.characterName}（${cell.costumeName}）${cell.sp != null ? ` · SP ${cell.sp}` : ''}`}
            >
              {orderNum !== undefined && (
                <span className="absolute top-1 left-1 w-4 h-4 rounded-full bg-slate-900 text-white text-[10px] font-bold flex items-center justify-center">
                  {orderNum}
                </span>
              )}
              {cell.sp !== null && (
                <span className="absolute top-1 right-1 px-1 rounded bg-indigo-50 text-indigo-700 text-[9px] font-bold">
                  {cell.sp}SP
                </span>
              )}

              {cell.icon && !compact && (
                <img
                  src={cell.icon}
                  alt={cell.characterName}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-lg object-cover border border-slate-100 mb-0.5"
                />
              )}
              <div className="text-[11px] font-bold text-slate-900 truncate w-full leading-tight">
                {cell.characterName}
              </div>
              {cell.costumeName && (
                <div
                  className={`text-[9px] truncate w-full leading-tight ${
                    isSkill ? 'text-indigo-600' : 'text-slate-400'
                  }`}
                >
                  {cell.costumeName}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 1 -> 5 Action Order Strip */}
      {actionOrder.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-500 mr-1">出手顺序:</span>
          {actionOrder.map((step) => (
            <div
              key={`${step.order}_${step.characterName}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs shadow-sm"
            >
              <span className="w-4 h-4 rounded-full bg-slate-900 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                {step.order}
              </span>
              <span className="font-semibold text-slate-800">{step.characterName}</span>
              {step.costumeName && (
                <span className="text-[11px] text-indigo-600">「{step.costumeName}」</span>
              )}
              {step.sp !== null && (
                <span className="text-[10px] text-slate-400">{step.sp}SP</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
