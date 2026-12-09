import {
  CalculatedTeamResult,
  CharacterData,
  CostumeData,
  FormationData,
  GameMode,
  GearItem,
  MemberGearAssignment,
  OwnedCostumeState,
} from '../types/bd2';
import { allocateGearForTeam, AllocationMemberInput } from './gearAllocator';
import { getModeTierScore, parseSkillEffects } from './skillParser';

export interface OptimizerOptions {
  mode: GameMode;
  spBudget: number;
  damageType: '全部' | '物理' | '魔法';
  targetElement: '不限' | '水' | '火' | '风' | '光' | '暗';
  allowSubstitutes: boolean;
  onlyOwnedInAutoBuild: boolean;
}

export const MODE_DEFAULT_SP: Record<GameMode, number> = {
  '故事/推图': 15,
  '魔物追踪者': 15,
  '镜中之战进攻': 5,
  '镜中之战防守': 6,
  '末日之书': 20,
  '公会战': 15,
};

const ELEMENT_COUNTER: Record<string, string> = {
  火: '风',
  风: '水',
  水: '火',
  光: '暗',
  暗: '光',
};

function normalizeAtkType(val?: string): '物理' | '魔法' {
  return val && val.includes('魔') ? '魔法' : '物理';
}

function classifyMemberRole(
  costume: CostumeData | undefined,
  ownedState?: OwnedCostumeState
): MemberGearAssignment['roleTag'] {
  if (!costume) return '主C';
  const fx = parseSkillEffects(costume, ownedState);
  if (fx.isSupport && !fx.isMainDps) return '辅助/增伤';
  if (fx.isChainer && !fx.isMainDps) return '副C/连锁';
  if (costume.roleBuckets.includes('生存/功能') && !fx.isMainDps) return '生存/功能';
  return '主C';
}

function evaluateTeamMetrics(
  rawMembers: Array<{
    input: AllocationMemberInput;
    costume?: CostumeData;
    ownedState?: OwnedCostumeState;
  }>,
  gearInventory: GearItem[],
  mode: string,
  targetElement: string
): {
  assignedMembers: MemberGearAssignment[];
  buffSummary: CalculatedTeamResult['buffSummary'];
  estimatedBurstDamage: number;
  teamScore: number;
  totalSpCost: number;
  totalSpRecover: number;
} {
  // 1. Aggregate team buffs
  let atkPct = 0;
  let matkPct = 0;
  let critRate = 0;
  let critDmg = 0;
  let dmgBonus = 0;
  let vulnPct = 0;
  let chainHits = 0;

  const parsedList = rawMembers.map((m) =>
    m.costume ? parseSkillEffects(m.costume, m.ownedState) : null
  );

  for (const fx of parsedList) {
    if (!fx) continue;
    atkPct += fx.atkBuffPct;
    matkPct += fx.matkBuffPct;
    critRate += fx.critRateBuffPct;
    critDmg += fx.critDmgBuffPct;
    dmgBonus += fx.dmgBonusPct;
    vulnPct += fx.vulnPct;
    chainHits += fx.chainHits;
  }

  // 2. Allocate shared gear inventory optimally across the team
  const assignedMembers = allocateGearForTeam(
    rawMembers.map((m) => m.input),
    gearInventory,
    { atkPct, matkPct, critRate, critDmg }
  );

  // 3. Calculate estimated burst damage (incorporating assigned gear panels + buffs + chain + element counter)
  let totalBurst = 0;
  let tierScoreSum = 0;
  let runningChain = 0;

  for (let i = 0; i < assignedMembers.length; i++) {
    const member = assignedMembers[i];
    const costume = rawMembers[i].costume;
    const fx = parsedList[i];
    const mult = (fx?.skillMultiplierPct ?? 250) / 100;
    const chainMult = 1 + runningChain * 0.1;
    const dmgMult = (1 + dmgBonus / 100) * (1 + vulnPct / 100);
    const elemMult =
      targetElement !== '不限' &&
      costume?.element &&
      ELEMENT_COUNTER[costume.element] === targetElement
        ? 1.5
        : 1.0;

    const memberDmg = member.panel.effectivePower * mult * chainMult * dmgMult * elemMult;
    totalBurst += memberDmg;
    runningChain += fx?.chainHits ?? 1;

    if (costume) {
      tierScoreSum += getModeTierScore(costume, mode);
    } else {
      tierScoreSum += 65;
    }
  }

  const totalSpCost = assignedMembers.reduce((s, m) => s + m.spCost, 0);
  const totalSpRecover = assignedMembers.reduce((s, m) => s + m.spRecover, 0);
  const avgTier = assignedMembers.length > 0 ? tierScoreSum / assignedMembers.length : 0;
  const teamScore = Math.round(avgTier * 0.55 + Math.log10(Math.max(100, totalBurst)) * 18);

  return {
    assignedMembers,
    buffSummary: {
      atkPct: Math.round(atkPct),
      matkPct: Math.round(matkPct),
      critRate: Math.round(critRate),
      critDmg: Math.round(critDmg),
      dmgBonus: Math.round(dmgBonus),
      vulnPct: Math.round(vulnPct),
      chainHits,
    },
    estimatedBurstDamage: Math.round(totalBurst),
    teamScore,
    totalSpCost,
    totalSpRecover,
  };
}

