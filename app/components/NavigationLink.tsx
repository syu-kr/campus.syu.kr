"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

type NavigationLinkProps = Pick<ComponentProps<typeof Link>,
  "href" | "children" | "className" | "title" | "onClick" | "aria-label" | "aria-current" | "aria-expanded" | "aria-controls"
>;

// Persistent menus should not prefetch every destination just by being visible.
export function NavigationLink(props: NavigationLinkProps) {
  const [pointed, setPointed] = useState(false);
  const [focused, setFocused] = useState(false);

  return <Link {...props}
    prefetch={pointed || focused ? null : false}
    onPointerEnter={event => setPointed(event.pointerType !== "touch")}
    onPointerLeave={() => setPointed(false)}
    onPointerCancel={() => setPointed(false)}
    onFocus={event => setFocused(event.currentTarget.matches(":focus-visible"))}
    onBlur={() => setFocused(false)}
  />;
}
