import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * Detalhe de uma música (letra + cifra).
 *
 * A listagem da biblioteca carrega só os metadados; o corpo da música vem
 * por aqui quando o usuário abre o card. Isso mantém a primeira pintura
 * rápida mesmo com centenas de músicas no catálogo.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const music = await prisma.music.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        title: true,
        artist: true,
        lyrics: true,
        chords: true,
        externalLink: true,
        isNewOfWeek: true,
        tags: true,
      },
    });

    if (!music) {
      return NextResponse.json(
        { message: "Música não encontrada" },
        { status: 404 }
      );
    }

    return NextResponse.json(music, {
      headers: {
        "Cache-Control": "public, max-age=600, s-maxage=1200",
      },
    });
  } catch (error) {
    console.error("Erro ao buscar música:", error);
    return NextResponse.json(
      { message: "Erro interno do servidor" },
      { status: 500 }
    );
  }
}
