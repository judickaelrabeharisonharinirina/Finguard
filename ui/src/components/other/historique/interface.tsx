"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";

/* ====================================================================================
 *  HISTORIQUE FinGuard AI : fichier autonome (Next.js, App Router)
 *  - Design : reproduction du SVG "Slide 16:9 - 3" (repère 1920 x 1080, mis à l'échelle)
 *  - Données : API FastAPI "Historique" (api.py, port 8004) -> PostgreSQL
 * ==================================================================================== */

const getApiUrl = () => {
  if (typeof window !== "undefined") {
    const hostname = window.location.hostname;
    // Si vous êtes sur l'IP du PC ou localhost, on garde la même IP avec le port 8003
    return `http://${hostname}:8004`;
  }
  return process.env.NEXT_PUBLIC_HISTORIQUE_API_URL ?? "http://localhost:8004";
};

export const API_URL = getApiUrl();
const REFRESH_MS = 30000;
const FONT = 'Poppins, Inter, "Segoe UI", Arial, sans-serif';

const BLUE = "#0084FF";
const GREY = "#64748B";
const RED = "#FF0000";
const ORANGE = "#FFA500";
const GREEN = "#3CFF00";
const GREEN_RING = "#00FF00";
const DARK = "#1E1E1E";

type Niveau = "risque" | "neutre" | "peu_risque";

interface Entreprise {
  id_ent: number;
  nom: string;
}
interface HistRow {
  id_hist: number;
  nom_ent: string | null;
  date_pred: string | null;
  seuil_utiliser: number | null;
  score_risque: number | null; // en %
  prediction_label: number | null;
  top_factor_1: string | null;
  top_factor_2: string | null;
  top_factor_3: string | null;
  niveau: Niveau | null;
  seuil_niveau: Niveau | null;
  estimation: string | null;
}
interface Facteur {
  feature_nom: string;
  valeur: number | string;
}
interface CountPoint {
  date_pred: string;
  nombre_predictions: number | string;
}
interface RiskPoint {
  date_pred: string;
  risque_moyen: number | string;
}

export interface HistoriqueViewProps {
  entreprises: Entreprise[];
  selected: number | null;
  onSelect: (id: number) => void;
  niveau: Niveau;
  onNiveau: (n: Niveau) => void;
  rows: HistRow[];
  facteurs: Facteur[];
  predictions: CountPoint[];
  risques: RiskPoint[];
  loading: boolean;
  error: string;
  onDelete: (row: HistRow) => void;
}

/* ------------------------------------------------------------------------------------
 *  Utilitaires
 * ------------------------------------------------------------------------------------ */
