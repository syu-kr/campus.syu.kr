# -*- coding: utf-8 -*-
"""Shared helpers for SYU public-data crawlers."""

from __future__ import annotations

import hashlib
import json
import os
import re
import tempfile
import time
from dataclasses import dataclass
from typing import Dict, List, Optional
from urllib.parse import urljoin, urlsplit, urlunsplit

import requests
from bs4 import BeautifulSoup

DEFAULT_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
}
MAX_HTML_BYTES = 2 * 1024 * 1024
REQUEST_ATTEMPTS = 3
_NOTICE_FIRST_PAGES = {
    "academic": "https://www.syu.ac.kr/academic/academic-notice/",
    "scholarship": "https://www.syu.ac.kr/academic/scholarship-information/scholarship-notice/",
}


def require_env(name: str) -> str:
    value = os.environ.get(name)
    if not value:
        raise RuntimeError(f"{name} environment variable is not configured")
    return value


@dataclass
class NoticeCrawlerConfig:
    category: str
    label: str
    base_url: str
    output_path: str
    default_author: str
    important_markers: tuple[str, ...] = ("[공지]", "[중요]", "[필독]")
    max_pages: int = 256


def generate_stable_id(prefix: str, *parts: str) -> str:
    key = "|".join(parts)
    hash_value = hashlib.md5(key.encode("utf-8")).hexdigest()[:12]
    return f"{prefix}-{hash_value}"


def legacy_notice_key(item: Dict[str, object]) -> str:
    title = re.sub(r"\s+", "", str(item.get("title", "")))
    date = str(item.get("date", "")).strip()
    author = re.sub(r"\s+", "", str(item.get("author", "")))
    return f"{title}|{date}|{author}"


def normalize_notice_url(url: str) -> str:
    split_url = urlsplit(url)
    path = re.sub(r"/+$", "", split_url.path)
    return urlunsplit((split_url.scheme, split_url.netloc, path, "", ""))


def notice_key(item: Dict[str, object]) -> str:
    url = str(item.get("url", "")).strip()
    if url:
        return normalize_notice_url(url)
    return legacy_notice_key(item)


def clean_notice_title(title: str, markers: tuple[str, ...]) -> str:
    cleaned = title
    for marker in markers:
        cleaned = cleaned.replace(marker, "")
    cleaned = re.sub(r"\bNEW\b", "", cleaned, flags=re.IGNORECASE)
    return re.sub(r"\s+", " ", cleaned).strip()


def is_valid_notice_item(item: Dict[str, object]) -> bool:
    date = str(item.get("date", ""))
    author = str(item.get("author", ""))
    title = str(item.get("title", ""))
    if not title:
        return False
    if not re.match(r"^\d{4}\.\d{2}\.\d{2}$", date):
        return False
    if re.match(r"^\d{4}\.\d{2}\.\d{2}$", author):
        return False
    if author.lower() == "file download":
        return False
    return True


def parse_int(value: str) -> int:
    digits = re.sub(r"[^0-9]", "", value or "")
    return int(digits) if digits else 0


def load_json_list(path: str) -> List[Dict[str, object]]:
    if not os.path.exists(path):
        return []

    with open(path, "r", encoding="utf-8") as file:
        data = json.load(file)

    return data if isinstance(data, list) else []


def write_json_atomic(path: str, data: object) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    directory = os.path.dirname(path) or "."

    with tempfile.NamedTemporaryFile(
        "w",
        encoding="utf-8",
        dir=directory,
        delete=False,
    ) as temp_file:
        json.dump(data, temp_file, ensure_ascii=False, indent=2)
        temp_file.write("\n")
        temp_path = temp_file.name

    os.replace(temp_path, path)


