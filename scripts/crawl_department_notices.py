# -*- coding: utf-8 -*-
"""공식 학과 홈페이지 공지에서 공모전/대회 후보를 수집합니다."""

from __future__ import annotations

import os
import re
import sys
import time
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from typing import Dict, List, Optional
from urllib.parse import parse_qs, urlencode, urljoin, urlsplit, urlunsplit

import requests
from bs4 import BeautifulSoup
from bs4.element import Tag

from crawler_utils import (
    DEFAULT_HEADERS,
    REQUEST_ATTEMPTS,
    NoticeCrawlerConfig,
    clean_notice_title,
    extract_notice_row,
    generate_stable_id,
    is_valid_notice_item,
    is_notice_candidate_row,
    legacy_notice_key,
    load_json_list,
    normalize_notice_url,
    notice_key,
    request_soup,
    require_env,
    write_json_atomic,
)

sys.stdout.reconfigure(encoding="utf-8", line_buffering=True, write_through=True)

OUTPUT_PATH = "public/data/announcements-departments.json"
# Leave room for a final response and cleanup before the runner's 25 minute limit.
REQUEST_BUDGET_SECONDS = 1470
MIN_REQUEST_INTERVAL = 0.5
MIN_SEARCH_INTERVAL = 2.6

COMPETITION_HINT_TERMS = (
    "공모전",
    "공모이벤트",
    "공모안내",
    "공모모집",
    "공모및",
    "공모/",
    "공모사업",
    "아이디어공모",
    "idea공모",
    "콘텐츠공모",
    "컨텐츠공모",
    "프로젝트공모",
    "프로그램공모",
    "후기공모",
    "수기공모",
    "에세이공모",
    "리포트공모",
    "보고서공모",
    "독후감공모",
    "ucc공모",
    "영상공모",
    "v-log공모",
    "vlog공모",
    "디자인공모",
    "사진공모",
    "포스터공모",
    "슬로건공모",
    "로고공모",
    "캐릭터공모",
    "웹툰공모",
    "경진대회",
    "경시대회",
    "발표대회",
    "발명대회",
    "말하기대회",
    "토론대회",
    "글쓰기대회",
    "에세이대회",
    "스피치릴레이",
    "스피치대회",
    "프레젠테이션경진",
    "프레젠테이션대회",
    "해커톤",
    "해카톤",
    "hackathon",
    "데이터톤",
    "datathon",
    "아이디어톤",
    "ideathon",
    "아이디어챌린지",
    "ideachallenge",
    "캡스톤디자인경진",
    "캡스톤경진",
    "선발대회",
    "코딩테스트대회",
    "코딩대회",
    "프로그래밍경진",
    "프로그래밍대회",
    "개발자대회",
    "데이터분석대회",
    "데이터활용대회",
    "데이터경진",
    "언어능력평가대회",
    "시각화대회",
    "디자인대회",
    "미술디자인실기대회",
    "미술실기대회",
    "사진대회",
    "사진촬영대회",
    "영상제작대회",
    "조립대회",
    "경제유니버시아드",
    "무용대회",
    "무용경연대회",
    "버스킹대회",
    "피칭대회",
    "창업경진",
    "창업콘테스트",
    "창업아이디어콘테스트",
    "창업경연",
    "codingcontest",
    "codingcompetition",
    "programmingcontest",
    "programmingcompetition",
    "designcontest",
    "designcompetition",
    "photographycontest",
    "photographycompetition",
    "essaycontest",
    "essaycompetition",
    "startupcontest",
    "startuppitchcompetition",
    "startuppitchcontest",
    "businessplancompetition",
    "pitchcompetition",
    "pitchcontest",
    "보안ctf",
    "해킹ctf",
    "ctf대회",
    "ctf참가",
    "ctf모집",
    "capturetheflagcompetition",
    "capturetheflagcontest",
    "capturetheflag대회",
    "capturetheflag참가",
    "capturetheflag모집",
)

COMPETITION_SEARCH_TERMS = (
    "공모",
    "대회",
    "경진",
    "해커톤",
    "데이터톤",
    "아이디어톤",
    "챌린지",
    "콘테스트",
)

