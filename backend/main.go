package main

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"strings"
	"sync"
	"time"
)

type Message struct {
	ID string `json:"id"`
	Sender string `json:"sender"`
	Text string `json:"text"`
	Timestamp string `json:"timestamp"`
	Intent string `json:"intent,omitempty"`
	ConfidenceScore *float64 `json:"confidenceScore,omitempty"`
}

type ChatSession struct {
	SessionID string `json:"sessionId"`
	CustomerName string `json:"customerName"`
	Channel string `json:"channel"`
	Status string `json:"status"`
	Messages []Message `json:"messages"`
}

type SendMessageRequest struct {
	SessionID string `json:"sessionId"`
	Text string `json:"text"`
}

type SendMessageResponse struct {
	OutgoingMessage Message `json:"outgoingMessage"`
	AutoReply Message `json:"autoReply"`
}

var (
		mu sync.Mutex
		sessions = []ChatSession{
				{
					SessionID: "sess-001",
					CustomerName: "Budi Santoso",
					Channel: "WhatsApp",
					Status: "bot_handling",
					Messages: []Message{
						{
							ID: "m1",
							Sender: "user",
							Text: "Halo, bagaimana cara cek status pesanan saya?",
							Timestamp: "09:15",
						},
						{
							ID: "m2",
							Sender: "bot",
							Text: "Halo Budi! Silakan masukan nomor invoice Anda untuk melacak pesanan.",
							Timestamp: "09:15",
							Intent: "check_order_status",
							ConfidenceScore: floatPtr(0.96),
						},
					},
				},
				{
					SessionID: "sess-002",
					CustomerName: "Siti Rahma",
					Channel: "Web",
					Status: "needs_agent",
					Messages: []Message{
							{
								ID: "m3",
								Sender: "user",
								Text: "Saya butuh bantuan pengembalian dana untuk transaksi kemarin.",
								Timestamp: "09:20",
							},
					},
				},
		}
)

func floatPtr(v float64) *float64 { return &v } 

func enableCORS (w http.ResponseWriter) {
	w.Header().Set("Access-Control-Allow-Origin", "http://localhost:5173")
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
}

func predictIntent(input string) (string, string, float64) {
	lower := strings.ToLower(input)

	if strings.Contains(lower, "pesanan") || strings.Contains(lower, "order") || strings.Contains(lower, "resi") {
		return "Thx, sistem melacak. Lagi cek no resi.",
				"check_order_status", 0.95
	}
	if strings.Contains(lower, "refund") || strings.Contains(lower, "kembali") || strings.Contains(lower, "batal") {
		return "Refund dicatat, agen memverifikasi.",
				"request_refund", 0.92
	}
	return "Telah diterima Golang. Ada lagi?",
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

	mu.Lock()
	defer mu.Unlock()

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(sessions)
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

	mu.Lock()
	defer mu.Unlock()

	for i := range sessions {
		if sessions[i].SessionID == req.SessionID {
			now := time.Now().Format("15:04")

			outgoing := Message{
				ID:        fmt.Sprintf("msg-%d", time.Now().UnixNano()),
				Sender:    "agent",
				Text:      req.Text,
				Timestamp: now,
			}
			sessions[i].Messages = append(sessions[i].Messages, outgoing)

			var reply Message
			if sessions[i].Status == "bot_handling" {
				replyText, intent, score := predictIntent(req.Text)
				reply = Message{
					ID:              fmt.Sprintf("msg-%d", time.Now().UnixNano()+1),
					Sender:          "bot",
					Text:            replyText,
					Timestamp:       now,
					Intent:          intent,
					ConfidenceScore: floatPtr(score),
				}
			} else {
					reply = Message{
					ID:        fmt.Sprintf("msg-%d", time.Now().UnixNano()+1),
					Sender:          "user",
					Text:            "Baik kak, terima kasih infonya! Saya tunggu update selanjutnya ya.",
					Timestamp:       now,
				}
			}
			sessions[i].Messages = append(sessions[i].Messages, reply)

			w.Header().Set("Content-Type", "application/json")
			json.NewEncoder(w).Encode(SendMessageResponse{
				OutgoingMessage: outgoing,
				AutoReply:       reply,
			})
			return
		}
	}

	http.Error(w, "Session not found", http.StatusNotFound)
}

func main() {
	http.HandleFunc("/api/sessions", handleSessions)
	http.HandleFunc("/api/messages", handleMessages)

	fmt.Println("Golang backend running on http://localhost:8080")
	http.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprintln(w, "Golang Omnichannel API is running! Try /api/sessions")
	})
	log.Fatal(http.ListenAndServe(":8080", nil))
}