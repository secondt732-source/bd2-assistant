import React, { useMemo, useState } from 'react';
import {
  Swords,
  Shield,
  Copy,
  CheckCircle2,
  ExternalLink,
  Image as ImageIcon,
  Zap,
  AlertCircle,
} from 'lucide-react';
import {
  CharacterData,
  CostumeData,
  GEAR_SLOTS,
  GearItem,
  OwnedCostumeState,
  PvpMetaData,
  STAT_LABELS,
} from '../types/bd2';
import { allocateGearWithConstraints } from '../engine/constraintGearAllocator';
import { TacticalGrid3x4 } from '../components/TacticalGrid3x4';

interface Props {
  pvpMeta: PvpMetaData | null;
  characters: CharacterData[];
  costumes: CostumeData[];
  ownedCostumes: Record<string, OwnedCostumeState>;
  gearInventory: GearItem[];
  onNavigate: (page: string) => void;
}

export const PvpPage: React.FC<Props> = ({
  pvpMeta,
  characters,
  costumes,
  ownedCostumes,
  gearInventory,
  onNavigate,
}) => {
  const [side, setSide] = useState<'进攻' | '防守'>('进攻');
  const [selectedTeamId, setSelectedTeamId] = useState<string>('');
  const [showImages, setShowImages] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const filteredTeams = useMemo(() => {
    if (!pvpMeta) return [];
    return pvpMeta.teams.filter((t) => t.side === side);
  }, [pvpMeta, side]);

  const activeTeam = useMemo(() => {
    if (filteredTeams.length === 0) return null;
    return filteredTeams.find((t) => t.id === selectedTeamId) || filteredTeams[0];
  }, [filteredTeams, selectedTeamId]);

  const allocations = useMemo(() => {
    if (!activeTeam) return [];
    const specs = activeTeam.members.map((m) => ({
      displayName: m.displayName,
      characterName: m.characterName,
      roleLabel:
        m.targetDef >= 90 && m.targetMres >= 90
          ? `${m.targetDef}双抗`
          : m.targetDef >= 90
          ? `${m.targetDef}物抗`
          : m.targetMres >= 90
          ? `${m.targetMres}魔抗`
          : m.preferDps
          ? '输出位'
          : '功能/血量',
      targetDef: m.targetDef,
      targetMres: m.targetMres,
      preferDps: m.preferDps,
      preferHp: m.preferHp,
      preferExWeapon: m.preferExWeapon,
      requirementNote: m.requirementNote,
    }));
    return allocateGearWithConstraints(specs, characters, costumes, ownedCostumes, gearInventory);
  }, [activeTeam, characters, costumes, ownedCostumes, gearInventory]);

  const copyBuild = async () => {
    if (!activeTeam) return;
    const lines = [
      `【镜中之战·${activeTeam.side}（起手 ${activeTeam.initialSp} SP）】${activeTeam.title}`,
    ];
    if (activeTeam.preemptive) lines.push(`先发制人：${activeTeam.preemptive}`);
    allocations.forEach((a, idx) => {
      const gStr = GEAR_SLOTS.map((s) => `${s}:${a.assignedGear[s]?.name || '空'}`).join(' | ');
      lines.push(
        `${idx + 1}. ${a.spec.characterName}（${a.spec.roleLabel} | 当前 物抗${a.panel.def}% 魔抗${a.panel.mres}%）-> ${gStr}`
      );
    });
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setToast('已复制 PVP 阵容与抗性配装清单，去游戏内对照摆阵即可！');
      setTimeout(() => setToast(null), 2600);
    } catch {
      setToast('复制失败');
      setTimeout(() => setToast(null), 2000);
    }
  };

  if (!pvpMeta) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
        正在加载最新 PVP 攻略数据...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-medium shadow-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          {toast}
        </div>
      )}

      {/* Header Banner */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-xl font-bold text-slate-900">镜中之战（PVP 最新阵容）</h2>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-medium">
              {pvpMeta.sectionTitle}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            PVP 核心配装目标是按角色定位精确凑满 90% 物抗 / 90% 魔抗 / 90% 双抗 / 140% 防减抗；进攻起手 5 SP，防守起手 6 SP。
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => {
                setSide('进攻');
                setSelectedTeamId('');
              }}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                side === '进攻'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Swords className="w-3.5 h-3.5 text-rose-500" />
              进攻队 ({pvpMeta.teams.filter((t) => t.side === '进攻').length})
            </button>
            <button
              type="button"
              onClick={() => {
                setSide('防守');
                setSelectedTeamId('');
              }}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                side === '防守'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Shield className="w-3.5 h-3.5 text-sky-500" />
              防守队 ({pvpMeta.teams.filter((t) => t.side === '防守').length})
            </button>
          </div>

          <a
            href={pvpMeta.pvpSourceUrl}
            target="_blank"
            rel="noreferrer"
            className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-600 inline-flex items-center gap-1"
          >
            原帖 <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </section>

      {/* Main Split: Left Team List + Right Detail & Constraint Gear Solver */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Team List */}
        <div className="lg:col-span-4 space-y-2.5">
          {filteredTeams.map((t) => {
            const isActive = activeTeam?.id === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedTeamId(t.id)}
                className={`w-full text-left p-4 rounded-2xl border transition ${
                  isActive
                    ? 'bg-slate-900 border-slate-900 text-white shadow-sm'
                    : 'bg-white border-slate-200 hover:border-slate-300 text-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold truncate">{t.title}</span>
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded-full shrink-0 ${
                      isActive ? 'bg-white/15 text-slate-100' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {t.initialSp} SP
                  </span>
                </div>
                {t.winrate && (
                  <div
                    className={`text-xs mt-1 truncate ${
                      isActive ? 'text-emerald-300' : 'text-emerald-700'
                    }`}
                  >
                    {t.winrate}
                  </div>
                )}
                <div className="flex flex-wrap gap-1 mt-2">
                  {t.members.map((m, idx) => (
                    <span
                      key={idx}
                      className={`text-[11px] px-1.5 py-0.5 rounded ${
                        isActive ? 'bg-white/10 text-slate-200' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {m.characterName}
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>

        {/* Right: Selected Team Detail & Resistance-Constrained Auto Gear Assignment */}
        <div className="lg:col-span-8">
          {activeTeam && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                        activeTeam.side === '进攻'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-sky-50 text-sky-700 border border-sky-200'
                      }`}
                    >
                      {activeTeam.side} · 起手 {activeTeam.initialSp} SP
                    </span>
                    <h3 className="text-lg font-bold text-slate-900">{activeTeam.title}</h3>
                  </div>
                  {activeTeam.winrate && (
                    <div className="text-xs font-medium text-emerald-700">{activeTeam.winrate}</div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={copyBuild}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                  复制阵容与分装清单
                </button>
              </div>

              {activeTeam.preemptive && (
                <div className="px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-medium flex items-center gap-2">
                  <Zap className="w-4 h-4 text-amber-600 shrink-0" />
                  {activeTeam.preemptive}
                </div>
              )}

              {/* Embedded 3x4 Tactical Grid from GameKee battle-array */}
              {activeTeam.battleFlow?.rounds?.[0] && (
                <TacticalGrid3x4
                  grid={activeTeam.battleFlow.rounds[0].grid}
                  actionOrder={activeTeam.battleFlow.rounds[0].actionOrder}
                  title="3×4 网格站位与 1→5 行动顺序（来自 GameKee 实时战阵）"
                />
              )}

              {gearInventory.length === 0 && (
                <div className="px-4 py-3 rounded-xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-800 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    当前共享装备库为空，录入你的物抗/魔抗/双抗装后会自动算出每人该穿哪 5 件。
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('gear')}
                    className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-semibold shrink-0"
                  >
                    去录入装备
                  </button>
                </div>
              )}

              {/* 5 Members with Resistance Compliance + Auto Gear */}
              <div className="space-y-3">
                {allocations.map((a, idx) => (
                  <div
                    key={`${a.spec.characterName}_${idx}`}
                    className="rounded-xl border border-slate-200 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[11px] font-bold flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <span className="font-bold text-sm text-slate-900">
                          {a.spec.characterName}
                        </span>
                        {a.spec.displayName !== a.spec.characterName && (
                          <span className="text-xs text-slate-400">({a.spec.displayName})</span>
                        )}
                        <span className="text-xs px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
                          要求：{a.spec.roleLabel}
                        </span>
                      </div>

                      {/* Compliance pills */}
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                        {a.spec.targetDef > 0 && (
                          <span
                            className={`px-2 py-0.5 rounded-md border ${
                              a.defMet
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                          >
                            物抗 {a.panel.def}% / {a.spec.targetDef}%{' '}
                            {a.defMet ? '✓' : `(缺${a.defGap}%)`}
                          </span>
                        )}
                        {a.spec.targetMres > 0 && (
                          <span
                            className={`px-2 py-0.5 rounded-md border ${
                              a.mresMet
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                          >
                            魔抗 {a.panel.mres}% / {a.spec.targetMres}%{' '}
                            {a.mresMet ? '✓' : `(缺${a.mresGap}%)`}
                          </span>
                        )}
                        <span className="text-slate-500">
                          生命 {a.panel.hp} ·{' '}
                          {(a.character?.attackType || '').includes('魔')
                            ? `魔攻 ${a.panel.matk}`
                            : `物攻 ${a.panel.atk}`}
                        </span>
                      </div>
                    </div>

                    {/* 5 Assigned Gear Slots */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      {GEAR_SLOTS.map((slot) => {
                        const g = a.assignedGear[slot];
                        return (
                          <div
                            key={slot}
                            className={`rounded-lg p-2 border text-xs ${
                              g
                                ? g.exclusiveToCharacter
                                  ? 'bg-amber-50/70 border-amber-200'
                                  : 'bg-slate-50 border-slate-200'
                                : 'bg-slate-50/40 border-dashed border-slate-200 text-slate-400'
                            }`}
                          >
                            <div className="flex items-center justify-between text-[10px] text-slate-400">
                              <span>{slot}</span>
                              {g && <span className="text-indigo-600">{g.grade}</span>}
                            </div>
                            {g ? (
                              <>
                                <div className="font-semibold text-slate-800 truncate mt-0.5" title={g.name}>
                                  {g.name}
                                </div>
                                <div className="text-[10px] text-slate-500 truncate">
                                  {g.stats
                                    .slice(0, 2)
                                    .map((s) => `${STAT_LABELS[s.type].replace('(防御)', '')}+${s.value}`)
                                    .join(' ')}
                                </div>
                              </>
                            ) : (
                              <div className="text-[11px] text-slate-400 mt-1">未分配</div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* Guide Note */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                {activeTeam.note}
              </div>

              {/* Placement & Costume Order Screenshots */}
              {activeTeam.images.length > 0 && (
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowImages((v) => !v)}
                    className="text-xs font-semibold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5"
                  >
                    <ImageIcon className="w-4 h-4 text-indigo-600" />
                    {showImages
                      ? '收起站位与服装出手顺序原图'
                      : `展开站位与服装出手顺序原图 (${activeTeam.images.length} 张)`}
                  </button>
                  {showImages && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {activeTeam.images.map((src, i) => (
                        <a
                          key={i}
                          href={src}
                          target="_blank"
                          rel="noreferrer"
                          className="block rounded-xl overflow-hidden border border-slate-200 bg-slate-50"
                        >
                          <img
                            src={src}
                            alt={`PVP 出手顺序 ${i + 1}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-auto object-contain"
                          />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
