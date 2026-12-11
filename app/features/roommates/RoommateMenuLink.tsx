"use client";

import Link from "next/link";
import { protectRoommateLinkPrivacy } from "@/lib/roommate-link-privacy";

export function RoommateMenuLink(props: React.ComponentProps<typeof Link>) {
  return <Link {...props} prefetch={false} onNavigate={(event) => {
    let cancelled = false;
    props.onNavigate?.({ preventDefault: () => { cancelled = true; event.preventDefault(); } });
    if (!cancelled) protectRoommateLinkPrivacy();
  }} />;
}
