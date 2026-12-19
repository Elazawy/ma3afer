CREATE TABLE content_code_batches (
    id UUID PRIMARY KEY,
    request_id UUID NOT NULL,
    teacher_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
    lecture_id UUID REFERENCES lectures(id) ON DELETE RESTRICT ON UPDATE CASCADE,
    package_id UUID REFERENCES packages(id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CHECK (num_nonnulls(lecture_id, package_id) = 1),
    title TEXT NOT NULL,
    price_piasters INTEGER NOT NULL CHECK (price_piasters > 0),
    quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 1000),
    commission_rate_bps INTEGER NOT NULL CHECK (commission_rate_bps BETWEEN 0 AND 10000),
    commission_piasters INTEGER NOT NULL CHECK (
        commission_piasters = round(price_piasters::numeric * quantity * commission_rate_bps / 10000)
    ),
    transaction_id UUID UNIQUE REFERENCES ledger_transactions(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CHECK ((transaction_id IS NULL) = (commission_piasters = 0)),
    expires_on DATE NOT NULL,
    created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (teacher_id, request_id)
);
CREATE INDEX content_code_batches_teacher_id_created_at_idx ON content_code_batches(teacher_id, created_at);

CREATE TABLE content_codes (
    code TEXT PRIMARY KEY,
    batch_id UUID NOT NULL REFERENCES content_code_batches(id) ON DELETE RESTRICT ON UPDATE CASCADE,
    revoked_at TIMESTAMPTZ(3),
    redeemed_at TIMESTAMPTZ(3),
    CHECK (revoked_at IS NULL OR redeemed_at IS NULL)
);
CREATE INDEX content_codes_batch_id_idx ON content_codes(batch_id);
