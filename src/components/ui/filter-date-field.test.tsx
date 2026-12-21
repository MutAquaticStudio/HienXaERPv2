import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { FilterDateField } from "./filter-date-field";
afterEach(cleanup);

it("shows dd/mm/yyyy, sends YYYY-MM-DD and applies the filter once a day is typed", () => {
  const submit = vi.fn((event: Event) => event.preventDefault());
  const { container } = render(<form onSubmit={(event) => submit(event.nativeEvent)}><FilterDateField name="createdFrom" label="Ngày tạo từ" defaultValue="2026-11-01" /></form>);
  const box = screen.getByLabelText("Ngày tạo từ");
  expect(box).toHaveValue("01/11/2026");
  expect(submit).not.toHaveBeenCalled();
  fireEvent.change(box, { target: { value: "13/11/2026" } });
  fireEvent.blur(box);
  expect(container.querySelector('input[name="createdFrom"]')).toHaveValue("2026-11-13");
  expect(submit).toHaveBeenCalledTimes(1);
});
