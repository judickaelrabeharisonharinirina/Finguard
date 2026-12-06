"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import "./css/style.css"
import Pred1, {
  DEFAULT_METRICS,
  type Metrics,
} from "./pred1";

import Pred3, {
  type Entreprise,
} from "./pred3";

import Pred2 from "./pred2";

const Pred4 = dynamic(
  () => import("@/src/components/card/dashboard/pred4"),
  { ssr: false }
);
const getApiUrl = () => {
  if (typeof window !== "undefined") {
    const hostname = window.location.hostname;
    // Si vous êtes sur l'IP du PC ou localhost, on garde la même IP avec le port 8003
    return `http://${hostname}:8000/predict`;
  }
  return process.env.NEXT_PUBLIC_PREDICTION_API_URL ?? "http://localhost:8000/predict";
};

export const PREDICTION_API_URL = getApiUrl();
type PredictionResponse = {
  id_ent?: number;
  prediction_id?: number;
  prediction?: number;
  bankruptcy_status?: string;
  probability?: number;
  top_risk_factors?: Record<string, number>;
  detail?: string;
};

export default function PredictionWorkspace() {
  const [selectedCompany, setSelectedCompany] =
    useState<Entreprise | null>(null);

  const [metrics, setMetrics] =
    useState<Metrics>(DEFAULT_METRICS);

  const [jsonFeatures, setJsonFeatures] =
    useState<Record<string, unknown> | null>(null);

  const [result, setResult] =
    useState<PredictionResponse | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  /**
   * Prépare les données des curseurs.
   * Utilisées uniquement si aucun JSON n'a été importé.
   */
  function buildFeatures(): Record<string, number> {
    return {
      "ROA(A) before interest and % after tax": metrics.roaA,
      "ROA(B) before interest and depreciation after tax": metrics.roaB,
      "ROA(C) before interest and depreciation before interest":
        metrics.roaC,
      "Net income to stockholder's equity": metrics.netIncomeEquity,
      "Debt ratio %": metrics.debtRatio,
      "Operating Gross Margin": metrics.operatingGrossMargin,
      "Current Ratio": metrics.currentRatio,
      "Quick Ratio": metrics.quickRatio,
    };
  }

  async function launchPrediction() {
    if (loading) return;

    if (!selectedCompany) {
      setError(
        "Sélectionnez d'abord une entreprise dans le tableau"
      );
      setResult(null);
      return;
    }

    setLoading(true);
    setError("");
    setResult(null);

    try {
      /*
       * Si un JSON a été importé, on conserve ses noms
       * et ses valeurs sans les écraser avec les curseurs.
       *
       * Sinon, on utilise les huit valeurs des curseurs.
       */
      const features: Record<string, unknown> =
        jsonFeatures !== null
          ? { ...jsonFeatures }
          : buildFeatures();

      const payload = {
        id_ent: selectedCompany.id_ent,
        features,
      };

      console.log(
        "Entreprise sélectionnée :",
        selectedCompany
      );

      console.log(
        "Features envoyées à l'API :",
        features
      );

      const response = await fetch(PREDICTION_API_URL, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        const detail =
          typeof data?.detail === "string"
            ? data.detail
            : JSON.stringify(data?.detail ?? data);

        throw new Error(
          detail || "La prédiction a échoué."
        );
      }

      setResult(data as PredictionResponse);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Impossible de contacter l'API de prédiction."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <section className="dashboard-top">
        {/* Pred1 : grand bloc à gauche */}
        <div className="dashboard-pred1">
          <Pred1
            metrics={metrics}
            onMetricsChange={setMetrics}
            onJsonFeaturesChange={setJsonFeatures}
          />
        </div>

        {/* Partie droite */}
        <div className="dashboard-right">
          {/* Pred2 : rectangle en haut à droite */}
          <div className="dashboard-pred2">
            <Pred2 />
          </div>

          {/* Pred4 : résultat et bouton de prédiction */}
          <div className="dashboard-pred4">
            <Pred4
              onLaunchPrediction={launchPrediction}
              loading={loading}
              error={error}
              result={result}
              companyName={selectedCompany?.nom_ent ?? ""}
            />
          </div>
        </div>
      </section>

      {/* Pred3 : grand rectangle en bas */}
      <section className="dashboard-pred3">
        <Pred3
          onSelectEntreprise={(entreprise) => {
            setSelectedCompany(entreprise);
            setResult(null);
            setError("");
          }}
        />
      </section>
    </>
  );
}
