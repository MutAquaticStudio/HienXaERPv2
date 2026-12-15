export type BoardWorker = { id: string; display_name: string; active: boolean; work_item_id: string | null; current_work: string | null };
export type BoardPerson = { id: string; name: string; works: string[]; inShift: boolean };

/**
 * Giao việc gọn (Nhân công gọn phần 3): mỗi người một dòng (workforce_read có một dòng cho mỗi việc đang mở của người đó),
 * người đang trong ca và chưa có việc lên trước để giao nhanh.
 */
export function boardPeople(rows: BoardWorker[], inShift: ReadonlySet<string>): BoardPerson[] {
  const people = new Map<string, BoardPerson>();
  for (const row of rows) {
    if (!row.active) continue;
    const person = people.get(row.id) ?? { id: row.id, name: row.display_name, works: [], inShift: inShift.has(row.id) };
    if (row.work_item_id && row.current_work && !person.works.includes(row.current_work)) person.works.push(row.current_work);
    people.set(row.id, person);
  }
  const rank = (person: BoardPerson) => (person.works.length ? 2 : 0) + (person.inShift ? 0 : 1);
  return [...people.values()].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, "vi"));
}

/** Người rảnh để gợi ý giao: chưa có việc đang mở, người đang trong ca trước. */
export function freePeople(people: BoardPerson[]) {
  return people.filter((person) => !person.works.length);
}
