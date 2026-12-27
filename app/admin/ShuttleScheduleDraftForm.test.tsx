import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { expect, it } from "vitest";
import { newShuttleDraft, ShuttleScheduleDraftForm, type ShuttleDraftInput } from "./ShuttleScheduleDraftForm";

function Draft({ kind }: { kind: ShuttleDraftInput["kind"] }) {
  const [draft, setDraft] = useState(() => newShuttleDraft(kind));
  return <ShuttleScheduleDraftForm draft={draft} issues={[]} onChange={setDraft} />;
}

it.each([
  ["special", "특별운행 행 추가"],
  ["regular", "정규 편성 추가"],
] as const)("focuses the new route after adding a %s schedule row", async (kind, label) => {
  render(<Draft kind={kind} />);
  const add = screen.getByRole("button", { name: label });
  add.focus();
  fireEvent.click(add);

  const routes = screen.getAllByRole("combobox", { name: "노선" });
  expect(routes).toHaveLength(2);
  await waitFor(() => expect(routes[1]).toHaveFocus());
  const remove = screen.getByRole("button", { name: kind === "special" ? "특별운행 2 삭제" : "정규 편성 2 삭제" });
  expect(remove).toHaveClass("ui-button-ghost", "admin-shuttle-remove");
  fireEvent.click(remove);
  expect(screen.getAllByRole("combobox", { name: "노선" })).toHaveLength(1);
});

it("reserves the removal treatment for removable dates and keeps the first date", () => {
  render(<Draft kind="special" />);
  const add = screen.getByRole("button", { name: "운행 날짜 추가" });
  expect(add).not.toHaveClass("admin-shuttle-remove");
  fireEvent.click(add);
  const remove = screen.getByRole("button", { name: "운행 날짜 2 삭제" });
  expect(remove).toHaveClass("ui-button-ghost", "admin-shuttle-remove");
  fireEvent.click(remove);
  expect(screen.getByLabelText("운행 날짜 1 (KST)")).toBeVisible();
  expect(screen.queryByRole("button", { name: /운행 날짜 .* 삭제/ })).toBeNull();
});