def request_soup(
    session: requests.Session,
    url: str,
    timeout: int = 10,
    max_bytes: int = MAX_HTML_BYTES,
    method: str = "GET",
    private_source: bool = False,
) -> Optional[BeautifulSoup]:
    target = "비공개 원본" if private_source else url
    redirect_options = {"allow_redirects": False} if private_source else {}
    for attempt in range(REQUEST_ATTEMPTS):
        response = None
        try:
            response = session.request(method, url, timeout=timeout, stream=True, **redirect_options)
            if response.status_code != 200:
                retrying = response.status_code >= 500 and attempt + 1 < REQUEST_ATTEMPTS
                level = "retry" if retrying else "warn"
                print(f"  [{level}] 요청 실패: {target} ({response.status_code})")
                if not retrying:
                    return None
                time.sleep(2**attempt)
                continue

            content_type = response.headers.get("Content-Type", "").lower()
            if "text/html" not in content_type and "application/xhtml+xml" not in content_type:
                detail = "" if private_source else f" ({content_type or 'unknown'})"
                print(f"  [warn] HTML이 아닌 응답: {target}{detail}")
                return None

            content_length = response.headers.get("Content-Length")
            if content_length and int(content_length) > max_bytes:
                print(f"  [warn] 응답이 너무 큽니다: {target}")
                return None

            chunks = []
            received = 0
            for chunk in response.iter_content(chunk_size=64 * 1024):
                received += len(chunk)
                if received > max_bytes:
                    print(f"  [warn] 응답이 너무 큽니다: {target}")
                    return None
                chunks.append(chunk)

            return BeautifulSoup(b"".join(chunks), "html.parser")
        except (requests.RequestException, ValueError) as error:
            retrying = attempt + 1 < REQUEST_ATTEMPTS
            level = "retry" if retrying else "warn"
            detail = "" if private_source else f" ({error})"
            print(f"  [{level}] 요청 오류: {target}{detail}")
            if not retrying:
                return None
            time.sleep(2**attempt)
        finally:
            close = getattr(response, "close", None)
            if callable(close):
                close()

    return None


def extract_notice_row(row, config: NoticeCrawlerConfig) -> Optional[Dict[str, object]]:
    title_elem = row.select_one("td a")
    if not title_elem:
        return None

    cells = row.select("td")
    if not cells:
        return None

    title_cell_index = next(
        (index for index, cell in enumerate(cells) if cell.select_one("a")),
        0,
    )

    title_root = BeautifulSoup(str(title_elem), "html.parser")
    for noisy in title_root.select(".new, .new_icon, .file_icon, img, svg"):
        noisy.decompose()
    category_elem = title_root.select_one(".md_cate")
    category_text = category_elem.get_text(" ", strip=True) if category_elem else ""
    if category_elem:
        category_elem.decompose()
    title_text_elem = title_root.select_one(".tit")
    raw_title = " ".join(
        part
        for part in [
            category_text,
            title_text_elem.get_text(" ", strip=True)
            if title_text_elem
            else title_root.get_text(" ", strip=True),
        ]
        if part
    )
    title = clean_notice_title(raw_title, config.important_markers)

    href = title_elem.get("href")
    if not isinstance(href, str) or not href.strip():
        return None
    try:
        url = urljoin("https://www.syu.ac.kr", href)
    except ValueError:
        return None
    author = (
        cells[title_cell_index + 1].get_text(" ", strip=True)
        if title_cell_index + 1 < len(cells)
        else ""
    )
    date_text = (
        cells[title_cell_index + 2].get_text(" ", strip=True)
        if title_cell_index + 2 < len(cells)
        else ""
    )
    if not re.match(r"^\d{4}\.\d{2}\.\d{2}$", date_text):
        return None
    views_text = cells[-1].get_text(" ", strip=True) if cells else "0"

    step1 = row.select_one("th.step1")
    no_text = step1.get_text(" ", strip=True) if step1 else ""
    is_pinned = bool(step1 and step1.find("span", class_="notice_icon"))
    if no_text.lower() == "notice":
        is_pinned = True
        no_text = ""

    return {
        "no": no_text,
        "title": title,
        "date": date_text,
        "author": author or config.default_author,
        "views": parse_int(views_text),
        "url": url,
        "is_important": any(marker in raw_title for marker in config.important_markers),
        "is_pinned": is_pinned,
    }


def is_notice_candidate_row(row) -> bool:
    return row.select_one("td a, th.step1, .tit, .notice_icon") is not None


