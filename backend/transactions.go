package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

// เวลาประเทศไทย (UTC+7 ไม่มีเวลาออมแสง) ใช้ตีความ ?month=YYYY-MM
var thaiZone = time.FixedZone("ICT", 7*60*60)

// transaction คือรายการหนึ่งรายการที่ส่งกลับให้แอป
type transaction struct {
	ID               int64     `json:"id"`
	Type             string    `json:"type"`
	CategoryID       *int64    `json:"category_id"`
	CategoryName     *string   `json:"category_name"`
	AmountSatang     int64     `json:"amount_satang"`
	FeeSatang        int64     `json:"fee_satang"`
	TransactionAt    time.Time `json:"transaction_at"`
	Note             *string   `json:"note"`
	SenderName       *string   `json:"sender_name"`
	ReceiverName     *string   `json:"receiver_name"`
	SenderBankCode   *string   `json:"sender_bank_code"`
	ReceiverBankCode *string   `json:"receiver_bank_code"`
	ReferenceNo      *string   `json:"reference_no"`
	SlipPath         *string   `json:"slip_path"`
	CreatedAt        time.Time `json:"created_at"`
	UpdatedAt        time.Time `json:"updated_at"`
}

// transactionInput คือข้อมูลที่แอปส่งมาตอนเพิ่มหรือแก้รายการ
type transactionInput struct {
	Type             string     `json:"type"`
	CategoryID       *int64     `json:"category_id"`
	AmountSatang     int64      `json:"amount_satang"`
	FeeSatang        int64      `json:"fee_satang"`
	TransactionAt    *time.Time `json:"transaction_at"`
	Note             *string    `json:"note"`
	SenderName       *string    `json:"sender_name"`
	ReceiverName     *string    `json:"receiver_name"`
	SenderBankCode   *string    `json:"sender_bank_code"`
	ReceiverBankCode *string    `json:"receiver_bank_code"`
	ReferenceNo      *string    `json:"reference_no"`
	SlipPath         *string    `json:"slip_path"`
}

// cleanText ตัดช่องว่างหัวท้าย และเปลี่ยนข้อความว่างให้เป็น nil (NULL ในฐานข้อมูล)
func cleanText(s *string, upper bool) *string {
	if s == nil {
		return nil
	}
	v := strings.TrimSpace(*s)
	if v == "" {
		return nil
	}
	if upper {
		v = strings.ToUpper(v)
	}
	return &v
}

// normalize จัดข้อมูลให้เรียบร้อยและตรวจค่า คืนข้อความ error ถ้าไม่ผ่าน หรือ "" ถ้าผ่าน
func (in *transactionInput) normalize() string {
	in.Type = strings.TrimSpace(in.Type)
	if in.Type != "income" && in.Type != "expense" {
		return "type must be income or expense"
	}
	if in.AmountSatang <= 0 {
		return "amount_satang must be greater than 0"
	}
	if in.FeeSatang < 0 {
		return "fee_satang must not be negative"
	}

	in.Note = cleanText(in.Note, false)
	in.SenderName = cleanText(in.SenderName, false)
	in.ReceiverName = cleanText(in.ReceiverName, false)
	in.SenderBankCode = cleanText(in.SenderBankCode, true)
	in.ReceiverBankCode = cleanText(in.ReceiverBankCode, true)
	in.ReferenceNo = cleanText(in.ReferenceNo, false)
	in.SlipPath = cleanText(in.SlipPath, false)

	limits := []struct {
		name string
		v    *string
		max  int
	}{
		{"note", in.Note, 1000},
		{"sender_name", in.SenderName, 200},
		{"receiver_name", in.ReceiverName, 200},
		{"sender_bank_code", in.SenderBankCode, 20},
		{"receiver_bank_code", in.ReceiverBankCode, 20},
		{"reference_no", in.ReferenceNo, 100},
		{"slip_path", in.SlipPath, 500},
	}
	for _, l := range limits {
		if l.v != nil && utf8.RuneCountInString(*l.v) > l.max {
			return l.name + " is too long"
		}
	}
	return ""
}

