import { CostumeData, OwnedCostumeState } from '../types/bd2';

export interface ParsedSkillEffects {
  spCost: number;
  spRecover: number;
  cd: number;
  atkBuffPct: number;
  matkBuffPct: number;
  critRateBuffPct: number;
  critDmgBuffPct: number;
  dmgBonusPct: number;
  vulnPct: number;
  chainHits: number;
  skillMultiplierPct: number;
  isTeamBuff: boolean;
  isSupport: boolean;
  isChainer: boolean;
  isMainDps: boolean;
}

const TIER_SCORE: Record<string, number> = {
  'T0': 100,
  'T0.5': 90,
  'T1': 78,
  'T1.5': 66,
  'T2': 54,
  'T3': 40,
  'T4': 28,
};

export function getTierScore(tier?: string): number {
  if (!tier) return 45;
  const clean = tier.trim().toUpperCase();
  return TIER_SCORE[clean] ?? 45;
}

export function getModeTierScore(costume: CostumeData, mode: string): number {
  const r = costume.ratings;
  let specific = '';
  if (mode.includes('魔物') || mode.includes('公会')) specific = r.boss;
  else if (mode.includes('镜中') || mode.includes('PVP')) specific = r.pvp;
  else if (mode.includes('末日')) specific = r.last_night;
  else specific = r.story_tower;

  if (specific && specific !== '-') {
    return getTierScore(specific);
  }
  return getTierScore(r.overall);
}

/**
 * Resolve exact SP cost, CD, SP recover, and skill description for a user's breakthrough & potential state.
 */
export function resolveSkillLevel(
  costume: CostumeData,
  ownedState?: OwnedCostumeState
): { sp: number; cd: number; spRecover: number; desc: string } {
  const dup = ownedState ? ownedState.dup : 5;
  const lvKey = `+${dup}`;
  const lvData =
    (ownedState?.maxPotential && dup === 5 ? costume.levels['满破满潜力'] : undefined) ||
    costume.levels[lvKey] ||
    costume.levels['满破满潜力'] ||
    costume.levels['+5'] ||
    costume.levels['+0'];

  let sp = lvData?.sp ?? costume.spBase ?? 3;
  // Apply SP reduction potential if user enabled it (and not already using 满破满潜力 row)
  if (ownedState?.spPotential && costume.hasSpPotential && !(ownedState.maxPotential && dup === 5)) {
    const sp5 = costume.levels['+5']?.sp;
    const spMax = costume.levels['满破满潜力']?.sp;
    const diff = sp5 != null && spMax != null && spMax < sp5 ? sp5 - spMax : 1;
    sp = Math.max(0, sp - diff);
  }

  return {
    sp,
    cd: lvData?.cd ?? costume.cdBase ?? 3,
    spRecover: lvData?.spRecover ?? 0,
    desc: lvData?.desc ?? '',
  };
}

function extractMaxPct(text: string, patterns: RegExp[]): number {
  let best = 0;
  for (const re of patterns) {
    const matches = text.matchAll(re);
    for (const m of matches) {
      const val = parseFloat(m[1]);
      if (!Number.isNaN(val) && val > best) best = val;
    }
  }
  return best;
}

/**
 * Parse quantitative buff & multiplier stats from GameKee's Chinese skill text.
 */
export function parseSkillEffects(
  costume: CostumeData,
  ownedState?: OwnedCostumeState
): ParsedSkillEffects {
  const { sp, cd, spRecover, desc } = resolveSkillLevel(costume, ownedState);
  const isTeamBuff = /我军|队友|友军/.test(desc);

  const atkBuffPct = isTeamBuff
    ? extractMaxPct(desc, [/攻击力(?:增加|提高)\s*(\d+(?:\.\d+)?)%/g])
    : 0;
  const matkBuffPct = isTeamBuff
    ? extractMaxPct(desc, [/魔法力(?:增加|提高)\s*(\d+(?:\.\d+)?)%/g])
    : 0;
  const critRateBuffPct = isTeamBuff
    ? extractMaxPct(desc, [/致命率(?:增加|提高)\s*(\d+(?:\.\d+)?)%/g])
    : 0;
  const critDmgBuffPct = isTeamBuff
    ? extractMaxPct(desc, [/致命伤害(?:增加|提高)\s*(\d+(?:\.\d+)?)%/g])
    : 0;
  const dmgBonusPct = isTeamBuff
    ? extractMaxPct(desc, [
        /属性伤害(?:增加|提高)\s*(\d+(?:\.\d+)?)%/g,
        /伤害(?:增加|提高)\s*(\d+(?:\.\d+)?)%/g,
      ])
    : 0;
  const vulnPct = extractMaxPct(desc, [
    /(?:物理|魔法)?脆弱[^。\d]*(\d+(?:\.\d+)?)%/g,
    /受到的(?:物理|魔法)?伤害(?:增加|提高)\s*(\d+(?:\.\d+)?)%/g,
    /(?:防御力|魔法抵抗)减少\s*(\d+(?:\.\d+)?)%/g,
  ]);

  // Extract hit count & per-hit multiplier
  let hits = 1;
  const hitMatch = desc.match(/攻击敌人\s*(\d+)\s*次/);
  if (hitMatch) {
    hits = Math.max(1, parseInt(hitMatch[1], 10));
  }
  const perHitPct = extractMaxPct(desc, [
    /(?:攻击力|魔法力)的\s*(\d+(?:\.\d+)?)%/g,
    /造成\s*(\d+(?:\.\d+)?)%/g,
  ]);
  // If description says "每次攻击造成 X%", multiply by hits; otherwise use perHitPct
  const totalMult = /每次攻击/.test(desc) ? perHitPct * hits : Math.max(perHitPct, perHitPct * Math.min(hits, 2));

  const isSupport =
    atkBuffPct > 0 ||
    matkBuffPct > 0 ||
    critRateBuffPct > 0 ||
    dmgBonusPct > 0 ||
    vulnPct > 0 ||
    costume.roleBuckets.some((b) =>
      ['物攻增益', '魔攻增益', '暴率增益', '通用增伤', '易伤/减防'].includes(b)
    );

  const isChainer = hits >= 4 || costume.roleBuckets.includes('连锁');
  const isMainDps =
    !isSupport &&
    (totalMult >= 250 ||
      costume.role.includes('输出') ||
      costume.roleBuckets.some((b) => b.includes('输出')));

  return {
    spCost: sp,
    spRecover,
    cd,
    atkBuffPct,
    matkBuffPct,
    critRateBuffPct,
    critDmgBuffPct,
    dmgBonusPct,
    vulnPct,
    chainHits: hits,
    skillMultiplierPct: totalMult || (isMainDps ? 350 : 100),
    isTeamBuff,
    isSupport,
    isChainer,
    isMainDps,
  };
}
