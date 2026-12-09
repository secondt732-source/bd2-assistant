import { useCallback, useEffect, useState } from 'react';
import { GearItem, OwnedCostumeState, UserDataExport } from '../types/bd2';

const ROSTER_KEY = 'bd2_assistant_owned_costumes_v1';
const GEAR_KEY = 'bd2_assistant_gear_inventory_v1';

export const SAMPLE_STARTER_GEARS: GearItem[] = [
  {
    id: 'sample_g1',
    name: '毒蛇之手 (暴伤洗练)',
    slot: '饰品',
    grade: 'UR4',
    refinementScore: 20,
    refinementLabel: 'BSS',
    stats: [
      { type: 'critDmg', value: 135 },
      { type: 'matkPct', value: 18 },
      { type: 'critRate', value: 10 },
    ],
    note: '法C核心暴伤饰品',
  },
  {
    id: 'sample_g2',
    name: '愤怒之环 (物理暴伤)',
    slot: '饰品',
    grade: 'UR4',
    refinementScore: 19,
    refinementLabel: 'BBS',
    stats: [
      { type: 'critDmg', value: 128 },
      { type: 'atkPct', value: 22 },
    ],
    note: '物C暴伤饰品',
  },
  {
    id: 'sample_g3',
    name: '背叛枷锁 (物攻手套)',
    slot: '手套',
    grade: 'UR4',
    refinementScore: 19,
    refinementLabel: 'BBS',
    stats: [
      { type: 'atkPct', value: 45 },
      { type: 'atkFlat', value: 65 },
      { type: 'critDmg', value: 36 },
    ],
  },
  {
    id: 'sample_g4',
    name: '魔力手套 (魔攻向)',
    slot: '手套',
    grade: 'UR4',
    refinementScore: 19,
    refinementLabel: 'BBS',
    stats: [
      { type: 'matkPct', value: 45 },
      { type: 'matkFlat', value: 65 },
      { type: 'critDmg', value: 36 },
    ],
  },
  {
    id: 'sample_g5',
    name: '传说魔杖 (通用法武)',
    slot: '武器',
    grade: 'UR4',
    refinementScore: 18,
    refinementLabel: 'BBS',
    stats: [
      { type: 'matkFlat', value: 85 },
      { type: 'matkPct', value: 30 },
      { type: 'critDmg', value: 42 },
    ],
  },
  {
    id: 'sample_g6',
    name: '传说巨剑 (通用物武)',
    slot: '武器',
    grade: 'UR4',
    refinementScore: 18,
    refinementLabel: 'BBS',
    stats: [
      { type: 'atkFlat', value: 85 },
      { type: 'atkPct', value: 30 },
      { type: 'critDmg', value: 42 },
    ],
  },
  {
    id: 'sample_g7',
    name: '主神的威严 (UR4 物抗甲)',
    slot: '盔甲',
    grade: 'UR4',
    refinementScore: 20,
    refinementLabel: 'BSS',
    stats: [
      { type: 'defPct', value: 45 },
      { type: 'hpPct', value: 32 },
    ],
  },
  {
    id: 'sample_g8',
    name: '星辰长袍 (UR4 魔抗甲)',
    slot: '盔甲',
    grade: 'UR4',
    refinementScore: 20,
    refinementLabel: 'BSS',
    stats: [
      { type: 'mresPct', value: 45 },
      { type: 'hpPct', value: 30 },
    ],
  },
  {
    id: 'sample_g9',
    name: '不屈头盔 (UR4 物抗/血量)',
    slot: '头盔',
    grade: 'UR4',
    refinementScore: 19,
    refinementLabel: 'BBS',
    stats: [
      { type: 'defPct', value: 45 },
      { type: 'hpPct', value: 35 },
    ],
  },
  {
    id: 'sample_g10',
    name: '顶尖偶像 (海伦娜专武)',
    slot: '头盔',
    grade: '专武UR',
    exclusiveToCharacter: '海伦娜',
    refinementScore: 19,
    refinementLabel: 'BBS',
    stats: [
      { type: 'matkFlat', value: 67 },
      { type: 'mresPct', value: 22 },
      { type: 'hpPct', value: 28 },
    ],
  },
  {
    id: 'sample_g11',
    name: '魔抗兜帽 (UR4 魔抗头)',
    slot: '头盔',
    grade: 'UR4',
    refinementScore: 19,
    refinementLabel: 'BBS',
    stats: [
      { type: 'mresPct', value: 45 },
      { type: 'hpPct', value: 30 },
    ],
  },
  {
    id: 'sample_g12',
    name: '双抗护甲 (UR4 物魔双抗)',
    slot: '盔甲',
    grade: 'UR4',
    refinementScore: 20,
    refinementLabel: 'BSS',
    stats: [
      { type: 'defPct', value: 42 },
      { type: 'mresPct', value: 42 },
    ],
  },
  {
    id: 'sample_g13',
    name: '双抗头盔 (UR4 物魔双抗)',
    slot: '头盔',
    grade: 'UR4',
    refinementScore: 20,
    refinementLabel: 'BSS',
    stats: [
      { type: 'defPct', value: 42 },
      { type: 'mresPct', value: 42 },
    ],
  },
];

