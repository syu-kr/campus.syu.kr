import { getHomeNotices } from "@/lib/home";
import type { Announcement, ServiceNotice } from "@/types";

// Only the home dashboard reads these two query seeds. Keep the full feeds
// upstream for search, category requests and independent client refreshes.
export function homeNoticeSeeds(announcements: Announcement[], services: ServiceNotice[]) {
  const announcementCards = new Set(getHomeNotices(announcements).map(card => card.data));
  // The service tab takes the first three in repository order. The mixed tab
  // sorts by display date and can lose scheduled entries before its next poll.
  // Keep every timed entry and the best permanent replacements in source order.
  const permanent = services.filter(item => !item.startsAt && !item.endsAt);
  const serviceCards = new Set(getHomeNotices([], permanent).map(card => card.data));
  return {
    initialAnnouncements: announcements.filter(item => announcementCards.has(item)),
    initialServiceNotices: services.filter((item, i) =>
      i < 3 || item.startsAt || item.endsAt || serviceCards.has(item)),
  };
}
