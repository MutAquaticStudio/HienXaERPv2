import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ContactButtons } from "./contact-buttons";
afterEach(cleanup);

it("opens a call and a Zalo chat with one tap", () => {
  render(<ContactButtons phone="0912 345 678" who="Anh Hùng" />);
  expect(screen.getByRole("link", { name: "Gọi Anh Hùng (0912 345 678)" })).toHaveAttribute("href", "tel:0912345678");
  expect(screen.getByRole("link", { name: "Zalo Anh Hùng (0912 345 678)" })).toHaveAttribute("href", "https://zalo.me/0912345678");
});

it("shows only Gọi for a landline, and nothing without a usable number", () => {
  const { container } = render(<><ContactButtons phone="024 3855 1234" /><ContactButtons phone="" /><ContactButtons phone={null} /><ContactButtons phone="12" /></>);
  expect(screen.getAllByRole("link")).toHaveLength(1);
  expect(screen.getByRole("link", { name: "Gọi (024 3855 1234)" })).toHaveAttribute("href", "tel:02438551234");
  expect(container.querySelectorAll(".contact-buttons")).toHaveLength(1);
});

it("keeps a named call button readable", () => {
  render(<ContactButtons phone="0912345678" who="Đại" callLabel="Gọi Đại" withZalo={false} />);
  expect(screen.getByRole("link", { name: "Gọi Đại (0912345678)" })).toHaveTextContent("Gọi Đại");
  expect(screen.queryByRole("link", { name: /Zalo/ })).toBeNull();
});
