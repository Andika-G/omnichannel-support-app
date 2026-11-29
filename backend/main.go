package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/joho/godotenv"
)

type Message struct {
	ID              string   `json:"id"`
	Sender          string   `json:"sender"`
	Text            string   `json:"text"`
	Timestamp       string   `json:"timestamp"`
	Intent          *string  `json:"intent,omitempty"`
	ConfidenceScore *float64 `json:"confidenceScore,omitempty"`
}

type ChatSession struct {
	SessionID    string    `json:"sessionId"`
	CustomerName string    `json:"customerName"`
	Channel      string    `json:"channel"`
	Status       string    `json:"status"`
	Messages     []Message `json:"messages"`
}

type SendMessageRequest struct {
	SessionID string `json:"sessionId"`
	Text      string `json:"text"`
}

type SendMessageResponse struct {
	OutgoingMessage Message `json:"outgoingMessage"`
	AutoReply       Message `json:"autoReply"`
}

var pool *pgxpool.Pool

func initDB() {
	if err := godotenv.Load(); err != nil {
		log.Println("No .env file found, reading environment variables directly")
	}

	connStr := os.Getenv("DATABASE_URL")
	if connStr == "" {
		log.Fatal("DATABASE_URL environment variable is not set")
	}

	var err error
	pool, err = pgxpool.New(context.Background(), connStr)
	if err != nil {
		log.Fatal("Failed to create pgxpool:", err)
	}
	if err = pool.Ping(context.Background()); err != nil {
		log.Fatal("Failed to ping PostgreSQL:", err)
	}
	fmt.Println("Connected to PostgreSQL via pgxpool: egeroo_chat")
}

func enableCORS(w http.ResponseWriter) {
	w.Header().Set("Access-Control-Allow-Origin", "http://localhost:5173")
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
}

func predictIntent(input string) (string, string, float64) {
	lower := strings.ToLower(input)

	if strings.Contains(lower, "pesanan") || strings.Contains(lower, "order") || strings.Contains(lower, "resi") {
		return "Terima kasih! Sistem mendeteksi pertanyaan pelacakan pesanan. Mohon tunggu sebentar selagi kami cek nomor resi Anda.",
			"check_order_status", 0.95
	}
	if strings.Contains(lower, "refund") || strings.Contains(lower, "kembali") || strings.Contains(lower, "batal") {
		return "Permintaan pengembalian dana (refund) telah dicatat. Agen kami akan memverifikasi transaksi Anda.",
			"request_refund", 0.92
	}
	return "Pesan Anda telah tersimpan di PostgreSQL via pgxpool. Ada lagi yang bisa kami bantu?",
		"general_inquiry", 0.78
}

func handleSessions(w http.ResponseWriter, r *http.Request) {
	enableCORS(w)
	if r.Method == http.MethodOptions {
		return
	}
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	ctx := r.Context()
	rows, err := pool.Query(ctx, "SELECT session_id, customer_name, channel, status FROM sessions ORDER BY session_id ASC")
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	var result []ChatSession

	for rows.Next() {
		var s ChatSession
		if err := rows.Scan(&s.SessionID, &s.CustomerName, &s.Channel, &s.Status); err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}

		msgRows, err := pool.Query(ctx, `
			SELECT id, sender, text, timestamp, intent, confidence_score 
			FROM messages 
			WHERE session_id = $1 
			ORDER BY created_at ASC, id ASC`, s.SessionID)
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}

		s.Messages = []Message{}
		for msgRows.Next() {
			var m Message
			if err := msgRows.Scan(&m.ID, &m.Sender, &m.Text, &m.Timestamp, &m.Intent, &m.ConfidenceScore); err != nil {
				msgRows.Close()
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
			s.Messages = append(s.Messages, m)
		}
		msgRows.Close()
		result = append(result, s)
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(result)
}

func handleMessages(w http.ResponseWriter, r *http.Request) {
	enableCORS(w)
	if r.Method == http.MethodOptions {
		return
	}
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var req SendMessageRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid JSON payload", http.StatusBadRequest)
		return
	}

	ctx := r.Context()
	var status string
	err := pool.QueryRow(ctx, "SELECT status FROM sessions WHERE session_id = $1", req.SessionID).Scan(&status)
	if errors.Is(err, pgx.ErrNoRows) {
		http.Error(w, "Session not found", http.StatusNotFound)
		return
	} else if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	now := time.Now().Format("15:04")
	outgoing := Message{
		ID:        fmt.Sprintf("msg-%d", time.Now().UnixNano()),
		Sender:    "agent",
		Text:      req.Text,
		Timestamp: now,
	}

	_, err = pool.Exec(ctx,
		"INSERT INTO messages (id, session_id, sender, text, timestamp) VALUES ($1, $2, $3, $4, $5)",
		outgoing.ID, req.SessionID, outgoing.Sender, outgoing.Text, outgoing.Timestamp,
	)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	var reply Message
	if status == "bot_handling" {
		replyText, intent, score := predictIntent(req.Text)
		reply = Message{
			ID:              fmt.Sprintf("msg-%d", time.Now().UnixNano()+1),
			Sender:          "bot",
			Text:            replyText,
			Timestamp:       now,
			Intent:          &intent,
			ConfidenceScore: &score,
		}
		_, err = pool.Exec(ctx,
			"INSERT INTO messages (id, session_id, sender, text, timestamp, intent, confidence_score) VALUES ($1, $2, $3, $4, $5, $6, $7)",
			reply.ID, req.SessionID, reply.Sender, reply.Text, reply.Timestamp, reply.Intent, reply.ConfidenceScore,
		)
	} else {
		reply = Message{
			ID:        fmt.Sprintf("msg-%d", time.Now().UnixNano()+1),
			Sender:    "user",
			Text:      "Baik kak, terima kasih infonya! Saya tunggu update selanjutnya ya.",
			Timestamp: now,
		}
		_, err = pool.Exec(ctx,
			"INSERT INTO messages (id, session_id, sender, text, timestamp) VALUES ($1, $2, $3, $4, $5)",
			reply.ID, req.SessionID, reply.Sender, reply.Text, reply.Timestamp,
		)
	}

	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(SendMessageResponse{
		OutgoingMessage: outgoing,
		AutoReply:       reply,
	})
}

func main() {
	initDB()
	defer pool.Close()

	http.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprintln(w, "Golang + PostgreSQL (pgxpool) Omnichannel API is running!")
	})
	http.HandleFunc("/api/sessions", handleSessions)
	http.HandleFunc("/api/messages", handleMessages)

	fmt.Println("Golang backend running on http://localhost:8080")
	log.Fatal(http.ListenAndServe(":8080", nil))
}