func decodeTransactionInput(w http.ResponseWriter, r *http.Request) (*transactionInput, bool) {
	var in transactionInput
	r.Body = http.MaxBytesReader(w, r.Body, 16384)
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		http.Error(w, "invalid JSON", http.StatusBadRequest)
		return nil, false
	}
	if msg := in.normalize(); msg != "" {
		http.Error(w, msg, http.StatusBadRequest)
		return nil, false
	}
	return &in, true
}

// checkCategory ตรวจว่าหมวดหมู่มีอยู่จริง เป็นของระบบหรือของผู้ใช้คนนี้ และประเภทตรงกับรายการ
// คืนข้อความ error ถ้าไม่ผ่าน หรือ "" ถ้าผ่าน (error ที่สองใช้กับปัญหาฐานข้อมูล)
func checkCategory(ctx context.Context, db *pgxpool.Pool, userID int64, in *transactionInput) (string, error) {
	if in.CategoryID == nil {
		return "", nil
	}
	var catType string
	err := db.QueryRow(ctx,
		`SELECT type FROM categories WHERE id = $1 AND (user_id IS NULL OR user_id = $2)`,
		*in.CategoryID, userID).Scan(&catType)
	if errors.Is(err, pgx.ErrNoRows) {
		return "unknown category", nil
	}
	if err != nil {
		return "", err
	}
	if catType != in.Type {
		return "category type does not match transaction type", nil
	}
	return "", nil
}

// writeTransactionError แปลง error ของฐานข้อมูลที่ผู้ใช้เป็นต้นเหตุให้เป็น 4xx
// คืน true ถ้าจัดการแล้ว
func writeTransactionError(w http.ResponseWriter, err error) bool {
	var pgErr *pgconn.PgError
	if !errors.As(err, &pgErr) {
		return false
	}
	switch pgErr.Code {
	case "23505": // unique_violation: สลิปเลขอ้างอิงเดิมของผู้ใช้คนเดิม
		http.Error(w, "reference_no already recorded", http.StatusConflict)
		return true
	case "23503": // foreign_key_violation: รหัสธนาคารหรือหมวดหมู่ไม่มีอยู่
		http.Error(w, "unknown bank code or category", http.StatusBadRequest)
		return true
	case "23514": // check_violation
		http.Error(w, "invalid value", http.StatusBadRequest)
		return true
	}
	return false
}

const transactionSelect = `
SELECT t.id, t.type, t.category_id, c.name, t.amount_satang, t.fee_satang, t.transaction_at,
       t.note, t.sender_name, t.receiver_name, t.sender_bank_code, t.receiver_bank_code,
       t.reference_no, t.slip_path, t.created_at, t.updated_at
FROM transactions t
LEFT JOIN categories c ON c.id = t.category_id`

type rowScanner interface {
	Scan(dest ...any) error
}

func scanTransaction(row rowScanner) (transaction, error) {
	var t transaction
	err := row.Scan(&t.ID, &t.Type, &t.CategoryID, &t.CategoryName, &t.AmountSatang, &t.FeeSatang,
		&t.TransactionAt, &t.Note, &t.SenderName, &t.ReceiverName, &t.SenderBankCode,
		&t.ReceiverBankCode, &t.ReferenceNo, &t.SlipPath, &t.CreatedAt, &t.UpdatedAt)
	return t, err
}

// getTransaction ดึงรายการเดียว เฉพาะของผู้ใช้คนนี้
func getTransaction(ctx context.Context, db *pgxpool.Pool, userID, id int64) (transaction, error) {
	return scanTransaction(db.QueryRow(ctx,
		transactionSelect+` WHERE t.id = $1 AND t.user_id = $2`, id, userID))
}

func pathID(w http.ResponseWriter, r *http.Request) (int64, bool) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id <= 0 {
		http.Error(w, "invalid id", http.StatusBadRequest)
		return 0, false
	}
	return id, true
}

