import React, { useMemo, useState } from 'react';
import {
  Calculator,
  Copy,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Sparkles,
  Shield,
  Swords,
} from 'lucide-react';
import {
  CalculatedTeamResult,
  CharacterData,
  CostumeData,
  FormationData,
  GEAR_SLOTS,
  GameMode,
  GearItem,
  OwnedCostumeState,
  STAT_LABELS,
} from '../types/bd2';
import {
  calculateAutoBestTeams,
  calculateGuideMatches,
  MODE_DEFAULT_SP,
} from '../engine/teamOptimizer';

interface Props {
  characters: CharacterData[];
  costumes: CostumeData[];
  formations: FormationData[];
  ownedCostumes: Record<string, OwnedCostumeState>;
  gearInventory: GearItem[];
  onNavigateTab: (tab: 'optimizer' | 'roster' | 'gear' | 'encyclopedia') => void;
}

const MODES: GameMode[] = [
  '故事/推图',
  '魔物追踪者',
  '镜中之战进攻',
  '镜中之战防守',
  '末日之书',
  '公会战',
];

const ELEMENTS = ['不限', '水', '火', '风', '光', '暗'] as const;

export const OptimizerView: React.FC<Props> = ({
  characters,
  costumes,
  formations,
  ownedCostumes,
  gearInventory,
  onNavigateTab,
}) => {
  const [engineMode, setEngineMode] = useState<'auto_build' | 'guide_match'>('auto_build');
  const [gameMode, setGameMode] = useState<GameMode>('故事/推图');
  const [spBudget, setSpBudget] = useState<number>(MODE_DEFAULT_SP['故事/推图']);
  const [damageType, setDamageType] = useState<'全部' | '物理' | '魔法'>('全部');
  const [targetElement, setTargetElement] = useState<(typeof ELEMENTS)[number]>('不限');
  const [allowSubstitutes, setAllowSubstitutes] = useState(true);
  const [onlyOwnedInAutoBuild, setOnlyOwnedInAutoBuild] = useState(true);
  const [copyToast, setCopyToast] = useState<string | null>(null);

  const ownedCount = useMemo(
    () => Object.values(ownedCostumes).filter((o) => o.owned).length,
    [ownedCostumes]
  );

  const handleModeChange = (m: GameMode) => {
    setGameMode(m);
    setSpBudget(MODE_DEFAULT_SP[m]);
  };

  const results: CalculatedTeamResult[] = useMemo(() => {
    const opts = {
      mode: gameMode,
      spBudget,
      damageType,
      targetElement,
      allowSubstitutes,
      onlyOwnedInAutoBuild: ownedCount >= 3 ? onlyOwnedInAutoBuild : false,
    };
    if (engineMode === 'guide_match') {
      return calculateGuideMatches(
        formations,
        costumes,
        characters,
        ownedCostumes,
        gearInventory,
        opts
      );
    }
    return calculateAutoBestTeams(costumes, characters, ownedCostumes, gearInventory, opts);
  }, [
    engineMode,
    gameMode,
    spBudget,
    damageType,
    targetElement,
    allowSubstitutes,
    onlyOwnedInAutoBuild,
    ownedCount,
    formations,
    costumes,
    characters,
    ownedCostumes,
    gearInventory,
  ]);

  const copyTeam = async (team: CalculatedTeamResult, format: 'plain' | 'notes' | 'with_gear') => {
    const lines: string[] = [];
    if (format === 'plain') {
      team.members.forEach((m, idx) => {
        lines.push(`${idx + 1}. ${m.characterName}（${m.costumeName}）`);
      });
    } else if (format === 'notes') {
      lines.push(`【${team.mode}】${team.title}`);
      team.members.forEach((m, idx) => {
        lines.push(`${idx + 1}. ${m.characterName}（${m.costumeName}）[${m.roleTag} / SP:${m.spCost}]`);
      });
      lines.push(`净耗 SP: ${team.netSpCost} / 预算 ${team.spBudget}`);
      if (team.note) lines.push(`要点: ${team.note}`);
    } else {
      lines.push(`【${team.mode}】${team.title} · 自动配装清单`);
      team.members.forEach((m, idx) => {
        lines.push(`${idx + 1}. ${m.characterName}（${m.costumeName}）[${m.roleTag} | SP:${m.spCost}]`);
        const gearStr = GEAR_SLOTS.map((slot) => {
          const item = m.assignedGear[slot];
          return `${slot}:${item ? `${item.name}(${item.grade})` : '空'}`;
        }).join(' | ');
        lines.push(`   穿戴: ${gearStr}`);
      });
      lines.push(`净耗 SP: ${team.netSpCost} / 预算 ${team.spBudget}`);
    }

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopyToast('已复制到剪贴板，进游戏里照着摆阵与换装即可！');
      setTimeout(() => setCopyToast(null), 3000);
    } catch {
      setCopyToast('复制失败，请检查浏览器剪贴板权限。');
      setTimeout(() => setCopyToast(null), 3000);
    }
  };

  return (
    <div className="space-y-5">
      {copyToast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-medium shadow-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {copyToast}
        </div>
      )}

      {/* Quick setup prompt if roster or gear inventory is empty */}
      {(ownedCount < 3 || gearInventory.length === 0) && (
        <div className="bg-amber-500/10 border border-amber-500/40 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              {ownedCount < 3 && `你的服装库目前只有 ${ownedCount} 套（已自动切换为全图鉴预览）；`}
              {gearInventory.length === 0 && '你的共享装备库为空，录入装备后引擎会自动算出「谁穿哪 5 件」。'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {ownedCount < 3 && (
              <button
                type="button"
                onClick={() => onNavigateTab('roster')}
                className="px-2.5 py-1 rounded-md bg-amber-500 text-slate-950 font-semibold"
              >
                去勾选服装库
              </button>
            )}
            {gearInventory.length === 0 && (
              <button
                type="button"
                onClick={() => onNavigateTab('gear')}
                className="px-2.5 py-1 rounded-md bg-indigo-500 text-white font-semibold"
              >
                去录入装备库
              </button>
            )}
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="bg-bd2-surface border border-bd2-border rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 bg-bd2-bg p-1 rounded-lg border border-bd2-border">
            <button
              type="button"
              onClick={() => setEngineMode('auto_build')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md flex items-center gap-1.5 transition ${
                engineMode === 'auto_build'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              智能自动配队 + 自动分装
            </button>
            <button
              type="button"
              onClick={() => setEngineMode('guide_match')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md flex items-center gap-1.5 transition ${
                engineMode === 'guide_match'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Calculator className="w-3.5 h-3.5" />
              攻略阵容匹配 + 自动分装
            </button>
          </div>

          <div className="text-xs text-slate-400">
            当前盒子：<b className="text-amber-300">{ownedCount}</b> 套服装 ·{' '}
            <b className="text-indigo-300">{gearInventory.length}</b> 件共享装备
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block text-slate-400 mb-1">目标玩法</label>
            <select
              value={gameMode}
              onChange={(e) => handleModeChange(e.target.value as GameMode)}
              className="w-full px-3 py-2 rounded-lg bg-bd2-bg border border-bd2-border text-slate-100"
            >
              {MODES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-slate-400 mb-1">伤害类型偏好</label>
            <div className="grid grid-cols-3 gap-1">
              {(['全部', '物理', '魔法'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setDamageType(t)}
                  className={`py-2 rounded-lg border text-center ${
                    damageType === t
                      ? 'bg-indigo-500/20 border-indigo-500 text-indigo-300 font-medium'
                      : 'bg-bd2-bg border-bd2-border text-slate-400'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-slate-400 mb-1">敌方属性（克制加权）</label>
            <select
              value={targetElement}
              onChange={(e) => setTargetElement(e.target.value as (typeof ELEMENTS)[number])}
              className="w-full px-3 py-2 rounded-lg bg-bd2-bg border border-bd2-border text-slate-100"
            >
              {ELEMENTS.map((el) => (
                <option key={el} value={el}>
                  {el === '不限' ? '不限属性' : `敌方：${el}属性`}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-slate-400 mb-1">
              首回合 SP 预算：<b className="text-amber-300">{spBudget} SP</b>
            </label>
            <input
              type="range"
              min={3}
              max={25}
              value={spBudget}
              onChange={(e) => setSpBudget(Number(e.target.value))}
              className="w-full accent-amber-500 mt-1.5"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300 pt-1">
          {engineMode === 'guide_match' ? (
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={allowSubstitutes}
                onChange={(e) => setAllowSubstitutes(e.target.checked)}
                className="accent-amber-500"
              />
              缺人时自动从我已有服装中推荐同职能平替
            </label>
          ) : (
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyOwnedInAutoBuild}
                onChange={(e) => setOnlyOwnedInAutoBuild(e.target.checked)}
                disabled={ownedCount < 3}
                className="accent-amber-500"
              />
              仅使用我已拥有的服装参与求解（未满 3 套时自动放开全图鉴预览）
            </label>
          )}
        </div>
      </div>

      {/* Results list */}
      {results.length === 0 ? (
        <div className="bg-bd2-surface border border-bd2-border rounded-xl p-10 text-center text-sm text-slate-400">
          当前筛选条件下暂无匹配阵容，可尝试切换玩法、放宽伤害类型或调高 SP 预算。
        </div>
      ) : (
        <div className="space-y-4">
          {results.map((team, tIdx) => (
            <div
              key={team.id}
              className="bg-bd2-surface border border-bd2-border rounded-xl overflow-hidden"
            >
              {/* Card header */}
              <div className="p-4 border-b border-bd2-border/80 flex flex-wrap items-center justify-between gap-3 bg-bd2-card/50">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 text-xs font-bold rounded bg-amber-500 text-slate-950">
                      #{tIdx + 1}
                    </span>
                    <h3 className="text-base font-semibold text-slate-100">{team.title}</h3>
                    <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                      {team.mode}
                    </span>
                    {team.matchRate !== undefined && (
                      <span
                        className={`text-xs px-2 py-0.5 rounded font-medium ${
                          team.matchRate === 100
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        原版匹配度 {team.matchRate}%
                      </span>
                    )}
                    <span
                      className={`text-xs px-2 py-0.5 rounded font-medium ${
                        team.spFeasible
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      SP 净耗 {team.netSpCost} / {team.spBudget}
                      {!team.spFeasible && ' (超预算)'}
                    </span>
                  </div>

                  {/* Buff summary */}
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                    <span className="text-indigo-300 flex items-center gap-1">
                      <Swords className="w-3.5 h-3.5" />
                      预估爆发分：{team.estimatedBurstDamage.toLocaleString()}
                    </span>
                    {team.buffSummary.atkPct > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-bd2-bg text-orange-300">
                        物攻 +{team.buffSummary.atkPct}%
                      </span>
                    )}
                    {team.buffSummary.matkPct > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-bd2-bg text-sky-300">
                        魔攻 +{team.buffSummary.matkPct}%
                      </span>
                    )}
                    {team.buffSummary.critRate > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-bd2-bg text-amber-300">
                        暴率 +{team.buffSummary.critRate}%
                      </span>
                    )}
                    {team.buffSummary.dmgBonus > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-bd2-bg text-emerald-300">
                        增伤 +{team.buffSummary.dmgBonus}%
                      </span>
                    )}
                    {team.buffSummary.vulnPct > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-bd2-bg text-rose-300">
                        易伤 +{team.buffSummary.vulnPct}%
                      </span>
                    )}
                    <span className="px-1.5 py-0.5 rounded bg-bd2-bg text-purple-300">
                      总连携 {team.buffSummary.chainHits} Hit
                    </span>
                  </div>
                </div>

                {/* Copy actions */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => copyTeam(team, 'with_gear')}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center gap-1"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    复制阵容+配装清单
                  </button>
                  <button
                    type="button"
                    onClick={() => copyTeam(team, 'plain')}
                    className="px-2.5 py-1.5 text-xs rounded-lg bg-bd2-bg hover:bg-slate-800 border border-bd2-border text-slate-300"
                  >
                    纯名单
                  </button>
                  <button
                    type="button"
                    onClick={() => copyTeam(team, 'notes')}
                    className="px-2.5 py-1.5 text-xs rounded-lg bg-bd2-bg hover:bg-slate-800 border border-bd2-border text-slate-300"
                  >
                    带要点
                  </button>
                </div>
              </div>

              {/* Members & Auto-Assigned 5-Slot Gear */}
              <div className="p-4 space-y-2.5">
                {team.members.map((m, mIdx) => (
                  <div
                    key={`${m.costumeId}_${mIdx}`}
                    className="rounded-lg bg-bd2-bg/80 border border-bd2-border/80 p-3 flex flex-col lg:flex-row lg:items-center gap-3"
                  >
                    {/* Action order + character info */}
                    <div className="lg:w-64 shrink-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-indigo-600/30 border border-indigo-500/50 text-indigo-200 text-xs font-bold flex items-center justify-center">
                          {mIdx + 1}
                        </span>
                        <span className="font-semibold text-sm text-slate-100">
                          {m.characterName}
                        </span>
                        <span className="text-xs text-amber-300">({m.costumeName})</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] pl-7">
                        <span
                          className={`px-1.5 py-0.5 rounded font-medium ${
                            m.roleTag === '主C'
                              ? 'bg-rose-500/20 text-rose-300'
                              : m.roleTag === '副C/连锁'
                              ? 'bg-purple-500/20 text-purple-300'
                              : 'bg-sky-500/20 text-sky-300'
                          }`}
                        >
                          {m.roleTag}
                        </span>
                        <span className="text-slate-400">SP {m.spCost}</span>
                        {m.isSubstitute && (
                          <span className="text-amber-400">
                            平替(原:{m.replacedOriginal})
                          </span>
                        )}
                        {!m.isOwned && (
                          <span className="text-rose-400 font-medium">未拥有</span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 pl-7">
                        {m.attackType === '魔法'
                          ? `魔攻 ${m.panel.matk}`
                          : `物攻 ${m.panel.atk}`}{' '}
                        · 暴率 {m.panel.critRate}% · 暴伤 {m.panel.critDmg}%
                      </div>
                    </div>

                    {/* Auto-assigned 5 gear slots */}
                    <div className="flex-1 grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                      {GEAR_SLOTS.map((slot) => {
                        const gear = m.assignedGear[slot];
                        return (
                          <div
                            key={slot}
                            className={`rounded-md px-2 py-1.5 border text-[11px] ${
                              gear
                                ? gear.exclusiveToCharacter
                                  ? 'bg-amber-500/10 border-amber-500/40'
                                  : 'bg-bd2-surface border-bd2-border'
                                : 'bg-bd2-bg/40 border-bd2-border/40 text-slate-600'
                            }`}
                          >
                            <div className="flex items-center justify-between text-[10px] text-slate-400">
                              <span>{slot}</span>
                              {gear && (
                                <span className="text-indigo-300">
                                  {gear.refinementLabel || `精${gear.refinementScore}`}
                                </span>
                              )}
                            </div>
                            {gear ? (
                              <>
                                <div
                                  className="font-medium text-slate-200 truncate mt-0.5"
                                  title={gear.name}
                                >
                                  {gear.name}
                                </div>
                                <div className="text-[10px] text-emerald-300 truncate">
                                  {gear.stats
                                    .slice(0, 2)
                                    .map(
                                      (s) =>
                                        `${STAT_LABELS[s.type].replace('致命', '暴')}+${s.value}`
                                    )
                                    .join(' ')}
                                </div>
                              </>
                            ) : (
                              <div className="text-slate-600 mt-0.5 flex items-center gap-1">
                                <Shield className="w-3 h-3" /> 未分配
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {/* Note & source footer */}
                <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 border-t border-bd2-border/50">
                  <span>{team.note}</span>
                  {team.sourceUrl && (
                    <a
                      href={team.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-indigo-400 hover:text-indigo-300 inline-flex items-center gap-1 shrink-0"
                    >
                      攻略来源 ({team.dataDate || '最新'})
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
