#!/usr/bin/env python3
"""v3 Meta Guide Scraper:
Fetches & structures:
  1. Latest Fiend Hunter (本期魔兽) + all embedded `battle-array` turn-by-turn flows
     via /v1/userBattleTemp/detail?id=<tempId> (R1..R9, 3x4 grid, 1..5 action order, costume switches)
     -> public/data/fiend_hunter.json
  2. Latest Mirror Wars PVP (PVP最新阵容, 攻/守) + embedded `battle-array` 3x4 grids & turn orders
     + Golden Colosseum (黄金竞技场)
     -> public/data/pvp_meta.json
"""

import json
import re
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import requests

ROOT_DIR = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT_DIR / "public" / "data"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "application/json, text/plain, */*",
    "Origin": "https://www.gamekee.com",
    "Referer": "https://www.gamekee.com/",
    "game-alias": "zsca2",
    "game-id": "50118",
}

# Accurate BD2 nickname -> canonical character name (神圣悠丝缇亚 != 悠丝缇亚!)
NICKNAME_MAP: Dict[str, str] = {
    "神圣悠丝缇亚": "神圣悠丝缇亚",
    "神ut": "神圣悠丝缇亚",
    "ut妈": "奥利维尔",
    "utm": "奥利维尔",
    "奥利维尔": "奥利维尔",
    "ut": "悠丝缇亚",
    "悠丝缇亚": "悠丝缇亚",
    "泳泰": "泰瑞丝",
    "泰瑞斯": "泰瑞丝",
    "泰瑞丝": "泰瑞丝",
    "沙拉": "莎赫拉查德",
    "莎拉": "莎赫拉查德",
    "莎赫拉查德": "莎赫拉查德",
    "dj": "贝那卡",
    "贝那卡": "贝那卡",
    "光盾": "格兰希特",
    "格兰希特": "格兰希特",
    "风盾": "莱克莉丝",
    "莱克莉丝": "莱克莉丝",
    "屁弓": "杰尼斯",
    "杰尼斯": "杰尼斯",
    "猫盾": "鲁",
    "小红帽": "鲁",
    "鲁": "鲁",
    "章鱼": "马莫尼勒",
    "马莫尼勒": "马莫尼勒",
    "魅魔": "伊柯利普斯",
    "伊柯利普斯": "伊柯利普斯",
    "爱丽杰": "爱丽洁",
    "爱丽捷": "爱丽洁",
    "爱丽洁": "爱丽洁",
    "洛琪希": "洛琪希",
    "黎伟塔": "黎维塔",
    "黎维塔": "黎维塔",
    "暗弓": "艾瑞克",
    "艾瑞克": "艾瑞克",
    "海伦娜": "海伦娜",
    "戴安娜": "黛安娜",
    "黛安娜": "黛安娜",
    "芮彼": "芮彼泰雅",
    "芮彼泰雅": "芮彼泰雅",
    "赛尔": "赛尔",
    "尤里": "尤里",
    "米卡": "米卡埃拉",
    "米卡埃拉": "米卡埃拉",
    "小公主": "布莱德",
    "布莱德": "布莱德",
    "天守克蕾西亚": "克蕾西亚",
    "克蕾西亚": "克蕾西亚",
    "露比雅": "露比雅",
    "西利亚": "西利亚",
    "内布利斯": "内布利斯",
    "威廉明娜": "威廉明娜",
    "索妮亚": "索妮亚",
    "罗安": "罗安",
    "莱维亚": "莱维亚",
    "斐杰": "斐杰",
    "提尔": "提尔",
    "阿里内斯": "阿里内斯",
    "帕莱特": "帕莱特",
}

ELEM_WEAKNESS = {"暗": "光", "光": "暗", "火": "水", "水": "风", "风": "火"}
CARRY_NAMES = {
    "神圣悠丝缇亚",
    "悠丝缇亚",
    "奥利维尔",
    "斐杰",
    "内布利斯",
    "罗安",
    "提尔",
    "威廉明娜",
    "尤里",
    "米卡埃拉",
    "布莱德",
    "马莫尼勒",
    "露比雅",
}


def polite_get(url: str) -> requests.Response:
    time.sleep(0.9)
    r = requests.get(url, headers=HEADERS, timeout=15)
    r.raise_for_status()
    return r


def norm_img(src: str) -> str:
    if not src:
        return ""
    s = str(src).strip()
    return ("https:" + s) if s.startswith("//") else s