// POST /transactions
func createTransactionHandler(db *pgxpool.Pool) authedHandler {
	return func(w http.ResponseWriter, r *http.Request, userID int64) {
		in, ok := decodeTransactionInput(w, r)
		if !ok {
			return
		}
		msg, err := checkCategory(r.Context(), db, userID, in)
		if err != nil {
			log.Printf("check category: %v", err)
			http.Error(w, "internal error", http.StatusInternalServerError)
			return
		}
		if msg != "" {
			http.Error(w, msg, http.StatusBadRequest)
			return
		}

		at := time.Now()
		if in.TransactionAt != nil {
			at = *in.TransactionAt
		}

		var id int64
		err = db.QueryRow(r.Context(),
			`INSERT INTO transactions
			   (user_id, type, category_id, amount_satang, fee_satang, transaction_at, note,
			    sender_name, receiver_name, sender_bank_code, receiver_bank_code, reference_no, slip_path)
			 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
			 RETURNING id`,
			userID, in.Type, in.CategoryID, in.AmountSatang, in.FeeSatang, at, in.Note,
			in.SenderName, in.ReceiverName, in.SenderBankCode, in.ReceiverBankCode,
			in.ReferenceNo, in.SlipPath).Scan(&id)
		if err != nil {
			if writeTransactionError(w, err) {
				return
			}
			log.Printf("insert transaction: %v", err)
			http.Error(w, "internal error", http.StatusInternalServerError)
			return
		}

		t, err := getTransaction(r.Context(), db, userID, id)
		if err != nil {
			log.Printf("load transaction: %v", err)
			http.Error(w, "internal error", http.StatusInternalServerError)
			return
		}
		writeJSON(w, http.StatusCreated, t)
	}
}

// GET /transactions?type=&category_id=&month=YYYY-MM&limit=&offset=
func listTransactionsHandler(db *pgxpool.Pool) authedHandler {
	return func(w http.ResponseWriter, r *http.Request, userID int64) {
		q := r.URL.Query()
		where := []string{"t.user_id = $1"}
		args := []any{userID}
		add := func(cond string, v any) {
			args = append(args, v)
			where = append(where, fmt.Sprintf(cond, len(args)))
		}

		if v := q.Get("type"); v != "" {
			if v != "income" && v != "expense" {
				http.Error(w, "type must be income or expense", http.StatusBadRequest)
				return
			}
			add("t.type = $%d", v)
		}
		if v := q.Get("category_id"); v != "" {
			n, err := strconv.ParseInt(v, 10, 64)
			if err != nil || n <= 0 {
				http.Error(w, "invalid category_id", http.StatusBadRequest)
				return
			}
			add("t.category_id = $%d", n)
		}
		if v := q.Get("month"); v != "" {
			start, err := time.ParseInLocation("2006-01", v, thaiZone)
			if err != nil {
				http.Error(w, "month must be YYYY-MM", http.StatusBadRequest)
				return
			}
			add("t.transaction_at >= $%d", start)
			add("t.transaction_at < $%d", start.AddDate(0, 1, 0))
		}
		if v := q.Get("from"); v != "" {
			d, err := time.ParseInLocation("2006-01-02", v, thaiZone)
			if err != nil {
				http.Error(w, "from must be YYYY-MM-DD", http.StatusBadRequest)
				return
			}
			add("t.transaction_at >= $%d", d)
		}
		if v := q.Get("to"); v != "" {
			d, err := time.ParseInLocation("2006-01-02", v, thaiZone)
			if err != nil {
				http.Error(w, "to must be YYYY-MM-DD", http.StatusBadRequest)
				return
			}
			add("t.transaction_at < $%d", d.AddDate(0, 0, 1)) // รวมทั้งวันสุดท้าย
		}

		limit, offset := 50, 0
		if v := q.Get("limit"); v != "" {
			n, err := strconv.Atoi(v)
			if err != nil || n < 1 || n > 200 {
				http.Error(w, "limit must be 1-200", http.StatusBadRequest)
				return
			}
			limit = n
		}
		if v := q.Get("offset"); v != "" {
			n, err := strconv.Atoi(v)
			if err != nil || n < 0 {
				http.Error(w, "invalid offset", http.StatusBadRequest)
				return
			}
			offset = n
		}

		sql := transactionSelect + " WHERE " + strings.Join(where, " AND ") +
			fmt.Sprintf(" ORDER BY t.transaction_at DESC, t.id DESC LIMIT $%d OFFSET $%d",
				len(args)+1, len(args)+2)
		args = append(args, limit, offset)

		rows, err := db.Query(r.Context(), sql, args...)
		if err != nil {
			log.Printf("list transactions: %v", err)
			http.Error(w, "internal error", http.StatusInternalServerError)
			return
		}
		defer rows.Close()

		items := []transaction{}
		for rows.Next() {
			t, err := scanTransaction(rows)
			if err != nil {
				log.Printf("scan transaction: %v", err)
				http.Error(w, "internal error", http.StatusInternalServerError)
				return
			}
			items = append(items, t)
		}
		if err := rows.Err(); err != nil {
			log.Printf("list transactions: %v", err)
			http.Error(w, "internal error", http.StatusInternalServerError)
			return
		}

		writeJSON(w, http.StatusOK, map[string]any{
			"items":  items,
			"limit":  limit,
			"offset": offset,
		})
	}
}

