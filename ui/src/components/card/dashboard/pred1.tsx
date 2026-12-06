"use client";
import "./css/style.css"
import React, { useRef, useState } from "react";
import Image from "next/image";
import importIcon from "@/assets/icon/Group 68.png";

export type Metrics = {
  roaA: number;
  roaB: number;
  roaC: number;
  netIncomeEquity: number;
  debtRatio: number;
  operatingGrossMargin: number;
  currentRatio: number;
  quickRatio: number;
};

export const DEFAULT_METRICS: Metrics = {
  roaA: 0,
  roaB: 0,
  roaC: 0,
  netIncomeEquity: 0.88,
  debtRatio: 0,
  operatingGrossMargin: 0,
  currentRatio: 0.88,
  quickRatio: 0.1,
};

type Pred1Props = {
  metrics: Metrics;
  onMetricsChange: (metrics: Metrics) => void;
  onJsonFeaturesChange?: (
    features: Record<string, unknown> | null
  ) => void;
};

const ALIASES: Record<keyof Metrics, string[]> = {
  roaA: [
    "ROA(A) before interest and % after tax",
    "ROA(A)",
    "roaA",
  ],
  roaB: [
    "ROA(B) before interest and depreciation after tax",
    "ROA(B)",
    "roaB",
  ],
  roaC: [
    "ROA(C) before interest and depreciation before interest",
    "ROA(C)",
    "roaC",
  ],
  netIncomeEquity: [
    "Net Income to Stockholder's Equity",
    "Net income to stockholder's equity",
    "netIncomeEquity",
  ],
  debtRatio: ["Debt ratio %", "debtRatio"],
  operatingGrossMargin: [
    "Operating Gross Margin",
    "operatingGrossMargin",
  ],
  currentRatio: ["Current Ratio", "currentRatio"],
  quickRatio: ["Quick Ratio", "quickRatio"],
};

const METRIC_KEYS = Object.keys(ALIASES) as (keyof Metrics)[];

const FEATURE_NAMES = [
  "ROA(C) before interest and depreciation before interest",
  "ROA(A) before interest and % after tax",
  "ROA(B) before interest and depreciation after tax",
  "Operating Gross Margin",
  "Realized Sales Gross Margin",
  "Operating Profit Rate",
  "Pre-tax net Interest Rate",
  "After-tax net Interest Rate",
  "Non-industry income and expenditure/revenue",
  "Continuous interest rate (after tax)",
  "Operating Expense Rate",
  "Research and development expense rate",
  "Cash flow rate",
  "Interest-bearing debt interest rate",
  "Tax rate (A)",
  "Net Value Per Share (B)",
  "Net Value Per Share (A)",
  "Net Value Per Share (C)",
  "Persistent EPS in the Last Four Seasons",
  "Cash Flow Per Share",
  "Revenue Per Share (Yuan ¥)",
  "Operating Profit Per Share (Yuan ¥)",
  "Per Share Net profit before tax (Yuan ¥)",
  "Realized Sales Gross Profit Growth Rate",
  "Operating Profit Growth Rate",
  "After-tax Net Profit Growth Rate",
  "Regular Net Profit Growth Rate",
  "Continuous Net Profit Growth Rate",
  "Total Asset Growth Rate",
  "Net Value Growth Rate",
  "Total Asset Return Growth Rate Ratio",
  "Cash Reinvestment %",
  "Current Ratio",
  "Quick Ratio",
  "Interest Expense Ratio",
  "Total debt/Total net worth",
  "Debt ratio %",
  "Net worth/Assets",
  "Long-term fund suitability ratio (A)",
  "Borrowing dependency",
  "Contingent liabilities/Net worth",
  "Operating profit/Paid-in capital",
  "Net profit before tax/Paid-in capital",
  "Inventory and accounts receivable/Net value",
  "Total Asset Turnover",
  "Accounts Receivable Turnover",
  "Average Collection Days",
  "Inventory Turnover Rate (times)",
  "Fixed Assets Turnover Frequency",
  "Net Worth Turnover Rate (times)",
  "Revenue per person",
  "Operating profit per person",
  "Allocation rate per person",
  "Working Capital to Total Assets",
  "Quick Assets/Total Assets",
  "Current Assets/Total Assets",
  "Cash/Total Assets",
  "Quick Assets/Current Liability",
  "Cash/Current Liability",
  "Current Liability to Assets",
  "Operating Funds to Liability",
  "Inventory/Working Capital",
  "Inventory/Current Liability",
  "Current Liabilities/Liability",
  "Working Capital/Equity",
  "Current Liabilities/Equity",
  "Long-term Liability to Current Assets",
  "Retained Earnings to Total Assets",
  "Total income/Total expense",
  "Total expense/Assets",
  "Current Asset Turnover Rate",
  "Quick Asset Turnover Rate",
  "Working capitcal Turnover Rate",
  "Cash Turnover Rate",
  "Cash Flow to Sales",
  "Fixed Assets to Assets",
  "Current Liability to Liability",
  "Current Liability to Equity",
  "Equity to Long-term Liability",
  "Cash Flow to Total Assets",
  "Cash Flow to Liability",
  "CFO to Assets",
  "Cash Flow to Equity",
  "Current Liability to Current Assets",
  "Liability-Assets Flag",
  "Net Income to Total Assets",
  "Total assets to GNP price",
  "No-credit Interval",
  "Gross Profit to Sales",
  "Net Income to Stockholder's Equity",
  "Liability to Equity",
  "Degree of Financial Leverage (DFL)",
  "Interest Coverage Ratio (Interest expense to EBIT)",
  "Net Income Flag",
  "Equity to Liability",
];

