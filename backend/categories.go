// ส่งหมวดเริ่มต้น (user_id IS NULL) กับหมวดของผู้ใช้ที่ login อยู่ ไม่เห็นของคนอื่น
// กรองได้ด้วย ?type=income หรือ ?type=expense
// ตอบกลับเป็น {"items": [...]} แบบเดียวกับ /transactions
package main

import (
	"log"
	"net/http"

	"github.com/jackc/pgx/v5/pgxpool"
)

// category คือหมวดหมู่หนึ่งรายการที่ส่งกลับให้แอป
type category struct {
	ID        int64  `json:"id"`
	Name      string `json:"name"`
	Type      string `json:"type"`
	IsDefault bool   `json:"is_default"` // true = หมวดของระบบ, false = ผู้ใช้เพิ่มเอง
}

// GET /categories?type=income|expense
func listCategoriesHandler(db *pgxpool.Pool) authedHandler {
	return func(w http.ResponseWriter, r *http.Request, userID int64) {
		catType := r.URL.Query().Get("type")
		if catType != "" && catType != "income" && catType != "expense" {
			http.Error(w, "type must be income or expense", http.StatusBadRequest)
			return
		}

		// $2 เป็นข้อความว่าง = ไม่กรองตามประเภท
		rows, err := db.Query(r.Context(),
			`SELECT id, name, type, user_id IS NULL
			 FROM categories
			 WHERE (user_id IS NULL OR user_id = $1)
			   AND ($2::text = '' OR type = $2::text)
			 ORDER BY type, user_id IS NOT NULL, id`,
			userID, catType)
		if err != nil {
			log.Printf("list categories: %v", err)
			http.Error(w, "internal error", http.StatusInternalServerError)
			return
		}
		defer rows.Close()

		items := []category{}
		for rows.Next() {
			var c category
			if err := rows.Scan(&c.ID, &c.Name, &c.Type, &c.IsDefault); err != nil {
				log.Printf("scan category: %v", err)
				http.Error(w, "internal error", http.StatusInternalServerError)
				return
			}
			items = append(items, c)
		}
		if err := rows.Err(); err != nil {
			log.Printf("list categories: %v", err)
			http.Error(w, "internal error", http.StatusInternalServerError)
			return
		}

		writeJSON(w, http.StatusOK, map[string]any{"items": items})
	}
}
