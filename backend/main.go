package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"os"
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
	AutoReply Message `json:"autoReply"`
	SessionStatus string `json:"sessionStatus"`
}

type UpdateSessionStatusRequest struct {
	SessionID string `json:"sessionId"`
	Status string `json:"status"`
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
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
}

type AIPredictRequest struct {
	Text string `json:"text"`
	SessionID string `json:"sessionId"`
}

type AIPredictResponse struct {
	ReplyText string `json:"replyText"`
	Intent string `json:"intent"`
	ConfidenceScore float64 `json:"confidenceScore"`
}

func predictIntent(sessionID string, input string) (string, string, float64) {
	aiURL := os.Getenv("AI_SERVICE_URL")
	if aiURL == "" {
		aiURL = "http://localhost:8000/predict"
	}

	payload, _ := json.Marshal(AIPredictRequest{
		Text: input,
		SessionID: sessionID,
	})

	client := &http.Client{Timeout: 3 * time.Second}
	resp, err := client.Post(aiURL, "application/json", bytes.NewBuffer(payload))
	if err != nil {
		log.Println("AI service unreachable, using fallback:", err)
		return "Pesan Anda telah diterima (Fallback Go). Ada lagi yang bisa dibantu?", "general_inquiry", 0.70
	}
	defer resp.Body.Close()

	var aiResp AIPredictResponse
	if err := json.NewDecoder(resp.Body).Decode(&aiResp); err != nil {
		log.Println("Failed to decode AI response:", err)
		return "Pesan Anda telah diterima. Ada lagi yang bisa kami bantu?", "general_inquiry", 0.70
	}

	return aiResp.ReplyText, aiResp.Intent, aiResp.ConfidenceScore
}

func handleSessions(w http.ResponseWriter, r *http.Request) {
	enableCORS(w)
	if r.Method == http.MethodOptions {
		return
	}

	ctx := r.Context()

	if r.Method == http.MethodPatch {
		var req UpdateSessionStatusRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			http.Error(w, "Invalid JSON payload", http.StatusBadRequest)
			return
		}
		if req.Status != "bot_handling" && req.Status != "needs_agent" {
			http.Error(w, "Status must be 'bot_handling' or 'needs_agent'", http.StatusBadRequest)
			return
		}

		cmdTag, err := pool.Exec(ctx, "UPDATE sessions SET status = $1 WHERE session_id = $2", req.Status, req.SessionID)
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		if cmdTag.RowsAffected() == 0 {
			http.Error(w, "Session not found", http.StatusNotFound)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(req)
		return
	}
	
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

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
	if r.Method == http.MethodDelete {
		sessionID := r.URL.Query().Get("sessionId")
		if sessionID == "" {
			http.Error(w, "sessionId query parameter is required", http.StatusBadRequest)
			return
		}

		_, err := pool.Exec(r.Context(), "DELETE FROM messages WHERE session_id = $1", sessionID)
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]string{"status": "cleared", "sessionId": sessionID})
		return
	}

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
		replyText, intent, score := predictIntent(req.SessionID, req.Text)

		if intent == "complaint_escalation" || score < 0.50 {
			status = "needs_agent"
			_, err = pool.Exec(ctx, "UPDATE sessions SET status = $1 WHERE session_id = $2", status, req.SessionID)
			if err != nil {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
		}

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
		SessionStatus: status,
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
