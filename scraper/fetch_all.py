#!/usr/bin/env python3
"""Full polite scraper for Brown Dust 2 Assistant.
Sources:
  1. GameKee (gamekee.com/zsca2) via public API + CDN JSON (API-first)
     - All characters (5*, 4*, 3*) -> characters.json, costumes.json, formations.json
     - Gear catalog (exclusive weapons, craftable gears, fiend hunt gears) -> gear_catalog.json
     - Gear guides (基础篇 + 进阶篇) -> gear_rules.json
  2. browndust2.wiki (static HTML)
     - Team building guide, PvE tier list, PvP tier list -> gear_rules.json / meta.json

Network etiquette:
  - Normal browser User-Agent
  - Per-host rate limit >= 1.0s
  - 15s timeout, 1 retry on failure; individual failures are logged & skipped without aborting
  - Content hash change detection stored in meta.json
"""

import argparse
import hashlib
import json
import os
import re
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import urlparse

import requests
from lxml import html as lxml_html

ROOT_DIR = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT_DIR / "public" / "data"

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

MIN_HOST_INTERVAL = 1.05
TIMEOUT = 15
_last_host_ts: Dict[str, float] = {}


def polite_get(url: str, headers: Dict[str, str], retries: int = 1) -> requests.Response:
    host = urlparse(url).netloc
    last_err: Optional[Exception] = None
    for attempt in range(retries + 1):
        now = time.monotonic()
        elapsed = now - _last_host_ts.get(host, 0.0)
        if elapsed < MIN_HOST_INTERVAL:
            time.sleep(MIN_HOST_INTERVAL - elapsed)
        _last_host_ts[host] = time.monotonic()
        try:
            resp = requests.get(url, headers=headers, timeout=TIMEOUT)
            resp.raise_for_status()
            return resp
        except Exception as exc:
            last_err = exc
            if attempt < retries:
                time.sleep(1.5)
    raise last_err  # type: ignore[misc]


def sha256_text(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]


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


def _parse_float(val: Any) -> float:
    if val is None:
        return 0.0
    m = re.search(r"-?\d+(?:\.\d+)?", str(val))
    return float(m.group(0)) if m else 0.0


def _norm_img(url: str) -> str:
    if not url:
        return ""
    url = url.strip()
    if url.startswith("//"):
        return "https:" + url
    return url


def infer_mode(note: str, ratings: Dict[str, str]) -> str:
    text = note or ""
    if any(k in text for k in ("PVP", "pvp", "镜中", "防守", "进攻", "盾队", "竞技场")):
        if "防守" in text:
            return "镜中之战防守"
        return "镜中之战进攻"
    if any(k in text for k in ("末日", "20人")):
        return "末日之书"
    if any(k in text for k in ("会战", "公会")):
        return "公会战"
    if any(k in text for k in ("魔兽", "BOSS", "boss", "追踪", "长轴")):
        return "魔物追踪者"
    if any(k in text for k in ("推图", "爬塔", "塔", "主线", "开荒", "故事", "日常")):
        return "故事/推图"
    # Fallback by highest rating
    if ratings.get("boss") in ("T0", "T0.5") and ratings.get("story_tower") not in ("T0", "T0.5"):
        return "魔物追踪者"
    if ratings.get("pvp") in ("T0", "T0.5") and ratings.get("story_tower") not in ("T0", "T0.5"):
        return "镜中之战进攻"
    return "故事/推图"


