import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Shield, Sparkles, Search, PackagePlus } from 'lucide-react';
import {
  GEAR_SLOTS,
  GearCatalogEntry,
  GearGrade,
  GearItem,
  GearSlot,
  STAT_LABELS,
  StatLine,
  StatType,
} from '../types/bd2';

interface Props {
  gearInventory: GearItem[];
  gearCatalog: GearCatalogEntry[];
  onAddGear: (item: Omit<GearItem, 'id'>) => void;
  onDeleteGear: (id: string) => void;
  onLoadSampleGears: () => void;
}

const GRADES: GearGrade[] = ['UR4', 'UR3', 'UR2', 'UR1', 'SR4', '专武UR', '专武SR', '魔兽装备'];
const STAT_TYPES = Object.keys(STAT_LABELS) as StatType[];

function parseStatTextToLines(text: string): StatLine[] {
  const lines: StatLine[] = [];
  if (!text) return lines;
  const rules: Array<[RegExp, StatType]> = [
    [/攻击力\s*(\d+(?:\.\d+)?)%/, 'atkPct'],
    [/攻击力\s*(\d+(?:\.\d+)?)(?!%)/, 'atkFlat'],
    [/魔法力\s*(\d+(?:\.\d+)?)%/, 'matkPct'],
    [/魔法力\s*(\d+(?:\.\d+)?)(?!%)/, 'matkFlat'],
    [/致命伤害\s*(\d+(?:\.\d+)?)%/, 'critDmg'],
    [/致命率\s*(\d+(?:\.\d+)?)%/, 'critRate'],
    [/生命力\s*(\d+(?:\.\d+)?)%/, 'hpPct'],
    [/生命力\s*(\d+(?:\.\d+)?)(?!%)/, 'hpFlat'],
    [/防御力\s*(\d+(?:\.\d+)?)%/, 'defPct'],
    [/魔法抵抗\s*(\d+(?:\.\d+)?)%/, 'mresPct'],
  ];
  for (const [re, st] of rules) {
    const m = text.match(re);
    if (m) {
      lines.push({ type: st, value: parseFloat(m[1]) });
    }
  }
  return lines;
}

