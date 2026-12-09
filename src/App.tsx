import React, { useEffect, useRef, useState } from 'react';
import {
  Calculator,
  Users,
  Shield,
  BookOpen,
  Download,
  Upload,
  ShieldCheck,
} from 'lucide-react';
import {
  CharacterData,
  CostumeData,
  DataMeta,
  FormationData,
  GearCatalogEntry,
  GuideDoc,
} from './types/bd2';
import { useUserStore } from './store/useUserStore';
import { OptimizerView } from './components/OptimizerView';
import { RosterView } from './components/RosterView';
import { GearInventoryView } from './components/GearInventoryView';
import { EncyclopediaView } from './components/EncyclopediaView';

type TabKey = 'optimizer' | 'roster' | 'gear' | 'encyclopedia';

export function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('optimizer');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [meta, setMeta] = useState<DataMeta | null>(null);
  const [characters, setCharacters] = useState<CharacterData[]>([]);
  const [costumes, setCostumes] = useState<CostumeData[]>([]);
  const [formations, setFormations] = useState<FormationData[]>([]);
  const [gearCatalog, setGearCatalog] = useState<GearCatalogEntry[]>([]);
  const [guides, setGuides] = useState<GuideDoc[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const store = useUserStore();

  useEffect(() => {
    let cancelled = false;
    async function loadData() {
      try {
        const base = './data';
        const [mRes, chRes, coRes, fmRes, gcRes, gdRes] = await Promise.all([
          fetch(`${base}/meta.json`),
          fetch(`${base}/characters.json`),
          fetch(`${base}/costumes.json`),
          fetch(`${base}/formations.json`),
          fetch(`${base}/gear_catalog.json`),
          fetch(`${base}/gear_rules.json`),
        ]);
        if (!chRes.ok || !coRes.ok) {
          throw new Error('数据文件尚未生成，请先运行 python3 scraper/fetch_all.py');
        }
        const [m, ch, co, fm, gc, gd] = await Promise.all([
          mRes.ok ? mRes.json() : null,
          chRes.json(),
          coRes.json(),
          fmRes.ok ? fmRes.json() : [],
          gcRes.ok ? gcRes.json() : [],
          gdRes.ok ? gdRes.json() : [],
        ]);
        if (!cancelled) {
          setMeta(m);
          setCharacters(ch);
          setCostumes(co);
          setFormations(fm);
          setGearCatalog(gc);
          setGuides(gd);
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(String(err));
          setLoading(false);
        }
      }
    }
    loadData();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleExport = () => {
    const json = store.exportAllData();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bd2-box-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = store.importAllData(String(reader.result || ''));
      if (!res.ok) alert(`导入失败: ${res.error}`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const ownedCount = Object.values(store.ownedCostumes).filter((o) => o.owned).length;

  return (
    <div className="min-h-screen bg-bd2-bg text-slate-100 flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-bd2-bg/90 backdrop-blur border-b border-bd2-border">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 font-black flex items-center justify-center text-sm shadow">
              BD2
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-100 leading-tight">
                棕色尘埃2 · 攻略配队与自动配装助手
              </h1>
              <div className="text-[11px] text-slate-400 flex items-center gap-2">
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  纯网页工具 · 零游戏交互
                </span>
                {meta && <span>· 数据更新：{meta.updatedAt.slice(0, 10)}</span>}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="px-2.5 py-1.5 text-xs rounded-lg bg-bd2-surface border border-bd2-border hover:border-slate-500 text-slate-300 flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" /> 备份盒子/装备
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-2.5 py-1.5 text-xs rounded-lg bg-bd2-surface border border-bd2-border hover:border-slate-500 text-slate-300 flex items-center gap-1"
            >
              <Upload className="w-3.5 h-3.5" /> 导入备份
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={handleImport}
            />
          </div>
        </div>

        {/* Navigation tabs */}
        <div className="max-w-7xl mx-auto px-4 flex items-center gap-1 overflow-x-auto">
          {(
            [
              ['optimizer', '最佳阵容与配装计算', Calculator, null],
              ['gear', '共享装备库', Shield, store.gearInventory.length],
              ['roster', '我的服装库', Users, ownedCount],
              ['encyclopedia', '图鉴与攻略原文', BookOpen, null],
            ] as const
          ).map(([key, label, Icon, badge]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`px-4 py-2.5 text-xs font-semibold border-b-2 flex items-center gap-1.5 whitespace-nowrap transition ${
                activeTab === key
                  ? 'border-amber-400 text-amber-300'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
              {badge !== null && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-800 text-slate-300">
                  {badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6">
        {loading ? (
          <div className="text-center py-20 text-sm text-slate-400">正在加载最新攻略与图鉴数据...</div>
        ) : loadError ? (
          <div className="bg-rose-500/10 border border-rose-500/40 rounded-xl p-6 text-sm text-rose-200">
            {loadError}
          </div>
        ) : (
          <>
            {activeTab === 'optimizer' && (
              <OptimizerView
                characters={characters}
                costumes={costumes}
                formations={formations}
                ownedCostumes={store.ownedCostumes}
                gearInventory={store.gearInventory}
                onNavigateTab={setActiveTab}
              />
            )}
            {activeTab === 'gear' && (
              <GearInventoryView
                gearInventory={store.gearInventory}
                gearCatalog={gearCatalog}
                onAddGear={store.addGear}
                onDeleteGear={store.deleteGear}
                onLoadSampleGears={store.loadSampleGears}
              />
            )}
            {activeTab === 'roster' && (
              <RosterView
                costumes={costumes}
                ownedCostumes={store.ownedCostumes}
                onToggleCostume={store.toggleCostume}
                onUpdateCostumeState={store.updateCostumeState}
                onBatchOwnCostumes={store.batchOwnCostumes}
              />
            )}
            {activeTab === 'encyclopedia' && (
              <EncyclopediaView costumes={costumes} guides={guides} meta={meta} />
            )}
          </>
        )}
      </main>

      <footer className="border-t border-bd2-border py-4 text-center text-[11px] text-slate-500">
        棕色尘埃2 攻略与配装助手 · 数据来源 GameKee Wiki &amp; browndust2.wiki · 仅提供查询与剪贴板复制，绝不与游戏客户端交互
      </footer>
    </div>
  );
}

export default App;
