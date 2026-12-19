// @vitest-environment node
import { EventEmitter, once } from "node:events";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const challengeHtml = `window.BUS_CHALLENGE = {
  seed: "1234567890abcdef", ts: 1789696800,
  sig: "0123456789abcdef0123456789abcdef"
};`;

function mockUpstream(
  transport: typeof http | typeof https,
  responses: { status: number; body: string; headers?: http.IncomingHttpHeaders; reusedSocket?: boolean }[],
) {
  const sent: {
    method: string;
    path: string;
    headers: Record<string, string | number | readonly string[] | undefined>;
    body: string;
  }[] = [];

  vi.spyOn(transport, "request").mockImplementation((
    (options: http.RequestOptions, callback: (response: http.IncomingMessage) => void) => {
      const request = new EventEmitter() as http.ClientRequest;
      const headers: http.OutgoingHttpHeaders = {
        ...Object.fromEntries(Object.entries(options.headers ?? {}).map(
          ([name, value]) => [name.toLowerCase(), value],
        )),
        "x-vercel-id": "icn1::test-request",
        "x-invocation-id": "test-invocation",
      };
      let body = "";

      request.removeHeader = (name) => { delete headers[name.toLowerCase()]; };
      request.setTimeout = () => request;
      request.write = ((chunk: string) => { body += chunk; return true; }) as typeof request.write;
      request.end = (() => {
        sent.push({
          method: options.method ?? "GET",
          path: options.path ?? "/",
          headers: { ...headers },
          body,
        });
        const next = responses.shift();
        if (!next) throw new Error("Unexpected upstream request");
        request.reusedSocket = next.reusedSocket ?? false;
        const response = new EventEmitter() as http.IncomingMessage;
        response.statusCode = next.status;
        response.headers = next.headers ?? {};
        response.destroy = () => response;
        callback(response);
        response.emit("data", Buffer.from(next.body));
        response.emit("end");
        return request;
      }) as typeof request.end;

      return request;
    }
  ) as typeof transport.request);

  return sent;
}

function configureEndpoint(origin: string) {
  vi.stubEnv("SHUTTLE_LOCATION_URL", `${origin}/location.php`);
  vi.stubEnv("SHUTTLE_PAGE_URL", `${origin}/page.html`);
  vi.stubEnv("SHUTTLE_REFERER", `${origin}/page.html`);
  vi.stubEnv("SHUTTLE_USER_AGENT", "test-shuttle-client");
  vi.stubEnv("SHUTTLE_CHALLENGE_SALT", "test-salt");
  vi.stubEnv("SHUTTLE_TRACE_HEADER_COMPAT_HOST", "upstream.example.com");
}

async function withLoopback(server: net.Server, run: (port: number) => Promise<void>) {
  const sockets = new Set<net.Socket>();
  server.on("connection", socket => {
    sockets.add(socket);
    socket.once("close", () => sockets.delete(socket));
  });
  const listening = once(server, "listening");
  server.listen(0, "127.0.0.1");
  await listening;
  try {
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Missing loopback port");
    await run(address.port);
  } finally {
    const closed = once(server, "close");
    server.close();
    for (const socket of sockets) socket.destroy();
    await closed;
  }
}

function phaseWarnings() {
  return vi.mocked(console.warn).mock.calls.filter(([tag]) => tag === "[shuttle-phase]")
    .map(([, details]) => JSON.parse(String(details)));
}

function upstreamResponses(method: "info" | "warn") {
  return vi.mocked(console[method]).mock.calls.filter(([tag]) => tag === "[shuttle-upstream-response]")
    .map(([, details]) => JSON.parse(String(details)));
}

function parseFrames() {
  return [...vi.mocked(console.info).mock.calls, ...vi.mocked(console.warn).mock.calls]
    .filter(([tag]) => tag === "[shuttle-collection]")
    .map(([, details]) => JSON.parse(String(details)))
    .filter(({ stage }) => stage === "parse");
}