NOTICE_TEXT_TERMS = ("공지사항", "공지", "notice")
NOTICE_PATH_HINTS = ("/community/notice", "/notice")
DIRECT_NOTICE_BOARD_URLS = {
    "https://www.syu.ac.kr/hhp": "https://www.syu.ac.kr/hhp/community/notice/",
    "https://www.syu.ac.kr/supreme": "https://www.syu.ac.kr/supreme/community/notice/",
}


DepartmentSite = Dict[str, str]
NoticeItem = Dict[str, object]


class DepartmentCrawlStopped(RuntimeError):
    """Stop the entire source before publishing a partially collected board."""


def retry_after_seconds(value: str, fallback: float) -> float:
    value = value.strip()
    if value.isascii() and value.isdecimal():
        return float(value)
    if value:
        try:
            resume = parsedate_to_datetime(value)
            if resume.tzinfo is None:
                resume = resume.replace(tzinfo=timezone.utc)
            return max(0, resume.timestamp() - time.time())
        except (TypeError, ValueError, OverflowError, OSError):
            pass
    return fallback


def search_term(url: str) -> Optional[str]:
    query = parse_qs(urlsplit(url).query)
    return (query.get("k") or query.get("K") or [None])[0]


class DepartmentSession(requests.Session):
    """Pace every GET, including discovery, redirects and retries across boards."""

    def __init__(self, delay_seconds: float):
        super().__init__()
        self.headers.update(DEFAULT_HEADERS)
        self.interval = max(MIN_REQUEST_INTERVAL, delay_seconds)
        self.next_request = time.monotonic()
        self.deadline = self.next_request + REQUEST_BUDGET_SECONDS

    def send(self, request, **kwargs):
        # The recorded 429s were all search requests, across multiple boards.
        interval = self.interval
        if search_term(request.url):
            interval = max(interval, MIN_SEARCH_INTERVAL)
        for attempt in range(REQUEST_ATTEMPTS):
            now = time.monotonic()
            if self.next_request >= self.deadline:
                raise DepartmentCrawlStopped("학과 공지 수집 대기 한도 초과")
            if self.next_request > now:
                time.sleep(self.next_request - now)
            started = time.monotonic()
            if started >= self.deadline:
                raise DepartmentCrawlStopped("학과 공지 수집 시간 초과")
            self.next_request = started + interval
            response = super().send(request, **kwargs)
            if response.status_code != 429:
                return response

            response.close()
            if attempt + 1 == REQUEST_ATTEMPTS:
                raise DepartmentCrawlStopped("학과 공지 요청 제한 반복 (429)")
            delay = retry_after_seconds(response.headers.get("Retry-After", ""), 30 * 2**attempt)
            # Never shorten a server's requested wait to fit the remaining budget.
            now = time.monotonic()
            self.next_request = max(self.next_request, now + delay)
            if self.next_request >= self.deadline:
                raise DepartmentCrawlStopped("학과 공지 요청 제한 (429) 대기 한도 초과")
            print(f"  [retry] 학과 공지 요청 제한 (429), {self.next_request - now:.1f}초 후 재시도")


def crawl_department_notices() -> None:
    delay_seconds = read_float_env("CRAWL_DEPARTMENT_NOTICE_DELAY_SECONDS", MIN_REQUEST_INTERVAL)
    with DepartmentSession(delay_seconds) as session:
        try:
            collect_department_notices(session)
        except DepartmentCrawlStopped as error:
            print(f"  [warn] {error}, 기존 데이터 유지")


def collect_department_notices(session: requests.Session) -> None:
    course_guide_url = require_env("CRAWL_DEPARTMENT_COURSE_GUIDE_URL")
    excluded_college_urls = read_official_url_set_env(
        "CRAWL_DEPARTMENT_COLLEGE_EXCLUDE_URLS"
    )
    query_notice_urls = read_official_url_set_env(
        "CRAWL_DEPARTMENT_NOTICE_QUERY_URLS"
    )
    max_pages = read_positive_int_env("CRAWL_DEPARTMENT_NOTICE_MAX_PAGES", 3)
    max_departments = read_positive_int_env(
        "CRAWL_DEPARTMENT_NOTICE_MAX_DEPARTMENTS",
        0,
    )
    search_max_pages = read_positive_int_env(
        "CRAWL_DEPARTMENT_NOTICE_SEARCH_MAX_PAGES",
        2,
    )
    search_terms = read_csv_env(
        "CRAWL_DEPARTMENT_NOTICE_SEARCH_TERMS",
        COMPETITION_SEARCH_TERMS,
    )

    existing_items = [
        item for item in load_json_list(OUTPUT_PATH) if is_valid_notice_item(item)
    ]
    existing_id_by_key = {
        notice_key(item): str(item.get("id"))
        for item in existing_items
        if item.get("id")
    }
    for item in existing_items:
        if item.get("id"):
            existing_id_by_key.setdefault(legacy_notice_key(item), str(item.get("id")))
            existing_id_by_key.setdefault(
                department_notice_group_key(item),
                str(item.get("id")),
            )

    print("학과 공지 공모전/대회 후보 크롤링 시작")
    print("교육과정 페이지 조회 시작")
    course_guide_soup = request_soup(session, course_guide_url)
    target_department_names = discover_course_guide_department_names(
        course_guide_soup,
        course_guide_url,
    )
    college_page_urls = discover_college_page_urls(
        course_guide_soup,
        course_guide_url,
        excluded_college_urls,
    )
    departments = discover_department_sites_from_college_pages(
        session,
        college_page_urls,
        target_department_names,
    )
    if max_departments > 0:
        departments = departments[:max_departments]

    print(f"교육과정 학과명: {len(target_department_names)}개")
    print(f"단과대학 페이지: {len(college_page_urls)}개")
    print(f"매칭된 공식 학과 홈페이지: {len(departments)}개")
    print(f"기존 데이터: {len(existing_items)}개")

    if not departments:
        write_json_atomic(OUTPUT_PATH, existing_items)
        print("학과 홈페이지 매칭 결과가 없어 기존 데이터를 유지했습니다")
        return

    new_by_key: Dict[str, NoticeItem] = {}

    for index, department in enumerate(departments, start=1):
        print(f"  {index}/{len(departments)} {department['name']}: 홈페이지 조회 시작")
        board_base_url = discover_notice_board_url(
            session,
            department,
            query_notice_urls,
        )
        if not board_base_url:
            print(f"  ⚠️ {department['name']} 공지사항 링크를 찾지 못했습니다")
            continue

        config = NoticeCrawlerConfig(
            category="campus",
            label=f"{department['name']} 학과공지",
            base_url=board_base_url,
            output_path=OUTPUT_PATH,
            default_author=department["name"],
            max_pages=max_pages,
        )
        crawled = crawl_department_board(
            session,
            config,
            department,
            existing_id_by_key,
            search_terms,
            search_max_pages,
        )
        for key, item in crawled.items():
            upsert_department_notice(new_by_key, key, item)
        print(
            f"  {index}/{len(departments)} {department['name']}: "
            f"{len(crawled)}개 후보"
        )

    merged = merge_department_notices(existing_items, new_by_key)
    write_json_atomic(OUTPUT_PATH, merged)

    new_count = sum(1 for key in new_by_key if key not in existing_id_by_key)
    print(f"학과 공지 완료: 신규 {new_count}개, 총 {len(merged)}개")


def discover_course_guide_department_names(
    soup: Optional[BeautifulSoup],
    course_guide_url: str,
) -> List[str]:
    if not soup:
        return []

    names: List[str] = []
    seen_names = set()

    for anchor in soup.select("a[href]"):
        href = anchor.get("href")
        if not href:
            continue

        url = urljoin(course_guide_url, href)
        parsed = urlsplit(url)
        query = parse_qs(parsed.query)
        if "c" not in query:
            continue

        name = normalize_department_display_name(anchor.get_text(" ", strip=True))
        if not name:
            continue

        key = normalize_department_name(name)
        if key in seen_names:
            continue

        seen_names.add(key)
        names.append(name)

    return names


def discover_college_page_urls(
    soup: Optional[BeautifulSoup],
    course_guide_url: str,
    excluded_urls: set[str],
) -> List[str]:
    if not soup:
        return []

    urls: List[str] = []
    seen_urls = set()

    for anchor in soup.select("a[href]"):
        href = anchor.get("href")
        if not href:
            continue

        url = normalize_site_url(urljoin(course_guide_url, href))
        path = urlsplit(url).path
        if "/admissions-education/college/" not in path:
            continue
        if not is_official_syu_url(url):
            continue

        key = normalize_notice_url(url)
        if key in excluded_urls or key in seen_urls:
            continue

        seen_urls.add(key)
        urls.append(url)

    return urls


