import {
  CharacterData,
  ComputedCharPanel,
  GEAR_SLOTS,
  GearItem,
  GearSlot,
  MemberGearAssignment,
} from '../types/bd2';

export interface AllocationMemberInput {
  characterName: string;
  character?: CharacterData;
  costumeId: string;
  costumeName: string;
  roleTag: MemberGearAssignment['roleTag'];
  attackType: '物理' | '魔法';
  spCost: number;
  spRecover: number;
  isOwned: boolean;
  isSubstitute?: boolean;
  replacedOriginal?: string;
  dup?: number;
}

export interface TeamBuffContext {
  atkPct: number;
  matkPct: number;
  critRate: number;
  critDmg: number;
}

/**
 * Refinement score quality factor:
 * Standard UR4 BBS = 18 -> 1.0x. Higher (SSS=24) gets a slight bonus in tie-breaking & effective stat weight.
 */
function refinementFactor(score: number): number {
  const clamped = Math.max(0, Math.min(24, score || 18));
  return 1 + (clamped - 18) * 0.008;
}

/**
 * Compute full character panel given base stats + assigned 5-slot gear + team buff context.
 */
export function computeCharacterPanel(
  char: CharacterData | undefined,
  assignedGear: Partial<Record<GearSlot, GearItem>>,
  attackType: '物理' | '魔法',
  teamBuff: TeamBuffContext
): ComputedCharPanel {
  const base = char?.stats ?? {
    hp: 1500,
    atk: 320,
    matk: 320,
    critRate: 10,
    critDmg: 50,
    def: 0,
    mres: 0,
  };

  let atkFlat = 0;
  let atkPct = 0;
  let matkFlat = 0;
  let matkPct = 0;
  let critRate = 0;
  let critDmg = 0;
  let hpFlat = 0;
  let hpPct = 0;
  let defPct = 0;
  let mresPct = 0;

  for (const slot of GEAR_SLOTS) {
    const item = assignedGear[slot];
    if (!item) continue;
    const rf = refinementFactor(item.refinementScore);
    for (const s of item.stats) {
      const v = s.value * rf;
      switch (s.type) {
        case 'atkFlat':
          atkFlat += v;
          break;
        case 'atkPct':
          atkPct += v;
          break;
        case 'matkFlat':
          matkFlat += v;
          break;
        case 'matkPct':
          matkPct += v;
          break;
        case 'critRate':
          critRate += v;
          break;
        case 'critDmg':
          critDmg += v;
          break;
        case 'hpFlat':
          hpFlat += v;
          break;
        case 'hpPct':
          hpPct += v;
          break;
        case 'defPct':
          defPct += v;
          break;
        case 'mresPct':
          mresPct += v;
          break;
      }
    }
  }

  const finalAtk = Math.round((base.atk + atkFlat) * (1 + atkPct / 100));
  const finalMatk = Math.round((base.matk + matkFlat) * (1 + matkPct / 100));
  const finalHp = Math.round((base.hp + hpFlat) * (1 + hpPct / 100));
  const finalCritRate = Math.min(100, Math.round((base.critRate + critRate) * 10) / 10);
  const finalCritDmg = Math.round((base.critDmg + critDmg) * 10) / 10;
  const finalDef = Math.min(90, Math.round((base.def + defPct) * 10) / 10);
  const finalMres = Math.min(90, Math.round((base.mres + mresPct) * 10) / 10);

  // Effective offensive power under team buffs
  const buffedOffense =
    attackType === '魔法'
      ? finalMatk * (1 + teamBuff.matkPct / 100)
      : finalAtk * (1 + teamBuff.atkPct / 100);
  const effectiveCritRate = Math.min(1, (finalCritRate + teamBuff.critRate) / 100);
  const effectiveCritDmg = (finalCritDmg + teamBuff.critDmg) / 100;
  const critMultiplier = 1 + effectiveCritRate * effectiveCritDmg;
  const effectivePower = Math.round(buffedOffense * critMultiplier);

  return {
    hp: finalHp,
    atk: finalAtk,
    matk: finalMatk,
    critRate: finalCritRate,
    critDmg: finalCritDmg,
    def: finalDef,
    mres: finalMres,
    effectivePower,
  };
}

/**
 * Score how valuable a single gear item is for a given team member.
 * Returns -Infinity if the item is an exclusive weapon bound to another character.
 */
