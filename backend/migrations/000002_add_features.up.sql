-- ============================================================
-- BanTeukBill: สร้างฐานข้อมูลใหม่ทั้งหมด (PostgreSQL 13+)
-- ============================================================

BEGIN;

-- ------------------------------------------------------------
-- 1) ฟังก์ชันอัปเดต updated_at อัตโนมัติ
-- ------------------------------------------------------------
CREATE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ------------------------------------------------------------
-- 2) users
-- ------------------------------------------------------------
CREATE TABLE users (
    id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email         text        NOT NULL,
    username      text,
    password_hash text        NOT NULL,
    last_login_at timestamptz,
    created_at    timestamptz NOT NULL DEFAULT now(),
    updated_at    timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_users_email UNIQUE (email)
);
CREATE UNIQUE INDEX uq_users_username ON users (username) WHERE username IS NOT NULL;

CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ------------------------------------------------------------
-- 3) sessions
-- ------------------------------------------------------------
CREATE TABLE sessions (
    token_hash text        PRIMARY KEY,
    user_id    bigint      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    expires_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_sessions_user    ON sessions (user_id);
CREATE INDEX idx_sessions_expires ON sessions (expires_at);

-- ------------------------------------------------------------
-- 4) banks (ตารางอ้างอิงรหัสธนาคาร)
-- ------------------------------------------------------------
CREATE TABLE banks (
    code       text        PRIMARY KEY,
    name       text        NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- รหัสต้องตรงกับที่แอป/ระบบอ่านสลิปส่งมา ถ้าใช้รหัสแบบอื่นให้แก้ตรงนี้
INSERT INTO banks (code, name) VALUES
    ('BBL',    'ธนาคารกรุงเทพ'),
    ('KBANK',  'ธนาคารกสิกรไทย'),
    ('KTB',    'ธนาคารกรุงไทย'),
    ('TTB',    'ธนาคารทหารไทยธนชาต'),
    ('SCB',    'ธนาคารไทยพาณิชย์'),
    ('BAY',    'ธนาคารกรุงศรีอยุธยา'),
    ('GSB',    'ธนาคารออมสิน'),
    ('GHB',    'ธนาคารอาคารสงเคราะห์'),
    ('BAAC',   'ธนาคารเพื่อการเกษตรและสหกรณ์การเกษตร'),
    ('KKP',    'ธนาคารเกียรตินาคินภัทร'),
    ('CIMBT',  'ธนาคารซีไอเอ็มบี ไทย'),
    ('UOB',    'ธนาคารยูโอบี'),
    ('LHBANK', 'ธนาคารแลนด์ แอนด์ เฮ้าส์'),
    ('TISCO',  'ธนาคารทิสโก้');

-- ------------------------------------------------------------
-- 5) user_banks
-- ------------------------------------------------------------
CREATE TABLE user_banks (
    user_id   bigint  NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    bank_code text    NOT NULL REFERENCES banks (code),
    is_active boolean NOT NULL DEFAULT true,
    PRIMARY KEY (user_id, bank_code)
);

-- ------------------------------------------------------------
-- 6) categories
--    user_id เป็น NULL = หมวดหมู่เริ่มต้นของระบบ (ทุกคนใช้ร่วมกัน)
-- ------------------------------------------------------------
CREATE TABLE categories (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id    bigint REFERENCES users (id) ON DELETE CASCADE,
    type       text        NOT NULL CHECK (type IN ('income', 'expense')),
    name       text        NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_categories_user_type_name
    ON categories (user_id, type, name) WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX uq_categories_default_type_name
    ON categories (type, name) WHERE user_id IS NULL;

-- หมวดหมู่เริ่มต้น (แก้/ลบได้ตามต้องการ)
INSERT INTO categories (user_id, type, name) VALUES
    (NULL, 'expense', 'อาหาร'),
    (NULL, 'expense', 'เดินทาง'),
    (NULL, 'expense', 'ช้อปปิ้ง'),
    (NULL, 'expense', 'บิลและสาธารณูปโภค'),
    (NULL, 'expense', 'บันเทิง'),
    (NULL, 'expense', 'สุขภาพ'),
    (NULL, 'expense', 'อื่น ๆ'),
    (NULL, 'income',  'เงินเดือน'),
    (NULL, 'income',  'รายได้เสริม'),
    (NULL, 'income',  'อื่น ๆ');

-- ------------------------------------------------------------
-- 7) transactions
-- ------------------------------------------------------------
CREATE TABLE transactions (
    id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id            bigint      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    type               text        NOT NULL CHECK (type IN ('income', 'expense')),
    category_id        bigint      REFERENCES categories (id) ON DELETE SET NULL,
    amount_satang      bigint      NOT NULL CHECK (amount_satang > 0),
    fee_satang         bigint      NOT NULL DEFAULT 0 CHECK (fee_satang >= 0),
    transaction_at     timestamptz NOT NULL,
    note               text,
    sender_name        text,
    receiver_name      text,
    sender_bank_code   text        REFERENCES banks (code),
    receiver_bank_code text        REFERENCES banks (code),
    reference_no       text,
    slip_path          text,
    created_at         timestamptz NOT NULL DEFAULT now(),
    updated_at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_transactions_user_time ON transactions (user_id, transaction_at DESC);
CREATE INDEX idx_transactions_category  ON transactions (category_id);
CREATE UNIQUE INDEX uq_transactions_user_reference
    ON transactions (user_id, reference_no)
    WHERE reference_no IS NOT NULL AND reference_no <> '';

CREATE TRIGGER trg_transactions_updated_at
    BEFORE UPDATE ON transactions
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMIT;