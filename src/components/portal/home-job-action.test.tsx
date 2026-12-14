import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const navigation = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation }));
vi.mock("./shrink-image", () => ({ shrinkImage: async (file: File) => file }));
import { HomeJobAction } from "./home-job-action";
import type { WorkerJob } from "@/modules/portal/types";

const line = { id: "33333333-3333-4333-8333-333333333333", material_name: "Xi măng", unit: "kg", planned_base_quantity: "3000",
  loaded_base_quantity: null, reportable_base_quantity: "0", sold_unit: "bao", sold_numerator: "50", sold_denominator: "1" };
const delivery = { id: "22222222-2222-4222-8222-222222222222", version: 3, assignment_version: 1, state: "ASSIGNED", can_submit_result: false, can_load: true, lines: [line] };
const job = (patch: Partial<NonNullable<WorkerJob["delivery"]>>): WorkerJob => ({
  id: "11111111-1111-4111-8111-111111111111", number: "CV-1", state: "CLAIMED", version: 2, delivery: { ...delivery, ...patch } });
let fetcher: ReturnType<typeof vi.fn>;
beforeEach(() => {
  navigation.refresh.mockReset(); navigation.push.mockReset(); fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: vi.fn(() => "blob:preview"), revokeObjectURL: vi.fn() }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("loads the truck in one tap, everything on the slip and no photo", async () => {
  fetcher.mockResolvedValueOnce({ ok: true, json: async () => ({ handoffId: "h1" }) });
  render(<HomeJobAction job={job({})} />);
  fireEvent.click(screen.getByRole("button", { name: "Đã lấy hàng lên xe" }));
  await waitFor(() => expect(navigation.refresh).toHaveBeenCalled());
  expect(fetcher.mock.calls[0][0]).toBe("/api/portal/delivery-loaded");
  expect(JSON.parse(fetcher.mock.calls[0][1].body)).toMatchObject({ workItemId: "11111111-1111-4111-8111-111111111111", lines: null, evidenceIds: [],
    expectedVersion: 2, expectedDeliveryVersion: 3, expectedAssignmentVersion: 1 });
  expect(screen.getByRole("link", { name: "Lấy thiếu hàng?" })).toHaveAttribute("href", "/work/jobs/11111111-1111-4111-8111-111111111111");
});

it("keeps the same operation when the outcome is unclear, a new one after a refusal", async () => {
  fetcher.mockResolvedValueOnce({ ok: false, json: async () => ({ error: "Không gửi được.", unknown: true }) })
    .mockResolvedValueOnce({ ok: false, json: async () => ({ error: "Công việc vừa được cập nhật." }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ handoffId: "h1" }) });
  render(<HomeJobAction job={job({})} />);
  const button = screen.getByRole("button", { name: "Đã lấy hàng lên xe" });
  fireEvent.click(button);
  expect(await screen.findByRole("alert")).toHaveTextContent("Không gửi được.");
  fireEvent.click(button);
  expect(await screen.findByRole("alert")).toHaveTextContent("Công việc vừa được cập nhật.");
  fireEvent.click(button);
  await waitFor(() => expect(navigation.refresh).toHaveBeenCalled());
  const ops = fetcher.mock.calls.map((call) => JSON.parse(call[1].body).operationId);
  expect(ops[0]).toBe(ops[1]);
  expect(ops[2]).not.toBe(ops[1]);
});

it("opens the camera and reports everything delivered once the photo is uploaded", async () => {
  fetcher.mockResolvedValueOnce({ ok: true, json: async () => ({ evidenceId: "55555555-5555-4555-8555-555555555555" }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ ok: true }) });
  render(<HomeJobAction job={job({ can_load: false, can_submit_result: true, state: "DISPATCHED" })} />);
  const camera = screen.getByLabelText("Chụp ảnh giao hàng") as HTMLInputElement;
  const click = vi.spyOn(camera, "click");
  fireEvent.click(screen.getByRole("button", { name: "Chụp ảnh & Đã giao" }));
  expect(click).toHaveBeenCalled();
  fireEvent.change(camera, { target: { files: [new File([new Uint8Array([0xff, 0xd8])], "a.jpg", { type: "image/jpeg" })] } });
  await waitFor(() => expect(navigation.push).toHaveBeenCalledWith("/work?notice=delivery-reported"));
  expect(fetcher.mock.calls[1][0]).toBe("/api/portal/delivery-done");
  expect(JSON.parse(fetcher.mock.calls[1][1].body)).toMatchObject({ lines: null, evidenceIds: ["55555555-5555-4555-8555-555555555555"], expectedDeliveryVersion: 3 });
  expect(screen.getByRole("link", { name: "Thiếu / hỏng hàng?" })).toBeInTheDocument();
});

it("shows nothing while waiting for the warehouse or without a delivery", () => {
  const { container } = render(<>
    <HomeJobAction job={job({ can_load: false, can_submit_result: false, awaiting_handoff: true })} />
    <HomeJobAction job={{ id: "x", number: "CV-2", state: "CLAIMED", version: 1 }} />
  </>);
  expect(container).toBeEmptyDOMElement();
});
