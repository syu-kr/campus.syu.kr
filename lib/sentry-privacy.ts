import type { Breadcrumb, Event } from "@sentry/nextjs";

// Sentry can receive encoded static segments while retaining the original URL spelling.
function encodedPath(path: string) {
  return path.replace(/[a-z0-9-]/g, (character) => {
    const hex = character.charCodeAt(0).toString(16).replace(/[a-f]/g, (digit) => `[${digit}${digit.toUpperCase()}]`);
    return `(?:${character}|%${hex})`;
  });
}

const optionalLocale = `(?:${encodedPath("/en")})?`;
const roommatePage = `${optionalLocale}${encodedPath("/campus/roommates/")}`;
const identifier = "([^/\\s]+)";
const privateAuthPath = new RegExp(`${roommatePage}${encodedPath("verify/finish")}(?:[/?#]|$)`);
const meetIdentifierPath = new RegExp(`(${optionalLocale}${encodedPath("/more/meet/")}|${encodedPath("/api/meet/rooms/")})${identifier}`, "g");
const timetableIdentifierPath = new RegExp(`(${encodedPath("/api/lecture/timetable/shares/")})${identifier}`, "g");
const roommateIdentifierPath = new RegExp(`(${roommatePage}|${encodedPath("/api/roommates/posts/")})${identifier}`, "g");
const firebaseRegistrationPath = new RegExp(`(https://fcmregistrations\\.googleapis\\.com${encodedPath("/v1/projects/")}${identifier}${encodedPath("/registrations/")})${identifier}`, "gi");

export function scrubSentryEvent<T extends Event>(event: T): T {
  delete event.user;
  if (event.transaction) event.transaction = scrubUrl(event.transaction);

  const nextjsContext = event.contexts?.nextjs;
  if (typeof nextjsContext?.request_path === "string") {
    nextjsContext.request_path = scrubUrl(nextjsContext.request_path);
  }

  if (event.request) {
    if (event.request.url) event.request.url = scrubUrl(event.request.url);
    delete event.request.cookies;
    delete event.request.data;
    delete event.request.headers;
    delete event.request.query_string;
  }

  event.breadcrumbs = event.breadcrumbs?.flatMap((breadcrumb) => {
    const scrubbed = scrubSentryBreadcrumb(breadcrumb);
    return scrubbed ? [scrubbed] : [];
  });
  event.spans = event.spans?.map((span) => ({
    ...span,
    description: span.description ? scrubUrl(span.description) : span.description,
    data: span.data ? Object.fromEntries(Object.entries(span.data).filter(([key]) => !["http.query", "http.fragment"].includes(key)).map(([key, value]) => [key,
      /url|target|location/i.test(key) && typeof value === "string" ? scrubUrl(value) : value,
    ])) : span.data,
  }));
  return event;
}

export function isPrivateRoommateAuthEvent(event: Event) {
  return [event.request?.url, event.transaction, event.contexts?.nextjs?.request_path,
    typeof window === "undefined" ? undefined : window.location.pathname]
    .some((path) => typeof path === "string" && privateAuthPath.test(path.split(/[?#]/, 1)[0]));
}

export function scrubSentryBreadcrumb(breadcrumb: Breadcrumb) {
  // Console messages and arguments can contain private URLs and arbitrary data.
  if (breadcrumb.category === "console") return null;
  if (!breadcrumb.data) return breadcrumb;

  return {
    ...breadcrumb,
    data: Object.fromEntries(
      Object.entries(breadcrumb.data).filter(([key]) => !["http.query", "http.fragment"].includes(key)).map(([key, value]) => [
        key,
        ["url", "from", "to"].includes(key) && typeof value === "string"
          ? scrubUrl(value)
          : value,
      ]),
    ),
  };
}

function scrubUrl(value: string) {
  return value.split(/[?#]/, 1)[0]
    .replace(
      meetIdentifierPath,
      (path, prefix: string, segment: string) =>
        decodePathSegment(segment) === "[roomId]" ? path : `${prefix}[Filtered]`,
    )
    .replace(
      timetableIdentifierPath,
      (path, prefix: string, segment: string) =>
        decodePathSegment(segment) === "[shareId]" ? path : `${prefix}[Filtered]`,
    )
    .replace(
      roommateIdentifierPath,
      (path, prefix: string, segment: string) => {
        const route = decodePathSegment(segment);
        const isStatic = route === "me" || (
          decodePathSegment(prefix)?.endsWith("/campus/roommates/") && (route === "new" || route === "verify")
        );
        return route === "[postId]" || isStatic ? path : `${prefix}[Filtered]`;
      },
    )
    .replace(
      firebaseRegistrationPath,
      "$1[Filtered]",
    );
}

function decodePathSegment(segment: string) {
  try {
    return decodeURIComponent(segment);
  } catch {
    // Rejected input can still appear in a fetch breadcrumb.
    return undefined;
  }
}