def infer_role_buckets(skill_desc: str, role: str, attack_type: str) -> List[str]:
    buckets: List[str] = []
    d = skill_desc or ""
    if any(k in d for k in ("攻击力增加", "攻击力提高")) and any(k in d for k in ("我军", "队友", "友军")):
        buckets.append("物攻增益")
    if any(k in d for k in ("魔法力增加", "魔法力提高")) and any(k in d for k in ("我军", "队友", "友军")):
        buckets.append("魔攻增益")
    if any(k in d for k in ("致命率增加", "致命率提高", "暴击率")) and any(k in d for k in ("我军", "队友", "友军")):
        buckets.append("暴率增益")
    if any(k in d for k in ("致命伤害增加", "致命伤害提高", "暴击伤害")) and any(k in d for k in ("我军", "队友", "友军")):
        buckets.append("暴伤增益")
    if any(k in d for k in ("属性伤害", "连携", "伤害增加", "伤害提高")) and any(k in d for k in ("我军", "队友", "友军")):
        buckets.append("通用增伤")
    if any(k in d for k in ("脆弱", "物理脆弱", "魔法脆弱", "受到的", "防御力减少", "魔法抵抗减少")):
        buckets.append("易伤/减防")
    if re.search(r"攻击敌人\s*([4-9]|\d{2,})\s*次", d) or "连携" in d:
        buckets.append("连锁")
    if any(k in d for k in ("恢复", "护盾", "能量防护", "挑衅", "嘲讽", "回避", "免疫")):
        buckets.append("生存/功能")
    if not buckets:
        if "辅助" in role or "坦克" in role:
            buckets.append("生存/功能")
        else:
            buckets.append("魔法输出" if "魔" in attack_type else "物理输出")
    elif any(k in d for k in ("攻击敌人", "造成")) and ("输出" in role or re.search(r"[3-9]\d{2}%", d)):
        buckets.append("魔法输出" if "魔" in attack_type else "物理输出")
    return list(dict.fromkeys(buckets))