/**
 * Mode A: Match scraped meta formations against user's owned costumes & shared gear inventory.
 */
export function calculateGuideMatches(
  formations: FormationData[],
  costumes: CostumeData[],
  characters: CharacterData[],
  ownedCostumes: Record<string, OwnedCostumeState>,
  gearInventory: GearItem[],
  options: OptimizerOptions
): CalculatedTeamResult[] {
  const charByName = new Map(characters.map((c) => [c.name, c]));
  const costumeByKey = new Map(
    costumes.map((c) => [`${c.characterName}::${c.costumeName}`, c])
  );
  const ownedList = costumes.filter((c) => ownedCostumes[c.id]?.owned);

  const results: CalculatedTeamResult[] = [];

  for (const fm of formations) {
    if (options.mode && fm.mode !== options.mode) {
      // Also allow 故事/推图 to match generic formations if mode matches closely
      if (!(options.mode === '故事/推图' && fm.mode.includes('推图'))) {
        continue;
      }
    }

    // Check damage type filter
    if (options.damageType !== '全部') {
      const dpsTypes = fm.members
        .map((m) => charByName.get(m.characterName)?.attackType)
        .filter(Boolean);
      const matchType = dpsTypes.some((t) => t?.includes(options.damageType));
      if (dpsTypes.length > 0 && !matchType) continue;
    }

    const usedChars = new Set<string>();
    let ownedHits = 0;
    let missingCount = 0;

    const rawMembers: Array<{
      input: AllocationMemberInput;
      costume?: CostumeData;
      ownedState?: OwnedCostumeState;
    }> = [];

    for (const m of fm.members) {
      const matchedCostume =
        costumeByKey.get(`${m.characterName}::${m.costumeName}`) ||
        costumes.find((c) => c.characterName === m.characterName);
      const ownedState = matchedCostume ? ownedCostumes[matchedCostume.id] : undefined;
      const isOwned = !!ownedState?.owned;

      if (isOwned && matchedCostume) {
        ownedHits++;
        usedChars.add(matchedCostume.characterName);
        const fx = parseSkillEffects(matchedCostume, ownedState);
        rawMembers.push({
          costume: matchedCostume,
          ownedState,
          input: {
            characterName: matchedCostume.characterName,
            character: charByName.get(matchedCostume.characterName),
            costumeId: matchedCostume.id,
            costumeName: matchedCostume.costumeName,
            roleTag: classifyMemberRole(matchedCostume, ownedState),
            attackType: normalizeAtkType(matchedCostume.attackType),
            spCost: fx.spCost,
            spRecover: fx.spRecover,
            isOwned: true,
            dup: ownedState.dup,
          },
        });
      } else {
        missingCount++;
        // Try to find a same-bucket substitute from user's owned roster
        let sub: CostumeData | undefined;
        if (options.allowSubstitutes && matchedCostume && ownedList.length > 0) {
          sub = ownedList
            .filter(
              (c) =>
                !usedChars.has(c.characterName) &&
                c.attackType === matchedCostume.attackType &&
                c.roleBuckets.some((b) => matchedCostume.roleBuckets.includes(b))
            )
            .sort((a, b) => getModeTierScore(b, options.mode) - getModeTierScore(a, options.mode))[0];
        }

        if (sub) {
          usedChars.add(sub.characterName);
          const subOwned = ownedCostumes[sub.id];
          const fx = parseSkillEffects(sub, subOwned);
          rawMembers.push({
            costume: sub,
            ownedState: subOwned,
            input: {
              characterName: sub.characterName,
              character: charByName.get(sub.characterName),
              costumeId: sub.id,
              costumeName: sub.costumeName,
              roleTag: classifyMemberRole(sub, subOwned),
              attackType: normalizeAtkType(sub.attackType),
              spCost: fx.spCost,
              spRecover: fx.spRecover,
              isOwned: true,
              isSubstitute: true,
              replacedOriginal: `${m.characterName}(${m.costumeName})`,
              dup: subOwned.dup,
            },
          });
        } else {
          usedChars.add(m.characterName);
          rawMembers.push({
            costume: matchedCostume,
            input: {
              characterName: m.characterName,
              character: charByName.get(m.characterName),
              costumeId: matchedCostume?.id ?? `${m.characterName}_${m.costumeName}`,
              costumeName: m.costumeName || matchedCostume?.costumeName || '原皮',
              roleTag: classifyMemberRole(matchedCostume),
              attackType: normalizeAtkType(
                matchedCostume?.attackType || charByName.get(m.characterName)?.attackType
              ),
              spCost: m.sp ?? matchedCostume?.spMaxPot ?? 3,
              spRecover: m.spRecover ?? 0,
              isOwned: false,
            },
          });
        }
      }
    }

    // Ensure at least one 主C tag for gear priority
    if (!rawMembers.some((r) => r.input.roleTag === '主C') && rawMembers.length > 0) {
      rawMembers[rawMembers.length - 1].input.roleTag = '主C';
    }

    const metrics = evaluateTeamMetrics(
      rawMembers,
      gearInventory,
      options.mode,
      options.targetElement
    );

    const matchRate = Math.round((ownedHits / Math.max(1, fm.members.length)) * 100);
    const netSpCost = Math.max(0, metrics.totalSpCost - metrics.totalSpRecover);

    results.push({
      id: fm.id,
      title: fm.title,
      mode: fm.mode,
      sourceType: 'guide_match',
      matchRate,
      missingCount,
      totalSpCost: metrics.totalSpCost,
      totalSpRecover: metrics.totalSpRecover,
      netSpCost,
      spBudget: options.spBudget,
      spFeasible: netSpCost <= options.spBudget,
      teamScore: metrics.teamScore + Math.round(matchRate * 0.35),
      estimatedBurstDamage: metrics.estimatedBurstDamage,
      buffSummary: metrics.buffSummary,
      members: metrics.assignedMembers,
      note: fm.note,
      sourceUrl: fm.sourceUrl,
      dataDate: fm.dataDate,
    });
  }

  return results
    .sort((a, b) => {
      // Prioritize owned match rate, then SP feasibility, then burst/score
      if ((b.matchRate ?? 0) !== (a.matchRate ?? 0)) {
        return (b.matchRate ?? 0) - (a.matchRate ?? 0);
      }
      if (a.spFeasible !== b.spFeasible) return a.spFeasible ? -1 : 1;
      return b.estimatedBurstDamage - a.estimatedBurstDamage;
    })
    .slice(0, 20);
}

