import type { PrismaClient } from "@prisma/client";
import {
  BASE_MUSICS_COUNT,
  getMonthNewWeekStart,
  NEW_MUSICS_PER_MONTH,
  REPERTOIRE_SIZE,
} from "@/lib/repertoire";
import { isNewCatalogMusic, NEW_MUSIC_TAG } from "@/lib/music-tags";
import {
  getMonthEnd,
  getMonthStart,
  getSundaysInMonth,
  getWeekStart,
} from "@/lib/utils";

export interface MusicPick {
  id: string;
  title: string;
}

export interface GeneratedRepertoireMusics {
  newMusics: MusicPick[];
  baseMusics: MusicPick[];
}

export interface MonthlyRepertoireResult {
  entries: Array<{
    musicId: string;
    position: number;
    isManual: boolean;
    weekStart: Date;
  }>;
  sundaysCount: number;
  newMusics: MusicPick[];
  weeks: Array<{
    weekNumber: number;
    sunday: Date;
    weekStart: Date;
    baseMusics: MusicPick[];
  }>;
}

function uniqueById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

export async function selectRepertoireMusics(
  prisma: PrismaClient,
  referenceDate: Date = new Date()
): Promise<GeneratedRepertoireMusics> {
  const monthStart = getMonthStart(referenceDate);
  const monthEnd = getMonthEnd(referenceDate);

  const newMusics = await selectMonthlyNewMusics(
    prisma,
    monthStart,
    monthEnd,
    referenceDate
  );
  const newMusicIds = newMusics.map((m) => m.id);
  const baseMusics = await selectBaseMusicsForWeek(
    prisma,
    newMusicIds,
    new Set<string>(),
    BASE_MUSICS_COUNT
  );

  return { newMusics, baseMusics };
}

/**
 * Escolhe as 2 músicas novas do mês, em rotação.
 *
 * Antes, a query era sempre `orderBy createdAt asc, take 2`: as MESMAS duas
 * músicas novas apareciam todo mês, para sempre. Agora olhamos o que já foi
 * usado como "nova do mês" nos meses anteriores e preferimos as menos usadas.
 * O mês atual é ignorado no histórico, então regerar o mesmo mês dá o mesmo
 * resultado (idempotente).
 */
