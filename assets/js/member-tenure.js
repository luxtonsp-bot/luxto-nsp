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

  // 6 meses - Semilla de luz (inicio del camino)
  if (totalMonths >= 6) {
    milestones.push({
      id: 'seed',
      icon: 'seed',
      label: 'Semilla de Luz',
      subtitle: '6 meses',
      color: '#8FBC8F', // Verde musgo suave
      gradient: 'linear-gradient(135deg, #8FBC8F 0%, #6B8E6B 100%)',
      glow: 'rgba(143, 188, 143, 0.5)'
    });
  }

  // 1 año - Estrella de Belén (primer aniversario)
  if (totalMonths >= 12) {
    milestones.push({
      id: 'star',
      icon: 'star',
      label: 'Estrella de Belén',
      subtitle: '1 año',
      color: '#F5C518', // Amarillo Luxto
      gradient: 'linear-gradient(135deg, #F5C518 0%, #E09A2E 50%, #C4703A 100%)',
      glow: 'rgba(245, 197, 24, 0.5)'
    });
  }

  // 2 años - Llama viva (compromiso sostenido)
  if (totalMonths >= 24) {
    milestones.push({
      id: 'flame',
      icon: 'flame',
      label: 'Llama Viva',
      subtitle: '2 años',
      color: '#E67E22', // Naranja fuego
      gradient: 'linear-gradient(135deg, #E67E22 0%, #D35400 100%)',
      glow: 'rgba(230, 126, 34, 0.5)'
    });
  }

  // 3 años - Pilar de la comunidad
  if (totalMonths >= 36) {
    milestones.push({
      id: 'pillar',
      icon: 'pillar',
      label: 'Pilar de la Comunidad',
      subtitle: '3 años',
      color: '#4A8FA8', // Azul Luxto
      gradient: 'linear-gradient(135deg, #4A8FA8 0%, #3A6F85 100%)',
      glow: 'rgba(74, 143, 168, 0.5)'
    });
  }

  // 4 años - Guía de luz
  if (totalMonths >= 48) {
    milestones.push({
      id: 'guide',
      icon: 'guide',
      label: 'Guía de Luz',
      subtitle: '4 años',
      color: '#C4869A', // Rosa Luxto
      gradient: 'linear-gradient(135deg, #C4869A 0%, #A86B7E 100%)',
      glow: 'rgba(196, 134, 154, 0.5)'
    });
  }

  // 5 años - Guardián del carisma (hito mayor)
  if (totalMonths >= 60) {
    milestones.push({
      id: 'guardian',
      icon: 'guardian',
      label: 'Guardián del Carisma',
      subtitle: '5 años',
      color: '#C4703A', // Naranja oscuro Luxto
      gradient: 'linear-gradient(135deg, #C4703A 0%, #A0592E 100%)',
      glow: 'rgba(196, 112, 58, 0.6)'
    });
  }

  // 6+ años - Leyenda viva (cada año adicional)
  const yearsBeyond5 = Math.floor(totalMonths / 12) - 5;
  if (yearsBeyond5 > 0) {
    for (let i = 1; i <= yearsBeyond5; i++) {
      const year = 5 + i;
      milestones.push({
        id: `legend-${year}`,
        icon: 'legend',
        label: 'Leyenda Viva',
        subtitle: `${year} años`,
        color: '#1C1814', // Negro cálido
        gradient: 'linear-gradient(135deg, #1C1814 0%, #2A2218 50%, #F5C518 100%)',
        glow: 'rgba(245, 197, 24, 0.4)'
      });
    }
  }

  return milestones;
}

