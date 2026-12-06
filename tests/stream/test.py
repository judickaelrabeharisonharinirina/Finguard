import streamlit as st
import requests
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go

# ============================================================
# CONFIGURATION DE LA PAGE STREAMLIT
# ============================================================
st.set_page_config(
    page_title="FinGuard AI - Détection Risques Faillite",
    page_icon="🛡️",
    layout="wide",
    initial_sidebar_state="expanded"
)

# Style CSS personnalisé
st.markdown("""
    <style>
    .main { background-color: #0e1117; }
    .stMetric { background-color: #1f2937; padding: 15px; border-radius: 10px; border: 1px solid #374151; }
    .stAlert { border-radius: 10px; }
    </style>
""", unsafe_allow_html=True)

# URL de l'API FastAPI
API_URL = st.sidebar.text_input("URL de l'API FastAPI", value="http://127.0.0.1:8000")

# ============================================================
# EN-TÊTE
# ============================================================
st.title("🛡️ FinGuard AI")
st.subheader("Plateforme de Prédiction Intelligente du Risque de Faillite & Explicabilité SHAP")

# Vérification du statut de l'API
try:
    health_response = requests.get(f"{API_URL}/", timeout=2)
    if health_response.status_code == 200:
        st.sidebar.success("✅ API FastAPI Connectée")
    else:
        st.sidebar.error("⚠️ API répond avec une erreur")
except Exception:
    st.sidebar.error("❌ API FastAPI Indisponible (Lancez `uvicorn api:app --reload`)")

st.markdown("---")

# ============================================================
# FORMULAIRE ET NAVIGATION
# ============================================================
st.sidebar.header("📊 Paramètres de l'Entreprise")

id_ent = st.sidebar.number_input("Identifiant Entreprise (id_ent)", min_value=1, value=1, step=1)

st.sidebar.subheader("📈 Ratios Financiers Majeurs")

roa = st.sidebar.slider(
    "ROA (c) before interest and depreciation",
    min_value=0.0, max_value=1.0, value=0.52, step=0.01,
    help="Return on Assets : Rentabilité des actifs"
)

debt_ratio = st.sidebar.slider(
    "Debt ratio %",
    min_value=0.0, max_value=1.0, value=0.18, step=0.01,
    help="Ratio d'endettement global"
)

net_income_stock = st.sidebar.slider(
    "Net income to stockholder's equity",
    min_value=0.0, max_value=1.0, value=0.84, step=0.01,
    help="Résultat net rapporté aux capitaux propres"
)

gross_margin = st.sidebar.slider(
    "Operating Gross Margin",
    min_value=0.0, max_value=1.0, value=0.60, step=0.01,
    help="Marge brute d'exploitation"
)

# Option pour saisir d'autres ratios si nécessaire
with st.sidebar.expander("⚙️ Ratios Financiers Secondaires"):
    current_ratio = st.number_input("Current Ratio", value=0.02)
    quick_ratio = st.number_input("Quick Ratio", value=0.01)
    cash_flow_rate = st.number_input("Cash Flow Rate", value=0.46)

# Bouton de lancement de prédiction
predict_btn = st.sidebar.button("🚀 Analyser le Risque", type="primary", use_container_width=True)