def parse_character_page(
    content_id: int, rarity_hint: str
) -> Tuple[Dict[str, Any], List[Dict[str, Any]], List[Dict[str, Any]], str]:
    meta = polite_get(
        f"https://www.gamekee.com/v1/content/detail/{content_id}",
        GAMEKEE_API_HEADERS,
    ).json()["data"]
    updated_at = meta.get("updated_at")
    data_date = (
        datetime.fromtimestamp(updated_at, tz=timezone.utc).strftime("%Y-%m-%d")
        if updated_at
        else datetime.now(timezone.utc).strftime("%Y-%m-%d")
    )
    source_url = f"https://www.gamekee.com/zsca2/{content_id}.html"

    content_cdn = meta.get("content_cdn")
    if not content_cdn:
        raise ValueError(f"Missing content_cdn for {content_id}")
    c_raw = polite_get("https:" + content_cdn, GAMEKEE_API_HEADERS).json()
    raw_content_str = c_raw.get("content") or "{}"
    content_hash = sha256_text(raw_content_str)
    inner = json.loads(raw_content_str)

    base_kv: Dict[str, List[str]] = {}
    for row in inner.get("baseData") or []:
        if not row:
            continue
        k = str(row[0].get("value", "")).strip()
        if k and k not in base_kv:
            base_kv[k] = [str(cell.get("value", "")).strip() for cell in row[1:]]

    char_name = (base_kv.get("角色名称") or [meta.get("title", "")])[0]
    avatar = _norm_img((base_kv.get("角色头像") or [""])[0])
    rarity = (base_kv.get("星级") or [rarity_hint])[0] or rarity_hint
    element = (base_kv.get("元素属性") or [""])[0]
    attack_type = (base_kv.get("攻击属性") or [""])[0]
    target = (base_kv.get("攻击目标") or [""])[0]
    knockback = (base_kv.get("击退") or [""])[0]
    role = (base_kv.get("角色定位") or [""])[0]

    # Base stats (column 2 = 满级, column 3 = 满刻印觉醒)
    def stat_col(key: str, col: int = 2) -> float:
        vals = base_kv.get(key) or []
        if len(vals) > col and vals[col]:
            return _parse_float(vals[col])
        if len(vals) > 1 and vals[1]:
            return _parse_float(vals[1])
        return 0.0

    stats = {
        "hp": stat_col("生命力", 2),
        "atk": stat_col("攻击力", 2),
        "matk": stat_col("魔法力", 2),
        "critRate": stat_col("致命率", 2),
        "critDmg": stat_col("致命伤害", 2),
        "def": stat_col("防御力", 2),
        "mres": stat_col("魔法抵抗", 2),
    }

    ex_weapon = {
        "name": (base_kv.get("装备名称") or [""])[0],
        "icon": _norm_img((base_kv.get("装备图案") or [""])[0]),
        "slot": (base_kv.get("穿戴位置") or [""])[0],
        "exclusiveStat": (base_kv.get("专用能力") or [""])[0],
        "baseStat1": (base_kv.get("基本能力1") or [""])[0],
        "baseStat2": (base_kv.get("基本能力2") or [""])[0],
    }

    eq_styles: Dict[str, Any] = {}
    if meta.get("content_tj_eq_cdn"):
        try:
            eq_raw = polite_get(
                "https:" + meta["content_tj_eq_cdn"], GAMEKEE_API_HEADERS
            ).json()
            eq_styles = json.loads(eq_raw.get("content") or "{}")
        except Exception:
            eq_styles = {}

    char_id = f"char_{content_id}"
    char_obj = {
        "id": char_id,
        "contentId": content_id,
        "name": char_name,
        "avatar": avatar,
        "rarity": rarity,
        "element": element,
        "attackType": attack_type,
        "target": target,
        "knockback": knockback,
        "role": role,
        "stats": stats,
        "exWeapon": ex_weapon,
        "sourceUrl": source_url,
        "dataDate": data_date,
    }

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

        costume_name = (row_map.get("服装名称") or [f"服装{idx + 1}"])[0]
        if not costume_name:
            costume_name = f"服装{idx + 1}"
        costume_icon = _norm_img((row_map.get("服装小人图") or [""])[0])
        if not costume_icon:
            costume_icon = avatar
        skill_name = (row_map.get("技能名称") or [""])[0]

        levels: Dict[str, Dict[str, Any]] = {}
        for lv in ("+0", "+1", "+2", "+3", "+4", "+5", "满破满潜力"):
            vals = row_map.get(lv)
            if vals and len(vals) >= 4:
                levels[lv] = {
                    "sp": _parse_int(vals[1]),
                    "cd": _parse_int(vals[2]),
                    "desc": vals[3],
                    "spRecover": _parse_int(vals[4]) if len(vals) > 4 else 0,
                }

        base_sp = levels.get("+0", {}).get("sp")
        sp_reduce_dup: Optional[str] = None
        for lv in ("+1", "+2", "+3", "+4", "+5"):
            lv_sp = levels.get(lv, {}).get("sp")
            if base_sp is not None and lv_sp is not None and lv_sp < base_sp:
                sp_reduce_dup = lv
                break

        potentials = []
        has_sp_potential = False
        for pkey in ("潜力1", "潜力2", "潜力3"):
            pvals = row_map.get(pkey)
            if pvals and pvals[0]:
                potentials.append(pvals[0])
                if "SP" in pvals[0].upper() and "-" in pvals[0]:
                    has_sp_potential = True

        # Check if 满破满潜力 sp < +5 sp
        sp5 = levels.get("+5", {}).get("sp")
        sp_max = levels.get("满破满潜力", {}).get("sp")
        if sp5 is not None and sp_max is not None and sp_max < sp5:
            has_sp_potential = True

        eq_st = eq_styles.get(f"style{idx + 1}") or {}
        ratings = {
            "overall": _zh(eq_st.get("level")) or (row_map.get("服装梯度（4字符）") or [""])[0],
            "story_tower": _zh(eq_st.get("gjlValue")),
            "boss": _zh(eq_st.get("fylValue")),
            "last_night": _zh(eq_st.get("mflValue")),
            "pvp": _zh(eq_st.get("pvpValue")),
        }

        desc_sample = (
            levels.get("满破满潜力", {}).get("desc")
            or levels.get("+5", {}).get("desc")
            or levels.get("+0", {}).get("desc")
            or ""
        )
        buckets = infer_role_buckets(desc_sample, role, attack_type)
        costume_id = f"{content_id}_{idx + 1}"

        costumes.append(
            {
                "id": costume_id,
                "characterId": char_id,
                "characterContentId": content_id,
                "characterName": char_name,
                "costumeName": costume_name,
                "icon": costume_icon,
                "rarity": rarity,
                "element": element,
                "attackType": attack_type,
                "role": role,
                "roleBuckets": buckets,
                "skillName": skill_name,
                "spBase": base_sp,
                "cdBase": levels.get("+0", {}).get("cd"),
                "spMaxPot": sp_max if sp_max is not None else base_sp,
                "spReduceDup": sp_reduce_dup,
                "hasSpPotential": has_sp_potential,
                "levels": levels,
                "potentials": potentials,
                "ratings": ratings,
                "pullTag": _zh(eq_st.get("must_take")),
                "pullAdvice": _zh(eq_st.get("must_take_value")),
                "strengthSummary": _zh(eq_st.get("strenthValue"))[:300],
                "sourceUrl": source_url,
                "dataDate": data_date,
            }
        )

        # Extract formations from battleData
        for f_idx, f_item in enumerate(eq_st.get("battleData") or []):
            team = f_item.get("ourTeamData") or []
            des = _zh(f_item.get("des"))
            if not team or len(team) < 2:
                continue
            members = []
            valid = True
            for m in team:
                m_name = (m.get("name") or "").strip()
                cskin = m.get("currentSkin") or {}
                cstr = m.get("currentStrengthen") or {}
                m_costume = (cskin.get("name") or "").strip()
                if not m_name:
                    valid = False
                    break
                members.append(
                    {
                        "characterName": m_name,
                        "characterContentId": m.get("content_id"),
                        "costumeName": m_costume,
                        "sp": _parse_int(cstr.get("sp")),
                        "spRecover": _parse_int(cstr.get("sp_recover")) or 0,
                        "cd": _parse_int(cstr.get("cd")),
                        "strengthen": cstr.get("name") or "满破满潜力",
                    }
                )
            if not valid:
                continue
            mode = infer_mode(des, ratings)
            formations.append(
                {
                    "id": f"fm_{content_id}_{idx + 1}_{f_idx + 1}",
                    "title": f"{char_name}({costume_name}) 推荐配队",
                    "mode": mode,
                    "members": members,
                    "initialSp": None,
                    "totalSp": sum((m["sp"] or 0) for m in members),
                    "note": des,
                    "sourceUrl": source_url,
                    "dataDate": data_date,
                }
            )

    return char_obj, costumes, formations, content_hash


