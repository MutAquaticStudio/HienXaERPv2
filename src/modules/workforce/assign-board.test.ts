import { expect, it } from "vitest";
import { boardPeople, freePeople } from "./assign-board";

it("mỗi người một dòng, gom việc đang mở; rảnh trong ca lên đầu, người đang có việc xuống cuối", () => {
  const people = boardPeople([
    { id: "a", display_name: "An", active: true, work_item_id: "w1", current_work: "PG-1 · Giao cát" },
    { id: "a", display_name: "An", active: true, work_item_id: "w2", current_work: "DV-2 · Bơm bê tông" },
    { id: "b", display_name: "Bình", active: true, work_item_id: null, current_work: null },
    { id: "c", display_name: "Cường", active: true, work_item_id: null, current_work: null },
    { id: "d", display_name: "Dũng", active: false, work_item_id: null, current_work: null },
  ], new Set(["c"]));
  expect(people.map((person) => [person.name, person.works.length, person.inShift])).toEqual([["Cường", 0, true], ["Bình", 0, false], ["An", 2, false]]);
  expect(freePeople(people).map((person) => person.id)).toEqual(["c", "b"]);
});
