import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Safari-safe body scroll management
export function disableBodyScroll() {
  const scrollY = window.scrollY;
  document.body.style.position = "fixed";
  document.body.style.top = `-${scrollY}px`;
  document.body.style.width = "100%";
  document.body.classList.add("dialog-open");
  return scrollY;
}

export function enableBodyScroll(scrollY?: number) {
  document.body.style.position = "";
  document.body.style.top = "";
  document.body.style.width = "";
  document.body.classList.remove("dialog-open");
  if (scrollY !== undefined) {
    window.scrollTo(0, scrollY);
  }
}

/**
 * Fuso da igreja. A regra "semana começa segunda às 03h" é em horário de
 * Brasília, e não no fuso do servidor — na Vercel o processo roda em UTC, o
 * que fazia a virada cair à meia-noite de Brasília (3h mais cedo) e o
 * repertório "sumir" entre 00h e 03h de segunda.
 */
export const CHURCH_TIME_ZONE = "America/Sao_Paulo";

/** Offset (em ms) de um fuso para um dado instante. */
function timeZoneOffsetMs(timeZone: string, date: Date): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const parts = dtf.formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);

  const asUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour") % 24,
    get("minute"),
    get("second")
  );

  return asUtc - date.getTime();
}

/** Partes da data no fuso da igreja. */
export function getChurchDateParts(date: Date = new Date()): {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  weekday: number; // 0 = domingo
} {
  const shifted = new Date(date.getTime() + timeZoneOffsetMs(CHURCH_TIME_ZONE, date));
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    weekday: shifted.getUTCDay(),
  };
}

/**
 * Converte uma data/hora do fuso da igreja para um Date (instante absoluto).
 * `month` é 1-12.
 */
export function fromChurchTime(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0
): Date {
  const guess = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  const offset = timeZoneOffsetMs(CHURCH_TIME_ZONE, new Date(guess));
  return new Date(guess - offset);
}

/**
 * Início da semana: segunda-feira às 03h no fuso da igreja.
 * A semana vai da segunda 03h até a próxima segunda 03h.
 */
export function getWeekStart(date: Date = new Date()): Date {
  const { year, month, day, hour, weekday } = getChurchDateParts(date);

  // Dia civil (no fuso da igreja) do início desta semana.
  let daysBack = weekday === 0 ? 6 : weekday - 1;
  // Segunda antes das 03h ainda pertence à semana anterior.
  if (weekday === 1 && hour < 3) daysBack = 7;

  // Normaliza voltando `daysBack` dias no calendário da igreja.
  const base = new Date(Date.UTC(year, month - 1, day));
  base.setUTCDate(base.getUTCDate() - daysBack);

  return fromChurchTime(
    base.getUTCFullYear(),
    base.getUTCMonth() + 1,
    base.getUTCDate(),
    3,
    0
  );
}

/**
 * Fim da semana: a próxima segunda-feira às 03h (fuso da igreja).
 */
export function getWeekEnd(date: Date = new Date()): Date {
  const start = getWeekStart(date);
  const { year, month, day } = getChurchDateParts(start);
  const base = new Date(Date.UTC(year, month - 1, day));
  base.setUTCDate(base.getUTCDate() + 7);
  return fromChurchTime(
    base.getUTCFullYear(),
    base.getUTCMonth() + 1,
    base.getUTCDate(),
    3,
    0
  );
}

/**
 * Início do mês civil (dia 1 às 00:00)
 */
export function getMonthStart(date: Date = new Date()): Date {
  const { year, month } = getChurchDateParts(date);
  return fromChurchTime(year, month, 1, 0, 0);
}

/**
 * Início do próximo mês (fim exclusivo do mês atual)
 */
export function getMonthEnd(date: Date = new Date()): Date {
  const { year, month } = getChurchDateParts(date);
  const next = month === 12 ? { y: year + 1, m: 1 } : { y: year, m: month + 1 };
  return fromChurchTime(next.y, next.m, 1, 0, 0);
}

/**
 * Gera todas as combinações possíveis de k elementos de um array
 */
function combinations<T>(arr: T[], k: number): T[][] {
  if (k === 0) return [[]];
  if (k > arr.length) return [];

  const result: T[][] = [];

  for (let i = 0; i <= arr.length - k; i++) {
    const head = arr[i];
    const tailCombinations = combinations(arr.slice(i + 1), k - 1);
    for (const tail of tailCombinations) {
      result.push([head, ...tail]);
    }
  }

  return result;
}

/**
 * Retorna todos os domingos de um mês civil
 */
