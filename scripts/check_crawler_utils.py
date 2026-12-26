"""Check trust-boundary behavior shared by notice crawlers."""

import os
import io
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from contextlib import redirect_stdout
from unittest.mock import Mock, patch

from bs4 import BeautifulSoup
import requests

import crawl_department_notices as departments
from crawl_department_notices import (
    build_notice_request_urls,
    read_official_url_set_env,
    to_notice_board_base_url,
)
from crawler_utils import (
    REQUEST_ATTEMPTS,
    NoticeCrawlerConfig,
    extract_notice_row,
    request_soup,
)


def check_crawler_stdout() -> None:
    modules = (
        "crawl_announcements", "crawl_scholarships", "crawl_campus", "crawl_events",
        "crawl_department_notices", "crawl_swuniv_notices", "crawl_uisp_notices", "crawl_cafeteria",
    )
    with ThreadPoolExecutor(max_workers=1) as reader:
        for module in modules:
            child = subprocess.Popen(
                [sys.executable, "-u", "-c", (
                    f"import sys; sys.path.insert(0, 'scripts'); import {module}; "
                    "assert sys.stdout.line_buffering and sys.stdout.write_through; "
                    "print('ready'); sys.stdin.readline()"
                )],
                stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                text=True, encoding="utf-8",
            )
            try:
                # The child waits for input; the line must arrive before process exit.
                assert reader.submit(child.stdout.readline).result(timeout=10) == "ready\n", module
            finally:
                child.kill()
                child.communicate(timeout=10)


def check_department_request_limits() -> None:
    base = "https://example.syu.ac.kr/notice/page"
    now = 0.0

    def advance(seconds):
        nonlocal now
        now += seconds

    def response(status=200, retry_after=""):
        result = Mock(status_code=status, headers={"Content-Type": "text/html", "Retry-After": retry_after})
        result.iter_content.return_value = [b"<html>ok</html>"]
        return result

    def clock():
        return now

    with (
        patch("time.monotonic", clock), patch("time.sleep", advance),
        patch("requests.Session.send") as send, redirect_stdout(io.StringIO()) as log,
        departments.DepartmentSession(0.25) as session,
    ):
        send.return_value = response()
        terms = list(departments.COMPETITION_SEARCH_TERMS)
        # All configured pages still fit the runner budget with 26 boards and
        # discovery requests, even if no search reports an explicit empty result.
        for index in range(26):
            board = f"https://example.syu.ac.kr/dept{index}/notice/page"
            urls = build_notice_request_urls(board, 3, terms + terms[:1], 2)
            assert len(urls) == len(set(urls)) == 19
            for url in [base, *urls]:
                assert request_soup(session, url) is not None
        assert send.call_count == 26 * 20
        assert abs(now - (26 * 4 * 0.5 + (26 * 16 - 1) * 2.6)) < 0.001
        assert now < departments.REQUEST_BUDGET_SECONDS
        assert "[warn]" not in log.getvalue()

    now = 0.0
    limited = response(429, "12")
    with (
        patch("time.monotonic", clock), patch("time.sleep", advance),
        patch("requests.Session.send", side_effect=[limited, response(), response()]) as send,
        redirect_stdout(io.StringIO()) as log, departments.DepartmentSession(0.25) as session,
    ):
        query = "https://example.syu.ac.kr/notice/?var_page=1&K=contest"
        assert request_soup(session, query) is not None
        assert now == 12
        limited.close.assert_called_once()
        assert request_soup(session, base) is not None
        assert now == 14.6
        assert [call.args[0].url for call in send.call_args_list] == [query, query, base]
        assert "[retry]" in log.getvalue() and "[warn]" not in log.getvalue()
    with patch("time.time", return_value=0):
        assert departments.retry_after_seconds("Thu, 01 Jan 1970 00:01:00 GMT", 30) == 60
        assert departments.retry_after_seconds("invalid", 30) == 30

    now = 0.0
    with (
        patch("time.monotonic", clock), patch("time.sleep", advance),
        patch("requests.Session.send", return_value=response()),
        departments.DepartmentSession(4) as session,
    ):
        assert request_soup(session, base) is not None
        advance(1)
        assert request_soup(session, query) is not None and now == 4
        advance(5)
        assert request_soup(session, base) is not None and now == 9

    for header, calls, waited in [("3600", 1, 0), ("", 3, 90)]:
        now = 0.0
        with (
            patch("time.monotonic", clock), patch("time.sleep", advance),
            patch.dict(os.environ, {"CRAWL_DEPARTMENT_COURSE_GUIDE_URL": base}, clear=True),
            patch("requests.Session.send", return_value=response(429, header)) as send,
            patch.object(departments, "write_json_atomic") as write,
            redirect_stdout(io.StringIO()) as log,
        ):
            departments.crawl_department_notices()
            assert send.call_count == calls and now == waited
            assert "[warn]" in log.getvalue()
            assert log.getvalue().count("[retry]") == calls - 1
            write.assert_not_called()