def extract_slate_text(raw_content: str) -> str:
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
    return "\n".join(t.strip() for t in texts if t.strip())


def fetch_gamekee_guide(content_id: int, label: str) -> Dict[str, Any]:
    meta = polite_get(
        f"https://www.gamekee.com/v1/content/detail/{content_id}",
        GAMEKEE_API_HEADERS,
    ).json()["data"]
    updated_at = meta.get("updated_at")
    data_date = (
        datetime.fromtimestamp(updated_at, tz=timezone.utc).strftime("%Y-%m-%d")
        if updated_at
        else ""
    )
    c_raw = polite_get("https:" + meta["content_cdn"], GAMEKEE_API_HEADERS).json()
    text = extract_slate_text(c_raw.get("content") or "")
    return {
        "id": f"guide_{content_id}",
        "label": label,
        "title": meta.get("title") or label,
        "content": text,
        "contentHash": sha256_text(text),
        "sourceUrl": f"https://www.gamekee.com/zsca2/{content_id}.html",
        "dataDate": data_date,
    }


def fetch_browndust2_wiki_pages() -> List[Dict[str, Any]]:
    pages = [
        ("bd2wiki_team", "编队指南 (browndust2.wiki)", "https://www.browndust2.wiki/zh/guides/team-building/"),
        ("bd2wiki_pve", "PvE 阶级表 (browndust2.wiki)", "https://www.browndust2.wiki/zh/tier-list/pve/"),
        ("bd2wiki_pvp", "PvP 阶级表 (browndust2.wiki)", "https://www.browndust2.wiki/zh/tier-list/pvp/"),
    ]
    out = []
    for pid, label, url in pages:
        try:
            resp = polite_get(url, WIKI_HEADERS)
            resp.encoding = "utf-8"
            doc = lxml_html.fromstring(resp.text)
            for bad in doc.xpath("//script|//style|//nav|//footer"):
                bad.drop_tree()
            h1 = " ".join(doc.xpath("//h1//text()")).strip()
            main = doc.xpath("//main") or [doc]
            text = "\n".join(
                ln.strip()
                for ln in main[0].text_content().splitlines()
                if ln.strip()
            )
            out.append(
                {
                    "id": pid,
                    "label": label,
                    "title": h1 or label,
                    "content": text[:8000],
                    "contentHash": sha256_text(text),
                    "sourceUrl": url,
                    "dataDate": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
                    "status": "ok",
                }
            )
        except Exception as exc:
            out.append(
                {
                    "id": pid,
                    "label": label,
                    "title": label,
                    "content": "",
                    "contentHash": "",
                    "sourceUrl": url,
                    "dataDate": "",
                    "status": f"error: {exc}",
                }
            )
    return out


def main() -> None:
    parser = argparse.ArgumentParser(description="Fetch BD2 guides & data into public/data/")
    parser.add_argument("--limit", type=int, default=0, help="Limit character count for quick testing (0 = all)")
    args = parser.parse_args()

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    print("[1/4] Fetching GameKee wiki entry tree...")
    entries = polite_get(
        "https://www.gamekee.com/v1/wiki/entry", GAMEKEE_API_HEADERS
    ).json()["data"]["entry_list"]

    char_targets: List[Tuple[int, str, str]] = []  # (content_id, name, rarity)
    gear_catalog: List[Dict[str, Any]] = []

    rarity_map = {122323: "5星", 122322: "4星", 122318: "3星"}
    gear_cat_map = {189899: "专用装备", 124125: "制作装备", 189900: "魔兽装备"}

    for top in entries:
        if top.get("id") == 194491:  # 角色/物品图鉴
            for sub in top.get("child") or []:
                sid = sub.get("id")
                if sid in rarity_map:
                    for leaf in sub.get("child") or []:
                        cid = leaf.get("content_id")
                        if cid:
                            char_targets.append((int(cid), leaf.get("name", ""), rarity_map[sid]))
                elif sid in gear_cat_map:
                    for leaf in sub.get("child") or []:
                        cid = leaf.get("content_id")
                        if cid:
                            gear_catalog.append(
                                {
                                    "id": f"gear_{cid}",
                                    "contentId": int(cid),
                                    "name": leaf.get("name", ""),
                                    "category": gear_cat_map[sid],
                                    "sourceUrl": f"https://www.gamekee.com/zsca2/{cid}.html",
                                }
                            )

    if args.limit > 0:
        char_targets = char_targets[: args.limit]

    print(f"[2/4] Fetching {len(char_targets)} characters from GameKee...")
    characters: List[Dict[str, Any]] = []
    costumes: List[Dict[str, Any]] = []
    formations: List[Dict[str, Any]] = []
    failed_sources: List[Dict[str, Any]] = []
    source_hashes: Dict[str, str] = {}

    # Deduplicate formations by member signature + note
    seen_fm_keys = set()

    for idx, (cid, cname, rarity) in enumerate(char_targets, start=1):
        try:
            c_obj, c_costumes, c_fms, chash = parse_character_page(cid, rarity)
            characters.append(c_obj)
            costumes.extend(c_costumes)
            source_hashes[f"gamekee_{cid}"] = chash
            for fm in c_fms:
                sig = (
                    tuple((m["characterName"], m["costumeName"]) for m in fm["members"]),
                    fm["note"][:30],
                )
                if sig not in seen_fm_keys:
                    seen_fm_keys.add(sig)
                    formations.append(fm)
            if idx % 10 == 0 or idx == len(char_targets):
                print(
                    f"  Progress: {idx}/{len(char_targets)} chars | "
                    f"costumes={len(costumes)} | formations={len(formations)}"
                )
        except Exception as exc:
            print(f"  [WARN] Failed {cname} ({cid}): {exc}", file=sys.stderr)
            failed_sources.append(
                {
                    "id": f"gamekee_{cid}",
                    "name": cname,
                    "url": f"https://www.gamekee.com/zsca2/{cid}.html",
                    "error": str(exc),
                }
            )

    # Enrich gear_catalog with character exclusive weapon metadata
    ex_by_name = {}
    for ch in characters:
        ex = ch.get("exWeapon") or {}
        if ex.get("name"):
            ex_by_name[ex["name"]] = (ch["name"], ch["id"], ex)
    for g in gear_catalog:
        if g["category"] == "专用装备" and g["name"] in ex_by_name:
            owner_name, owner_id, ex = ex_by_name[g["name"]]
            g["ownerName"] = owner_name
            g["ownerId"] = owner_id
            g["slot"] = ex.get("slot", "")
            g["exclusiveStat"] = ex.get("exclusiveStat", "")
            g["baseStat1"] = ex.get("baseStat1", "")
            g["baseStat2"] = ex.get("baseStat2", "")
            g["icon"] = ex.get("icon", "")

    print("[3/4] Fetching GameKee Gear Guides & browndust2.wiki...")
    guides: List[Dict[str, Any]] = []
    for gid, glabel in [(613945, "装备指南 基础篇"), (634481, "装备指南 进阶篇")]:
        try:
            g = fetch_gamekee_guide(gid, glabel)
            g["status"] = "ok"
            guides.append(g)
            source_hashes[f"gamekee_guide_{gid}"] = g["contentHash"]
        except Exception as exc:
            failed_sources.append(
                {
                    "id": f"gamekee_guide_{gid}",
                    "name": glabel,
                    "url": f"https://www.gamekee.com/zsca2/{gid}.html",
                    "error": str(exc),
                }
            )

    wiki_pages = fetch_browndust2_wiki_pages()
    for wp in wiki_pages:
        guides.append(wp)
        if wp.get("contentHash"):
            source_hashes[wp["id"]] = wp["contentHash"]

    print("[4/4] Writing JSON outputs to public/data/ ...")
    meta = {
        "updatedAt": now_iso,
        "counts": {
            "characters": len(characters),
            "costumes": len(costumes),
            "formations": len(formations),
            "gearCatalog": len(gear_catalog),
            "guides": len(guides),
            "failed": len(failed_sources),
        },
        "failedSources": failed_sources,
        "sourceHashes": source_hashes,
    }

    (OUT_DIR / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    (OUT_DIR / "characters.json").write_text(json.dumps(characters, ensure_ascii=False), encoding="utf-8")
    (OUT_DIR / "costumes.json").write_text(json.dumps(costumes, ensure_ascii=False), encoding="utf-8")
    (OUT_DIR / "formations.json").write_text(json.dumps(formations, ensure_ascii=False), encoding="utf-8")
    (OUT_DIR / "gear_catalog.json").write_text(json.dumps(gear_catalog, ensure_ascii=False), encoding="utf-8")
    (OUT_DIR / "gear_rules.json").write_text(json.dumps(guides, ensure_ascii=False), encoding="utf-8")

    print("Done! Summary:", json.dumps(meta["counts"], ensure_ascii=False))


if __name__ == "__main__":
    main()
