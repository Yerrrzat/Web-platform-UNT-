-- Sessions: raising the number signs the account out on every device
ALTER TABLE "users" ADD COLUMN "session_version" INTEGER NOT NULL DEFAULT 0;

-- Finding attempts whose time is over
CREATE INDEX "attempts_submitted_at_deadline_at_idx" ON "attempts"("submitted_at", "deadline_at");

-- What an item looked like before an import changed it
CREATE TABLE "item_revisions" (
    "id" UUID NOT NULL,
    "item_id" UUID NOT NULL,
    "type" "ItemType" NOT NULL,
    "body" JSONB NOT NULL,
    "options" JSONB NOT NULL,
    "answer_key" JSONB NOT NULL,
    "explanation" TEXT NOT NULL,
    "max_points" INTEGER NOT NULL,
    "replaced_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "item_revisions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "item_revisions_item_id_replaced_at_idx" ON "item_revisions"("item_id", "replaced_at");

ALTER TABLE "item_revisions" ADD CONSTRAINT "item_revisions_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