def discover_department_sites_from_college_pages(
    session: requests.Session,
    college_page_urls: List[str],
    target_department_names: List[str],
) -> List[DepartmentSite]:
    target_name_keys = {
        normalize_department_name(name) for name in target_department_names if name
    }
    if not target_name_keys:
        return []

    departments: List[DepartmentSite] = []
    seen_urls = set()

    for index, college_url in enumerate(college_page_urls, start=1):
        print(f"단과대학 {index}/{len(college_page_urls)} 홈페이지 조회 시작")
        soup = request_soup(session, college_url)
        if not soup:
            continue

        for department in extract_department_homepage_links(
            soup,
            college_url,
            target_name_keys,
        ):
            key = normalize_notice_url(department["url"])
            if key in seen_urls:
                continue

            seen_urls.add(key)
            departments.append(department)

    return departments


def extract_department_homepage_links(
    soup: BeautifulSoup,
    college_url: str,
    target_name_keys: set[str],
) -> List[DepartmentSite]:
    departments: List[DepartmentSite] = []

    for heading in soup.select("h3"):
        name = normalize_department_display_name(heading.get_text(" ", strip=True))
        if not is_target_department_name(name, target_name_keys):
            continue

        homepage_url = find_homepage_link_after_heading(heading, college_url)
        if not homepage_url:
            continue

        departments.append({"name": name, "url": homepage_url})

    return departments


def find_homepage_link_after_heading(
    heading: Tag,
    college_url: str,
) -> Optional[str]:
    for element in heading.next_elements:
        if not isinstance(element, Tag):
            continue

        if element is not heading and element.name in {"h2", "h3"}:
            return None

        if element.name != "a":
            continue

        text = normalize_text(element.get_text(" ", strip=True))
        if "학과홈페이지" not in text and "홈페이지 바로가기" not in text:
            continue

        href = element.get("href")
        if not href:
            continue

        url = normalize_site_url(urljoin(college_url, href))
        return url if is_official_syu_url(url) else None

    return None


def discover_notice_board_url(
    session: requests.Session,
    department: DepartmentSite,
    query_notice_urls: set[str],
) -> Optional[str]:
    # Read school-verified boards without waiting on their intermittent homepages.
    direct_board = DIRECT_NOTICE_BOARD_URLS.get(normalize_notice_url(department["url"]))
    if direct_board:
        return to_notice_board_base_url(direct_board, query_notice_urls)

    soup = request_soup(session, department["url"])
    candidates: List[tuple[int, str]] = []

    if soup:
        for anchor in soup.select("a[href]"):
            href = anchor.get("href")
            if not href:
                continue

            url = normalize_site_url(urljoin(department["url"], href))
            score = score_notice_link(anchor, url)
            if score is None or not is_official_syu_url(url):
                continue

            board_url = to_notice_board_base_url(url, query_notice_urls)
            if board_url:
                candidates.append((score, board_url))

    seen_urls = set()
    for _, url in sorted(candidates, key=lambda item: item[0]):
        if url in seen_urls:
            continue
        seen_urls.add(url)
        return url

    return None


def score_notice_link(anchor: Tag, url: str) -> Optional[int]:
    path = urlsplit(url).path.lower()
    text = normalize_text(anchor.get_text(" ", strip=True)).lower()

    if any(hint in path for hint in NOTICE_PATH_HINTS):
        return 0

    if text == "공지사항":
        return 5

    if any(term in text for term in NOTICE_TEXT_TERMS):
        return 10

    return None


def to_notice_board_base_url(
    url: str,
    query_notice_urls: set[str],
) -> Optional[str]:
    parsed = urlsplit(url)
    if not parsed.scheme or not parsed.netloc:
        return None

    path = re.sub(r"/+$", "", parsed.path)
    if not path:
        return None

    if normalize_notice_url(url) in query_notice_urls:
        return urlunsplit((parsed.scheme, parsed.netloc, f"{path}/", "", ""))

    if "/page/" in path:
        path = path.split("/page/", 1)[0].rstrip("/") + "/page"
    elif not path.endswith("/page"):
        path = f"{path}/page"

    return urlunsplit((parsed.scheme, parsed.netloc, path, "", ""))