function scoreGearForMember(
  item: GearItem,
  member: AllocationMemberInput,
  teamBuff: TeamBuffContext
): number {
  if (
    item.exclusiveToCharacter &&
    item.exclusiveToCharacter.trim() !== '' &&
    item.exclusiveToCharacter.trim() !== member.characterName.trim()
  ) {
    return -Infinity;
  }

  const isExclusiveMatch =
    !!item.exclusiveToCharacter &&
    item.exclusiveToCharacter.trim() === member.characterName.trim();

  const rf = refinementFactor(item.refinementScore);
  const isDps = member.roleTag === '主C' || member.roleTag === '副C/连锁';
  const roleWeight =
    member.roleTag === '主C'
      ? 1.0
      : member.roleTag === '副C/连锁'
      ? 0.48
      : member.roleTag === '辅助/增伤'
      ? 0.16
      : 0.14;

  // How much extra Crit Rate is still useful before hitting 100%?
  const baseCrit = member.character?.stats.critRate ?? 10;
  const critHeadroom = Math.max(0, 100 - (baseCrit + teamBuff.critRate));
  const critRateWeight = critHeadroom > 20 ? 3.2 : critHeadroom > 5 ? 1.6 : 0.25;

  let rawScore = 0;
  for (const s of item.stats) {
    const v = s.value * rf;
    if (isDps) {
      if (member.attackType === '物理') {
        if (s.type === 'atkPct') rawScore += v * 2.6;
        else if (s.type === 'atkFlat') rawScore += v * 1.1;
        else if (s.type === 'critDmg') rawScore += v * 2.2;
        else if (s.type === 'critRate') rawScore += v * critRateWeight;
        else if (s.type === 'hpPct' || s.type === 'defPct' || s.type === 'mresPct')
          rawScore += v * 0.08;
      } else {
        if (s.type === 'matkPct') rawScore += v * 2.6;
        else if (s.type === 'matkFlat') rawScore += v * 1.1;
        else if (s.type === 'critDmg') rawScore += v * 2.2;
        else if (s.type === 'critRate') rawScore += v * critRateWeight;
        else if (s.type === 'hpPct' || s.type === 'defPct' || s.type === 'mresPct')
          rawScore += v * 0.08;
      }
    } else {
      // Support / Survival prioritizes DEF / MRES / HP% so they never steal DPS gear
      if (s.type === 'defPct' || s.type === 'mresPct') rawScore += v * 2.8;
      else if (s.type === 'hpPct') rawScore += v * 2.2;
      else if (s.type === 'hpFlat') rawScore += v * 0.15;
      else if (member.attackType === '魔法' && (s.type === 'matkPct' || s.type === 'matkFlat'))
        rawScore += v * 0.2;
      else if (member.attackType === '物理' && (s.type === 'atkPct' || s.type === 'atkFlat'))
        rawScore += v * 0.2;
    }
  }

  // Strong bonus for matching exclusive weapon
  if (isExclusiveMatch) {
    rawScore += 65;
  }

  return rawScore * roleWeight;
}

/**
 * Exact maximum-weight assignment for a single gear slot across up to 7 team members.
 * Guarantees no two team members share the same gear piece.
 */
function assignSingleSlot(
  members: AllocationMemberInput[],
  slotItems: GearItem[],
  teamBuff: TeamBuffContext
): Array<GearItem | undefined> {
  const mCount = members.length;
  if (mCount === 0 || slotItems.length === 0) {
    return new Array(mCount).fill(undefined);
  }

  // Pre-select top K candidate items per member to keep exact search instant
  const K = Math.min(slotItems.length, mCount + 2);
  const memberCandidates: Array<Array<{ idx: number; score: number }>> = members.map((m) => {
    const scored: Array<{ idx: number; score: number }> = [];
    for (let i = 0; i < slotItems.length; i++) {
      const sc = scoreGearForMember(slotItems[i], m, teamBuff);
      if (sc > 0) {
        scored.push({ idx: i, score: sc });
      }
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, K);
  });

  // Backtracking exact search (with <=5 members and K<=7, worst case is tiny and fast)
  let bestScore = -1;
  let bestAssign: Array<number | null> = new Array(mCount).fill(null);
  const currentAssign: Array<number | null> = new Array(mCount).fill(null);
  const used = new Set<number>();

  // Upper bound suffix sums for pruning
  const maxPerMember = memberCandidates.map((c) => (c.length > 0 ? c[0].score : 0));
  const suffixUpper = new Array(mCount + 1).fill(0);
  for (let i = mCount - 1; i >= 0; i--) {
    suffixUpper[i] = suffixUpper[i + 1] + maxPerMember[i];
  }

  function dfs(mIdx: number, accScore: number) {
    if (accScore + suffixUpper[mIdx] <= bestScore) return;
    if (mIdx === mCount) {
      if (accScore > bestScore) {
        bestScore = accScore;
        bestAssign = [...currentAssign];
      }
      return;
    }
    const cands = memberCandidates[mIdx];
    let triedAny = false;
    for (const c of cands) {
      if (used.has(c.idx)) continue;
      triedAny = true;
      used.add(c.idx);
      currentAssign[mIdx] = c.idx;
      dfs(mIdx + 1, accScore + c.score);
      used.delete(c.idx);
    }
    // Option to leave slot empty if all candidates are taken or better saved for another member
    if (!triedAny || cands.length < mCount) {
      currentAssign[mIdx] = null;
      dfs(mIdx + 1, accScore);
    }
  }

  dfs(0, 0);
  return bestAssign.map((idx) => (idx !== null ? slotItems[idx] : undefined));
}

/**
 * Allocate shared Gear Inventory optimally across all 5 slots for a team.
 */
export function allocateGearForTeam(
  members: AllocationMemberInput[],
  gearInventory: GearItem[],
  teamBuff: TeamBuffContext
): MemberGearAssignment[] {
  const perMemberGear: Array<Partial<Record<GearSlot, GearItem>>> = members.map(() => ({}));

  for (const slot of GEAR_SLOTS) {
    const slotItems = gearInventory.filter((g) => g.slot === slot);
    const assigned = assignSingleSlot(members, slotItems, teamBuff);
    for (let i = 0; i < members.length; i++) {
      if (assigned[i]) {
        perMemberGear[i][slot] = assigned[i];
      }
    }
  }

  return members.map((m, i) => {
    const gear = perMemberGear[i];
    const panel = computeCharacterPanel(m.character, gear, m.attackType, teamBuff);
    return {
      characterName: m.characterName,
      costumeId: m.costumeId,
      costumeName: m.costumeName,
      roleTag: m.roleTag,
      attackType: m.attackType,
      assignedGear: gear,
      panel,
      spCost: m.spCost,
      spRecover: m.spRecover,
      isOwned: m.isOwned,
      isSubstitute: m.isSubstitute,
      replacedOriginal: m.replacedOriginal,
      dup: m.dup,
    };
  });
}
