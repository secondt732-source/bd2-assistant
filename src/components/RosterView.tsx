import React, { useMemo, useState } from 'react';
import { Check, Search, Users, Sparkles } from 'lucide-react';
import { CostumeData, OwnedCostumeState } from '../types/bd2';
import { resolveSkillLevel } from '../engine/skillParser';

interface Props {
  costumes: CostumeData[];
  ownedCostumes: Record<string, OwnedCostumeState>;
  onToggleCostume: (id: string) => void;
  onUpdateCostumeState: (id: string, patch: Partial<OwnedCostumeState>) => void;
  onBatchOwnCostumes: (ids: string[], dup?: 0 | 1 | 2 | 3 | 4 | 5) => void;
}

const ELEMENTS = ['全部', '水', '火', '风', '光', '暗'];
const ATK_TYPES = ['全部', '物理', '魔法'];

export const RosterView: React.FC<Props> = ({
  costumes,
  ownedCostumes,
  onToggleCostume,
  onUpdateCostumeState,
  onBatchOwnCostumes,
}) => {
  const [search, setSearch] = useState('');
  const [elemFilter, setElemFilter] = useState('全部');
  const [atkFilter, setAtkFilter] = useState('全部');
  const [onlyOwned, setOnlyOwned] = useState(false);

  const ownedCount = useMemo(
    () => Object.values(ownedCostumes).filter((s) => s.owned).length,
    [ownedCostumes]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return costumes.filter((c) => {
      if (onlyOwned && !ownedCostumes[c.id]?.owned) return false;
      if (elemFilter !== '全部' && c.element !== elemFilter) return false;
      if (atkFilter !== '全部' && !c.attackType.includes(atkFilter)) return false;
      if (
        q &&
        !c.characterName.toLowerCase().includes(q) &&
        !c.costumeName.toLowerCase().includes(q) &&
        !c.roleBuckets.some((b) => b.includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [costumes, ownedCostumes, search, elemFilter, atkFilter, onlyOwned]);

  const handleSelectCoreT0 = () => {
    const coreIds = costumes
      .filter(
        (c) =>
          c.ratings.overall === 'T0' ||
          c.ratings.overall === 'T0.5' ||
          c.ratings.story_tower === 'T0'
      )
      .slice(0, 15)
      .map((c) => c.id);
    onBatchOwnCostumes(coreIds, 3);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-bd2-surface border border-bd2-border rounded-xl p-4">
        <div>
          <h2 className="text-lg font-semibold text-amber-400 flex items-center gap-2">
            <Users className="w-5 h-5" />
            我的服装库（已勾选 {ownedCount} / {costumes.length} 套服装）
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            棕色尘埃2 以「服装」为技能单位。勾选已有服装并设置突破等级（+0~+5）与减费潜能，计算器会自动套用真实 SP 消耗与倍率。
          </p>
        </div>
        <button
          type="button"
          onClick={handleSelectCoreT0}
          className="px-3 py-2 text-xs font-medium rounded-lg bg-indigo-600/20 text-indigo-300 border border-indigo-500/40 hover:bg-indigo-600/30 flex items-center gap-1.5"
        >
          <Sparkles className="w-4 h-4" />
          一键勾选 T0/T0.5 核心服装(+3) 快速测试
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 bg-bd2-surface border border-bd2-border rounded-xl p-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索角色名、服装名或职能（如：海伦娜、魔攻增益、连锁）"
            className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg bg-bd2-bg border border-bd2-border text-slate-100"
          />
        </div>

        <div className="flex items-center gap-1">
          {ELEMENTS.map((el) => (
            <button
              key={el}
              type="button"
              onClick={() => setElemFilter(el)}
              className={`px-2.5 py-1 text-xs rounded-md border ${
                elemFilter === el
                  ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                  : 'bg-bd2-bg border-bd2-border text-slate-400'
              }`}
            >
              {el}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          {ATK_TYPES.map((at) => (
            <button
              key={at}
              type="button"
              onClick={() => setAtkFilter(at)}
              className={`px-2.5 py-1 text-xs rounded-md border ${
                atkFilter === at
                  ? 'bg-indigo-500/20 border-indigo-500 text-indigo-300'
                  : 'bg-bd2-bg border-bd2-border text-slate-400'
              }`}
            >
              {at}
            </button>
          ))}
        </div>

        <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={onlyOwned}
            onChange={(e) => setOnlyOwned(e.target.checked)}
            className="rounded border-bd2-border bg-bd2-bg accent-amber-500"
          />
          仅看已拥有
        </label>
      </div>

      {/* Costume grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {filtered.map((c) => {
          const state = ownedCostumes[c.id];
          const isOwned = !!state?.owned;
          const resolved = resolveSkillLevel(c, state);

          return (
            <div
              key={c.id}
              className={`rounded-xl border p-3.5 transition ${
                isOwned
                  ? 'bg-bd2-card border-amber-500/60 shadow-sm shadow-amber-500/10'
                  : 'bg-bd2-surface border-bd2-border hover:border-slate-600'
              }`}
            >
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => onToggleCostume(c.id)}
                  className={`mt-0.5 w-6 h-6 rounded-md border flex items-center justify-center shrink-0 transition ${
                    isOwned
                      ? 'bg-amber-500 border-amber-400 text-slate-950'
                      : 'bg-bd2-bg border-slate-600 text-transparent hover:border-amber-500/50'
                  }`}
                >
                  <Check className="w-4 h-4 stroke-[3]" />
                </button>

                {c.icon && (
                  <img
                    src={c.icon}
                    alt={c.costumeName}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-lg object-cover bg-bd2-bg border border-bd2-border shrink-0"
                  />
                )}

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <div className="truncate">
                      <span className="text-sm font-semibold text-slate-100">
                        {c.characterName}
                      </span>
                      <span className="text-xs text-amber-300 ml-1.5">「{c.costumeName}」</span>
                    </div>
                    {c.ratings.overall && (
                      <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 shrink-0">
                        {c.ratings.overall}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[11px] text-slate-400">
                    <span className="px-1.5 py-0.5 rounded bg-bd2-bg">{c.element}</span>
                    <span className="px-1.5 py-0.5 rounded bg-bd2-bg">{c.attackType}</span>
                    <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300">
                      SP {resolved.sp} / CD {resolved.cd}
                    </span>
                    {c.spReduceDup && (
                      <span className="text-emerald-400">({c.spReduceDup}减费)</span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {c.roleBuckets.slice(0, 3).map((b) => (
                      <span
                        key={b}
                        className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800/80 text-slate-300"
                      >
                        {b}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {isOwned && state && (
                <div className="mt-3 pt-2.5 border-t border-bd2-border/70 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1">
                    <span className="text-slate-400 mr-1">突破:</span>
                    {([0, 1, 2, 3, 4, 5] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() =>
                          onUpdateCostumeState(c.id, {
                            dup: d,
                            maxPotential: d === 5 ? state.maxPotential : false,
                          })
                        }
                        className={`w-6 h-6 rounded text-[11px] font-medium transition ${
                          state.dup === d
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-bd2-bg text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        +{d}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    {c.hasSpPotential && (
                      <label className="flex items-center gap-1 text-[11px] text-emerald-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={state.spPotential}
                          onChange={(e) =>
                            onUpdateCostumeState(c.id, { spPotential: e.target.checked })
                          }
                          className="accent-emerald-500"
                        />
                        减费潜能
                      </label>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
