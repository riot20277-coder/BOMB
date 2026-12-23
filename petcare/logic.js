// Pure scheduling logic: no DOM, no storage. Dates are "YYYY-MM-DD", times "HH:MM", both local.
(function (root) {
  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
  // Jan 31 + 1 month = Feb 28/29, not Mar 3
  const addMonths = (s, n) => {
    const [y, m, d] = s.split("-").map(Number);
    const last = new Date(y, m - 1 + n + 1, 0);
    last.setDate(Math.min(d, last.getDate()));
    return ymd(last);
  };
  // Math.round absorbs the 23/25-hour days of clock changes
  const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);

  // Latest occurrence of a care task on or before `day`, or null
  function lastOcc(c, day) {
    if (c.date > day) return null;
    if (c.repeat === "daily") return day;
    if (c.repeat === "weekly") return addDays(c.date, 7 * Math.floor(diffDays(c.date, day) / 7));
    if (c.repeat === "monthly") {
      const a = parse(c.date), b = parse(day);
      const n = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();
      const occ = addMonths(c.date, n);
      return occ <= day ? occ : addMonths(c.date, n - 1);
    }
    return c.date;
  }

  const logKey = (ref, date, time) => `${ref}|${date}|${time || ""}`;
  const doneMap = (s) => new Map(s.log.map((l) => [logKey(l.ref, l.date, l.time), l]));

  // Everything to do on `day`: today's items plus unfinished ones carried over
  function tasksFor(s, day, now) {
    const done = doneMap(s), out = [];
    const add = (kind, item, date, time, title, sub) => {
      const l = done.get(logKey(item.id, date, time));
      if (date < day && l && ymd(new Date(l.at)) !== day) return;
      out.push({ kind, ref: item.id, petId: item.petId, date, time: time || "", title, sub, done: !!l,
        late: !l && (date < day || (!!time && time < now)) });
    };
    for (const f of s.feeds) for (const t of f.times) add("feed", f, day, t, f.food, f.amount);
    for (const c of s.cares) { const o = lastOcc(c, day); if (o) add("care", c, o, c.time, c.title, c.note); }
    for (const v of s.vets) if (v.date <= day) add("vet", v, v.date, v.time, v.title, v.clinic);
    return out.sort((a, b) => (a.date + (a.time || "99")).localeCompare(b.date + (b.time || "99")));
  }

  const vetDone = (s, v) => s.log.some((l) => l.ref === v.id);
  // Open visits and vaccinations, soonest first; `active` = inside the chosen reminder window
  const reminders = (s, day) => s.vets.filter((v) => !vetDone(s, v))
    .map((v) => ({ ...v, days: diffDays(day, v.date), active: addDays(v.date, -v.remind) <= day }))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

  // Calendar file, so the phone's own calendar can remind even when the app is closed
  function ics(vets, petName) {
    const esc = (t) => String(t).replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([,;])/g, "\\$1");
    // RFC 5545: lines are at most 75 bytes, longer ones continue after CRLF + space
    const fold = (line) => {
      const enc = new TextEncoder(); let out = "", n = 0;
      for (const ch of line) { const b = enc.encode(ch).length; if (n + b > 73) { out += "\r\n "; n = 1; } out += ch; n += b; }
      return out;
    };
    const d = (x) => x.replace(/-/g, "");
    const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, "");
    const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//PetCare//HY"];
    for (const v of vets) {
      L.push("BEGIN:VEVENT", `UID:${v.id}@petcare`, `DTSTAMP:${stamp}`);
      if (v.time) L.push(`DTSTART:${d(v.date)}T${v.time.replace(":", "")}00`, "DURATION:PT1H");
      else L.push(`DTSTART;VALUE=DATE:${d(v.date)}`);
      L.push(`SUMMARY:${esc(`${petName(v.petId)}. ${v.title}`)}`);
      if (v.clinic) L.push(`LOCATION:${esc(v.clinic)}`);
      if (v.note) L.push(`DESCRIPTION:${esc(v.note)}`);
      L.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(v.title)}`,
        `TRIGGER:${v.remind ? `-P${v.remind}D` : v.time ? "-PT2H" : "PT0S"}`, "END:VALARM", "END:VEVENT");
    }
    L.push("END:VCALENDAR");
    return L.map(fold).join("\r\n") + "\r\n";
  }

  const api = { ymd, hm, parse, addDays, addMonths, diffDays, lastOcc, logKey, tasksFor, vetDone, reminders, ics };
  if (typeof module !== "undefined") module.exports = api; else root.Logic = api;
})(this);
