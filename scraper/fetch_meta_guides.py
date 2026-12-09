#!/usr/bin/env python3
"""Fetch & parse the latest Fiend Hunter (本期魔兽), Mirror Wars PVP (PVP最新阵容),
and Golden Colosseum (黄金竞技场) guides from GameKee into:
  - public/data/fiend_hunter.json
  - public/data/pvp_meta.json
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

# Common Chinese BD2 community nicknames -> canonical character name in characters.json
NICKNAME_MAP: Dict[str, str] = {
    "神ut": "悠丝缇亚",
    "ut妈": "奥利维尔",
    "utm": "奥利维尔",
    "ut": "悠丝缇亚",
    "泳泰": "泰瑞丝",
    "泰瑞斯": "泰瑞丝",
    "泰瑞丝": "泰瑞丝",
    "沙拉": "莎赫拉查德",
    "莎拉": "莎赫拉查德",
    "dj": "贝那卡",
    "贝那卡": "贝那卡",
    "光盾": "格兰希特",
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
    "赛尔": "赛尔",
    "尤里": "尤里",
    "米卡": "米卡埃拉",
    "小公主": "布莱德",
    "克蕾西亚": "克蕾西亚",
    "天守克蕾西亚": "克蕾西亚",
    "露比雅": "露比雅",
    "西利亚": "西利亚",
    "内布利斯": "内布利斯",
    "威廉明娜": "威廉明娜",
    "罗安": "罗安",
    "莱维亚": "莱维亚",
    "斐杰": "斐杰",
    "提尔": "提尔",
}

ELEM_WEAKNESS = {"暗": "光", "光": "暗", "火": "水", "水": "风", "风": "火"}


def polite_get(url: str) -> requests.Response:
    time.sleep(1.05)
    r = requests.get(url, headers=HEADERS, timeout=15)
    r.raise_for_status()
    return r


def norm_img(src: str) -> str:
    if not src:
        return ""
    return ("https:" + src) if src.startswith("//") else src


def extract_block_text_and_images(block: Any) -> Tuple[str, List[str]]:
    texts: List[str] = []
    imgs: List[str] = []

    def walk(n: Any) -> None:
        if isinstance(n, dict):
            if n.get("type") == "image" and n.get("src"):
                imgs.append(norm_img(str(n["src"])))
            if isinstance(n.get("text"), str) and n["text"].strip():
                texts.append(n["text"].strip())
            for v in n.values():
                walk(v)
        elif isinstance(n, list):
            for it in n:
                walk(it)

    walk(block)
    return "\n".join(texts), imgs


def resolve_nickname(raw: str) -> str:
    low = raw.strip().lower()
    if low in NICKNAME_MAP:
        return NICKNAME_MAP[low]
    for k, v in NICKNAME_MAP.items():
        if k == low:
            return v
    return raw.strip()


def parse_pvp_member_targets(text: str, member_names: List[str]) -> List[Dict[str, Any]]:
    """Parse per-member resistance & build targets (e.g., 90双抗, 90物抗, 140物抗, 90魔抗纯血, 专武)
    from the PVP guide's text."""
    # Reverse map canonical -> list of aliases to search in text
    aliases_by_canon: Dict[str, List[str]] = {}
    for nick, canon in NICKNAME_MAP.items():
        aliases_by_canon.setdefault(canon, []).append(nick)

    # Split text into clauses by Chinese/English commas and newlines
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

        # Check clauses mentioning this member (also handles grouped clauses like "屁弓，风盾90双抗")
        matched_clause = ""
        for idx, cl in enumerate(clauses):
            cl_low = cl.lower()
            if any(a in cl_low for a in aliases):
                # If this clause has no numbers/keywords, check next clause (e.g. "屁弓，风盾90双抗")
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
                val = int(m_def.group(1) or m_def.group(2))
                target_def = max(target_def, val)
            m_mres = re.search(r"(\d{2,3})\s*魔抗|魔抗\s*(\d{2,3})", matched_clause)
            if m_mres:
                val = int(m_mres.group(1) or m_mres.group(2))
                target_mres = max(target_mres, val)
            # Generic "泳泰90" without 物/魔 -> 90 def/mres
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

    # Detect element & boss damage type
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
        txt, imgs = extract_block_text_and_images(b)
        if not txt and not imgs:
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

            # Title usually in first 2 lines
            rot_title = " ".join(lines[:2])[:55] if lines else f"{current_category} #{len(rotations)+1}"
            dmg_m = re.search(r"[（(]([\d.]+[eE亿]\+?)[）)]", full_text)
            est_dmg = dmg_m.group(1) if dmg_m else ""

            # Extract mentioned characters (canonicalized, deduplicated)
            mentioned: List[str] = []
            low_full = full_text.lower()
            for nick, canon in NICKNAME_MAP.items():
                if len(nick) >= 2 and nick in low_full and canon not in mentioned:
                    mentioned.append(canon)
            if not mentioned:
                mentioned = ["悠丝缇亚", "海伦娜", "泰瑞丝", "黛安娜"]

            # Build per-member gear targets: 1st carry = DPS, others = boss resistance (90% DEF or 90% MRES)
            members = []
            for m_i, cname in enumerate(mentioned[:10]):
                is_carry = m_i == 0 or cname in ("悠丝缇亚", "斐杰", "内布利斯", "罗安", "提尔", "威廉明娜")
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
        txt, imgs = extract_block_text_and_images(b)
        if btype in ("header4", "header3"):
            clean_h = txt.replace("\ufeff", "").strip()
            if "低保" in clean_h:
                break  # Keep the latest main meta section clean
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

            # Extract member names from lines ending with ':' or '：' (e.g. "泰瑞丝：", "UT妈：")
            member_raw: List[str] = []
            for ln in lines:
                m_mem = re.match(r"^([^\s：:]{1,10})[：:]$", ln)
                if m_mem:
                    nm = m_mem.group(1)
                    if nm not in ("配置", "注意", "备注", "装备", "抗性"):
                        member_raw.append(nm)

            # Fallback if no colon lines found
            if len(member_raw) < 3:
                low_t = full_text.lower()
                for nick in ("泰瑞丝", "泳泰", "沙拉", "莎拉", "dj", "光盾", "风盾", "ut妈", "utm", "屁弓", "杰尼斯", "猫盾", "鲁", "魅魔", "章鱼", "爱丽洁", "黎维塔", "暗弓", "海伦娜", "戴安娜", "赛尔", "洛琪希"):
                    if nick in low_t and len(member_raw) < 5:
                        canon = resolve_nickname(nick)
                        if all(resolve_nickname(x) != canon for x in member_raw):
                            member_raw.append(nick)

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
                    "images": imgs,
                }
            )

    # Fetch Golden Colosseum guide summary & images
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
        t, im = extract_block_text_and_images(b)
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
    # Dynamically discover latest 本期魔兽 content_id from GameKee entry tree
    entries = polite_get("https://www.gamekee.com/v1/wiki/entry").json()["data"]["entry_list"]
    fh_id = 733349
    for top in entries:
        for sub in top.get("child") or []:
            for leaf in sub.get("child") or []:
                name = leaf.get("name") or ""
                if "本期魔兽" in name and leaf.get("content_id"):
                    fh_id = int(leaf["content_id"])
                    break

    print(f"[MetaGuides] Fetching latest Fiend Hunter (id={fh_id})...")
    fh_data = fetch_fiend_hunter(fh_id)
    (OUT_DIR / "fiend_hunter.json").write_text(
        json.dumps(fh_data, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"  -> {fh_data['title']} | rotations={len(fh_data['rotations'])} | extraCodes={len(fh_data['extraCodes'])}")

    print("[MetaGuides] Fetching latest Mirror Wars PVP & Golden Colosseum...")
    pvp_data = fetch_pvp_and_colosseum()
    (OUT_DIR / "pvp_meta.json").write_text(
        json.dumps(pvp_data, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"  -> PVP teams={len(pvp_data['teams'])} (攻={sum(1 for t in pvp_data['teams'] if t['side']=='进攻')}, 守={sum(1 for t in pvp_data['teams'] if t['side']=='防守')})")


if __name__ == "__main__":
    main()
