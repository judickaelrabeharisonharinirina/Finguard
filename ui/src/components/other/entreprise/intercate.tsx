"use client";

/**
 * EntreprisePage.tsx — interface FinGuard AI (maquette « Slide 16:9 - 2 »)
 * Composant Next.js autonome (un seul fichier), branché sur api.py (FastAPI, port 8005).
 *
 * Variable optionnelle (.env.local) :  NEXT_PUBLIC_API_URL=http://127.0.0.1:8005
 * Utilisation :  app/page.tsx  ->  export { default } from "./EntreprisePage";
 *
 * Haut de page : formulaire « Ajouter une entreprise » identique à la maquette
 *   - Nom de l'entreprise / Secteur travaillier / Pays  -> envoyés à POST /companies
 *   - Date de création / Profile de l'utilisateur       -> affichés en lecture seule
 *     (l'API met CURRENT_DATE et id_prof = 1 toute seule)
 */

import { useCallback, useEffect, useRef, useState } from "react";

/* ============================================================
   CONFIGURATION
   ============================================================ */
const getApiUrl = () => {
  if (typeof window !== "undefined") {
    const hostname = window.location.hostname;
    // S'adapte automatiquement à localhost ou à votre IP locale (ex: 192.168.x.x)
    return `http://${hostname}:8005`;
  }
  return process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8005";
};

export const API_URL = getApiUrl();

const MAX_ENTREPRISES = 8;
const FONT = "Poppins, 'Helvetica Neue', Arial, sans-serif"; // l'API associe toujours le profil n°1

// Géométrie du camembert (reprise de la maquette)
const CX = 1590.38;
const CY = 804.2;
const R = 168.2;
const START_ANGLE = 18; // degrés, sens horaire depuis midi

/* ============================================================
   TYPES (réponse de GET /companies)
   ============================================================ */

type RatioFinance = {
  ratio_id: number;
  id_pred: number;
  debt_ration: number | null;
  gross_margin: number | null;
  net_income_to_stock: number | null;
  roa: number | null;
};

type Prediction = {
  id_pred: number;
  date_pred: string | null;
  score_risque: number | null;
  ratios_financiers: RatioFinance[];
};

type Entreprise = {
  id_ent: number;
  nom_ent: string;
  secteur: string | null;
  pays: string | null;
  creer_le: string | null;
  id_prof: number | null;
};

type Detail = {
  entreprise: Entreprise;
  indicateurs: {
    derniere_date_prediction: string | null;
    dernier_score_risque: number | null;
    score_sante: number | null;
  };
  predictions: Prediction[];
};

type RatioKey = "debt_ration" | "roa" | "gross_margin" | "net_income_to_stock";

/* ============================================================
   OUTILS
   ============================================================ */

