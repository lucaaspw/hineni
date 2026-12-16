import assert from "node:assert/strict";
import { test } from "node:test";
import { getSundaysInMonth, getWeekStart } from "@/lib/utils";

const weekStart = (iso: string) => getWeekStart(new Date(iso)).toISOString();

test("a semana vira na segunda às 03h de Brasília", () => {
  // 14/12/2026 é segunda; 03h em Brasília = 06h UTC.
  assert.equal(weekStart("2026-12-14T05:59:00Z"), "2026-12-07T06:00:00.000Z");
  assert.equal(weekStart("2026-12-14T06:00:00Z"), "2026-12-14T06:00:00.000Z");
});

test("o domingo pertence à semana que começou na segunda anterior", () => {
  assert.equal(weekStart("2026-12-20T15:00:00Z"), "2026-12-14T06:00:00.000Z");
});

test("lista todos os domingos do mês", () => {
  const days = getSundaysInMonth(new Date("2026-12-16T12:00:00Z")).map((d) =>
    d.toISOString().slice(0, 10)
  );
  assert.deepEqual(days, ["2026-12-06", "2026-12-13", "2026-12-20", "2026-12-27"]);
});
