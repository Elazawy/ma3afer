-- A declined attempt can be followed by another transaction on the same order.
CREATE TABLE "paymob_attempts" (
    "transaction_id" TEXT PRIMARY KEY,
    "top_up_id" UUID NOT NULL REFERENCES "top_ups"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

INSERT INTO "paymob_attempts" ("transaction_id", "top_up_id")
SELECT "paymob_transaction_id", "id" FROM "top_ups" WHERE "paymob_transaction_id" IS NOT NULL;