def crawl_department_board(
    session: requests.Session,
    config: NoticeCrawlerConfig,
    department: DepartmentSite,
    existing_id_by_key: Dict[str, str],
    search_terms: List[str],
    search_max_pages: int,
) -> Dict[str, NoticeItem]:
    crawled: Dict[str, NoticeItem] = {}
    valid_rows = 0
    skipped_untitled = 0
    request_urls = build_notice_request_urls(
        config.base_url,
        config.max_pages,
        search_terms,
        search_max_pages,
    )

    exhausted_terms = set()
    for index, request_url in enumerate(request_urls, start=1):
        term = search_term(request_url)
        if term in exhausted_terms:
            print(f"  {department['name']} 공지 {index}/{len(request_urls)} 검색 결과 없음으로 생략")
            continue
        started_at = time.monotonic()
        print(f"  {department['name']} 공지 {index}/{len(request_urls)} 조회 시작")
        soup = request_soup(session, request_url)
        print(f"  {department['name']} 공지 {index}/{len(request_urls)} 조회 완료 ({time.monotonic() - started_at:.1f}초)")
        if not soup:
            continue

        rows = soup.select("table tbody tr")
        # Only an explicit empty result for this search can rule out further pages.
        # A short page, absent table or a page with no matching candidates cannot.
        if (
            term and len(rows) == 1 and not is_notice_candidate_row(rows[0])
            and re.fullmatch(
                r"(?:검색결과가|등록된(?:게시물|게시글|글)이)없습니다\.?",
                re.sub(r"\s+", "", rows[0].get_text()),
            )
        ):
            exhausted_terms.add(term)
            continue
        if not rows:
            continue

        for row in rows:
            row_data = extract_notice_row(row, config)
            if not row_data:
                if is_notice_candidate_row(row):
                    print(f"  [warn] {config.label} 공지 행의 필수 항목을 해석하지 못했습니다")
                    raise RuntimeError(f"{config.label} 공지 행이 불완전합니다")
                continue

            fix_department_notice_url(row, request_url, row_data)

            title_link = row.select_one("td a")
            if (
                not row_data["title"]
                and title_link is not None
                and title_link.select_one(".tit") is not None
                and not title_link.get_text(" ", strip=True)
                and not title_link.select_one("img, svg")
                and not row_data["is_pinned"]
                and is_valid_notice_item({**row_data, "title": "untitled"})
                and is_official_syu_url(str(row_data.get("url", "")))
            ):
                try:
                    datetime.strptime(str(row_data["date"]), "%Y.%m.%d")
                except ValueError:
                    pass
                else:
                    skipped_untitled += 1
                    print(f"  [info] {config.label} 원문 제목이 없는 행 제외: {row_data['url']}")
                    continue

            if not is_valid_notice_item(row_data) or not is_official_syu_url(str(row_data.get("url", ""))):
                print(f"  [warn] {config.label} 공지 행의 필수 항목 또는 공식 URL이 올바르지 않습니다")
                raise RuntimeError(f"{config.label} 공지 행이 불완전합니다")

            valid_rows += 1
            if not is_competition_notice(row_data):
                continue

            key = department_notice_group_key(row_data)
            notice_id = (
                existing_id_by_key.get(notice_key(row_data))
                or existing_id_by_key.get(legacy_notice_key(row_data))
                or generate_stable_id(
                    "department",
                    str(row_data["title"]),
                    str(row_data["date"]),
                )
            )

            upsert_department_notice(crawled, key, {
                "id": notice_id,
                "no": row_data["no"],
                "title": row_data["title"],
                "date": row_data["date"],
                "author": row_data["author"] or department["name"],
                "views": row_data["views"],
                "category": "campus",
                "sourceCategory": "department",
                "sourceName": department["name"],
                "sourceUrl": department["url"],
                "departmentName": department["name"],
                "departmentUrl": department["url"],
                "departmentNames": [department["name"]],
                "departmentUrls": [department["url"]],
                "content": "",
                "url": row_data["url"],
                "isImportant": row_data["is_important"],
                "isPinned": row_data["is_pinned"],
            })

    if skipped_untitled and not valid_rows:
        print(f"  [warn] {config.label} 원문 제목이 없는 행 외에 유효한 공지를 찾지 못했습니다")
        raise RuntimeError(f"{config.label} 공지 목록을 검증하지 못했습니다")

    return crawled


