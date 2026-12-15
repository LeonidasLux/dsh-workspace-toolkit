#!/usr/bin/env bash
# 推送当前插件的市场索引到内网固定入口，并在推送前后做完整性与并发校验。
#
# 用法：
#   bash publish_market_index.sh <index.json> [base-live.json]
#
# 环境变量：
#   MARKET_TOKEN        更新接口 token（缺省读 $DSH_HOME/market-token）
#   MARKET_UPDATE_URL   更新接口，默认 https://aics.uat.zte.com.cn/dsh/update
#   MARKET_VERIFY_URL   索引固定入口，默认 https://aics.uat.zte.com.cn/dsh/version.json
set -euo pipefail

INDEX="${1:-}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PLUGIN_NAME="@ylhsweet/dsh-workspace-toolkit"
DSH_HOME="${DSH_HOME:-$HOME/.dsh}"
UPDATE_URL="${MARKET_UPDATE_URL:-https://aics.uat.zte.com.cn/dsh/update}"
VERIFY_URL="${MARKET_VERIFY_URL:-https://aics.uat.zte.com.cn/dsh/version.json}"

[ -n "$INDEX" ] || { echo "usage: publish_market_index.sh <index.json> [base-live.json]" >&2; exit 2; }
[ -f "$INDEX" ] || { echo "ERROR: 索引文件不存在: $INDEX" >&2; exit 2; }
BASE="${2:-$(dirname "$INDEX")/base-live.json}"
[ -f "$BASE" ] || { echo "ERROR: 缺少线上索引基线快照: $BASE" >&2; exit 2; }

echo "== 校验索引格式 =="
python3 -B "$SCRIPT_DIR/validate_market_index.py" "$INDEX" "$VERIFY_URL"

echo "== 预检：只允许当前插件变更，线上索引必须与基线一致 =="
python3 -B - "$BASE" "$INDEX" "$VERIFY_URL" "$PLUGIN_NAME" <<'PY'
import json
import sys
import time
from urllib.request import urlopen

base_path, new_path, verify_url, plugin_name = sys.argv[1:5]
with open(base_path, encoding="utf-8") as handle:
    base = json.load(handle)
with open(new_path, encoding="utf-8") as handle:
    new = json.load(handle)

if {k: v for k, v in base.items() if k != "plugins"} != {
    k: v for k, v in new.items() if k != "plugins"
}:
    raise SystemExit("ERROR: 索引级字段被修改")
before_names = [item.get("name") for item in base.get("plugins", [])]
after_names = [item.get("name") for item in new.get("plugins", [])]
if before_names != after_names:
    raise SystemExit("ERROR: 插件列表或顺序被修改")
for old, updated in zip(base.get("plugins", []), new.get("plugins", [])):
    if old.get("name") != plugin_name and old != updated:
        raise SystemExit("ERROR: 非目标插件被修改: %s" % old.get("name"))
if not any(item.get("name") == plugin_name for item in new.get("plugins", [])):
    raise SystemExit("ERROR: 目标插件不存在")

with urlopen("%s?t=%d" % (verify_url, int(time.time())), timeout=25) as resp:
    live = json.loads(resp.read().decode("utf-8"))
if live != base:
    raise SystemExit("ERROR: 线上索引在生成后已变化，请重新生成后再推送")
print("  预检通过：仅当前插件有变更，线上索引与基线一致")
PY

TOKEN="${MARKET_TOKEN:-}"
if [ -z "$TOKEN" ] && [ -f "$DSH_HOME/market-token" ]; then
  TOKEN="$(tr -d ' \t\r\n' < "$DSH_HOME/market-token")"
fi
[ -n "$TOKEN" ] || {
  echo "ERROR: 缺少更新接口 token。设置 MARKET_TOKEN，或写入 $DSH_HOME/market-token（chmod 600）。" >&2
  exit 2
}

echo "== 推送索引 → $UPDATE_URL =="
RAW="$(curl -sS -m 60 -w '\n%{http_code}' \
  -X POST -H "X-Dsh-Token: $TOKEN" -H 'Content-Type: application/json' \
  --data-binary @"$INDEX" "$UPDATE_URL")"
CODE="${RAW##*$'\n'}"
BODY="${RAW%$'\n'*}"
echo "  HTTP $CODE: ${BODY:0:300}"
[ "$CODE" = "200" ] || { echo "ERROR: 更新接口返回 $CODE" >&2; exit 1; }
printf '%s' "$BODY" | python3 -c 'import json,sys;d=json.load(sys.stdin);sys.exit(0 if d.get("ok") else 1)' \
  || { echo "ERROR: 更新接口未返回 ok=true" >&2; exit 1; }

LOCAL_MD5="$(md5sum "$INDEX" | awk '{print $1}')"
REMOTE_MD5="$(curl -fsS --max-time 20 "$VERIFY_URL?t=$(date +%s)" | md5sum | awk '{print $1}')"
echo "  local  md5: $LOCAL_MD5"
echo "  remote md5: $REMOTE_MD5  ($VERIFY_URL)"
[ "$LOCAL_MD5" = "$REMOTE_MD5" ] || { echo "ERROR: 线上索引与本地不一致（可能被缓存或未生效）" >&2; exit 1; }

echo "== 回读索引 =="
curl -fsS --max-time 20 "$VERIFY_URL?t=$(date +%s)" | python3 -B - "$PLUGIN_NAME" "$BASE" <<'PY'
import json
import sys

plugin_name, base_path = sys.argv[1:3]
with open(base_path, encoding="utf-8") as handle:
    base = json.load(handle)
doc = json.load(sys.stdin)
entry = next((item for item in doc["plugins"] if item.get("name") == plugin_name), None)
if entry is None:
    raise SystemExit("ERROR: 线上索引中找不到 %s" % plugin_name)
versions = entry.get("versions", [])
registries = sorted({item.get("source", {}).get("registry") for item in versions})
before_names = [item.get("name") for item in base.get("plugins", [])]
after_names = [item.get("name") for item in doc.get("plugins", [])]
if before_names != after_names:
    raise SystemExit("ERROR: 线上索引插件列表与基线不一致")
before_others = {item.get("name"): item for item in base.get("plugins", []) if item.get("name") != plugin_name}
after_others = {item.get("name"): item for item in doc.get("plugins", []) if item.get("name") != plugin_name}
if before_others != after_others:
    raise SystemExit("ERROR: 线上索引中其他插件被修改")
print("  author    :", entry.get("author"))
print("  latest    :", versions[0]["version"] if versions else "-")
print("  versions  :", ", ".join(item["version"] for item in versions))
print("  registries:", ", ".join(str(item) for item in registries))
print("  downloads :", entry.get("metadata", {}).get("sortKeys", {}).get("downloads"))
print("  plugins   :", len(doc.get("plugins", [])))
print("  其他插件未被修改")
PY
echo "== 完成：市场索引已更新 =="
