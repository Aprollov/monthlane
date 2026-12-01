import { useState } from "react";
import { X } from "./icons";
import { buildShortcutPayload, reminderClock, shortcutRunUrl } from "./iphoneReminders";
import { toDateKey } from "./dates";
import type { EventDraft, EventReminder } from "./types";
import "./reminderPicker.css";

type Draft = Pick<EventDraft, "title" | "notes" | "startDate" | "allDay" | "startTime" | "reminders">;
const presets = new Map([[0, "At start time"], [5, "5 minutes before"], [15, "15 minutes before"], [30, "30 minutes before"], [60, "1 hour before"], [1440, "1 day before"]]);
const intervalLabel = (n: number) => {
  if (presets.has(n)) return presets.get(n);
  if (n % 1440 === 0) return `${n/1440} days before`;
  if (n % 60 === 0) return `${n/60} hours before`;
  return `${n} minutes before`;
};
const describe = (r: EventReminder) => r.kind === "absolute"
  ? [r.date, r.time].filter(Boolean).join(" ") || "Specific date & time"
  : intervalLabel(r.minutesBefore);

export function SendReminders({ draft, rules, disabled }: { draft: Draft; rules: EventReminder[]; disabled?: boolean }) {
  const [sent, setSent] = useState("");
  let payload;
  try { payload = buildShortcutPayload(draft, rules); }
  catch (error) { return <p role="status" className="shortcutWarning">{error instanceof Error ? error.message : "Check reminder times before sending."}</p>; }
  const url = shortcutRunUrl(payload);
  return <><div className="shortcutWarning"><strong>Will send · {payload.timeZone}</strong><ul>{payload.reminders.map(r =>
    <li key={r.triggerAt}><time dateTime={r.triggerAt}>{r.triggerAt.slice(0,16).replace("T"," ")} (UTC{r.triggerAt.slice(19)})</time></li>
  )}</ul></div><div className="shortcutActions"><button className="secondaryButton" type="button" disabled={disabled || !payload.reminders.length} onClick={() => {
    setSent(url); window.location.href = url;
  }}>Add to iPhone Reminders{payload.reminders.length > 1 && ` (${payload.reminders.length})`}</button></div>
  {sent === url && <p className="shortcutStatus" role="status">已打开快捷指令</p>}
  <p className="shortcutWarning">Saving does not send reminders. Adding again may create duplicates; update previously sent reminders in Apple Reminders.</p></>;
}

export function ReminderPanel({ draft, kind, onChange }: { draft: Draft; kind: "event" | "task"; onChange: (rules: EventReminder[]) => void }) {
  const rules = draft.reminders ?? [];

  const [custom, setCustom] = useState(false);
  const [minutes, setMinutes] = useState("");
  const change = (next: EventReminder[]) => { onChange(next); };
  const relative = (n: number) => rules.some(r => r.kind === "relative" && r.minutesBefore === n);
  const addRelative = (n: number) => change([...rules, { id: crypto.randomUUID(), kind: "relative", minutesBefore: n }]);
  const clock = reminderClock(draft);
  const canOffset = Boolean(draft.startDate && clock);
  const addAbsolute = () => change([...rules, { id: crypto.randomUUID(), kind: "absolute", date: draft.startDate || toDateKey(new Date()), time: clock ?? "" }]);
  const [unit, setUnit] = useState(1);
  const offset = Number(minutes) * unit;
  const validMinutes = /^\d+$/.test(minutes) && offset <= 525600 && !relative(offset);
  const ready = !!draft.title.trim() && rules.length > 0 && rules.every(r => r.kind === "absolute" ? r.date && r.time : draft.startDate && Number.isSafeInteger(r.minutesBefore) && r.minutesBefore >= 0 && r.minutesBefore <= 525600);
  return <details className="eventReminderSection reminderPicker" onToggle={e => { if (!e.currentTarget.open) setCustom(false); }}>
    <summary><strong>Reminders</strong><span>{rules.map(describe).join(" · ") || "None"}</span></summary>
    <div className="reminderChoices">
      {canOffset ? <>
        <p className="shortcutWarning">Relative to {draft.startDate} at {clock}{draft.allDay && !draft.startTime ? " (all-day reference)" : ""}. Sending creates one-time reminders, not a repeating Apple reminder.</p>
        <div className="reminderChips">{Array.from(presets, ([n, label]) => <label className="reminderChoice" key={n}>
          <span>{label}</span><input type="checkbox" checked={relative(n)} onChange={() => relative(n)
            ? change(rules.filter(r => r.kind !== "relative" || r.minutesBefore !== n)) : addRelative(n)} />
        </label>)}</div>
      </> : <p className="shortcutWarning">Choose a specific reminder date and time, or set a date and start time on this {kind} to use relative reminders.</p>}
      {rules.filter(r => r.kind === "absolute" || !canOffset || !presets.has(r.minutesBefore)).map(r => <div className="eventReminderRow" key={r.id}>
        <div className="eventReminderRowHead"><span>{r.kind === "absolute" ? "Specific date & time" : describe(r)}</span>
          <button type="button" className="reminderRemoveButton" aria-label={`Remove ${describe(r)}`} onClick={() => change(rules.filter(item => item.id !== r.id))}><X /></button>
        </div>
        {r.kind === "absolute" && <div className="formSplit">
          <label>Date<input required type="date" value={r.date} onChange={e => change(rules.map(item => item.id === r.id ? { ...r, date: e.target.value } : item))} /></label>
          <label>Time<input required type="time" value={r.time} onChange={e => change(rules.map(item => item.id === r.id ? { ...r, time: e.target.value } : item))} /></label>
        </div>}
      </div>)}
      {canOffset && <button type="button" className="reminderLink" aria-expanded={custom} onClick={() => setCustom(!custom)}>Custom…</button>}
      {canOffset && custom && <div className="eventReminderRow"><label>Amount before<input type="number" min="0" max={Math.floor(525600/unit)} inputMode="numeric" value={minutes} onChange={e => setMinutes(e.target.value)} /></label>
        <label>Unit<select aria-label="Unit" value={unit} onChange={e=>setUnit(Number(e.target.value))}><option value={1}>Minutes</option><option value={60}>Hours</option><option value={1440}>Days</option></select></label>
        <button type="button" className="secondaryButton" disabled={!validMinutes} onClick={() => { addRelative(offset); setMinutes(""); setCustom(false); }}>Add interval</button></div>}
      {(!canOffset || custom) && <button type="button" className="reminderLink" onClick={addAbsolute}>+ Specific date &amp; time</button>}
      {rules.length > 0 && <SendReminders draft={draft} rules={rules} disabled={!ready} />}
      <a className="shortcutSetupLink" href="iphone-reminders-shortcut.html" target="_blank" rel="noreferrer">Set up “Monthlane 添加提醒” Shortcut</a>
    </div>
  </details>;
}