export default function Pred1({
  metrics,
  onMetricsChange,
  onJsonFeaturesChange,
}: Pred1Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileMessage, setFileMessage] = useState("");

  const [features, setFeatures] = useState<Record<string, number>>(() =>
    Object.fromEntries(FEATURE_NAMES.map((name) => [name, 0]))
  );

  function updateFeature(name: string, value: number) {
    const safeValue = Math.min(1, Math.max(0, value));

    const nextFeatures = {
      ...features,
      [name]: safeValue,
    };

    setFeatures(nextFeatures);

    const nextMetrics = { ...metrics };

    for (const key of METRIC_KEYS) {
      if (ALIASES[key].includes(name)) {
        nextMetrics[key] = safeValue;
      }
    }

    onMetricsChange(nextMetrics);
    onJsonFeaturesChange?.(nextFeatures);
  }

  async function handleFileUpload(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      if (!file.name.toLowerCase().endsWith(".json")) {
        throw new Error("Veuillez sélectionner un fichier JSON.");
      }

      const parsed: unknown = JSON.parse(await file.text());

      if (
        !parsed ||
        typeof parsed !== "object" ||
        Array.isArray(parsed)
      ) {
        throw new Error("Le JSON doit contenir un objet.");
      }

      const root = parsed as Record<string, unknown>;
      const rawFeatures =
        root.features &&
        typeof root.features === "object" &&
        !Array.isArray(root.features)
          ? (root.features as Record<string, unknown>)
          : root;

      const { id_ent: _ignoredId, ...importedFeatures } = rawFeatures;
      const nextFeatures: Record<string, number> = {};

      for (const [name, rawValue] of Object.entries(importedFeatures)) {
        const value = Number(rawValue);

        if (
          rawValue === null ||
          rawValue === "" ||
          !Number.isFinite(value)
        ) {
          throw new Error(`Valeur numérique invalide pour : ${name}`);
        }

        nextFeatures[name] = value;
      }

      if (Object.keys(nextFeatures).length === 0) {
        throw new Error("Aucune caractéristique trouvée dans le JSON.");
      }

      setFeatures(nextFeatures);
      onJsonFeaturesChange?.(nextFeatures);

      const nextMetrics = { ...metrics };
      let matched = 0;

      for (const key of METRIC_KEYS) {
        const alias = ALIASES[key].find(
          (name) => nextFeatures[name] !== undefined
        );

        if (alias === undefined) continue;

        nextMetrics[key] = Math.min(
          1,
          Math.max(0, nextFeatures[alias])
        );

        matched++;
      }

      onMetricsChange(nextMetrics);
      setFileMessage(
        `${file.name} importé : ${Object.keys(nextFeatures).length} caractéristiques, ${matched} métriques synchronisées.`
      );
    } catch (error) {
      setFileMessage(
        error instanceof Error
          ? error.message
          : "Impossible de lire le fichier JSON."
      );
    } finally {
      event.target.value = "";
    }
  }

  return (
    <section
      className="relative h-[516px] w-[859px] overflow-hidden rounded-[20px] bg-white shadow-sm"
      style={{ fontFamily: "'Poppins', sans-serif" }}
    >
      {/* Cadre des jauges verticales */}
      <div
        className="absolute left-[5px] right-[5px] top-[5px] h-[365px] overflow-x-auto overflow-y-hidden border-[6px] border-[#F1F5F9] bg-white rounded-[16px]"
        style={{
          scrollbarWidth: "thin",
          scrollbarColor: "#CBD5E1 #F1F5F9",
        }}
      >
        <div className="flex h-full min-w-max items-center gap-[16px] px-[20px] py-[10px]">
          {Object.entries(features).map(([name, value]) => (
            <Gauge
              key={name}
              name={name}
              value={value}
              onChange={(nextValue) => updateFeature(name, nextValue)}
            />
          ))}
        </div>
      </div>

      {/* Zone d'importation */}
      <div className="absolute bottom-[10px] left-[5px] right-[5px] h-[115px] rounded-[17px] bg-[#F8FAFC] border border-[#E2E8F0] px-[20px] py-[10px]">
        <h3 className="m-0 inline-block border-b border-[#000] pb-[2px] text-[18px] font-semibold text-black" style={{ fontFamily: "'Poppins', sans-serif" }}>
          Téléversements des données
        </h3>

        <p className="absolute left-[20px] top-[48px] m-0 max-w-[490px] text-[13px] leading-[18px] text-black/70" style={{ fontFamily: "'Poppins', sans-serif" }}>
          Importez votre fichier JSON pour renseigner automatiquement
          les caractéristiques financières.
        </p>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="absolute right-[20px] top-[50px] flex h-[38px] items-center justify-center gap-[8px] rounded-[14px] bg-[#315CDE] px-[18px] text-[15px] font-semibold text-white shadow-md transition-colors hover:bg-[#254CC4]"
          style={{ fontFamily: "'Poppins', sans-serif" }}
        >
          Importer
          <Image
            src={importIcon}
            alt=""
            width={18}
            height={18}
            className="h-[18px] w-[18px] object-contain"
          />
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleFileUpload}
          className="hidden"
        />

        {fileMessage && (
          <p
            role="status"
            className="absolute bottom-[2px] left-[20px] right-[20px] truncate text-[10px] text-black/60"
            style={{ fontFamily: "'Poppins', sans-serif" }}
            title={fileMessage}
          >
            {fileMessage}
          </p>
        )}
      </div>
    </section>
  );
}

