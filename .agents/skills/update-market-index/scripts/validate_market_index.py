#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""DSH plugin market index format 1 校验器（Python 移植，供发版前自检）。

权威实现是 DSH 内置的 `@deepseek-ai/dsh-plugin-market-index` 的 `parseMarketIndex()`；
本脚本逐条镜像其规则（相同的 JSON path / reason 措辞），让 `publish.sh` 在推送前
就能拦下会让「整个市场索引」被判无效的错误（例如 `"author": ""`）。

用法：
    python3 scripts/validate_market_index.py <index.json> [indexUrl]
    退出码 0 = 通过；1 = 违反格式 1（stderr 打印 path + reason）；2 = 文件/JSON 问题。
"""
import json
import re
import sys

LANGUAGE_ID = re.compile(r"^[a-z]{2,8}(?:-[a-z0-9]{1,8})*$")
PACKAGE_NAME = re.compile(r"^(?:@[a-z0-9][a-z0-9._~-]*/)?[a-z0-9][a-z0-9._~-]*$")
PACKAGE_NAME_MAX_LENGTH = 214

_NUMERIC = r"(?:0|[1-9]\d*)"
_PRERELEASE_PART = r"(?:%s|\d*[a-zA-Z-][0-9a-zA-Z-]*)" % _NUMERIC
SEMVER = re.compile(
    r"^%s\.%s\.%s(?:-%s(?:\.%s)*)?(?:\+[0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*)?$"
    % (_NUMERIC, _NUMERIC, _NUMERIC, _PRERELEASE_PART, _PRERELEASE_PART)
)
COMMIT = re.compile(r"^[0-9a-f]{40}$")
PATH_SEGMENT = re.compile(r"^[A-Za-z0-9._@+-]+$")
DATA_ICON = re.compile(r"^data:(?:image/svg\+xml|image/png|image/jpeg|image/webp);base64,([A-Za-z0-9+/]*={0,2})$")
BASE64 = re.compile(r"^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$")
MAX_INLINE_ICON_BYTES = 32 * 1024
MAX_PUBLISH_TIMESTAMP = 10 ** 11

# engines.dsh 只做宽松校验：拒绝 workspace: 协议，接受常见 SemVer range 写法。
Dsh_RANGE = re.compile(r"^[\s<>=~^v0-9xX*|.\-+]+$")


class MarketIndexError(Exception):
    def __init__(self, path, reason):
        self.path = path
        self.reason = reason
        super(MarketIndexError, self).__init__("%s %s" % (path, reason))


def fail(path, reason):
    raise MarketIndexError(path, reason)


def object_at(value, path):
    if not isinstance(value, dict):
        fail(path, "must be an object")
    return value


def string_at(value, path):
    if not isinstance(value, str) or value.strip() == "":
        fail(path, "must be a string with a non-whitespace character")
    return value


def optional(obj, key, path, read):
    if key in obj:
        return read(obj[key], "%s.%s" % (path, key))
    return None


def localized_text(value, path):
    if isinstance(value, str):
        return string_at(value, path)
    obj = object_at(value, path)
    text = {}
    for language, member in obj.items():
        if not LANGUAGE_ID.match(language):
            fail("%s.%s" % (path, language), "must be keyed by a lowercase language id")
        text[language] = string_at(member, "%s.%s" % (path, language))
    if "en" not in text:
        fail(path, "must contain en")
    return text


def declarations(value, path, read):
    result = {}
    for ident, member in object_at(value, path).items():
        if ident == "":
            fail(path, "must not declare an empty id")
        result[ident] = read(object_at(member, "%s.%s" % (path, ident)), "%s.%s" % (path, ident))
    return result


def declaration(obj, path):
    return {"title": localized_text(obj["title"] if "title" in obj else None, "%s.title" % path)}


def sort_key_declaration(obj, path):
    if obj.get("order") not in ("asc", "desc"):
        fail("%s.order" % path, 'must be "asc" or "desc"')
    return {"title": localized_text(obj.get("title"), "%s.title" % path), "order": obj["order"]}


def index_metadata(value, path):
    obj = {} if value is None else object_at(value, path)
    return {
        "categories": optional(obj, "categories", path, lambda m, at: declarations(m, at, declaration)) or {},
        "labels": optional(obj, "labels", path, lambda m, at: declarations(m, at, declaration)) or {},
        "sortKeys": optional(obj, "sortKeys", path, lambda m, at: declarations(m, at, sort_key_declaration)) or {},
    }


def declared_id(value, path, declared):
    ident = string_at(value, path)
    if ident not in declared:
        fail(path, "references undeclared id %s" % json.dumps(ident))
    return ident


def plugin_metadata(value, path, index):
    obj = {} if value is None else object_at(value, path)
    category = optional(obj, "category", path, lambda m, at: declared_id(m, at, index["categories"]))

    def _keywords(member, at):
        if not isinstance(member, list):
            fail(at, "must be an array")
        for position, keyword in enumerate(member):
            if not isinstance(keyword, str):
                fail("%s[%d]" % (at, position), "must be a string")
        return member

    def _labels(member, at):
        if not isinstance(member, list):
            fail(at, "must be an array")
        ids = [declared_id(label, "%s[%d]" % (at, position), index["labels"]) for position, label in enumerate(member)]
        if len(set(ids)) != len(ids):
            fail(at, "must not repeat a label")
        return ids

    def _sort_keys(member, at):
        values = {}
        for ident, sort_value in object_at(member, at).items():
            declared_id(ident, "%s.%s" % (at, ident), index["sortKeys"])
            if isinstance(sort_value, bool) or not isinstance(sort_value, (int, float)) or sort_value != sort_value:
                fail("%s.%s" % (at, ident), "must be a finite number")
            values[ident] = sort_value
        return values

    return {
        "category": category,
        "keywords": optional(obj, "keywords", path, _keywords) or [],
        "labels": optional(obj, "labels", path, _labels) or [],
        "sortKeys": optional(obj, "sortKeys", path, _sort_keys) or {},
    }


def _url(value, path, schemes, absolute_error="must be an absolute URL"):
    text = string_at(value, path)
    try:
        from urllib.parse import urlsplit

        parts = urlsplit(text)
        if not parts.scheme:
            raise ValueError("no scheme")
    except Exception:
        fail(path, absolute_error)
    if parts.scheme not in schemes:
        fail(path, "must use %s" % " or ".join(s + ":" for s in schemes))
    if parts.username or parts.password:
        fail(path, "must not contain credentials")
    if "?" in text or "#" in text:
        fail(path, "must not contain a query or fragment")
    return text


def homepage_url(value, path):
    text = string_at(value, path)
    from urllib.parse import urlsplit

    parts = urlsplit(text)
    if parts.scheme not in ("https", "http") or not parts.netloc:
        fail(path, "must use https: or http:")
    return text


def git_url(value, path):
    text = _url(value, path, ["https"])
    from urllib.parse import urlsplit

    pathname = urlsplit(text).path
    if not re.match(r"^(?:/[^/]+){2,}$", pathname):
        fail(path, "must name a repository with at least two path segments")
    if re.search(r"\.(?:tgz|tar\.gz)$", pathname, re.IGNORECASE):
        fail(path, "must name a repository, not a tarball")
    return text


def package_path(value, path):
    text = string_at(value, path)
    for segment in text.split("/"):
        if segment in (".", "..") or not PATH_SEGMENT.match(segment):
            fail(path, "must be a relative directory of letters, digits, and ._@+- segments without . or ..")
    return text


def repository(value, path):
    obj = object_at(value, path)
    url = _url(obj.get("url"), "%s.url" % path, ["https", "http"])
    directory = optional(obj, "directory", path, package_path)
    result = {"url": url}
    if directory is not None:
        result["directory"] = directory
    return result


def source(value, path):
    obj = object_at(value, path)
    kind = obj.get("type")
    if kind == "npm":
        registry = optional(obj, "registry", path, lambda m, at: _url(m, at, ["https", "http"]))
        result = {"type": "npm"}
        if registry is not None:
            result["registry"] = registry
        return result
    if kind == "git":
        commit = string_at(obj.get("commit"), "%s.commit" % path)
        if not COMMIT.match(commit):
            fail("%s.commit" % path, "must be a lowercase 40-hex-digit commit SHA")
        package_dir = optional(obj, "path", path, package_path)
        result = {"type": "git", "url": git_url(obj.get("url"), "%s.url" % path), "commit": commit}
        if package_dir is not None:
            result["path"] = package_dir
        return result
    fail("%s.type" % path, 'must be "npm" or "git"')


def engines(value, path):
    obj = object_at(value, path)

    def _dsh(member, at):
        rng = string_at(member, at)
        if rng.startswith("workspace:"):
            fail(at, "must not be a workspace: range")
        if not Dsh_RANGE.match(rng):
            fail(at, "must be a SemVer range")
        return rng

    dsh = optional(obj, "dsh", path, _dsh)
    return {} if dsh is None else {"dsh": dsh}


def icon(value, path, index_url):
    text = string_at(value, path)
    if text.startswith("data:"):
        match = DATA_ICON.match(text)
        payload = match.group(1) if match else None
        if payload is None or payload == "" or not BASE64.match(payload):
            fail(path, "must be a base64 SVG, PNG, JPEG, or WebP data URL")
        padding = 2 if payload.endswith("==") else (1 if payload.endswith("=") else 0)
        if len(payload) // 4 * 3 - padding > MAX_INLINE_ICON_BYTES:
            fail(path, "must not exceed 32 KiB of decoded bytes")
        return text
    from urllib.parse import urljoin, urlsplit

    resolved = urljoin(index_url, text)
    parts = urlsplit(resolved)
    if parts.scheme != "https":
        base = urlsplit(index_url)
        if not (parts.scheme == base.scheme and parts.netloc == base.netloc):
            fail(path, "must resolve to https or the index origin")
    return resolved


def market_version(value, path):
    obj = object_at(value, path)
    version = string_at(obj.get("version"), "%s.version" % path)
    if not SEMVER.match(version):
        fail("%s.version" % path, "must be an exact SemVer version")
    ts = obj.get("publishTimestamp")
    if isinstance(ts, bool) or not isinstance(ts, int) or ts < 0 or ts >= MAX_PUBLISH_TIMESTAMP:
        fail("%s.publishTimestamp" % path, "must be an integer number of Unix seconds in [0, 10^11)")
    return {
        "version": version,
        "publishTimestamp": ts,
        "source": source(obj.get("source"), "%s.source" % path),
        "engines": optional(obj, "engines", path, engines) or {},
    }


def versions(value, path):
    if not isinstance(value, list) or len(value) == 0:
        fail(path, "must be a non-empty array")
    seen = set()
    result = []
    for position, member in enumerate(value):
        at = "%s[%d]" % (path, position)
        entry = market_version(member, at)
        if entry["version"] in seen:
            fail("%s.version" % at, "duplicates %s" % entry["version"])
        seen.add(entry["version"])
        result.append(entry)
    return result


def plugin(value, path, index, index_url):
    obj = object_at(value, path)
    name = string_at(obj.get("name"), "%s.name" % path)
    if len(name) > PACKAGE_NAME_MAX_LENGTH or not PACKAGE_NAME.match(name):
        fail("%s.name" % path, "must be a valid npm package name")
    result = {"name": name}
    title = optional(obj, "title", path, localized_text)
    if title is not None:
        result["title"] = title
    description = optional(obj, "description", path, localized_text)
    if description is not None:
        result["description"] = description
    icon_url = optional(obj, "icon", path, lambda m, at: icon(m, at, index_url))
    if icon_url is not None:
        result["icon"] = icon_url
    author = optional(obj, "author", path, string_at)
    if author is not None:
        result["author"] = author
    homepage = optional(obj, "homepage", path, homepage_url)
    if homepage is not None:
        result["homepage"] = homepage
    repo = optional(obj, "repository", path, repository)
    if repo is not None:
        result["repository"] = repo
    result["metadata"] = plugin_metadata(obj.get("metadata"), "%s.metadata" % path, index)
    result["versions"] = versions(obj.get("versions"), "%s.versions" % path)
    return result


def parse_market_index(value, index_url="https://example.invalid/index.json"):
    """校验 parsed format-1 index；违反规则抛 MarketIndexError。"""
    from urllib.parse import urljoin  # noqa: F401  (供 icon 解析使用)

    obj = object_at(value, "$")
    if obj.get("format") != 1:
        fail("$.format", "must be 1")
    metadata = index_metadata(obj.get("metadata"), "$.metadata")
    if not isinstance(obj.get("plugins"), list):
        fail("$.plugins", "must be an array")
    names = set()
    plugins = []
    for position, entry in enumerate(obj["plugins"]):
        parsed = plugin(entry, "$.plugins[%d]" % position, metadata, index_url)
        if parsed["name"] in names:
            fail("$.plugins[%d].name" % position, "duplicates %s" % parsed["name"])
        names.add(parsed["name"])
        plugins.append(parsed)
    title = localized_text(obj.get("title"), "$.title")
    description = optional(obj, "description", "$", localized_text)
    result = {"format": 1, "title": title, "metadata": metadata, "plugins": plugins}
    if description is not None:
        result["description"] = description
    return result


def main(argv):
    if len(argv) < 2:
        print("usage: validate_market_index.py <index.json> [indexUrl]", file=sys.stderr)
        return 2
    path = argv[1]
    index_url = argv[2] if len(argv) > 2 else "https://example.invalid/index.json"
    try:
        with open(path, encoding="utf-8") as handle:
            doc = json.load(handle)
    except Exception as exc:  # noqa: BLE001
        print("ERROR: 无法解析 JSON: %s" % exc, file=sys.stderr)
        return 2
    try:
        parsed = parse_market_index(doc, index_url)
    except MarketIndexError as exc:
        print("INVALID %s | %s" % (exc.path, exc.reason), file=sys.stderr)
        return 1
    print("OK %s" % ", ".join(
        "%s(%s)" % (p["name"], ",".join(v["version"] for v in p["versions"])) for p in parsed["plugins"]
    ))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
