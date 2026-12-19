package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

func main() {
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		log.Fatal("DATABASE_URL environment is not set")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	db, err := pgxpool.New(ctx, dsn)
	if err != nil {
		log.Fatalf("config database: %v", err)
	}
	defer db.Close()

	if err := db.Ping(ctx); err != nil {
		log.Fatalf("connect database: %v", err)
	}

	log.Println("database connected")
	mux := http.NewServeMux()
	mux.HandleFunc("POST /register", registerHandler(db))
	mux.HandleFunc("POST /login", loginHandler(db))

	mux.HandleFunc("POST /transactions", requireAuth(db, createTransactionHandler(db)))
	mux.HandleFunc("GET /transactions", requireAuth(db, listTransactionsHandler(db)))
	mux.HandleFunc("GET /transactions/summary", requireAuth(db, summaryHandler(db)))
	mux.HandleFunc("GET /transactions/{id}", requireAuth(db, getTransactionHandler(db)))
	mux.HandleFunc("PUT /transactions/{id}", requireAuth(db, updateTransactionHandler(db)))
	mux.HandleFunc("DELETE /transactions/{id}", requireAuth(db, deleteTransactionHandler(db)))
	mux.HandleFunc("GET /categories", requireAuth(db, listCategoriesHandler(db)))

	log.Println("server listening on http://localhost:8080")
	log.Fatal(http.ListenAndServe(":8080", mux))
}
