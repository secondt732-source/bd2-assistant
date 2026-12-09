import React, { useMemo, useState } from 'react';
import { BookOpen, ExternalLink, Search, AlertCircle } from 'lucide-react';
import { CostumeData, DataMeta, GuideDoc } from '../types/bd2';

interface Props {
  costumes: CostumeData[];
  guides: GuideDoc[];
  meta: DataMeta | null;
}

export const EncyclopediaView: React.FC<Props> = ({ costumes, guides, meta }) => {
  const [subTab, setSubTab] = useState<'costumes' | 'gear_rules' | 'sources'>('costumes');
  const [query, setQuery] = useState('');
  const [selectedGuideId, setSelectedGuideId] = useState<string>(guides[0]?.id ?? '');

  const filteredCostumes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return costumes.slice(0, 40);
    return costumes
      .filter(
        (c) =>
          c.characterName.toLowerCase().includes(q) ||
          c.costumeName.toLowerCase().includes(q) ||
          c.pullAdvice.toLowerCase().includes(q)
      )
      .slice(0, 40);
  }, [costumes, query]);

  const activeGuide = guides.find((g) => g.id === selectedGuideId) || guides[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ['costumes', '服装图鉴查询'],
            ['gear_rules', '装备指南与攻略原文'],
            ['sources', '数据源与抓取状态'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition ${
              subTab === id
                ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                : 'bg-bd2-surface border-bd2-border text-slate-400 hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {subTab === 'costumes' && (
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="输入角色名或服装名查询四维评级、减费突破点、潜能与抽取建议..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-xl bg-bd2-surface border border-bd2-border text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredCostumes.map((c) => (
              <div
                key={c.id}
                className="bg-bd2-surface border border-bd2-border rounded-xl p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    {c.icon && (
                      <img
                        src={c.icon}
                        alt={c.costumeName}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-lg object-cover bg-bd2-bg"
                      />
                    )}
                    <div>
                      <div className="text-sm font-semibold text-slate-100">
                        {c.characterName}{' '}
                        <span className="text-amber-300">「{c.costumeName}」</span>
                      </div>
                      <div className="text-xs text-slate-400">
                        {c.element} · {c.attackType} · +0 SP:{c.spBase ?? '-'} / 满潜 SP:
                        {c.spMaxPot ?? '-'} · 减费:{c.spReduceDup ?? '无'}
                      </div>
                    </div>
                  </div>
                  <a
                    href={c.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
                  >
                    原页 <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                <div className="grid grid-cols-4 gap-1.5 text-center text-[11px]">
                  <div className="bg-bd2-bg rounded p-1">
                    <div className="text-slate-500">推图/塔</div>
                    <div className="font-semibold text-slate-200">{c.ratings.story_tower || '-'}</div>
                  </div>
                  <div className="bg-bd2-bg rounded p-1">
                    <div className="text-slate-500">BOSS</div>
                    <div className="font-semibold text-slate-200">{c.ratings.boss || '-'}</div>
                  </div>
                  <div className="bg-bd2-bg rounded p-1">
                    <div className="text-slate-500">末日</div>
                    <div className="font-semibold text-slate-200">{c.ratings.last_night || '-'}</div>
                  </div>
                  <div className="bg-bd2-bg rounded p-1">
                    <div className="text-slate-500">PVP</div>
                    <div className="font-semibold text-slate-200">{c.ratings.pvp || '-'}</div>
                  </div>
                </div>

                {(c.pullTag || c.pullAdvice) && (
                  <div className="text-xs text-amber-200/90 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2.5 py-1.5">
                    抽取建议：{c.pullTag} {c.pullAdvice}
                  </div>
                )}

                {c.potentials.length > 0 && (
                  <div className="text-[11px] text-slate-400">
                    潜能：{c.potentials.join(' / ')}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'gear_rules' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-3 space-y-1.5">
            {guides.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setSelectedGuideId(g.id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg border text-xs transition ${
                  activeGuide?.id === g.id
                    ? 'bg-amber-500/15 border-amber-500 text-amber-300 font-semibold'
                    : 'bg-bd2-surface border-bd2-border text-slate-300 hover:bg-bd2-card'
                }`}
              >
                <div>{g.label}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">{g.dataDate}</div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-9 bg-bd2-surface border border-bd2-border rounded-xl p-5 space-y-3">
            {activeGuide ? (
              <>
                <div className="flex items-center justify-between gap-2 border-b border-bd2-border pb-3">
                  <div>
                    <h3 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-amber-400" />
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
                    className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
                  >
                    查看原攻略 <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
                <div className="text-xs text-slate-300 whitespace-pre-wrap leading-relaxed max-h-[600px] overflow-y-auto pr-2">
                  {activeGuide.content || '该页面未能抓取到正文。'}
                </div>
              </>
            ) : (
              <div className="text-xs text-slate-400">暂无攻略数据</div>
            )}
          </div>
        </div>
      )}

      {subTab === 'sources' && meta && (
        <div className="bg-bd2-surface border border-bd2-border rounded-xl p-5 space-y-4 text-xs">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">数据抓取状态</h3>
            <p className="text-slate-400 mt-1">
              最近抓取时间 (UTC)：<b className="text-amber-300">{meta.updatedAt}</b>
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="bg-bd2-bg rounded-lg p-3 border border-bd2-border">
              <div className="text-slate-400">角色数</div>
              <div className="text-lg font-bold text-slate-100">{meta.counts.characters}</div>
            </div>
            <div className="bg-bd2-bg rounded-lg p-3 border border-bd2-border">
              <div className="text-slate-400">服装卡</div>
              <div className="text-lg font-bold text-slate-100">{meta.counts.costumes}</div>
            </div>
            <div className="bg-bd2-bg rounded-lg p-3 border border-bd2-border">
              <div className="text-slate-400">攻略阵容</div>
              <div className="text-lg font-bold text-slate-100">{meta.counts.formations}</div>
            </div>
            <div className="bg-bd2-bg rounded-lg p-3 border border-bd2-border">
              <div className="text-slate-400">装备图鉴</div>
              <div className="text-lg font-bold text-slate-100">{meta.counts.gearCatalog}</div>
            </div>
            <div className="bg-bd2-bg rounded-lg p-3 border border-bd2-border">
              <div className="text-slate-400">抓取失败项</div>
              <div className="text-lg font-bold text-rose-400">{meta.counts.failed}</div>
            </div>
          </div>

          {meta.failedSources.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-rose-400 font-medium flex items-center gap-1">
                <AlertCircle className="w-4 h-4" />
                抓取失败记录（已如实标记，未拼凑假数据）：
              </div>
              {meta.failedSources.map((f) => (
                <div
                  key={f.id}
                  className="px-3 py-2 rounded bg-rose-500/10 border border-rose-500/30 text-rose-200"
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
