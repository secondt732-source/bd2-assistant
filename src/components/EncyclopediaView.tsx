import React, { useMemo, useState } from 'react';
import { BookOpen, ExternalLink, Search, AlertCircle } from 'lucide-react';
import { CostumeData, DataMeta, GuideDoc } from '../types/bd2';

interface Props {
  costumes: CostumeData[];
  guides: GuideDoc[];
  meta: DataMeta | null;
}

export const EncyclopediaView: React.FC<Props> = ({ costumes, guides, meta }) => {
  const [subTab, setSubTab] = useState<'mechanics' | 'costumes' | 'guides' | 'sources'>('mechanics');
  const [query, setQuery] = useState('');
  const [selectedGuideId, setSelectedGuideId] = useState<string>(guides[0]?.id ?? '');

  const filteredCostumes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return costumes.slice(0, 36);
    return costumes
      .filter(
        (c) =>
          c.characterName.toLowerCase().includes(q) ||
          c.costumeName.toLowerCase().includes(q) ||
          c.pullAdvice.toLowerCase().includes(q)
      )
      .slice(0, 36);
  }, [costumes, query]);

  const activeGuide = guides.find((g) => g.id === selectedGuideId) || guides[0];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ['mechanics', '核心机制速查 (Wiki)'],
            ['costumes', '服装图鉴查询'],
            ['guides', '装备指南与攻略原文'],
            ['sources', '数据源与抓取状态'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-xl border transition ${
              subTab === id
                ? 'bg-slate-900 border-slate-900 text-white'
                : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {subTab === 'mechanics' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-2">
            <h3 className="text-sm font-bold text-slate-900">真实伤害公式（独立乘区）</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              <code>面板攻/魔 × (1+攻/魔加成) × (1+爆伤) × 倍率 × (1+易伤+增伤) × (1-防御/魔抗) × (1+属伤[仅克制]) × (1+连锁数×10%) × (1+弱点加伤)</code>
            </p>
            <p className="text-xs text-slate-500">
              多段技能每段独立计算并逐段叠加连锁数（吃芮彼婚纱等「1连锁强化」则每段 +2 连锁）；泳泰等低连锁拐要求目标连锁 ≤ 5。
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-2">
            <h3 className="text-sm font-bold text-slate-900">防御 / 魔抗上限与 PVP 溢抗机制</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              物抗（防御力）和魔抗最高直接生效 <b>90%</b>（减伤 90%）。但在 PVP 中可堆到 <b>105%~140%</b>，用来抵消敌方 DJ 等减抗技能的削弱。
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-2">
            <h3 className="text-sm font-bold text-slate-900">装备与精炼分机制（Miraheze Wiki）</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              5 个部位（武器/盔甲/头盔/饰品/手套），无套装效果。每件装备有 <b>2 条基础属性 + 3 条副词条</b>（专武额外 +1 条专用属性）。<b>精炼分（6~24）只影响 2 条基础属性，完全不影响 3 条副词条</b>。
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-2">
            <h3 className="text-sm font-bold text-slate-900">魔兽 / 镜中之战 / 黄金竞技场差异</h3>
            <ul className="text-xs text-slate-600 space-y-1 list-disc pl-4">
              <li><b>魔物追踪者（魔兽）</b>：2~3 队接力，多皮切皮循环 + 爆发开火；按 Boss 物理/魔法伤害穿对应 90% 抗性防装。</li>
              <li><b>镜中之战（PVP）</b>：进攻 5 SP 起手、防守 6 SP 起手；先发制人按出手顺序生效；全员严格凑 90物抗/90魔抗/双90/140物抗。</li>
              <li><b>黄金竞技场</b>：<b>完全不吃装备</b>，只吃等级/破度/潜能/觉醒/好感度/爆发与赛季 Cost。</li>
            </ul>
          </div>
        </div>
      )}

      {subTab === 'costumes' && (
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="输入角色名或服装名查询四维评级、减费突破点与抽取建议..."
              className="w-full pl-10 pr-4 py-2 text-sm rounded-xl bg-white border border-slate-200 text-slate-900 shadow-sm"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredCostumes.map((c) => (
              <div
                key={c.id}
                className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {c.characterName}{' '}
                      <span className="text-indigo-600 font-semibold">「{c.costumeName}」</span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {c.element} · {c.attackType} · +0 SP:{c.spBase ?? '-'} / 满潜 SP:
                      {c.spMaxPot ?? '-'} · 减费:{c.spReduceDup ?? '无'}
                    </div>
                  </div>
                  <a
                    href={c.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
                  >
                    原页 <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                <div className="grid grid-cols-4 gap-1.5 text-center text-[11px]">
                  {[
                    ['推图/塔', c.ratings.story_tower],
                    ['BOSS', c.ratings.boss],
                    ['末日', c.ratings.last_night],
                    ['PVP', c.ratings.pvp],
                  ].map(([k, v]) => (
                    <div key={k} className="bg-slate-50 border border-slate-100 rounded-lg py-1">
                      <div className="text-slate-400">{k}</div>
                      <div className="font-bold text-slate-800">{v || '-'}</div>
                    </div>
                  ))}
                </div>

                {(c.pullTag || c.pullAdvice) && (
                  <div className="text-xs text-amber-900 bg-amber-50 border border-amber-200/70 rounded-lg px-2.5 py-1.5">
                    抽取建议：{c.pullTag} {c.pullAdvice}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'guides' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-3 space-y-1.5">
            {guides.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setSelectedGuideId(g.id)}
                className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs transition ${
                  activeGuide?.id === g.id
                    ? 'bg-slate-900 border-slate-900 text-white font-semibold'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div>{g.label}</div>
                <div className="text-[10px] opacity-70 mt-0.5">{g.dataDate}</div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-9 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3">
            {activeGuide ? (
              <>
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-indigo-600" />
                      {activeGuide.title}
                    </h3>
                    <div className="text-xs text-slate-400 mt-0.5">
                      数据日期：{activeGuide.dataDate || '未知'}
                    </div>
                  </div>
                  <a
                    href={activeGuide.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
                  >
                    查看原页 <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
                <div className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed max-h-[600px] overflow-y-auto pr-2">
                  {activeGuide.content}
                </div>
              </>
            ) : (
              <div className="text-xs text-slate-400">暂无攻略</div>
            )}
          </div>
        </div>
      )}

      {subTab === 'sources' && meta && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4 text-xs">
          <div>
            <h3 className="text-sm font-bold text-slate-900">数据抓取状态</h3>
            <p className="text-slate-500 mt-1">
              最近抓取时间 (UTC)：<b className="text-slate-800">{meta.updatedAt}</b>
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              ['角色数', meta.counts.characters],
              ['服装卡', meta.counts.costumes],
              ['图鉴阵容', meta.counts.formations],
              ['装备图鉴', meta.counts.gearCatalog],
              ['失败源', meta.counts.failed],
            ].map(([label, val]) => (
              <div key={String(label)} className="bg-slate-50 rounded-xl p-3 border border-slate-200">
                <div className="text-slate-500">{label}</div>
                <div className="text-lg font-bold text-slate-900">{val}</div>
              </div>
            ))}
          </div>
          {meta.failedSources.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-rose-600 font-medium flex items-center gap-1">
                <AlertCircle className="w-4 h-4" />
                抓取失败记录：
              </div>
              {meta.failedSources.map((f) => (
                <div
                  key={f.id}
                  className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-800"
                >
                  {f.name} ({f.url}) — {f.error}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
