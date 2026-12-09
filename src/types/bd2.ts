export type GameMode =
  | '故事/推图'
  | '魔物追踪者'
  | '镜中之战进攻'
  | '镜中之战防守'
  | '末日之书'
  | '公会战';

export type GearSlot = '武器' | '盔甲' | '头盔' | '饰品' | '手套';
export const GEAR_SLOTS: GearSlot[] = ['武器', '盔甲', '头盔', '饰品', '手套'];

export type GearGrade = 'UR4' | 'UR3' | 'UR2' | 'UR1' | 'SR4' | '专武UR' | '专武SR' | '魔兽装备';

export type StatType =
  | 'atkFlat'
  | 'atkPct'
  | 'matkFlat'
  | 'matkPct'
  | 'critDmg'
  | 'critRate'
  | 'hpFlat'
  | 'hpPct'
  | 'defPct'
  | 'mresPct';

export const STAT_LABELS: Record<StatType, string> = {
  atkFlat: '固定攻击',
  atkPct: '攻击力%',
  matkFlat: '固定魔法',
  matkPct: '魔法力%',
  critDmg: '致命伤害%',
  critRate: '致命率%',
  hpFlat: '固定生命',
  hpPct: '生命力%',
  defPct: '物抗(防御)%',
  mresPct: '魔抗%',
};

export interface StatLine {
  type: StatType;
  value: number;
}

export interface GearItem {
  id: string;
  name: string;
  slot: GearSlot;
  grade: GearGrade;
  exclusiveToCharacter?: string;
  /** Miraheze Wiki: Gear Score 6~24 only affects Basic Attributes, NOT substat options */
  refinementScore: number;
  refinementLabel?: string;
  /** Combined stats (used directly; basicStats + subStats optional detailed split) */
  stats: StatLine[];
  basicStats?: StatLine[];
  subStats?: StatLine[];
  note?: string;
}

export interface CharacterBaseStats {
  hp: number;
  atk: number;
  matk: number;
  critRate: number;
  critDmg: number;
  def: number;
  mres: number;
}

export interface CharacterExWeapon {
  name: string;
  icon: string;
  slot: string;
  exclusiveStat: string;
  baseStat1: string;
  baseStat2: string;
}

export interface CharacterData {
  id: string;
  contentId: number;
  name: string;
  avatar: string;
  rarity: string;
  element: string;
  attackType: string;
  target: string;
  knockback: string;
  role: string;
  stats: CharacterBaseStats;
  exWeapon: CharacterExWeapon;
  sourceUrl: string;
  dataDate: string;
}

export interface SkillLevelData {
  sp: number | null;
  cd: number | null;
  desc: string;
  spRecover: number;
}

export interface CostumeRatings {
  overall: string;
  story_tower: string;
  boss: string;
  last_night: string;
  pvp: string;
}

export interface CostumeData {
  id: string;
  characterId: string;
  characterContentId: number;
  characterName: string;
  costumeName: string;
  icon: string;
  rarity: string;
  element: string;
  attackType: string;
  role: string;
  roleBuckets: string[];
  skillName: string;
  spBase: number | null;
  cdBase: number | null;
  spMaxPot: number | null;
  spReduceDup: string | null;
  hasSpPotential: boolean;
  levels: Record<string, SkillLevelData>;
  potentials: string[];
  ratings: CostumeRatings;
  pullTag: string;
  pullAdvice: string;
  strengthSummary: string;
  sourceUrl: string;
  dataDate: string;
}

export interface FormationMember {
  characterName: string;
  characterContentId?: number;
  costumeName: string;
  sp: number | null;
  spRecover: number;
  cd: number | null;
  strengthen: string;
}

export interface FormationData {
  id: string;
  title: string;
  mode: GameMode | string;
  members: FormationMember[];
  initialSp: number | null;
  totalSp: number;
  note: string;
  sourceUrl: string;
  dataDate: string;
}

export interface GearCatalogEntry {
  id: string;
  contentId: number;
  name: string;
  category: '专用装备' | '制作装备' | '魔兽装备';
  sourceUrl: string;
  ownerName?: string;
  ownerId?: string;
  slot?: string;
  exclusiveStat?: string;
  baseStat1?: string;
  baseStat2?: string;
  icon?: string;
}

export interface GuideDoc {
  id: string;
  label: string;
  title: string;
  content: string;
  contentHash: string;
  sourceUrl: string;
  dataDate: string;
  status: string;
}

export interface DataMeta {
  updatedAt: string;
  counts: {
    characters: number;
    costumes: number;
    formations: number;
    gearCatalog: number;
    guides: number;
    failed: number;
  };
  failedSources: Array<{ id: string; name: string; url: string; error: string }>;
  sourceHashes: Record<string, string>;
}

export interface BattleGridCell {
  pos: number; // 0..11 (3 rows x 4 cols)
  characterName: string;
  costumeName: string;
  icon: string;
  actionType: 'skills' | 'attack' | 'dead' | string;
  sp: number | null;
}

export interface BattleActionStep {
  order: number;
  characterName: string;
  costumeName: string;
  icon: string;
  actionType: string;
  sp: number | null;
}

