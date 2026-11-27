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

// SVG Icons para cada tipo de pin — Estilo ENAMEL PIN (contorno metálico + esmalte brillante)
export const PIN_ICONS = {
  // 6 meses — Semilla de Luz: brote verde esmeralda brillante con contorno dorado
  seed: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="seedEnamel" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#7DD37D"/>
        <stop offset="50%" stop-color="#4CAF50"/>
        <stop offset="100%" stop-color="#2E7D32"/>
      </linearGradient>
      <linearGradient id="seedMetal" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFE082"/>
        <stop offset="50%" stop-color="#F5C518"/>
        <stop offset="100%" stop-color="#C4703A"/>
      </linearGradient>
      <radialGradient id="seedGloss" cx="30%" cy="30%" r="70%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.6"/>
        <stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.1"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <!-- Tierra (metal dorado) -->
    <path d="M8 38c0 5.5 4.5 10 10 10h12c5.5 0 10-4.5 10-10" stroke="url(#seedMetal)" stroke-width="2.5" stroke-linecap="round" fill="none"/>
    <!-- Tallo (esmalte verde) -->
    <path d="M24 38V22c0-3 2-5 4-5s4 2 4 5v16" stroke="url(#seedEnamel)" stroke-width="3" stroke-linecap="round" fill="none"/>
    <!-- Hojas (esmalte con gradiente) -->
    <path d="M20 26c-3-2-3-6 0-8" stroke="url(#seedEnamel)" stroke-width="2.5" stroke-linecap="round" fill="none"/>
    <path d="M28 26c3-2 3-6 0-8" stroke="url(#seedEnamel)" stroke-width="2.5" stroke-linecap="round" fill="none"/>
    <!-- Brote central (esmalte lleno + gloss) -->
    <circle cx="24" cy="18" r="7" fill="url(#seedEnamel)" stroke="url(#seedMetal)" stroke-width="1.5"/>
    <ellipse cx="22" cy="16" rx="3" ry="2" fill="url(#seedGloss)"/>
  </svg>`,

  // 1 año — Estrella de Belén: estrella dorada brillante 8 puntas
  star: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="starEnamel" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFF59D"/>
        <stop offset="50%" stop-color="#F5C518"/>
        <stop offset="100%" stop-color="#E09A2E"/>
      </linearGradient>
      <linearGradient id="starMetal" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFF9C4"/>
        <stop offset="50%" stop-color="#F5C518"/>
        <stop offset="100%" stop-color="#C4703A"/>
      </linearGradient>
      <radialGradient id="starGloss" cx="30%" cy="30%" r="70%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.8"/>
        <stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.2"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <!-- Estrella 8 puntas (esmalte dorado) -->
    <path d="M24 6 L27 18 L40 18 L30 26 L33 39 L24 32 L15 39 L18 26 L8 18 L21 18 Z" fill="url(#starEnamel)" stroke="url(#starMetal)" stroke-width="1.5"/>
    <!-- Núcleo central -->
    <circle cx="24" cy="24" r="7" fill="url(#starEnamel)" stroke="url(#starMetal)" stroke-width="1"/>
    <circle cx="24" cy="24" r="3.5" fill="url(#starGloss)"/>
    <!-- Rayos de luz -->
    <g stroke="url(#starMetal)" stroke-width="1.5" stroke-linecap="round" opacity="0.9">
      <line x1="24" y1="3" x2="24" y2="7"/>
      <line x1="24" y1="41" x2="24" y2="45"/>
      <line x1="3" y1="24" x2="7" y2="24"/>
      <line x1="41" y1="24" x2="45" y2="24"/>
      <line x1="8.5" y1="8.5" x2="11.5" y2="11.5"/>
      <line x1="36.5" y1="36.5" x2="39.5" y2="39.5"/>
      <line x1="8.5" y1="39.5" x2="11.5" y2="36.5"/>
      <line x1="36.5" y1="11.5" x2="39.5" y2="8.5"/>
    </g>
  </svg>`,

  // 2 años — Llama Viva: llama naranja/roja con efecto fuego
  flame: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="flameEnamel" x1="50%" y1="100%" x2="50%" y2="0%">
        <stop offset="0%" stop-color="#FF8A65"/>
        <stop offset="30%" stop-color="#FF7043"/>
        <stop offset="60%" stop-color="#F4511E"/>
        <stop offset="100%" stop-color="#E64A19"/>
      </linearGradient>
      <linearGradient id="flameMetal" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFE082"/>
        <stop offset="50%" stop-color="#E67E22"/>
        <stop offset="100%" stop-color="#D35400"/>
      </linearGradient>
      <radialGradient id="flameGlow" cx="50%" cy="20%" r="60%">
        <stop offset="0%" stop-color="#FFCC80" stop-opacity="0.5"/>
        <stop offset="100%" stop-color="#FF8A65" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="flameGloss" cx="35%" cy="35%" r="70%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.7"/>
        <stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.1"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <!-- Glow trasero -->
    <ellipse cx="24" cy="22" rx="14" ry="18" fill="url(#flameGlow)"/>
    <!-- Llama exterior (esmalte) -->
    <path d="M24 40 C16 32 12 20 16 12 C20 4 24 2 24 2 C24 2 28 4 32 12 C36 20 32 32 24 40 Z" fill="url(#flameEnamel)" stroke="url(#flameMetal)" stroke-width="1.5"/>
    <!-- Llama interior (más clara) -->
    <path d="M24 36 C20 30 18 20 20 14 C22 8 24 6 24 6 C24 6 26 8 28 14 C30 20 28 30 24 36 Z" fill="url(#flameEnamel)" opacity="0.8"/>
    <!-- Núcleo blanco-amarillo -->
    <path d="M24 32 C22 28 21 22 22 18 C23 14 24 12 24 12 C24 12 25 14 26 18 C27 22 26 28 24 32 Z" fill="#FFF8E1"/>
    <ellipse cx="24" cy="20" rx="5" ry="7" fill="url(#flameGloss)"/>
  </svg>`,

  // 3 años — Pilar de la Comunidad: columna azul marmórea con capitel dorado
  pillar: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="pillarEnamel" x1="0%" y1="100%" x2="0%" y2="0%">
        <stop offset="0%" stop-color="#64B5F6"/>
        <stop offset="50%" stop-color="#42A5F5"/>
        <stop offset="100%" stop-color="#1E88E5"/>
      </linearGradient>
      <linearGradient id="pillarMetal" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFF9C4"/>
        <stop offset="50%" stop-color="#F5C518"/>
        <stop offset="100%" stop-color="#C4703A"/>
      </linearGradient>
      <linearGradient id="capitalEnamel" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFF59D"/>
        <stop offset="100%" stop-color="#F5C518"/>
      </linearGradient>
      <radialGradient id="pillarGloss" cx="25%" cy="30%" r="80%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.5"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <!-- Base (metal dorado) -->
    <rect x="10" y="36" width="28" height="6" rx="2" fill="url(#pillarMetal)" stroke="url(#pillarMetal)" stroke-width="1"/>
    <!-- Columna (esmalte azul) -->
    <rect x="15" y="12" width="18" height="26" rx="2" fill="url(#pillarEnamel)" stroke="url(#pillarMetal)" stroke-width="1.5"/>
    <!-- Caneluras (líneas metálicas sutiles) -->
    <g stroke="url(#pillarMetal)" stroke-width="0.8" opacity="0.6">
      <line x1="20" y1="16" x2="20" y2="36"/>
      <line x1="28" y1="16" x2="28" y2="36"/>
    </g>
    <!-- Capitel (esmalte dorado) -->
    <rect x="11" y="6" width="26" height="8" rx="1.5" fill="url(#capitalEnamel)" stroke="url(#pillarMetal)" stroke-width="1.5"/>
    <!-- Highlight en capitel -->
    <rect x="13" y="7" width="22" height="3" rx="1" fill="url(#pillarGloss)"/>
    <!-- Cruz sutil en capitel (metal) -->
    <g stroke="url(#pillarMetal)" stroke-width="1.5" stroke-linecap="round" opacity="0.8">
      <line x1="24" y1="8" x2="24" y2="12"/>
      <line x1="21" y1="10" x2="27" y2="10"/>
    </g>
    <!-- Gloss en columna -->
    <rect x="16" y="14" width="6" height="22" rx="1" fill="url(#pillarGloss)"/>
  </svg>`,

  // 4 años — Guía de Luz: bastón de pastor con luz radiante
  guide: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="staffEnamel" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#F8BBD0"/>
        <stop offset="50%" stop-color="#F48FB1"/>
        <stop offset="100%" stop-color="#EC407A"/>
      </linearGradient>
      <linearGradient id="staffMetal" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFF9C4"/>
        <stop offset="50%" stop-color="#F5C518"/>
        <stop offset="100%" stop-color="#C4703A"/>
      </linearGradient>
      <radialGradient id="lightGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#FFF9C4" stop-opacity="0.6"/>
        <stop offset="50%" stop-color="#F5C518" stop-opacity="0.2"/>
        <stop offset="100%" stop-color="#F5C518" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="lightCore" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.9"/>
        <stop offset="50%" stop-color="#FFF9C4" stop-opacity="0.5"/>
        <stop offset="100%" stop-color="#F5C518" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="staffGloss" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.5"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <!-- Bastón (esmalte rosa) -->
    <path d="M34 40 L28 12 C26 6 22 6 20 12 L14 40" stroke="url(#staffEnamel)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path d="M20 12 C16 8 12 8 14 12" stroke="url(#staffEnamel)" stroke-width="4" stroke-linecap="round" fill="none"/>
    <!-- Contorno metálico del bastón -->
    <path d="M34 40 L28 12 C26 6 22 6 20 12 L14 40" stroke="url(#staffMetal)" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity="0.6"/>
    <!-- Luz en la punta (glow) -->
    <circle cx="27" cy="10" r="10" fill="url(#lightGlow)"/>
    <circle cx="27" cy="10" r="6" fill="url(#lightCore)"/>
    <circle cx="27" cy="10" r="3" fill="#FFFFFF"/>
    <!-- Rayos de luz -->
    <g stroke="#F5C518" stroke-width="2" stroke-linecap="round" opacity="0.8">
      <line x1="27" y1="2" x2="27" y2="0"/>
      <line x1="32" y1="7" x2="36" y2="4"/>
      <line x1="32" y1="13" x2="36" y2="16"/>
      <line x1="22" y1="7" x2="18" y2="4"/>
      <line x1="22" y1="13" x2="18" y2="16"/>
      <line x1="34" y1="10" x2="38" y2="10"/>
      <line x1="20" y1="10" x2="16" y2="10"/>
    </g>
    <!-- Gloss en bastón -->
    <path d="M30 38 L26 16 C25 12 21 12 19 16 L16 38" stroke="url(#staffGloss)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity="0.4"/>
  </svg>`,

  // 5 años — Guardián del Carisma: escudo dorado con cruz y corona
  guardian: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="shieldEnamel" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#FFF59D"/>
        <stop offset="50%" stop-color="#F5C518"/>
        <stop offset="100%" stop-color="#E09A2E"/>
      </linearGradient>
      <linearGradient id="shieldMetal" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFF9C4"/>
        <stop offset="50%" stop-color="#F5C518"/>
        <stop offset="100%" stop-color="#C4703A"/>
      </linearGradient>
      <linearGradient id="crossEnamel" x1="0%" y1="100%" x2="0%" y2="0%">
        <stop offset="0%" stop-color="#E09A2E"/>
        <stop offset="100%" stop-color="#C4703A"/>
      </linearGradient>
      <radialGradient id="shieldGloss" cx="30%" cy="30%" r="80%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.6"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <!-- Escudo (esmalte dorado) -->
    <path d="M24 6 L42 14 V34 C42 40 24 44 24 44 C24 44 6 40 6 34 V14 L24 6 Z" fill="url(#shieldEnamel)" stroke="url(#shieldMetal)" stroke-width="2"/>
    <!-- Cruz (esmalte naranja oscuro) -->
    <g stroke="url(#crossEnamel)" stroke-width="2.5" stroke-linecap="round">
      <line x1="24" y1="14" x2="24" y2="36"/>
      <line x1="14" y1="24" x2="34" y2="24"/>
    </g>
    <!-- Corona (metal dorado) -->
    <path d="M16 10 L20 4 L24 10 L28 4 L32 10" stroke="url(#shieldMetal)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <circle cx="20" cy="4" r="2" fill="url(#shieldMetal)"/>
    <circle cx="28" cy="4" r="2" fill="url(#shieldMetal)"/>
    <circle cx="24" cy="10" r="2" fill="url(#shieldMetal)"/>
    <!-- Gloss en escudo -->
    <path d="M24 10 L38 18 V30 C38 35 24 38 24 38 C24 38 10 35 10 30 V18 L24 10 Z" fill="url(#shieldGloss)" opacity="0.4"/>
  </svg>`,

  // 6+ años — Leyenda Viva: silueta con aureola y estrellas
  legend: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="legendEnamel" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#D7CCC8"/>
        <stop offset="50%" stop-color="#A1887F"/>
        <stop offset="100%" stop-color="#8D6E63"/>
      </linearGradient>
      <linearGradient id="legendMetal" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFF9C4"/>
        <stop offset="50%" stop-color="#F5C518"/>
        <stop offset="100%" stop-color="#C4703A"/>
      </linearGradient>
      <radialGradient id="haloGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#FFF9C4" stop-opacity="0.4"/>
        <stop offset="50%" stop-color="#F5C518" stop-opacity="0.1"/>
        <stop offset="100%" stop-color="#F5C518" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="legendGloss" cx="30%" cy="30%" r="70%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.5"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <!-- Aureola (glow dorado) -->
    <circle cx="24" cy="20" r="16" fill="url(#haloGlow)"/>
    <circle cx="24" cy="20" r="12" stroke="url(#legendMetal)" stroke-width="1.5" stroke-dasharray="5 3" fill="none" opacity="0.6"/>
    <!-- Silueta persona (esmalte marrón cálido) -->
    <circle cx="24" cy="16" r="6" fill="url(#legendEnamel)" stroke="url(#legendMetal)" stroke-width="1.5"/>
    <path d="M18 38 C18 30 22 28 24 28 C26 28 30 30 30 38" stroke="url(#legendEnamel)" stroke-width="3.5" stroke-linecap="round" fill="none"/>
    <!-- Gloss en cabeza -->
    <ellipse cx="22" cy="14" rx="2" ry="1.5" fill="url(#legendGloss)"/>
    <!-- Estrellas alrededor (metal dorado) -->
    <g fill="url(#legendMetal)">
      <polygon points="24,2 25.5,7 31,7 26.5,10 27.5,16 24,12 20.5,16 21.5,10 17,7 22.5,7"/>
      <polygon points="6,20 7,23 10,23 7.5,25 8,29 6,27 4,29 4.5,25 2,23 5,23" transform="scale(0.7) translate(8,8)"/>
      <polygon points="42,20 43,23 46,23 43.5,25 44,29 42,27 40,29 40.5,25 38,23 41,23" transform="scale(0.7) translate(40,8)"/>
    </g>
  </svg>`
};
