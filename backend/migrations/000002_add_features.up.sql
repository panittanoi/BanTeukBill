BEGIN;

-- ผู้ใช้: ชื่อผู้ใช้ และเวลาเข้าใช้ล่าสุด
ALTER TABLE users
    ADD COLUMN username      varchar(100),
    ADD COLUMN last_login_at timestamptz;

-- การเข้าสู่ระบบ
CREATE TABLE sessions (
    token_hash char(64)    PRIMARY KEY,
    user_id    uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    expires_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user ON sessions (user_id);

-- หมวดหมู่: user_id เป็น NULL = หมวดพื้นฐานของระบบ
CREATE TABLE categories (
    id         uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    uuid         REFERENCES users (id) ON DELETE CASCADE,
    type       varchar(20)  NOT NULL CHECK (type IN ('income', 'expense')),
    name       varchar(100) NOT NULL,
    created_at timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT category_not_duplicated UNIQUE NULLS NOT DISTINCT (user_id, type, name)
);

INSERT INTO categories (type, name) VALUES
    ('expense', 'อาหารและเครื่องดื่ม'),
    ('expense', 'ค่าเดินทาง'),
    ('expense', 'ค่าที่พัก'),
    ('expense', 'ค่าน้ำ ค่าไฟ อินเทอร์เน็ต'),
    ('expense', 'ช้อปปิ้ง'),
    ('expense', 'สุขภาพ'),
    ('expense', 'บันเทิง'),
    ('expense', 'การศึกษา'),
    ('expense', 'อื่นๆ'),
    ('income', 'เงินเดือน'),
    ('income', 'รายได้เสริม'),
    ('income', 'โบนัสหรือของขวัญ'),
    ('income', 'อื่นๆ');

-- ธนาคารที่ผู้ใช้เลือกให้ระบบอ่าน (ภาพที่ 10)
CREATE TABLE user_banks (
    user_id   uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    bank_code varchar(10) NOT NULL,
    is_active boolean     NOT NULL DEFAULT true,
    PRIMARY KEY (user_id, bank_code)
);

-- รายการ: ค่าธรรมเนียมและชื่อผู้โอน
ALTER TABLE transactions
    ADD COLUMN fee_satang  bigint NOT NULL DEFAULT 0 CHECK (fee_satang >= 0),
    ADD COLUMN sender_name text;

COMMIT;