---
name: update-market-index
description: 当用户提及「更新索引」「更新插件索引」「更新市场索引」「发布索引」「更新 version.json」「推市场索引」时使用。只更新内网 DSH 插件市场索引 https://aics.uat.zte.com.cn/dsh/version.json 中 @ylhsweet/dsh-workspace-toolkit 一项：从 npm 官方源读取全部版本与发布时间、registry 固定为 https://registry.npmjs.org/、按 npm 官方累计下载量更新文案与 metadata、保留其他插件，校验后推送并回读确认。
---

# 更新当前插件的市场索引

## 用户输入

```text
$ARGUMENTS
```

## 执行约束

- 只做索引更新：不改业务代码、不发布 npm、不提交或推送 Git。
- 只替换 `@ylhsweet/dsh-workspace-toolkit` 一项；其他插件与索引级 `title`/`description`/`metadata` 必须原样保留。
- 当前插件发布在 npm 官方源，所有版本的 `source.registry` 固定为 `https://registry.npmjs.org/`，不要写公司 Artifactory。
- 版本列表来自 npm 官方源；临时占位版本 `0.0.0-stage` 不写入索引。
- 下载数由脚本取 npm 官方下载 API 的累计值，不手填。
- 文案中的本版要点必须来自当前最新版本的真实变更，不编造；无法确认时先问用户。
- 任一步失败立即停止并原样透出错误，不得在证据不全时声称成功。
- 更新接口 token 只从 `MARKET_TOKEN` 或 `~/.dsh/market-token` 读取，不写入仓库、文档或报告。
- 临时文件统一放在 `/media/vdc/0668001277/workspace/tmp`。

## 执行步骤

### 1. 确认当前版本与文案要点

```bash
cd <项目根目录>
npm view @ylhsweet/dsh-workspace-toolkit version dist-tags --json --registry https://registry.npmjs.org/
git log --oneline -10
```

- 从 npm 官方源确认 `latest` 版本与全部版本（忽略 `0.0.0-stage`）。
- 从最近发布提交、README 或发布说明提炼最新版本 1-2 句用户可见变更，作为 `--highlight-zh` / `--highlight-en`。
- 若本次只是把 registry 改为 npm 官方源且最新版本未变化，可沿用线上描述中的最新版本要点。

### 2. 生成并自检索引

```bash
SKILL=.agents/skills/update-market-index
OUT=/media/vdc/0668001277/workspace/tmp/dsh-workspace-toolkit-market/index.json
mkdir -p "$(dirname "$OUT")"
python3 -B "$SKILL/scripts/build_market_index.py" \
  --out "$OUT" \
  --highlight-zh "<本版要点中文>" \
  --highlight-en "<本版要点英文>"
```

- 脚本读取线上索引，只替换当前插件一项；版本、发布时间、下载数从 npm 官方获取。
- 同时写入基线快照 `<输出目录>/base-live.json`，供推送前确认线上未被并发修改。
- 输出应显示版本列表、最新版本、下载数、插件总数与基线路径。

### 3. 校验并推送索引

```bash
bash "$SKILL/scripts/publish_market_index.sh" "$OUT"
```

- 脚本依次执行：format 1 校验 → 确认相对基线仅当前插件有变更 → 确认线上索引与基线一致 → POST `https://aics.uat.zte.com.cn/dsh/update` → 本地与线上 md5 一致 → 回读目标插件摘要。
- 期望输出：`HTTP 200`、`ok=true`、`local md5` 与 `remote md5` 一致。
- 若提示线上索引已变化，返回步骤 2 重新生成后再推送，不得强行覆盖。

### 4. 回读确认

推送脚本会回读并输出版本列表、最新版本、registry、下载数、插件总数以及其他插件未被修改。确认 `latest` 与 `npm view` 结果一致、插件总数与基线一致。

### 5. 汇报

最终汇报包含：最新版本、版本列表、registry、下载数、本地与线上 MD5、插件总数、其他插件是否保持不变。