export function getSundaysInMonth(date: Date = new Date()): Date[] {
  const { year, month } = getChurchDateParts(date);
  const sundays: Date[] = [];

  // Meio-dia do dia 1 no fuso da igreja: evita qualquer ambiguidade de
  // virada de dia ao somar 7 dias.
  const cursor = fromChurchTime(year, month, 1, 12, 0);

  while (getChurchDateParts(cursor).weekday !== 0) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  while (getChurchDateParts(cursor).month === month) {
    sundays.push(new Date(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 7);
  }

  return sundays;
}

/**
 * Gera todos os domingos de um ano
 */
export function getAllSundaysOfYear(year: number): Date[] {
  const sundays: Date[] = [];
  const cursor = fromChurchTime(year, 1, 1, 12, 0);

  while (getChurchDateParts(cursor).weekday !== 0) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  while (getChurchDateParts(cursor).year === year) {
    const { year: y, month: m, day } = getChurchDateParts(cursor);
    sundays.push(fromChurchTime(y, m, day, 0, 0));
    cursor.setUTCDate(cursor.getUTCDate() + 7);
  }

  return sundays;
}

/**
 * Trunca um título se exceder o limite de caracteres
 * @param title - Título a ser truncado
 * @param maxLength - Tamanho máximo (padrão: 15)
 * @returns Título truncado com "..." se necessário
 */
export function truncateTitle(title: string, maxLength: number = 15): string {
  if (!title) return "";
  if (title.length <= maxLength) return title;
  return title.substring(0, maxLength) + "...";
}

/**
 * Gera escalas rotacionadas para todos os domingos do ano
 * Evita repetições seguidas de combinações
 */
export function generateRotatedScales(
  femaleVoices: string[],
  fixedMember: string,
  sundays: Date[]
): Array<{ date: Date; members: string[] }> {
  // Gerar todas as combinações possíveis de 3 vozes femininas
  const allCombinations = combinations(femaleVoices, 3);

  // Normalizar combinações (ordenar para comparação)
  const normalizedCombinations = allCombinations.map((combo) =>
    [...combo].sort()
  );

  // Se não há combinações suficientes, repetir até ter o suficiente
  const neededCombinations = sundays.length;
  const repeatedCombinations: string[][] = [];

  // Repetir combinações até ter o suficiente
  let comboIndex = 0;
  while (repeatedCombinations.length < neededCombinations) {
    repeatedCombinations.push([
      ...normalizedCombinations[comboIndex % normalizedCombinations.length],
    ]);
    comboIndex++;
  }

  // Embaralhar as combinações para evitar padrões previsíveis
  const shuffled = [...repeatedCombinations].sort(() => Math.random() - 0.5);

  // Aplicar algoritmo para evitar repetições seguidas
  const finalCombinations: string[][] = [];
  const usedRecently: Set<string> = new Set();
  const recentWindow = 4; // Evitar repetir nas últimas 4 semanas

  for (let i = 0; i < neededCombinations; i++) {
    let selected: string[] | null = null;
    let attempts = 0;
    const maxAttempts = shuffled.length * 2;

    // Tentar encontrar uma combinação que não foi usada recentemente
    for (let j = 0; j < shuffled.length && attempts < maxAttempts; j++) {
      const candidate = shuffled[(i + j) % shuffled.length];
      const candidateKey = candidate.join(",");

      if (!usedRecently.has(candidateKey)) {
        selected = [...candidate];
        break;
      }
      attempts++;
    }

    // Se não encontrou, usar a primeira disponível (menos recente)
    if (!selected) {
      selected = [...shuffled[i % shuffled.length]];
    }

    const selectedKey = selected.join(",");

    // Adicionar à lista de usadas recentemente
    usedRecently.add(selectedKey);

    // Manter apenas as últimas 'recentWindow' combinações
    if (usedRecently.size > recentWindow) {
      // Remover a mais antiga (primeira da lista de finalCombinations)
      if (finalCombinations.length >= recentWindow) {
        const oldestKey =
          finalCombinations[finalCombinations.length - recentWindow].join(",");
        usedRecently.delete(oldestKey);
      }
    }

    finalCombinations.push(selected);
  }

  // Criar escalas com Lucas sempre incluído
  return sundays.map((date, index) => {
    // Garantir que temos uma combinação válida
    if (!finalCombinations[index] || finalCombinations[index].length === 0) {
      throw new Error(`Combinação inválida no índice ${index}`);
    }

    // Ordenar membros: Lucas primeiro, depois os outros alfabeticamente
    const otherMembers = [...finalCombinations[index]].sort();
    return {
      date: new Date(date), // Garantir que é um objeto Date válido
      members: [fixedMember, ...otherMembers],
    };
  });
}
