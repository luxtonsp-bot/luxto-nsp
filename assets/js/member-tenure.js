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

  // 6 meses — Sal de la Tierra (Mateo 5:13)
  if (totalMonths >= 6) {
    milestones.push({
      id: 'salt',
      icon: 'salt',
      label: 'Sal de la Tierra',
      subtitle: '6 meses',
      color: '#F5C518',
      gradient: 'linear-gradient(135deg, #FFF9C4 0%, #F5C518 50%, #C4703A 100%)',
      glow: 'rgba(245, 197, 24, 0.5)'
    });
  }

  // 1 año — Luz del Mundo (Mateo 5:14)
  if (totalMonths >= 12) {
    milestones.push({
      id: 'light',
      icon: 'light',
      label: 'Luz del Mundo',
      subtitle: '1 año',
      color: '#F5C518',
      gradient: 'linear-gradient(135deg, #FFF9C4 0%, #F5C518 50%, #E09A2E 100%)',
      glow: 'rgba(245, 197, 24, 0.6)'
    });
  }

  // 2 años — Fuego del Espíritu (Hechos 2:3)
  if (totalMonths >= 24) {
    milestones.push({
      id: 'fire',
      icon: 'fire',
      label: 'Fuego del Espíritu',
      subtitle: '2 años',
      color: '#E65100',
      gradient: 'linear-gradient(135deg, #FFCC80 0%, #FF9800 50%, #E65100 100%)',
      glow: 'rgba(230, 81, 0, 0.5)'
    });
  }

  // 3 años — Columna de la Fe (1 Timoteo 3:15)
  if (totalMonths >= 36) {
    milestones.push({
      id: 'pillar',
      icon: 'pillar',
      label: 'Columna de la Fe',
      subtitle: '3 años',
      color: '#4A8FA8',
      gradient: 'linear-gradient(135deg, #E3F2FD 0%, #90CAF9 50%, #4A8FA8 100%)',
      glow: 'rgba(74, 143, 168, 0.5)'
    });
  }

  // 4 años — Buen Pastor (Juan 10:11)
  if (totalMonths >= 48) {
    milestones.push({
      id: 'shepherd',
      icon: 'shepherd',
      label: 'Buen Pastor',
      subtitle: '4 años',
      color: '#C4869A',
      gradient: 'linear-gradient(135deg, #FCE4EC 0%, #F8BBD0 50%, #C4869A 100%)',
      glow: 'rgba(196, 134, 154, 0.5)'
    });
  }

  // 5 años — Pescador de Hombres (Mateo 4:19)
  if (totalMonths >= 60) {
    milestones.push({
      id: 'fisher',
      icon: 'fisher',
      label: 'Pescador de Hombres',
      subtitle: '5 años',
      color: '#26A69A',
      gradient: 'linear-gradient(135deg, #E0F2F1 0%, #80CBC4 50%, #26A69A 100%)',
      glow: 'rgba(38, 166, 154, 0.5)'
    });
  }

  // 6+ años — Ancla de Esperanza (Hebreos 6:19)
  const yearsBeyond5 = Math.floor(totalMonths / 12) - 5;
  if (yearsBeyond5 > 0) {
    for (let i = 1; i <= yearsBeyond5; i++) {
      const year = 5 + i;
      milestones.push({
        id: `anchor-${year}`,
        icon: 'anchor',
        label: 'Ancla de Esperanza',
        subtitle: `${year} años`,
        color: '#C4703A',
        gradient: 'linear-gradient(135deg, #ECEFF1 0%, #B0BEC5 50%, #C4703A 100%)',
        glow: 'rgba(196, 112, 58, 0.4)'
      });
    }
  }

  return milestones;
}

