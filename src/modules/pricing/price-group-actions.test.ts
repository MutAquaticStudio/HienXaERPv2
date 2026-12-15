import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ rpc: vi.fn(), permissions: new Set(["pricing.manage", "customers.manage"]) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/access/context", () => ({ requireInternalPermission: vi.fn(async () => ({ branchId: "branch-a", permissions: m.permissions })) }));
vi.mock("@/lib/supabase/server", () => ({ createServerSupabase: vi.fn(async () => ({ rpc: m.rpc })) }));
import { assignPriceGroupCustomerAction, savePriceGroupAction } from "./price-group-actions";

const operationId = "11111111-1111-4111-8111-111111111111";
beforeEach(() => { m.rpc.mockReset(); m.rpc.mockResolvedValue({ data: "DAI_LY", error: null }); });

it("saves the group code in upper case", async () => {
  expect((await savePriceGroupAction({ operationId, code: " dai_ly ", name: "Đại lý", active: true, reason: "Thêm nhóm" })).success).toBe(true);
  expect(m.rpc).toHaveBeenCalledWith("save_customer_price_group", { target_branch_id: "branch-a", group_code: "DAI_LY", group_name: "Đại lý", group_active: true, change_reason: "Thêm nhóm", operation_id: operationId });
});

it("saves without a reason and records a plain description instead (FB7)", async () => {
  expect((await savePriceGroupAction({ operationId, code: "SI", name: "Sỉ", active: true })).success).toBe(true);
  expect(m.rpc).toHaveBeenCalledWith("save_customer_price_group", expect.objectContaining({ change_reason: "Cập nhật nhóm giá" }));
});

it("refuses unreadable codes before the database and keeps a lost reply retryable", async () => {
  expect((await savePriceGroupAction({ operationId, code: "Đại lý", name: "Đại lý", active: true, reason: "Thêm nhóm" })).message).toContain("Mã nhóm");
  expect(m.rpc).not.toHaveBeenCalled();
  m.rpc.mockRejectedValueOnce(new Error("network"));
  expect(await savePriceGroupAction({ operationId, code: "SI", name: "Sỉ", active: true, reason: "Thêm nhóm" })).toMatchObject({ success: false, outcomeUnknown: true });
});

const customerId = "22222222-2222-4222-8222-222222222222";
it("gán khách vào nhóm qua lệnh lưu hồ sơ khách, kèm nhóm cũ để chống ghi đè", async () => {
  m.rpc.mockResolvedValue({ data: customerId, error: null });
  expect((await assignPriceGroupCustomerAction({ operationId, customerId, code: "NHOM_LAN_TOAN", expectedCode: null })).success).toBe(true);
  expect(m.rpc).toHaveBeenCalledWith("save_customer_site_profile", { kind: "customers", target_id: customerId, target_branch_id: "branch-a",
    values_json: { active: true, tier_code: "NHOM_LAN_TOAN" }, expected_json: { active: true, tier_code: null },
    change_reason: "Gán khách vào bảng giá", operation_id: operationId });
  await assignPriceGroupCustomerAction({ operationId, customerId, code: null, expectedCode: "NHOM_LAN_TOAN" });
  expect(m.rpc).toHaveBeenLastCalledWith("save_customer_site_profile", expect.objectContaining({ values_json: { active: true, tier_code: "" },
    expected_json: { active: true, tier_code: "NHOM_LAN_TOAN" }, change_reason: "Bỏ khách khỏi bảng giá" }));
});

it("gán khách: báo rõ khi bị sửa nơi khác, thiếu quyền, hoặc mất kết nối", async () => {
  m.rpc.mockResolvedValueOnce({ data: null, error: { code: "PT409", message: "stale_record_reload" } });
  expect((await assignPriceGroupCustomerAction({ operationId, customerId, code: "SI", expectedCode: null })).message).toContain("vừa được sửa ở nơi khác");
  m.rpc.mockRejectedValueOnce(new Error("network"));
  expect(await assignPriceGroupCustomerAction({ operationId, customerId, code: "SI", expectedCode: null })).toMatchObject({ success: false, outcomeUnknown: true });
  m.permissions.delete("customers.manage");
  m.rpc.mockClear();
  expect((await assignPriceGroupCustomerAction({ operationId, customerId, code: "SI", expectedCode: null })).message).toContain("quyền sửa khách hàng");
  expect(m.rpc).not.toHaveBeenCalled();
  m.permissions.add("customers.manage");
});
