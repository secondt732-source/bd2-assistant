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
    if (m) lines.push({ type: st, value: parseFloat(m[1]) });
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

  const [name, setName] = useState('');
  const [slot, setSlot] = useState<GearSlot>('盔甲');
  const [grade, setGrade] = useState<GearGrade>('UR4');
  const [exclusiveTo, setExclusiveTo] = useState('');
  const [refinementScore, setRefinementScore] = useState(19);
  const [refinementLabel, setRefinementLabel] = useState('BBS');
  const [stats, setStats] = useState<StatLine[]>([
    { type: 'defPct', value: 45 },
    { type: 'hpPct', value: 30 },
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
      const parsed = parseStatTextToLines(`${entry.exclusiveStat || ''} ${entry.baseStat1 || ''}`);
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
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Shield className="w-5 h-5 text-indigo-600" />
            共享装备库（共 {gearInventory.length} 件）
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            录入账号内全员共享的 5 部位装备（填写游戏面板实际显示的最终总词条，精炼分 6~24 仅影响基础属性）。魔兽与 PVP 页面会自动按抗性与输出目标分配给对应角色。
          </p>
        </div>
        <button
          type="button"
          onClick={onLoadSampleGears}
          className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-900 hover:bg-slate-800 text-white inline-flex items-center gap-1.5"
        >
          <PackagePlus className="w-4 h-4" />
          导入示例装备库（含输出装 + 90物/魔/双抗装）
        </button>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Add Form + Catalog Quick Pick */}
        <div className="lg:col-span-5 space-y-5">
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4"
          >
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-indigo-600" />
              录入新装备
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">装备名称</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="例如：毒蛇之手 / 主神的威严 (90物抗)"
                  className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:border-indigo-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">部位</label>
                <select
                  value={slot}
                  onChange={(e) => setSlot(e.target.value as GearSlot)}
                  className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
                >
                  {GEAR_SLOTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">品质</label>
                <select
                  value={grade}
                  onChange={(e) => setGrade(e.target.value as GearGrade)}
                  className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
                >
                  {GRADES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  专属角色（非专武留空）
                </label>
                <input
                  value={exclusiveTo}
                  onChange={(e) => setExclusiveTo(e.target.value)}
                  placeholder="如：海伦娜 / 悠丝缇亚"
                  className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">精炼分(6-24)</label>
                  <input
                    type="number"
                    min={6}
                    max={24}
                    value={refinementScore}
                    onChange={(e) => setRefinementScore(Number(e.target.value))}
                    className="w-full px-2.5 py-2 text-sm rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">评级</label>
                  <input
                    value={refinementLabel}
                    onChange={(e) => setRefinementLabel(e.target.value)}
                    placeholder="BBS/BSS"
                    className="w-full px-2.5 py-2 text-sm rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-600">装备总词条（基础+副词条）</label>
                <button
                  type="button"
                  onClick={() => setStats((prev) => [...prev, { type: 'critDmg', value: 18 }])}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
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
                    className="flex-1 px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 border border-slate-200 text-slate-800"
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
                    className="w-24 px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 border border-slate-200 text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => setStats((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1.5 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm transition"
            >
              加入共享装备库
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
            <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              从 GameKee 装备图鉴快速填充（{gearCatalog.length} 件）
            </h3>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="搜索专武、角色名或制作装备"
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
              />
            </div>
            <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
              {filteredCatalog.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleApplyCatalogItem(item)}
                  className="w-full text-left px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/70 flex items-center justify-between text-xs"
                >
                  <span className="text-slate-800 font-medium truncate">
                    {item.name}
                    {item.ownerName && (
                      <span className="ml-1.5 text-indigo-600">({item.ownerName})</span>
                    )}
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-500 shrink-0">
                    {item.slot || item.category}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Inventory List */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {(['全部', ...GEAR_SLOTS] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSlotFilter(s)}
                className={`px-3 py-1.5 text-xs font-medium rounded-full border transition ${
                  slotFilter === s
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                }`}
              >
                {s}{' '}
                {s === '全部'
                  ? `(${gearInventory.length})`
                  : `(${gearInventory.filter((g) => g.slot === s).length})`}
              </button>
            ))}
          </div>

          {filteredInventory.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-12 text-center space-y-2">
              <p className="text-sm font-medium text-slate-700">当前筛选下还没有装备</p>
              <p className="text-xs text-slate-400">
                在左侧录入你的装备，或点击右上角「导入示例装备库」快速体验魔兽与 PVP 自动分装。
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredInventory.map((g) => (
                <div
                  key={g.id}
                  className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col justify-between gap-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-bold text-slate-900">{g.name}</span>
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                          {g.grade}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                          {g.slot}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-2">
                        <span>
                          精炼分 <b className="text-slate-700">{g.refinementScore}</b>
                          {g.refinementLabel ? ` (${g.refinementLabel})` : ''}
                        </span>
                        {g.exclusiveToCharacter && (
                          <span className="text-amber-700 font-medium">
                            ★ {g.exclusiveToCharacter}专属
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteGear(g.id)}
                      className="p-1 text-slate-400 hover:text-rose-600"
                      title="删除装备"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
                    {g.stats.map((st, idx) => (
                      <span
                        key={idx}
                        className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${
                          st.type === 'defPct' || st.type === 'mresPct'
                            ? 'bg-sky-50 text-sky-700 border-sky-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        {STAT_LABELS[st.type].replace('(防御)', '')} +{st.value}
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
