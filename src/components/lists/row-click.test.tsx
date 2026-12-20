import { fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { RowClick } from "./row-click";

afterEach(() => { document.body.innerHTML = ""; });

function setup() {
  const opened = vi.fn((event: Event) => event.preventDefault());
  const pressed = vi.fn();
  const view = render(<><RowClick /><table><tbody>
    <tr data-row-href="/don/1"><td><a href="/don/1" onClick={(event) => opened(event.nativeEvent)}>Anh Ba</a></td>
      <td data-testid="money">1.000.000 đ</td><td><button type="button" onClick={pressed}>Xem nhanh</button></td></tr>
  </tbody></table></>);
  return { ...view, opened, pressed };
}

it("opens the row's record from anywhere in the row", () => {
  const { getByTestId, opened } = setup();
  fireEvent.click(getByTestId("money"));
  expect(opened).toHaveBeenCalledTimes(1);
});

it("keeps buttons inside the row on their own click", () => {
  const { getByRole, opened, pressed } = setup();
  fireEvent.click(getByRole("button", { name: "Xem nhanh" }));
  expect(pressed).toHaveBeenCalledTimes(1);
  expect(opened).not.toHaveBeenCalled();
});

it("does not open twice when the link itself is clicked", () => {
  const { getByRole, opened } = setup();
  fireEvent.click(getByRole("link", { name: "Anh Ba" }));
  expect(opened).toHaveBeenCalledTimes(1);
});

it("passes Ctrl so the record can open in a new tab", () => {
  const { getByTestId, opened } = setup();
  fireEvent.click(getByTestId("money"), { ctrlKey: true });
  expect((opened.mock.calls[0][0] as MouseEvent).ctrlKey).toBe(true);
});
