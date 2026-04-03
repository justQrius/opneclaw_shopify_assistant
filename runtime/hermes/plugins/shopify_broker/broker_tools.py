from __future__ import annotations

import html
import json
import os
import re
import shlex
import subprocess
import urllib.error
import urllib.parse
import urllib.request
import uuid
from pathlib import Path
from typing import Any

DEFAULT_POLICY_BROKER_URL = "http://127.0.0.1:8788"
DEFAULT_CHANNEL = "telegram"
DEFAULT_WORKSPACE_ROOT = "/srv/openclaw_assistant_business"
DEFAULT_WORKSPACE_ALLOWLIST = (
    "docs/engineering",
    "docs/operations",
    "research",
    ".handoff/DECISIONS.md",
    ".handoff/RELEASES.md",
    ".handoff/BACKLOG.md",
    ".handoff/archive",
    "runtime/hermes",
    "services",
    "shared",
    "extensions/shopify-assistant",
)
WORKSPACE_SCOPE_PREFIXES = {
    "docs": ("docs/engineering", "docs/operations", "research", ".handoff"),
    "code": ("runtime/hermes", "services", "shared", "extensions/shopify-assistant"),
    "all": (),
}
WORKSPACE_TEXT_SUFFIXES = {".md", ".txt", ".json", ".yaml", ".yml", ".py", ".ts", ".tsx", ".js"}
WORKSPACE_MAX_FILE_BYTES = 200_000
WORKSPACE_STOPWORDS = {
    "the",
    "and",
    "for",
    "with",
    "that",
    "this",
    "what",
    "does",
    "our",
    "your",
    "from",
    "into",
    "about",
    "show",
    "look",
    "check",
    "tell",
}
WEB_RESEARCH_SEARCH_URL = "https://html.duckduckgo.com/html/"
WEB_RESEARCH_USER_AGENT = (
    "Mozilla/5.0 (compatible; OwnerbotWebResearch/1.0; +https://shopify.com)"
)
WEB_RESEARCH_TIMEOUT_SECONDS = 20
WEB_RESEARCH_MAX_SNIPPET_CHARS = 280
WEB_RESEARCH_DIRECT_MAX_CHARS = 320
PUBLIC_BROWSER_MAX_TEXT_CHARS = 3500
PUBLIC_BROWSER_WAIT_MS = 2000
DEFAULT_PUBLIC_BROWSER_ARGS = "--no-sandbox,--disable-setuid-sandbox"
PREFERRED_AGENT_BROWSER_PATHS = (
    "/home/hermes/.hermes/node/bin/agent-browser",
    "/home/hermes/.local/bin/agent-browser",
)


def load_env_file() -> None:
    env_path = os.environ.get("HERMES_HOME", "").strip()
    candidates = []
    if env_path:
        candidates.append(Path(env_path) / ".env")
    home = os.environ.get("HOME", "").strip()
    if home:
        candidates.append(Path(home) / ".hermes" / ".env")

    for candidate in candidates:
        if not candidate.is_file():
            continue
        for line in candidate.read_text(encoding="utf-8").splitlines():
            if "=" not in line or line.lstrip().startswith("#"):
                continue
            key, value = line.split("=", 1)
            if key and key not in os.environ:
                os.environ[key] = value
        return


def _first_non_empty(*values: str | None) -> str | None:
    for value in values:
        if isinstance(value, str) and value.strip():
            return value.strip()
    return None


def build_actor(*, task_id: str | None = None, honcho_session_key: str | None = None) -> dict[str, str]:
    subject = _first_non_empty(
        os.environ.get("POLICY_BROKER_DEFAULT_SUBJECT"),
        os.environ.get("TELEGRAM_HOME_CHANNEL"),
    )
    session_id = _first_non_empty(honcho_session_key, task_id)
    actor = {
        "runtime": "hermes",
        "channel": _first_non_empty(os.environ.get("POLICY_BROKER_DEFAULT_CHANNEL"), DEFAULT_CHANNEL) or DEFAULT_CHANNEL,
    }
    if subject:
        actor["subject"] = subject
    if session_id:
        actor["sessionId"] = session_id
    return actor


def _parse_json_bytes(raw: bytes) -> Any:
    try:
        return json.loads(raw.decode("utf-8"))
    except Exception:
        return None


def _extract_error_message(raw: bytes, fallback: str) -> str:
    parsed = _parse_json_bytes(raw)
    if isinstance(parsed, dict):
        message = parsed.get("error")
        if isinstance(message, str) and message.strip():
            return message.strip()
    text = raw.decode("utf-8", errors="replace").strip()
    return text or fallback


