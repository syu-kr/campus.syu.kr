import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ readPublicDataBundle: vi.fn() }));
vi.mock("@/lib/server/home-data", () => ({ getHomeCafeteriaSnapshot: vi.fn(async () => ({ menus: [], checkedAt: null, stale: false })) }));
vi.mock("@/lib/server/public-data", () => ({ readPublicDataBundle: mocks.readPublicDataBundle }));
vi.mock("@/lib/server/public-data-storage", () => ({ publicDataFirebaseEnabled: () => process.env.PUBLIC_DATA_BACKEND === "firebase" }));
vi.mock("@/app/features/cafeteria/CafeteriaPageClient", () => ({ CafeteriaPageClient: () => null }));

import CafeteriaPage from "./page";

const menu = {
  updatedAt: "2026-10-15T00:00:00Z",
  weekStart: "2026-10-12",
  days: [{ date: "2026-10-15", breakfast: [], lunch: ["식단"], dinner: null }],
};

beforeEach(() => { mocks.readPublicDataBundle.mockReset(); });
afterEach(() => vi.unstubAllEnvs());

it.each(["", "pages", "firebase"])("passes only the runtime backend choice to the cafeteria client (%s)", async (backend) => {
  vi.stubEnv("PUBLIC_DATA_BACKEND", backend);
  vi.stubEnv("NEXT_PUBLIC_CAFETERIA_JSON_URL", "");
  const page = await CafeteriaPage({ searchParams: Promise.resolve({}) });
  expect(page.props.firebaseDataEnabled).toBe(backend === "firebase");
  expect(page.props.initialSnapshot).toEqual({ menus: [], checkedAt: null, stale: false });
  expect(mocks.readPublicDataBundle).not.toHaveBeenCalled();
});

it.each(["firebase-storage", "bundled-fallback"])("seeds the selected Manna House menu with %s provenance", async (source) => {
  vi.stubEnv("PUBLIC_DATA_BACKEND", "firebase");
  mocks.readPublicDataBundle.mockResolvedValue({ source, data: { "student-restaurant-1.json": menu } });
  const page = await CafeteriaPage({ searchParams: Promise.resolve({ restaurant: ["manna", "su-lounge"] }) });
  expect(mocks.readPublicDataBundle).toHaveBeenCalledWith(["student-restaurant-1.json"]);
  expect(page.props.initialStudentRestaurant).toEqual({
    menu: source === "bundled-fallback" ? { ...menu, firebaseFallback: true } : menu,
    fetchedAt: expect.any(Number),
  });
});

it("allows the configured client retry after a server-side menu failure", async () => {
  vi.stubEnv("PUBLIC_DATA_BACKEND", "firebase");
  mocks.readPublicDataBundle.mockRejectedValue(new Error("temporarily unavailable"));
  const page = await CafeteriaPage({ searchParams: Promise.resolve({ restaurant: "manna" }) });
  expect(page.props.initialStudentRestaurant).toBeUndefined();
  expect(page.props.firebaseDataEnabled).toBe(true);
});