def upsert_department_notice(
    crawled: Dict[str, NoticeItem],
    key: str,
    item: NoticeItem,
) -> None:
    existing = crawled.get(key)
    if not existing:
        crawled[key] = item
        return

    item_department_names = read_string_list(item.get("departmentNames"))
    item_department_urls = read_string_list(item.get("departmentUrls"))
    department_name = str(item.get("departmentName", ""))
    department_url = str(item.get("departmentUrl", ""))
    if department_name:
        item_department_names.append(department_name)
    if department_url:
        item_department_urls.append(department_url)

    department_names = [
        str(name)
        for name in existing.get("departmentNames", [])
        if isinstance(name, str) and name
    ]
    department_urls = [
        str(url)
        for url in existing.get("departmentUrls", [])
        if isinstance(url, str) and url
    ]

    for name in item_department_names:
        if name and name not in department_names:
            department_names.append(name)
    for url in item_department_urls:
        if url and url not in department_urls:
            department_urls.append(url)

    existing["departmentNames"] = department_names
    existing["departmentUrls"] = department_urls
    existing["sourceName"] = format_department_source_name(department_names)
    existing["isImportant"] = bool(existing.get("isImportant")) or bool(
        item.get("isImportant")
    )
    existing["isPinned"] = bool(existing.get("isPinned")) or bool(item.get("isPinned"))


def read_string_list(value: object) -> List[str]:
    if not isinstance(value, list):
        return []

    return [str(item) for item in value if isinstance(item, str) and item]


def department_notice_group_key(item: NoticeItem) -> str:
    title = re.sub(r"\s+", "", str(item.get("title", "")))
    date = str(item.get("date", "")).strip()
    return f"{title}|{date}"


def format_department_source_name(department_names: List[str]) -> str:
    if not department_names:
        return "학과공지"
    if len(department_names) == 1:
        return department_names[0]
    return f"{department_names[0]} 외 {len(department_names) - 1}개 학과"


def build_notice_request_urls(
    board_base_url: str,
    max_pages: int,
    search_terms: List[str],
    search_max_pages: int,
) -> List[str]:
    urls: List[str] = []
    seen_urls = set()

    for page in range(1, max_pages + 1):
        add_notice_request_url(urls, seen_urls, board_base_url, page)

    for term in search_terms:
        for page in range(1, search_max_pages + 1):
            add_notice_request_url(urls, seen_urls, board_base_url, page, term)

    return urls


def add_notice_request_url(
    urls: List[str],
    seen_urls: set[str],
    board_base_url: str,
    page: int,
    search_term: Optional[str] = None,
) -> None:
    if board_base_url.rstrip("/").endswith("/page"):
        url = f"{board_base_url}/{page}/"
        if search_term:
            url = f"{url}?{urlencode({'k': search_term})}"
    else:
        parsed = urlsplit(board_base_url)
        query = {"var_page": str(page)}
        if search_term:
            query["K"] = search_term
        url = urlunsplit(
            (parsed.scheme, parsed.netloc, parsed.path, urlencode(query), "")
        )

    key = url
    if key in seen_urls:
        return

    seen_urls.add(key)
    urls.append(url)


def fix_department_notice_url(
    row,
    board_base_url: str,
    row_data: NoticeItem,
) -> None:
    link = row.select_one("td a")
    href = link.get("href") if link else ""
    if href:
        row_data["url"] = normalize_site_url(urljoin(board_base_url, href))


def is_competition_notice(item: NoticeItem) -> bool:
    text = re.sub(r"\s+", "",
        " ".join(
            [
                str(item.get("title", "")),
                str(item.get("author", "")),
                str(item.get("content", "")),
            ]
        )
    ).lower()

    if is_excluded_competition_text(text):
        return False

    return any(term in text for term in COMPETITION_HINT_TERMS)


def is_excluded_competition_text(text: str) -> bool:
    if "수상안전" in text:
        return True

    if any(term in text for term in (
        "아산상", "인재상", "수상후보", "수상자추천", "수상추천", "포상후보",
        "표창후보", "표창대상자추천", "정부포상추천", "포상대상자추천",
    )) and (
        "공모전" not in text
    ):
        return True

    if "체육대회" in text and any(
        term in text for term in ("수업", "정상수업", "진행요원", "기간중")
    ):
        return True

    if "학술대회" in text and not any(term in text for term in ("논문공모전", "논문경진")):
        return True

    return False


