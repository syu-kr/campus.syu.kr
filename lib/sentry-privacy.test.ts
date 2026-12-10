import type { Breadcrumb } from "@sentry/nextjs";
import { describe, expect, it } from "vitest";

import { isPrivateRoommateAuthEvent, scrubSentryBreadcrumb, scrubSentryEvent } from "./sentry-privacy";

describe("Sentry privacy scrubber", () => {
  it("removes request identity, headers, body, and URL queries", () => {
    const event = scrubSentryEvent({
      transaction: "/path?token=secret",
      user: { email: "student@syu.kr" },
      request: {
        url: "https://campus.syu.kr/path?token=secret",
        headers: { authorization: "Bearer secret" },
        cookies: { session: "secret" },
        data: "private body",
        query_string: "token=secret",
      },
    });

    expect(event.user).toBeUndefined();
    expect(event.transaction).toBe("/path");
    expect(event.request).toEqual({ url: "https://campus.syu.kr/path" });
  });

  it("removes queries from navigation breadcrumbs", () => {
    expect(
      scrubSentryBreadcrumb({ data: { from: "/a?id=1", to: "/b?token=x" } }),
    ).toMatchObject({ data: { from: "/a", to: "/b" } });
  });

  it("excludes console messages and arbitrary arguments before keeping or sending breadcrumbs", () => {
    const consoleBreadcrumbs: Breadcrumb[] = [
      { category: "console", message: "Opened /en/academic/timetable?share=test-private-share" },
      {
        category: "console",
        message: "Fetch failed",
        data: { arguments: [{ url: "/api/lecture/timetable/shares/%74est-private-share" }] },
      },
    ];
    for (const breadcrumb of consoleBreadcrumbs) expect(scrubSentryBreadcrumb(breadcrumb)).toBeNull();

    const fetchBreadcrumb = { category: "fetch", data: { url: "/api/lecture/timetable/shares/test-private-share", method: "GET" } };
    const navigationBreadcrumb = { category: "navigation", data: { to: "/en/academic/timetable?share=test-private-share" } };
    const event = scrubSentryEvent({ breadcrumbs: [...consoleBreadcrumbs, fetchBreadcrumb, navigationBreadcrumb] });
    expect(event.breadcrumbs).toEqual([
      { category: "fetch", data: { url: "/api/lecture/timetable/shares/[Filtered]", method: "GET" } },
      { category: "navigation", data: { to: "/en/academic/timetable" } },
    ]);
    expect(JSON.stringify(event)).not.toContain("private-share");
  });

  it.each([
    ["/academic?token=synthetic-query-secret", "/academic"],
    ["/academic#synthetic-fragment-secret", "/academic"],
    ["/academic?token=synthetic-query-secret#synthetic-fragment-secret", "/academic"],
    ["https://campus.syu.kr/academic?token=synthetic-query-secret", "https://campus.syu.kr/academic"],
  ])("scrubs the Next.js request-error context path %s", (requestPath, expectedPath) => {
    const event = scrubSentryEvent({
      contexts: {
        nextjs: {
          request_path: requestPath,
          router_kind: "App Router",
          router_path: "/academic",
          route_type: "render",
        },
        runtime: { name: "node" },
      },
    });

    expect(event.contexts).toEqual({
      nextjs: {
        request_path: expectedPath,
        router_kind: "App Router",
        router_path: "/academic",
        route_type: "render",
      },
      runtime: { name: "node" },
    });
    expect(JSON.stringify(event)).not.toContain("synthetic-query-secret");
    expect(JSON.stringify(event)).not.toContain("synthetic-fragment-secret");
  });

  it("preserves absent or non-string Next.js request-error context paths", () => {
    expect(scrubSentryEvent({})).not.toHaveProperty("contexts");
    expect(scrubSentryEvent({ contexts: { runtime: { name: "node" } } }).contexts)
      .toEqual({ runtime: { name: "node" } });
    for (const requestPath of [undefined, null, 42]) {
      const contexts = { nextjs: { request_path: requestPath, route_type: "render" } };
      const event = scrubSentryEvent({ contexts });
      expect(event.contexts?.nextjs?.request_path).toBe(requestPath);
      expect(event.contexts?.nextjs?.route_type).toBe("render");
    }
  });

  it.each([
    "/more/meet/dummy-private-invite",
    "/en/more/meet/dummy-private-invite/",
    "https://campus.syu.kr/en/more/meet/dummy-private-invite",
    "/api/meet/rooms/dummy-private-invite",
    "/api/meet/rooms/dummy-private-invite/participants",
    "/more/meet/%64ummy-private-invite",
    "/%65n/m%6Fre/me%65t/dummy-private-invite",
    "/api/meet/rooms/%64ummy-private-invite/participants",
    "/api/m%65et/ro%6Fms/dummy-private-invite/participants",
    "/api/lecture/timetable/shares/dummy-private-invite",
    "https://campus.syu.kr/api/lecture/timetable/shares/%64ummy-private-invite",
    "https://campus.syu.kr/api/lecture/%74imetable/%73hares/dummy-private-invite",
    "/campus/roommates/dummy-private-invite",
    "/en/campus/roommates/%64ummy-private-invite/",
    "/en/camp%75s/roo%6Dmates/dummy-private-invite",
    "/api/roommates/posts/dummy-private-invite/reports",
    "/api/roommates/posts/%64ummy-private-invite",
    "/%61pi/roommates/po%73ts/dummy-private-invite",
  ])("masks private identifiers across event URL fields (%s)", (url) => {
    const event = scrubSentryEvent({
      transaction: `GET ${url}?query-secret#fragment-secret`,
      contexts: { nextjs: { request_path: url, router_path: "/more/meet/[roomId]" } },
      request: { url },
      breadcrumbs: [{ data: { url, from: url, to: url } }],
      spans: [{
        span_id: "test", trace_id: "test", start_timestamp: 1, timestamp: 2,
        description: `GET ${url}`,
        data: { "http.url": url, target: url, location: url },
      }],
    });
    const filtered = url.replace(/(?:dummy|%64ummy)-private-invite/, "[Filtered]");
    expect(event.transaction).toBe(`GET ${filtered}`);
    expect(event.contexts.nextjs).toEqual({ request_path: filtered, router_path: "/more/meet/[roomId]" });
    expect(event.request.url).toBe(filtered);
    expect(event.breadcrumbs[0].data).toEqual({ url: filtered, from: filtered, to: filtered });
    expect(event.spans[0].description).toBe(`GET ${filtered}`);
    expect(event.spans[0].data).toEqual({ "http.url": filtered, target: filtered, location: filtered });
    expect(JSON.stringify(event)).not.toMatch(/dummy-private-invite|query-secret|fragment-secret/);
  });

  it.each(["/more/meet", "/en/more/meet", "/more/meeting/public", "/api/meet/rooms", "/more/meet/[roomId]"])(
    "preserves public Meet paths and route templates (%s)", (url) => {
      expect(scrubSentryEvent({ request: { url } }).request.url).toBe(url);
    },
  );

  it.each([
    "/api/lecture/timetable/shares",
    "/api/lecture/timetable/shares/",
    "/api/lecture/timetable/shares/[shareId]",
    "/api/lecture/timetable/shares/%5BshareId%5D",
    "/api/lecture/timetable/shares/%5b%73hareId%5d",
    "/campus/roommates",
    "/campus/roommates/new",
    "/en/campus/roommates/me",
    "/en/campus/roommates/verify/finish",
    "/campus/roommates/[postId]",
    "/api/roommates/posts",
    "/api/roommates/posts/[postId]/reports",
    "/campus/roommates/%6Eew",
    "/camp%75s/roo%6Dmates/%6Eew",
    "/en/campus/roommates/%76erify/finish",
    "/api/roommates/posts/me",
    "/api/roommates/posts/%6De",
    "/api/roommates/posts/%5BpostId%5D/reports",
    "/api/meet/rooms/[roomId]/participants",
    "/en/more/meet/%5BroomId%5D",
    "/%65n/m%6fre/meet/%5BroomId%5D",
    "/%61cademic/%73chedule",
  ])("keeps static and templated private routes recognizable (%s)", (url) => {
    expect(scrubSentryBreadcrumb({ data: { url } })?.data).toEqual({ url });
    expect(scrubSentryEvent({ request: { url } }).request.url).toBe(url);
  });

  it.each([
    ["/campus/roommates/x", "/campus/roommates/[Filtered]"],
    ["/en/campus/roommates/local+fixture", "/en/campus/roommates/[Filtered]"],
    ["/api/roommates/posts/local%20fixture", "/api/roommates/posts/[Filtered]"],
    ["/api/roommates/posts/local%ZZfixture/reports", "/api/roommates/posts/[Filtered]/reports"],
    ["/more/meet/local.fixture", "/more/meet/[Filtered]"],
    ["/api/meet/rooms/local+fixture/participants", "/api/meet/rooms/[Filtered]/participants"],
    ["/en/more/meet/local%ZZfixture", "/en/more/meet/[Filtered]"],
  ])("masks rejected roommate and meeting link inputs (%s)", (url, filtered) => {
    const absoluteUrl = `https://campus.syu.kr${url}?test=private-query#private-fragment`;
    const absoluteFiltered = `https://campus.syu.kr${filtered}`;
    const breadcrumb = scrubSentryBreadcrumb({ category: "fetch", data: { url: absoluteUrl } });
    expect(breadcrumb?.data).toEqual({ url: absoluteFiltered });
    const event = scrubSentryEvent({
      transaction: `GET ${url}`,
      contexts: { nextjs: { request_path: url } },
      request: { url: absoluteUrl },
      breadcrumbs: [{ category: "navigation", data: { to: url } }, breadcrumb!],
    });
    expect(event.transaction).toBe(`GET ${filtered}`);
    expect(event.contexts.nextjs.request_path).toBe(filtered);
    expect(event.request.url).toBe(absoluteFiltered);
    expect(event.breadcrumbs[0].data).toEqual({ to: filtered });
    expect(event.breadcrumbs[1]).toEqual(breadcrumb);
  });

  it.each(["x", "fixture-invalid-share-value-over-24-characters", "fixture%2Fshare", "fixture%ZZ"])(
    "masks rejected timetable share inputs in request and fetch URLs (%s)", (segment) => {
      const collection = "/api/lecture/timetable/shares";
      const url = `https://campus.syu.kr${collection}/${segment}?fixture=query#fragment`;
      const filtered = `https://campus.syu.kr${collection}/[Filtered]`;
      const breadcrumb = scrubSentryBreadcrumb({ category: "fetch", data: { url } });
      expect(breadcrumb?.data).toEqual({ url: filtered });

      const event = scrubSentryEvent({
        contexts: { nextjs: { request_path: `${collection}/${segment}` } },
        request: { url },
        breadcrumbs: [breadcrumb!],
      });
      expect(event.request.url).toBe(filtered);
      expect(event.contexts.nextjs.request_path).toBe(`${collection}/[Filtered]`);
      expect(event.breadcrumbs[0]).toEqual(breadcrumb);
    },
  );

  it("strips a timetable share query from navigation without hiding the page", () => {
    expect(scrubSentryBreadcrumb({ data: { to: "/en/academic/timetable?%73hare=dummy-private-invite#view" } })?.data)
      .toEqual({ to: "/en/academic/timetable" });
  });

  it.each(["", "?query-secret", "#fragment-secret", "?query-secret#fragment-secret"])(
    "masks FCM registration tokens across event URLs with suffix %s",
    (suffix) => {
      const endpoint = "https://fcmregistrations.googleapis.com/v1/projects/test-project/registrations";
      const url = `${endpoint}/fake-fcm-token${suffix}`;
      const filtered = `${endpoint}/[Filtered]`;
      const event = scrubSentryEvent({
        transaction: url,
        request: { url, method: "PATCH" },
        breadcrumbs: [{
          category: "fetch",
          data: { url, from: url, to: url, method: "PATCH", "http.query": "query-secret", "http.fragment": "fragment-secret" },
        }],
        spans: [{
          span_id: "test", trace_id: "test", start_timestamp: 1, timestamp: 2,
          description: `PATCH ${url}`,
          data: { "http.url": url, target: url, location: url, "http.query": "query-secret", "http.fragment": "fragment-secret" },
        }],
      });

      expect(event.transaction).toBe(filtered);
      expect(event.request).toEqual({ url: filtered, method: "PATCH" });
      expect(event.breadcrumbs[0].data).toEqual({ url: filtered, from: filtered, to: filtered, method: "PATCH" });
      expect(event.spans[0].description).toBe(`PATCH ${filtered}`);
      expect(event.spans[0].data).toEqual({ "http.url": filtered, target: filtered, location: filtered });
      expect(JSON.stringify(event)).not.toMatch(/fake-fcm-token|query-secret|fragment-secret/);
    },
  );

  it("preserves registration collection and unrelated paths while removing navigation fragments", () => {
    const collection = "https://fcmregistrations.googleapis.com/v1/projects/test-project/registrations";
    const unrelated = "https://example.com/v1/projects/test-project/registrations/public-id";
    expect(scrubSentryBreadcrumb({ data: { url: collection, from: "/a#fragment-secret", to: unrelated } })?.data)
      .toEqual({ url: collection, from: "/a", to: unrelated });
  });

  it("masks a registration identifier when the fixed registration path is encoded", () => {
    const endpoint = "https://fcmregistrations.googleapis.com/v%31/proj%65cts/test-project/%72egistrations";
    const url = `${endpoint}/fake-fcm-token`;
    expect(scrubSentryBreadcrumb({ data: { url } })?.data).toEqual({ url: `${endpoint}/[Filtered]` });
  });

  it("excludes sensitive login completion traces and strips span URL queries", () => {
    expect(isPrivateRoommateAuthEvent({ request: { url: "https://campus.syu.kr/en/campus/roommates/verify/finish?oobCode=secret" } })).toBe(true);
    expect(isPrivateRoommateAuthEvent({ request: { url: "https://campus.syu.kr/%65n/camp%75s/roommates/%76erify/f%69nish?oobCode=secret" } })).toBe(true);
    expect(isPrivateRoommateAuthEvent({ transaction: "/campus/roommates/verify/finish" })).toBe(true);
    expect(isPrivateRoommateAuthEvent({ contexts: { nextjs: { request_path: "/en/campus/roommates/%76erify/finish" } } })).toBe(true);
    expect(isPrivateRoommateAuthEvent({ contexts: { nextjs: { request_path: "/en/campus/roommates/verify/finish-guide" } } })).toBe(false);
    expect(isPrivateRoommateAuthEvent({ contexts: { nextjs: { request_path: "/academic?next=/en/campus/roommates/%76erify/finish" } } })).toBe(false);
    expect(isPrivateRoommateAuthEvent({ request: { url: "https://campus.syu.kr/academic#look-/campus/roommates/verify/finish" } })).toBe(false);
    expect(isPrivateRoommateAuthEvent({ transaction: "/campus/roommates" })).toBe(false);
    const event = scrubSentryEvent({ spans: [{ span_id: "test", trace_id: "test", start_timestamp: 1, timestamp: 2, description: "GET /finish?oobCode=secret", data: { "http.url": "https://example.com/?oobCode=secret" } }] });
    expect(JSON.stringify(event)).not.toContain("secret");
  });
});
