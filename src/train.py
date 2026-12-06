import os
import pandas as pd
import mlflow
import mlflow.sklearn
import mlflow.lightgbm
import joblib
from sklearn.model_selection import train_test_split
from imblearn.over_sampling import SMOTE
from sklearn.metrics import recall_score, precision_score, f1_score
from sklearn.linear_model import LogisticRegression
from lightgbm import LGBMClassifier
from sklearn.ensemble import RandomForestClassifier
from xgboost import XGBClassifier
import mlflow.xgboost
import mlflow.sklearn
import mlflow.lightgbm

# Importation spécifique pour Spark
from pyspark.sql import SparkSession

#config pour MINIO ET MLFLOW
os.environ["AWS_ACCESS_KEY_ID"] = "masoud"
os.environ["AWS_SECRET_ACCESS_KEY"] = "Strong#Pass#2022"
os.environ["MLFLOW_S3_ENDPOINT_URL"] = "http://localhost:9000"
mlflow.set_tracking_uri("http://localhost:5000")
mlflow.set_experiment("FinGuard_ai")

print("Chargement des données...")
# Lecture du fichier via Spark et conversion immédiate en DataFrame Pandas
spark = SparkSession.builder.appName("FinGuardLoad").master("local[*]").getOrCreate()
spark_df = spark.read.option("header", "true").option("inferSchema", "true").csv("../data/processed/data.csv")
df = spark_df.toPandas()
spark.stop()

target_col = 'Bankrupt?' if 'Bankrupt?' in df.columns else 'Bankrupt'
X = df.drop(columns=[target_col])
y = df[target_col]

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)

print("SMOTE")
smote = SMOTE(random_state=42)
X_train_resampled, y_train_resampled = smote.fit_resample(X_train, y_train)
#Models

models_to_train = {
    "LightGBM": {
        "instance": LGBMClassifier(n_estimators=227, max_depth=3, learning_rate=0.01, verbose=-1, random_state=42),
        "type": "lightgbm"
    },
    "RandomForest": {
        "instance": RandomForestClassifier(n_estimators=289, max_depth=3, random_state=42),
        "type": "sklearn"
    },
    "XGBoost": {
        "instance": XGBClassifier(n_estimators=143, max_depth=3, learning_rate=0.02, eval_metric='logloss', random_state=42),
        "type": "xgboost"
    },
    "LogisticRegression": {
        "instance": LogisticRegression(max_iter=1000, C=0.002, random_state=42),
        "type": "sklearn"
    },
}

#Entrainement
best_recall = 0
best_model_name = None
best_model_instance = None
best_model_type = None

input_example = X_test.iloc[[0]]

for model_name, config in models_to_train.items():
    # On crée un "Child Run" (sous-exécution) MLflow pour chaque modèle
    with mlflow.start_run(run_name=f"Train_{model_name}", nested=True) as run:
        print(f"\n[ENTRAÎNEMENT] Début du run pour : {model_name}...")
        
        model = config["instance"]
        model.fit(X_train_resampled, y_train_resampled)
        
        # Prédictions et Métriques
        preds = model.predict(X_test)
        recall = recall_score(y_test, preds)
        precision = precision_score(y_test, preds)
        f1 = f1_score(y_test, preds)
        
        print(f"[{model_name}] Métriques -> Recall: {recall:.4f} | Precision: {precision:.4f} | F1: {f1:.4f}")
        
        # Log des paramètres (sécurisé en chaînes de caractères pour éviter les erreurs MLflow)
        params = {k: str(v) for k, v in model.get_params().items()}
        mlflow.log_params(params)
        
        # Log des métriques dans MLflow
        mlflow.log_metric("recall", recall)
        mlflow.log_metric("precision", precision)
        mlflow.log_metric("f1_score", f1)
        
        # Sauvegarde spécifique pour CHACUN des 4 modèles dans MinIO via MLflow
        if model_name == "LightGBM":
            mlflow.lightgbm.log_model(model, artifact_path=model_name, input_example=input_example)
            
        elif model_name == "XGBoost":
            mlflow.xgboost.log_model(model, artifact_path=model_name, input_example=input_example)
            
        elif model_name == "RandomForest":
            mlflow.sklearn.log_model(model, artifact_path=model_name, input_example=input_example)
            
        elif model_name == "LogisticRegression":
            mlflow.sklearn.log_model(model, artifact_path=model_name, input_example=input_example)
            
        # Logique pour identifier le meilleur modèle basé sur le Recall
        if recall > best_recall:
            best_recall = recall
            best_model_name = model_name
            best_model_instance = model
            best_model_type = config["type"]

print(f"\ Le meilleur modèle est {best_model_name} avec un Recall de {best_recall:.4f}")

#save
os.makedirs("models", exist_ok=True)
joblib.dump(best_model_instance, "models/best_model.pkl")

# Enregistrer officiellement le champion dans le Model Registry de MLflow
with mlflow.start_run(run_name="Champion_Registration"):
    mlflow.log_param("champion_name", best_model_name)
    mlflow.log_metric("champion_recall", best_recall)
    
    # Intégration des conditions spécifiques pour les 4 types de modèles possibles
    if best_model_name == "LightGBM":
        mlflow.lightgbm.log_model(
            best_model_instance,
            artifact_path="champion_model",
            registered_model_name="FinGuard_Production_Model"
        )
    elif best_model_name == "XGBoost":
        mlflow.xgboost.log_model(
            best_model_instance,
            artifact_path="champion_model",
            registered_model_name="FinGuard_Production_Model"
        )
    elif best_model_name == "RandomForest":
        mlflow.sklearn.log_model(
            best_model_instance,
            artifact_path="champion_model",
            registered_model_name="FinGuard_Production_Model"
        )
    elif best_model_name == "LogisticRegression":
        mlflow.sklearn.log_model(
            best_model_instance,
            artifact_path="champion_model",
            registered_model_name="FinGuard_Production_Model"
        )

print(f"Le meilleur modèle ({best_model_name})")