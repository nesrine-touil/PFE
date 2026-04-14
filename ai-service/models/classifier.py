import numpy as np
import pandas as pd
from sklearn.datasets import load_iris
from xgboost import XGBClassifier


class DemoClassifier:
    def __init__(self):
        self.model = XGBClassifier(
            n_estimators=50,
            max_depth=3,
            eval_metric="mlogloss",
        )
        self._train()

    def _train(self):
        data = load_iris()
        df = pd.DataFrame(data.data, columns=data.feature_names)
        self.model.fit(df, data.target)

    def predict(self, features: list[float]) -> dict:
        arr = np.array(features).reshape(1, -1)
        prediction = int(self.model.predict(arr)[0])
        probability = self.model.predict_proba(arr)[0].tolist()
        return {"prediction": prediction, "probability": probability}
