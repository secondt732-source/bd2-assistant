#!/usr/bin/env python3
"""Phase 1 Verification Script:
Verify structured data extraction from:
1. GameKee (gamekee.com/zsca2) via public API + CDN JSON (API-first route)
   - 3 sample characters: 海伦娜 (593630), 黛安娜 (603227), 斐杰 (727096)
   - Gear Guide: 装备指南 基础篇 (613945)
2. browndust2.wiki (static HTML):
   - Team Building Guide (/zh/guides/team-building/)
   - PvE Tier List (/zh/tier-list/pve/)
   - PvP Tier List (/zh/tier-list/pvp/)
"""

import json
import re
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import requests
from lxml import html as lxml_html

GAMEKEE_API_HEADERS = {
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

WIKI_HEADERS = {
    "User-Agent": GAMEKEE_API_HEADERS["User-Agent"],
    "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
}

REQUEST_INTERVAL = 1.1
TIMEOUT = 15


def polite_get(url: str, headers: Dict[str, str]) -> requests.Response:
    time.sleep(REQUEST_INTERVAL)
    resp = requests.get(url, headers=headers, timeout=TIMEOUT)
    resp.raise_for_status()
    return resp


def _zh(val: Any) -> str:
    if isinstance(val, dict):
        return (val.get("zh-cn") or val.get("zh-hk") or "").strip()
    if isinstance(val, str):
        return val.strip()
    return ""


def _parse_int(val: Any) -> Optional[int]:
    if val is None:
        return None
    m = re.search(r"-?\d+", str(val))
    return int(m.group(0)) if m else None


def parse_gamekee_character(content_id: int) -> Dict[str, Any]:
    meta_resp = polite_get(
        f"https://www.gamekee.com/v1/content/detail/{content_id}",
        GAMEKEE_API_HEADERS,
    )
    meta = meta_resp.json()["data"]
    updated_at = meta.get("updated_at")
    data_date = (
        datetime.fromtimestamp(updated_at, tz=timezone.utc).strftime("%Y-%m-%d")
        if updated_at
        else None
    )
    source_url = f"https://www.gamekee.com/zsca2/{content_id}.html"

    # 1. Fetch content_cdn (baseData + styleData)
    content_cdn = meta.get("content_cdn")
    if not content_cdn:
        raise ValueError(f"Missing content_cdn for {content_id}")
    c_raw = polite_get("https:" + content_cdn, GAMEKEE_API_HEADERS).json()
    inner = json.loads(c_raw["content"])

    # Parse baseData
    base_rows = inner.get("baseData") or []
    base_kv: Dict[str, List[str]] = {}
    for row in base_rows:
        if not row:
            continue
        k = str(row[0].get("value", "")).strip()
        if k:
            base_kv[k] = [str(cell.get("value", "")).strip() for cell in row[1:]]

    char_name = (base_kv.get("角色名称") or [meta.get("title", "")])[0]
    rarity = (base_kv.get("星级") or [""])[0]
    element = (base_kv.get("元素属性") or [""])[0]
    atk_type = (base_kv.get("攻击属性") or [""])[0]
    role = (base_kv.get("角色定位") or [""])[0]
    ex_weapon = {
        "name": (base_kv.get("装备名称") or [""])[0],
        "slot": (base_kv.get("穿戴位置") or [""])[0],
        "exclusive_stat": (base_kv.get("专用能力") or [""])[0],
        "base_stat_1": (base_kv.get("基本能力1") or [""])[0],
        "base_stat_2": (base_kv.get("基本能力2") or [""])[0],
    }

    # 2. Fetch eq_cdn (ratings + advice + battleData formations)
    eq_styles: Dict[str, Any] = {}
    if meta.get("content_tj_eq_cdn"):
        eq_raw = polite_get(
            "https:" + meta["content_tj_eq_cdn"], GAMEKEE_API_HEADERS
        ).json()
        eq_styles = json.loads(eq_raw.get("content") or "{}")

    # 3. Parse each costume in styleData
    costumes: List[Dict[str, Any]] = []
    formations: List[Dict[str, Any]] = []
    for idx, st in enumerate(inner.get("styleData") or []):
        rows = st.get("data") or []
        row_map: Dict[str, List[str]] = {}
        for r in rows:
            if not r:
                continue
            k = str(r[0].get("value", "")).strip()
            if k:
                row_map[k] = [str(c.get("value", "")).strip() for c in r[1:]]

        costume_name = (row_map.get("服装名称") or [""])[0]
        skill_name = (row_map.get("技能名称") or [""])[0]

        # Extract SP/CD across +0..+5 and 满破满潜力
        sp_table: Dict[str, Dict[str, Any]] = {}
        for lv in ("+0", "+1", "+2", "+3", "+4", "+5", "满破满潜力"):
            vals = row_map.get(lv)
            if vals and len(vals) >= 4:
                sp_table[lv] = {
                    "sp": _parse_int(vals[1]),
                    "cd": _parse_int(vals[2]),
                    "desc": vals[3],
                    "sp_recover": _parse_int(vals[4]) if len(vals) > 4 else 0,
                }

        # Determine breakthrough SP reduction point
        sp_reduce_dup = None
        base_sp = sp_table.get("+0", {}).get("sp")
        for lv in ("+1", "+2", "+3", "+4", "+5"):
            lv_sp = sp_table.get(lv, {}).get("sp")
            if base_sp is not None and lv_sp is not None and lv_sp < base_sp:
                sp_reduce_dup = lv
                break

        # Potentials
        potentials = []
        for pkey in ("潜力1", "潜力2", "潜力3"):
            pvals = row_map.get(pkey)
            if pvals and pvals[0]:
                potentials.append(pvals[0])

        # Ratings & formations from eq_cdn style{idx+1}
        eq_st = eq_styles.get(f"style{idx + 1}") or {}
        ratings = {
            "overall": _zh(eq_st.get("level")),
            "story_tower": _zh(eq_st.get("gjlValue")),
            "boss": _zh(eq_st.get("fylValue")),
            "last_night": _zh(eq_st.get("mflValue")),
            "pvp": _zh(eq_st.get("pvpValue")),
        }

        costumes.append(
            {
                "character": char_name,
                "costume": costume_name,
                "rarity": rarity,
                "element": element,
                "attack_type": atk_type,
                "role": role,
                "skill_name": skill_name,
                "sp_base": base_sp,
                "cd_base": sp_table.get("+0", {}).get("cd"),
                "sp_max_pot": sp_table.get("满破满潜力", {}).get("sp"),
                "sp_reduce_dup": sp_reduce_dup,
                "potentials": potentials,
                "ratings": ratings,
                "pull_advice": f"{_zh(eq_st.get('must_take'))} | {_zh(eq_st.get('must_take_value'))}",
                "source_url": source_url,
                "data_date": data_date,
            }
        )

        # Extract structured formations from battleData
        for f_idx, f_item in enumerate(eq_st.get("battleData") or []):
            team = f_item.get("ourTeamData") or []
            des = _zh(f_item.get("des"))
            if not team:
                continue
            members = []
            for m in team:
                cskin = m.get("currentSkin") or {}
                cstr = m.get("currentStrengthen") or {}
                members.append(
                    {
                        "character": m.get("name"),
                        "costume": cskin.get("name"),
                        "sp": _parse_int(cstr.get("sp")),
                        "sp_recover": _parse_int(cstr.get("sp_recover")),
                        "cd": _parse_int(cstr.get("cd")),
                        "strengthen": cstr.get("name"),
                    }
                )
            formations.append(
                {
                    "from_costume": f"{char_name}({costume_name})",
                    "note": des,
                    "member_count": len(members),
                    "members": members,
                    "total_sp_cost": sum(
                        (m["sp"] or 0) for m in members
                    ),
                    "source_url": source_url,
                    "data_date": data_date,
                }
            )

    return {
        "character": char_name,
        "content_id": content_id,
        "raw_json_chars": len(json.dumps(inner, ensure_ascii=False)),
        "ex_weapon": ex_weapon,
        "costumes": costumes,
        "formations": formations,
    }


def verify_gamekee_gear_guide(content_id: int = 613945) -> Dict[str, Any]:
    meta = polite_get(
        f"https://www.gamekee.com/v1/content/detail/{content_id}",
        GAMEKEE_API_HEADERS,
    ).json()["data"]
    c_raw = polite_get("https:" + meta["content_cdn"], GAMEKEE_API_HEADERS).json()
    raw_content = c_raw.get("content", "")
    # Extract plain text from slate JSON blocks
    texts: List[str] = []

    def walk(node: Any) -> None:
        if isinstance(node, dict):
            if "text" in node and isinstance(node["text"], str):
                texts.append(node["text"])
            for v in node.values():
                walk(v)
        elif isinstance(node, list):
            for it in node:
                walk(it)

    try:
        walk(json.loads(raw_content))
    except Exception:
        texts.append(str(raw_content))
    full_text = " ".join(t.strip() for t in texts if t.strip())
    return {
        "title": meta.get("title"),
        "source_url": f"https://www.gamekee.com/zsca2/{content_id}.html",
        "text_chars": len(full_text),
        "preview": full_text[:200],
    }


def verify_browndust2_wiki() -> List[Dict[str, Any]]:
    pages = [
        ("编队指南", "https://www.browndust2.wiki/zh/guides/team-building/"),
        ("PvE 阶级表", "https://www.browndust2.wiki/zh/tier-list/pve/"),
        ("PvP 阶级表", "https://www.browndust2.wiki/zh/tier-list/pvp/"),
    ]
    results = []
    for label, url in pages:
        resp = polite_get(url, WIKI_HEADERS)
        resp.encoding = "utf-8"
        doc = lxml_html.fromstring(resp.text)
        # Remove scripts/styles for clean text count
        for bad in doc.xpath("//script|//style"):
            bad.drop_tree()
        text = " ".join(doc.text_content().split())
        h1 = " ".join(doc.xpath("//h1//text()")).strip()
        results.append(
            {
                "label": label,
                "url": url,
                "h1": h1,
                "text_chars": len(text),
                "preview": text[:160],
            }
        )
    return results


if __name__ == "__main__":
    print("=== [1] GameKee 角色图鉴样本实测 (API 路线) ===")
    for cid in (593630, 603227, 727096):
        res = parse_gamekee_character(cid)
        print(
            f"\n▶ {res['character']} (id={cid}) | 原始JSON字数={res['raw_json_chars']} | "
            f"服装数={len(res['costumes'])} | 推荐阵容数={len(res['formations'])}"
        )
        print(f"  专武: {res['ex_weapon']['name']} ({res['ex_weapon']['slot']}) | {res['ex_weapon']['exclusive_stat']}")
        for c in res["costumes"]:
            print(
                f"  - 服装【{c['costume']}】技能:{c['skill_name']} | "
                f"SP:+0={c['sp_base']} 满潜={c['sp_max_pot']} 减费破度={c['sp_reduce_dup']} CD={c['cd_base']} | "
                f"评级:{c['ratings']} | 抽取:{c['pull_advice']}"
            )
        for f in res["formations"][:2]:
            names = " -> ".join(
                f"{m['character']}({m['costume']}, SP={m['sp']})" for m in f["members"]
            )
            print(f"  ★ 阵容({f['from_costume']}): [{names}] | 总SP={f['total_sp_cost']} | 备注:{f['note']}")

    print("\n=== [2] GameKee 装备指南实测 ===")
    gear_res = verify_gamekee_gear_guide(613945)
    print(f"▶ {gear_res['title']} | 正文字数={gear_res['text_chars']} | 摘录: {gear_res['preview']}")

    print("\n=== [3] browndust2.wiki 静态站实测 ===")
    for w in verify_browndust2_wiki():
        print(f"▶ {w['label']} ({w['h1']}) | 正文字数={w['text_chars']} | 摘录: {w['preview']}")