def execute_policy_operation(
    operation: str,
    *,
    input_payload: dict[str, Any] | None,
    task_id: str | None = None,
    honcho_session_key: str | None = None,
) -> dict[str, Any]:
    load_env_file()
    base_url = os.environ.get("POLICY_BROKER_URL", DEFAULT_POLICY_BROKER_URL).rstrip("/")
    request_body = json.dumps(
        {
            "operation": operation,
            "actor": build_actor(task_id=task_id, honcho_session_key=honcho_session_key),
            **({"input": input_payload} if input_payload is not None else {}),
        }
    ).encode("utf-8")
    request = urllib.request.Request(
        f"{base_url}/v1/policy/execute",
        data=request_body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            payload = _parse_json_bytes(response.read())
    except urllib.error.HTTPError as error:
        detail = _extract_error_message(error.read(), f"Local policy service returned HTTP {error.code}.")
        raise RuntimeError(detail) from error
    except urllib.error.URLError as error:
        raise RuntimeError("Local policy service is unavailable right now.") from error
    except Exception as error:
        raise RuntimeError("Local policy service request failed.") from error

    if not isinstance(payload, dict):
        raise RuntimeError("Local policy service returned an invalid response.")

    return payload


def _graceful_block_message(prefix: str, policy_message: Any) -> str:
    if isinstance(policy_message, str) and policy_message.strip():
        return f"{prefix} {policy_message.strip()}".strip()
    return prefix


def _graceful_runtime_message(prefix: str, error: Exception) -> str:
    detail = str(error).strip()
    if not detail:
        return prefix
    return f"{prefix} {detail}".strip()


def _workspace_root() -> Path:
    return Path(os.environ.get("WORKSPACE_RESEARCH_ROOT", DEFAULT_WORKSPACE_ROOT)).resolve()


def _workspace_allowlist_entries() -> list[str]:
    raw = os.environ.get("WORKSPACE_RESEARCH_ALLOWLIST", "").strip()
    if not raw:
        return list(DEFAULT_WORKSPACE_ALLOWLIST)
    entries = [item.strip().replace("\\", "/") for item in re.split(r"[;,]", raw) if item.strip()]
    return entries or list(DEFAULT_WORKSPACE_ALLOWLIST)


def _workspace_allowed_paths(root: Path) -> list[tuple[str, Path]]:
    allowed: list[tuple[str, Path]] = []
    for entry in _workspace_allowlist_entries():
        candidate = (root / entry).resolve()
        try:
            candidate.relative_to(root)
        except ValueError:
            continue
        if candidate.exists():
            allowed.append((entry.replace("\\", "/"), candidate))
    return allowed


def _workspace_scope_matches(relative_path: str, scope: str) -> bool:
    prefixes = WORKSPACE_SCOPE_PREFIXES.get(scope, ())
    if not prefixes:
        return True
    return any(relative_path == prefix or relative_path.startswith(f"{prefix}/") for prefix in prefixes)


def _workspace_text_file(path: Path) -> bool:
    if not path.is_file():
        return False
    if path.suffix.lower() not in WORKSPACE_TEXT_SUFFIXES:
        return False
    try:
        return path.stat().st_size <= WORKSPACE_MAX_FILE_BYTES
    except OSError:
        return False


def _workspace_tokens(query: str) -> list[str]:
    tokens = []
    for token in re.findall(r"[A-Za-z0-9#._/-]+", query.lower()):
        if len(token) < 3 and not token.startswith("#"):
            continue
        if token in WORKSPACE_STOPWORDS:
            continue
        tokens.append(token)
    return tokens[:8]


def _workspace_snippet(text: str, token: str) -> str:
    lowered = text.lower()
    index = lowered.find(token.lower())
    if index < 0:
        snippet = text.strip().replace("\n", " ")
        return snippet[:180] if len(snippet) > 180 else snippet
    start = max(0, index - 80)
    end = min(len(text), index + 160)
    snippet = text[start:end].replace("\n", " ").strip()
    if start > 0:
        snippet = f"...{snippet}"
    if end < len(text):
        snippet = f"{snippet}..."
    return snippet


def _workspace_direct_path_from_query(root: Path, query: str) -> tuple[str, Path] | None:
    path_candidates = re.findall(
        r"(?:\.handoff/)?[A-Za-z0-9._-]+(?:/[A-Za-z0-9._-]+)+\.(?:md|txt|json|yaml|yml|py|ts|tsx|js)",
        query,
    )
    allowed_map = {entry.replace("\\", "/"): path for entry, path in _workspace_allowed_paths(root)}
    for candidate in path_candidates:
        normalized = candidate.strip().lstrip("./").replace("\\", "/")
        for allowed_entry, allowed_path in allowed_map.items():
            if normalized == allowed_entry or normalized.startswith(f"{allowed_entry}/"):
                resolved = (root / normalized).resolve()
                try:
                    resolved.relative_to(root)
                except ValueError:
                    continue
                if resolved.exists() and _workspace_text_file(resolved):
                    return normalized, resolved
    return None


def _workspace_file_preview(relative_path: str, path: Path) -> str:
    text = path.read_text(encoding="utf-8", errors="ignore")
    preview = text[:4000].strip()
    if len(text) > 4000:
        preview = f"{preview}\n\n[truncated]"
    return (
        f"Workspace file preview for {relative_path}\n\n"
        f"Source: {_workspace_source_type(relative_path)}\n\n"
        f"{preview}"
    )


def _web_fetch_text(url: str) -> str:
    request = urllib.request.Request(url, headers={"User-Agent": WEB_RESEARCH_USER_AGENT})
    with urllib.request.urlopen(request, timeout=WEB_RESEARCH_TIMEOUT_SECONDS) as response:
        return response.read().decode("utf-8", errors="ignore")


def _web_strip_html(raw_html: str) -> str:
    text = re.sub(r"<[^>]+>", " ", raw_html)
    text = html.unescape(text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def _web_decode_result_url(raw_href: str) -> str:
    href = html.unescape(raw_href).strip()
    if href.startswith("//"):
        href = f"https:{href}"
    parsed = urllib.parse.urlparse(href)
    if "duckduckgo.com" not in parsed.netloc:
        return href
    query = urllib.parse.parse_qs(parsed.query)
    target = query.get("uddg", [None])[0]
    if not target:
        return href
    decoded = urllib.parse.unquote(target).strip()
    return decoded or href


def _web_direct_url_from_query(query: str) -> str | None:
    explicit = re.search(r"https?://[^\s)]+", query)
    if explicit:
        return explicit.group(0).rstrip(".,)")

    domain_match = re.search(r"\b(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,}(?:/[^\s)]*)?", query)
    if not domain_match:
        return None
    candidate = domain_match.group(0).rstrip(".,)")
    return f"https://{candidate}"


def _web_meta_content(page_html: str, key: str) -> str | None:
    patterns = [
        rf'<meta[^>]+name="{re.escape(key)}"[^>]+content="(?P<content>[^"]+)"',
        rf'<meta[^>]+property="{re.escape(key)}"[^>]+content="(?P<content>[^"]+)"',
        rf'<meta[^>]+content="(?P<content>[^"]+)"[^>]+name="{re.escape(key)}"',
        rf'<meta[^>]+content="(?P<content>[^"]+)"[^>]+property="{re.escape(key)}"',
    ]
    for pattern in patterns:
        match = re.search(pattern, page_html, re.I)
        if match:
            value = _web_strip_html(match.group("content"))
            if value:
                return value
    return None


def _web_direct_page_summary(url: str) -> str:
    page_html = _web_fetch_text(url)
    title_match = re.search(r"<title>(?P<title>.*?)</title>", page_html, re.I | re.S)
    title = _web_strip_html(title_match.group("title")) if title_match else url
    description = _web_meta_content(page_html, "description") or _web_meta_content(page_html, "og:description") or ""
    if len(description) > WEB_RESEARCH_DIRECT_MAX_CHARS:
        description = f"{description[:WEB_RESEARCH_DIRECT_MAX_CHARS].rstrip()}..."

    lines = [f"Web research for \"{url}\"", "", "External web source (not store-authoritative):", ""]
    lines.append(f"1. {title}")
    lines.append("   - Source: direct public web page")
    lines.append(f"   - URL: {url}")
    if description:
        lines.append(f"   - Evidence: {description}")
    lines.append("")
    lines.append("Treat this page as external evidence until it is checked against store data or first-party docs.")
    return "\n".join(lines)


def _public_browser_base_command() -> list[str]:
    raw = os.environ.get("AGENT_BROWSER_CMD", "").strip()
    parts = shlex.split(raw) if raw else []
    executable = parts[0] if parts else ""

    # Treat AGENT_BROWSER_CMD as an executable path only. The wrapper owns the
    # rest of the CLI shape, which avoids drift between incompatible versions.
    if executable in {"", "agent-browser"}:
        for candidate in PREFERRED_AGENT_BROWSER_PATHS:
            if Path(candidate).is_file():
                executable = candidate
                break

    if not executable:
        executable = "agent-browser"

    return [executable]


def _public_browser_allowed_domains(url: str) -> str:
    host = urllib.parse.urlparse(url).netloc.lower()
    host = host.split("@")[-1].split(":")[0]
    if host.startswith("www."):
        bare = host[4:]
        return f"{host},{bare}"
    return f"{host},www.{host}"


def _public_browser_launch_args() -> str:
    return os.environ.get("PUBLIC_BROWSER_ARGS", DEFAULT_PUBLIC_BROWSER_ARGS).strip()


def _run_public_browser_command(*, session: str, allowed_domains: str, args: list[str]) -> str:
    command = [
        *_public_browser_base_command(),
        "--session",
        session,
        "--allowed-domains",
        allowed_domains,
        "--max-output",
        str(PUBLIC_BROWSER_MAX_TEXT_CHARS),
        "--content-boundaries",
        "--args",
        _public_browser_launch_args(),
        *args,
    ]
    try:
        completed = subprocess.run(
            command,
            check=True,
            capture_output=True,
            text=True,
            timeout=60,
        )
    except FileNotFoundError as error:
        raise RuntimeError("Public browser research is not installed on this runtime.") from error
    except subprocess.CalledProcessError as error:
        detail = (error.stderr or error.stdout or "").strip()
        raise RuntimeError(detail or "Public browser research failed.") from error
    except subprocess.TimeoutExpired as error:
        raise RuntimeError("Public browser research timed out.") from error
    return (completed.stdout or "").strip()


def _restart_public_browser_daemon_if_needed() -> None:
    command = [
        *_public_browser_base_command(),
        "close",
        "--all",
    ]
    try:
        subprocess.run(
            command,
            check=False,
            capture_output=True,
            text=True,
            timeout=30,
        )
    except Exception:
        pass


def run_public_browser_research(*, query: str) -> str:
    target_url = _web_direct_url_from_query(query.strip())
    if target_url is None:
        raise RuntimeError("Need a specific public page or domain for browser research.")

    session = f"ownerbot-public-{uuid.uuid4().hex[:8]}"
    allowed_domains = _public_browser_allowed_domains(target_url)
    title = ""
    final_url = target_url
    text = ""

    try:
        _restart_public_browser_daemon_if_needed()
        _run_public_browser_command(session=session, allowed_domains=allowed_domains, args=["open", target_url])
        _run_public_browser_command(session=session, allowed_domains=allowed_domains, args=["wait", str(PUBLIC_BROWSER_WAIT_MS)])
        title = _run_public_browser_command(session=session, allowed_domains=allowed_domains, args=["get", "title"])
        current_url = _run_public_browser_command(session=session, allowed_domains=allowed_domains, args=["get", "url"])
        if current_url:
            final_url = current_url.splitlines()[-1].strip()
        text = _run_public_browser_command(session=session, allowed_domains=allowed_domains, args=["get", "text", "body"])
    finally:
        try:
            _run_public_browser_command(session=session, allowed_domains=allowed_domains, args=["close"])
        except RuntimeError:
            pass

    visible_text = re.sub(r"\s+", " ", text).strip()
    if len(visible_text) > PUBLIC_BROWSER_MAX_TEXT_CHARS:
        visible_text = f"{visible_text[:PUBLIC_BROWSER_MAX_TEXT_CHARS].rstrip()}..."

    lines = [f'Public browser evidence for "{target_url}"', "", "External web source (browser-rendered, not store-authoritative):", ""]
    lines.append(f"1. {title or final_url}")
    lines.append("   - Source: public browser research")
    lines.append(f"   - URL: {final_url}")
    if visible_text:
        lines.append(f"   - Visible text: {visible_text}")
    lines.append("")
    lines.append("Treat this page as external evidence until it is checked against store data or first-party docs.")
    return "\n".join(lines)


def run_web_research(*, query: str, limit: int = 3) -> str:
    normalized_query = query.strip()
    if not normalized_query:
        raise RuntimeError("Need a specific public-web question to research first.")

    direct_url = _web_direct_url_from_query(normalized_query)
    if direct_url is not None:
        try:
            return _web_direct_page_summary(direct_url)
        except urllib.error.URLError:
            pass
        except Exception:
            pass

    search_url = f"{WEB_RESEARCH_SEARCH_URL}?{urllib.parse.urlencode({'q': normalized_query})}"
    try:
        search_html = _web_fetch_text(search_url)
    except urllib.error.URLError as error:
        raise RuntimeError("Public web search is unavailable right now.") from error
    except Exception as error:
        raise RuntimeError("Public web search failed right now.") from error

    pattern = re.compile(
        r'<a rel="nofollow" class="result__a" href="(?P<href>[^"]+)">(?P<title>.*?)</a>(?P<body>.*?)(?=<a rel="nofollow" class="result__a"|$)',
        re.S,
    )

    results: list[tuple[str, str, str]] = []
    for match in pattern.finditer(search_html):
        title = _web_strip_html(match.group("title"))
        url = _web_decode_result_url(match.group("href"))
        if not title or not url.startswith(("http://", "https://")):
            continue
        snippet_match = re.search(r'<a class="result__snippet" href="[^"]+">(?P<snippet>.*?)</a>', match.group("body"), re.S)
        snippet = _web_strip_html(snippet_match.group("snippet")) if snippet_match else ""
        if len(snippet) > WEB_RESEARCH_MAX_SNIPPET_CHARS:
            snippet = f"{snippet[:WEB_RESEARCH_MAX_SNIPPET_CHARS].rstrip()}..."
        results.append((title, url, snippet))
        if len(results) >= max(1, min(limit, 5)):
            break

    if not results:
        return (
            f'Web research for "{normalized_query}"\n\n'
            "I couldn't find a grounded public-web result right now. Try a more specific query."
        )

    lines = [f'Web research for "{normalized_query}"', "", "External web sources (not store-authoritative):", ""]
    for index, (title, url, snippet) in enumerate(results, start=1):
        lines.append(f"{index}. {title}")
        lines.append(f"   - Source: public web search")
        lines.append(f"   - URL: {url}")
        if snippet:
            lines.append(f"   - Evidence: {snippet}")
    lines.append("")
    lines.append("Treat web sources as external claims until they are checked against store data or first-party docs.")
    return "\n".join(lines)


def run_workspace_research(*, query: str, scope: str = "docs", limit: int = 3) -> str:
    root = _workspace_root()
    if not root.is_dir():
        raise RuntimeError("Workspace root is unavailable right now.")

    normalized_scope = scope if scope in {"docs", "code", "all"} else "docs"
    direct_path = _workspace_direct_path_from_query(root, query)
    if direct_path is not None:
        relative_path, path = direct_path
        if not _workspace_scope_matches(relative_path, normalized_scope):
            raise RuntimeError("That workspace path is outside the approved scope for this request.")
        return _workspace_file_preview(relative_path, path)

    tokens = _workspace_tokens(query)
    if not tokens:
        raise RuntimeError("Need a more specific repo or docs question to search the workspace.")

    matches: list[tuple[int, str, str, str]] = []
    for relative_entry, allowed_path in _workspace_allowed_paths(root):
        relative_entry = relative_entry.strip("/")
        if allowed_path.is_file():
            relative_path = relative_entry
            if not _workspace_scope_matches(relative_path, normalized_scope):
                continue
            if not _workspace_text_file(allowed_path):
                continue
            text = allowed_path.read_text(encoding="utf-8", errors="ignore")
            score = _workspace_score_match(relative_path, text, tokens)
            if score > 0:
                matches.append((score, relative_path, _workspace_snippet(text, tokens[0]), _workspace_source_type(relative_path)))
            continue

        for path in allowed_path.rglob("*"):
            if any(part in {"node_modules", ".git", "__pycache__"} for part in path.parts):
                continue
            if not _workspace_text_file(path):
                continue
            relative_path = path.relative_to(root).as_posix()
            if not _workspace_scope_matches(relative_path, normalized_scope):
                continue
            text = path.read_text(encoding="utf-8", errors="ignore")
            score = _workspace_score_match(relative_path, text, tokens)
            if score > 0:
                matches.append((score, relative_path, _workspace_snippet(text, tokens[0]), _workspace_source_type(relative_path)))

    matches.sort(key=lambda item: (-item[0], item[1]))
    if not matches:
        return (
            f"Workspace evidence for \"{query}\" ({normalized_scope})\n\n"
            "I didn't find a grounded match in the approved workspace paths. "
            "Try a more specific doc, operation, or code term."
        )

    lines = [f'Workspace evidence for "{query}" ({normalized_scope})', ""]
    for index, (_score, relative_path, snippet, source_type) in enumerate(matches[: max(1, min(limit, 5))], start=1):
        lines.append(f"{index}. {relative_path}")
        lines.append(f"   - Source: {source_type}")
        lines.append(f"   - Evidence: {snippet}")
    lines.append("")
    lines.append("Use workspace evidence as internal reference, not as live store state.")
    return "\n".join(lines)


def _workspace_score_match(relative_path: str, text: str, tokens: list[str]) -> int:
    score = 0
    lowered_path = relative_path.lower()
    lowered_text = text.lower()
    for token in tokens:
        if token in lowered_path:
            score += 5
        count = lowered_text.count(token)
        if count > 0:
            score += min(count, 5)
    return score


def _workspace_source_type(relative_path: str) -> str:
    if relative_path.startswith("docs/operations/"):
        return "workspace doc (operations)"
    if relative_path.startswith("docs/engineering/"):
        return "workspace doc (engineering)"
    if relative_path.startswith("research/"):
        return "workspace research note"
    if relative_path.startswith(".handoff/"):
        return "workspace handoff record"
    return "workspace source"


def render_status_result(response: dict[str, Any]) -> str:
    decision = response.get("decision")
    if decision == "allow":
        result = response.get("result")
        if isinstance(result, dict):
            text = result.get("text")
            if isinstance(text, str) and text.strip():
                return text.strip()
        raise RuntimeError("Store status response was incomplete.")
    if decision == "deny":
        return _graceful_block_message("I can't check the store status right now.", response.get("message"))
    if decision == "pending":
        return "Store status is queued right now. Try again in a moment."
    raise RuntimeError("Unexpected store status decision from policy service.")


def render_attention_result(response: dict[str, Any]) -> str:
    decision = response.get("decision")
    if decision == "allow":
        result = response.get("result")
        if isinstance(result, dict):
            text = result.get("text")
            if isinstance(text, str) and text.strip():
                return text.strip()
        raise RuntimeError("Attention response was incomplete.")
    if decision == "deny":
        return _graceful_block_message("I can't check the operator attention queue right now.", response.get("message"))
    if decision == "pending":
        return "Operator attention is queued right now. Try again in a moment."
    raise RuntimeError("Unexpected attention decision from policy service.")


def render_brief_context_result(response: dict[str, Any]) -> str:
    decision = response.get("decision")
    if decision == "allow":
        result = response.get("result")
        if isinstance(result, dict):
            text = result.get("text")
            if isinstance(text, str) and text.strip():
                return text.strip()
        raise RuntimeError("Brief context response was incomplete.")
    if decision == "deny":
        return _graceful_block_message("I can't load the latest brief context right now.", response.get("message"))
    if decision == "pending":
        return "Latest brief context is queued right now. Try again in a moment."
    raise RuntimeError("Unexpected brief context decision from policy service.")


def render_changes_result(response: dict[str, Any]) -> str:
    decision = response.get("decision")
    if decision == "allow":
        result = response.get("result")
        if isinstance(result, dict):
            text = result.get("text")
            if isinstance(text, str) and text.strip():
                return text.strip()
        raise RuntimeError("Changes response was incomplete.")
    if decision == "deny":
        return _graceful_block_message("I can't compare store changes right now.", response.get("message"))
    if decision == "pending":
        return "Store change tracking is queued right now. Try again in a moment."
    raise RuntimeError("Unexpected changes decision from policy service.")


def render_get_result(response: dict[str, Any]) -> str:
    decision = response.get("decision")
    if decision == "allow":
        result = response.get("result")
        if isinstance(result, dict):
            text = result.get("text")
            if isinstance(text, str) and text.strip():
                return text.strip()
        raise RuntimeError("Detail lookup response was incomplete.")
    if decision == "deny":
        return _graceful_block_message("I can't load that store detail right now.", response.get("message"))
    if decision == "pending":
        return "That store detail is queued right now. Try again in a moment."
    raise RuntimeError("Unexpected detail lookup decision from policy service.")


def render_products_result(response: dict[str, Any]) -> str:
    decision = response.get("decision")
    if decision == "allow":
        result = response.get("result")
        if isinstance(result, dict):
            text = result.get("text")
            if isinstance(text, str) and text.strip():
                return text.strip()
        raise RuntimeError("Products response was incomplete.")
    if decision == "deny":
        return _graceful_block_message("I can't list products right now.", response.get("message"))
    if decision == "pending":
        return "Products are queued right now. Try again in a moment."
    raise RuntimeError("Unexpected products decision from policy service.")


def render_inventory_result(response: dict[str, Any]) -> str:
    decision = response.get("decision")
    if decision == "allow":
        result = response.get("result")
        if isinstance(result, dict):
            text = result.get("text")
            if isinstance(text, str) and text.strip():
                return text.strip()
        raise RuntimeError("Inventory response was incomplete.")
    if decision == "deny":
        return _graceful_block_message("I can't check inventory right now.", response.get("message"))
    if decision == "pending":
        return "Inventory is queued right now. Try again in a moment."
    raise RuntimeError("Unexpected inventory decision from policy service.")


def render_metrics_result(response: dict[str, Any]) -> str:
    decision = response.get("decision")
    if decision == "allow":
        result = response.get("result")
        if isinstance(result, dict):
            text = result.get("text")
            if isinstance(text, str) and text.strip():
                return text.strip()
        raise RuntimeError("Metrics response was incomplete.")
    if decision == "deny":
        return _graceful_block_message("I can't pull store metrics right now.", response.get("message"))
    if decision == "pending":
        return "Store metrics are queued right now. Try again in a moment."
    raise RuntimeError("Unexpected metrics decision from policy service.")


def render_orders_result(response: dict[str, Any]) -> str:
    decision = response.get("decision")
    if decision == "allow":
        result = response.get("result")
        if isinstance(result, dict):
            text = result.get("text")
            if isinstance(text, str) and text.strip():
                return text.strip()
        raise RuntimeError("Orders response was incomplete.")
    if decision == "deny":
        return _graceful_block_message("I can't list orders right now.", response.get("message"))
    if decision == "pending":
        return "Orders are queued right now. Try again in a moment."
    raise RuntimeError("Unexpected orders decision from policy service.")


def render_search_result(response: dict[str, Any]) -> str:
    decision = response.get("decision")
    if decision == "allow":
        result = response.get("result")
        if isinstance(result, dict):
            text = result.get("text")
            if isinstance(text, str) and text.strip():
                return text.strip()
        raise RuntimeError("Search response was incomplete.")
    if decision == "deny":
        return _graceful_block_message("I can't search the store right now.", response.get("message"))
    if decision == "pending":
        return "Store search is queued right now. Try again in a moment."
    raise RuntimeError("Unexpected search decision from policy service.")


def render_sync_result(response: dict[str, Any]) -> str:
    decision = response.get("decision")
    if decision == "pending":
        return (
            "Sync started successfully. The durable workflow now owns the run and "
            "will deliver the updated brief to Telegram automatically when it finishes. "
            "Do not inspect local files or guess the outcome."
        )
    if decision == "deny":
        return _graceful_block_message("I can't start a store refresh right now.", response.get("message"))
    if decision == "allow":
        return "Store refresh was accepted."
    raise RuntimeError("Unexpected sync decision from policy service.")


async def shopify_status_handler(args: dict[str, Any], **kwargs: Any) -> str:
    del args
    response = execute_policy_operation(
        "shopify.status",
        input_payload={},
        task_id=kwargs.get("task_id"),
        honcho_session_key=kwargs.get("honcho_session_key"),
    )
    return render_status_result(response)


async def shopify_attention_handler(args: dict[str, Any], **kwargs: Any) -> str:
    try:
        response = execute_policy_operation(
            "shopify.attention",
            input_payload={
                **(
                    {"orderAgeHours": args.get("order_age_hours")}
                    if isinstance(args.get("order_age_hours"), int)
                    else {}
                ),
            },
            task_id=kwargs.get("task_id"),
            honcho_session_key=kwargs.get("honcho_session_key"),
        )
        return render_attention_result(response)
    except RuntimeError as error:
        return _graceful_runtime_message("I couldn't fetch the operator attention queue right now.", error)


async def shopify_brief_context_handler(args: dict[str, Any], **kwargs: Any) -> str:
    del args
    try:
        response = execute_policy_operation(
            "shopify.briefContext",
            input_payload={},
            task_id=kwargs.get("task_id"),
            honcho_session_key=kwargs.get("honcho_session_key"),
        )
        return render_brief_context_result(response)
    except RuntimeError as error:
        return _graceful_runtime_message("I couldn't load the latest brief context right now.", error)


async def shopify_changes_handler(args: dict[str, Any], **kwargs: Any) -> str:
    try:
        focus = args.get("focus")
        response = execute_policy_operation(
            "shopify.changes",
            input_payload={
                **({"focus": focus} if focus in {"overview", "sales", "inventory", "issues"} else {}),
            },
            task_id=kwargs.get("task_id"),
            honcho_session_key=kwargs.get("honcho_session_key"),
        )
        return render_changes_result(response)
    except RuntimeError as error:
        return _graceful_runtime_message("I couldn't compare store changes right now.", error)


async def shopify_get_handler(args: dict[str, Any], **kwargs: Any) -> str:
    try:
        resource = args.get("resource")
        response = execute_policy_operation(
            "shopify.get",
            input_payload={
                "query": args.get("query"),
                **({"resource": resource} if resource in {"auto", "order", "product", "inventory"} else {}),
                **({"first": args.get("limit")} if isinstance(args.get("limit"), int) else {}),
            },
            task_id=kwargs.get("task_id"),
            honcho_session_key=kwargs.get("honcho_session_key"),
        )
        return render_get_result(response)
    except RuntimeError as error:
        return _graceful_runtime_message("I couldn't load that store detail right now.", error)


async def shopify_products_handler(args: dict[str, Any], **kwargs: Any) -> str:
    try:
        response = execute_policy_operation(
            "shopify.products",
            input_payload={
                "first": args.get("limit", 10),
                **({"query": args.get("query")} if isinstance(args.get("query"), str) and args.get("query").strip() else {}),
            },
            task_id=kwargs.get("task_id"),
            honcho_session_key=kwargs.get("honcho_session_key"),
        )
        return render_products_result(response)
    except RuntimeError as error:
        return _graceful_runtime_message("I couldn't fetch products right now.", error)


async def shopify_inventory_handler(args: dict[str, Any], **kwargs: Any) -> str:
    try:
        response = execute_policy_operation(
            "shopify.inventory",
            input_payload={
                "first": args.get("limit", 10),
                **({"query": args.get("query")} if isinstance(args.get("query"), str) and args.get("query").strip() else {}),
            },
            task_id=kwargs.get("task_id"),
            honcho_session_key=kwargs.get("honcho_session_key"),
        )
        return render_inventory_result(response)
    except RuntimeError as error:
        return _graceful_runtime_message("I couldn't fetch inventory right now.", error)


async def shopify_metrics_handler(args: dict[str, Any], **kwargs: Any) -> str:
    try:
        mode = args.get("mode")
        response = execute_policy_operation(
            "shopify.metrics",
            input_payload={
                **({"mode": mode} if mode in {"overview", "sales", "top_products"} else {}),
                **({"windowDays": args.get("window_days")} if isinstance(args.get("window_days"), int) else {}),
                **({"compareDays": args.get("compare_days")} if isinstance(args.get("compare_days"), int) else {}),
                **({"topN": args.get("top_n")} if isinstance(args.get("top_n"), int) else {}),
            },
            task_id=kwargs.get("task_id"),
            honcho_session_key=kwargs.get("honcho_session_key"),
        )
        return render_metrics_result(response)
    except RuntimeError as error:
        return _graceful_runtime_message("I couldn't pull store metrics right now.", error)


async def shopify_orders_handler(args: dict[str, Any], **kwargs: Any) -> str:
    status = args.get("status")
    query = args.get("query")
    try:
        response = execute_policy_operation(
            "shopify.orders",
            input_payload={
                "first": args.get("limit", 10),
                **({"status": status} if status in {"open", "closed", "any"} else {}),
                **({"query": query} if isinstance(query, str) and query.strip() else {}),
            },
            task_id=kwargs.get("task_id"),
            honcho_session_key=kwargs.get("honcho_session_key"),
        )
        return render_orders_result(response)
    except RuntimeError as error:
        return _graceful_runtime_message("I couldn't fetch orders right now.", error)


async def shopify_search_handler(args: dict[str, Any], **kwargs: Any) -> str:
    try:
        resources = args.get("resources")
        response = execute_policy_operation(
            "shopify.search",
            input_payload={
                "query": args.get("query"),
                "first": args.get("limit", 3),
                **(
                    {"resources": resources}
                    if isinstance(resources, list) and all(isinstance(item, str) for item in resources) and len(resources) > 0
                    else {}
                ),
            },
            task_id=kwargs.get("task_id"),
            honcho_session_key=kwargs.get("honcho_session_key"),
        )
        return render_search_result(response)
    except RuntimeError as error:
        return _graceful_runtime_message("I couldn't search the store right now.", error)


async def shopify_sync_handler(args: dict[str, Any], **kwargs: Any) -> str:
    del args
    response = execute_policy_operation(
        "shopify.syncNow",
        input_payload={"triggeredBy": "manual"},
        task_id=kwargs.get("task_id"),
        honcho_session_key=kwargs.get("honcho_session_key"),
    )
    return render_sync_result(response)


async def workspace_research_handler(args: dict[str, Any], **kwargs: Any) -> str:
    del kwargs
    try:
        query = args.get("query")
        if not isinstance(query, str) or not query.strip():
            raise RuntimeError("Need a specific docs or repo question first.")
        scope = args.get("scope")
        limit = args.get("limit")
        return run_workspace_research(
            query=query.strip(),
            scope=scope if isinstance(scope, str) else "docs",
            limit=limit if isinstance(limit, int) else 3,
        )
    except RuntimeError as error:
        return _graceful_runtime_message("I couldn't inspect the approved workspace right now.", error)


async def web_research_handler(args: dict[str, Any], **kwargs: Any) -> str:
    del kwargs
    try:
        query = args.get("query")
        if not isinstance(query, str) or not query.strip():
            raise RuntimeError("Need a specific public-web question first.")
        limit = args.get("limit")
        return run_web_research(
            query=query.strip(),
            limit=limit if isinstance(limit, int) else 3,
        )
    except RuntimeError as error:
        return _graceful_runtime_message("I couldn't research the public web right now.", error)


async def public_browser_research_handler(args: dict[str, Any], **kwargs: Any) -> str:
    del kwargs
    try:
        query = args.get("query")
        if not isinstance(query, str) or not query.strip():
            raise RuntimeError("Need a specific public page or domain first.")
        return run_public_browser_research(query=query.strip())
    except RuntimeError as error:
        return _graceful_runtime_message("I couldn't inspect that public page right now.", error)


def register_tools(ctx) -> None:
    ctx.register_tool(
        name="workspace_research",
        toolset="research",
        schema={
            "name": "workspace_research",
            "description": (
                "Search approved repo docs and source files for internal product, operations, and implementation context. "
                "Use this for questions about our docs, rollback/runbooks, research notes, or repo implementation shape. "
                "This is workspace evidence only, not live store state."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "The docs or repo question to investigate.",
                    },
                    "scope": {
                        "type": "string",
                        "description": "Optional workspace slice to search first.",
                        "enum": ["docs", "code", "all"],
                    },
                    "limit": {
                        "type": "integer",
                        "description": "Maximum matches to return. Defaults to 3.",
                        "minimum": 1,
                        "maximum": 5,
                    },
                },
                "required": ["query"],
                "additionalProperties": False,
            },
        },
        handler=workspace_research_handler,
        requires_env=[],
        is_async=True,
        description="Search approved workspace docs and source files for internal evidence.",
        emoji="books",
    )
    ctx.register_tool(
        name="web_research",
        toolset="research",
        schema={
            "name": "web_research",
            "description": (
                "Search the public web for external policy, competitor, and market context. "
                "Returns source-labeled external evidence only. "
                "Do not treat this as store-authoritative fact."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "The public-web question to research.",
                    },
                    "limit": {
                        "type": "integer",
                        "description": "Maximum sources to return. Defaults to 3.",
                        "minimum": 1,
                        "maximum": 5,
                    },
                },
                "required": ["query"],
                "additionalProperties": False,
            },
        },
        handler=web_research_handler,
        requires_env=[],
        is_async=True,
        description="Search the public web and return source-labeled external evidence.",
        emoji="globe_with_meridians",
    )
    ctx.register_tool(
        name="public_browser_research",
        toolset="research",
        schema={
            "name": "public_browser_research",
            "description": (
                "Inspect one specific public page or domain with a bounded headless browser. "
                "Use this for direct page claims on a specific site or JS-heavy public pages. "
                "This is read-only external evidence, not store-authoritative fact."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "The specific public page or domain to inspect.",
                    }
                },
                "required": ["query"],
                "additionalProperties": False,
            },
        },
        handler=public_browser_research_handler,
        requires_env=[],
        is_async=True,
        description="Inspect a specific public page or domain with a bounded headless browser.",
        emoji="compass",
    )
    ctx.register_tool(
        name="shopify_brief_context",
        toolset="shopify",
        schema={
            "name": "shopify_brief_context",
            "description": (
                "Load the latest brief context that Ownerbot already sent, including the top flagged issues. "
                "Use this when the owner refers to 'that issue', yesterday's brief, or a recently flagged problem "
                "without naming the exact order or product."
            ),
            "parameters": {
                "type": "object",
                "properties": {},
                "additionalProperties": False,
            },
        },
        handler=shopify_brief_context_handler,
        requires_env=["POLICY_BROKER_URL"],
        is_async=True,
        description="Load the latest brokered brief context for continuity-aware follow-ups.",
        emoji="memo",
    )
    ctx.register_tool(
        name="shopify_changes",
        toolset="shopify",
        schema={
            "name": "shopify_changes",
            "description": (
                "Compare the latest trusted Shopify snapshot and brief state to the prior stored baseline. "
                "Use this when the owner asks what changed since yesterday, what got better or worse, "
                "whether inventory risk changed, or whether the issue queue changed."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "focus": {
                        "type": "string",
                        "description": "Optional change focus.",
                        "enum": ["overview", "sales", "inventory", "issues"],
                    },
                },
                "additionalProperties": False,
            },
        },
        handler=shopify_changes_handler,
        requires_env=["POLICY_BROKER_URL"],
        is_async=True,
        description="Compare brokered Shopify change state against the prior stored baseline.",
        emoji="delta",
    )
    ctx.register_tool(
        name="shopify_get",
        toolset="shopify",
        schema={
            "name": "shopify_get",
            "description": (
                "Load one concrete Shopify entity detail through the brokered local domain service. "
                "Use this for single order numbers, named product drill-downs, and inventory detail lookups."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "Exact order number, product name, or inventory target to inspect.",
                    },
                    "resource": {
                        "type": "string",
                        "description": "Optional detail family hint.",
                        "enum": ["auto", "order", "product", "inventory"],
                    },
                    "limit": {
                        "type": "integer",
                        "description": "Optional cap on returned matches for ambiguous detail lookups.",
                        "minimum": 1,
                        "maximum": 10,
                    },
                },
                "required": ["query"],
                "additionalProperties": False,
            },
        },
        handler=shopify_get_handler,
        requires_env=["POLICY_BROKER_URL"],
        is_async=True,
        description="Inspect one brokered Shopify order, product, or inventory detail target.",
        emoji="mag",
    )
    ctx.register_tool(
        name="shopify_attention",
        toolset="shopify",
        schema={
            "name": "shopify_attention",
            "description": (
                "Fetch the brokered operator attention queue for the owner's store. "
                "Use this when the owner asks what needs attention, what they should do first, "
                "or asks for an operator-style triage summary."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "order_age_hours": {
                        "type": "integer",
                        "description": "Optional threshold for aging open orders. Defaults to 48 hours.",
                        "minimum": 1,
                        "maximum": 168,
                    },
                },
                "additionalProperties": False,
            },
        },
        handler=shopify_attention_handler,
        requires_env=["POLICY_BROKER_URL"],
        is_async=True,
        description="Fetch the brokered Shopify operator attention queue.",
        emoji="alert",
    )
    ctx.register_tool(
        name="shopify_status",
        toolset="shopify",
        schema={
            "name": "shopify_status",
            "description": (
                "Fetch the current Shopify store status and health summary for the owner. "
                "Use this whenever the owner asks how the store is doing, whether sync is healthy, "
                "or what the current alerts/status are."
            ),
            "parameters": {
                "type": "object",
                "properties": {},
                "additionalProperties": False,
            },
        },
        handler=shopify_status_handler,
        requires_env=["POLICY_BROKER_URL"],
        is_async=True,
        description="Fetch the current brokered Shopify store status summary.",
        emoji="store",
    )
    ctx.register_tool(
        name="shopify_search",
        toolset="shopify",
        schema={
            "name": "shopify_search",
            "description": (
                "Search across the owner's Shopify store using one brokered query that can inspect products, "
                "orders, and inventory together. Use this for broader store questions, named product/order lookups, "
                "and when a natural follow-up does not fit a single narrow read tool."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "Search phrase or Shopify-style filter to run across the store.",
                    },
                    "resources": {
                        "type": "array",
                        "description": "Optional resource families to search. Defaults to products, orders, and inventory.",
                        "items": {
                            "type": "string",
                            "enum": ["products", "orders", "inventory"],
                        },
                        "minItems": 1,
                        "maxItems": 3,
                    },
                    "limit": {
                        "type": "integer",
                        "description": "Maximum matches per resource family. Defaults to 3 and should stay small for chat readability.",
                        "minimum": 1,
                        "maximum": 10,
                    },
                },
                "required": ["query"],
                "additionalProperties": False,
            },
        },
        handler=shopify_search_handler,
        requires_env=["POLICY_BROKER_URL"],
        is_async=True,
        description="Search brokered Shopify products, orders, and inventory in one step.",
        emoji="search",
    )
    ctx.register_tool(
        name="shopify_sync",
        toolset="shopify",
        schema={
            "name": "shopify_sync",
            "description": (
                "Start the brokered durable Shopify refresh-and-brief workflow for the owner. "
                "Use this when the owner asks to sync, refresh, or brief the store. "
                "After calling it, acknowledge the run and wait for Telegram delivery instead of searching files or polling local state."
            ),
            "parameters": {
                "type": "object",
                "properties": {},
                "additionalProperties": False,
            },
        },
        handler=shopify_sync_handler,
        requires_env=["POLICY_BROKER_URL"],
        is_async=True,
        description="Start the durable brokered Shopify refresh-and-brief flow.",
        emoji="refresh",
    )
    ctx.register_tool(
        name="shopify_products",
        toolset="shopify",
        schema={
            "name": "shopify_products",
            "description": (
                "List the owner's Shopify products using the brokered local domain service. "
                "Use this when the owner asks what products they have or asks about a specific product by name."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "Optional Shopify product search string, such as title:hoodie.",
                    },
                    "limit": {
                        "type": "integer",
                        "description": "How many products to list. Defaults to 10 and should stay small for chat readability.",
                        "minimum": 1,
                        "maximum": 25,
                    },
                },
                "additionalProperties": False,
            },
        },
        handler=shopify_products_handler,
        requires_env=["POLICY_BROKER_URL"],
        is_async=True,
        description="List brokered Shopify products for the owner.",
        emoji="package",
    )
    ctx.register_tool(
        name="shopify_inventory",
        toolset="shopify",
        schema={
            "name": "shopify_inventory",
            "description": (
                "Inspect the owner's Shopify inventory watch or look up inventory for a specific product query. "
                "Use this when the owner asks how inventory is looking, how stock is looking, whether anything is low, "
                "what inventory health looks like, or drills into a low-stock issue. "
                "Call this before making current inventory claims."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "Optional Shopify product search string, such as title:hoodie.",
                    },
                    "limit": {
                        "type": "integer",
                        "description": "How many inventory rows to list. Defaults to 10 and should stay small for chat readability.",
                        "minimum": 1,
                        "maximum": 25,
                    },
                },
                "additionalProperties": False,
            },
        },
        handler=shopify_inventory_handler,
        requires_env=["POLICY_BROKER_URL"],
        is_async=True,
        description="Inspect brokered Shopify inventory watch and product stock.",
        emoji="boxes",
    )
    ctx.register_tool(
        name="shopify_metrics",
        toolset="shopify",
        schema={
            "name": "shopify_metrics",
            "description": (
                "Inspect brokered Shopify store metrics and trend comparisons from the latest trusted snapshots. "
                "Use this when the owner asks how sales are trending, how this period compares to the prior one, "
                "what is selling best, or what moved in the latest snapshot window."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "mode": {
                        "type": "string",
                        "description": "Optional metrics focus.",
                        "enum": ["overview", "sales", "top_products"],
                    },
                    "window_days": {
                        "type": "integer",
                        "description": "Optional current-window length in days. Defaults to 7.",
                        "minimum": 1,
                        "maximum": 30,
                    },
                    "compare_days": {
                        "type": "integer",
                        "description": "Optional prior-window length in days. Defaults to match window_days.",
                        "minimum": 1,
                        "maximum": 30,
                    },
                    "top_n": {
                        "type": "integer",
                        "description": "How many top movers to include. Defaults to 5.",
                        "minimum": 1,
                        "maximum": 10,
                    },
                },
                "additionalProperties": False,
            },
        },
        handler=shopify_metrics_handler,
        requires_env=["POLICY_BROKER_URL"],
        is_async=True,
        description="Inspect brokered Shopify metrics and top movers from trusted snapshots.",
        emoji="chart",
    )
    ctx.register_tool(
        name="shopify_orders",
        toolset="shopify",
        schema={
            "name": "shopify_orders",
            "description": (
                "List the owner's recent Shopify orders using the brokered local domain service. "
                "Use this when the owner asks for recent orders, open orders, or asks about a specific order by name."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "status": {
                        "type": "string",
                        "description": "Optional order status filter.",
                        "enum": ["open", "closed", "any"],
                    },
                    "limit": {
                        "type": "integer",
                        "description": "How many orders to list. Defaults to 10 and should stay small for chat readability.",
                        "minimum": 1,
                        "maximum": 25,
                    },
                    "query": {
                        "type": "string",
                        "description": "Optional Shopify order search string, such as name:#1001.",
                    },
                },
                "additionalProperties": False,
            },
        },
        handler=shopify_orders_handler,
        requires_env=["POLICY_BROKER_URL"],
        is_async=True,
        description="List brokered Shopify orders for the owner.",
        emoji="receipt",
    )