// GET /transactions/{id}
func getTransactionHandler(db *pgxpool.Pool) authedHandler {
	return func(w http.ResponseWriter, r *http.Request, userID int64) {
		id, ok := pathID(w, r)
		if !ok {
			return
		}
		t, err := getTransaction(r.Context(), db, userID, id)
		if errors.Is(err, pgx.ErrNoRows) {
			http.Error(w, "transaction not found", http.StatusNotFound)
			return
		}
		if err != nil {
			log.Printf("get transaction: %v", err)
			http.Error(w, "internal error", http.StatusInternalServerError)
			return
		}
		writeJSON(w, http.StatusOK, t)
	}
}

// PUT /transactions/{id} แทนที่ข้อมูลทั้งรายการ (ถ้าไม่ส่ง transaction_at จะคงเวลาเดิมไว้)
func updateTransactionHandler(db *pgxpool.Pool) authedHandler {
	return func(w http.ResponseWriter, r *http.Request, userID int64) {
		id, ok := pathID(w, r)
		if !ok {
			return
		}
		in, ok := decodeTransactionInput(w, r)
		if !ok {
			return
		}
		msg, err := checkCategory(r.Context(), db, userID, in)
		if err != nil {
			log.Printf("check category: %v", err)
			http.Error(w, "internal error", http.StatusInternalServerError)
			return
		}
		if msg != "" {
			http.Error(w, msg, http.StatusBadRequest)
			return
		}

		var updatedID int64
		err = db.QueryRow(r.Context(),
			`UPDATE transactions SET
			   type = $1, category_id = $2, amount_satang = $3, fee_satang = $4,
			   transaction_at = COALESCE($5, transaction_at), note = $6,
			   sender_name = $7, receiver_name = $8, sender_bank_code = $9,
			   receiver_bank_code = $10, reference_no = $11, slip_path = $12
			 WHERE id = $13 AND user_id = $14
			 RETURNING id`,
			in.Type, in.CategoryID, in.AmountSatang, in.FeeSatang, in.TransactionAt, in.Note,
			in.SenderName, in.ReceiverName, in.SenderBankCode, in.ReceiverBankCode,
			in.ReferenceNo, in.SlipPath, id, userID).Scan(&updatedID)
		if errors.Is(err, pgx.ErrNoRows) {
			http.Error(w, "transaction not found", http.StatusNotFound)
			return
		}
		if err != nil {
			if writeTransactionError(w, err) {
				return
			}
			log.Printf("update transaction: %v", err)
			http.Error(w, "internal error", http.StatusInternalServerError)
			return
		}

		t, err := getTransaction(r.Context(), db, userID, updatedID)
		if err != nil {
			log.Printf("load transaction: %v", err)
			http.Error(w, "internal error", http.StatusInternalServerError)
			return
		}
		writeJSON(w, http.StatusOK, t)
	}
}

// DELETE /transactions/{id}
func deleteTransactionHandler(db *pgxpool.Pool) authedHandler {
	return func(w http.ResponseWriter, r *http.Request, userID int64) {
		id, ok := pathID(w, r)
		if !ok {
			return
		}
		tag, err := db.Exec(r.Context(),
			`DELETE FROM transactions WHERE id = $1 AND user_id = $2`, id, userID)
		if err != nil {
			log.Printf("delete transaction: %v", err)
			http.Error(w, "internal error", http.StatusInternalServerError)
			return
		}
		if tag.RowsAffected() == 0 {
			http.Error(w, "transaction not found", http.StatusNotFound)
			return
		}
		w.WriteHeader(http.StatusNoContent)
	}
}
