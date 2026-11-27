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
      icon: 'seed', // reutiliza la key 'seed' en PIN_ICONS
      label: 'Sal de la Tierra',
      subtitle: '6 meses',
      color: '#F5C518', // Dorado Luxto
      gradient: 'linear-gradient(135deg, #FFF9C4 0%, #F5C518 50%, #C4703A 100%)',
      glow: 'rgba(245, 197, 24, 0.5)'
    });
  }

  // 1 año — Luz del Mundo (Mateo 5:14)
  if (totalMonths >= 12) {
    milestones.push({
      id: 'light',
      icon: 'star', // reutiliza la key 'star'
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

// SVG Icons para cada tipo de pin — Estilo ENAMEL PIN CATÓLICO (símbolos de Mateo 5:13-16)
export const PIN_ICONS = {
  // 6 meses — Sal de la Tierra: salero de cerámica con granos de sal brillando
  seed: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="saltEnamel" x1="0%" y1="100%" x2="0%" y2="0%">
        <stop offset="0%" stop-color="#FFFFFF"/>
        <stop offset="30%" stop-color="#F5F5F5"/>
        <stop offset="70%" stop-color="#E8E8E8"/>
        <stop offset="100%" stop-color="#D0D0D0"/>
      </linearGradient>
      <linearGradient id="saltMetal" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFE082"/>
        <stop offset="50%" stop-color="#F5C518"/>
        <stop offset="100%" stop-color="#C4703A"/>
      </linearGradient>
      <radialGradient id="saltGlow" cx="50%" cy="20%" r="60%">
        <stop offset="0%" stop-color="#FFF9C4" stop-opacity="0.5"/>
        <stop offset="100%" stop-color="#F5C518" stop-opacity="0"/>
      </linearGradient>
      <radialGradient id="saltGloss" cx="30%" cy="30%" r="70%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.8"/>
        <stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.2"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="grainGloss" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.9"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <!-- Glow trasero dorado -->
    <ellipse cx="24" cy="28" rx="16" ry="10" fill="url(#saltGlow)"/>
    <!-- Cuerpo del salero (cerámica blanca esmaltada) -->
    <path d="M14 40 L12 18 C12 14 14 12 18 12 H30 C34 12 36 14 36 18 L34 40 Z" fill="url(#saltEnamel)" stroke="url(#saltMetal)" stroke-width="1.5"/>
    <!-- Tapa superior con agujeros -->
    <rect x="16" y="10" width="16" height="6" rx="2" fill="url(#saltMetal)" stroke="url(#saltMetal)" stroke-width="1"/>
    <g fill="url(#saltMetal)">
      <circle cx="20" cy="13" r="1.2"/>
      <circle cx="24" cy="13" r="1.2"/>
      <circle cx="28" cy="13" r="1.2"/>
      <circle cx="20" cy="16" r="1.2"/>
      <circle cx="24" cy="16" r="1.2"/>
      <circle cx="28" cy="16" r="1.2"/>
    </g>
    <!-- Granos de sal cayendo/brillando -->
    <g fill="#FFFFFF" filter="drop-shadow(0 0 2px #F5C518)">
      <circle cx="24" cy="22" r="1.5"/>
      <circle cx="21" cy="26" r="1.2"/>
      <circle cx="27" cy="25" r="1"/>
      <circle cx="23" cy="30" r="1.3"/>
      <circle cx="26" cy="29" r="1"/>
      <circle cx="25" cy="33" r="0.8"/>
    </g>
    <!-- Highlight en cuerpo -->
    <path d="M18 18 L19 36" stroke="url(#saltGloss)" stroke-width="2" stroke-linecap="round" opacity="0.6"/>
  </svg>`,

  // 1 año — Luz del Mundo: vela encendida con llama viva
  star: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="waxEnamel" x1="0%" y1="100%" x2="0%" y2="0%">
        <stop offset="0%" stop-color="#FFF8E1"/>
        <stop offset="50%" stop-color="#FFECB3"/>
        <stop offset="100%" stop-color="#FFE082"/>
      </linearGradient>
      <linearGradient id="candleMetal" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFE082"/>
        <stop offset="50%" stop-color="#F5C518"/>
        <stop offset="100%" stop-color="#C4703A"/>
      </linearGradient>
      <linearGradient id="flameEnamel" x1="50%" y1="100%" x2="50%" y2="0%">
        <stop offset="0%" stop-color="#FFF9C4"/>
        <stop offset="30%" stop-color="#FFE082"/>
        <stop offset="60%" stop-color="#F5C518"/>
        <stop offset="100%" stop-color="#E09A2E"/>
      </linearGradient>
      <radialGradient id="flameGlow" cx="50%" cy="30%" r="70%">
        <stop offset="0%" stop-color="#FFF9C4" stop-opacity="0.6"/>
        <stop offset="50%" stop-color="#F5C518" stop-opacity="0.2"/>
        <stop offset="100%" stop-color="#E09A2E" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="flameCore" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.9"/>
        <stop offset="40%" stop-color="#FFF9C4" stop-opacity="0.6"/>
        <stop offset="100%" stop-color="#F5C518" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="waxGloss" cx="25%" cy="30%" r="80%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.7"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <!-- Glow de la llama -->
    <ellipse cx="24" cy="16" rx="14" ry="18" fill="url(#flameGlow)"/>
    <!-- Vela (cera) -->
    <path d="M16 42 L15 18 C15 14 17 12 21 12 H27 C31 12 33 14 33 18 L32 42 Z" fill="url(#waxEnamel)" stroke="url(#candleMetal)" stroke-width="1.5"/>
    <!-- Mecha -->
    <rect x="23" y="12" width="2" height="8" fill="#3E2723"/>
    <!-- Llama exterior -->
    <path d="M24 8 C20 14 18 22 20 28 C22 34 24 36 24 36 C24 36 26 34 28 28 C30 22 28 14 24 8 Z" fill="url(#flameEnamel)" stroke="url(#candleMetal)" stroke-width="1"/>
    <!-- Llama interior (núcleo blanco) -->
    <path d="M24 14 C22 18 21 24 22 28 C23 32 24 34 24 34 C24 34 25 32 26 28 C27 24 26 18 24 14 Z" fill="url(#flameCore)"/>
    <!-- Highlight en cera -->
    <path d="M20 18 L21 38" stroke="url(#waxGloss)" stroke-width="2" stroke-linecap="round" opacity="0.5"/>
    <!-- Rayos de luz sutiles -->
    <g stroke="#F5C518" stroke-width="1.5" stroke-linecap="round" opacity="0.7">
      <line x1="24" y1="3" x2="24" y2="0"/>
      <line x1="3" y1="12" x2="7" y2="16"/>
      <line x1="41" y1="12" x2="37" y2="16"/>
      <line x1="8" y1="28" x2="12" y2="32"/>
      <line x1="40" y1="28" x2="36" y2="32"/>
    </g>
  </svg>`,

  // 2 años — Fuego del Espíritu: llama de Pentecostés (lengua de fuego)
  flame: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="pentecostEnamel" x1="50%" y1="100%" x2="50%" y2="0%">
        <stop offset="0%" stop-color="#FFCC80"/>
        <stop offset="25%" stop-color="#FFB74D"/>
        <stop offset="50%" stop-color="#FF9800"/>
        <stop offset="75%" stop-color="#F57C00"/>
        <stop offset="100%" stop-color="#E65100"/>
      </linearGradient>
      <linearGradient id="pentecostMetal" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFE082"/>
        <stop offset="50%" stop-color="#F5C518"/>
        <stop offset="100%" stop-color="#C4703A"/>
      </linearGradient>
      <radialGradient id="pentecostGlow" cx="50%" cy="20%" r="70%">
        <stop offset="0%" stop-color="#FFF9C4" stop-opacity="0.7"/>
        <stop offset="50%" stop-color="#FFB74D" stop-opacity="0.3"/>
        <stop offset="100%" stop-color="#F57C00" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="pentecostCore" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.95"/>
        <stop offset="30%" stop-color="#FFF9C4" stop-opacity="0.7"/>
        <stop offset="60%" stop-color="#FFE082" stop-opacity="0.4"/>
        <stop offset="100%" stop-color="#F5C518" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <!-- Glow trasero -->
    <ellipse cx="24" cy="22" rx="16" ry="20" fill="url(#pentecostGlow)"/>
    <!-- Llengua de fuego principal (esmalte gradiente) -->
    <path d="M24 42 C14 34 8 22 12 12 C16 2 24 2 24 2 C24 2 32 2 36 12 C40 22 34 34 24 42 Z" fill="url(#pentecostEnamel)" stroke="url(#pentecostMetal)" stroke-width="1.5"/>
    <!-- Llenguas secundarias (trinidad de fuego) -->
    <path d="M24 38 C20 32 18 24 20 16 C22 8 24 6 24 6 C24 6 26 8 28 16 C30 24 28 32 24 38 Z" fill="url(#pentecostEnamel)" opacity="0.85"/>
    <path d="M24 34 C22 28 21 20 22 14 C23 8 24 6 24 6 C24 6 25 8 26 14 C27 20 26 28 24 34 Z" fill="url(#pentecostCore)"/>
    <!-- Chispas ascendentes -->
    <g fill="#FFFFFF" filter="drop-shadow(0 0 3px #F5C518)">
      <circle cx="20" cy="38" r="1.2" opacity="0.8"/>
      <circle cx="28" cy="36" r="1" opacity="0.7"/>
      <circle cx="24" cy="42" r="0.8" opacity="0.9"/>
      <circle cx="18" cy="32" r="0.7" opacity="0.6"/>
      <circle cx="30" cy="30" r="0.9" opacity="0.7"/>
    </g>
  </svg>`,

  // 3 años — Columna de la Fe: columna con base y capitel, cruz grabada
  pillar: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="marbleEnamel" x1="0%" y1="100%" x2="0%" y2="0%">
        <stop offset="0%" stop-color="#E3F2FD"/>
        <stop offset="30%" stop-color="#BBDEFB"/>
        <stop offset="60%" stop-color="#90CAF9"/>
        <stop offset="100%" stop-color="#64B5F6"/>
      </linearGradient>
      <linearGradient id="goldMetal" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFE082"/>
        <stop offset="50%" stop-color="#F5C518"/>
        <stop offset="100%" stop-color="#C4703A"/>
      </linearGradient>
      <radialGradient id="marbleGloss" cx="20%" cy="30%" r="80%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.6"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <!-- Base (oro) -->
    <rect x="10" y="38" width="28" height="6" rx="2" fill="url(#goldMetal)" stroke="url(#goldMetal)" stroke-width="1"/>
    <!-- Columna (mármol azul esmaltado) -->
    <rect x="14" y="12" width="20" height="28" rx="2" fill="url(#marbleEnamel)" stroke="url(#goldMetal)" stroke-width="1.5"/>
    <!-- Caneluras doradas -->
    <g stroke="url(#goldMetal)" stroke-width="1" opacity="0.5">
      <line x1="19" y1="16" x2="19" y2="36"/>
      <line x1="24" y1="16" x2="24" y2="36"/>
      <line x1="29" y1="16" x2="29" y2="36"/>
    </g>
    <!-- Capitel (oro) -->
    <rect x="11" y="6" width="26" height="8" rx="1.5" fill="url(#goldMetal)" stroke="url(#goldMetal)" stroke-width="1.5"/>
    <rect x="13" y="7" width="22" height="3" rx="1" fill="#FFF9C4" opacity="0.7"/>
    <!-- Cruz grabada en capitel -->
    <g stroke="#C4703A" stroke-width="2" stroke-linecap="round">
      <line x1="24" y1="9" x2="24" y2="13"/>
      <line x1="21" y1="11" x2="27" y2="11"/>
    </g>
    <!-- Highlight en columna -->
    <rect x="16" y="14" width="5" height="24" rx="1" fill="url(#marbleGloss)"/>
  </svg>`,

  // 4 años — Buen Pastor: bastón pastoral con oveja
  guide: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="staffEnamel" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#FCE4EC"/>
        <stop offset="50%" stop-color="#F8BBD0"/>
        <stop offset="100%" stop-color="#F48FB1"/>
      </linearGradient>
      <linearGradient id="staffMetal" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFE082"/>
        <stop offset="50%" stop-color="#F5C518"/>
        <stop offset="100%" stop-color="#C4703A"/>
      </linearGradient>
      <radialGradient id="sheepGloss" cx="30%" cy="30%" r="70%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.8"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="lightGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#FFF9C4" stop-opacity="0.6"/>
        <stop offset="50%" stop-color="#F5C518" stop-opacity="0.2"/>
        <stop offset="100%" stop-color="#F5C518" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="staffGloss" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.5"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <!-- Bastón pastoral (curva superior) -->
    <path d="M36 40 L30 14 C28 8 22 8 20 14 L14 40" stroke="url(#staffEnamel)" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path d="M20 14 C16 10 12 10 16 14" stroke="url(#staffEnamel)" stroke-width="4.5" stroke-linecap="round" fill="none"/>
    <!-- Contorno metálico -->
    <path d="M36 40 L30 14 C28 8 22 8 20 14 L14 40" stroke="url(#staffMetal)" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity="0.5"/>
    <!-- Ovejita en la curva -->
    <g transform="translate(20, 16)">
      <ellipse cx="0" cy="0" rx="8" ry="6" fill="#FFFFFF" stroke="url(#staffMetal)" stroke-width="1"/>
      <circle cx="-6" cy="-4" r="3" fill="#FFFFFF" stroke="url(#staffMetal)" stroke-width="1"/>
      <circle cx="-6" cy="-6" r="1.2" fill="#3E2723"/> <!-- ojo -->
      <ellipse cx="2" cy="3" rx="1.5" ry="1" fill="#F48FB1" opacity="0.5"/> <!-- highlight lana -->
    </g>
    <!-- Luz en la punta del bastón -->
    <circle cx="30" cy="10" r="8" fill="url(#lightGlow)"/>
    <circle cx="30" cy="10" r="4" fill="#FFF9C4" opacity="0.8"/>
    <circle cx="30" cy="10" r="2" fill="#FFFFFF"/>
    <!-- Rayos -->
    <g stroke="#F5C518" stroke-width="2" stroke-linecap="round" opacity="0.8">
      <line x1="30" y1="2" x2="30" y2="0"/>
      <line x1="35" y1="7" x2="39" y2="3"/>
      <line x1="35" y1="13" x2="39" y2="17"/>
      <line x1="25" y1="7" x2="21" y2="3"/>
      <line x1="25" y1="13" x2="21" y2="17"/>
    </g>
    <!-- Highlight en bastón -->
    <path d="M32 38 L26 18 C25 14 21 14 19 18 L17 38" stroke="url(#staffGloss)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity="0.4"/>
  </svg>`,

  // 5 años — Pescador de Hombres: pez (icthys) con cruz y redes
  guardian: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="fishEnamel" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#E0F2F1"/>
        <stop offset="40%" stop-color="#80CBC4"/>
        <stop offset="70%" stop-color="#4DB6AC"/>
        <stop offset="100%" stop-color="#26A69A"/>
      </linearGradient>
      <linearGradient id="fishMetal" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFE082"/>
        <stop offset="50%" stop-color="#F5C518"/>
        <stop offset="100%" stop-color="#C4703A"/>
      </linearGradient>
      <linearGradient id="crossEnamel" x1="0%" y1="100%" x2="0%" y2="0%">
        <stop offset="0%" stop-color="#FFF9C4"/>
        <stop offset="100%" stop-color="#F5C518"/>
      </linearGradient>
      <radialGradient id="fishGloss" cx="30%" cy="35%" r="70%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.7"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="fishEyeGloss" cx="30%" cy="30%" r="50%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.9"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <!-- Pez (icthys) - esmalte turquesa/verde agua -->
    <path d="M8 24 C8 24 18 12 24 8 C30 4 38 12 38 24 C38 36 30 44 24 40 C18 36 8 24 8 24 Z" fill="url(#fishEnamel)" stroke="url(#fishMetal)" stroke-width="2"/>
    <!-- Ojo -->
    <circle cx="20" cy="22" r="4" fill="#FFFFFF" stroke="url(#fishMetal)" stroke-width="1"/>
    <circle cx="21" cy="21" r="1.8" fill="#3E2723"/>
    <circle cx="21.5" cy="20.5" r="0.8" fill="url(#fishEyeGloss)"/>
    <!-- Cruz dorada en el cuerpo del pez -->
    <g stroke="url(#crossEnamel)" stroke-width="2.5" stroke-linecap="round">
      <line x1="24" y1="16" x2="24" y2="32"/>
      <line x1="18" y1="24" x2="30" y2="24"/>
    </g>
    <!-- Escamas sugeridas (líneas metálicas sutiles) -->
    <g stroke="url(#fishMetal)" stroke-width="0.8" opacity="0.4">
      <path d="M16 28 Q24 26 32 28"/>
      <path d="M14 32 Q24 30 34 32"/>
      <path d="M16 20 Q24 22 32 20"/>
    </g>
    <!-- Aletas -->
    <path d="M24 8 L30 14 L24 18 Z" fill="url(#fishEnamel)" stroke="url(#fishMetal)" stroke-width="1.5"/>
    <path d="M24 40 L30 34 L24 30 Z" fill="url(#fishEnamel)" stroke="url(#fishMetal)" stroke-width="1.5"/>
    <!-- Highlight en cuerpo -->
    <ellipse cx="18" cy="20" rx="6" ry="4" fill="url(#fishGloss)" opacity="0.5"/>
  </svg>`,

  // 6+ años — Ancla de Esperanza: ancla con cruz y paloma
  legend: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="anchorEnamel" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#ECEFF1"/>
        <stop offset="40%" stop-color="#CFD8DC"/>
        <stop offset="70%" stop-color="#B0BEC5"/>
        <stop offset="100%" stop-color="#90A4AE"/>
      </linearGradient>
      <linearGradient id="anchorMetal" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFE082"/>
        <stop offset="50%" stop-color="#F5C518"/>
        <stop offset="100%" stop-color="#C4703A"/>
      </linearGradient>
      <linearGradient id="doveEnamel" x1="0%" y1="100%" x2="0%" y2="0%">
        <stop offset="0%" stop-color="#FFFFFF"/>
        <stop offset="50%" stop-color="#F5F5F5"/>
        <stop offset="100%" stop-color="#E0E0E0"/>
      </linearGradient>
      <radialGradient id="anchorGlow" cx="50%" cy="50%" r="60%">
        <stop offset="0%" stop-color="#FFF9C4" stop-opacity="0.4"/>
        <stop offset="50%" stop-color="#F5C518" stop-opacity="0.1"/>
        <stop offset="100%" stop-color="#F5C518" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="anchorGloss" cx="25%" cy="30%" r="70%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.6"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <!-- Glow dorado trasero -->
    <circle cx="24" cy="24" r="18" fill="url(#anchorGlow)"/>
    <!-- Ancla (esmalte gris acero con contorno oro) -->
    <!-- Aro superior -->
    <circle cx="24" cy="16" r="8" stroke="url(#anchorMetal)" stroke-width="4" fill="url(#anchorEnamel)"/>
    <!-- Brazo vertical -->
    <rect x="21" y="24" width="6" height="16" rx="1.5" fill="url(#anchorEnamel)" stroke="url(#anchorMetal)" stroke-width="2"/>
    <!-- Brazos horizontales (uncas) -->
    <path d="M21 26 L12 34" stroke="url(#anchorEnamel)" stroke-width="5" stroke-linecap="round" fill="none"/>
    <path d="M27 26 L36 34" stroke="url(#anchorEnamel)" stroke-width="5" stroke-linecap="round" fill="none"/>
    <!-- Contorno metálico en brazos -->
    <path d="M21 26 L12 34" stroke="url(#anchorMetal)" stroke-width="1.5" stroke-linecap="round" fill="none" opacity="0.7"/>
    <path d="M27 26 L36 34" stroke="url(#anchorMetal)" stroke-width="1.5" stroke-linecap="round" fill="none" opacity="0.7"/>
    <!-- Cruz en el aro -->
    <g stroke="url(#anchorMetal)" stroke-width="2" stroke-linecap="round">
      <line x1="24" y1="10" x2="24" y2="20"/>
      <line x1="18" y1="16" x2="30" y2="16"/>
    </g>
    <!-- Paloma del Espíritu Santo descendiendo -->
    <g transform="translate(24, 16)" fill="url(#doveEnamel)" stroke="url(#anchorMetal)" stroke-width="1">
      <!-- Cuerpo -->
      <ellipse cx="0" cy="0" rx="5" ry="3"/>
      <!-- Cabeza -->
      <circle cx="5" cy="-2" r="2.5"/>
      <!-- Pico -->
      <path d="M7 -2 L9 -1 L7 0 Z"/>
      <!-- Alas -->
      <path d="M0 0 Q8 -8 12 -4 Q10 0 8 4 Q0 0 0 0 Z" fill="url(#doveEnamel)" opacity="0.9"/>
      <path d="M0 0 Q-8 -8 -12 -4 Q-10 0 -8 4 Q0 0 0 0 Z" fill="url(#doveEnamel)" opacity="0.9"/>
      <!-- Ojo -->
      <circle cx="6" cy="-2.5" r="0.6" fill="#3E2723"/>
    </g>
    <!-- Highlight en ancla -->
    <path d="M24 10 Q28 12 28 16 Q28 20 24 16" stroke="url(#anchorGloss)" stroke-width="2" fill="none" opacity="0.5"/>
  </svg>`
};