def check_department_empty_search() -> None:
    department = {"name": "학과", "url": "https://example.syu.ac.kr/"}
    empty = BeautifulSoup(
        "<table><tbody><tr><td>검색 결과가 없습니다.</td></tr></tbody></table>", "html.parser",
    )
    unknown = BeautifulSoup("<html></html>", "html.parser")
    for base in ["https://example.syu.ac.kr/notice/page", "https://example.syu.ac.kr/notice/"]:
        config = NoticeCrawlerConfig("campus", "fixture", base, "unused.json", "학과", max_pages=2)
        terms = ["공모", "대회"]
        urls = build_notice_request_urls(base, 2, terms, 2)
        # Regular pages are independent. Only the first search reports no results.
        with (
            patch.object(departments, "request_soup", side_effect=[empty, empty, empty, unknown, empty]) as fetch,
            redirect_stdout(io.StringIO()),
        ):
            departments.crawl_department_board(None, config, department, {}, terms, 2)
            assert [call.args[1] for call in fetch.call_args_list] == urls[:3] + urls[4:]


def main() -> None:
    check_crawler_stdout()
    check_department_request_limits()
    check_department_empty_search()
    config = NoticeCrawlerConfig(
        category="academic",
        label="test",
        base_url="https://www.syu.ac.kr/academic/",
        output_path="unused.json",
        default_author="교무처",
    )
    valid = BeautifulSoup(
        '<tr><td><a href="/notice/1">공지</a></td><td>교무처</td>'
        '<td>2026.09.14</td><td>1</td></tr>',
        "html.parser",
    ).select_one("tr")
    missing_date = BeautifulSoup(
        '<tr><td><a href="/notice/2">날짜 없음</a></td><td>교무처</td>'
        '<td></td><td>1</td></tr>',
        "html.parser",
    ).select_one("tr")

    assert valid is not None and extract_notice_row(valid, config) is not None
    assert missing_date is not None and extract_notice_row(missing_date, config) is None

    class FakeResponse:
        status_code = 200
        headers = {"Content-Type": "text/html; charset=utf-8"}

        @staticmethod
        def iter_content(chunk_size: int):
            del chunk_size
            return iter([b"<html><body>ok</body></html>"])

    class FakeSession:
        @staticmethod
        def request(method: str, url: str, timeout: int, stream: bool):
            del method, url, timeout, stream
            return FakeResponse()

    assert request_soup(FakeSession(), "https://www.syu.ac.kr") is not None
    assert request_soup(FakeSession(), "https://www.syu.ac.kr", max_bytes=8) is None

    class FlakySession:
        calls = 0

        def request(self, method: str, url: str, timeout: int, stream: bool):
            del method, url, timeout, stream
            self.calls += 1
            response = FakeResponse()
            response.status_code = 500 if self.calls < REQUEST_ATTEMPTS else 200
            return response

    flaky_session = FlakySession()
    recovered_output = io.StringIO()
    with patch("crawler_utils.time.sleep"), redirect_stdout(recovered_output):
        assert request_soup(flaky_session, "https://www.syu.ac.kr") is not None
    assert flaky_session.calls == REQUEST_ATTEMPTS
    assert "[retry]" in recovered_output.getvalue()
    assert "[warn]" not in recovered_output.getvalue()

    class FailedSession:
        def __init__(self, status=None):
            self.status = status
            self.calls = 0

        def request(self, method: str, url: str, timeout: int, stream: bool):
            del method, url, timeout, stream
            self.calls += 1
            if self.status is None:
                raise requests.RequestException("fixture timeout")
            response = FakeResponse()
            response.status_code = self.status
            return response

    for status in [500, 404, None]:
        failed_session = FailedSession(status)
        failed_output = io.StringIO()
        with patch("crawler_utils.time.sleep"), redirect_stdout(failed_output):
            assert request_soup(failed_session, "https://www.syu.ac.kr") is None
        assert failed_session.calls == (1 if status == 404 else REQUEST_ATTEMPTS)
        assert failed_output.getvalue().count("[warn]") == 1
        assert failed_output.getvalue().count("[retry]") == failed_session.calls - 1

    standard_board = to_notice_board_base_url(
        "https://example.syu.ac.kr/department/community/notice/",
        set(),
    )
    assert standard_board == "https://example.syu.ac.kr/department/community/notice/page"
    assert build_notice_request_urls(standard_board, 2, ["공모"], 1) == [
        "https://example.syu.ac.kr/department/community/notice/page/1/",
        "https://example.syu.ac.kr/department/community/notice/page/2/",
        "https://example.syu.ac.kr/department/community/notice/page/1/?k=%EA%B3%B5%EB%AA%A8",
    ]

    query_url = "https://example.syu.ac.kr/special/community/notice/"
    os.environ["TEST_DEPARTMENT_QUERY_URLS"] = query_url
    query_urls = read_official_url_set_env("TEST_DEPARTMENT_QUERY_URLS")
    query_board = to_notice_board_base_url(
        query_url,
        query_urls,
    )
    del os.environ["TEST_DEPARTMENT_QUERY_URLS"]
    assert query_board == query_url
    assert build_notice_request_urls(query_board, 2, ["공모"], 1) == [
        "https://example.syu.ac.kr/special/community/notice/?var_page=1",
        "https://example.syu.ac.kr/special/community/notice/?var_page=2",
        "https://example.syu.ac.kr/special/community/notice/?var_page=1&K=%EA%B3%B5%EB%AA%A8",
    ]
    from check_crawler_output_integrity import main as check_output_integrity

    check_output_integrity()
    from check_notice_snapshot_integrity import main as check_notice_integrity

    check_notice_integrity()
    from check_uisp_notices import main as check_uisp

    check_uisp()
    from check_phone_crawler import main as check_phone

    check_phone()
    from check_competition_keywords import main as check_competition_keywords

    check_competition_keywords()
    print("Validated notice crawler trust boundary")


if __name__ == "__main__":
    main()
