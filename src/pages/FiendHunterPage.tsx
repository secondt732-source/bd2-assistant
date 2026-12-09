import React, { useMemo, useState } from 'react';
import {
  Copy,
  CheckCircle2,
  ExternalLink,
  Shield,
  Flame,
  Image as ImageIcon,
  AlertCircle,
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
  const [toast, setToast] = useState<string | null>(null);
  const [showImages, setShowImages] = useState(true);

  const activeRot = useMemo(() => {
    if (!fiendHunter || fiendHunter.rotations.length === 0) return null;
    return fiendHunter.rotations.find((r) => r.id === selectedRotId) || fiendHunter.rotations[0];
  }, [fiendHunter, selectedRotId]);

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
      setToast('复制失败，请手动选中复制');
      setTimeout(() => setToast(null), 2600);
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

      {/* Boss Overview Card */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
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
                Boss 属性：{fiendHunter.bossElement}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-medium">
                克制弱点：{fiendHunter.weaknessElement}属性输出
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 font-medium">
                Boss 伤害类型：{fiendHunter.bossDamageType}伤害（建议穿
                {fiendHunter.bossDamageType === '物理' ? '90% 物抗' : '90% 魔抗'}防装）
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600">
                困难低保：{fiendHunter.lowBarDamage} · 绝望线：{fiendHunter.despairDamage}
              </span>
            </div>
          </div>

          <a
            href={fiendHunter.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-600 inline-flex items-center gap-1"
          >
            查看原攻略 <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        {fiendHunter.intro && (
          <div className="mt-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs text-slate-600 leading-relaxed whitespace-pre-line">
            {fiendHunter.intro}
          </div>
        )}
      </section>

      {/* Rotation Selector Tabs */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-800">
            选择攻略轴（共 {fiendHunter.rotations.length} 套最新轴）
          </h3>
          {gearInventory.length === 0 && (
            <button
              type="button"
              onClick={() => onNavigate('gear')}
              className="text-xs text-indigo-600 hover:text-indigo-700 font-medium inline-flex items-center gap-1"
            >
              <AlertCircle className="w-3.5 h-3.5" />
              装备库为空，点此去录入装备以自动分配谁穿哪件 →
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {fiendHunter.rotations.map((rot) => {
            const active = activeRot?.id === rot.id;
            return (
              <button
                key={rot.id}
                type="button"
                onClick={() => setSelectedRotId(rot.id)}
                className={`text-left p-4 rounded-2xl border transition ${
                  active
                    ? 'bg-slate-900 border-slate-900 text-white shadow-sm'
                    : 'bg-white border-slate-200 hover:border-slate-300 text-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span
                    className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                      active
                        ? 'bg-white/15 text-slate-100'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {rot.category}
                  </span>
                  {rot.estimatedDamage && (
                    <span
                      className={`text-xs font-bold ${
                        active ? 'text-amber-300' : 'text-indigo-600'
                      }`}
                    >
                      {rot.estimatedDamage}
                    </span>
                  )}
                </div>
                <div className="text-sm font-semibold line-clamp-1">{rot.title}</div>
                {rot.battleCode && (
                  <div
                    className={`text-[11px] mt-1 font-mono ${
                      active ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    代码: {rot.battleCode}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Rotation Details + Auto Gear Allocation */}
      {activeRot && (
        <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-lg font-bold text-slate-900">{activeRot.title}</h3>
              <p className="text-xs text-slate-500 mt-1">
                按本期魔兽（{fiendHunter.bossDamageType}伤害）规则：主 C 优先分配极限输出装，辅助/抗伤位自动从你的共享装备库凑{' '}
                {fiendHunter.bossDamageType === '物理' ? '90% 物抗' : '90% 魔抗'}。
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {activeRot.battleCode && (
                <button
                  type="button"
                  onClick={() =>
                    copyText(activeRot.battleCode, `已复制队伍代码 ${activeRot.battleCode}，去游戏里导入即可！`)
                  }
                  className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                  复制队伍代码：{activeRot.battleCode}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const lines = [`【${fiendHunter.title}】${activeRot.title} · 自动配装清单`];
                  if (activeRot.battleCode) lines.push(`队伍代码: ${activeRot.battleCode}`);
                  allocations.forEach((a, i) => {
                    const gStr = GEAR_SLOTS.map(
                      (s) => `${s}:${a.assignedGear[s]?.name || '空'}`
                    ).join(' | ');
                    lines.push(`${i + 1}. ${a.spec.characterName} [${a.spec.roleLabel}] -> ${gStr}`);
                  });
                  copyText(lines.join('\n'), '已复制魔兽配装清单，进游戏对照换装即可！');
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                复制配装清单
              </button>
            </div>
          </div>

          {/* Requirement Notes */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/70 text-xs text-slate-700 leading-relaxed whitespace-pre-line">
            {activeRot.configText}
          </div>

          {/* Auto Gear Assignment Table */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-slate-800 flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-indigo-600" />
              核心角色自动分装方案（基于你的共享装备库，同队绝不重复）
            </h4>

            <div className="space-y-3">
              {allocations.map((a) => (
                <div
                  key={a.spec.characterName}
                  className="rounded-xl border border-slate-200 p-4 bg-white hover:border-slate-300 transition flex flex-col xl:flex-row xl:items-center gap-4"
                >
                  <div className="xl:w-60 shrink-0 space-y-1.5">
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
                      {a.ownedCostumesCount > 0 ? (
                        <span className="text-[11px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                          已有 {a.ownedCostumesCount} 皮
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">未勾选盒子</span>
                      )}
                    </div>

                    <div className="text-xs text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5">
                      <span>
                        {(a.character?.attackType || '').includes('魔')
                          ? `魔攻 ${a.panel.matk}`
                          : `物攻 ${a.panel.atk}`}
                      </span>
                      <span>暴伤 {a.panel.critDmg}%</span>
                      <span>物抗 {a.panel.def}%</span>
                      <span>魔抗 {a.panel.mres}%</span>
                    </div>

                    {(a.spec.targetDef > 0 || a.spec.targetMres > 0) && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {a.spec.targetDef > 0 && (
                          <span
                            className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${
                              a.defMet
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}
                          >
                            {a.defMet ? `物抗 ≥${a.spec.targetDef}% 达标` : `缺 ${a.defGap}% 物抗`}
                          </span>
                        )}
                        {a.spec.targetMres > 0 && (
                          <span
                            className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${
                              a.mresMet
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}
                          >
                            {a.mresMet ? `魔抗 ≥${a.spec.targetMres}% 达标` : `缺 ${a.mresGap}% 魔抗`}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* 5 Gear Slots */}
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
                            {g && <span className="text-indigo-600 font-medium">{g.grade}</span>}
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
          </div>

          {/* Official Formation & Turn Order Images */}
          {activeRot.images.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowImages((v) => !v)}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5"
              >
                <ImageIcon className="w-4 h-4 text-indigo-600" />
                {showImages ? '收起攻略站位与出轴原图' : `展开攻略站位与出轴原图 (${activeRot.images.length} 张)`}
              </button>
              {showImages && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activeRot.images.map((src, idx) => (
                    <a
                      key={idx}
                      href={src}
                      target="_blank"
                      rel="noreferrer"
                      className="block rounded-xl overflow-hidden border border-slate-200 bg-slate-50 hover:opacity-95 transition"
                    >
                      <img
                        src={src}
                        alt={`魔兽轴图 ${idx + 1}`}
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
      )}

      {/* Extra Battle Codes */}
      {fiendHunter.extraCodes.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
          <h3 className="text-sm font-semibold text-slate-800">其他补充魔兽代码</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {fiendHunter.extraCodes.map((ec) => (
              <div
                key={ec.code}
                className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200"
              >
                <div className="text-xs text-slate-700">
                  <span className="font-mono font-bold text-indigo-700 mr-2">{ec.code}</span>
                  <span>{ec.desc}</span>
                </div>
                <button
                  type="button"
                  onClick={() => copyText(ec.code, `已复制 ${ec.code}`)}
                  className="text-xs text-slate-600 hover:text-slate-900 px-2 py-1 rounded bg-white border border-slate-200"
                >
                  复制
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