describe("GET /api/bus/shuttle", () => {
  it("keeps an explicit device timestamp through the public receiver and cache", async () => {
    configureEndpoint("https://upstream.example.com");
    const measuredAt=Date.now()-1000;
    const sent=mockUpstream(https,[{status:200,body:challengeHtml},{status:200,body:JSON.stringify({returnCode:"200",data:[{
      id:"test-vehicle",name:"test",lat:37.64,lon:127.1,status:2,routeid:1,measuredAt,
    }]})}]);
    const {GET}=await import("./route");
    expect((await (await GET()).json()).data[0].measuredAt).toBe(measuredAt);
    expect((await (await GET()).json()).data[0].measuredAt).toBe(measuredAt);
    expect(sent).toHaveLength(2);
  });

  it("keeps cached receiver observations specific to the effective plan", async () => {
    configureEndpoint("https://upstream.example.com");
    const sent = mockUpstream(https, ["raw", "before", "after"].flatMap(id => [
      { status: 200, body: challengeHtml },
      { status: 200, body: JSON.stringify({ returnCode: "200", data: [
        { id, name: id, lat: 37.64, lon: 127.1, status: 2, routeid: 1 },
      ] }) },
    ]));
    const { GET } = await import("./route");
    const { getShuttleReceiverLocations } = await import("@/lib/server/shuttle-receiver");
    expect((await (await GET()).json()).data[0].id).toBe("raw");
    const results = await Promise.all([
      getShuttleReceiverLocations("old-plan"),
      getShuttleReceiverLocations("old-plan"),
    ]);
    for (const response of results) expect((await response.json()).data[0].id).toBe("before");
    expect((await (await getShuttleReceiverLocations("corrected-plan")).json()).data[0].id).toBe("after");
    expect(sent).toHaveLength(6);
  });

  it("keeps only the route and direction of a rejected measurement in a private plan frame", async () => {
    configureEndpoint("https://upstream.example.com");
    const position = { id: "test-vehicle", name: "test", lat: 37.64, lon: 127.1, status: 2, routeid: 1 };
    const body = JSON.stringify({ returnCode: "200", data: [
      { ...position, measuredAt: "ambiguous" }, { ...position, id: "duplicate-direction", measuredAt: null },
    ] });
    const sent = mockUpstream(https, [
      { status: 200, body: challengeHtml }, { status: 200, body },
      { status: 200, body: challengeHtml }, { status: 200, body },
    ]);
    const { GET } = await import("./route");
    const { getShuttleReceiverLocations } = await import("@/lib/server/shuttle-receiver");
    const confirmed = await (await getShuttleReceiverLocations("test-plan")).json();
    expect(confirmed).toMatchObject({ success: true, data: [], rejectedMeasurements: [{ routeid: 1, status: 2 }] });
    expect(JSON.stringify(confirmed)).not.toContain("test-vehicle");
    expect(await (await getShuttleReceiverLocations("test-plan")).json()).toEqual(confirmed);
    const legacy = await (await GET()).json();
    expect(legacy).toMatchObject({ success: true, data: [{ id: "test-vehicle" }, { id: "duplicate-direction" }] });
    expect(legacy).not.toHaveProperty("rejectedMeasurements");
    expect(sent).toHaveLength(4);
  });

  it("fails a confirmed plan when the provider did not return a location array", async () => {
    configureEndpoint("https://upstream.example.com");
    mockUpstream(https, [{ status: 200, body: challengeHtml },
      { status: 200, body: JSON.stringify({ returnCode: "200", data: null }) }]);
    const { getShuttleReceiverLocations } = await import("@/lib/server/shuttle-receiver");
    const response = await getShuttleReceiverLocations("test-plan");
    expect(response.status).toBe(502);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toMatchObject({ success: false, sourceStatus: "error" });
    expect(parseFrames()).toEqual([{
      stage: "parse", mode: "passenger", outcome: "invalid-list", counts: {},
    }]);
  });

  it("keeps a valid parked fleet fresh while excluding inactive vehicles from both receiver modes", async () => {
    configureEndpoint("https://upstream.example.com");
    const parked = { id: "test-parked-vehicle", name: "test", lat: 37.64, lon: 127.1, status: 0, routeid: 1 };
    const result = { status: 200, body: JSON.stringify({ returnCode: "200", data: [parked, { ...parked, measuredAt: null }] }) };
    const sent = mockUpstream(https, [{ status: 200, body: challengeHtml }, result, { status: 200, body: challengeHtml }, result]);
    const { GET } = await import("./route");
    const { getShuttleReceiverLocations } = await import("@/lib/server/shuttle-receiver");

    for (const response of [await getShuttleReceiverLocations("test-plan"), await GET()]) {
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ success: true, data: [], sourceStatus: "fresh" });
    }
    expect(sent).toHaveLength(4);
    const counts = { raw: 2, active: 0, inactive: 2, malformed: 0, rejectedMeasurement: 0 };
    expect(parseFrames()).toEqual([
      { stage: "parse", mode: "passenger", outcome: "filtered-inactive", counts },
      { stage: "parse", mode: "legacy", outcome: "filtered-inactive", counts },
    ]);
    expect(JSON.stringify(parseFrames())).not.toMatch(/test-parked-vehicle|37\.64|127\.1/);
  });

  it.each([false, true])("rejects a malformed-only position list even when a parked row is present: %s", async withParked => {
    configureEndpoint("https://upstream.example.com");
    const malformed = { id: "test-malformed-vehicle", name: "test", lat: 91, lon: 127.1, status: 2, routeid: 1 };
    const parked = { ...malformed, id: "test-parked-vehicle", lat: 37.64, status: 0 };
    const data = withParked ? [malformed, parked] : [malformed];
    mockUpstream(https, [{ status: 200, body: challengeHtml },
      { status: 200, body: JSON.stringify({ returnCode: "200", data }) }]);
    const { getShuttleReceiverLocations } = await import("@/lib/server/shuttle-receiver");

    const response = await getShuttleReceiverLocations("test-plan");
    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({ success: false, data: [], sourceStatus: "error" });
    expect(parseFrames()).toEqual([{
      stage: "parse", mode: "passenger", outcome: "no-valid-rows",
      counts: { raw: data.length, active: 0, inactive: withParked ? 1 : 0, malformed: 1, rejectedMeasurement: 0 },
    }]);
  });

  it("counts every parsed row without leaking source values or discarding a valid moving sibling", async () => {
    configureEndpoint("https://upstream.example.com");
    const moving = { id: "test-moving-vehicle", name: "test", lat: 37.64, lon: 127.1, status: 2, routeid: 1 };
    const data = [moving, { ...moving, id: "test-parked", status: 0 },
      { ...moving, id: "test-malformed", routeid: 5 }, { ...moving, id: "test-bad-clock", measuredAt: null }];
    mockUpstream(https, [{ status: 200, body: challengeHtml },
      { status: 200, body: JSON.stringify({ returnCode: "200", data }) }]);
    const { getShuttleReceiverLocations } = await import("@/lib/server/shuttle-receiver");

    const response = await getShuttleReceiverLocations("test-plan");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ success: true, data: [{ id: moving.id }],
      rejectedMeasurements: [{ routeid: 1, status: 2 }], sourceStatus: "fresh" });
    expect(parseFrames()).toEqual([{
      stage: "parse", mode: "passenger", outcome: "ready",
      counts: { raw: 4, active: 1, inactive: 1, malformed: 1, rejectedMeasurement: 1 },
    }]);
    expect(JSON.stringify(parseFrames())).not.toMatch(/test-moving-vehicle|test-bad-clock|37\.64|127\.1/);
  });

  it("reports genuine empty arrays distinctly from legacy missing arrays", async () => {
    configureEndpoint("https://upstream.example.com");
    mockUpstream(https, [
      { status: 200, body: challengeHtml }, { status: 200, body: JSON.stringify({ returnCode: "200", data: [] }) },
      { status: 200, body: challengeHtml }, { status: 200, body: JSON.stringify({ returnCode: "200" }) },
    ]);
    const { GET } = await import("./route");
    const { getShuttleReceiverLocations } = await import("@/lib/server/shuttle-receiver");

    expect(await (await getShuttleReceiverLocations("test-plan")).json()).toMatchObject({ success: true, data: [], sourceStatus: "fresh" });
    expect(await (await GET()).json()).toMatchObject({ success: true, data: [], sourceStatus: "fresh" });
    expect(parseFrames()).toEqual([
      { stage: "parse", mode: "passenger", outcome: "empty", counts: { raw: 0, active: 0, inactive: 0, malformed: 0, rejectedMeasurement: 0 } },
      { stage: "parse", mode: "legacy", outcome: "invalid-list", counts: {} },
    ]);
  });

  beforeEach(() => {
    vi.resetModules();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "info").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each(["http", "https"])(
    "removes platform trace headers from the configured compatible %s upstream before sending",
    async (protocol) => {
      const origin = `${protocol}://upstream.example.com`;
      configureEndpoint(origin);
      const sent = mockUpstream(protocol === "https" ? https : http, [
        { status: 200, body: challengeHtml },
        { status: 200, body: JSON.stringify({ returnCode: "200", data: [] }) },
      ]);
      const { GET } = await import("./route");

      const response = await GET();

      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ success: true, sourceStatus: "fresh", data: [] });
      expect(sent.map(({ method, path }) => ({ method, path }))).toEqual([
        { method: "GET", path: "/page.html" },
        { method: "POST", path: "/location.php" },
      ]);
      for (const { headers } of sent) {
        expect(headers).not.toHaveProperty("x-vercel-id");
        expect(headers).not.toHaveProperty("x-invocation-id");
        expect(headers).toMatchObject({ "user-agent": "test-shuttle-client", "cache-control": "no-cache" });
      }
      expect(sent[1].headers).toMatchObject({
        origin,
        referer: `${origin}/page.html`,
        "x-requested-with": "XMLHttpRequest",
        "content-type": "application/x-www-form-urlencoded; charset=UTF-8",
        "content-length": Buffer.byteLength(sent[1].body),
      });
      expect(new URLSearchParams(sent[1].body).get("_a")).toBe("a0e3f4b193058158");
    },
  );

  it("preserves platform trace headers for another configured host", async () => {
    configureEndpoint("https://bus.example.com");
    const sent = mockUpstream(https, [
      { status: 200, body: challengeHtml },
      { status: 200, body: JSON.stringify({ returnCode: "200", data: [] }) },
    ]);
    const { GET } = await import("./route");

    expect((await GET()).status).toBe(200);
    expect(sent).toHaveLength(2);
    for (const { headers } of sent) {
      expect(headers).toMatchObject({
        "x-vercel-id": "icn1::test-request",
        "x-invocation-id": "test-invocation",
      });
    }
  });

  it("preserves platform trace headers when compatibility is not configured", async () => {
    configureEndpoint("https://upstream.example.com");
    vi.stubEnv("SHUTTLE_TRACE_HEADER_COMPAT_HOST", undefined);
    const sent = mockUpstream(https, [
      { status: 200, body: challengeHtml },
      { status: 200, body: JSON.stringify({ returnCode: "200", data: [] }) },
    ]);
    const { GET } = await import("./route");

    expect((await GET()).status).toBe(200);
    expect(sent).toHaveLength(2);
    for (const { headers } of sent) {
      expect(headers).toMatchObject({
        "x-vercel-id": "icn1::test-request",
        "x-invocation-id": "test-invocation",
      });
    }
  });

  it.each(["GET", "POST"])("reports a genuine upstream %s 403 without leaking response data and keeps the cooldown", async (method) => {
    configureEndpoint("http://upstream.example.com");
    const rejected = {
      status: 403, body: "private-response-body", reusedSocket: method === "POST",
      headers: {
        "content-type": method === "GET" ? "text/html; charset=private-parameter" : "application/private-content-type",
        "retry-after": "private-retry-value",
        "www-authenticate": "private-auth-value",
        "set-cookie": ["private-cookie=value"],
        "x-request-id": "private-origin-id",
      },
    };
    const responses = method === "GET" ? [rejected] : [{ status: 200, body: challengeHtml }, rejected];
    const sent = mockUpstream(http, responses);
    const { GET } = await import("./route");

    const response = await GET();

    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({ success: false, sourceStatus: "error" });
    const phase = method === "GET" ? "html" : "positions";
    expect(phaseWarnings()).toMatchObject([{ phase, status: 403, outcome: "upstream" }]);
    expect(upstreamResponses("warn")).toEqual([{
      phase, status: 403, transport: "http", reusedSocket: method === "POST", headersMs: expect.any(Number),
      content: method === "GET" ? "html" : "other", hasRetryAfter: true, hasAuthChallenge: true,
    }]);
    expect(console.error).toHaveBeenCalledWith("Failed to fetch shuttle bus locations:", "unavailable");
    expect((await GET()).status).toBe(502);
    expect(sent).toHaveLength(method === "GET" ? 1 : 2);
    expect(upstreamResponses("warn")).toHaveLength(1);
    const logs = JSON.stringify([vi.mocked(console.error).mock.calls, vi.mocked(console.warn).mock.calls, vi.mocked(console.info).mock.calls]);
    expect(logs).not.toMatch(/private-|upstream\.example\.com|page\.html|location\.php|test-salt/);
  });

  it("samples 2xx response headers once per phase per minute without suppressing a later 403", async () => {
    configureEndpoint("https://upstream.example.com");
    const clock = vi.spyOn(Date, "now").mockReturnValue(1_000);
    const html = { status: 200, body: challengeHtml, headers: { "content-type": "text/html; charset=UTF-8" } };
    const locations = { status: 200, body: JSON.stringify({ returnCode: "200", data: [] }),
      headers: { "content-type": "application/json" } };
    const sent = mockUpstream(https, [html, locations, html, locations, html, locations,
      { status: 403, body: "Forbidden" }]);
    const { getShuttleReceiverLocations } = await import("@/lib/server/shuttle-receiver");

    expect((await getShuttleReceiverLocations("plan-one")).status).toBe(200);
    expect((await getShuttleReceiverLocations("plan-two")).status).toBe(200);
    const sample = { status: 200, transport: "https", reusedSocket: false, headersMs: expect.any(Number),
      hasRetryAfter: false, hasAuthChallenge: false };
    const first = [{ ...sample, phase: "html", content: "html" }, { ...sample, phase: "positions", content: "json" }];
    expect(upstreamResponses("info")).toEqual(first);

    clock.mockReturnValue(61_000);
    expect((await getShuttleReceiverLocations("plan-three")).status).toBe(200);
    expect((await getShuttleReceiverLocations("plan-four")).status).toBe(502);
    expect(upstreamResponses("info")).toEqual([...first, ...first]);
    expect(upstreamResponses("warn")).toEqual([{
      ...sample, phase: "html", status: 403, content: "missing",
    }]);
    expect(sent).toHaveLength(7);
  });

  it.each(["socket", "dns", "connect", "headers"] as const)("classifies a timeout while waiting for %s", async waitStage => {
    configureEndpoint("http://upstream.example.com");
    const deadline = new AbortController();
    const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValueOnce(deadline.signal);
    const request = new EventEmitter() as http.ClientRequest;
    request.reusedSocket = waitStage === "headers";
    const socket = Object.assign(new EventEmitter(), { connecting: !request.reusedSocket });
    request.removeHeader = () => {};
    request.setTimeout = () => request;
    request.end = (() => {
      queueMicrotask(() => {
        if (waitStage !== "socket") request.emit("socket", socket);
        if (waitStage === "connect") socket.emit("lookup", null, "127.0.0.1", 4, "upstream.example.com");
        deadline.abort(new DOMException("Timed out", "TimeoutError"));
        request.emit("error", new Error("Aborted while waiting"));
        request.emit("close");
      });
      return request;
    }) as typeof request.end;
    const open = vi.spyOn(http, "request").mockReturnValue(request);
    const { GET } = await import("./route");

    expect((await GET()).status).toBe(502);
    expect(timeout).toHaveBeenCalledWith(3500);
    expect(open).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ signal: deadline.signal }), expect.any(Function));
    expect(phaseWarnings()).toMatchObject([{ phase: "html", outcome: "timeout", waitStage, durationMs: expect.any(Number) }]);
    expect(socket.eventNames()).toEqual([]);
  });

  it.each(["tls", "headers"] as const)("identifies a real upstream HTML stall at %s", async waitStage => {
    let connections = 0;
    const server = waitStage === "tls" ? net.createServer() : http.createServer(() => {});
    server.on("connection", () => { connections++; });
    await withLoopback(server, async port => {
      configureEndpoint(`${waitStage === "tls" ? "https" : "http"}://127.0.0.1:${port}`);
      const { GET } = await import("./route");

      expect((await GET()).status).toBe(502);
      expect(connections).toBe(1);
      const warnings = phaseWarnings();
      expect(warnings).toMatchObject([{ phase: "html", outcome: "timeout", waitStage, durationMs: expect.any(Number) }]);
      expect(warnings[0].durationMs).toBeGreaterThanOrEqual(3400);
      expect(warnings[0].durationMs).toBeLessThan(6000);
    });
  }, 10_000);

  it("bounds a continuously trickling positions response and lets the next lookup recover", async () => {
    const methods: (string | undefined)[] = [];
    const locationsJson = JSON.stringify({ returnCode: "200", data: [] });
    let chunks = 0;
    const server = http.createServer((request, response) => {
      methods.push(request.method);
      if (request.method === "GET") {
        response.end(challengeHtml);
        return;
      }
      if (methods.length !== 2) {
        response.end(locationsJson);
        return;
      }
      response.writeHead(200, { "Content-Type": "application/json" });
      response.write(" ");
      const trickle = setInterval(() => {
        chunks++;
        if (chunks === 25) {
          response.end(locationsJson);
          clearInterval(trickle);
        } else {
          response.write(" ");
        }
      }, 200);
      response.once("close", () => clearInterval(trickle));
    });
    await withLoopback(server, async port => {
      configureEndpoint(`http://127.0.0.1:${port}`);
      const { GET } = await import("./route");

      const stalled = await GET();
      expect(stalled.status).toBe(502);
      expect(await stalled.json()).toMatchObject({ success: false, sourceStatus: "error" });
      expect(chunks).toBeGreaterThan(2);
      expect(chunks).toBeLessThan(25);
      const warnings = phaseWarnings();
      expect(warnings).toMatchObject([{ phase: "positions", outcome: "timeout", waitStage: "body", durationMs: expect.any(Number) }]);
      expect(warnings[0].durationMs).toBeGreaterThanOrEqual(3400);
      expect(warnings[0].durationMs).toBeLessThan(6000);

      const recovered = await GET();
      expect(recovered.status).toBe(200);
      expect(await recovered.json()).toMatchObject({ success: true, data: [], stale: false });
      expect(methods).toEqual(["GET", "POST", "GET", "POST"]);
    });
  }, 10_000);

  it("reports a 403 at the headers and applies cooldown while the positions body is still open", async () => {
    const methods: (string | undefined)[] = [];
    const server = http.createServer((request, response) => {
      methods.push(request.method);
      if (request.method === "GET") {
        response.end(challengeHtml);
      } else {
        response.writeHead(403, { "Content-Type": "text/plain" });
        response.flushHeaders();
      }
    });
    await withLoopback(server, async port => {
      configureEndpoint(`http://127.0.0.1:${port}`);
      const { GET } = await import("./route");

      const blocked = await GET();
      expect(blocked.status).toBe(502);
      expect(await blocked.json()).toMatchObject({ success: false, sourceStatus: "error" });
      const warnings = phaseWarnings();
      expect(warnings).toMatchObject([{ phase: "positions", outcome: "upstream", status: 403, durationMs: expect.any(Number) }]);
      expect(warnings[0].durationMs).toBeLessThan(2000);
      expect(upstreamResponses("warn")).toEqual([{
        phase: "positions", status: 403, transport: "http", reusedSocket: expect.any(Boolean),
        headersMs: expect.any(Number), content: "text", hasRetryAfter: false, hasAuthChallenge: false,
      }]);
      expect((await GET()).status).toBe(502);
      expect(methods).toEqual(["GET", "POST"]);
    });
  }, 10_000);
});
