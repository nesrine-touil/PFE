from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from models.forecaster import predict_model

router = APIRouter()


class PredictRequest(BaseModel):
    date: str
    workUnit: str
    features: dict | None = None


class PredictResponse(BaseModel):
    yhat: float
    yhat_lower: float
    yhat_upper: float
    confidence: float
    model_version: str


@router.post("/predict", response_model=PredictResponse)
def predict(req: PredictRequest):
    try:
        result = predict_model(req.date, req.workUnit, req.features)
        return result
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
