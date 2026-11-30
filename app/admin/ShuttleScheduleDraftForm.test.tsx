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
});
