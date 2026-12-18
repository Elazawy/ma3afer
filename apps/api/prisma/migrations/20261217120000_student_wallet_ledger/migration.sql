-- CreateEnum
CREATE TYPE "LedgerAccountKind" AS ENUM ('STUDENT_WALLET', 'TEACHER_PENDING', 'TEACHER_AVAILABLE', 'PLATFORM_REVENUE', 'PAYMOB_CLEARING', 'RECHARGE_CODE_LIABILITY', 'PAYOUT_CLEARING');

-- CreateTable
CREATE TABLE "ledger_accounts" (
    "id" UUID NOT NULL,
    "kind" "LedgerAccountKind" NOT NULL,
    "user_id" UUID,

    CONSTRAINT "ledger_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_transactions" (
    "id" UUID NOT NULL,
    "description_ar" TEXT NOT NULL CHECK (btrim("description_ar") <> ''),
    "entry_count" INTEGER NOT NULL CHECK ("entry_count" >= 2),
    "posted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ledger_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_entries" (
    "transaction_id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "amount_piasters" INTEGER NOT NULL CHECK ("amount_piasters" <> 0),

    CONSTRAINT "ledger_entries_pkey" PRIMARY KEY ("transaction_id","account_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ledger_accounts_kind_user_id_key" ON "ledger_accounts"("kind", "user_id") NULLS NOT DISTINCT;

-- CreateIndex
CREATE INDEX "ledger_entries_account_id_idx" ON "ledger_entries"("account_id");

-- AddForeignKey
ALTER TABLE "ledger_accounts" ADD CONSTRAINT "ledger_accounts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "ledger_transactions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "ledger_accounts"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- A header is posted only when every declared leg exists and the net is zero.
-- Checking inserts on both tables also rejects empty headers and later additions
-- to a previously balanced transaction, even when the new legs balance together.
CREATE FUNCTION check_ledger_posting() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    posting_id uuid;
BEGIN
    IF TG_TABLE_NAME = 'ledger_transactions' THEN
        posting_id := NEW.id;
    ELSE
        posting_id := NEW.transaction_id;
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM ledger_transactions t
        JOIN ledger_entries e ON e.transaction_id = t.id
        WHERE t.id = posting_id
        GROUP BY t.id
        HAVING count(*) = t.entry_count AND sum(e.amount_piasters) = 0
    ) THEN
        RAISE EXCEPTION 'Incomplete or unbalanced Ledger Transaction %', posting_id
            USING ERRCODE = '23514';
    END IF;
    RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER check_ledger_transaction
AFTER INSERT ON ledger_transactions DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION check_ledger_posting();

CREATE CONSTRAINT TRIGGER check_ledger_entry
AFTER INSERT ON ledger_entries DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION check_ledger_posting();

-- Ownership and the event description are part of the immutable history too.
CREATE FUNCTION reject_ledger_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Ledger records are immutable' USING ERRCODE = '23514';
END;
$$;

CREATE TRIGGER immutable_ledger_accounts BEFORE UPDATE OR DELETE ON ledger_accounts
FOR EACH ROW EXECUTE FUNCTION reject_ledger_mutation();

CREATE TRIGGER immutable_ledger_transactions BEFORE UPDATE OR DELETE ON ledger_transactions
FOR EACH ROW EXECUTE FUNCTION reject_ledger_mutation();

CREATE TRIGGER immutable_ledger_entries BEFORE UPDATE OR DELETE ON ledger_entries
FOR EACH ROW EXECUTE FUNCTION reject_ledger_mutation();

ALTER TABLE ledger_accounts ADD CONSTRAINT ledger_account_owner CHECK (
    (user_id IS NOT NULL) = (kind IN ('STUDENT_WALLET', 'TEACHER_PENDING', 'TEACHER_AVAILABLE'))
);

CREATE FUNCTION check_ledger_owner_role() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM users WHERE id = NEW.user_id AND
            role = CASE WHEN NEW.kind = 'STUDENT_WALLET'
                THEN 'STUDENT'::"UserRole" ELSE 'TEACHER'::"UserRole" END
        FOR SHARE
    ) THEN
        RAISE EXCEPTION 'Invalid owner for %', NEW.kind USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER check_ledger_owner BEFORE INSERT ON ledger_accounts
FOR EACH ROW WHEN (NEW.user_id IS NOT NULL) EXECUTE FUNCTION check_ledger_owner_role();

-- TRUNCATE bypasses row triggers, including when cascaded from a parent.
CREATE TRIGGER prevent_ledger_truncate BEFORE TRUNCATE ON ledger_entries
FOR EACH STATEMENT EXECUTE FUNCTION reject_ledger_mutation();
