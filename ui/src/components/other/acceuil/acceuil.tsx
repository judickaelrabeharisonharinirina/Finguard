"use client";
import React, { useCallback, useEffect, useState } from "react";

/* ====================================================================================
 *  ACCUEIL FinGuard AI : fichier autonome (aucune autre dépendance)
 *  - Design : reproduction de la maquette Figma (repère 1920 x 1080, mis à l'échelle)
 *  - Données : API FastAPI (/api/dashboard) -> PostgreSQL, rafraîchies toutes les 30 s
 * ==================================================================================== */

// Récupère l'IP ou localhost actuel du navigateur (ex: 192.168.88.5 ou localhost)
const getApiUrl = () => {
  if (typeof window !== "undefined") {
    const hostname = window.location.hostname;
    // Si vous êtes sur l'IP du PC ou localhost, on garde la même IP avec le port 8003
    return `http://${hostname}:8003`;
  }
  return process.env.NEXT_PUBLIC_DASHBOARD_API_URL ?? "http://localhost:8003";
};

export const API_URL = getApiUrl();
const REFRESH_MS = 30000;
const FONT = 'Poppins, Inter, "Segoe UI", Arial, sans-serif';

const BLUE = "#0084FF"; // à risques
const VIOLET = "#0900FF"; // faibles risques
const GREY = "#64748B";
const INK = "#0F172A";

type DashboardData = {
  summary: {
    nombre_entreprises: number;
    nombre_predictions: number;
    entreprises_risquees: number;
    entreprises_stables: number;
    risque_moyen: number | null;
  };
  risk_distribution: { niveau_risque: string; nombre_predictions: number }[];
  predictions_over_time: { date_pred: string; nombre_predictions: number }[];
  shap_importance: { feature_nom: string; importance_shap: number }[];
  risk_evolution: { date_pred: string; risque_moyen: number }[];
};

const EMPTY_DATA: DashboardData = {
  summary: {
    nombre_entreprises: 0,
    nombre_predictions: 0,
    entreprises_risquees: 0,
    entreprises_stables: 0,
    risque_moyen: null,
  },
  risk_distribution: [],
  predictions_over_time: [],
  shap_importance: [],
  risk_evolution: [],
};

/* ------------------------------------------------------------------------------------
 *  Utilitaires
 * ------------------------------------------------------------------------------------ */
const num = (v: unknown): number => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};
const fmtInt = (v: unknown): string => num(v).toLocaleString("fr-FR");

const MOIS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
const MOIS_COURT = ["Janv.", "Févr.", "Mars", "Avr.", "Mai", "Juin", "Juil.", "Août", "Sept.", "Oct.", "Nov.", "Déc."];
const DAY = 86_400_000;

const toTs = (s: string): number => {
  const [y, m, d] = String(s).slice(0, 10).split("-").map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
};

/** Graduations "propres" de 0 à top (~count graduations) */
function niceScale(maxVal: number, count: number, integer: boolean) {
  const m = maxVal > 0 ? maxVal : 1;
  const raw = m / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  let step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag;
  if (integer) step = Math.max(1, Math.ceil(step));
  const topV = Math.ceil(m / step - 1e-9) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= topV + step / 1000; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  return { ticks, top: ticks[ticks.length - 1], step };
}
const fmtTick = (v: number, step: number): string => (step >= 1 ? String(Math.round(v)) : v.toFixed(step < 0.1 ? 2 : 1));

interface TimeAxis {
  frac: (t: number) => number;
  ticks: { f: number; label: string }[];
}

