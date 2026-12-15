import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { getDictionary } from "@/lib/i18n";
import { MapView } from "./MapView";
import { loadKakaoMapsSdk } from "@/lib/kakao-maps-loader";
import { mockKakaoMaps } from "@/tests/kakao-maps-mock";
import { buildings } from "../lib/mapData";

vi.mock("@/lib/kakao-maps-loader", () => ({ loadKakaoMapsSdk: vi.fn(async () => false) }));
afterEach(() => { vi.mocked(loadKakaoMapsSdk).mockReset().mockResolvedValue(false);delete window.kakao;vi.unstubAllGlobals(); });

it("offers facility access and conditional browser help without blaming cookies or developer settings", async () => {
  const text = getDictionary("ko").pages.map;
  render(<MapView />);
  expect(await screen.findByText(text.unavailableMessage)).toBeVisible();
  expect(screen.queryByText(/Kakao Maps 설정/)).not.toBeInTheDocument();
  const help = screen.getByText(text.unavailableBrowserHelp);
  expect(help).not.toBeVisible();
  fireEvent.click(screen.getByText(text.unavailableHelp));
  expect(help).toBeVisible();
  expect(help).toHaveTextContent("쿠키·사이트 데이터 제한을 사용 중이라면");
});

it("offers a same-page retry and preserves focus on a stable progress status", async () => {
  const text = getDictionary("ko").pages.map;
  vi.mocked(loadKakaoMapsSdk).mockResolvedValueOnce(false).mockImplementationOnce(async () => { mockKakaoMaps();return true; });
  render(<MapView />);
  fireEvent.click(await screen.findByRole("button", { name: text.retry }));
  expect(screen.getByRole("status")).toHaveFocus();
  await screen.findByText(text.selectBuilding);
  expect(screen.queryByRole("button", { name: text.retry })).toBeNull();
});

it("lets users choose any overlapping pin, then splits the group on zoom and releases overlays", async () => {
  const sdk = mockKakaoMaps();
  const spread = sdk.map.getProjection();
  const [first, second] = buildings;
  sdk.map.getProjection.mockReturnValue({
    containerPointFromCoords(point) {
      const { lng } = point as { lng: number };
      if (lng === Number(first.lng)) return { x: 0, y: 0 };
      if (lng === Number(second.lng)) return { x: 9, y: 0 };
      return spread.containerPointFromCoords(point);
    },
  });
  vi.mocked(loadKakaoMapsSdk).mockResolvedValue(true);
  const select = vi.fn();
  const view = render(<MapView onBuildingSelect={select} />);
  const cluster = await screen.findByRole("button", { name: /주변 건물 2개/ });
  expect(sdk.markers).toHaveLength(buildings.length - 1);
  expect(cluster).toHaveAttribute("aria-haspopup", "dialog");
  cluster.focus();
  fireEvent.click(cluster);
  fireEvent.keyDown(document, { key: "Escape" });
  expect(cluster).toHaveFocus();
  fireEvent.click(cluster);
  const dialog = within(screen.getByRole("dialog"));
  fireEvent.click(dialog.getByRole("button", { name: second.name }));
  expect(select).toHaveBeenCalledWith(second.id);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  view.rerender(<MapView selectedBuilding={second.id} onBuildingSelect={select} />);
  const marker = sdk.markers.at(-1)!;
  expect(marker.getPosition()).toMatchObject({ lat: Number(second.lat), lng: Number(second.lng) });
  expect(sdk.windows.at(-1)?.open).toHaveBeenCalledWith(sdk.map, marker);
  sdk.map.getProjection.mockReturnValue(spread);
  const zoom = sdk.event.addListener.mock.calls.filter(([, event]) => event === "zoom_changed").at(-1)![2];
  act(() => zoom());
  expect(screen.queryByRole("button", { name: /주변 건물/ })).toBeNull();
  expect(sdk.markers.at(-1)!.getPosition()).toMatchObject({ lng: Number(first.lng) });
  view.unmount();
  expect(sdk.event.removeListener).toHaveBeenCalledWith(sdk.map, "zoom_changed", zoom);
});