// SVG Icons para cada tipo de pin — Estilo limpio, moderno, consistente (inspirado en game-icons.net)
// Basados en: lorc/salt-shaker.svg, lorc/candle-flame.svg, carl-olsen/flame.svg,
// delapouite/ionic-column.svg, generalace135/shepherds-crook.svg, lorc/anchor.svg + lorc/dove.svg
// Créditos: Lorc, Delapouite, Carl Olsen, GeneralAce135 (CC BY 3.0)
export const PIN_ICONS = {
  // 6 meses — Sal de la Tierra (Mateo 5:13)
  salt: `<svg viewBox="0 0 512 512" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M279.406 20c-22.566.257-41.433 6.548-53.187 18.844l-.626-.375-1.78 3.093c-1.508 1.848-2.89 3.787-4.095 5.874-1.197 2.07-2.19 4.228-3.032 6.438l-36.125 62.563-4.688 8.124-5.313 9.188c-.077.134-.142.272-.218.406L62.064 321.72c-12.087 20.93-7.338 47.287 7.248 71.717 14.587 24.43 39.327 48.134 71.032 66.438 31.704 18.304 64.58 27.864 93.03 28.28 28.452.42 53.666-8.63 65.75-29.56l108.532-187.97 4.625-8 4.626-8.063 36.53-63.25c1.662-1.983 3.163-4.11 4.47-6.375 1.29-2.232 2.338-4.543 3.22-6.937l.812-1.375-.282-.156c12.272-37.432-23.027-92.36-84-127.564-33.91-19.578-69.14-29.237-98.25-28.906zm32.97 19.313c4.743.044 10.416 1.66 15.874 4.812 10.916 6.302 16.874 16.395 13.313 22.563-3.562 6.167-15.303 6.052-26.22-.25-10.916-6.303-16.873-16.395-13.312-22.563 1.782-3.084 5.6-4.607 10.345-4.563zm-57.095 7.593c4.745.044 10.387 1.662 15.845 4.813 10.916 6.3 16.905 16.393 13.344 22.56-3.563 6.17-15.304 6.054-26.22-.25-10.916-6.3-16.874-16.393-13.313-22.56 1.78-3.085 5.6-4.608 10.344-4.564zm133 36.22c4.745.043 10.387 1.66 15.845 4.81 10.916 6.304 16.905 16.396 13.344 22.564-3.563 6.168-15.304 6.084-26.22-.22-10.916-6.3-16.874-16.425-13.313-22.593 1.78-3.083 5.6-4.606 10.344-4.562zm-171.717 8.343c3.616 12.197 10.345 24.915 19.75 37.374L195.5 198.438c-.536-.846-1.09-1.69-1.594-2.532-12.515-20.96-14.71-39.73-7.156-52.812l29.813-51.625zM335.125 93c4.744.044 10.417 1.66 15.875 4.813 10.916 6.302 16.874 16.425 13.313 22.593-3.562 6.168-15.303 6.053-26.22-.25-10.916-6.302-16.873-16.426-13.312-22.594 1.782-3.083 5.6-4.606 10.345-4.562zM275.5 103.188c4.744.044 10.386 1.66 15.844 4.812 10.916 6.302 16.874 16.395 13.312 22.563-3.56 6.167-15.27 6.083-26.187-.22-10.918-6.302-16.906-16.425-13.345-22.593 1.78-3.084 5.63-4.607 10.375-4.563zm138.688 35.468c4.743.044 10.416 1.662 15.875 4.813 10.916 6.3 16.873 16.393 13.312 22.56-3.56 6.17-15.302 6.054-26.22-.25-10.915-6.3-16.873-16.393-13.31-22.56 1.78-3.085 5.6-4.608 10.342-4.564zm-62.813 8.375c4.744.045 10.417 1.63 15.875 4.782 10.916 6.303 16.874 16.426 13.313 22.594-3.562 6.168-15.303 6.053-26.22-.25-10.916-6.302-16.873-16.426-13.312-22.594 1.782-3.083 5.6-4.575 10.345-4.53zm-75.906 20.25c5.026 3.787 10.32 7.44 15.842 10.94l-41.718 72.25c-5.707-3.656-11.103-7.494-16.188-11.47l42.063-71.72zm32 20.345c41.19 21.913 83.48 29.3 113.78 22.063l-29.78 51.593c-7.556 13.086-24.873 20.578-49.283 20.22-22.31-.327-49.572-7.498-76.437-21.625l41.72-72.25z"/></svg>`,

  // 1 año — Luz del Mundo (Mateo 5:14)
  light: `<svg viewBox="0 0 512 512" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M334.656 17.125c-39.668 10.85-74.78 27.46-100.75 51.97-.7-12.52-4.5-25.147-13.28-38.032-.99 44.914-50.315 103.934-30.5 153.53.003.01-.005.023 0 .032 7.68 30.364 37.266 53.535 65.468 58.313-2.05-19.67-7.09-37.707-14.47-54.72l17.157-7.437c8.366 19.287 13.92 39.993 16 62.47 23.252-3.66 41.33-23.623 38.283-67.594-3.658-52.788-.63-114.802 22.093-158.53zM209.53 258.72c-31.372.18-59.653 7.37-81.81 19.936-22.914 12.996-39.443 32.518-44.376 55.5-2.557 8.937-4.03 19.326-4.03 30.406 0 32.55 12.64 59.1 28.5 60.532V489.5h301.155v-18.47c1.204.15 2.44.22 3.686.22 16.484 0 29.844-13.362 29.844-29.844 0-15.464-11.78-28.173-26.844-29.687-2.632-46.515-15.848-80.1-41.875-103.47-23.49-21.094-56.093-33.432-98.592-41.78-.3 21.733-3.715 45.06-10.75 70.28l-18.032-5.03c7.006-25.113 10.208-47.738 10.22-68.533-4.84-.782-9.746-1.537-14.813-2.25-11.03-1.55-21.824-2.28-32.282-2.218zm-103.186 79.186h18.687c0 5.588 2.556 11.307 8.69 17.5 6.13 6.194 15.744 12.395 28.06 17.656 24.636 10.524 59.83 17.375 98.75 17.375 49.15 0 92.438-11.197 115.845-26.312l10.125 15.72c-28.443 18.366-74.097 29.28-125.97 29.28-41.077 0-78.3-7.003-106.092-18.875-13.897-5.936-25.473-13.075-34-21.688-8.528-8.612-14.094-19.157-14.094-30.656z"/></svg>`,

  // 2 años — Fuego del Espíritu (Hechos 2:3)
  fire: `<svg viewBox="0 0 512 512" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M245.05 15.514c34.29 48.815-23.535 320.54-90.302 136.72C106.796 325.11 38.956 332.518 38.876 252.55c-71.6 79.31 43.824 220.767 87.376 243.935h52.127c-45.92-40.016-76.784-78-82.176-135.968 47.312 9.423 71.855 20.96 81.263-62.048 60.736 86.59 100.944-49.376 137.184-107.12-1.647 40.32-3.343 93.456 22.848 129.888 8.736 12.143 33.232 16.11 54.736 15.807-9.92 16.08-44.848 69.376-17.008 89.2 27.84 19.824 33.072-.384 25.856 16.176-13.264 20.88-22.992 39.375-59.072 54.063h56.064c59.44-18.72 111.807-91.663 94.607-135.535-22.015 18.657-43.774 30.897-61.294 29.537 49.12-72.08 37.84-145.903 14.752-221.342-20.224 72.383-33.488 82.495-54.576 99.52 29.104-68.657-85.44-214.448-146.51-253.15z"/></svg>`,

  // 3 años — Columna de la Fe (1 Timoteo 3:15)
  pillar: `<svg viewBox="0 0 512 512" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M0 0h512v512H0z"/><path fill="currentColor" d="M137 41v16.828c84.313 17.835 157.15 13.99 238 .348V41zm128 105.512c19.367-2.58 41.85-11.815 64.47-20.95 22.046-8.905 44.324-19.27 65.885-18.144 10.81.564 22.064 5.04 30.637 10.24 28.702 17.556 41.142 56.438 22.207 86.21-14.93 23.473-47.34 33.593-71.794 17.155-18.602-12.504-26.55-39.04-12.386-58.642 10.274-14.217 31.507-20.235 46.64-8.017 5.145 4.154 8.53 9.938 9.652 16.432 1.122 6.494-.45 14.17-5.81 19.734-3.35 3.476-7.535 5.53-12.44 6.01-4.904.478-11.24-1.43-14.904-6.47 4.576-2.843 16.11-12.02 15.426-16.203-.334-1.935-1.69-4.25-3.223-5.486-6.104-4.928-15.96-2.098-20.764 4.552-7.58 10.49-2.957 25.878 7.843 33.138 15.324 10.302 36.736 3.615 46.583-11.87 13.114-20.618 4.17-48.587-16.414-61.177-7.815-4.78-16.398-7.617-25.006-7.35-8.258.254-17.547 2.213-26.84 6.013-10.4 4.252-18.874 12.83-24.805 22.86-19.115 32.318-5.055 74.713 26.97 93.2 38.652 22.313 88.847 5.406 110.478-32.932 25.616-45.4 5.766-103.877-39.133-128.802-17.23-9.623-30.26-13.436-49.216-11.737-37.342 3.348-69.34 13.7-124.06 14.55l-18-.01c-54.814-.904-84.714-10.723-124.016-14.764-17.376-1.786-35.734 4.564-49.26 11.962-44.898 24.925-64.748 83.402-39.132 128.802 21.63 38.338 71.826 55.245 110.478 32.932 32.025-18.487 46.085-60.882 26.97-93.2-5.93-10.03-14.404-18.608-24.804-22.86-9.293-3.8-18.582-5.76-26.84-6.014-8.608-.266-17.19 2.572-25.005 7.35-20.583 12.59-29.527 40.56-16.413 61.18 9.847 15.483 31.26 22.17 46.584 11.868 10.8-7.26 15.425-22.647 7.844-33.138-4.804-6.65-14.66-9.48-20.765-4.55-1.533 1.235-2.89 3.55-3.224 5.485-.082 6.955 9.04 11.55 15.426 16.203-3.664 5.04-10 6.948-14.904 6.47-4.905-.48-9.09-2.534-12.44-6.01-5.36-5.564-6.932-13.24-5.81-19.735 1.12-6.494 4.507-12.278 9.652-16.432 15.133-12.218 36.366-6.2 46.64 8.018 14.164 19.602 6.216 46.14-12.386 58.643C111.14 237.46 78.73 227.34 63.8 203.867c-18.934-29.77-6.494-68.653 22.208-86.21 9.37-6.07 19.283-9.443 30.637-10.24 21.537-1.51 43.84 9.24 65.884 18.144 22.62 9.137 45.103 18.372 64.47 20.952zm-76.287.98c9.008 16.32 11.675 34.306 9.12 51.508h116.335c-2.556-17.202.11-35.19 9.12-51.508-19.145 7.748-38.797 15.19-58.288 17.217h-18c-19.49-2.03-39.144-9.47-58.287-17.218zM193.1 217c-3.398 9.055-8.266 17.59-14.416 25.193l13.05 40.493L211.84 217zm43.025 0L256 281.934 275.84 217zm64 0L320 281.934l12.45-40.752c-5.765-7.344-10.34-15.53-13.585-24.182zM224 238.8L201.94 311h44.12zm64 0L265.94 311h44.12zm58.826 16.934L329.94 311h37.007l-1.91-43.963c-2.393-1.12-4.762-2.34-7.098-3.687-3.927-2.267-7.635-4.82-11.114-7.616zm-182.45.635c-3.247 2.546-6.688 4.886-10.315 6.98-2.335 1.348-4.704 2.566-7.097 3.687L145.053 311h36.93zM144.27 329l-6.87 158h21.846l3.758-135.25 17.992.5L177.254 487h25.87L205 351.875l18 .25L221.127 487H247V352h18v135h25.873L289 352.125l18-.25L308.877 487h25.87l-3.743-134.75 17.992-.5L352.754 487H374.6l-6.87-158z"/></svg>`,

  // 4 años — Buen Pastor (Juan 10:11)
  shepherd: `<svg viewBox="0 0 512 512" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M0 0h512v512H0z"/><path fill="currentColor" d="M316.3 21.21c-7.6.01-15.2.47-22.6 1.18-24 2.37-48.4 9.08-69.4 21.22-19.9 11.45-36.2 29.02-50.5 47.09-13.7 17.3-24.7 36.9-33 57.3-8.5 21.1-17 66-17 66 13.9-22.3 43.4-25.6 43.4-25.6 12-1.4 33.1-2.4 37.5 8.6 0 0 4.5-67.8 41.8-94.8 24.1-17.52 59.2-34.6 86.9-22.86C361 90.99 379 124.7 377.5 157.9c-12.9 82.2-130.2 163.6-130.2 163.6 12.1.5 24.1 2.6 32.9 10 9.6 7.6 12.2 16.7 13.5 28.8 0 0 114.9-95.7 142-165.7 9.7-42.1 9-72.8-8.8-110.71-18.6-34.06-37.1-43.04-62.3-54-15-6.52-31.7-8.69-48.3-8.68zM182.1 202a18.56 40.42 72.94 0 0-43.6 13.2 18.56 40.42 72.94 0 0-3 27.9 18.56 40.42 72.94 0 0 55.1-11.6 18.56 40.42 72.94 0 0 3-27.9 18.56 40.42 72.94 0 0-11.5-1.6zm55.7 131.5c-1.5 0-3 0-4.7.1L204.9 360c12.8-1 23.2-.7 33.1 7.7 10.1 8.9 11.7 16.4 13.3 30.2l26.2-25.1c-1.4-12.8-4-22.3-13.7-30.8-8.6-7.4-15.5-8.6-26-8.5zM193 374L70.06 490.8l85.54-.1 83.6-80c-1.8-12.8-3.3-19.7-13.2-27.6-9.8-7.5-20.7-8.7-33-9.1z"/></svg>`,

  // 5 años — Pescador de Hombres (Mateo 4:19)
  fisher: `<svg viewBox="0 0 512 512" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M22 7s-5.646 10 -12.308 10c-3.226 .025 -6.194 -1.905 -7.692 -5c1.498 -3.095 4.466 -5.025 7.692 -5c6.662 0 12.308 10 12.308 10"/></svg>`,

  // 6+ años — Ancla de Esperanza (Hebreos 6:19)
  anchor: `<svg viewBox="0 0 512 512" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M90.53 23c-18.345 0-36.688 7.002-50.686 21-27.996 27.996-27.994 73.38 0 101.375 21.776 21.776 54.08 26.603 80.53 14.5l53.69 53.688c-21.425 19.696-44 38.257-67.44 55.937l30.126 30.125c18.734-22.545 37.953-44.474 57.844-65.53l169.594 169.593c-51.845 40.444-120.866 53.838-192.813 42.562L173 424.906 72.47 404.47l95.405 88.405 1.97-26c86.593 36.97 177.603 34.61 241.343-11.75l63.062 21.313-21.47-63.594c44.61-63.62 46.408-153.412 9.908-238.875l26.03-1.97-88.406-95.375 20.438 100.53 21.344-1.624c11.278 71.983-2.168 141.017-42.656 192.876l-169.782-169.75c21.075-20.34 42.93-39.665 65.78-57.72l-30.123-30.124c-17.015 24.154-35.673 46.66-55.688 67.813l-53.97-53.97C167.834 98.183 163.032 65.814 141.22 44c-14-13.998-32.343-21-50.69-21zm0 27.03c11.434.002 22.872 4.34 31.595 13.064 17.447 17.447 17.446 45.742 0 63.187-17.446 17.447-45.71 17.447-63.156 0-17.447-17.444-17.448-45.74 0-63.186C67.69 54.37 79.097 50.03 90.53 50.03z"/></svg>`
};