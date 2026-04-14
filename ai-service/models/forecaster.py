import os
import hashlib
import numpy as np
import pandas as pd
from datetime import datetime
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error, mean_squared_error
from xgboost import XGBRegressor
import joblib

MODEL_DIR = os.path.join(os.path.dirname(__file__), "..", "saved_models")
os.makedirs(MODEL_DIR, exist_ok=True)


def _model_path(work_unit):
    safe = work_unit.replace("/", "_").replace(" ", "_").lower()
    return os.path.join(MODEL_DIR, f"xgb_{safe}.joblib")


def _meta_path(work_unit):
    safe = work_unit.replace("/", "_").replace(" ", "_").lower()
    return os.path.join(MODEL_DIR, f"xgb_{safe}_meta.joblib")


def _extract_date_features(df):
    dt = pd.to_datetime(df["date"])
    out = pd.DataFrame()
    out["dayofweek"] = dt.dt.dayofweek
    out["dayofmonth"] = dt.dt.day
    out["month"] = dt.dt.month
    out["weekofyear"] = dt.dt.isocalendar().week.astype(int)
    out["is_weekend"] = (dt.dt.dayofweek >= 5).astype(int)
    return out


def _build_features(df):
    date_feats = _extract_date_features(df)
    extra_cols = [c for c in df.columns if c not in ("date", "workUnit", "y")]
    if extra_cols:
        extras = df[extra_cols].apply(pd.to_numeric, errors="coerce").fillna(0)
        return pd.concat([date_feats, extras.reset_index(drop=True)], axis=1)
    return date_feats


def train_model(records, work_unit):
    df = pd.DataFrame(records)
    if "y" not in df.columns or "date" not in df.columns:
        raise ValueError("Records must contain 'date' and 'y' fields")

    df = df.sort_values("date").reset_index(drop=True)

    X = _build_features(df)
    y = df["y"].astype(float)

    feature_names = list(X.columns)

    metrics = {}
    if len(df) >= 10:
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, shuffle=False
        )
        model = XGBRegressor(
            n_estimators=100,
            max_depth=4,
            learning_rate=0.1,
            subsample=0.8,
            colsample_bytree=0.8,
            random_state=42,
        )
        model.fit(X_train, y_train, eval_set=[(X_test, y_test)], verbose=False)
        preds = model.predict(X_test)
        metrics["mae"] = float(mean_absolute_error(y_test, preds))
        metrics["rmse"] = float(np.sqrt(mean_squared_error(y_test, preds)))
        metrics["test_size"] = int(len(X_test))
    else:
        model = XGBRegressor(
            n_estimators=50,
            max_depth=3,
            learning_rate=0.1,
            random_state=42,
        )
        model.fit(X, y, verbose=False)

    data_hash = hashlib.md5(df.to_json().encode()).hexdigest()[:8]
    model_version = f"v{datetime.utcnow().strftime('%Y%m%d%H%M%S')}_{data_hash}"

    joblib.dump(model, _model_path(work_unit))
    meta = {
        "work_unit": work_unit,
        "model_version": model_version,
        "feature_names": feature_names,
        "train_size": int(len(df)),
        "trained_at": datetime.utcnow().isoformat(),
        "y_std": float(y.std()) if len(y) > 1 else 0.0,
        "y_mean": float(y.mean()),
        "metrics": metrics,
    }
    joblib.dump(meta, _meta_path(work_unit))

    return {
        "work_unit": work_unit,
        "model_version": model_version,
        "train_size": meta["train_size"],
        "features": feature_names,
        "metrics": metrics,
    }


def predict_model(date_str, work_unit, extra_features=None):
    mp = _model_path(work_unit)
    mtp = _meta_path(work_unit)

    if not os.path.exists(mp) or not os.path.exists(mtp):
        raise FileNotFoundError(f"No trained model found for workUnit '{work_unit}'")

    model = joblib.load(mp)
    meta = joblib.load(mtp)

    row = {"date": date_str}
    if extra_features:
        row.update(extra_features)

    df = pd.DataFrame([row])
    date_feats = _extract_date_features(df)

    expected = meta["feature_names"]
    extra_expected = [c for c in expected if c not in date_feats.columns]

    X = date_feats.copy()
    for col in extra_expected:
        X[col] = extra_features.get(col, 0) if extra_features else 0

    X = X[expected]

    yhat = float(model.predict(X)[0])

    y_std = meta.get("y_std", 0)
    residual = meta.get("metrics", {}).get("mae", y_std * 0.5)
    margin = max(residual * 1.5, y_std * 0.3)

    yhat_lower = round(yhat - margin, 2)
    yhat_upper = round(yhat + margin, 2)

    confidence = max(0.5, min(0.95, 1.0 - (residual / max(meta.get("y_mean", 1), 1))))

    return {
        "yhat": round(yhat, 2),
        "yhat_lower": yhat_lower,
        "yhat_upper": yhat_upper,
        "confidence": round(confidence, 4),
        "model_version": meta["model_version"],
    }