export interface BattleRoundFlow {
  roundIndex: number;
  turnLabel: string; // T1, T3, T5...
  extraAdd: number;
  grid: Array<BattleGridCell | null>;
  actionOrder: BattleActionStep[];
}

export interface BattleFlowData {
  tempId: string;
  spSetting: { total: number; roundAdd: number };
  remark: string;
  roundCount: number;
  rounds: BattleRoundFlow[];
  requiredCostumes: Array<{ characterName: string; costumes: string[] }>;
}

/** Latest Fiend Hunter (本期魔兽) structured guide */
export interface FiendMemberTarget {
  characterName: string;
  role: string;
  targetDef: number;
  targetMres: number;
  preferDps: boolean;
  preferHp: boolean;
}

export interface FiendRotation {
  id: string;
  category: string;
  title: string;
  estimatedDamage: string;
  battleCode: string;
  configText: string;
  members: FiendMemberTarget[];
  battleFlows?: BattleFlowData[];
  images: string[];
}

export interface FiendHunterData {
  contentId: number;
  title: string;
  bossElement: string;
  weaknessElement: string;
  bossDamageType: '物理' | '魔法' | string;
  lowBarDamage: string;
  despairDamage: string;
  intro: string;
  rotations: FiendRotation[];
  extraCodes: Array<{ code: string; desc: string }>;
  sourceUrl: string;
  dataDate: string;
}

/** Latest Mirror Wars PVP & Golden Colosseum structured guide */
export interface PvpMemberTarget {
  displayName: string;
  characterName: string;
  targetDef: number;
  targetMres: number;
  preferHp: boolean;
  preferDps: boolean;
  preferExWeapon: boolean;
  requirementNote: string;
}

export interface PvpTeam {
  id: string;
  title: string;
  side: '进攻' | '防守';
  initialSp: number;
  winrate: string;
  preemptive: string;
  note: string;
  members: PvpMemberTarget[];
  battleFlow?: BattleFlowData | null;
  images: string[];
}

export interface ColosseumData {
  title: string;
  sourceUrl: string;
  dataDate: string;
  summary: string;
  images: string[];
}

export interface PvpMetaData {
  sectionTitle: string;
  pvpSourceUrl: string;
  pvpTierUrl: string;
  pvpDate: string;
  teams: PvpTeam[];
  colosseum: ColosseumData;
}

export interface OwnedCostumeState {
  owned: boolean;
  dup: 0 | 1 | 2 | 3 | 4 | 5;
  spPotential: boolean;
  maxPotential: boolean;
  burstLevel?: 0 | 1 | 2 | 3;
}

export interface UserDataExport {
  version: 1;
  exportedAt: string;
  ownedCostumes: Record<string, OwnedCostumeState>;
  gearInventory: GearItem[];
}

export interface ComputedCharPanel {
  hp: number;
  atk: number;
  matk: number;
  critRate: number;
  critDmg: number;
  def: number;
  mres: number;
  effectivePower: number;
}

export interface MemberGearAssignment {
  characterName: string;
  costumeId: string;
  costumeName: string;
  roleTag: '主C' | '副C/连锁' | '辅助/增伤' | '生存/功能';
  attackType: '物理' | '魔法';
  assignedGear: Partial<Record<GearSlot, GearItem>>;
  panel: ComputedCharPanel;
  spCost: number;
  spRecover: number;
  isOwned: boolean;
  isSubstitute?: boolean;
  replacedOriginal?: string;
  dup?: number;
}

export interface CalculatedTeamResult {
  id: string;
  title: string;
  mode: string;
  sourceType: 'guide_match' | 'auto_build';
  matchRate?: number;
  missingCount?: number;
  totalSpCost: number;
  totalSpRecover: number;
  netSpCost: number;
  spBudget: number;
  spFeasible: boolean;
  teamScore: number;
  estimatedBurstDamage: number;
  buffSummary: {
    atkPct: number;
    matkPct: number;
    critRate: number;
    critDmg: number;
    dmgBonus: number;
    vulnPct: number;
    chainHits: number;
  };
  members: MemberGearAssignment[];
  note: string;
  sourceUrl?: string;
  dataDate?: string;
}

export interface ConstraintMemberSpec {
  displayName: string;
  characterName: string;
  roleLabel: string;
  targetDef: number;
  targetMres: number;
  preferDps: boolean;
  preferHp: boolean;
  preferExWeapon?: boolean;
  requirementNote?: string;
}

export interface ConstraintMemberResult {
  spec: ConstraintMemberSpec;
  character?: CharacterData;
  ownedCostumesCount: number;
  maxDup: number;
  assignedGear: Partial<Record<GearSlot, GearItem>>;
  panel: ComputedCharPanel;
  /** Sum of refinement scores on Weapon + Glove + Accessory (e.g., 63C / 66C) */
  offenseGearScoreC: number;
  /** Crit rate overflow converted into Crit DMG (2026 Affinity +50% Crit mechanic) */
  effectiveCritDmgWithOverflow: number;
  defMet: boolean;
  mresMet: boolean;
  defGap: number;
  mresGap: number;
}