# ============================================================
# EXECUTION DE LA PREDICTION
# ============================================================
if predict_btn:
    # Construction du dictionnaire de features
    payload = {
        "id_ent": id_ent,
        "features": {
            "ROA(C) before interest and depreciation before interest": roa,
            "Debt ratio %": debt_ratio,
            "Net income to stockholder's equity": net_income_stock,
            "Operating Gross Margin": gross_margin,
            "Current Ratio": current_ratio,
            "Quick Ratio": quick_ratio,
            "Cash flow rate": cash_flow_rate
        }
    }

    with st.spinner("Analyse financière et calcul SHAP en cours via l'API..."):
        try:
            response = requests.post(f"{API_URL}/predict", json=payload)
            
            if response.status_code == 200:
                res_data = response.json()

                pred = res_data.get("prediction")
                status = res_data.get("bankruptcy_status")
                prob = res_data.get("probability", 0.0)
                pred_id = res_data.get("prediction_id")
                top_factors = res_data.get("top_risk_factors", {})

                # ----------------------------------------------------
                # SECTION 1 : RÉSULTATS PRINCIPAUX
                # ----------------------------------------------------
                col1, col2, col3, col4 = st.columns(4)

                col1.metric(label="ID Entreprise", value=res_data.get("id_ent"))
                col2.metric(label="ID Prédiction (PostgreSQL)", value=f"#{pred_id}")
                col3.metric(label="Probabilité de Faillite", value=f"{prob * 100:.2f} %")
                
                if pred == 1:
                    col4.error(f"VERDICT : {status}")
                else:
                    col4.success(f"VERDICT : {status}")

                st.markdown("---")

                # ----------------------------------------------------
                # SECTION 2 : VISUALISATION DU SCORE DE RISQUE
                # ----------------------------------------------------
                col_left, col_right = st.columns([1, 1])

                with col_left:
                    st.subheader("🎯 Jauge de Risque Financier")
                    
                    fig_gauge = go.Figure(go.Indicator(
                        mode="gauge+number",
                        value=prob * 100,
                        domain={'x': [0, 1], 'y': [0, 1]},
                        title={'text': "Score de Risque (%)"},
                        gauge={
                            'axis': {'range': [0, 100]},
                            'bar': {'color': "#ef4444" if pred == 1 else "#10b981"},
                            'steps': [
                                {'range': [0, 30], 'color': "rgba(16, 185, 129, 0.2)"},
                                {'range': [30, 60], 'color': "rgba(245, 158, 11, 0.2)"},
                                {'range': [60, 100], 'color': "rgba(239, 68, 68, 0.2)"}
                            ],
                            'threshold': {
                                'line': {'color': "white", 'width': 4},
                                'thickness': 0.75,
                                'value': 50
                            }
                        }
                    ))
                    fig_gauge.update_layout(height=300, margin=dict(l=20, r=20, t=50, b=20))
                    st.plotly_chart(fig_gauge, use_container_width=True)

                # ----------------------------------------------------
                # SECTION 3 : EXPLICABILITÉ SHAP
                # ----------------------------------------------------
                with col_right:
                    st.subheader("🔍 Top Facteurs d'Impact (Explication SHAP)")
                    
                    if top_factors:
                        df_shap = pd.DataFrame(list(top_factors.items()), columns=["Ratio Financier", "Valeur SHAP"])
                        df_shap["Impact"] = df_shap["Valeur SHAP"].apply(
                            lambda x: "Augmente le risque 📈" if x > 0 else "Réduit le risque 📉"
                        )
                        
                        fig_shap = px.bar(
                            df_shap,
                            x="Valeur SHAP",
                            y="Ratio Financier",
                            orientation='h',
                            color="Valeur SHAP",
                            color_continuous_scale=["#10b981", "#ef4444"],
                            title="Impact SHAP sur la probabilité de faillite"
                        )
                        fig_shap.update_layout(height=300, margin=dict(l=20, r=20, t=50, b=20))
                        st.plotly_chart(fig_shap, use_container_width=True)
                    else:
                        st.info("Explications SHAP non disponibles pour cette requête.")

                # ----------------------------------------------------
                # SECTION 4 : DÉTAIL DES DONNÉES ENREGISTRÉES
                # ----------------------------------------------------
                with st.expander("📋 Détails JSON de la réponse API"):
                    st.json(res_data)

            else:
                st.error(f"Erreur API ({response.status_code}) : {response.text}")

        except Exception as e:
            st.error(f"Impossible de contacter l'API : {e}")

else:
    st.info("👈 Ajustez les ratios financiers dans le panneau latéral et cliquez sur **Analyser le Risque**.")