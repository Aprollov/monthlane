import assert from "node:assert/strict";
import test from "node:test";
import { buildMonthGrid, toDateKey } from "../app/src/dates.ts";

for (const [year,month,weeks] of [[2026,7,5],[2026,8,6],[2021,2,5],[2048,3,6]]) {
  test(`Monday-first grid covers ${year}-${month} in ${weeks} weeks`, () => {
    const days=buildMonthGrid(new Date(year,month-1,1));
    assert.equal(days.length,7*weeks);
    assert.equal(days[0].getDay(),1);
    assert.equal(days.at(-1).getDay(),0);
    assert.ok(days.some(d=>toDateKey(d)===toDateKey(new Date(year,month,0))));
  });
}
