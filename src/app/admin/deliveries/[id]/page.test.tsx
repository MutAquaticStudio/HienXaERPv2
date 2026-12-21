import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ access: vi.fn(), delivery: {} as Record<string, unknown>, lines: [] as Record<string, unknown>[], assignments: [] as Record<string, unknown>[] }));
vi.mock("@/lib/access/context", () => ({ requireInternalPermission: mocks.access }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("not found"); } }));
vi.mock("@/modules/delivery/actions", () => ({ assignDeliveryAction: vi.fn(), handoffDeliveryAction: vi.fn(), resolveReturnCaseAction: vi.fn(), submitDeliveryResultAction: vi.fn(),
  uploadDeliveryEvidenceAction: vi.fn(), verifyDeliveryAction: vi.fn(), submitSupplierDeliveryDoneAction: vi.fn() }));
vi.mock("@/modules/delivery/assignment-options", () => ({ listAssignmentEmployees: vi.fn(async () => ({ data: [{ id: "e1", display_name: "Trường" }], error: null })) }));
vi.mock("@/components/delivery/work-item-bridge", () => ({ DeliveryWorkItemBridge: () => null }));
vi.mock("@/components/delivery/delivery-photos", () => ({ DeliveryPhotos: () => null }));
vi.mock("@/components/delivery/owner-work-result-evidence", () => ({ OwnerWorkResultEvidence: () => null }));
vi.mock("@/components/delivery/open-return-case-form", () => ({ OpenReturnCaseForm: () => null }));
vi.mock("@/components/zalo/send-to-customer", () => ({ SendToCustomerZalo: () => null }));
vi.mock("@/components/ui/file-picker", () => ({ FilePicker: () => null }));
vi.mock("@/lib/company/profile", () => ({ loadCompanyProfile: vi.fn(async () => null) }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: vi.fn(async () => ({
    from: (table: string) => {
      const data = (): unknown => {
        switch (table) {
          case "delivery_read": return mocks.delivery;
          case "delivery_line_read": return mocks.lines;
          case "delivery_assignments": return mocks.assignments;
          case "vehicle_status_read": return [{ vehicle_id: "v1", plate_number: "Xe cn nhỏ", capacity_quantity: null, capacity_symbol: null, busy_delivery_number: null, busy_state: null, busy_until: null }];
          case "employees": return { id: "e1", display_name: "Trường" };
          case "sales_order_lines": return [{ id: "sol1", conversion_numerator: 50, conversion_denominator: 1, units_of_measure: { symbol: "bao" } }];
          case "deliveries": return { scheduled_end_at: null, split_from_delivery_id: null };
          default: return null;
        }
      };
      const chain: Record<string, unknown> = {};
      for (const name of ["select", "eq", "in", "order", "limit", "neq"]) chain[name] = () => chain;
      chain.maybeSingle = async () => ({ data: data(), error: null });
      chain.then = (resolve: (value: unknown) => unknown) => resolve({ data: data(), error: null });
      return chain;
    },
  })),
}));

import DeliveryDetailPage from "./page";

const base = { id: "11111111-1111-4111-8111-111111111111", sales_order_id: "so1", customer_id: "c1", delivery_number: "GH-0001", execution_state: "PLANNED", result_kind: null,
  customer_name_snapshot: "Anh Lan Toản", site_name_snapshot: "Công trình Đại Mỗ (ngõ 91/20)", delivery_address_snapshot: "Hà Nội", receiver_name_snapshot: null,
  receiver_phone_snapshot: "0914123456", scheduled_at: "2026-12-14T01:00:00Z", version: 3, employee_id: null, vehicle_id: null, external_carrier_name: null };
const line = { id: "l1", sales_order_line_id: "sol1", material_name_snapshot: "Xi măng PC40", source_mode: "WAREHOUSE", warehouse_id: "w1", planned_base_quantity: "500",
  loaded_base_quantity: null, actual_base_quantity: "0", accepted_base_quantity: "0", billable_base_quantity: "0", base_uom_symbol: "kg" };
const page = async () => render(await DeliveryDetailPage({ params: Promise.resolve({ id: base.id }), searchParams: Promise.resolve({}) }));

afterEach(cleanup);
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-16T09:00:00+07:00"));
  mocks.access.mockResolvedValue({ branchId: "b", permissions: new Set(["delivery.read", "delivery.assign", "delivery.create", "delivery.exception"]) });
  mocks.delivery = { ...base };
  mocks.lines = [line];
  mocks.assignments = [];
  return () => vi.useRealTimers();
});