def extract_block_parts(block: Any) -> Tuple[str, List[str], List[str]]:
    """Extract (text, image_urls, battle_array_temp_ids) from a GameKee Slate block."""
    texts: List[str] = []
    imgs: List[str] = []
    temp_ids: List[str] = []

    def walk(n: Any) -> None:
        if isinstance(n, dict):
            ntype = n.get("type")
            if ntype == "image" and n.get("src"):
                imgs.append(norm_img(n["src"]))
            elif ntype == "battle-array":
                tid = (n.get("data") or {}).get("tempId")
                if tid:
                    temp_ids.append(str(tid))
            if isinstance(n.get("text"), str) and n["text"].strip():
                texts.append(n["text"].strip())
            for v in n.values():
                walk(v)
        elif isinstance(n, list):
            for it in n:
                walk(it)

    walk(block)
    return "\n".join(texts), imgs, list(dict.fromkeys(temp_ids))


def fetch_battle_temp(temp_id: str) -> Optional[Dict[str, Any]]:
    """Fetch structured turn-by-turn 3x4 grid & action order from /v1/userBattleTemp/detail."""
    try:
        resp = polite_get(f"https://www.gamekee.com/v1/userBattleTemp/detail?id={temp_id}").json()
        data = resp.get("data")
        if not data or not data.get("content"):
            return None
        content = json.loads(data["content"])
        sp_setting = content.get("spSetting") or {"total": 0, "roundAdd": 0}
        raw_rounds = content.get("roundInfos") or []

        rounds: List[Dict[str, Any]] = []
        unique_chars: Dict[str, List[str]] = {}  # charName -> [costumeNames]

        for r_idx, rd in enumerate(raw_rounds):
            grid_cells: List[Optional[Dict[str, Any]]] = []
            for pos, cell in enumerate(rd.get("ourPositionData") or []):
                if isinstance(cell, dict) and cell.get("name"):
                    cname = str(cell.get("name")).strip()
                    cskin = cell.get("currentSkin") or {}
                    skin_name = str(cskin.get("name") or "").strip()
                    cstr = cell.get("currentStrengthen") or {}
                    sp_val = cstr.get("sp")
                    sp_int = int(re.search(r"-?\d+", str(sp_val)).group(0)) if sp_val is not None and re.search(r"-?\d+", str(sp_val)) else None
                    icon = norm_img(cskin.get("icon") or cell.get("icon_1") or cell.get("icon") or "")
                    grid_cells.append(
                        {
                            "pos": pos,
                            "characterName": cname,
                            "costumeName": skin_name,
                            "icon": icon,
                            "actionType": cell.get("actionType") or "skills",
                            "sp": sp_int,
                        }
                    )
                    if cname not in unique_chars:
                        unique_chars[cname] = []
                    if skin_name and skin_name not in unique_chars[cname]:
                        unique_chars[cname].append(skin_name)
                else:
                    grid_cells.append(None)

            # Pad grid to 12 cells (3 rows x 4 cols)
            while len(grid_cells) < 12:
                grid_cells.append(None)

            action_order: List[Dict[str, Any]] = []
            for s_idx, item in enumerate(rd.get("ourSortData") or []):
                if not isinstance(item, dict) or not item.get("name"):
                    continue
                cname = str(item.get("name")).strip()
                cskin = item.get("currentSkin") or {}
                skin_name = str(cskin.get("name") or "").strip()
                cstr = item.get("currentStrengthen") or {}
                sp_val = cstr.get("sp")
                sp_int = int(re.search(r"-?\d+", str(sp_val)).group(0)) if sp_val is not None and re.search(r"-?\d+", str(sp_val)) else None
                icon = norm_img(cskin.get("icon") or item.get("icon_1") or item.get("icon") or "")
                action_order.append(
                    {
                        "order": s_idx + 1,
                        "characterName": cname,
                        "costumeName": skin_name,
                        "icon": icon,
                        "actionType": item.get("actionType") or "skills",
                        "sp": sp_int,
                    }
                )
                if cname not in unique_chars:
                    unique_chars[cname] = []
                if skin_name and skin_name not in unique_chars[cname]:
                    unique_chars[cname].append(skin_name)

            rounds.append(
                {
                    "roundIndex": r_idx + 1,
                    "turnLabel": f"T{r_idx * 2 + 1}",
                    "extraAdd": rd.get("extraAdd") or 0,
                    "grid": grid_cells[:12],
                    "actionOrder": action_order,
                }
            )

        return {
            "tempId": str(temp_id),
            "spSetting": sp_setting,
            "remark": content.get("remark") or "",
            "roundCount": len(rounds),
            "rounds": rounds,
            "requiredCostumes": [
                {"characterName": k, "costumes": v} for k, v in unique_chars.items()
            ],
        }
    except Exception as exc:
        print(f"  [WARN] fetch_battle_temp({temp_id}) failed: {exc}")
        return None


