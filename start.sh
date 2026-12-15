#!/bin/bash
(cd ai-service && ./venv/Scripts/python.exe -m uvicorn main:app --reload --port 8000) &
(cd backend && go run main.go) &
(cd frontend && npm run dev) &
wait
