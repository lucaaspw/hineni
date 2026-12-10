import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * Busca de música já cadastrada, por artista e título.
 *
 * Antes o componente `music-search-dialog` chamava esta rota, que não existia
 * (404). A busca externa de letras nunca foi implementada; o que dá para fazer
 * com o que o app tem é procurar no próprio catálogo e devolver o link do
 * YouTube/Spotify cadastrado, para o admin reaproveitar em vez de digitar de
 * novo.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const artist = searchParams.get("artist")?.trim();
    const title = searchParams.get("title")?.trim();

    if (!title) {
      return NextResponse.json(
        { message: "Informe ao menos o título da música" },
        { status: 400 }
      );
    }

    const found = await prisma.music.findFirst({
      where: {
        title: { equals: title, mode: "insensitive" },
        ...(artist ? { artist: { equals: artist, mode: "insensitive" } } : {}),
      },
      select: {
        id: true,
        title: true,
        artist: true,
        lyrics: true,
        chords: true,
        externalLink: true,
        tags: true,
      },
    });

    if (!found) {
      return NextResponse.json({
        found: false,
        message:
          "Música não encontrada no catálogo. Cadastre a letra e a cifra manualmente.",
      });
    }

    return NextResponse.json({
      found: true,
      data: found,
      source: "catalog",
    });
  } catch (error) {
    console.error("Erro na busca de música:", error);
    return NextResponse.json(
      { message: "Erro interno do servidor" },
      { status: 500 }
    );
  }
}