/**
 * Mode B: Smart Auto-Team Builder that jointly optimizes team composition, action order,
 * SP budget, and 5-slot shared gear allocation from user's gear inventory.
 */
export function calculateAutoBestTeams(
  costumes: CostumeData[],
  characters: CharacterData[],
  ownedCostumes: Record<string, OwnedCostumeState>,
  gearInventory: GearItem[],
  options: OptimizerOptions
): CalculatedTeamResult[] {
  const charByName = new Map(characters.map((c) => [c.name, c]));
  const pool = options.onlyOwnedInAutoBuild
    ? costumes.filter((c) => ownedCostumes[c.id]?.owned)
    : costumes;

  if (pool.length < 3) return [];

  const archetypes: Array<'物理' | '魔法'> =
    options.damageType === '全部' ? ['物理', '魔法'] : [options.damageType];

  const builtTeams: CalculatedTeamResult[] = [];

  for (const atkArch of archetypes) {
    // Score every costume in pool for this archetype
    const scored = pool.map((c) => {
      const ownedState = ownedCostumes[c.id];
      const fx = parseSkillEffects(c, ownedState);
      const tier = getModeTierScore(c, options.mode);
      const dupBonus = ownedState?.owned ? ownedState.dup * 3.5 : 0;
      const elemBonus =
        options.targetElement !== '不限' && ELEMENT_COUNTER[c.element] === options.targetElement
          ? 28
          : 0;
      const isMatchingDps =
        normalizeAtkType(c.attackType) === atkArch && (fx.isMainDps || c.role.includes('输出'));
      const isMatchingBuffer =
        (atkArch === '物理' && fx.atkBuffPct > 0) ||
        (atkArch === '魔法' && fx.matkBuffPct > 0) ||
        fx.critRateBuffPct > 0 ||
        fx.dmgBonusPct > 0;
      const isVulnOrChain = fx.vulnPct > 0 || fx.isChainer;

      return {
        costume: c,
        ownedState,
        fx,
        tier,
        dpsScore:
          tier +
          dupBonus +
          elemBonus +
          Math.min(45, fx.skillMultiplierPct / 18) +
          (isMatchingDps ? 30 : -40),
        bufScore:
          tier +
          dupBonus +
          (atkArch === '物理' ? fx.atkBuffPct * 0.5 : fx.matkBuffPct * 0.5) +
          fx.critRateBuffPct * 0.8 +
          fx.dmgBonusPct * 0.45 +
          (isMatchingBuffer ? 25 : -40),
        subScore:
          tier +
          dupBonus +
          elemBonus * 0.6 +
          fx.vulnPct * 0.6 +
          fx.chainHits * 4 +
          (isVulnOrChain ? 20 : 0),
      };
    });

    const topBuffers = [...scored]
      .filter((s) => s.bufScore > 40)
      .sort((a, b) => b.bufScore - a.bufScore)
      .slice(0, 8);
    const topDps = [...scored]
      .filter((s) => normalizeAtkType(s.costume.attackType) === atkArch && s.dpsScore > 30)
      .sort((a, b) => b.dpsScore - a.dpsScore)
      .slice(0, 8);
    const topFlex = [...scored]
      .sort((a, b) => b.subScore - a.subScore)
      .slice(0, 12);

    // Generate up to 3 distinct high-synergy 5-person teams per archetype
    const seenTeamKeys = new Set<string>();

    for (let dpsIdx = 0; dpsIdx < Math.min(4, topDps.length); dpsIdx++) {
      const mainDps = topDps[dpsIdx];
      const chosen: Array<{
        entry: (typeof scored)[number];
        roleTag: MemberGearAssignment['roleTag'];
        orderPriority: number;
      }> = [];
      const usedChars = new Set<string>();
      let spUsed = 0;

      // Reserve main DPS first so we guarantee the carry fits
      usedChars.add(mainDps.costume.characterName);
      spUsed += mainDps.fx.spCost - mainDps.fx.spRecover;
      chosen.push({ entry: mainDps, roleTag: '主C', orderPriority: 4 });

      // Pick up to 2 buffers within SP budget
      for (const b of topBuffers) {
        if (chosen.length >= 3) break;
        if (usedChars.has(b.costume.characterName)) continue;
        const deltaSp = b.fx.spCost - b.fx.spRecover;
        if (spUsed + deltaSp <= options.spBudget - 2) {
          usedChars.add(b.costume.characterName);
          spUsed += deltaSp;
          chosen.push({ entry: b, roleTag: '辅助/增伤', orderPriority: 1 });
        }
      }

      // Pick 1 vuln/chainer or 2nd DPS
      for (const f of topFlex) {
        if (chosen.length >= 4) break;
        if (usedChars.has(f.costume.characterName)) continue;
        const deltaSp = f.fx.spCost - f.fx.spRecover;
        if (spUsed + deltaSp <= options.spBudget) {
          usedChars.add(f.costume.characterName);
          spUsed += deltaSp;
          chosen.push({
            entry: f,
            roleTag: f.fx.isChainer || f.fx.vulnPct > 0 ? '副C/连锁' : '辅助/增伤',
            orderPriority: f.fx.vulnPct > 0 ? 2 : 3,
          });
        }
      }

      // Fill 5th slot with best remaining DPS / chainer / low-SP support
      const remainingPool = [...topDps, ...topFlex, ...scored].sort((a, b) => b.tier - a.tier);
      for (const r of remainingPool) {
        if (chosen.length >= 5) break;
        if (usedChars.has(r.costume.characterName)) continue;
        const deltaSp = r.fx.spCost - r.fx.spRecover;
        if (spUsed + deltaSp <= options.spBudget) {
          usedChars.add(r.costume.characterName);
          spUsed += deltaSp;
          chosen.push({
            entry: r,
            roleTag:
              normalizeAtkType(r.costume.attackType) === atkArch && r.fx.isMainDps
                ? '副C/连锁'
                : '生存/功能',
            orderPriority: r.fx.isMainDps ? 5 : 2,
          });
        }
      }

      if (chosen.length < 3) continue;

      // Sort by optimal BD2 action order: Buffers -> Vuln -> Chainers -> Main DPS -> Sub DPS
      chosen.sort((a, b) => a.orderPriority - b.orderPriority);

      const teamKey = chosen.map((c) => c.entry.costume.id).sort().join('|');
      if (seenTeamKeys.has(teamKey)) continue;
      seenTeamKeys.add(teamKey);

      const rawMembers = chosen.map(({ entry, roleTag }) => ({
        costume: entry.costume,
        ownedState: entry.ownedState,
        input: {
          characterName: entry.costume.characterName,
          character: charByName.get(entry.costume.characterName),
          costumeId: entry.costume.id,
          costumeName: entry.costume.costumeName,
          roleTag,
          attackType: normalizeAtkType(entry.costume.attackType),
          spCost: entry.fx.spCost,
          spRecover: entry.fx.spRecover,
          isOwned: !!entry.ownedState?.owned,
          dup: entry.ownedState?.dup ?? 5,
        },
      }));

      const metrics = evaluateTeamMetrics(
        rawMembers,
        gearInventory,
        options.mode,
        options.targetElement
      );
      const netSpCost = Math.max(0, metrics.totalSpCost - metrics.totalSpRecover);

      builtTeams.push({
        id: `auto_${atkArch}_${dpsIdx}`,
        title: `${atkArch}智能最优队 · 核心 ${mainDps.costume.characterName}(${mainDps.costume.costumeName})`,
        mode: options.mode,
        sourceType: 'auto_build',
        totalSpCost: metrics.totalSpCost,
        totalSpRecover: metrics.totalSpRecover,
        netSpCost,
        spBudget: options.spBudget,
        spFeasible: netSpCost <= options.spBudget,
        teamScore: metrics.teamScore,
        estimatedBurstDamage: metrics.estimatedBurstDamage,
        buffSummary: metrics.buffSummary,
        members: metrics.assignedMembers,
        note: `按「增伤/暴率拐 → 易伤/连锁 → 主C爆发」自动排轴，已结合你装备库中的最优 5 部位装备动态分配（防重复穿戴与暴率溢出）。`,
      });
    }
  }

  return builtTeams
    .sort((a, b) => b.estimatedBurstDamage - a.estimatedBurstDamage)
    .slice(0, 8);
}