/** Axe temporel : un label par mois (>= 3 mois de données) sinon un label par jour (jj/mm) */
function buildTimeAxis(ts: number[]): TimeAxis {
  if (!ts.length) return { frac: () => 0.5, ticks: [] };
  const min = Math.min(...ts);
  const max = Math.max(...ts);
  const dMin = new Date(min);
  const dMax = new Date(max);
  const monthsSpan = (dMax.getUTCFullYear() - dMin.getUTCFullYear()) * 12 + (dMax.getUTCMonth() - dMin.getUTCMonth()) + 1;

  if (monthsSpan >= 3) {
    const start = Date.UTC(dMin.getUTCFullYear(), dMin.getUTCMonth(), 1);
    const end = Date.UTC(dMax.getUTCFullYear(), dMax.getUTCMonth() + 1, 1);
    const step = Math.ceil(monthsSpan / 12);
    const multiYear = dMin.getUTCFullYear() !== dMax.getUTCFullYear();
    const ticks: { f: number; label: string }[] = [];
    for (let i = 0; i < monthsSpan; i += step) {
      const t = Date.UTC(dMin.getUTCFullYear(), dMin.getUTCMonth() + i, 1);
      const d = new Date(t);
      const label = multiYear ? `${MOIS_COURT[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}` : MOIS[d.getUTCMonth()];
      ticks.push({ f: (t - start) / (end - start), label });
    }
    return { frac: (t) => (t - start) / (end - start), ticks };
  }

  const dd = (d: Date) => `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  if (max === min) return { frac: () => 0.5, ticks: [{ f: 0.5, label: dd(new Date(min)) }] };
  const spanD = Math.round((max - min) / DAY);
  const step = Math.max(1, Math.ceil((spanD + 1) / 8));
  const ticks: { f: number; label: string }[] = [];
  for (let i = 0; i <= spanD; i += step) {
    const t = min + i * DAY;
    ticks.push({ f: (t - min) / (max - min), label: dd(new Date(t)) });
  }
  return { frac: (t) => (t - min) / (max - min), ticks };
}

/** Courbe lissée (interpolation monotone : pas de dépassement entre les points) */
function monotonePath(p: { x: number; y: number }[]): string {
  const n = p.length;
  if (n === 0) return "";
  if (n === 1) return `M${p[0].x} ${p[0].y}`;
  const dx: number[] = [];
  const m: number[] = [];
  const t: number[] = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) {
    dx[i] = p[i + 1].x - p[i].x || 1e-6;
    m[i] = (p[i + 1].y - p[i].y) / dx[i];
  }
  t[0] = m[0];
  t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) {
      t[i] = 0;
      t[i + 1] = 0;
    } else {
      const a = t[i] / m[i];
      const b = t[i + 1] / m[i];
      const s = a * a + b * b;
      if (s > 9) {
        const tau = 3 / Math.sqrt(s);
        t[i] = tau * a * m[i];
        t[i + 1] = tau * b * m[i];
      }
    }
  }
  let d = `M${p[0].x} ${p[0].y}`;
  for (let i = 0; i < n - 1; i++) {
    d += ` C${p[i].x + dx[i] / 3} ${p[i].y + (t[i] * dx[i]) / 3} ${p[i + 1].x - dx[i] / 3} ${p[i + 1].y - (t[i + 1] * dx[i]) / 3} ${p[i + 1].x} ${p[i + 1].y}`;
  }
  return d;
}

/* ------------------------------------------------------------------------------------
 *  Courbe : axes (traits) + graduations + courbe. Axe X = date_pred.
 * ------------------------------------------------------------------------------------ */
interface Geo {
  x0: number; // x de l'axe vertical
  x1: number; // fin de l'axe horizontal
  yBase: number; // y de la valeur 0 (axe horizontal)
  yAxisTop: number; // haut de l'axe vertical
  yTop: number; // y de la plus haute graduation
  tickX: number; // x (aligné à droite) des graduations Y
  xLabelY: number; // baseline des labels de l'axe X
}

function LineChart({
  pts,
  geo,
  smooth,
  markers,
  integerY,
  ticksCount,
}: {
  pts: { date: string; value: number }[];
  geo: Geo;
  smooth: boolean;
  markers: boolean;
  integerY: boolean;
  ticksCount: number;
}) {
  const axes = (
    <path d={`M${geo.x0} ${geo.yAxisTop}V${geo.yBase}H${geo.x1}`} stroke="black" strokeOpacity={0.62} fill="none" />
  );

  if (!pts.length) {
    return (
      <g>
        {axes}
        <text x={(geo.x0 + geo.x1) / 2} y={(geo.yBase + geo.yTop) / 2} textAnchor="middle" fontSize={16} fill={GREY} fontFamily={FONT}>
          Aucune donnée
        </text>
      </g>
    );
  }

  const sorted = [...pts].sort((a, b) => toTs(a.date) - toTs(b.date));
  const axis = buildTimeAxis(sorted.map((p) => toTs(p.date)));
  const scale = niceScale(Math.max(0, ...sorted.map((p) => p.value)), ticksCount, integerY);

  const xAt = (f: number) => geo.x0 + 60 + f * (geo.x1 - geo.x0 - 80);
  const yAt = (v: number) => geo.yBase - (v / scale.top) * (geo.yBase - geo.yTop);
  const xy = sorted.map((p) => ({ x: xAt(axis.frac(toTs(p.date))), y: yAt(p.value), p }));
  const d = smooth ? monotonePath(xy) : xy.map((q, i) => `${i === 0 ? "M" : "L"}${q.x} ${q.y}`).join(" ");

  return (
    <g>
      {axes}
      {scale.ticks.map((v) => (
        <text key={`y${v}`} x={geo.tickX} y={yAt(v) + 3.5} textAnchor="end" fontSize={10} fill={GREY} fontFamily={FONT}>
          {fmtTick(v, scale.step)}
        </text>
      ))}
      {axis.ticks.map((t, i) => (
        <text key={`x${i}`} x={xAt(t.f)} y={geo.xLabelY} textAnchor="middle" fontSize={10} fill={GREY} fontFamily={FONT}>
          {t.label}
        </text>
      ))}
      {xy.length > 1 && <path d={d} stroke={BLUE} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" fill="none" />}
      {(markers || xy.length === 1) &&
        xy.map((q, i) => (
          <circle key={`c${i}`} cx={q.x} cy={q.y} r={5.80357} fill={BLUE}>
            <title>{`${q.p.date} : ${fmtTick(q.p.value, integerY ? 1 : 0.01)}`}</title>
          </circle>
        ))}
    </g>
  );
}

/* ------------------------------------------------------------------------------------
 *  Anneau (répartition des prédictions par niveau de risque)
 * ------------------------------------------------------------------------------------ */
const DONUT = { cx: 513, cy: 460, R: 115, r: 74, start: 12.3 };

function Donut({ risk, safe }: { risk: number; safe: number }) {
  const { cx, cy, R, r, start } = DONUT;
  const total = risk + safe;
  const pRisk = total ? risk / total : 0;
  const pSafe = total ? safe / total : 0;

  const pt = (rad: number, deg: number): [number, number] => {
    const a = (deg * Math.PI) / 180;
    return [cx + rad * Math.sin(a), cy - rad * Math.cos(a)];
  };
  const sector = (a0: number, spanDeg: number): string => {
    const span = Math.min(spanDeg, 359.99);
    const a1 = a0 + span;
    const large = span > 180 ? 1 : 0;
    const [x0, y0] = pt(R, a0);
    const [x1, y1] = pt(R, a1);
    const [x2, y2] = pt(r, a1);
    const [x3, y3] = pt(r, a0);
    return `M${x0} ${y0} A${R} ${R} 0 ${large} 1 ${x1} ${y1} L${x2} ${y2} A${r} ${r} 0 ${large} 0 ${x3} ${y3} Z`;
  };
  const spanSafe = 360 * pSafe;
  const spanRisk = 360 * pRisk;
  const pct = (p: number) => `${Math.round(p * 100)}%`;

  return (
    <g>
      {total === 0 && <circle cx={cx} cy={cy} r={(R + r) / 2} stroke="#E2E8F0" strokeWidth={R - r} fill="none" />}
      {spanSafe > 0 && (
        <path d={sector(start, spanSafe)} fill={VIOLET}>
          <title>{`Faibles risques : ${fmtInt(safe)} prédictions`}</title>
        </path>
      )}
      {spanRisk > 0 && (
        <path d={sector(start + spanSafe, spanRisk)} fill={BLUE}>
          <title>{`À risques : ${fmtInt(risk)} prédictions`}</title>
        </path>
      )}

      {/* traits de rappel + pourcentages (comme sur la maquette) */}
      <polyline points="694.5,363 658.8,363 607,392" stroke="#B3B3B3" strokeOpacity={0.5} fill="none" />
      <polyline points="289.5,432.5 337.7,432.5 397.5,464" stroke="#B3B3B3" strokeOpacity={0.5} fill="none" />
      <text x={284} y={439} textAnchor="end" fontSize={16} fill={GREY} fontFamily={FONT}>
        {pct(pRisk)}
      </text>
      <text x={701} y={369} textAnchor="start" fontSize={16} fill={GREY} fontFamily={FONT}>
        {pct(pSafe)}
      </text>
    </g>
  );
}

/* ------------------------------------------------------------------------------------
 *  Cartes du haut
 * ------------------------------------------------------------------------------------ */
const CARDS = [
  { x: 76, title: "Nombres d'entreprises", tx: 149.4, tw: 240.8 },
  { x: 429, title: "Nombres de prédictions", tx: 495.4, tw: 241.2 },
  { x: 781, title: "Entreprises risqués", tx: 859.4, tw: 190.4 },
  { x: 1134, title: "Entreprises stables", tx: 1211.4, tw: 190.4 },
  { x: 1486, title: "Taux de risques moyens", tx: 1553.6, tw: 249 },
];
const PANELS = [
  { x: 76, y: 302, w: 675, h: 282 },
  { x: 76, y: 658, w: 675, h: 366 },
  { x: 781, y: 302, w: 1027, h: 282 },
  { x: 781, y: 658, w: 1027, h: 366 },
];

const titleProps = { fontSize: 20, fontWeight: 600, fill: INK, fontFamily: FONT, lengthAdjust: "spacingAndGlyphs" as const };
const axisTitleProps = { fontSize: 12, fontWeight: 400, fill: "black", fontFamily: FONT, lengthAdjust: "spacingAndGlyphs" as const };

/* ------------------------------------------------------------------------------------
 *  Page
 * ------------------------------------------------------------------------------------ */
export default function Acceuil_card() {
  const [data, setData] = useState<DashboardData>(EMPTY_DATA);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    try {
      setError("");
      const response = await fetch(`${API_URL}/api/dashboard`, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });

      // 🔍 INTERCEPTION DU 401 : Session expirée ou invalide (après 8h)
      if (response.status === 401) {
        window.location.href = "/login"; // Remplace par "/login" si ta page de login est sur une route spécifique
        return;
      }

      if (!response.ok) throw new Error(`Erreur API : HTTP ${response.status}`);
      const result: DashboardData = await response.json();

      // Tous les facteurs SHAP (le dashboard n'en renvoie que 15)
      let shapData = result.shap_importance;
      try {
        const shapRes = await fetch(
          `${API_URL}/api/charts/shap-importance?limit=100`,
          {
            credentials: "include",
            cache: "no-store",
          }
        );

        // Vérification aussi sur l'appel SHAP par sécurité
        if (shapRes.status === 401) {
          window.location.href = "/";
          return;
        }

        if (shapRes.ok) shapData = await shapRes.json();
      } catch {
        // on garde les 15 du dashboard
      }

      setData({ ...EMPTY_DATA, ...result, shap_importance: shapData ?? [] });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les statistiques depuis la base de données PostgreSQL."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
    const interval = window.setInterval(() => void loadDashboard(), REFRESH_MS);
    const onFocus = () => void loadDashboard();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [loadDashboard]);

  const s = data.summary;
  const ph = loading ? "…" : "—";
  const cardValues = [
    fmtInt(s.nombre_entreprises), // COUNT(DISTINCT company.id_ent)
    fmtInt(s.nombre_predictions), // COUNT(prediction.id_pred)
    fmtInt(s.entreprises_risquees), // DISTINCTCOUNT(id_ent) où prediction_label = 1
    fmtInt(s.entreprises_stables), // DISTINCTCOUNT(id_ent) où prediction_label = 0
    s.risque_moyen == null ? "—" : `${(num(s.risque_moyen) * 100).toFixed(2).replace(".", ",")}%`, // AVERAGE(score_risque)
  ].map((v) => (loading ? ph : v));

  // Anneau : COUNTROWS(prediction) par niveau de risque
  let risk = 0;
  let safe = 0;
  data.risk_distribution.forEach((r) => {
    if (/faible/i.test(String(r.niveau_risque))) safe += num(r.nombre_predictions);
    else risk += num(r.nombre_predictions);
  });

  const predPts = data.predictions_over_time.map((r) => ({ date: String(r.date_pred), value: num(r.nombre_predictions) }));
  const riskPts = data.risk_evolution.map((r) => ({ date: String(r.date_pred), value: num(r.risque_moyen) }));
  const shapRows = [...data.shap_importance]
    .map((r) => ({ name: String(r.feature_nom), value: Math.abs(num(r.importance_shap)) }))
    .sort((a, b) => b.value - a.value);
  const shapMax = Math.max(0, ...shapRows.map((r) => r.value));

  return (
    <section style={{ width: "100%", background: "white" }}>
      {/* Poppins (police de la maquette) */}
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600&display=swap" rel="stylesheet" />
      <style>{`
        .fg-shap { width:100%; height:100%; overflow-y:auto; overflow-x:hidden; box-sizing:border-box;
                   scrollbar-width:thin; scrollbar-color:#A1A1A1 rgba(217,217,217,.28); }
        .fg-shap::-webkit-scrollbar { width:5px; }
        .fg-shap::-webkit-scrollbar-track { background:rgba(217,217,217,.28); border-radius:2.5px; }
        .fg-shap::-webkit-scrollbar-thumb { background:#A1A1A1; border-radius:2.5px; }
        .fg-row { display:flex; align-items:center; height:30.75px; }
        .fg-label { margin-left:4px; width:123px; flex:none; font:500 15px/1 ${FONT}; color:#000;
                    white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
        .fg-track { margin-left:4px; width:471px; flex:none; height:18px; }
        .fg-fill { height:18px; background:${BLUE}; border-radius:0 3px 3px 0; min-width:3px; }
      `}</style>

      <svg
        viewBox="0 0 1920 1080"
        preserveAspectRatio="xMidYMid meet"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ display: "block", width: "100%", height: "auto" }}
      >
        <defs>
          <filter id="fg-shadow" filterUnits="userSpaceOnUse" x="0" y="0" width="1920" height="1080" colorInterpolationFilters="sRGB">
            <feDropShadow in="SourceGraphic" dx="4" dy="4" stdDeviation="4" floodColor="#B3B3B3" floodOpacity="0.25" result="a" />
            <feDropShadow in="SourceGraphic" dx="-4" dy="-4" stdDeviation="4" floodColor="#B3B3B3" floodOpacity="0.25" result="b" />
            <feMerge>
              <feMergeNode in="a" />
              <feMergeNode in="b" />
            </feMerge>
          </filter>
        </defs>

        <rect width="1920" height="1080" fill="white" />

        {/* ===== Cadres (cartes + panneaux) avec la double ombre de la maquette ===== */}
        <g filter="url(#fg-shadow)">
          {CARDS.map((c) => (
            <rect key={c.x} x={c.x} y={99} width={322} height={129} rx={20} fill="white" />
          ))}
          {PANELS.map((p) => (
            <rect key={`${p.x}-${p.y}`} x={p.x} y={p.y} width={p.w} height={p.h} rx={5} fill="white" />
          ))}
        </g>

        {/* ===== Cartes du haut ===== */}
        <g aria-label="Icône entreprises">
          <path
            d="M127.167 124.25H119.333V120.333C119.333 118.179 117.571 116.417 115.417 116.417H95.8333C93.6792 116.417 91.9167 118.179 91.9167 120.333V153.625C91.9167 154.702 92.7979 155.583 93.875 155.583H129.125C130.202 155.583 131.083 154.702 131.083 153.625V128.167C131.083 126.012 129.321 124.25 127.167 124.25ZM127.167 151.667H95.8333V120.333H115.417V126.208C115.417 127.285 116.298 128.167 117.375 128.167H127.167V151.667Z"
            fill={INK}
          />
          <path
            d="M107.583 123.75H111.5V127.667H107.583V123.75ZM99.75 123.75H103.667V127.667H99.75V123.75ZM99.75 131.583H103.667V135.5H99.75V131.583ZM107.583 131.583H111.5V135.5H107.583V131.583ZM119.333 131.583H123.25V135.5H119.333V131.583ZM107.583 139.417H111.5V143.333H107.583V139.417ZM99.75 139.417H103.667V143.333H99.75V139.417ZM119.333 139.417H123.25V143.333H119.333V139.417Z"
            fill={INK}
          />
        </g>
        {CARDS.map((c, i) => (
          <g key={`card-${c.x}`}>
            <text x={c.tx} y={141} textLength={c.tw} {...titleProps}>
              {c.title}
            </text>
            <text x={c.x + 161} y={195} textAnchor="middle" fontSize={42} fontWeight={600} fill="black" fontFamily={FONT}>
              {cardValues[i]}
            </text>
          </g>
        ))}

        {/* ===== Panneau 1 : Répartitions des prédictions ===== */}
        <text x={101.4} y={335} textLength={288.8} {...titleProps}>
          Répartitions des prédictions
        </text>
        <Donut risk={risk} safe={safe} />
        <circle cx={100} cy={526} r={10} fill={BLUE} />
        <circle cx={100} cy={557} r={10} fill={VIOLET} />
        <text x={123.7} y={532} fontSize={16} fill={GREY} fontFamily={FONT}>
          à risques
        </text>
        <text x={123.7} y={563} fontSize={16} fill={GREY} fontFamily={FONT}>
          faibles risques
        </text>

        {/* ===== Panneau 2 : Facteurs SHAP (défilement interne) ===== */}
        <text x={101.4} y={694} textLength={513.3} {...titleProps}>
          Les Facteurs SHapley Additive exPlanations (SHAP)
        </text>
        {shapRows.length === 0 ? (
          <text x={414} y={880} textAnchor="middle" fontSize={16} fill={GREY} fontFamily={FONT}>
            {loading ? "Chargement…" : "Aucune donnée SHAP disponible."}
          </text>
        ) : (
          <foreignObject x={100} y={751} width={637} height={263}>
            <div className="fg-shap">
              {shapRows.map((r, i) => (
                <div className="fg-row" key={`${r.name}-${i}`} title={`${r.name} : ${r.value.toFixed(4)}`}>
                  <span className="fg-label">{r.name}</span>
                  <div className="fg-track">
                    <div className="fg-fill" style={{ width: shapMax > 0 ? (r.value / shapMax) * 471 : 3 }} />
                  </div>
                </div>
              ))}
            </div>
          </foreignObject>
        )}

        {/* ===== Panneau 3 : Evaluations des prédictions ===== */}
        <text x={810.4} y={335} textLength={279.7} {...titleProps}>
          Evaluations des prédictions
        </text>
        <text x={804.2} y={349} textLength={132.7} {...axisTitleProps}>
          Nombres de prédictions
        </text>
        <LineChart
          pts={predPts}
          geo={{ x0: 828.964, x1: 1673.38, yBase: 561, yAxisTop: 356.75, yTop: 377, tickX: 820.5, xLabelY: 577 }}
          smooth={false}
          markers
          integerY
          ticksCount={8}
        />
        <text x={1688.9} y={565} textLength={114.2} {...axisTitleProps}>
          Dates de prédictions
        </text>

        {/* ===== Panneau 4 : Possibilités de risques ===== */}
        <text x={810.4} y={694} textLength={221.2} {...titleProps}>
          Possibilités de risques
        </text>
        <text x={782.2} y={714} textLength={89} {...axisTitleProps}>
          Risques Moyens
        </text>
        <LineChart
          pts={riskPts}
          geo={{ x0: 832.402, x1: 1689.27, yBase: 982.683, yAxisTop: 718.2, yTop: 726, tickX: 821.5, xLabelY: 1002.4 }}
          smooth
          markers={false}
          integerY={false}
          ticksCount={7}
        />
        <text x={1704.4} y={988.3} textLength={114.2} {...axisTitleProps}>
          Dates de prédictions
        </text>

        {error && (
          <text x={76} y={1058} fontSize={14} fill="#EF4444" fontFamily={FONT}>
            {`API injoignable (${API_URL}) : ${error}`}
          </text>
        )}
      </svg>
    </section>
  );
}
