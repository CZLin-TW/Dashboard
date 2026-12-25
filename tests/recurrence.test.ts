import assert from "node:assert/strict";
import test from "node:test";
import { addDays, addMonth, canRepeat, dayLabel, fitDay, moveRule, moveStart, newRule, ruleFields, ruleLabel, setEndDate, setEndTime, weekend } from "../src/lib/recurrence";

const W = (due_date: string, due_time = "", end_date = "", end_time = "") => ({ due_date, due_time, end_date, end_time });

test("dates: month ends, weekends, labels", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addMonth("2027-01-31"), "2027-02-28");
  assert.equal(weekend("2026-12-25"), "2026-12-26");
  assert.equal(weekend("2026-12-27"), "2026-12-27");
  assert.equal(dayLabel("2026-12-26", "2026-12-25"), "明天");
  assert.equal(dayLabel("2026-12-30", "2026-12-25"), "12/30 週三");
  assert.equal(dayLabel("2027-01-03", "2026-12-25"), "2027/1/3 週日");
});

test("a weekly rule moves the date to a chosen weekday; one weekday follows the date", () => {
  const rule = newRule("weekly", "2026-12-25");
  assert.deepEqual(rule.weekdays, [5]);
  assert.equal(fitDay({ ...rule, weekdays: [1, 7] }, "2026-12-25"), "2026-12-27");
  assert.deepEqual(moveRule(rule, "2026-12-28").weekdays, [1]);
  assert.deepEqual(moveRule({ ...rule, weekdays: [1, 5] }, "2026-12-29").weekdays, [1, 5]);
  assert.equal(ruleLabel({ ...rule, weekdays: [7, 1] }, "2026-12-27"), "每週一、日");
});

test("only the fields a rule uses are sent", () => {
  assert.deepEqual(ruleFields({ ...newRule("weekly", "2026-12-25"), weekdays: [5, 1] }), { rule: "weekly", weekdays: [1, 5] });
  assert.deepEqual(ruleFields(newRule("monthly", "2026-12-25")), { rule: "monthly", month_day: 25 });
  assert.deepEqual(ruleFields(newRule("every_n_days", "2026-12-25")), { rule: "every_n_days", interval_days: 3 });
  assert.deepEqual(ruleFields(newRule("yearly", "2026-12-25")), { rule: "yearly" });
});

test("moving the start keeps the length", () => {
  assert.deepEqual(moveStart(W("2026-12-25", "14:00", "", "16:00"), "2026-12-26", "15:30"), W("2026-12-26", "15:30", "", "17:30"));
  assert.deepEqual(moveStart(W("2026-12-25", "20:00", "", "22:00"), "2026-12-25", "23:00"), W("2026-12-25", "23:00", "2026-12-26", "01:00"));
  assert.deepEqual(moveStart(W("2026-12-25", "23:00", "2026-12-26", "01:00"), "2026-12-25", "20:00"), W("2026-12-25", "20:00", "", "22:00"));
  assert.deepEqual(moveStart(W("2026-12-25", "", "2026-12-27"), "2026-12-26", ""), W("2026-12-26", "", "2026-12-28"));
  assert.deepEqual(moveStart(W("2026-12-25", "14:00", "", "16:00"), "2026-12-25", ""), W("2026-12-25"));
  assert.deepEqual(moveStart(W("2026-12-25", "", "2026-12-27"), "2026-12-25", "09:00"), W("2026-12-25", "09:00", "2026-12-27", "09:00"));
});

test("an end before the start is the next day", () => {
  assert.deepEqual(setEndTime(W("2026-12-25", "22:00"), "06:00"), W("2026-12-25", "22:00", "2026-12-26", "06:00"));
  assert.deepEqual(setEndTime(W("2026-12-25", "22:00", "2026-12-26", "06:00"), "23:00"), W("2026-12-25", "22:00", "", "23:00"));
  assert.deepEqual(setEndDate(W("2026-12-25", "14:00"), "2026-12-27"), W("2026-12-25", "14:00", "2026-12-27", "14:00"));
  assert.deepEqual(setEndDate(W("2026-12-25", "14:00", "2026-12-27", "16:00"), ""), W("2026-12-25", "14:00", "", "16:00"));
});

test("only something that ends within a day can repeat", () => {
  assert.equal(canRepeat(W("2026-12-25", "14:00", "", "16:00")), true);
  assert.equal(canRepeat(W("2026-12-25", "22:00", "2026-12-26", "06:00")), true);
  assert.equal(canRepeat(W("2026-12-25", "", "2026-12-26")), false);
  assert.equal(canRepeat(W("2026-12-25", "14:00", "2026-12-26", "14:00")), false);
});
