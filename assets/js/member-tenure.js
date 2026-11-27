const DAY_MS = 24 * 60 * 60 * 1000;

function parseDateParts(value) {
  if (value && typeof value.toDate === "function") {
    return parseDateParts(value.toDate());
  }
  if (value && typeof value.seconds === "number") {
    return parseDateParts(new Date(value.seconds * 1000));
  }

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return {
      year: value.getUTCFullYear(),
      month: value.getUTCMonth() + 1,
      day: value.getUTCDate(),
    };
  }

  if (typeof value !== "string") return null;
  const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/);
  if (!match) return null;

  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() + 1 !== month ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

function datePartsToString({ year, month, day }) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function addMonths(date, months) {
  const monthIndex = date.year * 12 + date.month - 1 + months;
  const year = Math.floor(monthIndex / 12);
  const month = (monthIndex % 12) + 1;
  const day = Math.min(date.day, daysInMonth(year, month));
  return { year, month, day };
}

export function toDateOnlyString(value) {
  const parts = parseDateParts(value);
  return parts ? datePartsToString(parts) : null;
}

export function getLimaDateString(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const dateValues = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${dateValues.year}-${dateValues.month}-${dateValues.day}`;
}

export function calculateMembershipDuration(startValue, endValue = new Date()) {
  const start = parseDateParts(startValue);
  const end = parseDateParts(endValue);
  if (!start || !end) return null;

  const startTime = Date.UTC(start.year, start.month - 1, start.day);
  const endTime = Date.UTC(end.year, end.month - 1, end.day);
  if (endTime < startTime) return null;

  let totalMonths = (end.year - start.year) * 12 + end.month - start.month;
  const currentMonthAnniversaryDay = Math.min(
    start.day,
    daysInMonth(end.year, end.month),
  );
  if (end.day < currentMonthAnniversaryDay) totalMonths -= 1;

  const monthAnniversary = addMonths(start, totalMonths);
  const anniversaryTime = Date.UTC(
    monthAnniversary.year,
    monthAnniversary.month - 1,
    monthAnniversary.day,
  );
  const days = Math.floor((endTime - anniversaryTime) / DAY_MS);

  return {
    totalMonths,
    years: Math.floor(totalMonths / 12),
    months: totalMonths % 12,
    days,
    startDate: datePartsToString(start),
  };
}

export function formatMembershipDuration(duration) {
  if (!duration) return "Sin fecha registrada";
  if (duration.years === 0 && duration.months === 0) {
    return `${duration.days} ${duration.days === 1 ? "día" : "días"}`;
  }

  const parts = [];
  if (duration.years > 0) {
    parts.push(`${duration.years} ${duration.years === 1 ? "año" : "años"}`);
  }
  if (duration.months > 0) {
    parts.push(`${duration.months} ${duration.months === 1 ? "mes" : "meses"}`);
  }
  return parts.join(", ");
}

export function getTenureMilestones(totalMonths) {
  if (!Number.isInteger(totalMonths) || totalMonths < 0) return [];

  const milestones = [];
  if (totalMonths >= 6) milestones.push({ icon: "🌱", label: "6 meses" });
  if (totalMonths >= 12) milestones.push({ icon: "⭐", label: "1 año" });

  for (let years = 2; years <= Math.floor(totalMonths / 12); years += 1) {
    milestones.push({ icon: "🏅", label: `${years} años` });
  }

  return milestones;
}