function safeLoad<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function useUserStore() {
  const [ownedCostumes, setOwnedCostumes] = useState<Record<string, OwnedCostumeState>>(() =>
    safeLoad(ROSTER_KEY, {})
  );
  const [gearInventory, setGearInventory] = useState<GearItem[]>(() =>
    safeLoad(GEAR_KEY, [])
  );

  useEffect(() => {
    try {
      localStorage.setItem(ROSTER_KEY, JSON.stringify(ownedCostumes));
    } catch {
      // ignore storage quota errors
    }
  }, [ownedCostumes]);

  useEffect(() => {
    try {
      localStorage.setItem(GEAR_KEY, JSON.stringify(gearInventory));
    } catch {
      // ignore
    }
  }, [gearInventory]);

  const toggleCostume = useCallback((costumeId: string) => {
    setOwnedCostumes((prev) => {
      const cur = prev[costumeId];
      if (cur?.owned) {
        const next = { ...prev };
        delete next[costumeId];
        return next;
      }
      return {
        ...prev,
        [costumeId]: { owned: true, dup: 0, spPotential: false, maxPotential: false },
      };
    });
  }, []);

  const updateCostumeState = useCallback(
    (costumeId: string, patch: Partial<OwnedCostumeState>) => {
      setOwnedCostumes((prev) => {
        const cur = prev[costumeId] ?? {
          owned: true,
          dup: 0 as const,
          spPotential: false,
          maxPotential: false,
        };
        return { ...prev, [costumeId]: { ...cur, ...patch } };
      });
    },
    []
  );

  const batchOwnCostumes = useCallback((ids: string[], dup: 0 | 1 | 2 | 3 | 4 | 5 = 3) => {
    setOwnedCostumes((prev) => {
      const next = { ...prev };
      for (const id of ids) {
        if (!next[id]?.owned) {
          next[id] = { owned: true, dup, spPotential: true, maxPotential: dup === 5 };
        }
      }
      return next;
    });
  }, []);

  const addGear = useCallback((item: Omit<GearItem, 'id'>) => {
    const newItem: GearItem = {
      ...item,
      id: `gear_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    };
    setGearInventory((prev) => [newItem, ...prev]);
  }, []);

  const updateGear = useCallback((id: string, patch: Partial<GearItem>) => {
    setGearInventory((prev) => prev.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  }, []);

  const deleteGear = useCallback((id: string) => {
    setGearInventory((prev) => prev.filter((g) => g.id !== id));
  }, []);

  const loadSampleGears = useCallback(() => {
    setGearInventory((prev) => {
      const existingNames = new Set(prev.map((g) => g.name));
      const toAdd = SAMPLE_STARTER_GEARS.filter((s) => !existingNames.has(s.name)).map((s) => ({
        ...s,
        id: `sample_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      }));
      return [...toAdd, ...prev];
    });
  }, []);

  const exportAllData = useCallback((): string => {
    const payload: UserDataExport = {
      version: 1,
      exportedAt: new Date().toISOString(),
      ownedCostumes,
      gearInventory,
    };
    return JSON.stringify(payload, null, 2);
  }, [ownedCostumes, gearInventory]);

  const importAllData = useCallback((jsonText: string): { ok: boolean; error?: string } => {
    try {
      const parsed = JSON.parse(jsonText) as UserDataExport;
      if (parsed.ownedCostumes && typeof parsed.ownedCostumes === 'object') {
        setOwnedCostumes(parsed.ownedCostumes);
      }
      if (Array.isArray(parsed.gearInventory)) {
        setGearInventory(parsed.gearInventory);
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String(err) };
    }
  }, []);

  return {
    ownedCostumes,
    gearInventory,
    toggleCostume,
    updateCostumeState,
    batchOwnCostumes,
    addGear,
    updateGear,
    deleteGear,
    loadSampleGears,
    exportAllData,
    importAllData,
  };
}
