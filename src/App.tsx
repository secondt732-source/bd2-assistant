import React, { useEffect, useRef, useState } from 'react';
import {
  Flame,
  Swords,
  Trophy,
  Shield,
  Users,
  BookOpen,
  Download,
  Upload,
  ShieldCheck,
} from 'lucide-react';
import {
  CharacterData,
  CostumeData,
  DataMeta,
  FiendHunterData,
  GearCatalogEntry,
  GuideDoc,
  PvpMetaData,
} from './types/bd2';
import { useUserStore } from './store/useUserStore';
import { FiendHunterPage } from './pages/FiendHunterPage';
import { PvpPage } from './pages/PvpPage';
import { ColosseumPage } from './pages/ColosseumPage';
import { GearInventoryView } from './components/GearInventoryView';
import { RosterView } from './components/RosterView';
import { EncyclopediaView } from './components/EncyclopediaView';

type PageKey = 'fiend' | 'pvp' | 'colosseum' | 'gear' | 'roster' | 'wiki';

export function App() {
  const [page, setPage] = useState<PageKey>('fiend');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [meta, setMeta] = useState<DataMeta | null>(null);
  const [characters, setCharacters] = useState<CharacterData[]>([]);
  const [costumes, setCostumes] = useState<CostumeData[]>([]);
  const [gearCatalog, setGearCatalog] = useState<GearCatalogEntry[]>([]);
  const [guides, setGuides] = useState<GuideDoc[]>([]);
  const [fiendHunter, setFiendHunter] = useState<FiendHunterData | null>(null);
  const [pvpMeta, setPvpMeta] = useState<PvpMetaData | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const store = useUserStore();

  useEffect(() => {
    let cancelled = false;
    async function loadAll() {
      try {
        const base = './data';
        const [mRes, chRes, coRes, gcRes, gdRes, fhRes, pvpRes] = await Promise.all([
          fetch(`${base}/meta.json`),
          fetch(`${base}/characters.json`),
          fetch(`${base}/costumes.json`),
          fetch(`${base}/gear_catalog.json`),
          fetch(`${base}/gear_rules.json`),
          fetch(`${base}/fiend_hunter.json`),
          fetch(`${base}/pvp_meta.json`),
        ]);
        if (!chRes.ok || !coRes.ok) {
          throw new Error('数据文件尚未生成，请先运行抓取脚本。');
        }
        const [m, ch, co, gc, gd, fh, pvp] = await Promise.all([
          mRes.ok ? mRes.json() : null,
          chRes.json(),
          coRes.json(),
          gcRes.ok ? gcRes.json() : [],
          gdRes.ok ? gdRes.json() : [],
          fhRes.ok ? fhRes.json() : null,
          pvpRes.ok ? pvpRes.json() : null,
        ]);
        if (!cancelled) {
          setMeta(m);
          setCharacters(ch);
          setCostumes(co);
          setGearCatalog(gc);
          setGuides(gd);
          setFiendHunter(fh);
          setPvpMeta(pvp);
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(String(err));
          setLoading(false);
        }
      }
    }
    loadAll();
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

  const navItems: Array<{
    key: PageKey;
    group: string;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number | string;
  }> = [
    { key: 'fiend', group: '最新配队', label: '本期魔兽', icon: Flame },
    { key: 'pvp', group: '最新配队', label: '镜中之战 PVP', icon: Swords, badge: pvpMeta?.teams.length },
    { key: 'colosseum', group: '最新配队', label: '黄金竞技场', icon: Trophy },
    { key: 'gear', group: '我的配置', label: '共享装备库', icon: Shield, badge: store.gearInventory.length },
    { key: 'roster', group: '我的配置', label: '我的服装库', icon: Users, badge: ownedCount },
    { key: 'wiki', group: '资料参考', label: '图鉴与机制', icon: BookOpen },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 px-4 py-5 justify-between">
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-2">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-white font-black flex items-center justify-center text-xs tracking-tight">
              BD2
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900 leading-tight">棕色尘埃2 助手</div>
              <div className="text-[11px] text-slate-400">魔兽 · PVP · 自动分装</div>
            </div>
          </div>

          <nav className="space-y-5">
            {['最新配队', '我的配置', '资料参考'].map((group) => (
              <div key={group} className="space-y-1">
                <div className="px-2.5 text-[11px] font-semibold text-slate-400 tracking-wide">
                  {group}
                </div>
                {navItems
                  .filter((it) => it.group === group)
                  .map((it) => {
                    const Icon = it.icon;
                    const active = page === it.key;
                    return (
                      <button
                        key={it.key}
                        type="button"
                        onClick={() => setPage(it.key)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium transition ${
                          active
                            ? 'bg-slate-900 text-white shadow-sm'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="w-4 h-4" />
                          {it.label}
                        </span>
                        {it.badge !== undefined && (
                          <span
                            className={`text-[11px] px-1.5 py-0.5 rounded-md ${
                              active
                                ? 'bg-white/15 text-white'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {it.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
              </div>
            ))}
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="space-y-3 pt-4 border-t border-slate-100">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 flex items-center justify-center gap-1"
            >
              <Download className="w-3.5 h-3.5" /> 备份
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 flex items-center justify-center gap-1"
            >
              <Upload className="w-3.5 h-3.5" /> 导入
            </button>
          </div>
          <div className="px-1 text-[11px] text-slate-400 space-y-0.5">
            <div className="flex items-center gap-1 text-emerald-600 font-medium">
              <ShieldCheck className="w-3.5 h-3.5" /> 纯网页 · 零游戏交互
            </div>
            {meta && <div>数据同步：{meta.updatedAt.slice(0, 10)}</div>}
          </div>
        </div>
      </aside>

      {/* Mobile Top Nav */}
      <header className="lg:hidden sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 py-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-slate-900 text-white font-black flex items-center justify-center text-[11px]">
              BD2
            </div>
            <span className="text-sm font-bold text-slate-900">棕色尘埃2 助手</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleExport}
              className="px-2 py-1 text-xs rounded-lg border border-slate-200 text-slate-600"
            >
              备份
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-2 py-1 text-xs rounded-lg border border-slate-200 text-slate-600"
            >
              导入
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {navItems.map((it) => {
            const Icon = it.icon;
            const active = page === it.key;
            return (
              <button
                key={it.key}
                type="button"
                onClick={() => setPage(it.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                  active ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {it.label}
              </button>
            );
          })}
        </div>
      </header>

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json"
        className="hidden"
        onChange={handleImport}
      />

      {/* Main Content Area */}
      <main className="flex-1 lg:pl-64 min-w-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {loading ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-16 text-center text-sm text-slate-500">
              正在加载最新魔兽与 PVP 攻略数据...
            </div>
          ) : loadError ? (
            <div className="bg-rose-50 border border-rose-200 rounded-2xl p-6 text-sm text-rose-700">
              {loadError}
            </div>
          ) : (
            <>
              {page === 'fiend' && (
                <FiendHunterPage
                  fiendHunter={fiendHunter}
                  characters={characters}
                  costumes={costumes}
                  ownedCostumes={store.ownedCostumes}
                  gearInventory={store.gearInventory}
                  onNavigate={(p) => setPage(p as PageKey)}
                />
              )}
              {page === 'pvp' && (
                <PvpPage
                  pvpMeta={pvpMeta}
                  characters={characters}
                  costumes={costumes}
                  ownedCostumes={store.ownedCostumes}
                  gearInventory={store.gearInventory}
                  onNavigate={(p) => setPage(p as PageKey)}
                />
              )}
              {page === 'colosseum' && <ColosseumPage colosseum={pvpMeta?.colosseum ?? null} />}
              {page === 'gear' && (
                <GearInventoryView
                  gearInventory={store.gearInventory}
                  gearCatalog={gearCatalog}
                  onAddGear={store.addGear}
                  onDeleteGear={store.deleteGear}
                  onLoadSampleGears={store.loadSampleGears}
                />
              )}
              {page === 'roster' && (
                <RosterView
                  costumes={costumes}
                  ownedCostumes={store.ownedCostumes}
                  onToggleCostume={store.toggleCostume}
                  onUpdateCostumeState={store.updateCostumeState}
                  onBatchOwnCostumes={store.batchOwnCostumes}
                />
              )}
              {page === 'wiki' && (
                <EncyclopediaView costumes={costumes} guides={guides} meta={meta} />
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}

export default App;
