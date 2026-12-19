package main

import (
	"log"
	"net/http"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// GET /transactions/summary?from=YYYY-MM-DD&to=YYYY-MM-DD  (หรือ ?month=YYYY-MM)
// income/expense/fee/balance คิดเฉพาะช่วงที่เลือก (ถ้าไม่ส่งช่วง จะคิดจากทุกรายการ)
func summaryHandler(db *pgxpool.Pool) authedHandler {
	return func(w http.ResponseWriter, r *http.Request, userID int64) {
		q := r.URL.Query()
		var from, to *time.Time

		if v := q.Get("month"); v != "" {
			s, err := time.ParseInLocation("2006-01", v, thaiZone)
			if err != nil {
				http.Error(w, "month must be YYYY-MM", http.StatusBadRequest)
				return
			}
			e := s.AddDate(0, 1, 0)
			from, to = &s, &e
		}
		if v := q.Get("from"); v != "" {
			d, err := time.ParseInLocation("2006-01-02", v, thaiZone)
			if err != nil {
				http.Error(w, "from must be YYYY-MM-DD", http.StatusBadRequest)
				return
			}
			from = &d
		}
		if v := q.Get("to"); v != "" {
			d, err := time.ParseInLocation("2006-01-02", v, thaiZone)
			if err != nil {
				http.Error(w, "to must be YYYY-MM-DD", http.StatusBadRequest)
				return
			}
			e := d.AddDate(0, 0, 1)
			to = &e
		}

		var income, expense, fee int64
		err := db.QueryRow(r.Context(),
			`SELECT
			   COALESCE(SUM(amount_satang) FILTER (WHERE type = 'income'), 0)::bigint,
			   COALESCE(SUM(amount_satang) FILTER (WHERE type = 'expense'), 0)::bigint,
			   COALESCE(SUM(fee_satang), 0)::bigint
			 FROM transactions
			 WHERE user_id = $1
			   AND ($2::timestamptz IS NULL OR transaction_at >= $2)
			   AND ($3::timestamptz IS NULL OR transaction_at < $3)`,
			userID, from, to).Scan(&income, &expense, &fee)
		if err != nil {
			log.Printf("summary: %v", err)
			http.Error(w, "internal error", http.StatusInternalServerError)
			return
		}

		balance := income - expense - fee

		writeJSON(w, http.StatusOK, map[string]int64{
			"income_satang":  income,
			"expense_satang": expense,
			"fee_satang":     fee,
			"balance_satang": balance,
		})
	}
}
