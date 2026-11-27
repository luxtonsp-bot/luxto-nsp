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
      icon: 'seed',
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
      icon: 'star',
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
      icon: 'flame',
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
      icon: 'guide',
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
      icon: 'guardian',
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
        icon: 'legend',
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

// SVG Icons para cada tipo de pin — Estilo limpio, moderno, consistente (inspirado en fintech-icons-argentina)
export const PIN_ICONS = {
  // 6 meses — Sal de la Tierra (Mateo 5:13)
  seed: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <!-- Salero -->
    <path d="M14 38 L12 16 C12 12 14 10 18 10 H30 C34 10 36 12 36 16 L34 38 Z" stroke="#F5C518" stroke-width="2" fill="#FAFAFA" stroke-linejoin="round"/>
    <!-- Tapa -->
    <rect x="16" y="8" width="16" height="6" rx="2" fill="#F5C518"/>
    <!-- Agujeros de la tapa -->
    <g fill="#E8C41A">
      <circle cx="20" cy="11" r="1.5"/>
      <circle cx="24" cy="11" r="1.5"/>
      <circle cx="28" cy="11" r="1.5"/>
      <circle cx="20" cy="14" r="1.5"/>
      <circle cx="24" cy="14" r="1.5"/>
      <circle cx="28" cy="14" r="1.5"/>
    </g>
    <!-- Granos de sal cayendo -->
    <g fill="#FFFFFF" stroke="#E0E0E0" stroke-width="0.5">
      <circle cx="24" cy="22" r="2"/>
      <circle cx="20" cy="26" r="1.5"/>
      <circle cx="28" cy="25" r="1.2"/>
      <circle cx="22" cy="30" r="1.8"/>
      <circle cx="27" cy="29" r="1.3"/>
      <circle cx="25" cy="33" r="1"/>
    </g>
    <!-- Highlight -->
    <path d="M18 16 L19 34" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" opacity="0.4"/>
  </svg>`,

  // 1 año — Luz del Mundo (Mateo 5:14)
  star: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <!-- Vela -->
    <path d="M16 38 L14 14 C14 10 16 8 20 8 H28 C32 8 34 10 34 14 L32 38 Z" stroke="#F5C518" stroke-width="2" fill="#FFFDF5" stroke-linejoin="round"/>
    <!-- Mecha -->
    <rect x="23" y="8" width="2" height="8" fill="#3E2723"/>
    <!-- Llama exterior -->
    <path d="M24 6 C20 12 18 20 20 26 C22 32 24 34 24 34 C24 34 26 32 28 26 C30 20 28 12 24 6 Z" fill="#FFF9C4" stroke="#F5C518" stroke-width="1.5"/>
    <!-- Llama interior (núcleo) -->
    <path d="M24 12 C22 16 21 20 22 24 C23 28 24 30 24 30 C24 30 25 28 26 24 C27 20 26 16 24 12 Z" fill="#FFFFFF"/>
    <!-- Glow -->
    <ellipse cx="24" cy="18" rx="10" ry="12" fill="#FFF9C4" opacity="0.3"/>
  </svg>`,

  // 2 años — Fuego del Espíritu (Hechos 2:3)
  flame: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <!-- Tres lenguas de fuego -->
    <g fill="#FF9800" stroke="#E65100" stroke-width="1.5">
      <path d="M24 40 C18 32 14 22 18 14 C22 6 24 4 24 4 C24 4 26 6 30 14 C34 22 30 32 24 40 Z"/>
      <path d="M24 36 C21 28 18 20 20 12 C22 6 24 4 24 4 C24 4 26 6 28 12 C30 20 28 28 24 36 Z" opacity="0.8"/>
      <path d="M24 32 C22 26 21 18 22 10 C23 6 24 4 24 4 C24 4 25 6 26 10 C27 18 26 26 24 32 Z" fill="#FFF8E1"/>
    </g>
    <!-- Chispas -->
    <g fill="#FFFFFF" stroke="#FFB74D" stroke-width="0.5">
      <circle cx="20" cy="36" r="1.5"/>
      <circle cx="28" cy="34" r="1.2"/>
      <circle cx="24" cy="40" r="1"/>
      <circle cx="18" cy="30" r="1.2"/>
      <circle cx="30" cy="28" r="1.3"/>
    </g>
  </svg>`,

  // 3 años — Columna de la Fe (1 Timoteo 3:15)
  pillar: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <!-- Base -->
    <rect x="8" y="40" width="32" height="6" rx="2" fill="#F5C518"/>
    <!-- Columna -->
    <rect x="16" y="12" width="16" height="30" rx="2" fill="#E3F2FD" stroke="#4A8FA8" stroke-width="1.5"/>
    <!-- Caneluras -->
    <g stroke="#F5C518" stroke-width="1.5" opacity="0.7">
      <line x1="20" y1="16" x2="20" y2="40"/>
      <line x1="24" y1="16" x2="24" y2="40"/>
      <line x1="28" y1="16" x2="28" y2="40"/>
    </g>
    <!-- Capitel -->
    <rect x="10" y="4" width="28" height="10" rx="2" fill="#F5C518"/>
    <rect x="12" y="6" width="24" height="4" rx="1" fill="#FFF9C4" opacity="0.6"/>
    <!-- Cruz en capitel -->
    <g stroke="#C4703A" stroke-width="2.5" stroke-linecap="round">
      <line x1="24" y1="6" x2="24" y2="12"/>
      <line x1="21" y1="9" x2="27" y2="9"/>
    </g>
  </svg>`,

  // 4 años — Buen Pastor (Juan 10:11)
  guide: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <!-- Bastón pastoral -->
    <path d="M34 38 L28 12 C26 6 22 6 20 12 L14 38" stroke="#F48FB1" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path d="M20 12 C16 8 12 8 16 12" stroke="#F48FB1" stroke-width="4" stroke-linecap="round" fill="none"/>
    <!-- Contorno dorado -->
    <path d="M34 38 L28 12 C26 6 22 6 20 12 L14 38" stroke="#F5C518" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity="0.5"/>
    <!-- Ovejita -->
    <ellipse cx="18" cy="16" rx="10" ry="8" fill="#FFFFFF" stroke="#F5C518" stroke-width="1.5"/>
    <circle cx="10" cy="10" r="4" fill="#FFFFFF" stroke="#F5C518" stroke-width="1.5"/>
    <circle cx="8" cy="8" r="1.5" fill="#3E2723"/>
    <!-- Highlight lana -->
    <ellipse cx="16" cy="14" rx="3" ry="2" fill="#FCE4EC" opacity="0.6"/>
    <!-- Luz en la punta -->
    <circle cx="32" cy="8" r="10" fill="#FFF9C4" opacity="0.4"/>
    <circle cx="32" cy="8" r="5" fill="#FFF9C4" opacity="0.7"/>
    <circle cx="32" cy="8" r="2.5" fill="#FFFFFF"/>
    <!-- Rayos -->
    <g stroke="#F5C518" stroke-width="2" stroke-linecap="round" opacity="0.8">
      <line x1="32" y1="0" x2="32" y2="-2"/>
      <line x1="37" y1="5" x2="41" y2="2"/>
      <line x1="37" y1="11" x2="41" y2="14"/>
      <line x1="27" y1="5" x2="23" y2="2"/>
      <line x1="27" y1="11" x2="23" y2="14"/>
    </g>
  </svg>`,

  // 5 años — Pescador de Hombres (Mateo 4:19)
  guardian: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <!-- Pez (icthys) -->
    <path d="M6 24 C6 24 14 10 24 4 C34 -2 42 10 42 24 C42 38 34 46 24 44 C14 42 6 24 6 24 Z" stroke="#26A69A" stroke-width="2.5" fill="#E0F2F1" stroke-linejoin="round"/>
    <!-- Aletas -->
    <path d="M24 6 L30 14 L24 18 Z" fill="#80CBC4" stroke="#26A69A" stroke-width="1.5"/>
    <path d="M24 44 L30 36 L24 30 Z" fill="#80CBC4" stroke="#26A69A" stroke-width="1.5"/>
    <!-- Ojo -->
    <circle cx="32" cy="22" r="4" fill="#FFFFFF" stroke="#26A69A" stroke-width="1.5"/>
    <circle cx="33" cy="21" r="1.8" fill="#3E2723"/>
    <!-- Cruz dorada en el cuerpo -->
    <g stroke="#F5C518" stroke-width="3" stroke-linecap="round">
      <line x1="24" y1="14" x2="24" y2="34"/>
      <line x1="16" y1="24" x2="32" y2="24"/>
    </g>
    <!-- Escamas -->
    <g stroke="#F5C518" stroke-width="1" opacity="0.5">
      <path d="M18 26 Q24 24 30 26"/>
      <path d="M16 30 Q24 28 32 30"/>
      <path d="M18 18 Q24 20 30 18"/>
    </g>
  </svg>`,

  // 6+ años — Ancla de Esperanza (Hebreos 6:19)
  legend: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <!-- Aro superior -->
    <circle cx="24" cy="16" r="12" stroke="#90A4AE" stroke-width="4" fill="#ECEFF1"/>
    <circle cx="24" cy="16" r="13" stroke="#F5C518" stroke-width="3"/>
    <!-- Brazo vertical -->
    <rect x="21" y="28" width="6" height="18" rx="2" fill="#ECEFF1" stroke="#90A4AE" stroke-width="2"/>
    <!-- Uncas -->
    <path d="M21 30 L8 42" stroke="#90A4AE" stroke-width="6" stroke-linecap="round" fill="none"/>
    <path d="M27 30 L40 42" stroke="#90A4AE" stroke-width="6" stroke-linecap="round" fill="none"/>
    <path d="M21 30 L8 42" stroke="#F5C518" stroke-width="2" stroke-linecap="round" fill="none" opacity="0.7"/>
    <path d="M27 30 L40 42" stroke="#F5C518" stroke-width="2" stroke-linecap="round" fill="none" opacity="0.7"/>
    <!-- Cruz en el aro -->
    <g stroke="#F5C518" stroke-width="3" stroke-linecap="round">
      <line x1="24" y1="6" x2="24" y2="24"/>
      <line x1="14" y1="16" x2="34" y2="16"/>
    </g>
    <!-- Paloma -->
    <g fill="#FFFFFF" stroke="#F5C518" stroke-width="1.5">
      <ellipse cx="24" cy="10" rx="12" ry="7"/>
      <circle cx="32" cy="7" r="5"/>
      <path d="M36 7 L39 6 L36 5 Z" fill="#F5C518"/>
      <!-- Alas -->
      <path d="M24 10 Q30 2 36 6 Q34 10 30 14 Q24 10 24 10 Z" opacity="0.8"/>
      <path d="M24 10 Q18 2 12 6 Q14 10 18 14 Q24 10 24 10 Z" opacity="0.8"/>
    </g>
    <!-- Ojo paloma -->
    <circle cx="33" cy="6" r="1.2" fill="#3E2723"/>
  </svg>`
};