const num = (v: unknown): number => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};
const fmtDate = (iso: string | null): string => {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y.slice(2)}`;
};
const fmtSeuil = (v: number | null): string => (v == null ? "—" : num(v).toFixed(2).replace(".", ","));
const short = (s: string, max: number) => (s.length > max ? s.slice(0, max - 1) + "…" : s);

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
const fmtTick = (v: number, step: number, comma = false): string => {
  const s = step >= 1 ? String(Math.round(v)) : v.toFixed(step < 0.1 ? 2 : 1);
  return comma ? s.replace(".", ",") : s;
};

interface TimeAxis {
  frac: (t: number) => number;
  ticks: { f: number; label: string }[];
}
/** Axe temporel : un label par mois (>= 3 mois de données), sinon un label par jour (jj/mm) */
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

/* ------------------------------------------------------------------------------------
 *  Graphiques (SVG, repère 1920 x 1080 = coordonnées du design)
 * ------------------------------------------------------------------------------------ */
const T12 = { fontSize: 12, fill: "black", fontFamily: FONT } as const;
const TITLE = { fontSize: 16, fontWeight: 600, fill: "black", fontFamily: FONT } as const;

interface Geo {
  x0: number;
  x1: number;
  yBase: number;
  yAxisTop: number;
  yTop: number;
  tickX: number;
  xLabelY: number;
}

function LineChart({
  pts,
  geo,
  integerY,
  ticksCount,
  markers,
}: {
  pts: { date: string; value: number }[];
  geo: Geo;
  integerY: boolean;
  ticksCount: number;
  markers: boolean;
}) {
  const axes = <path d={`M${geo.x0} ${geo.yAxisTop}V${geo.yBase}H${geo.x1}`} stroke="black" strokeOpacity={0.62} fill="none" />;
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
  const d = xy.map((q, i) => `${i === 0 ? "M" : "L"}${q.x} ${q.y}`).join(" ");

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
          <g key={`c${i}`} style={{ pointerEvents: "auto" }}>
            <title>{`${fmtDate(q.p.date)} : ${fmtTick(q.p.value, integerY ? 1 : 0.01)}`}</title>
            <circle cx={q.x} cy={q.y} r={5.80357} fill={BLUE} />
          </g>
        ))}
    </g>
  );
}

const BAR_X = 203;
const BAR_W = 475;
const BAR_H = 18;
const BAR_TOP0 = 712;
const BAR_PITCH = 30.7;
const BAR_SLOTS = 11;
const AXIS_Y = 1049.77;

function barPath(y: number, w: number): string {
  const r = Math.min(3, w);
  const x1 = BAR_X + w;
  return `M${BAR_X} ${y}H${x1 - r}A${r} ${r} 0 0 1 ${x1} ${y + r}V${y + BAR_H - r}A${r} ${r} 0 0 1 ${x1 - r} ${y + BAR_H}H${BAR_X}Z`;
}

function FacteursChart({ data }: { data: Facteur[] }) {
  const bars = data
    .map((f) => ({ name: String(f.feature_nom), v: Math.abs(num(f.valeur)) }))
    .sort((a, b) => b.v - a.v)
    .slice(0, BAR_SLOTS);
  const scale = niceScale(Math.max(0, ...bars.map((b) => b.v)), 2, false);
  const xAt = (v: number) => BAR_X + (v / scale.top) * BAR_W;

  return (
    <g>
      <text x={82} y={656} {...TITLE}>
        Les Facteurs Principaux
      </text>
      <text x={81} y={689} {...T12}>
        Nom des features
      </text>
      <line x1={202.998} y1={AXIS_Y} x2={702.002} y2={AXIS_Y} stroke="#A1A1A1" strokeWidth={0.5} />
      <text x={697} y={1066} {...T12}>
        Valeurs
      </text>
      {bars.length === 0 ? (
        <text x={405} y={880} textAnchor="middle" fontSize={16} fill={GREY} fontFamily={FONT}>
          Aucune donnée pour ce niveau de risque
        </text>
      ) : (
        <>
          {scale.ticks.map((v) => (
            <text key={`t${v}`} x={xAt(v)} y={1067} textAnchor="middle" fontSize={10} fill={GREY} fontFamily={FONT}>
              {fmtTick(v, scale.step, true)}
            </text>
          ))}
          {bars.map((b, i) => {
            const y = BAR_TOP0 + i * BAR_PITCH;
            const w = Math.max(2, (b.v / scale.top) * BAR_W);
            return (
              <g key={`${b.name}-${i}`} style={{ pointerEvents: "auto" }}>
                <title>{`${b.name} : ${b.v.toFixed(4)}`}</title>
                <path d={barPath(y, w)} fill={BLUE} />
                <text x={76} y={y + BAR_H / 2 + 5.5} fontSize={16} fontWeight={500} fill="black" fontFamily={FONT}>
                  {short(b.name, 13)}
                </text>
              </g>
            );
          })}
        </>
      )}
    </g>
  );
}

/* ------------------------------------------------------------------------------------
 *  Icônes du tableau
 * ------------------------------------------------------------------------------------ */
function RiskIcon({ niveau }: { niveau: Niveau | null }) {
  const color = niveau === "risque" ? RED : niveau === "peu_risque" ? GREEN_RING : ORANGE;
  return (
    <svg width={22} height={22} viewBox="0 0 22 22" fill="none" aria-hidden>
      <circle cx={11} cy={11} r={10} stroke={color} strokeWidth={2} />
      {niveau === "risque" && <path d="M7.5 7.5l7 7M14.5 7.5l-7 7" stroke={color} strokeWidth={2} strokeLinecap="round" />}
      {niveau === "peu_risque" && <path d="M6.5 11.5l3.2 3.2 6-6.4" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />}
      {niveau !== "risque" && niveau !== "peu_risque" && <path d="M6.5 11h9" stroke={color} strokeWidth={2} strokeLinecap="round" />}
    </svg>
  );
}
function SeuilIcon({ niveau }: { niveau: Niveau | null }) {
  const color = niveau === "risque" ? RED : niveau === "peu_risque" ? GREEN : ORANGE;
  return (
    <svg width={26} height={26} viewBox="0 0 26 26" fill="none" aria-hidden>
      <circle cx={13} cy={13} r={13} fill={color} />
      {niveau === "risque" && <path d="M13 19V8M8.5 12.5L13 8l4.5 4.5" stroke="white" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />}
      {niveau === "peu_risque" && <path d="M13 7v11M8.5 13.5L13 18l4.5-4.5" stroke="white" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />}
      {niveau !== "risque" && niveau !== "peu_risque" && <path d="M7.5 13h11" stroke="white" strokeWidth={2.4} strokeLinecap="round" />}
    </svg>
  );
}

/* ------------------------------------------------------------------------------------
 *  Mise à l'échelle : le design est dessiné en 1920 x 1080 puis adapté à la largeur
 * ------------------------------------------------------------------------------------ */
function Stage({ children }: { children: React.ReactNode }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const update = () => setScale(el.clientWidth / 1920);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={hostRef} style={{ width: "100%", position: "relative", overflow: "hidden", height: scale ? 1080 * scale : undefined, aspectRatio: scale ? undefined : "16 / 9", background: "white" }}>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: 1920,
          height: 1080,
          transform: `scale(${scale || 0.0001})`,
          transformOrigin: "top left",
          background: "white",
          fontFamily: FONT,
          visibility: scale ? "visible" : "hidden",
        }}
      >
        {children}
      </div>
    </div>
  );
}

const SHADOW = "4px 4px 8px rgba(179,179,179,.25), -4px -4px 8px rgba(179,179,179,.25)";
const abs = (left: number, top: number, width: number, height: number): React.CSSProperties => ({ position: "absolute", left, top, width, height });

/* Colonnes du tableau : positions x du design (repère 1920) */
const BODY_X0 = 75;
const cols = {
  date: { left: 100, width: 144 }, // centre 172
  ent: { left: 288, width: 181 }, // centre 378
  risque: { left: 495, width: 100 }, // centre 545
  seuil: { left: 640, width: 100 }, // centre 690
  f1: { left: 823, width: 215 },
  f2: { left: 1063, width: 215 },
  f3: { left: 1303, width: 215 },
  est: { left: 1577, width: 130 },
  btn: { left: 1712, width: 123 },
};
const colStyle = (c: { left: number; width: number }, offset = BODY_X0): React.CSSProperties => ({
  position: "absolute",
  left: c.left - offset,
  width: c.width,
  top: 0,
  bottom: 0,
  display: "flex",
  alignItems: "center",
});
const ellipsis: React.CSSProperties = { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 };

const HEADERS: { label: string; left: number; width: number; align: "left" | "center" }[] = [
  { label: "Dates", left: 100, width: 148, align: "center" },
  { label: "Entreprises", left: 288, width: 181, align: "center" },
  { label: "Risques", left: 478, width: 100, align: "center" },
  { label: "Seuils", left: 638, width: 100, align: "center" },
  { label: "Facteurs1", left: 823, width: 215, align: "left" },
  { label: "Facteurs2", left: 1063, width: 215, align: "left" },
  { label: "Facteurs3", left: 1303, width: 215, align: "left" },
  { label: "Estimations", left: 1543, width: 160, align: "left" },
];

const NIVEAUX: { key: Niveau; label: string }[] = [
  { key: "neutre", label: "Neutre" },
  { key: "risque", label: "Risqué" },
  { key: "peu_risque", label: "Peu de risque" },
];

/* ------------------------------------------------------------------------------------
 *  Vue (pure) : tout le rendu, piloté par les props
 * ------------------------------------------------------------------------------------ */
export function HistoriqueView(p: HistoriqueViewProps) {
  const single = p.entreprises.length === 1;
  const countPts = p.predictions.map((r) => ({ date: String(r.date_pred), value: num(r.nombre_predictions) }));
  const riskPts = p.risques.map((r) => ({ date: String(r.date_pred), value: num(r.risque_moyen) }));

  return (
    <Stage>
      <style>{`
        .hq-btn { cursor:pointer; border:0; font-family:${FONT}; }
        .hq-del { background:${BLUE}; color:#fff; width:123px; height:45px; border-radius:10px; font-size:16px; font-weight:500;
                  box-shadow:${SHADOW}; transition:filter .15s; }
        .hq-del:hover { filter:brightness(.92); }
        .hq-scroll { scrollbar-width:thin; scrollbar-color:#A1A1A1 rgba(217,217,217,.28); }
        .hq-scroll::-webkit-scrollbar { width:5px; height:5px; }
        .hq-scroll::-webkit-scrollbar-track { background:rgba(217,217,217,.28); border-radius:2.5px; }
        .hq-scroll::-webkit-scrollbar-thumb { background:#A1A1A1; border-radius:2.5px; }
        .hq-tabs { scrollbar-width:none; }
        .hq-tabs::-webkit-scrollbar { display:none; }
      `}</style>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600&display=swap" rel="stylesheet" />

      {/* ===== Cartes blanches (double ombre du design) ===== */}
      <div style={{ ...abs(72, 131, 1776, 409), background: "white", boxShadow: SHADOW }} />
      <div style={{ ...abs(72, 636, 667, 439), background: "white", borderRadius: 5, boxShadow: SHADOW }} />
      <div style={{ ...abs(772, 551, 1076, 260), background: "white", borderRadius: 5, boxShadow: SHADOW }} />
      <div style={{ ...abs(772, 820, 1076, 255), background: "white", borderRadius: 5, boxShadow: SHADOW }} />

      {/* ===== Barre des entreprises (sélection obligatoire) ===== */}
      <div
        className="hq-tabs"
        role="tablist"
        aria-label="Entreprises"
        style={{ ...abs(72, 25, 1776, 68), background: "#D9D9D9", borderRadius: 20, display: "flex", padding: "6px 7px", boxSizing: "border-box", overflowX: "auto" }}
      >
        {p.entreprises.map((e) => {
          const active = e.id_ent === p.selected;
          return (
            <button
              key={e.id_ent}
              role="tab"
              aria-selected={active}
              disabled={single}
              className="hq-btn"
              onClick={() => !active && p.onSelect(e.id_ent)}
              title={e.nom}
              style={{
                flex: "1 0 200px",
                height: 56,
                borderRadius: 20,
                background: active ? "white" : "transparent",
                color: "black",
                fontSize: active ? 20 : 16,
                fontWeight: 400,
                ...ellipsis,
                padding: "0 12px",
                cursor: single || active ? "default" : "pointer",
              }}
            >
              {e.nom}
            </button>
          );
        })}
        {p.entreprises.length === 0 && (
          <div style={{ margin: "auto", color: GREY, fontSize: 16 }}>{p.loading ? "Chargement…" : "Aucune entreprise"}</div>
        )}
      </div>

      {/* ===== Tableau ===== */}
      {HEADERS.map((h) => (
        <div
          key={h.label}
          style={{ ...abs(h.left, 147, h.width, 40), lineHeight: "40px", fontSize: 24, fontWeight: 600, color: GREY, textAlign: h.align, whiteSpace: "nowrap" }}
        >
          {h.label}
        </div>
      ))}
      <div style={{ ...abs(75, 202, 1770, 4), background: GREY }} />

      <div className="hq-scroll" style={{ ...abs(BODY_X0, 206, 1770, 334), overflowY: "auto", overflowX: "hidden" }}>
        {p.rows.length === 0 && (
          <div style={{ height: 120, display: "flex", alignItems: "center", justifyContent: "center", color: GREY, fontSize: 18 }}>
            {p.loading ? "Chargement…" : "Aucun historique pour cette entreprise."}
          </div>
        )}
        {p.rows.map((r, i) => (
          <div
            key={r.id_hist}
            style={{
              position: "relative",
              height: i === 0 ? 62.75 : 58,
              paddingTop: i === 0 ? 4.75 : 0,
              boxSizing: "border-box",
              borderBottom: "0.5px solid #A1A1A1",
              fontSize: 16,
              color: "black",
            }}
          >
            <div style={{ position: "absolute", left: 0, right: 0, top: i === 0 ? 4.75 : 0, bottom: 0 }}>
              <div style={{ ...colStyle(cols.date), justifyContent: "center" }}>{fmtDate(r.date_pred)}</div>
              <div style={{ ...colStyle(cols.ent), justifyContent: "center" }} title={r.nom_ent ?? ""}>
                <span style={ellipsis}>{r.nom_ent ?? "—"}</span>
              </div>
              <div style={{ ...colStyle(cols.risque), justifyContent: "center", gap: 12 }}>
                <span>{r.score_risque == null ? "—" : `${Math.round(r.score_risque)}%`}</span>
                <RiskIcon niveau={r.niveau} />
              </div>
              <div style={{ ...colStyle(cols.seuil), justifyContent: "center", gap: 13 }}>
                <span>{fmtSeuil(r.seuil_utiliser)}</span>
                <SeuilIcon niveau={r.seuil_niveau} />
              </div>
              {([cols.f1, cols.f2, cols.f3] as const).map((c, k) => {
                const v = [r.top_factor_1, r.top_factor_2, r.top_factor_3][k];
                return (
                  <div key={k} style={colStyle(c)} title={v ?? ""}>
                    <span style={ellipsis}>{v ?? "—"}</span>
                  </div>
                );
              })}
              <div style={{ ...colStyle(cols.est), color: r.prediction_label === 1 ? RED : GREEN }}>{r.estimation ?? "—"}</div>
              <div style={colStyle(cols.btn)}>
                <button className="hq-btn hq-del" onClick={() => p.onDelete(r)} aria-label={`Supprimer l'entrée ${r.id_hist}`}>
                  supprimer
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* ===== Choix du niveau (un seul à la fois) ===== */}
      <div
        role="radiogroup"
        aria-label="Niveau de risque"
        style={{ ...abs(72, 563, 664, 50), background: "white", borderRadius: 10, boxShadow: SHADOW, display: "flex", boxSizing: "border-box", padding: "3px 4px" }}
      >
        {NIVEAUX.map((n) => {
          const active = p.niveau === n.key;
          return (
            <button
              key={n.key}
              role="radio"
              aria-checked={active}
              className="hq-btn"
              onClick={() => p.onNiveau(n.key)}
              style={{ flex: 1, height: 44, borderRadius: 10, background: active ? DARK : "transparent", color: active ? "white" : "black", fontSize: 16, fontWeight: 600 }}
            >
              {n.label}
            </button>
          );
        })}
      </div>

      {/* ===== Graphiques ===== */}
      <svg width={1920} height={1080} viewBox="0 0 1920 1080" fill="none" style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}>
        <FacteursChart data={p.facteurs} />

        <text x={780} y={571} {...TITLE}>
          Visionnages de l&apos;évolution des prédictions
        </text>
        <text x={814} y={591.5} {...T12}>
          Prédictions
        </text>
        <text x={1704} y={792} {...T12}>
          Dates de prédictions
        </text>
        <LineChart
          pts={countPts}
          geo={{ x0: 844, x1: 1688, yBase: 788, yAxisTop: 595, yTop: 614, tickX: 836.5, xLabelY: 803 }}
          integerY
          ticksCount={8}
          markers={countPts.length <= 31}
        />

        <text x={781} y={840} {...TITLE}>
          Visionnages des possibles risques
        </text>
        <text x={785} y={857} {...T12}>
          Risques Moyens
        </text>
        <text x={1707} y={1058} {...T12}>
          Dates de prédictions
        </text>
        <LineChart
          pts={riskPts}
          geo={{ x0: 835, x1: 1692, yBase: 1051, yAxisTop: 857, yTop: 864, tickX: 825.5, xLabelY: 1068 }}
          integerY={false}
          ticksCount={7}
          markers={false}
        />
      </svg>

      {p.error && (
        <div style={{ ...abs(72, 98, 1776, 28), color: "#EF4444", fontSize: 14, lineHeight: "28px" }}>{p.error}</div>
      )}
    </Stage>
  );
}

