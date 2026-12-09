import React from 'react';
import { Trophy, ExternalLink, Info } from 'lucide-react';
import { ColosseumData } from '../types/bd2';

interface Props {
  colosseum: ColosseumData | null;
}

export const ColosseumPage: React.FC<Props> = ({ colosseum }) => {
  if (!colosseum) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
        正在加载黄金竞技场数据...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
              <Trophy className="w-3.5 h-3.5" />
              赛季玩法
            </span>
            <h2 className="text-xl font-bold text-slate-900">{colosseum.title}</h2>
            <span className="text-xs text-slate-400">更新于 {colosseum.dataDate}</span>
          </div>
          <a
            href={colosseum.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-600 inline-flex items-center gap-1"
          >
            查看原攻略 <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
          <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            <b>机制提示：</b>黄金竞技场<b>完全不吃装备</b>，仅生效角色等级、突破等级、潜能、觉醒、好感度（全局暴击率）与技能爆发，且每赛季会动态调整角色 Cost 费用。
          </span>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
        <h3 className="text-sm font-semibold text-slate-800">赛季攻略要点</h3>
        <div className="text-xs text-slate-700 leading-relaxed whitespace-pre-line bg-slate-50 p-4 rounded-xl border border-slate-200/70">
          {colosseum.summary}
        </div>

        {colosseum.images.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-800">赛季推荐阵容图</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {colosseum.images.map((src, i) => (
                <a
                  key={i}
                  href={src}
                  target="_blank"
                  rel="noreferrer"
                  className="block rounded-xl overflow-hidden border border-slate-200 bg-slate-50"
                >
                  <img
                    src={src}
                    alt={`黄金竞技场阵容 ${i + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-auto object-contain"
                  />
                </a>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
