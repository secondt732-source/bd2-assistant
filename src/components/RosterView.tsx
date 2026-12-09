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

  // Group costumes by character (reflecting BD2's 1 character -> multiple costumes design)
  const grouped = useMemo(() => {
    const q = search.trim().toLowerCase();
    const map = new Map<string, CostumeData[]>();
    for (const c of costumes) {
      if (onlyOwned && !ownedCostumes[c.id]?.owned) continue;
      if (elemFilter !== '全部' && c.element !== elemFilter) continue;
      if (atkFilter !== '全部' && !c.attackType.includes(atkFilter)) continue;
      if (
        q &&
        !c.characterName.toLowerCase().includes(q) &&
        !c.costumeName.toLowerCase().includes(q)
      ) {
        continue;
      }
      const list = map.get(c.characterName) || [];
      list.push(c);
      map.set(c.characterName, list);
    }
    return Array.from(map.entries());
  }, [costumes, ownedCostumes, search, elemFilter, atkFilter, onlyOwned]);

  const handleSelectCoreT0 = () => {
    const coreIds = costumes
      .filter((c) => c.ratings.overall === 'T0' || c.ratings.overall === 'T0.5')
      .slice(0, 20)
      .map((c) => c.id);
    onBatchOwnCostumes(coreIds, 3);
  };

  return (
    <div className="space-y-5">
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-600" />
            我的服装库（已拥有 {ownedCount} / {costumes.length} 套）
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            按角色聚合展示其全部服装；勾选你拥有的皮并设置突破（+0~+5）与减费潜能，便于魔兽和 PVP 核对多皮轮转练度。
          </p>
        </div>
        <button
          type="button"
          onClick={handleSelectCoreT0}
          className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-900 hover:bg-slate-800 text-white inline-flex items-center gap-1.5"
        >
          <Sparkles className="w-4 h-4" />
          一键勾选 T0/T0.5 核心服装(+3)
        </button>
      </section>

      {/* Filter bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-sm flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索角色名或服装名..."
            className="w-full pl-9 pr-3 py-1.5 text-sm rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
          />
        </div>

        <div className="flex items-center gap-1">
          {ELEMENTS.map((el) => (
            <button
              key={el}
              type="button"
              onClick={() => setElemFilter(el)}
              className={`px-2.5 py-1 text-xs font-medium rounded-lg border ${
                elemFilter === el
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'bg-white border-slate-200 text-slate-600'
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
              className={`px-2.5 py-1 text-xs font-medium rounded-lg border ${
                atkFilter === at
                  ? 'bg-indigo-600 border-indigo-600 text-white'
                  : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              {at}
            </button>
          ))}
        </div>

        <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={onlyOwned}
            onChange={(e) => setOnlyOwned(e.target.checked)}
            className="accent-indigo-600"
          />
          仅看已拥有
        </label>
      </div>

      {/* Grouped by Character */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {grouped.map(([charName, charCostumes]) => {
          const head = charCostumes[0];
          return (
            <div
              key={charName}
              className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3"
            >
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-900">{charName}</span>
                  <span className="text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                    {head.element} · {head.attackType}
                  </span>
                </div>
                <span className="text-xs text-slate-400">{charCostumes.length} 套服装</span>
              </div>

              <div className="space-y-2">
                {charCostumes.map((c) => {
                  const st = ownedCostumes[c.id];
                  const isOwned = !!st?.owned;
                  const resolved = resolveSkillLevel(c, st);
                  return (
                    <div
                      key={c.id}
                      className={`rounded-xl border p-3 transition ${
                        isOwned
                          ? 'bg-indigo-50/40 border-indigo-300'
                          : 'bg-slate-50/60 border-slate-200/80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => onToggleCostume(c.id)}
                            className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                              isOwned
                                ? 'bg-indigo-600 border-indigo-600 text-white'
                                : 'bg-white border-slate-300 text-transparent'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          </button>
                          <span className="text-xs font-semibold text-slate-900 truncate">
                            {c.costumeName}
                          </span>
                          <span className="text-[11px] text-slate-500 shrink-0">
                            SP {resolved.sp} / CD {resolved.cd}
                          </span>
                        </div>
                        {c.ratings.overall && (
                          <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-white border border-slate-200 text-indigo-700">
                            {c.ratings.overall}
                          </span>
                        )}
                      </div>

                      {isOwned && st && (
                        <div className="mt-2.5 pt-2 border-t border-indigo-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-1">
                            {([0, 1, 2, 3, 4, 5] as const).map((d) => (
                              <button
                                key={d}
                                type="button"
                                onClick={() =>
                                  onUpdateCostumeState(c.id, {
                                    dup: d,
                                    maxPotential: d === 5 ? st.maxPotential : false,
                                  })
                                }
                                className={`w-6 h-6 rounded-md text-[11px] font-semibold ${
                                  st.dup === d
                                    ? 'bg-slate-900 text-white'
                                    : 'bg-white border border-slate-200 text-slate-600'
                                }`}
                              >
                                +{d}
                              </button>
                            ))}
                          </div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <div className="flex items-center gap-1">
                              <span className="text-[11px] text-slate-400">爆发:</span>
                              {([0, 1, 2, 3] as const).map((b) => (
                                <button
                                  key={b}
                                  type="button"
                                  onClick={() => onUpdateCostumeState(c.id, { burstLevel: b })}
                                  className={`px-1.5 h-6 rounded-md text-[10px] font-semibold ${
                                    (st.burstLevel ?? 0) === b
                                      ? 'bg-rose-600 text-white'
                                      : 'bg-white border border-slate-200 text-slate-500'
                                  }`}
                                >
                                  B{b}
                                </button>
                              ))}
                            </div>
                            {c.hasSpPotential && (
                              <label className="flex items-center gap-1 text-[11px] font-medium text-emerald-700 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={st.spPotential}
                                  onChange={(e) =>
                                    onUpdateCostumeState(c.id, { spPotential: e.target.checked })
                                  }
                                  className="accent-emerald-600"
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
        })}
      </div>
    </div>
  );
};