it("starts with who, where, whom to call and when, in the new words", async () => {
  await page();
  const head = screen.getByRole("region", { name: "Thông tin phiếu giao" });
  expect(within(head).getByText("Anh Lan Toản")).toBeInTheDocument();
  expect(within(head).getByText("Chưa phân người")).toBeInTheDocument();
  expect(within(head).getByText("Trễ 2 ngày")).toBeInTheDocument();
  expect(within(head).getByText("Công trình Đại Mỗ (ngõ 91/20), Hà Nội")).toBeInTheDocument();
  expect(within(head).getByRole("link", { name: "Chỉ đường" })).toHaveAttribute("href", expect.stringContaining("google.com/maps"));
  expect(within(head).getByText("Chưa có tên")).toBeInTheDocument();
  expect(within(head).getByRole("link", { name: /^Gọi .*\(0914123456\)$/ })).toHaveAttribute("href", "tel:0914123456");
  expect(within(head).getByRole("link", { name: /^Zalo .*\(0914123456\)$/ })).toHaveAttribute("href", "https://zalo.me/0914123456");
  expect(within(head).queryByText(/Chưa có 0914/)).not.toBeInTheDocument();
});

it("puts driver, truck and receiver behind one 'Phân người và xe' button", async () => {
  await page();
  const task = screen.getByRole("region", { name: "Việc cần làm" });
  expect(within(task).getByLabelText("Tài xế / thợ giao")).toBeInTheDocument();
  expect(within(task).getByLabelText("Xe")).toBeInTheDocument();
  expect(within(task).getByLabelText("Điện thoại người nhận")).toHaveValue("0914123456");
  expect(within(task).getAllByRole("button")).toHaveLength(1);
  expect(within(task).getByRole("button", { name: "Phân người và xe" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Lưu người nhận" })).not.toBeInTheDocument();
});

it("shows who has it with a small 'Đổi người' once assigned", async () => {
  mocks.delivery = { ...base, execution_state: "ASSIGNED", employee_id: "e1", vehicle_id: "v1", receiver_name_snapshot: "Chị Hoa", scheduled_at: "2026-12-17T01:00:00Z" };
  await page();
  expect(screen.getByText("Đã phân cho Trường · chờ bốc hàng")).toBeInTheDocument();
  expect(screen.queryByText(/^Trễ/)).not.toBeInTheDocument();
  const task = screen.getByRole("region", { name: "Việc cần làm" });
  expect(within(task).getByText("Trường", { selector: "strong" })).toBeInTheDocument();
  expect(within(task).getByText("Xe cn nhỏ")).toBeInTheDocument();
  expect(within(task).getByText(/Bạn không cần thao tác thêm/)).toBeInTheDocument();
  expect(within(task).getByText("Đổi người")).toBeInTheDocument();
});

it("a late note asks to call the driver instead of saying nothing is needed, and links back to Giao hàng", async () => {
  mocks.delivery = { ...base, execution_state: "ASSIGNED", employee_id: "e1", vehicle_id: "v1", scheduled_at: "2026-12-13T01:00:00Z" };
  mocks.assignments = [{ superseded_at: null, external_carrier_phone: "0912 000 111" }];
  await page();
  const task = screen.getByRole("region", { name: "Việc cần làm" });
  expect(within(task).getByText("Phiếu đã trễ 3 ngày. Gọi Trường hỏi lại.")).toBeInTheDocument();
  expect(within(task).queryByText(/Bạn không cần thao tác thêm/)).not.toBeInTheDocument();
  expect(within(task).getAllByRole("link", { name: /^Gọi tài xế/ }).length).toBe(2);
  expect(within(task).getByRole("link", { name: "Zalo tài xế (0912 000 111)" })).toHaveAttribute("href", "https://zalo.me/0912000111");
  expect(screen.getByRole("link", { name: "Về danh sách" })).toHaveAttribute("href", "/admin/giao-hang");
  expect(screen.getByRole("link", { name: "Phiếu giao" })).toHaveAttribute("href", "/admin/giao-hang");
});

it("lists goods in four columns with the unit sold, and keeps the history folded", async () => {
  mocks.delivery = { ...base, execution_state: "VERIFIED", result_kind: "FULL", employee_id: "e1" };
  mocks.lines = [{ ...line, loaded_base_quantity: "500", accepted_base_quantity: "500" }];
  const { container } = await page();
  expect(screen.getByRole("heading", { name: "Hàng giao và ảnh" })).toBeInTheDocument();
  expect(screen.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(["Tên hàng", "Số lượng", "Đơn vị", "Ghi chú"]);
  const row = screen.getAllByRole("row")[1];
  expect(within(row).getByText("10")).toBeInTheDocument();
  expect(within(row).getByText("bao")).toBeInTheDocument();
  expect(within(row).getByText("= 500 kg · Đã lấy lên xe 10 bao · Khách nhận 10 bao")).toBeInTheDocument();
  expect(screen.queryByText("Nguồn, lượng và bằng chứng")).not.toBeInTheDocument();
  expect(screen.queryByText("Thực thi")).not.toBeInTheDocument();
  const history = container.querySelector("details.delivery-history")!;
  expect(history).not.toHaveAttribute("open");
  expect(within(history as HTMLElement).getByText("Kết quả")).toBeInTheDocument();
  expect(within(history as HTMLElement).getByText("Nguồn hàng")).toBeInTheDocument();
});
