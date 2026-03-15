-- CreateEnum
CREATE TYPE "Genero" AS ENUM ('acao', 'comedia', 'drama', 'ficcao', 'terror');

-- CreateEnum
CREATE TYPE "Classificacao" AS ENUM ('livre', '10', '12', '14', '16', '18');

-- CreateTable
CREATE TABLE "Filme" (
    "id" SERIAL NOT NULL,
    "titulo" VARCHAR(100) NOT NULL,
    "sinopse" TEXT NOT NULL,
    "genero" "Genero" NOT NULL,
    "classificacao" "Classificacao" NOT NULL,
    "duracao" INTEGER NOT NULL,
    "dataEstreia" TIMESTAMP(3) NOT NULL,
    "imagem" TEXT,

    CONSTRAINT "Filme_pkey" PRIMARY KEY ("id")
);
