import type { AnnouncementCategory } from "@/types";

export function getAnnouncementDetailPath(
  category: AnnouncementCategory,
  id: string,
) {
  return `/announcements/${category}/${encodeURIComponent(id)}`;
}

export function getUispPostId(id: string) {
  return /^uisp-([1-9][0-9]{0,8})$/.exec(id)?.[1];
}

export function getPublicUispNoticeUrl(id: string) {
  const postId = getUispPostId(id);
  return postId ? `https://uisp.syu.ac.kr/bbs/board.php?bo_table=notice&wr_id=${postId}` : undefined;
}
