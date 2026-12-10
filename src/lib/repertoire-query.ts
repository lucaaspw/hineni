import type { PrismaClient } from "@prisma/client";
import { getMonthNewWeekStart } from "@/lib/repertoire";
import { getSundaysInMonth, getWeekStart } from "@/lib/utils";

export const repertoireMusicSelect = {
  id: true,
  title: true,
  artist: true,
  lyrics: true,
  chords: true,
  externalLink: true,
  isNewOfWeek: true,
  tags: true,
} as const;

export const repertoireItemSelect = {
  id: true,
  position: true,
  isManual: true,
  weekStart: true,
  music: { select: repertoireMusicSelect },
} as const;

export type RepertoireItemRecord = {
  id: string;
  position: number;
  isManual: boolean;
  weekStart: Date;
  music: {
    id: string;
    title: string;
    artist: string | null;
    lyrics: string;
    chords: string | null;
    externalLink: string | null;
    isNewOfWeek: boolean;
    tags: string[];
  };
};

export interface RepertoireWeekView {
  weekNumber: number;
  sunday: string;
  weekStart: string;
  items: RepertoireItemRecord[];
}

export interface RepertoireMonthView {
  monthNew: RepertoireItemRecord[];
  weeks: RepertoireWeekView[];
}

export interface RepertoirePublicView {
  monthNew: RepertoireItemRecord[];
  currentWeek: RepertoireItemRecord[];
}

export function normalizePublicRepertoireView(data: unknown): RepertoirePublicView {
  if (Array.isArray(data)) {
    return { monthNew: [], currentWeek: data };
  }

  if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    return {
      monthNew: Array.isArray(obj.monthNew) ? obj.monthNew : [],
      currentWeek: Array.isArray(obj.currentWeek) ? obj.currentWeek : [],
    };
  }

  return { monthNew: [], currentWeek: [] };
}

export function normalizeMonthRepertoireView(data: unknown): RepertoireMonthView {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { monthNew: [], weeks: [] };
  }

  const obj = data as Record<string, unknown>;

  return {
    monthNew: Array.isArray(obj.monthNew) ? obj.monthNew : [],
    weeks: Array.isArray(obj.weeks)
      ? obj.weeks.map((week, index) => {
          const w = week as Record<string, unknown>;
          return {
            weekNumber: typeof w.weekNumber === "number" ? w.weekNumber : index + 1,
            sunday: typeof w.sunday === "string" ? w.sunday : "",
            weekStart: typeof w.weekStart === "string" ? w.weekStart : "",
            items: Array.isArray(w.items) ? w.items : [],
          };
        })
      : [],
  };
}

export async function fetchMonthRepertoireView(
  prisma: PrismaClient,
  referenceDate: Date = new Date()
): Promise<RepertoireMonthView> {
  const monthNewWeekStart = getMonthNewWeekStart(referenceDate);
  const sundays = getSundaysInMonth(referenceDate);
  const weekStarts = sundays.map((sunday) => getWeekStart(sunday));

  // Uma query para a semana das novas + todas as semanas do mês.
  // Antes era uma query por domingo (5 idas ao banco, ~500ms cada em
  // conexão fria), o que dominava o tempo de abertura do admin.
  const allWeekStarts = [monthNewWeekStart, ...weekStarts];

  const rows = await prisma.weeklyRepertoire.findMany({
    where: { weekStart: { in: allWeekStarts } },
    select: repertoireItemSelect,
    orderBy: [{ weekStart: "asc" }, { position: "asc" }],
  });

  const byWeekStart = new Map<number, RepertoireItemRecord[]>();
  for (const row of rows) {
    const key = row.weekStart.getTime();
    const list = byWeekStart.get(key);
    if (list) list.push(row as RepertoireItemRecord);
    else byWeekStart.set(key, [row as RepertoireItemRecord]);
  }

  const monthNew = byWeekStart.get(monthNewWeekStart.getTime()) ?? [];

  const weeks: RepertoireWeekView[] = sundays.map((sunday, index) => {
    const weekStart = weekStarts[index];
    return {
      weekNumber: index + 1,
      sunday: sunday.toISOString().split("T")[0],
      weekStart: weekStart.toISOString(),
      items: byWeekStart.get(weekStart.getTime()) ?? [],
    };
  });

  return { monthNew, weeks };
}

export async function fetchPublicRepertoireView(
  prisma: PrismaClient,
  referenceDate: Date = new Date()
): Promise<RepertoirePublicView> {
  const monthNewWeekStart = getMonthNewWeekStart(referenceDate);
  const weekStart = getWeekStart(referenceDate);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 7);

  const [monthNew, currentWeek] = await Promise.all([
    prisma.weeklyRepertoire.findMany({
      where: { weekStart: monthNewWeekStart },
      select: repertoireItemSelect,
      orderBy: { position: "asc" },
    }),
    prisma.weeklyRepertoire.findMany({
      where: {
        weekStart: {
          gte: weekStart,
          lt: weekEnd,
        },
      },
      select: repertoireItemSelect,
      orderBy: { position: "asc" },
    }),
  ]);

  return { monthNew, currentWeek };
}