function Gauge({
  name,
  value,
  onChange,
}: {
  name: string;
  value: number;
  onChange: (value: number) => void;
}) {
  const safeValue = Math.min(1, Math.max(0, value));
  const [inputValue, setInputValue] = useState(value.toFixed(4));

  React.useEffect(() => {
    setInputValue(value.toFixed(4));
  }, [value]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setInputValue(raw);

    const num = parseFloat(raw);
    if (!isNaN(num)) {
      onChange(Math.min(1, Math.max(0, num)));
    }
  };

  return (
    <div
      className="relative flex h-[330px] w-[90px] flex-shrink-0 flex-col items-center justify-between p-3 bg-[#F8FAFC] rounded-[24px] shadow-sm border border-slate-200"
      style={{ fontFamily: "'Poppins', sans-serif" }}
      title={name}
    >
      {/* Nom vertical sur le côté gauche */}
      <div className="h-[210px] w-full flex items-center justify-start overflow-hidden px-1">
        <span 
          className="text-[11px] font-medium text-black tracking-wide truncate max-h-full"
          style={{
            writingMode: "vertical-rl",
            transform: "rotate(180deg)",
            fontFamily: "'Poppins', sans-serif",
          }}
          title={name}
        >
          {name}
        </span>
      </div>

      {/* Rail vertical de la jauge au centre */}
      <div className="absolute left-[52px] top-[20px] h-[210px] w-[14px] flex items-center justify-center">
        {/* Fond du rail gris clair */}
        <div className="absolute inset-y-0 w-[6px] rounded-full bg-slate-200 overflow-hidden shadow-inner">
          {/* Remplissage bleu */}
          <div
            className="absolute bottom-0 w-full bg-[#315CDE] transition-all duration-75 rounded-b-full"
            style={{
              height: `${safeValue * 100}%`,
            }}
          />
        </div>

        {/* Curseur égaliseur interactif */}
        <input
          type="range"
          min="0"
          max="1"
          step="0.0001"
          value={safeValue}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label={`${name}: ${value}`}
          className="vertical-equalizer absolute inset-0 z-30 m-0 h-full w-full cursor-pointer"
          style={{
            writingMode: "vertical-lr",
            direction: "rtl",
            appearance: "none",
            WebkitAppearance: "none",
            background: "transparent",
          }}
        />
      </div>

      {/* Carré blanc en bas pour saisir la valeur */}
      <div className="w-full mt-2 flex justify-center">
        <div className="w-[72px] h-[34px] bg-white rounded-[12px] shadow-sm border border-slate-300 flex items-center justify-center px-1">
          <input
            type="number"
            min="0"
            max="1"
            step="any"
            value={inputValue}
            onChange={handleInputChange}
            className="w-full text-center text-[11px] font-bold text-black bg-transparent focus:outline-none tabular-nums"
            style={{ fontFamily: "'Poppins', sans-serif" }}
          />
        </div>
      </div>

      <style jsx>{`
        .vertical-equalizer::-webkit-slider-runnable-track {
          width: 6px;
          background: transparent;
          border: none;
        }

        .vertical-equalizer::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 22px;
          height: 12px;
          border: 1.5px solid #1e293b;
          border-radius: 4px;
          background: #1e293b;
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.15);
          cursor: grab;
        }

        .vertical-equalizer::-webkit-slider-thumb:hover {
          background: #315cde;
          border-color: #315cde;
        }

        .vertical-equalizer::-moz-range-track {
          width: 6px;
          background: transparent;
          border: none;
        }

        .vertical-equalizer::-moz-range-thumb {
          width: 22px;
          height: 12px;
          border: 1.5px solid #1e293b;
          border-radius: 4px;
          background: #1e293b;
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.15);
          cursor: grab;
        }
      `}</style>
    </div>
  );
}