def resolve_nickname(raw: str) -> str:
    low = raw.strip().lower()
    if low in NICKNAME_MAP:
        return NICKNAME_MAP[low]
    return raw.strip()


def parse_pvp_member_targets(text: str, member_names: List[str]) -> List[Dict[str, Any]]:
    aliases_by_canon: Dict[str, List[str]] = {}
    for nick, canon in NICKNAME_MAP.items():
        aliases_by_canon.setdefault(canon, []).append(nick)

    clauses = re.split(r"[，,。\n；;]+", text)
    members: List[Dict[str, Any]] = []

    for raw_name in member_names:
        canon = resolve_nickname(raw_name)
        aliases = list(dict.fromkeys([raw_name.lower(), canon.lower()] + aliases_by_canon.get(canon, [])))

        target_def = 0
        target_mres = 0
        prefer_hp = False
        prefer_dps = False
        prefer_ex = False
        req_note = ""

        matched_clause = ""
        for idx, cl in enumerate(clauses):
            cl_low = cl.lower()
            if any(a in cl_low for a in aliases):
                combined = cl
                if not re.search(r"(90|105|120|140|双抗|物抗|魔抗|纯血|输出|爆伤|专武)", cl) and idx + 1 < len(clauses):
                    combined = cl + "，" + clauses[idx + 1]
                matched_clause = combined
                break

        if matched_clause:
            req_note = matched_clause.strip()
            if "双90" in matched_clause or "90双抗" in matched_clause or "全部双90" in matched_clause:
                target_def = max(target_def, 90)
                target_mres = max(target_mres, 90)
            m_def = re.search(r"(\d{2,3})\s*物抗|物抗\s*(\d{2,3})", matched_clause)
            if m_def:
                target_def = max(target_def, int(m_def.group(1) or m_def.group(2)))
            m_mres = re.search(r"(\d{2,3})\s*魔抗|魔抗\s*(\d{2,3})", matched_clause)
            if m_mres:
                target_mres = max(target_mres, int(m_mres.group(1) or m_mres.group(2)))
            if target_def == 0 and target_mres == 0 and re.search(r"90", matched_clause):
                target_def = 90
            if "纯血" in matched_clause or "血" in matched_clause:
                prefer_hp = True
            if any(k in matched_clause for k in ("输出", "爆伤", "攻击", "魔法", "700")):
                prefer_dps = True
            if "专武" in matched_clause:
                prefer_ex = True

        members.append(
            {
                "displayName": raw_name,
                "characterName": canon,
                "targetDef": target_def,
                "targetMres": target_mres,
                "preferHp": prefer_hp,
                "preferDps": prefer_dps,
                "preferExWeapon": prefer_ex,
                "requirementNote": req_note,
            }
        )
    return members


