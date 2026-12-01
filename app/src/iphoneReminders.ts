import type { CalendarEvent, EventDraft, EventReminder } from "./types.ts";

export const IPHONE_SHORTCUT_NAME = "Monthlane 添加提醒";
export const IPHONE_REMINDERS_LIST = "Monthlane";

type ReminderEvent = Pick<EventDraft, "title" | "startDate" | "allDay" | "startTime" | "notes">;

export type ShortcutReminder = {
  title: string;
  triggerAt: string;
  notes: string;
};

export type ShortcutReminderPayload = {
  version: 1;
  list: typeof IPHONE_REMINDERS_LIST;
  timeZone: string;
  reminders: ShortcutReminder[];
};

type PayloadOptions = {
  /** Date#getTimezoneOffset semantics; useful for deterministic tests. */
  timezoneOffsetMinutes?: number;
  timeZone?: string;
};

const parts = (date: string, time: string) => ({
  year: Number(date.slice(0, 4)),
  month: Number(date.slice(5, 7)),
  day: Number(date.slice(8, 10)),
  hour: Number(time.slice(0, 2)),
  minute: Number(time.slice(3, 5)),
});

const pad = (value: number) => String(value).padStart(2, "0");

const offsetText = (timezoneOffsetMinutes: number) => {
  const minutesEast = -timezoneOffsetMinutes;
  const sign = minutesEast >= 0 ? "+" : "-";
  const absolute = Math.abs(minutesEast);
  return `${sign}${pad(Math.floor(absolute / 60))}:${pad(absolute % 60)}`;
};

// A clock time is a string, including midnight. Only an intentionally all-day
// item with no explicit clock uses the documented 09:00 reference.
export const reminderClock = (event: Pick<ReminderEvent, "startTime" | "allDay">) =>
  event.startTime?.length ? event.startTime : event.allDay ? "09:00" : undefined;

function timestamp(date: string, time: string, before: number, fixedOffset?: number) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) || !Number.isSafeInteger(before) || before < 0)
    throw new Error("Choose a valid reminder date and time.");
  const p = parts(date,time);
  const start = fixedOffset === undefined
    ? new Date(p.year,p.month-1,p.day,p.hour,p.minute)
    : new Date(Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute) + fixedOffset*60000);
  const format = (instant: Date) => {
    const offset = fixedOffset ?? instant.getTimezoneOffset();
    return new Date(instant.getTime() - offset*60000).toISOString().slice(0,19) + offsetText(offset);
  };
  if (!format(start).startsWith(`${date}T${time}:`)) throw new Error("This local date or time does not exist.");
  return format(new Date(start.getTime() - before*60000));
}

export const remindersForEvent = (event?: CalendarEvent): EventReminder[] => {
  if (!event) return [];
  if (Array.isArray(event.reminders)) return event.reminders;
  return (event.reminderMinutes ?? []).map((minutesBefore, index) => ({
    id: `legacy-${minutesBefore}-${index}`,
    kind: "relative" as const,
    minutesBefore,
  }));
};

export const reminderTriggerAt = (
  event: ReminderEvent,
  reminder: EventReminder,
  timezoneOffsetMinutes?: number,
) => {
  if (reminder.kind === "absolute") {
    return timestamp(reminder.date, reminder.time, 0, timezoneOffsetMinutes);
  }
  const clock = reminderClock(event);
  if (!clock) throw new Error("Set a start time or use a specific reminder date and time.");
  return timestamp(event.startDate, clock, reminder.minutesBefore, timezoneOffsetMinutes);
};

export const buildShortcutPayload = (
  event: ReminderEvent,
  reminders: EventReminder[],
  options: PayloadOptions = {},
): ShortcutReminderPayload => ({
  version: 1,
  list: IPHONE_REMINDERS_LIST,
  timeZone: options.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? "local",
  reminders: Array.from(new Set(reminders.map(r => reminderTriggerAt(event,r,options.timezoneOffsetMinutes))), triggerAt => ({
    title: event.title.trim(),
    triggerAt,
    notes: event.notes.trim(),
  })),
});

export const shortcutRunUrl = (payload: ShortcutReminderPayload) =>
  `shortcuts://run-shortcut?name=${encodeURIComponent(IPHONE_SHORTCUT_NAME)}&input=text&text=${encodeURIComponent(JSON.stringify(payload))}`;
