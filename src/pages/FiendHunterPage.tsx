import React, { useMemo, useState } from 'react';
import {
  Copy,
  CheckCircle2,
  ExternalLink,
  Shield,
  Flame,
  Image as ImageIcon,
  AlertCircle,
  Clock,
  Layers,
} from 'lucide-react';
import {
  CharacterData,
  CostumeData,
  FiendHunterData,
  GEAR_SLOTS,
  GearItem,
  OwnedCostumeState,
  STAT_LABELS,
} from '../types/bd2';
import { allocateGearWithConstraints } from '../engine/constraintGearAllocator';
import { TacticalGrid3x4 } from '../components/TacticalGrid3x4';

interface Props {
  fiendHunter: FiendHunterData | null;
  characters: CharacterData[];
  costumes: CostumeData[];
  ownedCostumes: Record<string, OwnedCostumeState>;
  gearInventory: GearItem[];
  onNavigate: (page: string) => void;
}

export const FiendHunterPage: React.FC<Props> = ({
  fiendHunter,
  characters,
  costumes,
  ownedCostumes,
  gearInventory,
  onNavigate,
}) => {
  const [selectedRotId, setSelectedRotId] = useState<string>('');
  const [selectedRoundIdx, setSelectedRoundIdx] = useState<number>(0);
  const [toast, setToast] = useState<string | null>(null);
  const [showImages, setShowImages] = useState(false);

  const activeRot = useMemo(() => {
    if (!fiendHunter || fiendHunter.rotations.length === 0) return null;
    return fiendHunter.rotations.find((r) => r.id === selectedRotId) || fiendHunter.rotations[0];
  }, [fiendHunter, selectedRotId]);

  const activeFlow = activeRot?.battleFlows?.[0] ?? null;
  const activeRound = useMemo(() => {
    if (!activeFlow || activeFlow.rounds.length === 0) return null;
    return activeFlow.rounds[selectedRoundIdx] || activeFlow.rounds[0];
  }, [activeFlow, selectedRoundIdx]);

  // Check user's costume readiness against the exact required costumes scraped from battle-array
  const costumeReadiness = useMemo(() => {
    if (!activeFlow) return [];
    return activeFlow.requiredCostumes.map((req) => {
      const charCostumes = costumes.filter((c) => c.characterName === req.characterName);
      const items = req.costumes.map((cname) => {
        const match = charCostumes.find(
          (c) => c.costumeName === cname || c.costumeName.includes(cname) || cname.includes(c.costumeName)
        );
        const st = match ? ownedCostumes[match.id] : undefined;
        return {
          costumeName: cname,
          owned: !!st?.owned,
          dup: st?.dup ?? 0,
          burst: st?.burstLevel ?? 0,
        };
      });
      return { characterName: req.characterName, items };
    });
  }, [activeFlow, costumes, ownedCostumes]);

  const allocations = useMemo(() => {
    if (!activeRot) return [];
    const specs = activeRot.members.map((m) => ({
      displayName: m.characterName,
      characterName: m.characterName,
      roleLabel: m.role,
      targetDef: m.targetDef,
      targetMres: m.targetMres,
      preferDps: m.preferDps,
      preferHp: m.preferHp,
    }));
    return allocateGearWithConstraints(specs, characters, costumes, ownedCostumes, gearInventory);
  }, [activeRot, characters, costumes, ownedCostumes, gearInventory]);

  const copyText = async (text: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setToast(msg);
      setTimeout(() => setToast(null), 2600);
    } catch {
      setToast('复制失败，请手动复制');
      setTimeout(() => setToast(null), 2000);
    }
  };

  if (!fiendHunter) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
        正在加载本期魔兽数据...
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

      {/* Boss Brief */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                <Flame className="w-3.5 h-3.5" />
                最新一期魔兽
              </span>
              <h2 className="text-xl font-bold text-slate-900">{fiendHunter.title}</h2>
              <span className="text-xs text-slate-400">更新于 {fiendHunter.dataDate}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium">
                属性：{fiendHunter.bossElement}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-medium">
                克制弱点：{fiendHunter.weaknessElement}属性
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 font-medium">
                Boss 伤害：{fiendHunter.bossDamageType}伤害（扛伤位穿
                {fiendHunter.bossDamageType === '物理' ? '90% 物抗' : '90% 魔抗'}）
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600">
                低保 {fiendHunter.lowBarDamage} · 绝望 {fiendHunter.despairDamage}
              </span>
            </div>
          </div>

          <a
            href={fiendHunter.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-600 inline-flex items-center gap-1"
          >
            原攻略 <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        {fiendHunter.intro && (
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs text-slate-600 leading-relaxed whitespace-pre-line">
            {fiendHunter.intro}
          </div>
        )}
      </section>

      {/* Rotation Selector */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {fiendHunter.rotations.map((rot) => {
          const active = activeRot?.id === rot.id;
          const rCount = rot.battleFlows?.[0]?.roundCount ?? 0;
          return (
            <button
              key={rot.id}
              type="button"
              onClick={() => {
                setSelectedRotId(rot.id);
                setSelectedRoundIdx(0);
              }}
              className={`text-left p-4 rounded-2xl border transition ${
                active
                  ? 'bg-slate-900 border-slate-900 text-white shadow-sm'
                  : 'bg-white border-slate-200 hover:border-slate-300 text-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span
                  className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                    active ? 'bg-white/15 text-slate-100' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {rot.category}
                </span>
                <div className="flex items-center gap-1.5">
                  {rCount > 0 && (
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded ${
                        active ? 'bg-indigo-500/30 text-indigo-200' : 'bg-indigo-50 text-indigo-700'
                      }`}
                    >
                      {rCount} 回合流程
                    </span>
                  )}
                  {rot.estimatedDamage && (
                    <span className={`text-xs font-bold ${active ? 'text-amber-300' : 'text-indigo-600'}`}>
                      {rot.estimatedDamage}
                    </span>
                  )}
                </div>
              </div>
              <div className="text-sm font-semibold line-clamp-1">{rot.title}</div>
              {rot.battleCode && (
                <div className={`text-[11px] mt-1 font-mono ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                  代码: {rot.battleCode}
                </div>
              )}
            </button>
          );
        })}
      </section>

      {/* Active Rotation Workspace */}
      {activeRot && (
        <div className="space-y-6">
          {/* Interactive Turn-by-Turn Flow Card */}
          <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{activeRot.title}</h3>
                {activeFlow && (
                  <p className="text-xs text-slate-500 mt-1 flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-indigo-600" />
                    已抓取 GameKee 结构化逐回合流程（共 {activeFlow.roundCount} 回合
                    {activeFlow.spSetting.total > 0
                      ? ` · 起始 ${activeFlow.spSetting.total} SP / 每回合 +${activeFlow.spSetting.roundAdd} SP`
                      : ''}
                    ）
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {activeRot.battleCode && (
                  <button
                    type="button"
                    onClick={() =>
                      copyText(activeRot.battleCode, `已复制队伍代码 ${activeRot.battleCode}，去游戏内导入即可！`)
                    }
                    className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    复制代码：{activeRot.battleCode}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const lines = [`【${fiendHunter.title}】${activeRot.title}`];
                    if (activeRot.battleCode) lines.push(`队伍代码: ${activeRot.battleCode}`);
                    if (activeFlow) {
                      lines.push('\n--- 逐回合出手流程 ---');
                      activeFlow.rounds.forEach((r) => {
                        const seq = r.actionOrder
                          .map((a) => `${a.characterName}(${a.costumeName})`)
                          .join(' → ');
                        lines.push(`${r.turnLabel} (第${r.roundIndex}轮): ${seq}`);
                      });
                    }
                    lines.push('\n--- 自动配装清单 ---');
                    allocations.forEach((a, i) => {
                      const gStr = GEAR_SLOTS.map(
                        (s) => `${s}:${a.assignedGear[s]?.name || '空'}`
                      ).join(' | ');
                      lines.push(`${i + 1}. ${a.spec.characterName} -> ${gStr}`);
                    });
                    copyText(lines.join('\n'), '已复制魔兽完整流程 + 配装清单！');
                  }}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                  复制流程与配装
                </button>
              </div>
            </div>

            {/* Turn-by-Turn Selector + 3x4 Grid */}
            {activeFlow && activeRound && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-semibold text-slate-500 mr-1">选择回合：</span>
                  {activeFlow.rounds.map((r, idx) => (
                    <button
                      key={r.roundIndex}
                      type="button"
                      onClick={() => setSelectedRoundIdx(idx)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                        selectedRoundIdx === idx
                          ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {r.turnLabel} (R{r.roundIndex})
                    </button>
                  ))}
                </div>

                <TacticalGrid3x4
                  grid={activeRound.grid}
                  actionOrder={activeRound.actionOrder}
                  title={`${activeRound.turnLabel}（第 ${activeRound.roundIndex} 轮）3×4 站位与本回合切皮顺序`}
                />
              </div>
            )}

            {/* Required Multi-Costume Readiness */}
            {costumeReadiness.length > 0 && (
              <div className="space-y-2.5 pt-3 border-t border-slate-100">
                <h4 className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-indigo-600" />
                  本轴所需多服装轮转核对（对照你的服装库）
                </h4>
                <div className="flex flex-wrap gap-2">
                  {costumeReadiness.map((row) => (
                    <div
                      key={row.characterName}
                      className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center gap-2 flex-wrap"
                    >
                      <span className="font-bold text-slate-800">{row.characterName}</span>
                      {row.items.map((it) => (
                        <span
                          key={it.costumeName}
                          className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                            it.owned
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-white text-slate-500 border-slate-200'
                          }`}
                        >
                          {it.costumeName}
                          {it.owned ? ` (+${it.dup}${it.burst ? ` B${it.burst}` : ''})` : ' 未勾选'}
                        </span>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Config Notes */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/70 text-xs text-slate-700 leading-relaxed whitespace-pre-line">
              {activeRot.configText}
            </div>

            {/* Optional Original Images */}
            {activeRot.images.length > 0 && (
              <div className="pt-2 border-t border-slate-100 space-y-3">
                <button
                  type="button"
                  onClick={() => setShowImages((v) => !v)}
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5"
                >
                  <ImageIcon className="w-4 h-4 text-indigo-600" />
                  {showImages ? '收起攻略配图' : `展开攻略原配图 (${activeRot.images.length} 张)`}
                </button>
                {showImages && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {activeRot.images.map((src, idx) => (
                      <a
                        key={idx}
                        href={src}
                        target="_blank"
                        rel="noreferrer"
                        className="block rounded-xl overflow-hidden border border-slate-200 bg-slate-50"
                      >
                        <img
                          src={src}
                          alt={`魔兽配图 ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-auto object-contain"
                        />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Auto Gear Allocation Card */}
          <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Shield className="w-4 h-4 text-indigo-600" />
                  本轴共享装备库自动分装（含 2026 好感+50%暴击溢出转暴伤 &amp; 63C/66C 计算）
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  主 C 自动优先拿高攻/高暴伤 3 件套；辅助/扛伤位按本期 {fiendHunter.bossDamageType} 伤害自动凑 90% 抗性，同队绝不撞装。
                </p>
              </div>
              {gearInventory.length === 0 && (
                <button
                  type="button"
                  onClick={() => onNavigate('gear')}
                  className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold inline-flex items-center gap-1"
                >
                  <AlertCircle className="w-3.5 h-3.5" /> 去录入装备库
                </button>
              )}
            </div>

            <div className="space-y-3">
              {allocations.map((a) => (
                <div
                  key={a.spec.characterName}
                  className="rounded-xl border border-slate-200 p-4 flex flex-col xl:flex-row xl:items-center gap-4"
                >
                  <div className="xl:w-64 shrink-0 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-slate-900">
                        {a.spec.characterName}
                      </span>
                      <span
                        className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                          a.spec.preferDps
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : 'bg-sky-50 text-sky-700 border border-sky-200'
                        }`}
                      >
                        {a.spec.roleLabel}
                      </span>
                      {a.spec.preferDps && a.offenseGearScoreC > 0 && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                          {a.offenseGearScoreC}C
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5">
                      <span>
                        {(a.character?.attackType || '').includes('魔')
                          ? `魔攻 ${a.panel.matk}`
                          : `物攻 ${a.panel.atk}`}
                      </span>
                      <span>
                        等效暴伤 {a.effectiveCritDmgWithOverflow}%
                      </span>
                      <span>物抗 {a.panel.def}%</span>
                      <span>魔抗 {a.panel.mres}%</span>
                    </div>

                    {(a.spec.targetDef > 0 || a.spec.targetMres > 0) && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {a.spec.targetDef > 0 && (
                          <span
                            className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${
                              a.defMet
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                          >
                            {a.defMet ? `物抗 ≥${a.spec.targetDef}% ✓` : `缺 ${a.defGap}% 物抗`}
                          </span>
                        )}
                        {a.spec.targetMres > 0 && (
                          <span
                            className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${
                              a.mresMet
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                          >
                            {a.mresMet ? `魔抗 ≥${a.spec.targetMres}% ✓` : `缺 ${a.mresGap}% 魔抗`}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex-1 grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {GEAR_SLOTS.map((slot) => {
                      const g = a.assignedGear[slot];
                      return (
                        <div
                          key={slot}
                          className={`rounded-lg p-2.5 border text-xs ${
                            g
                              ? g.exclusiveToCharacter
                                ? 'bg-amber-50/70 border-amber-200'
                                : 'bg-slate-50 border-slate-200'
                              : 'bg-slate-50/40 border-dashed border-slate-200 text-slate-400'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[10px] text-slate-400">
                            <span>{slot}</span>
                            {g && <span className="text-indigo-600 font-medium">{g.refinementScore}C</span>}
                          </div>
                          {g ? (
                            <>
                              <div className="font-semibold text-slate-800 truncate mt-0.5" title={g.name}>
                                {g.name}
                              </div>
                              <div className="text-[10px] text-slate-500 truncate mt-0.5">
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
          </section>
        </div>
      )}
    </div>
  );
};