// SVG Icons para cada tipo de pin
export const PIN_ICONS = {
  seed: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <!-- Tierra -->
    <path d="M8 38c0 5.5 4.5 10 10 10h12c5.5 0 10-4.5 10-10" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
    <!-- Tallo -->
    <path d="M24 38V22c0-3 2-5 4-5s4 2 4 5v16" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
    <!-- Hojas -->
    <path d="M20 26c-3-2-3-6 0-8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    <path d="M28 26c3-2 3-6 0-8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    <!-- Brote central -->
    <circle cx="24" cy="18" r="4" stroke="currentColor" stroke-width="2.5" fill="currentColor" fill-opacity="0.2"/>
  </svg>`,

  star: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <!-- Estrella de 8 puntas (Estrella de Belén) -->
    <path d="M24 6 L27 18 L40 18 L30 26 L33 39 L24 32 L15 39 L18 26 L8 18 L21 18 Z" stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity="0.15"/>
    <!-- Núcleo -->
    <circle cx="24" cy="24" r="6" stroke="currentColor" stroke-width="1.5" fill="currentColor" fill-opacity="0.3"/>
    <!-- Brillo -->
    <path d="M24 10 L25 14 M24 38 L25 34 M10 24 L14 25 M38 24 L34 25" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.7"/>
  </svg>`,

  flame: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <!-- Llama exterior -->
    <path d="M24 40 C16 32 12 20 16 12 C20 4 24 2 24 2 C24 2 28 4 32 12 C36 20 32 32 24 40 Z" stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity="0.1"/>
    <!-- Llama interior -->
    <path d="M24 36 C20 30 18 20 20 14 C22 8 24 6 24 6 C24 6 26 8 28 14 C30 20 28 30 24 36 Z" stroke="currentColor" stroke-width="1.5" fill="currentColor" fill-opacity="0.2"/>
    <!-- Núcleo -->
    <path d="M24 32 C22 28 21 22 22 18 C23 14 24 12 24 12 C24 12 25 14 26 18 C27 22 26 28 24 32 Z" fill="currentColor" fill-opacity="0.4"/>
  </svg>`,

  pillar: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <!-- Base -->
    <rect x="10" y="36" width="28" height="6" rx="2" stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity="0.15"/>
    <!-- Columna -->
    <rect x="16" y="10" width="16" height="28" rx="2" stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity="0.1"/>
    <!-- Capitel -->
    <rect x="12" y="6" width="24" height="6" rx="1" stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity="0.2"/>
    <!-- Detalles columna -->
    <line x1="20" y1="14" x2="20" y2="32" stroke="currentColor" stroke-width="1" stroke-dasharray="3 3" opacity="0.5"/>
    <line x1="28" y1="14" x2="28" y2="32" stroke="currentColor" stroke-width="1" stroke-dasharray="3 3" opacity="0.5"/>
    <!-- Cruz sutil en capitel -->
    <line x1="24" y1="8" x2="24" y2="10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.6"/>
    <line x1="22" y1="9" x2="26" y2="9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.6"/>
  </svg>`,

  guide: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <!-- Bastón de pastor / guía -->
    <path d="M34 40 L28 12 C26 6 22 6 20 12 L14 40" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <!-- Curva superior -->
    <path d="M20 12 C16 8 12 8 14 12" stroke="currentColor" stroke-width="3" stroke-linecap="round" fill="none"/>
    <!-- Luz en la punta -->
    <circle cx="34" cy="12" r="5" stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity="0.3"/>
    <circle cx="34" cy="12" r="2.5" fill="currentColor" fill-opacity="0.5"/>
    <!-- Rayos de luz -->
    <line x1="34" y1="4" x2="34" y2="0" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.6"/>
    <line x1="38" y1="8" x2="41" y2="5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.6"/>
    <line x1="38" y1="16" x2="41" y2="19" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.6"/>
    <line x1="30" y1="8" x2="27" y2="5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.6"/>
  </svg>`,

  guardian: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <!-- Escudo -->
    <path d="M24 6 L42 14 V34 C42 40 24 44 24 44 C24 44 6 40 6 34 V14 L24 6 Z" stroke="currentColor" stroke-width="2.5" fill="currentColor" fill-opacity="0.1"/>
    <!-- Cruz en el escudo -->
    <line x1="24" y1="14" x2="24" y2="36" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity="0.7"/>
    <line x1="14" y1="24" x2="34" y2="24" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity="0.7"/>
    <!-- Corona arriba -->
    <path d="M16 10 L20 4 L24 10 L28 4 L32 10" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity="0.8"/>
    <!-- Puntos corona -->
    <circle cx="20" cy="4" r="1.5" fill="currentColor" opacity="0.8"/>
    <circle cx="28" cy="4" r="1.5" fill="currentColor" opacity="0.8"/>
    <circle cx="24" cy="10" r="1.5" fill="currentColor" opacity="0.6"/>
  </svg>`,

  legend: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <!-- Halo / Aureola -->
    <circle cx="24" cy="20" r="14" stroke="currentColor" stroke-width="2" stroke-dasharray="6 4" fill="none" opacity="0.5"/>
    <circle cx="24" cy="20" r="10" stroke="currentColor" stroke-width="1.5" fill="none" opacity="0.3"/>
    <!-- Silueta persona -->
    <circle cx="24" cy="16" r="5" stroke="currentColor" stroke-width="2.5" fill="currentColor" fill-opacity="0.2"/>
    <path d="M18 36 C18 28 22 26 24 26 C26 26 30 28 30 36" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" fill="none"/>
    <!-- Estrellas alrededor -->
    <g opacity="0.7">
      <polygon points="24,4 25.5,9 31,9 26.5,12 27.5,18 24,14 20.5,18 21.5,12 17,9 22.5,9" fill="currentColor" fill-opacity="0.5" stroke="currentColor" stroke-width="0.5"/>
      <polygon points="8,22 9,25 12,25 9.5,27 10,31 8,29 6,31 6.5,27 4,25 7,25" fill="currentColor" fill-opacity="0.4" stroke="currentColor" stroke-width="0.5" transform="scale(0.6) translate(10,10)"/>
      <polygon points="40,22 41,25 44,25 41.5,27 42,31 40,29 38,31 38.5,27 36,25 39,25" fill="currentColor" fill-opacity="0.4" stroke="currentColor" stroke-width="0.5" transform="scale(0.6) translate(40,10)"/>
    </g>
  </svg>`
};
