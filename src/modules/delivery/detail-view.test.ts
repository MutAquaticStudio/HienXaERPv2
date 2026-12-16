import { expect, it } from "vitest";
import { deliveryAddress, goodsNote } from "./detail-view";

it("joins the site and the saved address without repeating them", () => {
  expect(deliveryAddress("Công trình Lan Toản Đại Mỗ (ngõ 91/20)", "Hà Nội")).toEqual({ text: "Công trình Lan Toản Đại Mỗ (ngõ 91/20), Hà Nội", thin: false });
  expect(deliveryAddress("Hà Nội", "Hà Nội")).toEqual({ text: "Hà Nội", thin: true });
  expect(deliveryAddress("Nhà chị Hoa", "Số 12 ngõ 5 Tây Mỗ, Nam Từ Liêm, Hà Nội").text).toBe("Nhà chị Hoa, Số 12 ngõ 5 Tây Mỗ, Nam Từ Liêm, Hà Nội");
  expect(deliveryAddress(null, "Số 12 ngõ 5 Tây Mỗ").text).toBe("Số 12 ngõ 5 Tây Mỗ");
});

it("leaves empty notes out", () => {
  expect(goodsNote(["≈ 150 kg", false, null, "Khách nhận 3 bao"])).toBe("≈ 150 kg · Khách nhận 3 bao");
  expect(goodsNote([false])).toBe("");
});
