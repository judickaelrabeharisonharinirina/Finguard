import json
import random
import joblib

MODEL_PATH = "../../src/models/best_model.pkl"

# Chargement du modèle
model = joblib.load(MODEL_PATH)
features = model.feature_names_in_.tolist()


def generate_feature_value(feature_name: str, mode: str) -> float:
    """Génère une valeur réaliste selon si l'entreprise doit être SAINE ou en FAILLITE."""
    is_saine = mode == "SAINE"

    # 1. Gestion des Flags binaires critiques
    if "Liability-Assets Flag" in feature_name:
        return 0.0 if is_saine else 1.0
    if "Net Income Flag" in feature_name:
        return 1.0 if is_saine else float(random.choice([0, 1]))
    if "Flag" in feature_name:
        return 0.0 if is_saine else float(random.choice([0, 1]))

    # 2. Ratios d'endettement et de passif (Doivent être BAS si Saine, HAUTS si Faillite)
    debt_keywords = ["Debt", "Liability", "Liabilities", "Borrowing", "Expense"]
    if any(kw in feature_name for kw in debt_keywords):
        if is_saine:
            return round(random.uniform(0.0, 0.15), 4)
        else:
            return round(random.uniform(0.60, 0.95), 4)

    # 3. Ratios de rentabilité, liquidité et fonds propres (Doivent être HAUTS si Saine, BAS si Faillite)
    profit_keywords = [
        "ROA",
        "Margin",
        "Profit",
        "Net Income",
        "Net worth",
        "Equity",
        "Rate",
        "Ratio",
        "Turnover",
        "Asset",
        "EPS",
        "Cash",
    ]
    if any(kw in feature_name for kw in profit_keywords):
        if is_saine:
            return round(random.uniform(0.70, 0.95), 4)
        else:
            return round(random.uniform(0.0, 0.30), 4)

    # 4. Valeur par défaut pour les autres variables
    if is_saine:
        return round(random.uniform(0.50, 0.80), 4)
    else:
        return round(random.uniform(0.10, 0.40), 4)


def generate_company_json(mode: str = "SAINE", output_file: str = "gen.json"):
    """Génère le fichier JSON de test selon le mode sélectionné ('SAINE' ou 'FAILLITE')."""
    if mode not in ["SAINE", "FAILLITE"]:
        raise ValueError("Le mode doit être 'SAINE' ou 'FAILLITE'")

    data = {
        "features": {
            feature: generate_feature_value(feature, mode) for feature in features
        }
    }

    with open(output_file, "w") as f:
        json.dump(data, f, indent=4)

    print(
        f"Fichier '{output_file}' généré avec succès pour le statut souhaité : [{mode}] !"
    )
    print("Nombre de features :", len(features))


# --- MENU INTERACTIF POUR CHOISIR LE PROFIL ---
if __name__ == "__main__":
    print("--- Générateur de profils financiers FinGuard AI ---")
    print("1. Générer une entreprise SAINE")
    print("2. Générer une entreprise en FAILLITE")

    choix = input("Votre choix (1 ou 2) : ").strip()

    if choix == "1":
        generate_company_json(mode="SAINE", output_file="gen.json")
    elif choix == "2":
        generate_company_json(mode="FAILLITE", output_file="gen.json")
    else:
        print("Choix invalide. Génération par défaut : SAINE.")
        generate_company_json(mode="SAINE", output_file="gen.json")