async function selectMonthlyNewMusics(
  prisma: PrismaClient,
  monthStart: Date,
  monthEnd: Date,
  referenceDate: Date = new Date()
): Promise<MusicPick[]> {
  const monthNewWeekStart = getMonthNewWeekStart(referenceDate);

  const monthNewEntries = await prisma.weeklyRepertoire.findMany({
    where: { weekStart: monthNewWeekStart },
    include: {
      music: { select: { id: true, title: true, tags: true } },
    },
    orderBy: { position: "asc" },
  });

  const alreadyUsed = uniqueById(
    monthNewEntries.map((item) => ({
      id: item.music.id,
      title: item.music.title,
    }))
  );

  if (alreadyUsed.length >= NEW_MUSICS_PER_MONTH) {
    return alreadyUsed.slice(0, NEW_MUSICS_PER_MONTH);
  }

  // Histórico: "novas do mês" de meses anteriores (24 meses para trás).
  const historyStart = new Date(
    monthNewWeekStart.getFullYear() - 2,
    monthNewWeekStart.getMonth(),
    1,
    0,
    0,
    0,
    0
  );

  const previousMonthNewEntries = await prisma.weeklyRepertoire.findMany({
    where: {
      weekStart: { gte: historyStart, lt: monthNewWeekStart },
      music: { tags: { has: NEW_MUSIC_TAG } },
    },
    select: { musicId: true },
  });

  const usage = new Map<string, number>();
  for (const entry of previousMonthNewEntries) {
    usage.set(entry.musicId, (usage.get(entry.musicId) ?? 0) + 1);
  }

  const pool = await prisma.music.findMany({
    where: { tags: { has: NEW_MUSIC_TAG } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { id: true, title: true },
  });

  const excludeIds = new Set(alreadyUsed.map((m) => m.id));
  const needed = NEW_MUSICS_PER_MONTH - alreadyUsed.length;

  const candidates = pool
    .filter((m) => !excludeIds.has(m.id))
    .map((m, index) => ({ ...m, index, uses: usage.get(m.id) ?? 0 }))
    .sort((a, b) => a.uses - b.uses || a.index - b.index)
    .slice(0, needed)
    .map((m) => ({ id: m.id, title: m.title }));

  return [...alreadyUsed, ...candidates];
}

async function getUsedBaseIdsThisMonth(
  prisma: PrismaClient,
  referenceDate: Date
): Promise<Set<string>> {
  const sundays = getSundaysInMonth(referenceDate);
  const weekStarts = sundays.map((s) => getWeekStart(s));

  if (weekStarts.length === 0) return new Set();

  const repertoireThisMonth = await prisma.weeklyRepertoire.findMany({
    where: { weekStart: { in: weekStarts } },
    include: {
      music: { select: { id: true, tags: true } },
    },
  });

  return new Set(
    repertoireThisMonth
      .filter((item) => !isNewCatalogMusic(item.music.tags))
      .map((item) => item.music.id)
  );
}

/**
 * Escolhe as músicas da base para todas as semanas de uma vez.
 *
 * Busca o catálogo da base UMA vez e distribui em memória, em vez de executar
 * uma query por semana (o que fazia o cron demorar e estourar o timeout de 30s
 * da Vercel em meses com 5 domingos).
 */
export async function selectBaseMusicsForWeeks(
  prisma: PrismaClient,
  excludeIds: string[],
  usedBaseIdsThisMonth: Set<string>,
  weeksCount: number,
  count: number
): Promise<MusicPick[][]> {
  const totalNeeded = weeksCount * count;

  // Um único SELECT com os campos mínimos.
  const catalog = await prisma.music.findMany({
    where: { NOT: { tags: { has: NEW_MUSIC_TAG } } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: totalNeeded * 4 + 50, // margem para o caso de já ter usado parte no mês
    select: { id: true, title: true },
  });

  const exclude = new Set(excludeIds);
  const unusedThisMonth = catalog.filter(
    (m) => !exclude.has(m.id) && !usedBaseIdsThisMonth.has(m.id)
  );
  const fallback = catalog.filter((m) => !exclude.has(m.id));

  const weeks: MusicPick[][] = [];
  const picked = new Set<string>();

  const nextPick = (pool: MusicPick[]): MusicPick | undefined =>
    pool.find((m) => !picked.has(m.id));

  for (let i = 0; i < weeksCount; i++) {
    const week: MusicPick[] = [];

    while (week.length < count) {
      let candidate = nextPick(unusedThisMonth);

      // Se o pool "não usado no mês" acabou, libera geral (menos os das novas).
      if (!candidate) candidate = nextPick(fallback);

      if (!candidate) break;

      picked.add(candidate.id);
      week.push({ id: candidate.id, title: candidate.title });
    }

    weeks.push(week);
  }

  return weeks;
}

async function selectBaseMusicsForWeek(
  prisma: PrismaClient,
  excludeIds: string[],
  usedBaseIdsThisMonth: Set<string>,
  count: number
): Promise<MusicPick[]> {
  const [week] = await selectBaseMusicsForWeeks(
    prisma,
    excludeIds,
    usedBaseIdsThisMonth,
    1,
    count
  );
  return week ?? [];
}

function buildMonthNewEntries(
  newMusics: MusicPick[],
  monthNewWeekStart: Date
): MonthlyRepertoireResult["entries"] {
  return newMusics.map((music, index) => ({
    musicId: music.id,
    position: index + 1,
    isManual: false,
    weekStart: monthNewWeekStart,
  }));
}

function buildWeekBaseEntries(
  baseMusics: MusicPick[],
  weekStart: Date
): MonthlyRepertoireResult["entries"] {
  return baseMusics.map((music, index) => ({
    musicId: music.id,
    position: index + 1,
    isManual: false,
    weekStart,
  }));
}

export function buildRepertoireEntries(
  musics: GeneratedRepertoireMusics,
  weekStart: Date
): Array<{
  musicId: string;
  position: number;
  isManual: boolean;
  weekStart: Date;
}> {
  return buildWeekBaseEntries(musics.baseMusics, weekStart);
}

export function validateRepertoireSelection(musics: GeneratedRepertoireMusics): {
  ok: boolean;
  message?: string;
  available: number;
} {
  const total = musics.newMusics.length + musics.baseMusics.length;

  if (musics.newMusics.length < NEW_MUSICS_PER_MONTH) {
    return {
      ok: false,
      message: `Não há músicas novas suficientes. Necessário: ${NEW_MUSICS_PER_MONTH}, disponível: ${musics.newMusics.length}`,
      available: total,
    };
  }

  if (musics.baseMusics.length < REPERTOIRE_SIZE) {
    return {
      ok: false,
      message: `Não há músicas da base suficientes para a semana. Necessário: ${REPERTOIRE_SIZE}, disponível: ${musics.baseMusics.length}`,
      available: total,
    };
  }

  return { ok: true, available: total };
}

export async function buildMonthlyRepertoirePlan(
  prisma: PrismaClient,
  referenceDate: Date = new Date()
): Promise<MonthlyRepertoireResult> {
  const monthNewWeekStart = getMonthNewWeekStart(referenceDate);
  const monthEnd = getMonthEnd(referenceDate);
  const sundays = getSundaysInMonth(referenceDate);

  if (sundays.length === 0) {
    throw new Error("Não há domingos no mês de referência");
  }

  const newMusics = await selectMonthlyNewMusics(
    prisma,
    getMonthStart(referenceDate),
    monthEnd,
    referenceDate
  );

  if (newMusics.length < NEW_MUSICS_PER_MONTH) {
    throw new Error(
      `Não há músicas novas suficientes. Necessário: ${NEW_MUSICS_PER_MONTH}, disponível: ${newMusics.length}`
    );
  }

  const newMusicIds = newMusics.map((m) => m.id);
  const usedBaseIds = await getUsedBaseIdsThisMonth(prisma, referenceDate);

  const baseByWeek = await selectBaseMusicsForWeeks(
    prisma,
    newMusicIds,
    usedBaseIds,
    sundays.length,
    BASE_MUSICS_COUNT
  );

  const weeks: MonthlyRepertoireResult["weeks"] = [];
  const entries: MonthlyRepertoireResult["entries"] = [
    ...buildMonthNewEntries(newMusics, monthNewWeekStart),
  ];

  for (let i = 0; i < sundays.length; i++) {
    const sunday = sundays[i];
    const baseMusics = baseByWeek[i] ?? [];

    if (baseMusics.length < BASE_MUSICS_COUNT) {
      throw new Error(
        `Não há músicas da base suficientes para ${sundays.length} semana(s). Faltam ${
          BASE_MUSICS_COUNT - baseMusics.length
        } na semana ${i + 1}`
      );
    }

    const weekStart = getWeekStart(sunday);
    weeks.push({
      weekNumber: i + 1,
      weekStart,
      sunday,
      baseMusics,
    });
    entries.push(...buildWeekBaseEntries(baseMusics, weekStart));
  }

  return {
    entries,
    sundaysCount: sundays.length,
    newMusics,
    weeks,
  };
}

export async function clearMonthlyRepertoire(
  prisma: PrismaClient,
  referenceDate: Date = new Date()
): Promise<void> {
  const monthNewWeekStart = getMonthNewWeekStart(referenceDate);
  const sundays = getSundaysInMonth(referenceDate);
  const weekStarts = [
    monthNewWeekStart,
    ...sundays.map((s) => getWeekStart(s)),
  ];
  const uniqueWeekStarts = [
    ...new Map(weekStarts.map((d) => [d.getTime(), d])).values(),
  ];

  await prisma.weeklyRepertoire.deleteMany({
    where: { weekStart: { in: uniqueWeekStarts } },
  });
}

/**
 * Gera o repertório do mês.
 *
 * `preserveManual` (padrão) mantém as músicas que o admin adicionou à mão:
 * antes, gerar apagava o mês inteiro e o trabalho manual se perdia.
 * O plano é calculado ANTES de apagar, então uma falha no meio não deixa o
 * mês vazio.
 */

/** Evita duas gerações simultâneas na mesma instância do servidor. */
let generationInFlight: Promise<unknown> | null = null;

export async function generateMonthlyRepertoire(
  prisma: PrismaClient,
  referenceDate: Date = new Date(),
  options: { preserveManual?: boolean } = {}
): Promise<MonthlyRepertoireResult> {
  // Serializa as chamadas: se já há uma geração rodando, espera ela terminar
  // e recalcula, em vez de correr junto e colidir.
  if (generationInFlight) {
    try {
      await generationInFlight;
    } catch {
      // falha da anterior não impede esta
    }
  }

  const run = doGenerateMonthlyRepertoire(prisma, referenceDate, options);
  generationInFlight = run.finally(() => {
    if (generationInFlight === run) generationInFlight = null;
  });

  return run;
}

async function doGenerateMonthlyRepertoire(
  prisma: PrismaClient,
  referenceDate: Date,
  options: { preserveManual?: boolean }
): Promise<MonthlyRepertoireResult> {
  const { preserveManual = true } = options;

  const plan = await buildMonthlyRepertoirePlan(prisma, referenceDate);

  await prisma.$transaction(
    async (tx) => {
      const monthNewWeekStart = getMonthNewWeekStart(referenceDate);
      const sundays = getSundaysInMonth(referenceDate);
      const weekStarts = [
        monthNewWeekStart,
        ...sundays.map((s) => getWeekStart(s)),
      ];
      const uniqueWeekStarts = [
        ...new Map(weekStarts.map((d) => [d.getTime(), d])).values(),
      ];

      await tx.weeklyRepertoire.deleteMany({
        where: {
          weekStart: { in: uniqueWeekStarts },
          ...(preserveManual ? { isManual: false } : {}),
        },
      });

      // Um item manual já ocupa a posição: não podemos colidir com ele.
      const remaining = await tx.weeklyRepertoire.findMany({
        where: { weekStart: { in: uniqueWeekStarts } },
        select: { weekStart: true, position: true },
      });

      const taken = new Set(
        remaining.map((item) => `${item.weekStart.getTime()}|${item.position}`)
      );

      const toInsert = plan.entries.filter(
        (entry) => !taken.has(`${entry.weekStart.getTime()}|${entry.position}`)
      );

      if (toInsert.length > 0) {
        // skipDuplicates: se outra requisição gravou a mesma posição no meio
        // do caminho, ignoramos em vez de estourar. Antes, um duplo clique no
        // botão "Gerar" (ou cron + geração manual ao mesmo tempo) devolvia
        // "Unique constraint failed" e deixava o mês pela metade.
        await tx.weeklyRepertoire.createMany({
          data: toInsert,
          skipDuplicates: true,
        });
      }
    },
    { timeout: 25000 }
  );

  return plan;
}