def fetch_fiend_hunter(content_id: int) -> Dict[str, Any]:
    meta = polite_get(f"https://www.gamekee.com/v1/content/detail/{content_id}").json()["data"]
    updated_at = meta.get("updated_at")
    data_date = (
        datetime.fromtimestamp(updated_at, tz=timezone.utc).strftime("%Y-%m-%d")
        if updated_at
        else ""
    )
    title = meta.get("title") or "本期魔兽"
    blocks = json.loads(polite_get("https:" + meta["content_cdn"]).json()["content"])

    m_elem = re.search(r"[（(]([水火风光暗])[）)]", title)
    boss_element = m_elem.group(1) if m_elem else "未知"
    weakness_element = ELEM_WEAKNESS.get(boss_element, "未知")

    intro_lines: List[str] = []
    rotations: List[Dict[str, Any]] = []
    extra_codes: List[Dict[str, str]] = []
    current_category = "标准轴"
    boss_dmg_type = "物理"
    low_bar = ""
    despair_bar = ""

    for idx, b in enumerate(blocks):
        btype = b.get("type")
        txt, imgs, temp_ids = extract_block_parts(b)
        if not txt and not imgs and not temp_ids:
            continue

        if btype in ("header3", "header4", "header2"):
            clean_h = txt.replace("\ufeff", "").strip()
            if clean_h:
                current_category = clean_h
            continue

        if idx < 13 and btype in ("highlight-block", "paragraph"):
            intro_lines.append(txt.replace("\n", " "))
            if "魔法伤害" in txt:
                boss_dmg_type = "魔法"
            elif "物理伤害" in txt:
                boss_dmg_type = "物理"
            m_low = re.search(r"低保[^0-9]*([\d.]+[eE亿])", txt)
            if m_low:
                low_bar = m_low.group(1)
            m_des = re.search(r"绝望[^0-9]*([\d.]+[eE亿])", txt)
            if m_des:
                despair_bar = m_des.group(1)
            continue

        if btype == "flod":
            for ln in txt.splitlines():
                m_code = re.search(r"\b(FH[A-Z0-9]{6,12})\b", ln)
                if m_code:
                    extra_codes.append({"code": m_code.group(1), "desc": ln.replace(m_code.group(1), "").strip()})
            continue

        if btype == "grid":
            lines = [ln.strip() for ln in txt.splitlines() if ln.strip()]
            full_text = "\n".join(lines)
            code_m = re.search(r"\b(FH[A-Z0-9]{6,12})\b", full_text)
            battle_code = code_m.group(1) if code_m else ""

            rot_title = " ".join(lines[:2])[:58] if lines else f"{current_category} #{len(rotations)+1}"
            dmg_m = re.search(r"[（(]([\d.]+[eE亿]\+?)[）)]", full_text)
            est_dmg = dmg_m.group(1) if dmg_m else ""

            # Fetch real turn-by-turn battle-array flows!
            battle_flows: List[Dict[str, Any]] = []
            for tid in temp_ids:
                bt = fetch_battle_temp(tid)
                if bt:
                    battle_flows.append(bt)

            # Build exact member list from real battle_flows first, then supplement from text
            member_names: List[str] = []
            for bf in battle_flows:
                for rc in bf.get("requiredCostumes") or []:
                    cn = rc["characterName"]
                    if cn not in member_names:
                        member_names.append(cn)
            low_full = full_text.lower()
            for nick in ("神ut", "海伦娜", "泰瑞丝", "黛安娜", "黎维塔", "芮彼", "赛尔", "克蕾西亚", "布莱德", "尤里", "米卡", "威廉明娜"):
                if nick in low_full:
                    cn = NICKNAME_MAP[nick]
                    if cn not in member_names:
                        member_names.append(cn)

            members = []
            for cname in member_names[:10]:
                is_carry = cname in CARRY_NAMES
                members.append(
                    {
                        "characterName": cname,
                        "role": "主C输出" if is_carry else "辅助/抗伤",
                        "targetDef": 0 if is_carry else (90 if boss_dmg_type == "物理" else 0),
                        "targetMres": 0 if is_carry else (90 if boss_dmg_type == "魔法" else 0),
                        "preferDps": is_carry,
                        "preferHp": not is_carry,
                    }
                )

            rotations.append(
                {
                    "id": f"fh_{content_id}_{idx}",
                    "category": current_category,
                    "title": rot_title,
                    "estimatedDamage": est_dmg,
                    "battleCode": battle_code,
                    "configText": full_text,
                    "members": members,
                    "battleFlows": battle_flows,
                    "images": imgs,
                }
            )

    return {
        "contentId": content_id,
        "title": title,
        "bossElement": boss_element,
        "weaknessElement": weakness_element,
        "bossDamageType": boss_dmg_type,
        "lowBarDamage": low_bar or "1.7e",
        "despairDamage": despair_bar or "20.7e",
        "intro": "\n".join(intro_lines),
        "rotations": rotations,
        "extraCodes": extra_codes,
        "sourceUrl": f"https://www.gamekee.com/zsca2/{content_id}.html",
        "dataDate": data_date,
    }