const toNum = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const fr2 = (n: number | null) =>
  n === null
    ? "—"
    : n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const frDate = (iso: string | null | undefined) => {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}/${y}` : iso;
};

const cut = (s: string | null | undefined, max: number) => {
  if (!s) return "—";
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
};

const polar = (deg: number, rad: number) => {
  const t = (deg * Math.PI) / 180;
  return { x: CX + rad * Math.sin(t), y: CY - rad * Math.cos(t) };
};

const tabCenter = (k: number) => 180.5 + k * 222.4;

const errorText = (data: unknown): string | null => {
  const detail = (data as { detail?: unknown } | null)?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((d) => (d as { msg?: string }).msg)
      .filter(Boolean)
      .join(" · ");
  }
  return null;
};

/* Ratios de la dernière prédiction qui en possède (table ratio_finance). */
const latestRatios = (d: Detail | null): RatioFinance | null => {
  if (!d) return null;
  for (const p of d.predictions ?? []) {
    if (p.ratios_financiers?.length) return p.ratios_financiers[0]; // ratio_id DESC
  }
  return null;
};

/* Ordre des parts dans le camembert (sens horaire) */
const PIE_ORDER: { key: RatioKey; color: string }[] = [
  { key: "debt_ration", color: "#318CE7" },
  { key: "roa", color: "#007FFF" },
  { key: "gross_margin", color: "#87CEEB" },
  { key: "net_income_to_stock", color: "#191970" },
];

/* Légende (ordre de la maquette) */
const LEGEND: { label: string; color: string; y: number; textY: number }[] = [
  { label: "Net income to stock", color: "#191970", y: 938.5, textY: 942 },
  { label: "Gross margin", color: "#87CEEB", y: 968.5, textY: 972 },
  { label: "Return On Assets", color: "#007FFF", y: 999.5, textY: 1003 },
  { label: "Debt ratio", color: "#318CE7", y: 1030.5, textY: 1034 },
];

function buildSlices(r: RatioFinance | null) {
  if (!r) return [];
  const raw = PIE_ORDER.map((p) => ({ ...p, value: Math.abs(toNum(r[p.key]) ?? 0) }));
  const total = raw.reduce((s, x) => s + x.value, 0);
  if (total <= 0) return [];
  let angle = START_ANGLE;
  return raw
    .filter((x) => x.value > 0)
    .map((x) => {
      const share = x.value / total;
      const a0 = angle;
      const a1 = angle + share * 360;
      angle = a1;
      return { ...x, share, a0, a1, mid: (a0 + a1) / 2 };
    });
}

/* ============================================================
   PETITS COMPOSANTS SVG
   ============================================================ */

function T(props: {
  x: number;
  y: number;
  size: number;
  weight?: number;
  fill?: string;
  anchor?: "start" | "middle" | "end";
  children: React.ReactNode;
}) {
  const { x, y, size, weight = 600, fill = "#000", anchor = "start", children } = props;
  return (
    <text
      x={x}
      y={y}
      fontFamily={FONT}
      fontSize={size}
      fontWeight={weight}
      fill={fill}
      textAnchor={anchor}
    >
      {children}
    </text>
  );
}

/* Ombre double (haut-gauche + bas-droite) comme dans Figma */
function Shadow(props: {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color?: string;
  opacity?: number;
  blur?: number;
}) {
  const { id, x, y, w, h, color = "#000", opacity = 0.25, blur = 4 } = props;
  return (
    <filter
      id={id}
      x={x}
      y={y}
      width={w}
      height={h}
      filterUnits="userSpaceOnUse"
      colorInterpolationFilters="sRGB"
    >
      <feGaussianBlur in="SourceAlpha" stdDeviation={blur} result="b" />
      <feOffset in="b" dx="4" dy="4" result="s1" />
      <feOffset in="b" dx="-4" dy="-4" result="s2" />
      <feFlood floodColor={color} floodOpacity={opacity} result="c" />
      <feComposite in="c" in2="s1" operator="in" result="c1" />
      <feComposite in="c" in2="s2" operator="in" result="c2" />
      <feMerge>
        <feMergeNode in="c1" />
        <feMergeNode in="c2" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  );
}

/* ============================================================
   PAGE
   ============================================================ */

export default function EntreprisePage() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [prenomProfil, setPrenomProfil] = useState("");

  const [items, setItems] = useState<Detail[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);

  const [form, setForm] = useState({ nom: "", secteur: "", pays: "" });
  const [today, setToday] = useState(""); // évite l'écart serveur/client à l'hydratation
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    setToday(new Date().toLocaleDateString("fr-FR"));
  }, []);

  /* ---- mise à l'échelle de la scène 1920×1080 ---- */
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setScale(el.clientWidth / 1920);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* ---- chargement : 8 entreprises max, seulement celles qui existent ---- */
  const load = useCallback(async (selectId?: number) => {
    try {
      const res = await fetch(
        `${API_URL}/companies?limit=${MAX_ENTREPRISES}&order=desc`,
        {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        }
      );

    // Session absente ou expirée
      if (res.status === 401) {
        window.location.href = "/login";
        return;
      }
      const getLoginApiUrl = () => {
        if (typeof window !== "undefined") {
          return `http://${window.location.hostname}:8007`;
        }
        return "http://localhost:8007";
      };

      const authResponse = await fetch(`${getLoginApiUrl()}/auth/verify`, {
        method: "GET",
        credentials: "include",
      });

      if (authResponse.status === 401) {
        window.location.href = "/login";
        return;
      }

      if (!authResponse.ok) {
        throw new Error("Impossible de récupérer le profil connecté.");
      }

      const authData = await authResponse.json();
      setPrenomProfil(authData.prenom ?? "");
 
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(
          errorText(data) ?? `Erreur HTTP ${res.status}`
        );
      }

      const list: Detail[] = (data.entreprises ?? []).slice(
        0,
        MAX_ENTREPRISES
      );

      setItems(list);

      setSelectedId((prev) => {
        if (
          selectId !== undefined &&
          list.some((d) => d.entreprise.id_ent === selectId)
        ) {
          return selectId;
        }

        if (list.some((d) => d.entreprise.id_ent === prev)) {
          return prev;
        }

        return list[0]?.entreprise.id_ent ?? null;
      });

      setApiError(null);

    } catch (error) {
      setApiError(
        error instanceof Error
          ? error.message
          : `API injoignable (${API_URL}).`
      );

    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /* ---- ajout d'une entreprise (POST /companies) ---- */
  const submit = async () => {
    if (saving || loading) return;
    const nom_ent = form.nom.trim();
    const secteur = form.secteur.trim();
    const pays = form.pays.trim();

    if (!nom_ent || !secteur || !pays) {
      setMsg({
        type: "error",
        text: "Renseigne le nom, le secteur de travail et le pays.",
      });
      return;
    }

    setSaving(true);
    setMsg(null);

    try {
      const res = await fetch(`${API_URL}/companies`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          nom_ent,
          secteur,
          pays,
        }),
      });

      if (res.status === 401) {
        window.location.href = "/login";
        return;
      }

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(
          errorText(data) ?? `Erreur HTTP ${res.status}`
        );
      }

      setForm({
        nom: "",
        secteur: "",
        pays: "",
      });

      await load(data?.company?.id_ent);

      setMsg({
        type: "ok",
        text: "Entreprise ajoutée avec succès.",
      });

    } catch (e) {
      const error =
        e instanceof TypeError
          ? `API injoignable (${API_URL}).`
          : e instanceof Error
          ? e.message
          : "Erreur inconnue.";

      setMsg({
        type: "error",
        text: error,
      });

    } finally {
      setSaving(false);
    }
  };

  /* ---- données affichées (entreprise sélectionnée) ---- */
  const selected = items.find((d) => d.entreprise.id_ent === selectedId) ?? items[0] ?? null;
  const ent = selected?.entreprise;
  const risque = toNum(selected?.indicateurs?.dernier_score_risque); // dernier score de risque
  const sante = toNum(selected?.indicateurs?.score_sante); // Score Santé = (1 - risque) * 100
  const taux = risque === null ? null : risque * 100;
  const slices = buildSlices(latestRatios(selected));
  const selIndex = Math.max(
    0,
    items.findIndex((d) => d.entreprise.id_ent === selected?.entreprise.id_ent)
  );

  const status = msg ?? (apiError ? { type: "error" as const, text: apiError } : null);

  return (
    <>
      <style>{`@import url("https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap");`}</style>
      <style>{`
        .fg-input{position:absolute;width:433px;height:50px;box-sizing:border-box;
          border:1px solid rgba(179,179,179,.25);border-radius:15px;background:#fff;
          padding:0 20px;font:500 18px ${FONT};color:#0F172A;outline:none}
        .fg-input::placeholder{color:#94A3B8;font-weight:400}
        .fg-input:focus{border-color:#0051FF;box-shadow:0 0 0 3px rgba(0,81,255,.18)}
        .fg-input[readonly]{color:#64748B;background:#fff;cursor:default}
        .fg-input[readonly]:focus{border-color:rgba(179,179,179,.25);box-shadow:none}
        .fg-btn{position:absolute;left:1064px;top:329px;width:650px;height:64px;box-sizing:border-box;
          border:none;border-radius:15px;background:#0051FF;cursor:pointer;padding:0}
        .fg-btn:hover{background:#0043D6}
        .fg-btn:disabled{opacity:.6;cursor:default}
        .fg-btn span{position:absolute;left:266px;top:0;line-height:64px;color:#fff;
          font:500 32px/64px ${FONT}}
        .fg-btn svg{position:absolute;left:391px;top:19px}
        .fg-tab{cursor:pointer;outline:none}
        .fg-tab:focus-visible rect.fg-focus{stroke:#318CE7;stroke-width:3}
        .fg-pill{transition:transform .25s ease}
      `}</style>

      <div
        ref={wrapRef}
        style={{ width: "100%", height: 1080 * scale, position: "relative", overflow: "hidden", background: "#fff" }}
      >
        <div
          style={{
            width: 1920,
            height: 1080,
            position: "absolute",
            left: 0,
            top: 0,
            transform: `scale(${scale})`,
            transformOrigin: "top left",
          }}
        >
          <svg
            width="1920"
            height="1080"
            viewBox="0 0 1920 1080"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            style={{ position: "absolute", left: 0, top: 0 }}
          >
            <rect width="1920" height="1080" fill="white" />

            {/* ============ AJOUTER UNE ENTREPRISE (titre + libellés) ============ */}
            <T x={946} y={116} size={40} weight={700} anchor="middle">Ajouter une entreprise</T>

            <T x={131} y={200} size={20} fill="#64748B">Nom de l’entreprise :</T>
            <T x={131} y={265} size={20} fill="#64748B">Date de création :</T>
            <T x={131} y={330} size={20} fill="#64748B">Profile de l’utilisateur :</T>

            <T x={1064} y={200} size={20} fill="#64748B">Secteur travaillier :</T>
            <T x={1064} y={265} size={20} fill="#64748B">Pays :</T>

            {status && (
              <T x={132} y={388} size={15} weight={500} fill={status.type === "ok" ? "#15803D" : "#B91C1C"}>
                {status.text}
              </T>
            )}

            {/* ============ BARRE DES ENTREPRISES (8 max) ============ */}
            <rect x="69" y="462" width="1776" height="68" rx="20" fill="#D9D9D9" />
            {items.length > 0 && (
              <rect
                className="fg-pill"
                x="76"
                y="468"
                width="209"
                height="56"
                rx="20"
                fill="white"
                style={{ transform: `translateX(${selIndex * 222.4}px)` }}
              />
            )}
            {items.slice(0, MAX_ENTREPRISES).map((d, k) => {
              const active = d.entreprise.id_ent === selected?.entreprise.id_ent;
              return (
                <g
                  key={d.entreprise.id_ent}
                  className="fg-tab"
                  role="tab"
                  aria-selected={active}
                  tabIndex={0}
                  onClick={() => setSelectedId(d.entreprise.id_ent)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedId(d.entreprise.id_ent);
                    }
                  }}
                >
                  <rect className="fg-focus" x={tabCenter(k) - 104.5} y="468" width="209" height="56" rx="20" fill="transparent" />
                  <T x={tabCenter(k)} y={active ? 503 : 502} size={active ? 20 : 16} weight={500} anchor="middle">
                    {cut(d.entreprise.nom_ent, 16)}
                  </T>
                </g>
              );
            })}

            {/* ============ PANNEAUX ============ */}
            <g filter="url(#fg0)">
              <rect x="15" y="554" width="1110" height="502" rx="5" fill="white" />
            </g>
            <g filter="url(#fg1)">
              <rect x="1158" y="554" width="746" height="502" rx="5" fill="white" />
            </g>

            {/* ============ RATIOS DE RENTABILITÉ (camembert) ============ */}
            <T x={1173} y={588} size={20}>Les ratios de rentabilité</T>

            {slices.length === 0 ? (
              <circle cx={CX} cy={CY} r={R} fill="#E5E7EB" />
            ) : slices.length === 1 ? (
              <circle cx={CX} cy={CY} r={R} fill={slices[0].color} />
            ) : (
              slices.map((s) => {
                const p0 = polar(s.a0, R);
                const p1 = polar(s.a1, R);
                const large = s.a1 - s.a0 > 180 ? 1 : 0;
                return (
                  <path
                    key={s.key}
                    d={`M${CX} ${CY}L${p0.x} ${p0.y}A${R} ${R} 0 ${large} 1 ${p1.x} ${p1.y}Z`}
                    fill={s.color}
                  />
                );
              })
            )}

            {slices.map((s) => {
              const right = Math.sin((s.mid * Math.PI) / 180) >= 0;
              const e = polar(s.mid, R);
              const o = polar(s.mid, R + 28);
              const xEnd = o.x + (right ? 44 : -44);
              return (
                <g key={`l-${s.key}`}>
                  <path
                    d={`M${e.x} ${e.y}L${o.x} ${o.y}H${xEnd}`}
                    stroke="#64748B"
                    strokeLinejoin="round"
                  />
                  <T x={xEnd + (right ? 6 : -6)} y={o.y + 5.5} size={16} weight={500} anchor={right ? "start" : "end"}>
                    {`${Math.round(s.share * 100)}%`}
                  </T>
                </g>
              );
            })}

            <T x={1172} y={915} size={16} weight={500}>Légendes</T>
            {LEGEND.map((l) => (
              <g key={l.label}>
                <circle cx="1193.5" cy={l.y} r="8.5" fill={l.color} />
                <T x={1208} y={l.textY} size={16} weight={500} fill="#64748B">{l.label}</T>
              </g>
            ))}

            {/* ============ INFORMATION SUR L'ENTREPRISE ============ */}
            <T x={52} y={587} size={20}>Information sur l'entreprise</T>

            {/* Nom de l'entreprise  <- company.nom_ent */}
            <g filter="url(#fg2)"><rect x="426" y="580" width="300" height="133" rx="20" fill="white" /></g>
            <g>
              <path d="M482.333 598H475.667V594.667C475.667 592.833 474.167 591.333 472.333 591.333H455.667C453.833 591.333 452.333 592.833 452.333 594.667V623C452.333 623.917 453.083 624.667 454 624.667H484C484.917 624.667 485.667 623.917 485.667 623V601.333C485.667 599.5 484.167 598 482.333 598ZM482.333 621.333H455.667V594.667H472.333V599.667C472.333 600.583 473.083 601.333 474 601.333H482.333V621.333Z" fill="#0F172A" />
              <path d="M465.667 598H469V601.333H465.667V598ZM459 598H462.333V601.333H459V598ZM459 604.667H462.333V608H459V604.667ZM465.667 604.667H469V608H465.667V604.667ZM475.667 604.667H479V608H475.667V604.667ZM465.667 611.333H469V614.667H465.667V611.333ZM459 611.333H462.333V614.667H459V611.333ZM475.667 611.333H479V614.667H475.667V611.333Z" fill="#0F172A" />
            </g>
            <T x={497} y={615} size={20}>Nom de l’entreprise</T>
            <T x={578.5} y={661} size={24} fill="#64748B" anchor="middle">{cut(ent?.nom_ent, 18)}</T>

            {/* Secteur de travail  <- company.secteur */}
            <g filter="url(#fg3)"><rect x="426" y="737" width="300" height="133" rx="20" fill="white" /></g>
            <g>
              <path fillRule="evenodd" clipRule="evenodd" d="M472.333 753V749.667H465.667V753H472.333ZM455.667 756.333V774.667H482.333V756.333H455.667ZM482.333 753C484.183 753 485.667 754.483 485.667 756.333V774.667C485.667 776.517 484.183 778 482.333 778H455.667C453.817 778 452.333 776.517 452.333 774.667L452.35 756.333C452.35 754.483 453.817 753 455.667 753H462.333V749.667C462.333 747.817 463.817 746.333 465.667 746.333H472.333C474.183 746.333 475.667 747.817 475.667 749.667V753H482.333Z" fill="black" />
            </g>
            <T x={496.5} y={770} size={20}>Secteur de travail</T>
            <T x={578.8} y={812} size={24} fill="#64748B" anchor="middle">{cut(ent?.secteur, 18)}</T>

            {/* Taux de risque  <- dernier score de risque (en %) */}
            <g filter="url(#fg4)"><rect x="426" y="896" width="300" height="133" rx="20" fill="white" /></g>
            <g>
              <path d="M468.5 912.177V922.458M468.5 928.725V928.921M486.282 913.802V927.197C486.282 929.391 485.107 931.427 483.207 932.544L471.575 939.261C469.675 940.357 467.325 940.357 465.406 939.261L453.773 932.544C452.837 932.001 452.06 931.221 451.52 930.282C450.98 929.344 450.697 928.28 450.699 927.197V913.802C450.699 911.609 451.874 909.572 453.773 908.456L465.406 901.739C467.305 900.642 469.655 900.642 471.575 901.739L483.207 908.456C485.107 909.572 486.282 911.59 486.282 913.802Z" stroke="#0F172A" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </g>
            <T x={496} y={927} size={20}>Taux de risque</T>
            <T x={563.9} y={972.7} size={24} fill="#64748B" anchor="middle">{fr2(taux)}</T>

            {/* Date de création  <- company.creer_le (CURRENT_DATE côté API) */}
            <g filter="url(#fg7)"><rect x="52" y="735" width="300" height="133" rx="20" fill="white" /></g>
            <g>
              <path d="M97.1125 774.72V761.385H95.53C94.3978 761.991 93.3026 762.664 92.25 763.4V765.137C93.1875 764.495 94.6725 763.588 95.395 763.195H95.425V774.72H97.1125ZM100.082 771.458C100.2 773.058 101.568 774.972 104.34 774.972C107.485 774.972 109.34 772.308 109.34 767.795C109.34 762.96 107.387 761.125 104.457 761.125C102.142 761.125 99.965 762.805 99.965 765.648C99.965 768.548 102.025 770.073 104.155 770.073C106.02 770.073 107.23 769.132 107.612 768.097H107.68C107.67 771.387 106.527 773.507 104.417 773.507C102.757 773.507 101.898 772.383 101.793 771.458H100.082ZM107.465 765.665C107.465 767.405 106.068 768.615 104.505 768.615C103.002 768.615 101.645 767.657 101.645 765.615C101.645 763.557 103.1 762.59 104.565 762.59C106.147 762.59 107.465 763.585 107.465 765.665Z" fill="#0F172A" />
              <path d="M89.75 743C90.0815 743 90.3995 743.132 90.6339 743.366C90.8683 743.601 91 743.918 91 744.25V745.5H111V744.25C111 743.918 111.132 743.601 111.366 743.366C111.601 743.132 111.918 743 112.25 743C112.582 743 112.899 743.132 113.134 743.366C113.368 743.601 113.5 743.918 113.5 744.25V745.5H116C117.326 745.5 118.598 746.027 119.536 746.964C120.473 747.902 121 749.174 121 750.5V778C121 779.326 120.473 780.598 119.536 781.536C118.598 782.473 117.326 783 116 783H86C84.6739 783 83.4021 782.473 82.4645 781.536C81.5268 780.598 81 779.326 81 778V750.5C81 749.174 81.5268 747.902 82.4645 746.964C83.4021 746.027 84.6739 745.5 86 745.5H88.5V744.25C88.5 743.918 88.6317 743.601 88.8661 743.366C89.1005 743.132 89.4185 743 89.75 743ZM86 748C85.337 748 84.7011 748.263 84.2322 748.732C83.7634 749.201 83.5 749.837 83.5 750.5V778C83.5 778.663 83.7634 779.299 84.2322 779.768C84.7011 780.237 85.337 780.5 86 780.5H116C116.663 780.5 117.299 780.237 117.768 779.768C118.237 779.299 118.5 778.663 118.5 778V750.5C118.5 749.837 118.237 749.201 117.768 748.732C117.299 748.263 116.663 748 116 748H86Z" fill="#0F172A" />
              <path d="M87.25 753C87.25 752.668 87.3817 752.351 87.6161 752.116C87.8505 751.882 88.1685 751.75 88.5 751.75H113.5C113.832 751.75 114.149 751.882 114.384 752.116C114.618 752.351 114.75 752.668 114.75 753V755.5C114.75 755.832 114.618 756.149 114.384 756.384C114.149 756.618 113.832 756.75 113.5 756.75H88.5C88.1685 756.75 87.8505 756.618 87.6161 756.384C87.3817 756.149 87.25 755.832 87.25 755.5V753Z" fill="#0F172A" />
            </g>
            <T x={130} y={770} size={20}>Date de création</T>
            <T x={200.8} y={813.8} size={24} fill="#64748B" anchor="middle">{frDate(ent?.creer_le)}</T>

            {/* pays  <- company.pays */}
            <g filter="url(#fg5)"><rect x="52" y="896" width="300" height="133" rx="20" fill="white" /></g>
            <g>
              <path d="M123.481 921.481L125.413 923.413C125.788 923.788 126.294 924 126.825 924H128.169C128.7 924 129.206 924.212 129.581 924.587L131.413 926.419C131.788 926.794 132 927.3 132 927.831V930.175C132 930.706 132.212 931.212 132.587 931.587L133.419 932.419C133.794 932.794 134.006 933.3 134.006 933.831V935C134.006 936.106 134.9 937 136.006 937C137.113 937 138.006 936.106 138.006 935V934.831C138.006 934.3 138.219 933.794 138.594 933.419L141.425 930.587C141.8 930.212 142.013 929.706 142.013 929.175V927.006C142.013 925.9 141.119 925.006 140.013 925.006H134.844C134.312 925.006 133.806 924.794 133.431 924.419L132.431 923.419C132.169 923.156 132.019 922.794 132.019 922.419C132.019 921.638 132.65 921.006 133.431 921.006H135.6C136.381 921.006 137.013 920.375 137.013 919.594C137.013 919.219 136.863 918.856 136.6 918.594L135.369 917.363C135.125 917.125 135 916.819 135 916.5C135 916.181 135.125 915.875 135.356 915.644L136.438 914.562C136.8 914.2 137.006 913.706 137.006 913.194C137.006 912.744 136.856 912.337 136.606 912.012C136.406 912.006 136.206 912 136.006 912C130.044 912 125.025 916.013 123.488 921.481H123.481ZM149 925C149 922.837 148.475 920.8 147.538 919.012C147.138 919.069 146.744 919.256 146.419 919.581L145.581 920.419C145.206 920.794 144.994 921.3 144.994 921.831V924C144.994 925.106 145.887 926 146.994 926H148.5C148.656 926 148.812 925.981 148.956 925.95C148.981 925.638 148.987 925.319 148.987 925H149ZM120 925C120 916.163 127.163 909 136 909C144.837 909 152 916.163 152 925C152 933.837 144.837 941 136 941C127.163 941 120 933.837 120 925Z" fill="black" />
            </g>
            <T x={164} y={927} size={20}>pays</T>
            <T x={196.5} y={974} size={24} fill="#64748B" anchor="middle">{cut(ent?.pays, 18)}</T>

            {/* ============ SANTÉ DE L'ENTREPRISE ============ */}
            <g>
              <path d="M819.028 566.667C817.909 568.949 817.329 571.458 817.333 574C817.333 583.205 824.795 590.667 834 590.667C835.135 590.665 836.238 590.555 837.308 590.338C837.303 590.309 837.3 590.28 837.3 590.25V588.6C837.3 588.545 837.289 588.491 837.268 588.44C837.247 588.39 837.216 588.344 837.177 588.305L836.048 587.177C835.38 587.281 834.698 587.333 834 587.333C831.816 587.334 829.666 586.798 827.738 585.773C825.81 584.748 824.163 583.265 822.942 581.455C821.722 579.644 820.964 577.562 820.736 575.39C820.509 573.219 820.818 571.024 821.637 569H819.59C819.479 569 819.373 568.956 819.295 568.878C819.217 568.8 819.173 568.694 819.173 568.583V566.987C819.173 566.932 819.163 566.878 819.142 566.827C819.121 566.776 819.09 566.73 819.052 566.692L819.028 566.667ZM829.008 561.633L826.492 559.117C828.82 557.941 831.392 557.33 834 557.333C843.205 557.333 850.667 564.795 850.667 574C850.671 577.031 849.845 580.006 848.278 582.6L845.833 580.155C847.094 577.736 847.582 574.989 847.232 572.284C846.883 569.58 845.712 567.047 843.878 565.028C842.044 563.009 839.636 561.602 836.977 560.995C834.318 560.387 831.537 560.61 829.008 561.633ZM824 559L829 564L827.683 565.317L827.1 564.733V567.138H825.242V565.588C825.242 565.26 825.111 564.944 824.878 564.712C824.646 564.479 824.33 564.348 824.002 564.348C823.673 564.348 823.357 564.479 823.125 564.712C822.892 564.944 822.762 565.26 822.762 565.588V567.138H820.898V564.733L820.315 565.317L819 564L824 559Z" fill="black" />
              <path d="M832.333 580.667V575.667H827.333V572.333H832.333V567.333H835.667V572.333H840.667V575.667H835.667V580.667H832.333ZM843 579.667L848.833 585.548L847.467 586.925L846.863 586.315V588.832H844.288V587.21C844.289 587.04 844.256 586.872 844.192 586.715C844.127 586.558 844.033 586.415 843.913 586.294C843.793 586.173 843.651 586.078 843.494 586.012C843.338 585.946 843.17 585.912 843 585.912C842.83 585.912 842.662 585.947 842.505 586.012C842.348 586.078 842.206 586.174 842.086 586.295C841.967 586.415 841.872 586.559 841.808 586.716C841.743 586.873 841.711 587.042 841.712 587.212V588.833H839.137V586.317L838.532 586.925L837.165 585.548L843 579.667Z" fill="black" />
            </g>
            <T x={856} y={580.14} size={20}>Santé de l’entreprise</T>
            <g filter="url(#fg8)">
              <ellipse cx="955" cy="736.5" rx="138" ry="138.5" fill="#A9FFFB" />
            </g>
            <path d="M955 603C1028.44 603 1088 662.753 1088 736.5C1088 810.247 1028.44 870 955 870C881.563 870 822 810.247 822 736.5C822 662.753 881.563 603 955 603Z" stroke="#A1A1A1" strokeWidth="10" />
            <T x={968.3} y={754} size={64} weight={500} fill="#1E1E1E" anchor="middle">
              {sante === null ? "—" : `${Math.round(sante)}%`}
            </T>

            {/* Score de risque  <- dernier score de risque */}
            <g filter="url(#fg6)"><rect x="810" y="896" width="300" height="133" rx="20" fill="white" /></g>
            <g>
              <path opacity="0.2" d="M844.65 913.95C846.025 914.591 847.141 915.682 847.812 917.043C848.484 918.404 848.671 919.953 848.342 921.435C848.014 922.916 847.19 924.242 846.006 925.191C844.823 926.141 843.351 926.659 841.833 926.659C840.316 926.659 838.844 926.141 837.66 925.191C836.477 924.242 835.653 922.916 835.325 921.435C834.996 919.953 835.183 918.404 835.855 917.043C836.526 915.682 837.641 914.591 839.017 913.95" stroke="black" strokeWidth="9.16667" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M844.65 913.95C846.025 914.591 847.141 915.682 847.812 917.043C848.484 918.404 848.671 919.953 848.342 921.435C848.014 922.916 847.19 924.242 846.006 925.191C844.823 926.141 843.351 926.659 841.833 926.659C840.316 926.659 838.844 926.141 837.66 925.191C836.477 924.242 835.653 922.916 835.325 921.435C834.996 919.953 835.183 918.404 835.855 917.043C836.526 915.682 837.641 914.591 839.017 913.95" stroke="black" strokeWidth="4.16667" strokeLinecap="round" strokeLinejoin="round" />
              <path opacity="0.2" d="M854.333 921.667V930" stroke="black" strokeWidth="9.16667" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M854.333 921.667V930" stroke="black" strokeWidth="4.16667" strokeLinecap="round" strokeLinejoin="round" />
              <path opacity="0.2" d="M860.167 915V930" stroke="black" strokeWidth="9.16667" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M860.167 915V930" stroke="black" strokeWidth="4.16667" strokeLinecap="round" strokeLinejoin="round" />
              <path opacity="0.2" d="M866 925V930" stroke="black" strokeWidth="9.16667" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M866 925V930" stroke="black" strokeWidth="4.16667" strokeLinecap="round" strokeLinejoin="round" />
            </g>
            <T x={881.5} y={927.14} size={20}>Score de risque</T>
            <T x={941.7} y={972.6} size={24} fill="#64748B" anchor="middle">{fr2(risque)}</T>

            {/* ============ DEFS (ombres Figma) ============ */}
            <defs>
              <Shadow id="fg0" x={3} y={542} w={1134} h={526} color="#B3B3B3" />
              <Shadow id="fg1" x={1146} y={542} w={770} h={526} color="#B3B3B3" />
              <Shadow id="fg2" x={414} y={568} w={324} h={157} />
              <Shadow id="fg3" x={414} y={725} w={324} h={157} />
              <Shadow id="fg4" x={414} y={884} w={324} h={157} />
              <Shadow id="fg5" x={40} y={884} w={324} h={157} />
              <Shadow id="fg6" x={798} y={884} w={324} h={157} />
              <Shadow id="fg7" x={40} y={723} w={324} h={157} />
              <Shadow id="fg8" x={803} y={584} w={304} h={305} color="#B3B3B3" opacity={0.4} blur={5} />
            </defs>
          </svg>

          {/* ============ FORMULAIRE : AJOUTER UNE ENTREPRISE ============ */}
          {/* colonne gauche */}
          <input
            className="fg-input"
            style={{ left: 394, top: 168 }}
            maxLength={255}
            value={form.nom}
            onChange={(e) => setForm({ ...form, nom: e.target.value })}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            aria-label="Nom de l'entreprise"
          />
          <input
            className="fg-input"
            style={{ left: 394, top: 233 }}
            value={today}
            readOnly
            tabIndex={-1}
            aria-label="Date de création (automatique)"
            title="La date du jour est ajoutée automatiquement par l'API"
          />
          <input
            className="fg-input"
            style={{ left: 394, top: 298 }}
            value={prenomProfil || "Profil connecté"}
            readOnly
            tabIndex={-1}
            aria-label="Profil de l'utilisateur (automatique)"
            title="Le profil associé est déterminé automatiquement par la session."
          />

          {/* colonne droite */}
          <input
            className="fg-input"
            style={{ left: 1327, top: 168 }}
            maxLength={255}
            value={form.secteur}
            onChange={(e) => setForm({ ...form, secteur: e.target.value })}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            aria-label="Secteur de travail"
          />
          <input
            className="fg-input"
            style={{ left: 1327, top: 233 }}
            maxLength={255}
            value={form.pays}
            onChange={(e) => setForm({ ...form, pays: e.target.value })}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            aria-label="Pays"
          />

          {/* bouton « Ajouté + » */}
          <button className="fg-btn" onClick={submit} disabled={saving || loading}>
            <span>{saving ? "Ajout…" : "Ajouté"}</span>
            <svg width="25" height="25" viewBox="1455.5 348.5 25 25" aria-hidden="true">
              <path
                d="M1461.02 349.026C1465.66 348.512 1470.34 348.512 1474.98 349.026C1477.55 349.314 1479.62 351.337 1479.93 353.916C1480.48 358.623 1480.48 363.378 1479.93 368.085C1479.62 370.663 1477.55 372.687 1474.98 372.975C1470.34 373.488 1465.66 373.488 1461.02 372.975C1458.45 372.687 1456.37 370.663 1456.07 368.085C1455.52 363.378 1455.52 358.624 1456.07 353.917C1456.23 352.664 1456.8 351.5 1457.69 350.612C1458.59 349.725 1459.76 349.166 1461.02 349.027M1468 353.511C1468.3 353.511 1468.58 353.629 1468.8 353.84C1469.01 354.051 1469.12 354.337 1469.12 354.636V359.875H1474.36C1474.66 359.875 1474.95 359.994 1475.16 360.205C1475.37 360.415 1475.49 360.702 1475.49 361C1475.49 361.298 1475.37 361.585 1475.16 361.796C1474.95 362.006 1474.66 362.125 1474.36 362.125H1469.12V367.365C1469.12 367.663 1469.01 367.949 1468.8 368.16C1468.58 368.371 1468.3 368.49 1468 368.49C1467.7 368.49 1467.42 368.371 1467.2 368.16C1466.99 367.949 1466.87 367.663 1466.87 367.365V362.125H1461.64C1461.34 362.125 1461.05 362.006 1460.84 361.796C1460.63 361.585 1460.51 361.298 1460.51 361C1460.51 360.702 1460.63 360.415 1460.84 360.205C1461.05 359.994 1461.34 359.875 1461.64 359.875H1466.87V354.636C1466.87 354.337 1466.99 354.051 1467.2 353.84C1467.42 353.629 1467.7 353.511 1468 353.511Z"
                fillRule="evenodd"
                clipRule="evenodd"
                fill="white"
              />
            </svg>
          </button>
        </div>
      </div>
    </>
  );
}