def crawl_notice_board(config: NoticeCrawlerConfig) -> None:
    existing_items = [
        item for item in load_json_list(config.output_path) if is_valid_notice_item(item)
    ]
    existing_id_by_key = {
        notice_key(item): str(item.get("id"))
        for item in existing_items
        if item.get("id")
    }
    for item in existing_items:
        if item.get("id"):
            existing_id_by_key.setdefault(legacy_notice_key(item), str(item.get("id")))

    print(f"{config.label} 크롤링 시작")
    print(f"기존 데이터: {len(existing_items)}개")

    session = requests.Session()
    session.headers.update(DEFAULT_HEADERS)

    new_by_key: Dict[str, Dict[str, object]] = {}
    pages_crawled = 0
    reached_existing_tail = False
    first_page_checked = False
    first_page_pinned_keys: set[str] = set()
    first_url = _NOTICE_FIRST_PAGES.get(config.category)
    # Only the two known boards redirect /page/1/ to their public landing page.
    use_first_url = first_url and config.base_url.rstrip("/") == f"{first_url}page"

    for page in range(1, config.max_pages + 1):
        url = first_url if page == 1 and use_first_url else f"{config.base_url}/{page}/"
        soup = request_soup(session, url)
        if not soup:
            if page == 1:
                raise RuntimeError(f"{config.label} 첫 페이지 요청 실패")
            break

        rows = soup.select("table tbody tr")
        if not rows:
            if page == 1:
                raise RuntimeError(f"{config.label} 첫 페이지에서 행을 찾을 수 없습니다")
            break

        pages_crawled += 1
        page_non_pinned = 0
        page_new_non_pinned = 0
        page_existing_non_pinned = 0
        page_valid_rows = 0

        for row in rows:
            row_data = extract_notice_row(row, config)
            if not row_data or not is_valid_notice_item(row_data):
                if is_notice_candidate_row(row):
                    print(f"  [warn] {config.label} 공지 행의 필수 항목을 해석하지 못했습니다")
                    raise RuntimeError(f"{config.label} 공지 행이 불완전합니다")
                continue

            page_valid_rows += 1
            key = notice_key(row_data)
            if page == 1 and row_data["is_pinned"]:
                first_page_pinned_keys.add(key)
            is_existing = key in existing_id_by_key
            if not row_data["is_pinned"]:
                page_non_pinned += 1
                if is_existing:
                    page_existing_non_pinned += 1
                else:
                    page_new_non_pinned += 1

            notice_id = existing_id_by_key.get(key) or generate_stable_id(
                config.category,
                str(row_data["url"]),
                str(row_data["title"]),
                str(row_data["date"]),
                str(row_data["author"]),
            )

            new_by_key[key] = {
                "id": notice_id,
                "no": row_data["no"],
                "title": row_data["title"],
                "date": row_data["date"],
                "author": row_data["author"],
                "views": row_data["views"],
                "category": config.category,
                "content": "",
                "url": row_data["url"],
                "isImportant": row_data["is_important"],
                "isPinned": row_data["is_pinned"],
            }

        if page == 1:
            if not page_valid_rows:
                raise RuntimeError(f"{config.label} 첫 페이지에서 유효한 공지를 찾지 못했습니다")
            first_page_checked = True
            if (
                existing_id_by_key
                and page_non_pinned > 0
                and page_new_non_pinned == 0
            ):
                reached_existing_tail = True
                break
            continue

        if (
            existing_id_by_key
            and first_page_checked
            and page_new_non_pinned == 0
            and page_existing_non_pinned > 0
        ):
            reached_existing_tail = True
            break

    if not new_by_key:
        raise RuntimeError(f"{config.label}에서 저장할 데이터를 찾지 못했습니다")

    merged = list(new_by_key.values())
    merged_keys = set(new_by_key.keys())
    for item in existing_items:
        key = notice_key(item)
        legacy_key = legacy_notice_key(item)
        if key not in merged_keys and legacy_key not in new_by_key:
            normalized_item = dict(item)
            normalized_item["title"] = clean_notice_title(
                str(normalized_item.get("title", "")),
                config.important_markers,
            )
            merged.append(normalized_item)
            merged_keys.add(key)

    # Only the fully parsed first page defines current pins; later pages may repeat them as regular rows.
    for item in merged:
        item["isPinned"] = notice_key(item) in first_page_pinned_keys

    write_json_atomic(config.output_path, merged)

    new_count = sum(1 for key in new_by_key if key not in existing_id_by_key)
    print(
        f"{config.label} 완료: 페이지 {pages_crawled}개, 신규 {new_count}개, "
        f"총 {len(merged)}개"
    )
    if reached_existing_tail:
        print("기존 글 구간에 도달하여 크롤링을 조기 종료했습니다")
