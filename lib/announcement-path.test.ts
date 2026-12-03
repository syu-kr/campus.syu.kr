import { expect, it } from "vitest";
import { getAnnouncementDetailPath, getPublicUispNoticeUrl } from "./announcement-path";

it("keeps notice IDs in one encoded path segment", () => {
  expect(getAnnouncementDetailPath("academic", "학사/123?source=#"))
    .toBe("/announcements/academic/%ED%95%99%EC%82%AC%2F123%3Fsource%3D%23");
  expect(getAnnouncementDetailPath("sw", "123"))
    .toBe("/announcements/sw/123");
});

it("builds a public UISP link only from a valid notice ID", () => {
  expect(getPublicUispNoticeUrl("uisp-754"))
    .toBe("https://uisp.syu.ac.kr/bbs/board.php?bo_table=notice&wr_id=754");
  for (const id of ["uisp-0", "uisp-0754", "academic-754", "uisp-754&wr_id=1"]) {
    expect(getPublicUispNoticeUrl(id)).toBeUndefined();
  }
});
