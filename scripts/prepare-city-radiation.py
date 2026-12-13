#!/usr/bin/env python3
"""Build the unified city radiation dataset used by the Qlayo home page.

Inputs (downloaded from the user's WorkBuddy library):
  cities-radiation.json      -- 379 cities, includes monthly GHI
  city-radiation-table.json  -- library table export, annual GHI index

Output:
  src/city-radiation.json    -- merged dataset with pinyin / English search keys
"""
import csv
import io
import json
from pathlib import Path

from pypinyin import lazy_pinyin

ROOT = Path(__file__).resolve().parent.parent
SOURCE_JSON = ROOT / "cities-radiation.json"
SOURCE_TABLE = ROOT / "city-radiation-table.json"
OUTPUT = ROOT / "src" / "city-radiation.json"

PROVINCE_EN = {
    "北京市": "Beijing", "上海市": "Shanghai", "天津市": "Tianjin", "重庆市": "Chongqing",
    "河北省": "Hebei", "山西省": "Shanxi", "内蒙古自治区": "Inner Mongolia",
    "辽宁省": "Liaoning", "吉林省": "Jilin", "黑龙江省": "Heilongjiang",
    "江苏省": "Jiangsu", "浙江省": "Zhejiang", "安徽省": "Anhui", "福建省": "Fujian",
    "江西省": "Jiangxi", "山东省": "Shandong", "河南省": "Henan", "湖北省": "Hubei",
    "湖南省": "Hunan", "广东省": "Guangdong", "广西壮族自治区": "Guangxi",
    "海南省": "Hainan", "四川省": "Sichuan", "贵州省": "Guizhou", "云南省": "Yunnan",
    "西藏自治区": "Tibet", "陕西省": "Shaanxi", "甘肃省": "Gansu", "青海省": "Qinghai",
    "宁夏回族自治区": "Ningxia", "新疆维吾尔自治区": "Xinjiang", "台湾省": "Taiwan",
    "香港特别行政区": "Hong Kong", "澳门特别行政区": "Macao",
}

SUFFIXES = [
    "特别行政区", "维吾尔自治区", "壮族自治区", "回族自治区", "自治区",
    "省", "市", "地区", "盟", "自治州", "州",
]


def short_name(name: str) -> str:
    for suffix in SUFFIXES:
        if name.endswith(suffix) and len(name) > len(suffix):
            return name[:-len(suffix)]
    return name


def pinyin_keys(name: str) -> tuple[str, str]:
    syllables = lazy_pinyin(short_name(name))
    return "".join(syllables), "".join(s[0] for s in syllables)


def english_name(name: str) -> str:
    if name in PROVINCE_EN:
        return PROVINCE_EN[name]
    py, _ = pinyin_keys(name)
    return py[:1].upper() + py[1:]


def main() -> None:
    source = json.loads(SOURCE_JSON.read_text(encoding="utf-8"))
    cities = source["cities"]
    table = json.loads(SOURCE_TABLE.read_text(encoding="utf-8"))
    rows = list(csv.DictReader(io.StringIO(table["content"])))

    json_names = {c["name"] for c in cities}
    table_names = {r["城市名称"] for r in rows}
    print(f"JSON cities: {len(cities)}, table rows: {len(rows)}")
    print("Only in JSON:", sorted(json_names - table_names))
    print("Only in table:", sorted(table_names - json_names))

    merged = []
    for city in cities:
        name = city["name"]
        py, initials = pinyin_keys(name)
        short = short_name(name)
        en = english_name(name)
        province_py, province_initials = pinyin_keys(city["province"])
        province_en = english_name(city["province"])
        terms = [
            name, short, py, initials, en,
            city["province"], province_py, province_initials, province_en,
        ]
        merged.append({
            "name": name,
            "shortName": short,
            "province": city["province"],
            "adcode": city["adcode"],
            "level": city["level"],
            "lat": city["lat"],
            "lng": city["lng"],
            "ghiDay": city["ghi_annual_kwh_m2_day"],
            "ghiYear": city["ghi_annual_kwh_m2_year"],
            "ghiMonthly": city["ghi_monthly_kwh_m2_day"],
            "radiationSource": city["radiation_source"],
            "coordinateSource": city["coordinate_source"],
            "pinyin": py,
            "initials": initials,
            "en": en,
            "search": " ".join(dict.fromkeys(t for t in terms if t)),
        })

    payload = {"meta": source["meta"], "cities": merged}
    OUTPUT.write_text(
        json.dumps(payload, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    print(f"Wrote {len(merged)} cities to {OUTPUT} ({OUTPUT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
