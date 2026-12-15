#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""生成并自检 @ylhsweet/dsh-workspace-toolkit 的 DSH 插件市场索引（format 1）。

线上 https://aics.uat.zte.com.cn/dsh/version.json 是多个团队共用的入口：
只替换当前插件一项，其余插件与索引级元数据原样保留。

用法：
    python3 build_market_index.py --highlight-zh "..." --highlight-en "..." \
        --out /media/vdc/0668001277/workspace/tmp/dsh-workspace-toolkit-market/index.json
"""
import argparse
import calendar
import copy
import datetime
import json
import os
import sys
import time
from urllib.parse import quote
from urllib.request import urlopen

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from validate_market_index import MarketIndexError, parse_market_index

PLUGIN_NAME = "@ylhsweet/dsh-workspace-toolkit"
REGISTRY = "https://registry.npmjs.org/"
LIVE_URL = "https://aics.uat.zte.com.cn/dsh/version.json"
IGNORED_VERSIONS = {"0.0.0-stage"}
DEFAULT_TITLE = {"en": "Workspace Toolkit", "zh": "工作区工具箱"}
DESCRIPTION_EN = (
    "📥 {downloads} downloads · latest v{latest}: {highlight} · Workspace toolkit for DSH: "
    "per-workspace model configuration, per-workspace token usage, custom model providers, "
    "and additive enhancements to the native workspace list (expand/collapse all, pinning, "
    "notes, icons, title colors, running neon, auto-collapse of inactive workspaces) without "
    "replacing any native UI."
)
DESCRIPTION_ZH = (
    "📥 {downloads} 次下载 · 最近更新 v{latest}：{highlight} · 工作区工具箱：围绕 DSH 工作区的"
    "一站式增强——按工作区配置模型、按工作区汇总 Token 用量、自定义模型供应商，并在左侧工作区"
    "列表追加展开/收起全部、置顶、备注、图标、标题颜色、执行中霓虹与自动折叠不活跃工作区等能力，"
    "不替换任何原生界面。"
)


def fetch_json(url):
    with urlopen(url, timeout=25) as resp:
        return json.loads(resp.read().decode("utf-8"))


def version_key(version):
    core = version.split("-", 1)[0]
    parts = [int(piece) if piece.isdigit() else 0 for piece in core.split(".")]
    while len(parts) < 3:
        parts.append(0)
    return parts


def epoch(raw):
    return calendar.timegm(datetime.datetime.strptime(raw[:19], "%Y-%m-%dT%H:%M:%S").timetuple())


def registry_versions(registry):
    package = quote(PLUGIN_NAME, safe="@")
    doc = fetch_json("%s/%s?t=%d" % (registry.rstrip("/"), package, int(time.time())))
    times = doc.get("time", {})
    versions = [
        {"version": version, "publishTimestamp": epoch(times[version])}
        for version in doc.get("versions", {})
        if version not in IGNORED_VERSIONS and times.get(version)
    ]
    if not versions:
        raise SystemExit("ERROR: npm 源没有可用版本: %s" % registry)
    versions.sort(key=lambda item: version_key(item["version"]), reverse=True)
    created = doc["time"]["created"][:10]
    return versions, created


def total_downloads(created):
    today = datetime.date.today().isoformat()
    doc = fetch_json("https://api.npmjs.org/downloads/point/%s:%s/%s" % (created, today, PLUGIN_NAME))
    downloads = doc.get("downloads")
    if isinstance(downloads, bool) or not isinstance(downloads, int):
        raise SystemExit("ERROR: npm 下载数响应异常: %s" % doc)
    return downloads


def build(live, versions, downloads, highlight_zh, highlight_en):
    packages = [item for item in live.get("plugins", []) if isinstance(item, dict)]
    index = next((i for i, item in enumerate(packages) if item.get("name") == PLUGIN_NAME), None)
    if index is None:
        raise SystemExit("ERROR: 索引中不存在插件 %s" % PLUGIN_NAME)

    current = packages[index]
    latest = versions[0]["version"]
    updated = copy.deepcopy(current)
    updated["title"] = current.get("title") or DEFAULT_TITLE
    updated["description"] = {
        "en": DESCRIPTION_EN.format(downloads=downloads, latest=latest, highlight=highlight_en),
        "zh": DESCRIPTION_ZH.format(downloads=downloads, latest=latest, highlight=highlight_zh),
    }
    metadata = copy.deepcopy(current.get("metadata") or {})
    sort_keys = metadata.setdefault("sortKeys", {})
    sort_keys["downloads"] = downloads
    updated["metadata"] = metadata
    updated["versions"] = [
        {
            "version": item["version"],
            "publishTimestamp": item["publishTimestamp"],
            "source": {"type": "npm", "registry": REGISTRY},
        }
        for item in versions
    ]

    result = copy.deepcopy(live)
    result["plugins"][index] = updated
    return result


def assert_only_target_changed(before, after):
    before_top = {key: value for key, value in before.items() if key != "plugins"}
    after_top = {key: value for key, value in after.items() if key != "plugins"}
    if before_top != after_top:
        raise SystemExit("ERROR: 索引级字段被修改")
    before_names = [item.get("name") for item in before.get("plugins", [])]
    after_names = [item.get("name") for item in after.get("plugins", [])]
    if before_names != after_names:
        raise SystemExit("ERROR: 插件列表或顺序被修改")
    for old, new in zip(before.get("plugins", []), after.get("plugins", [])):
        if old.get("name") != PLUGIN_NAME and old != new:
            raise SystemExit("ERROR: 非目标插件被修改: %s" % old.get("name"))


def main(argv=None):
    parser = argparse.ArgumentParser(description="生成并校验当前插件的 DSH 市场索引（format 1）")
    parser.add_argument("--out", required=True, help="输出 index.json 路径")
    parser.add_argument("--base-out", help="线上索引基线快照，默认与输出同目录的 base-live.json")
    parser.add_argument("--live-url", default=LIVE_URL)
    parser.add_argument("--registry", default=REGISTRY)
    parser.add_argument("--highlight-zh", required=True, help="最新版本的用户可见变更（中文）")
    parser.add_argument("--highlight-en", required=True, help="最新版本的用户可见变更（英文）")
    args = parser.parse_args(argv)

    out_dir = os.path.dirname(os.path.abspath(args.out))
    os.makedirs(out_dir, exist_ok=True)
    base_out = args.base_out or os.path.join(out_dir, "base-live.json")

    live = fetch_json(args.live_url)
    versions, created = registry_versions(args.registry)
    downloads = total_downloads(created)
    doc = build(live, versions, downloads, args.highlight_zh, args.highlight_en)
    assert_only_target_changed(live, doc)
    try:
        parse_market_index(doc, args.live_url)
    except MarketIndexError as exc:
        raise SystemExit("ERROR: 生成的索引未通过 format 1 校验：%s | %s" % (exc.path, exc.reason))

    with open(base_out, "w", encoding="utf-8") as handle:
        json.dump(live, handle, ensure_ascii=False, indent=2)
        handle.write("\n")
    with open(args.out, "w", encoding="utf-8") as handle:
        json.dump(doc, handle, ensure_ascii=False, indent=2)
        handle.write("\n")

    print("  versions :", ", ".join(item["version"] for item in versions))
    print("  latest   :", versions[0]["version"])
    print("  downloads:", downloads)
    print("  plugins  :", len(doc.get("plugins", [])))
    print("  baseline :", base_out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