def fetch_pvp_and_colosseum(pvp_id: int = 618249, tier_id: int = 673845, colosseum_id: int = 684719) -> Dict[str, Any]:
    meta = polite_get(f"https://www.gamekee.com/v1/content/detail/{pvp_id}").json()["data"]
    updated_at = meta.get("updated_at")
    pvp_date = (
        datetime.fromtimestamp(updated_at, tz=timezone.utc).strftime("%Y-%m-%d")
        if updated_at
        else ""
    )
    blocks = json.loads(polite_get("https:" + meta["content_cdn"]).json()["content"])

    pvp_teams: List[Dict[str, Any]] = []
    section_title = "新版本PVP推荐阵容"

    for idx, b in enumerate(blocks):
        btype = b.get("type")
        txt, imgs, temp_ids = extract_block_parts(b)
        if btype in ("header4", "header3"):
            clean_h = txt.replace("\ufeff", "").strip()
            if "低保" in clean_h:
                break
            if clean_h:
                section_title = clean_h
            continue

        if btype == "grid" and idx >= 8:
            lines = [ln.strip() for ln in txt.splitlines() if ln.strip()]
            if not lines:
                continue
            full_text = "\n".join(lines)
            team_title = " ".join(lines[:2])[:50]
            side = "防守" if "（防守）" in full_text or "(防守)" in full_text or "防守队" in team_title else "进攻"

            win_m = re.search(r"([^\n]*(?:胜率|宗师|大师)[^\n]*)", full_text)
            winrate = win_m.group(1).strip()[:60] if win_m else ""

            pre_m = re.search(r"([^\n]*先发[^\n]*)", full_text)
            preemptive = pre_m.group(1).strip()[:80] if pre_m else ""

            # Fetch real 3x4 battle-array if embedded
            battle_flow = fetch_battle_temp(temp_ids[0]) if temp_ids else None

            member_raw: List[str] = []
            if battle_flow and battle_flow.get("rounds"):
                r0 = battle_flow["rounds"][0]
                for act in r0.get("actionOrder") or []:
                    if act["characterName"] not in member_raw:
                        member_raw.append(act["characterName"])

            if len(member_raw) < 3:
                for ln in lines:
                    m_mem = re.match(r"^([^\s：:]{1,10})[：:]$", ln)
                    if m_mem:
                        nm = m_mem.group(1)
                        if nm not in ("配置", "注意", "备注", "装备", "抗性") and nm not in member_raw:
                            member_raw.append(nm)

            members = parse_pvp_member_targets(full_text, member_raw[:5])

            pvp_teams.append(
                {
                    "id": f"pvp_{pvp_id}_{idx}",
                    "title": team_title,
                    "side": side,
                    "initialSp": 6 if side == "防守" else 5,
                    "winrate": winrate,
                    "preemptive": preemptive,
                    "note": full_text,
                    "members": members,
                    "battleFlow": battle_flow,
                    "images": imgs,
                }
            )

    # Golden Colosseum
    col_meta = polite_get(f"https://www.gamekee.com/v1/content/detail/{colosseum_id}").json()["data"]
    col_date = (
        datetime.fromtimestamp(col_meta.get("updated_at"), tz=timezone.utc).strftime("%Y-%m-%d")
        if col_meta.get("updated_at")
        else ""
    )
    col_blocks = json.loads(polite_get("https:" + col_meta["content_cdn"]).json()["content"])
    col_texts: List[str] = []
    col_imgs: List[str] = []
    for b in col_blocks:
        t, im, _ = extract_block_parts(b)
        if t:
            col_texts.append(t)
        col_imgs.extend(im)

    return {
        "sectionTitle": section_title,
        "pvpSourceUrl": f"https://www.gamekee.com/zsca2/{pvp_id}.html",
        "pvpTierUrl": f"https://www.gamekee.com/zsca2/{tier_id}.html",
        "pvpDate": pvp_date,
        "teams": pvp_teams,
        "colosseum": {
            "title": col_meta.get("title") or "黄金竞技场攻略",
            "sourceUrl": f"https://www.gamekee.com/zsca2/{colosseum_id}.html",
            "dataDate": col_date,
            "summary": "\n".join(col_texts)[:3500],
            "images": col_imgs[:10],
        },
    }


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    entries = polite_get("https://www.gamekee.com/v1/wiki/entry").json()["data"]["entry_list"]
    fh_id = 733349
    for top in entries:
        for sub in top.get("child") or []:
            for leaf in sub.get("child") or []:
                name = leaf.get("name") or ""
                if "本期魔兽" in name and leaf.get("content_id"):
                    fh_id = int(leaf["content_id"])
                    break

    print(f"[MetaGuides v3] Fetching latest Fiend Hunter (id={fh_id}) + battle-array flows...")
    fh_data = fetch_fiend_hunter(fh_id)
    (OUT_DIR / "fiend_hunter.json").write_text(
        json.dumps(fh_data, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    total_rounds = sum(
        sum(bf["roundCount"] for bf in r.get("battleFlows", []))
        for r in fh_data["rotations"]
    )
    print(f"  -> {fh_data['title']} | rotations={len(fh_data['rotations'])} | total_battle_rounds={total_rounds}")

    print("[MetaGuides v3] Fetching latest Mirror Wars PVP + 3x4 battle-array grids...")
    pvp_data = fetch_pvp_and_colosseum()
    (OUT_DIR / "pvp_meta.json").write_text(
        json.dumps(pvp_data, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    with_grid = sum(1 for t in pvp_data["teams"] if t.get("battleFlow"))
    print(f"  -> PVP teams={len(pvp_data['teams'])} | with_3x4_grid={with_grid}")


if __name__ == "__main__":
    main()
