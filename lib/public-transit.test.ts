// @vitest-environment node

import { EventEmitter } from "node:events";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fetchPublicTransitArrivals,
  PUBLIC_TRANSIT_STOPS,
} from "./public-transit";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));

vi.mock("node:https", () => ({ request }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  request.mockReset();
});

describe("fetchPublicTransitArrivals", () => {
  it("retains successful Gyeonggi station arrivals when every other request fails", async () => {
    const failingStationId = "fixture-outage";
    vi.stubEnv("PUBLIC_DATA_SERVICE_KEY", "fixture");
    vi.stubEnv("SEOUL_BUS_ARRIVAL_URL", "https://seoul.example/arrivals");
    vi.stubEnv("GYEONGGI_BUS_ARRIVAL_URL", "https://gyeonggi.example/arrivals");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 503 })));
    vi.spyOn(console, "error").mockImplementation(() => {});

    request.mockImplementation((url, _options, onResponse) => {
      const stationId = new URL(url).searchParams.get("stationId");
      const response = Object.assign(new EventEmitter(), {
        statusCode: stationId === failingStationId ? 503 : 200,
        setEncoding: vi.fn(),
      });
      const body = {
        response: {
          msgBody: {
            busArrivalList: [
              { stationId, routeId: `route-${stationId}`, routeName: "fixture", predictTime1: 5 },
            ],
          },
        },
      };
      return Object.assign(new EventEmitter(), {
        removeHeader: vi.fn(),
        setTimeout: vi.fn(),
        end: () => {
          queueMicrotask(() => {
            onResponse(response);
            response.emit("data", JSON.stringify(body));
            response.emit("end");
          });
        },
      });
    });

    const stations = PUBLIC_TRANSIT_STOPS.filter((stop) => stop.gyeonggiStationIds);
    const stationIds = stations.map((stop) => stop.gyeonggiStationIds!);
    stations.forEach((stop, index) => {
      stop.gyeonggiStationIds = [...stationIds[index], failingStationId];
    });

    try {
      const result = await fetchPublicTransitArrivals();
      expect(result.sourceStatus).toBe("partial");
      expect(result.data).toHaveLength(4);
      expect(result.stopStatuses).toEqual(Object.fromEntries(
        stations.map((stop) => [
          stop.id.replace("gyeonggi-", ""),
          { status: "partial", providers: { seoul: "error", gyeonggi: "partial" } },
        ]),
      ));
      expect(result.data.flatMap((stop) => stop.arrivals)).toEqual(expect.arrayContaining(
        stationIds.flat().map((stationId) => expect.objectContaining({
          routeId: `route-${stationId}`,
          predictTime1: 5,
        })),
      ));
    } finally {
      stations.forEach((stop, index) => {
        stop.gyeonggiStationIds = stationIds[index];
      });
    }
  });
});
