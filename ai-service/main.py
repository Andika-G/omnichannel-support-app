from fastapi import FastAPI
from pydantic import BaseModel
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline

from training_data import INTENT_REPLIES, TRAINING_SAMPLES

app = FastAPI(title="Omnichannel ML Intent Service (scikit-learn)")

# Train lightweight TF-IDF + Logistic Regression pipeline on startup
texts = [sample[0] for sample in TRAINING_SAMPLES]
labels = [sample[1] for sample in TRAINING_SAMPLES]

intent_pipeline = Pipeline([
    ("tfidf", TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True)),
    ("clf", LogisticRegression(C=12.0, max_iter=500)),
])
intent_pipeline.fit(texts, labels)


class PredictRequest(BaseModel):
    text: str
    sessionId: str | None = None


class PredictResponse(BaseModel):
    replyText: str
    intent: str
    confidenceScore: float


@app.get("/")
def health_check():
    return {
        "status": "Python FastAPI + scikit-learn NLP service running on port 8000",
        "trained_samples": len(TRAINING_SAMPLES),
        "classes": list(intent_pipeline.classes_),
    }


@app.post("/predict", response_model=PredictResponse)
def predict_intent(req: PredictRequest):
    cleaned_text = req.text.strip().lower()

    # Predict probabilities across all trained intent classes
    probabilities = intent_pipeline.predict_proba([cleaned_text])[0]
    best_idx = probabilities.argmax()

    predicted_intent = str(intent_pipeline.classes_[best_idx])
    confidence = round(float(probabilities[best_idx]), 2)

    # Fall back to general_inquiry if model confidence is too low
    if confidence < 0.35:
        predicted_intent = "general_inquiry"

    reply_text = INTENT_REPLIES.get(
        predicted_intent,
        INTENT_REPLIES["general_inquiry"],
    )

    return PredictResponse(
        replyText=reply_text,
        intent=predicted_intent,
        confidenceScore=confidence,
    )
