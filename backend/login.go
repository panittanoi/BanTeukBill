package main

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/crypto/bcrypt"
)

func loginHandler(db *pgxpool.Pool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Email    string `json:"email"`
			Password string `json:"password"`
		}
		r.Body = http.MaxBytesReader(w, r.Body, 4096)
		if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
			http.Error(w, "invalid JSON", http.StatusBadRequest)
			return
		}
		email := strings.ToLower(strings.TrimSpace(in.Email))

		var id, hash string
		err := db.QueryRow(r.Context(),
			`SELECT id::text, password_hash FROM users WHERE lower(email) = $1`,
			email).Scan(&id, &hash)
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			log.Printf("find user: %v", err)
			http.Error(w, "internal error", http.StatusInternalServerError)
			return
		}
		if err != nil || bcrypt.CompareHashAndPassword([]byte(hash), []byte(in.Password)) != nil {
			http.Error(w, "invalid email or password", http.StatusUnauthorized)
			return
		}

		raw := make([]byte, 32)
		if _, err := rand.Read(raw); err != nil {
			http.Error(w, "internal error", http.StatusInternalServerError)
			return
		}
		token := hex.EncodeToString(raw)
		sum := sha256.Sum256([]byte(token))
		tokenHash := hex.EncodeToString(sum[:])

		_, err = db.Exec(r.Context(),
			`INSERT INTO sessions (token_hash, user_id, expires_at)
	 			VALUES ($1, $2::text::bigint, $3)`,
			tokenHash, id, time.Now().Add(30*24*time.Hour))
		if err != nil {
			log.Printf("insert session: %v", err)
			http.Error(w, "internal error", http.StatusInternalServerError)
			return
		}
		_, _ = db.Exec(r.Context(),
			`UPDATE users SET last_login_at = now() WHERE id = $1::text::bigint`, id)

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]string{"id": id, "email": email, "token": token})
	}
}
