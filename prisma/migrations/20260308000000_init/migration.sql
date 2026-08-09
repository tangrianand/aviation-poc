-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "vector";

-- CreateEnum
CREATE TYPE "EntityType" AS ENUM ('AIRLINE', 'ENGINE_MRO', 'MRO');

-- CreateEnum
CREATE TYPE "OutreachFit" AS ENUM ('HOT', 'WARM', 'COLD');

-- CreateEnum
CREATE TYPE "MessageRole" AS ENUM ('USER', 'ASSISTANT');

-- CreateTable
CREATE TABLE "Airline" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "continent" TEXT,
    "country" TEXT,
    "tier" TEXT,
    "fleetSize" INTEGER,
    "homeAirport" TEXT,
    "primaryMroName" TEXT,
    "mroLocation" TEXT,
    "primaryMroId" TEXT,
    "website" TEXT,
    "employees" TEXT,
    "capabilities" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "customers" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "aiSummary" TEXT,
    "strategicNotes" TEXT,
    "score" INTEGER NOT NULL DEFAULT 3,
    "scoreReason" TEXT,
    "sourceDataset" TEXT NOT NULL DEFAULT 'AMC Airlines.xlsx',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Airline_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EngineMro" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tier" TEXT,
    "outreachFit" "OutreachFit",
    "country" TEXT,
    "region" TEXT,
    "city" TEXT,
    "parentCompany" TEXT,
    "focusCategory" TEXT,
    "services" TEXT,
    "certifications" TEXT,
    "keyRationale" TEXT,
    "website" TEXT,
    "latestUpdate" TEXT,
    "engineTypes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "employees" TEXT,
    "capabilities" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "customers" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "aiSummary" TEXT,
    "strategicNotes" TEXT,
    "score" INTEGER NOT NULL DEFAULT 3,
    "scoreReason" TEXT,
    "sourceDataset" TEXT NOT NULL DEFAULT 'AMC EngineMRO.xlsx',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EngineMro_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Mro" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "city" TEXT,
    "country" TEXT,
    "region" TEXT,
    "employees" TEXT,
    "facilities" TEXT,
    "notableStat" TEXT,
    "website" TEXT,
    "customerAirlineCount" INTEGER,
    "totalCustomerFleet" INTEGER,
    "capabilities" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "customers" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "aiSummary" TEXT,
    "strategicNotes" TEXT,
    "score" INTEGER NOT NULL DEFAULT 3,
    "scoreReason" TEXT,
    "sourceDataset" TEXT NOT NULL DEFAULT 'AMC MRO.xlsx',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Mro_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AirlineEngineMro" (
    "airlineId" TEXT NOT NULL,
    "engineMroId" TEXT NOT NULL,

    CONSTRAINT "AirlineEngineMro_pkey" PRIMARY KEY ("airlineId","engineMroId")
);

-- CreateTable
CREATE TABLE "MroEngineMro" (
    "mroId" TEXT NOT NULL,
    "engineMroId" TEXT NOT NULL,

    CONSTRAINT "MroEngineMro_pkey" PRIMARY KEY ("mroId","engineMroId")
);

-- CreateTable
CREATE TABLE "SearchDocument" (
    "id" TEXT NOT NULL,
    "entityType" "EntityType" NOT NULL,
    "entityId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "subtitle" TEXT,
    "country" TEXT,
    "region" TEXT,
    "searchText" TEXT NOT NULL,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "embedding" vector(1536),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SearchDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Conversation" (
    "id" TEXT NOT NULL,
    "title" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Conversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Message" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "role" "MessageRole" NOT NULL,
    "content" TEXT NOT NULL,
    "structured" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Airline_name_key" ON "Airline"("name");

-- CreateIndex
CREATE INDEX "Airline_country_idx" ON "Airline"("country");

-- CreateIndex
CREATE INDEX "Airline_continent_idx" ON "Airline"("continent");

-- CreateIndex
CREATE INDEX "Airline_fleetSize_idx" ON "Airline"("fleetSize");

-- CreateIndex
CREATE INDEX "Airline_primaryMroId_idx" ON "Airline"("primaryMroId");

-- CreateIndex
CREATE UNIQUE INDEX "EngineMro_name_key" ON "EngineMro"("name");

-- CreateIndex
CREATE INDEX "EngineMro_country_idx" ON "EngineMro"("country");

-- CreateIndex
CREATE INDEX "EngineMro_region_idx" ON "EngineMro"("region");

-- CreateIndex
CREATE INDEX "EngineMro_outreachFit_idx" ON "EngineMro"("outreachFit");

-- CreateIndex
CREATE UNIQUE INDEX "Mro_name_key" ON "Mro"("name");

-- CreateIndex
CREATE INDEX "Mro_country_idx" ON "Mro"("country");

-- CreateIndex
CREATE INDEX "Mro_region_idx" ON "Mro"("region");

-- CreateIndex
CREATE INDEX "SearchDocument_entityType_idx" ON "SearchDocument"("entityType");

-- CreateIndex
CREATE INDEX "SearchDocument_country_idx" ON "SearchDocument"("country");

-- CreateIndex
CREATE INDEX "SearchDocument_region_idx" ON "SearchDocument"("region");

-- CreateIndex
CREATE UNIQUE INDEX "SearchDocument_entityType_entityId_key" ON "SearchDocument"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "Message_conversationId_idx" ON "Message"("conversationId");

-- AddForeignKey
ALTER TABLE "Airline" ADD CONSTRAINT "Airline_primaryMroId_fkey" FOREIGN KEY ("primaryMroId") REFERENCES "Mro"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AirlineEngineMro" ADD CONSTRAINT "AirlineEngineMro_airlineId_fkey" FOREIGN KEY ("airlineId") REFERENCES "Airline"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AirlineEngineMro" ADD CONSTRAINT "AirlineEngineMro_engineMroId_fkey" FOREIGN KEY ("engineMroId") REFERENCES "EngineMro"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MroEngineMro" ADD CONSTRAINT "MroEngineMro_mroId_fkey" FOREIGN KEY ("mroId") REFERENCES "Mro"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MroEngineMro" ADD CONSTRAINT "MroEngineMro_engineMroId_fkey" FOREIGN KEY ("engineMroId") REFERENCES "EngineMro"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Vector index for semantic search
CREATE INDEX IF NOT EXISTS "SearchDocument_embedding_idx" ON "SearchDocument" USING hnsw (embedding vector_cosine_ops);
