package main

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"net/mail"
	"strings"

	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/crypto/bcrypt"
)

func registerHandler(db *pgxpool.Pool) http.HandlerFunc {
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
		if addr, err := mail.ParseAddress(email); err != nil || addr.Address != email {
			http.Error(w, "invalid email", http.StatusBadRequest)
			return
		}
		// bcrypt รับได้ไม่เกิน 72 ไบต์
		if len(in.Password) < 8 || len(in.Password) > 72 {
			http.Error(w, "password must be 8-72 bytes", http.StatusBadRequest)
			return
		}

		hash, err := bcrypt.GenerateFromPassword([]byte(in.Password), bcrypt.DefaultCost)
		if err != nil {
			log.Printf("hash password: %v", err)
			http.Error(w, "internal error", http.StatusInternalServerError)
			return
		}

		var id string
		err = db.QueryRow(r.Context(),
			`INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id::text`,
			email, string(hash)).Scan(&id)
		if err != nil {
			var pgErr *pgconn.PgError
			if errors.As(err, &pgErr) && pgErr.Code == "23505" {
				http.Error(w, "email already registered", http.StatusConflict)
				return
			}
			log.Printf("insert user: %v", err)
			http.Error(w, "internal error", http.StatusInternalServerError)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusCreated)
		json.NewEncoder(w).Encode(map[string]string{"id": id, "email": email})
	}
}