export const GearInventoryView: React.FC<Props> = ({
  gearInventory,
  gearCatalog,
  onAddGear,
  onDeleteGear,
  onLoadSampleGears,
}) => {
  const [slotFilter, setSlotFilter] = useState<'全部' | GearSlot>('全部');
  const [catalogSearch, setCatalogSearch] = useState('');

  // Form state
  const [name, setName] = useState('');
  const [slot, setSlot] = useState<GearSlot>('饰品');
  const [grade, setGrade] = useState<GearGrade>('UR4');
  const [exclusiveTo, setExclusiveTo] = useState('');
  const [refinementScore, setRefinementScore] = useState(18);
  const [refinementLabel, setRefinementLabel] = useState('BBS');
  const [stats, setStats] = useState<StatLine[]>([
    { type: 'critDmg', value: 120 },
    { type: 'atkPct', value: 18 },
  ]);

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return gearCatalog.slice(0, 12);
    return gearCatalog
      .filter(
        (g) =>
          g.name.toLowerCase().includes(q) ||
          (g.ownerName || '').toLowerCase().includes(q) ||
          g.category.includes(q)
      )
      .slice(0, 16);
  }, [gearCatalog, catalogSearch]);

  const filteredInventory = useMemo(() => {
    if (slotFilter === '全部') return gearInventory;
    return gearInventory.filter((g) => g.slot === slotFilter);
  }, [gearInventory, slotFilter]);

  const handleApplyCatalogItem = (entry: GearCatalogEntry) => {
    setName(entry.ownerName ? `${entry.name} (${entry.ownerName}专武)` : entry.name);
    if (entry.slot && GEAR_SLOTS.includes(entry.slot as GearSlot)) {
      setSlot(entry.slot as GearSlot);
    }
    if (entry.category === '专用装备') {
      setGrade('专武UR');
      setExclusiveTo(entry.ownerName || '');
      const parsed = parseStatTextToLines(
        `${entry.exclusiveStat || ''} ${entry.baseStat1 || ''}`
      );
      if (parsed.length > 0) setStats(parsed);
    } else if (entry.category === '魔兽装备') {
      setGrade('魔兽装备');
      setExclusiveTo('');
    } else {
      setGrade('UR4');
      setExclusiveTo('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim() || `${grade} ${slot}`;
    const validStats = stats.filter((s) => s.value > 0);
    if (validStats.length === 0) return;
    onAddGear({
      name: cleanName,
      slot,
      grade,
      exclusiveToCharacter: exclusiveTo.trim() || undefined,
      refinementScore,
      refinementLabel: refinementLabel.trim() || undefined,
      stats: validStats,
    });
    setName('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-bd2-surface border border-bd2-border rounded-xl p-4">
        <div>
          <h2 className="text-lg font-semibold text-amber-400 flex items-center gap-2">
            <Shield className="w-5 h-5" />
            共享装备库（全账号通用，计算阵容时自动分配给谁穿）
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            录入你账号已有的 5 部位装备（含词条数值与精炼分）；专武填写专属角色后，仅会分配给该角色。
          </p>
        </div>
        <button
          type="button"
          onClick={onLoadSampleGears}
          className="px-3 py-2 text-xs font-medium rounded-lg bg-indigo-600/20 text-indigo-300 border border-indigo-500/40 hover:bg-indigo-600/30 flex items-center gap-1.5"
        >
          <PackagePlus className="w-4 h-4" />
          一键导入 10 件示例毕业装（快速体验）
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Add Gear Form + GameKee Catalog Quick Pick */}
        <div className="lg:col-span-5 space-y-4">
          <form
            onSubmit={handleSubmit}
            className="bg-bd2-surface border border-bd2-border rounded-xl p-4 space-y-4"
          >
            <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-amber-400" />
              录入新装备
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="block text-xs text-slate-400 mb-1">装备名称</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="例如：毒蛇之手 (暴伤) / 猩红君主"
                  className="w-full px-3 py-2 text-sm rounded-lg bg-bd2-bg border border-bd2-border text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">装备部位</label>
                <select
                  value={slot}
                  onChange={(e) => setSlot(e.target.value as GearSlot)}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-bd2-bg border border-bd2-border text-slate-100"
                >
                  {GEAR_SLOTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">品质 / 类型</label>
                <select
                  value={grade}
                  onChange={(e) => setGrade(e.target.value as GearGrade)}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-bd2-bg border border-bd2-border text-slate-100"
                >
                  {GRADES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  专属角色（非专武留空）
                </label>
                <input
                  value={exclusiveTo}
                  onChange={(e) => setExclusiveTo(e.target.value)}
                  placeholder="如：海伦娜 / 斐杰"
                  className="w-full px-3 py-2 text-sm rounded-lg bg-bd2-bg border border-bd2-border text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">精炼分(0-24)</label>
                  <input
                    type="number"
                    min={0}
                    max={24}
                    value={refinementScore}
                    onChange={(e) => setRefinementScore(Number(e.target.value))}
                    className="w-full px-2.5 py-2 text-sm rounded-lg bg-bd2-bg border border-bd2-border text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">精炼评级</label>
                  <input
                    value={refinementLabel}
                    onChange={(e) => setRefinementLabel(e.target.value)}
                    placeholder="BBS/BSS"
                    className="w-full px-2.5 py-2 text-sm rounded-lg bg-bd2-bg border border-bd2-border text-slate-100"
                  />
                </div>
              </div>
            </div>

            {/* Stat lines */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs text-slate-400">主/副词条总计（录入面板数值）</label>
                <button
                  type="button"
                  onClick={() => setStats((prev) => [...prev, { type: 'critDmg', value: 18 }])}
                  className="text-xs text-amber-400 hover:text-amber-300"
                >
                  + 添加词条
                </button>
              </div>
              {stats.map((line, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <select
                    value={line.type}
                    onChange={(e) => {
                      const next = [...stats];
                      next[idx] = { ...line, type: e.target.value as StatType };
                      setStats(next);
                    }}
                    className="flex-1 px-2.5 py-1.5 text-xs rounded-lg bg-bd2-bg border border-bd2-border text-slate-100"
                  >
                    {STAT_TYPES.map((st) => (
                      <option key={st} value={st}>
                        {STAT_LABELS[st]}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step="0.1"
                    value={line.value}
                    onChange={(e) => {
                      const next = [...stats];
                      next[idx] = { ...line, value: Number(e.target.value) };
                      setStats(next);
                    }}
                    className="w-24 px-2.5 py-1.5 text-xs rounded-lg bg-bd2-bg border border-bd2-border text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => setStats((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1.5 text-slate-500 hover:text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition"
            >
              加入我的共享装备库
            </button>
          </form>

          {/* Quick Pick from scraped GameKee gear catalog */}
          <div className="bg-bd2-surface border border-bd2-border rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                从 GameKee 图鉴快速填充（{gearCatalog.length} 件）
              </h3>
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
              <input
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="搜专武名、角色名或制作装备（如：毒蛇、海伦娜）"
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-bd2-bg border border-bd2-border text-slate-100"
              />
            </div>
            <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
              {filteredCatalog.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleApplyCatalogItem(item)}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg bg-bd2-bg/70 hover:bg-bd2-card border border-bd2-border/60 flex items-center justify-between text-xs"
                >
                  <span className="text-slate-200 truncate">
                    {item.name}
                    {item.ownerName && (
                      <span className="ml-1.5 text-amber-400">({item.ownerName})</span>
                    )}
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 shrink-0">
                    {item.slot || item.category}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Current Gear Inventory */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(['全部', ...GEAR_SLOTS] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSlotFilter(s)}
                  className={`px-3 py-1 text-xs rounded-full border transition ${
                    slotFilter === s
                      ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                      : 'bg-bd2-surface border-bd2-border text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {s}{' '}
                  {s === '全部'
                    ? `(${gearInventory.length})`
                    : `(${gearInventory.filter((g) => g.slot === s).length})`}
                </button>
              ))}
            </div>
          </div>

          {filteredInventory.length === 0 ? (
            <div className="bg-bd2-surface border border-dashed border-bd2-border rounded-xl p-10 text-center space-y-2">
              <p className="text-sm text-slate-300">当前筛选下还没有录入装备</p>
              <p className="text-xs text-slate-500">
                在左侧录入你的装备，或点击右上角「一键导入示例毕业装」快速测试自动配装！
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredInventory.map((g) => (
                <div
                  key={g.id}
                  className="bg-bd2-surface border border-bd2-border rounded-xl p-3.5 flex flex-col justify-between gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-semibold text-slate-100">{g.name}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          {g.grade}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                          {g.slot}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-2">
                        <span>
                          精炼分: <b className="text-indigo-300">{g.refinementScore}</b>
                          {g.refinementLabel ? ` (${g.refinementLabel})` : ''}
                        </span>
                        {g.exclusiveToCharacter && (
                          <span className="text-amber-400">
                            ★ 专属: {g.exclusiveToCharacter}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteGear(g.id)}
                      className="p-1 text-slate-500 hover:text-rose-400"
                      title="删除装备"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1 border-t border-bd2-border/60">
                    {g.stats.map((st, idx) => (
                      <span
                        key={idx}
                        className="text-[11px] px-2 py-0.5 rounded bg-bd2-bg text-emerald-300 border border-emerald-500/20"
                      >
                        {STAT_LABELS[st.type]} +{st.value}
                        {st.type.endsWith('Flat') ? '' : '%'}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
