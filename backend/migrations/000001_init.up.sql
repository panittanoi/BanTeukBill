BEGIN;

CREATE TABLE users (
    id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    email         text        NOT NULL,
    password_hash text        NOT NULL,
    created_at    timestamptz NOT NULL DEFAULT now(),
    updated_at    timestamptz NOT NULL DEFAULT now()
);

-- อีเมลห้ามซ้ำ โดยไม่สนตัวพิมพ์เล็กหรือใหญ่
CREATE UNIQUE INDEX users_email_unique ON users (lower(email));

CREATE TABLE transactions (
    id             uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id        uuid         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    type           varchar(20)  NOT NULL CHECK (type IN ('income', 'expense')),
    category_name  varchar(100) NOT NULL,
    amount_satang  bigint       NOT NULL CHECK (amount_satang > 0),
    transaction_at timestamptz  NOT NULL DEFAULT now(),
    note           text,

    -- ข้อมูลจากสลิป เป็น NULL ได้สำหรับรายการเงินสด
    receiver_name  text,
    bank_code      varchar(10),
    reference_no   varchar(64),
    slip_path      text,

    created_at     timestamptz  NOT NULL DEFAULT now(),
    updated_at     timestamptz  NOT NULL DEFAULT now(),

    -- รหัสธนาคารกับเลขอ้างอิงต้องมีคู่กัน หรือไม่มีทั้งคู่
    CONSTRAINT slip_ref_pair CHECK ((bank_code IS NULL) = (reference_no IS NULL)),
    -- กันผู้ใช้คนเดิมบันทึกสลิปใบเดิมซ้ำ
    CONSTRAINT slip_not_duplicated UNIQUE (user_id, bank_code, reference_no)
);

CREATE INDEX transactions_user_date ON transactions (user_id, transaction_at DESC);

COMMIT;