/* ------------------------------------------------------------------------------------
 *  Composant Next.js : état, appels API, rafraîchissement
 * ------------------------------------------------------------------------------------ */
async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {method: "GET",credentials: "include", cache: "no-store" });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      if (body?.detail) detail = String(body.detail);
    } catch {
      /* réponse non JSON */
    }
    throw new Error(detail);
  }
  return res.json();
}

export default function Historique_card() {
  const [entreprises, setEntreprises] = useState<Entreprise[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [niveau, setNiveau] = useState<Niveau>("risque");
  const [rows, setRows] = useState<HistRow[]>([]);
  const [facteurs, setFacteurs] = useState<Facteur[]>([]);
  const [predictions, setPredictions] = useState<CountPoint[]>([]);
  const [risques, setRisques] = useState<RiskPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // 1) Liste des entreprises. Une entreprise est TOUJOURS sélectionnée :
  //    s'il n'y en a qu'une, c'est elle ; sinon on garde le choix courant ou on prend la première.
  const loadEntreprises = useCallback(async () => {
    try {
      const list = await getJson<Entreprise[]>("/api/historique/entreprises");
      setEntreprises(list);
      setSelected((cur) => (list.length === 0 ? null : list.some((e) => e.id_ent === cur) ? cur : list[0].id_ent));
    } catch (err) {
      setError(err instanceof Error ? `API : ${err.message}` : "API injoignable");
      setLoading(false);
    }
  }, []);

  // 2) Données de l'entreprise sélectionnée
  const loadData = useCallback(async () => {
    if (selected == null) return;
    try {
      setError("");
      const q = `id_ent=${selected}`;
      const [hist, fac, pred, risk] = await Promise.all([
        getJson<{ data: HistRow[] }>(`/api/historique?${q}&limit=500`),
        getJson<Facteur[]>(`/api/historique/facteurs?${q}&niveau=${niveau}&limit=11`),
        getJson<CountPoint[]>(`/api/historique/evolution-predictions?${q}`),
        getJson<RiskPoint[]>(`/api/historique/evolution-risque?${q}`),
      ]);
      setRows(hist.data);
      setFacteurs(fac);
      setPredictions(pred);
      setRisques(risk);
    } catch (err) {
      setError(err instanceof Error ? `API : ${err.message}` : "API injoignable");
    } finally {
      setLoading(false);
    }
  }, [selected, niveau]);

  useEffect(() => {
    void loadEntreprises();
  }, [loadEntreprises]);

  useEffect(() => {
    setLoading(true);
    void loadData();
    const id = window.setInterval(() => void loadData(), REFRESH_MS);
    return () => window.clearInterval(id);
  }, [loadData]);

  const onDelete = useCallback(
    async (row: HistRow) => {
      if (!window.confirm(`Supprimer cette entrée d'historique (${fmtDate(row.date_pred)}) ?`)) return;
      try {
        const res = await fetch(`${API_URL}/api/historique/${row.id_hist}`, { method: "DELETE",credentials: "include" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setRows((cur) => cur.filter((r) => r.id_hist !== row.id_hist));
        void loadData();
      } catch (err) {
        setError(err instanceof Error ? `Suppression impossible : ${err.message}` : "Suppression impossible");
      }
    },
    [loadData]
  );

  return (
    <HistoriqueView
      entreprises={entreprises}
      selected={selected}
      onSelect={setSelected}
      niveau={niveau}
      onNiveau={setNiveau}
      rows={rows}
      facteurs={facteurs}
      predictions={predictions}
      risques={risques}
      loading={loading}
      error={error}
      onDelete={onDelete}
    />
  );
}