def merge_department_notices(
    existing_items: List[NoticeItem],
    new_by_key: Dict[str, NoticeItem],
) -> List[NoticeItem]:
    merged = list(new_by_key.values())
    merged_keys = set(new_by_key.keys())

    for item in existing_items:
        key = notice_key(item)
        legacy_key = legacy_notice_key(item)
        group_key = department_notice_group_key(item)
        if group_key in new_by_key:
            upsert_department_notice(new_by_key, group_key, item)
            continue
        if key in merged_keys or legacy_key in new_by_key:
            continue

        normalized_item = dict(item)
        normalized_item["title"] = clean_notice_title(
            str(normalized_item.get("title", "")),
            ("[공지]", "[중요]", "[필독]"),
        )
        merged.append(normalized_item)
        merged_keys.add(key)

    return sorted(merged, key=get_notice_sort_key, reverse=True)


def get_notice_sort_key(item: NoticeItem) -> tuple[int, int, int]:
    return (
        int(bool(item.get("isPinned"))),
        int(bool(item.get("isImportant"))),
        parse_date_key(str(item.get("date", ""))),
    )


def parse_date_key(value: str) -> int:
    digits = re.sub(r"[^0-9]", "", value)
    return int(digits) if digits else 0


def is_official_syu_url(url: str) -> bool:
    try:
        parsed = urlsplit(url)
    except ValueError:
        return False
    host = (parsed.hostname or "").lower()
    return parsed.scheme in {"http", "https"} and (
        host == "syu.ac.kr" or host.endswith(".syu.ac.kr")
    )


def normalize_site_url(url: str) -> str:
    parsed = urlsplit(url)
    path = parsed.path or "/"
    return urlunsplit((parsed.scheme, parsed.netloc, path, "", ""))


def normalize_text(value: str) -> str:
    return re.sub(r"\s+", " ", value or "").strip()


def normalize_department_display_name(value: str) -> str:
    return normalize_text(re.sub(r"\bNEW\b", "", value, flags=re.IGNORECASE))


def normalize_department_name(value: str) -> str:
    normalized = normalize_department_display_name(value)
    normalized = re.sub(r"\([^)]*\)", "", normalized)
    normalized = re.sub(r"\s+", "", normalized)
    normalized = re.sub(r"[-–—].*$", "", normalized)
    normalized = re.sub(r"(Ⅰ|Ⅱ|Ⅲ|Ⅳ|I|II|III|IV)$", "", normalized)
    return normalized.lower()


def is_target_department_name(name: str, target_name_keys: set[str]) -> bool:
    key = normalize_department_name(name)
    if not key:
        return False
    if key in target_name_keys:
        return True

    return any(
        target.startswith(key) or key.startswith(target)
        for target in target_name_keys
        if len(target) >= 3 and len(key) >= 3
    )


def read_positive_int_env(name: str, fallback: int) -> int:
    raw = os.environ.get(name, "").strip()
    if not raw:
        return fallback

    try:
        value = int(raw)
    except ValueError:
        return fallback

    return value if value >= 0 else fallback


def read_csv_env(name: str, fallback: tuple[str, ...]) -> List[str]:
    raw = os.environ.get(name, "").strip()
    if not raw:
        return list(fallback)

    values: List[str] = []
    seen_values = set()
    for value in raw.split(","):
        normalized = normalize_text(value)
        key = normalized.lower()
        if not normalized or key in seen_values:
            continue

        seen_values.add(key)
        values.append(normalized)

    # 환경변수에 복사된 이전 기본값도 확장된 기본 검색어로 이행한다.
    if name == "CRAWL_DEPARTMENT_NOTICE_SEARCH_TERMS" and set(values) == {"공모", "대회", "경진", "해커톤"}:
        return list(fallback)

    return values or list(fallback)


def read_official_url_set_env(name: str) -> set[str]:
    urls = read_csv_env(name, ())
    if any(not is_official_syu_url(url) for url in urls):
        raise RuntimeError(f"{name}에는 삼육대학교 공식 URL만 사용할 수 있습니다")

    return {normalize_notice_url(url) for url in urls}


def read_float_env(name: str, fallback: float) -> float:
    raw = os.environ.get(name, "").strip()
    if not raw:
        return fallback

    try:
        value = float(raw)
    except ValueError:
        return fallback

    return value if value >= 0 else fallback


if __name__ == "__main__":
    crawl_department_notices()
