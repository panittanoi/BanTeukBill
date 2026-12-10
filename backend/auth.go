package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// authedHandler คือ handler ที่รู้แล้วว่าผู้เรียกคือผู้ใช้คนไหน
type authedHandler func(w http.ResponseWriter, r *http.Request, userID int64)

// requireAuth ตรวจ header "Authorization: Bearer <token>" กับตาราง sessions
// token ที่ client ถือคือค่าดิบ ส่วนในฐานข้อมูลเก็บเฉพาะ sha256 ของมัน (ตรงกับที่ login.go บันทึกไว้)
func requireAuth(db *pgxpool.Pool, next authedHandler) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		header := r.Header.Get("Authorization")
		token, ok := strings.CutPrefix(header, "Bearer ")
		token = strings.TrimSpace(token)
		if !ok || token == "" {
			http.Error(w, "missing token", http.StatusUnauthorized)
			return
		}

		sum := sha256.Sum256([]byte(token))
		tokenHash := hex.EncodeToString(sum[:])

		var userID int64
		err := db.QueryRow(r.Context(),
			`SELECT user_id FROM sessions WHERE token_hash = $1 AND expires_at > now()`,
			tokenHash).Scan(&userID)
		if errors.Is(err, pgx.ErrNoRows) {
			http.Error(w, "invalid or expired token", http.StatusUnauthorized)
			return
		}
		if err != nil {
			log.Printf("find session: %v", err)
			http.Error(w, "internal error", http.StatusInternalServerError)
			return
		}

		next(w, r, userID)
	}
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(v); err != nil {
		log.Printf("encode response: %v", err)
	}
}
