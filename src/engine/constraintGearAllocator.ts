import {
  CharacterData,
  ComputedCharPanel,
  ConstraintMemberResult,
  ConstraintMemberSpec,
  CostumeData,
  GEAR_SLOTS,
  GearItem,
  GearSlot,
  OwnedCostumeState,
  StatLine,
} from '../types/bd2';

function allItemStats(item: GearItem): StatLine[] {
  if (item.basicStats || item.subStats) {
    return [...(item.basicStats || []), ...(item.subStats || [])];
  }
  return item.stats || [];
}

function getStatSum(item: GearItem, type: StatLine['type']): number {
  return allItemStats(item)
    .filter((s) => s.type === type)
    .reduce((acc, s) => acc + s.value, 0);
}

/**
 * Compute raw panel for a character + assigned 5 gear slots.
 * Note: DEF and MRES are NOT capped at 90% in raw display because PVP builds
 * intentionally stack 105%~140% to counter enemy shred (effective cap in damage calc is 90%).
 */
export function computeRawPanel(
  char: CharacterData | undefined,
  assignedGear: Partial<Record<GearSlot, GearItem>>
): ComputedCharPanel {
  const base = char?.stats ?? {
    hp: 2500,
    atk: 300,
    matk: 300,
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
    for (const s of allItemStats(item)) {
      switch (s.type) {
        case 'atkFlat':
          atkFlat += s.value;
          break;
        case 'atkPct':
          atkPct += s.value;
          break;
        case 'matkFlat':
          matkFlat += s.value;
          break;
        case 'matkPct':
          matkPct += s.value;
          break;
        case 'critRate':
          critRate += s.value;
          break;
        case 'critDmg':
          critDmg += s.value;
          break;
        case 'hpFlat':
          hpFlat += s.value;
          break;
        case 'hpPct':
          hpPct += s.value;
          break;
        case 'defPct':
          defPct += s.value;
          break;
        case 'mresPct':
          mresPct += s.value;
          break;
      }
    }
  }

  const finalAtk = Math.round((base.atk + atkFlat) * (1 + atkPct / 100));
  const finalMatk = Math.round((base.matk + matkFlat) * (1 + matkPct / 100));
  const finalHp = Math.round((base.hp + hpFlat) * (1 + hpPct / 100));
  const finalCritRate = Math.min(100, Math.round((base.critRate + critRate) * 10) / 10);
  const finalCritDmg = Math.round((base.critDmg + critDmg) * 10) / 10;
  const finalDef = Math.round((base.def + defPct) * 10) / 10;
  const finalMres = Math.round((base.mres + mresPct) * 10) / 10;

  const isMagic = (char?.attackType || '').includes('魔');
  const mainOffense = isMagic ? finalMatk : finalAtk;
  const effectivePower = Math.round(
    mainOffense * (1 + (finalCritRate / 100) * (finalCritDmg / 100))
  );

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
 * Constraint-aware gear allocator for Fiend Hunter (DPS + Boss Resistance) and
 * Mirror Wars PVP (90% DEF / 90% MRES / 90% Dual-Res / 140% DEF / HP / Exclusive Weapon).
 * Guarantees:
 *   1. No two members in the same team share a gear piece.
 *   2. Exclusive weapons only go to their bound character.
 *   3. Members with resistance targets get priority on DEF/MRES pieces until target is met;
 *      DPS members get priority on Crit DMG / ATK% / MATK% pieces.
 */
export function allocateGearWithConstraints(
  specs: ConstraintMemberSpec[],
  characters: CharacterData[],
  costumes: CostumeData[],
  ownedCostumes: Record<string, OwnedCostumeState>,
  gearInventory: GearItem[]
): ConstraintMemberResult[] {
  const charByName = new Map(characters.map((c) => [c.name, c]));
  const usedGearIds = new Set<string>();
  const assignedPerMember: Array<Partial<Record<GearSlot, GearItem>>> = specs.map(() => ({}));

  // 1. First pass: bind matching Exclusive Weapons to their owners (highest priority)
  for (let i = 0; i < specs.length; i++) {
    const spec = specs[i];
    const exItems = gearInventory.filter(
      (g) =>
        !usedGearIds.has(g.id) &&
        g.exclusiveToCharacter &&
        g.exclusiveToCharacter.trim() === spec.characterName
    );
    for (const ex of exItems) {
      if (!assignedPerMember[i][ex.slot]) {
        assignedPerMember[i][ex.slot] = ex;
        usedGearIds.add(ex.id);
      }
    }
  }

  // 2. Order members by priority:
  //    - Pure DPS first for offensive slots (武器/手套/饰品)
  //    - Resistance-constrained members first for defensive slots (盔甲/头盔/饰品)
  const offensiveSlots: GearSlot[] = ['武器', '手套', '饰品', '头盔', '盔甲'];
  const defensiveSlots: GearSlot[] = ['盔甲', '头盔', '饰品', '手套', '武器'];

  const memberOrder = specs
    .map((s, idx) => ({
      idx,
      priority:
        (s.preferDps && s.targetDef === 0 && s.targetMres === 0 ? 100 : 0) +
        (s.targetDef >= 100 || (s.targetDef >= 90 && s.targetMres >= 90) ? 90 : 0) +
        (s.targetDef >= 90 || s.targetMres >= 90 ? 70 : 0) +
        (s.preferDps ? 50 : 20),
    }))
    .sort((a, b) => b.priority - a.priority);

  for (const { idx } of memberOrder) {
    const spec = specs[idx];
    const char = charByName.get(spec.characterName);
    const isMagic = (char?.attackType || '').includes('魔');
    const needsRes = spec.targetDef > 0 || spec.targetMres > 0;
    const slotOrder = needsRes ? defensiveSlots : offensiveSlots;

    for (const slot of slotOrder) {
      if (assignedPerMember[idx][slot]) continue;

      const curPanel = computeRawPanel(char, assignedPerMember[idx]);
      const remDef = Math.max(0, spec.targetDef - curPanel.def);
      const remMres = Math.max(0, spec.targetMres - curPanel.mres);

      let bestItem: GearItem | null = null;
      let bestScore = -Infinity;

      for (const item of gearInventory) {
        if (usedGearIds.has(item.id)) continue;
        if (item.slot !== slot) continue;
        if (item.exclusiveToCharacter && item.exclusiveToCharacter.trim() !== spec.characterName) {
          continue;
        }

        const defVal = getStatSum(item, 'defPct');
        const mresVal = getStatSum(item, 'mresPct');
        const hpPct = getStatSum(item, 'hpPct');
        const hpFlat = getStatSum(item, 'hpFlat');
        const cdVal = getStatSum(item, 'critDmg');
        const crVal = getStatSum(item, 'critRate');
        const mainPct = isMagic ? getStatSum(item, 'matkPct') : getStatSum(item, 'atkPct');
        const mainFlat = isMagic ? getStatSum(item, 'matkFlat') : getStatSum(item, 'atkFlat');

        let sc = 0;

        if (remDef > 0) {
          // Heavily reward DEF up to the remaining gap
          sc += Math.min(defVal, remDef) * 12 + Math.max(0, defVal - remDef) * 0.5;
        }
        if (remMres > 0) {
          sc += Math.min(mresVal, remMres) * 12 + Math.max(0, mresVal - remMres) * 0.5;
        }

        if (spec.preferDps) {
          sc += mainPct * 3.0 + mainFlat * 1.2 + cdVal * 2.5 + crVal * 2.2;
        }
        if (spec.preferHp || needsRes) {
          sc += hpPct * 2.2 + hpFlat * 0.08;
        }
        // Slight penalty for wasting top DPS gear on a non-DPS support
        if (!spec.preferDps && (cdVal >= 80 || mainPct >= 35)) {
          sc -= 80;
        }

        // Refinement tie-breaker (6~24)
        sc += (item.refinementScore || 18) * 0.3;

        if (sc > bestScore && sc > 0) {
          bestScore = sc;
          bestItem = item;
        }
      }

      if (bestItem) {
        assignedPerMember[idx][slot] = bestItem;
        usedGearIds.add(bestItem.id);
      }
    }
  }

  return specs.map((spec, idx) => {
    const char = charByName.get(spec.characterName);
    const panel = computeRawPanel(char, assignedPerMember[idx]);
    const charCostumes = costumes.filter((c) => c.characterName === spec.characterName);
    const ownedForChar = charCostumes
      .map((c) => ownedCostumes[c.id])
      .filter((s) => s?.owned);
    const maxDup = ownedForChar.reduce((m, s) => Math.max(m, s.dup), -1);

    // 63C / 66C = sum of refinement scores on Weapon + Glove + Accessory
    const g = assignedPerMember[idx];
    const offenseGearScoreC =
      (g['武器']?.refinementScore ?? 0) +
      (g['手套']?.refinementScore ?? 0) +
      (g['饰品']?.refinementScore ?? 0);

    // 2026 Affinity gives +50% global Crit Rate; Crit Rate > 100% converts to Crit DMG
    const totalCritWithAffinity = panel.critRate + 50;
    const critOverflow = Math.max(0, totalCritWithAffinity - 100);
    const effectiveCritDmgWithOverflow = Math.round((panel.critDmg + critOverflow) * 10) / 10;

    const defGap = Math.max(0, Math.round((spec.targetDef - panel.def) * 10) / 10);
    const mresGap = Math.max(0, Math.round((spec.targetMres - panel.mres) * 10) / 10);

    return {
      spec,
      character: char,
      ownedCostumesCount: ownedForChar.length,
      maxDup: maxDup >= 0 ? maxDup : 0,
      assignedGear: g,
      panel,
      offenseGearScoreC,
      effectiveCritDmgWithOverflow,
      defMet: defGap === 0,
      mresMet: mresGap === 0,
      defGap,
      mresGap,
    };
  });
}
