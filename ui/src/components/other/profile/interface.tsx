"use client";


import { Poppins } from "next/font/google";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700"] });

/* ============================================================
   CONFIGURATION
   ============================================================ */

const getApiUrl = (defaultPort: number | string) => {
  if (typeof window !== "undefined") {
    const hostname = window.location.hostname;
    return `http://${hostname}:${defaultPort}`;
  }
  return null;
};

export const PROFILE_API = getApiUrl("8008") ?? process.env.NEXT_PUBLIC_PROFILE_API_URL ?? "http://127.0.0.1:8008";
export const MANAGER_API = getApiUrl("8090") ?? process.env.NEXT_PUBLIC_MANAGER_API_URL ?? "http://127.0.0.1:8090";
const LOGIN_ROUTE = "/login"; // page vers laquelle renvoie « Déconnexion »
const REFRESH_MS = 3000; // rafraîchissement des logs / courbes / jauges
const HOURS = 24; // fenêtre des courbes
const BUCKETS = 24; // nombre de points par courbe

type TabDef = {
  key: string;
  label: string;
  cx: number; // centre horizontal du libellé dans le design (1920 px)
  lw: number; // largeur du libellé dans le design (sert à dimensionner l'encoche)
  monitor: string; // base URL de l'API surveillée
  kind: "service" | "db";
};

const getHost = () => {
  if (typeof window !== "undefined") {
    return window.location.hostname;
  }
  return "127.0.0.1";
};

export const TABS: TabDef[] = [
  { key: "connexion", label: "Connexion", cx: 483.3, lw: 87.5, monitor: `http://${getHost()}:8007`, kind: "service" },
  { key: "inscription", label: "Inscription", cx: 616.4, lw: 86.8, monitor: `http://${getHost()}:8011`, kind: "service" },
  { key: "motdepasse", label: "Mot de passe", cx: 756.4, lw: 106.8, monitor: `http://${getHost()}:8012`, kind: "service" },
  { key: "observation", label: "Observation", cx: 900.9, lw: 100.7, monitor: `http://${getHost()}:8001`, kind: "service" },
  { key: "information", label: "Information", cx: 1035.2, lw: 96.4, monitor: `http://${getHost()}:8002`, kind: "service" },
  { key: "requete", label: "Requête", cx: 1151.4, lw: 66.7, monitor: `http://${getHost()}:8000`, kind: "service" },
  { key: "bases", label: "Bases de données", cx: 1332.1, lw: 146.2, monitor: `http://${getHost()}:8010`, kind: "db" },
  { key: "compagnie", label: "Compagnie", cx: 1497.7, lw: 96.3, monitor: `http://${getHost()}:8005`, kind: "service" },
  { key: "archive", label: "Archive", cx: 1631.8, lw: 63, monitor: `http://${getHost()}:8004`, kind: "service" },
  { key: "tableau", label: "Tableau de bord", cx: 1795.6, lw: 132.3, monitor: `http://${getHost()}:8003`, kind: "service" },
];
/* ============================================================
   TYPES
   ============================================================ */

type Profile = { id_prof: number; email: string; prenom: string; statut: boolean; image: string | null };
type LogLine = { t: string; level: string; message: string };
type Point = { label: string; avg_ms: number; requests: number };
type Metrics = {
  points: Point[];
  summary: { avg_ms: number; peak_ms: number; total_requests: number; peak_per_hour: number; errors?: number };
};
type Health = { cpu: number; memory: number; disk: number; network: number; status?: string };
type Toast = { text: string; error?: boolean } | null;

/* ============================================================
   OUTILS
   ============================================================ */

const SHADOW_FILTER =
  "drop-shadow(-4px -4px 8px rgba(179,179,179,.25)) drop-shadow(4px 4px 8px rgba(179,179,179,.25))";
const BOX_SHADOW = "4px 4px 8px rgba(179,179,179,.25), -4px -4px 8px rgba(179,179,179,.25)";
const INSET_SHADOW = "inset 4px 4px 8px rgba(179,179,179,.25), inset -4px -4px 8px rgba(179,179,179,.25)";

async function getJSON<T>(url: string, timeout = 2500): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, { signal: controller.signal, cache: "no-store" });
    if (!response.ok) throw new Error(String(response.status));
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

/** Retrouve l'utilisateur connecté (réponse de l'API login) : id_prof ou, à défaut, prenom. */
type StoredUser = { id_prof?: number; prenom?: string };

function findStoredUser(): StoredUser | null {
  // Secours / test : /profil?id=1  ou  /profil?prenom=Judickael
  const params = new URLSearchParams(window.location.search);
  if (params.get("id")) return { id_prof: Number(params.get("id")) };
  if (params.get("prenom")) return { prenom: params.get("prenom")! };

  let prenomOnly: StoredUser | null = null;
  for (const storage of [window.localStorage, window.sessionStorage]) {
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (!key) continue;
      const raw = storage.getItem(key) || "";
      try {
        const value = JSON.parse(raw);
        const obj = value && typeof value === "object" ? (value.user && typeof value.user === "object" ? value.user : value) : null;
        const id = obj?.id_prof ?? obj?.id;
        if (id !== undefined && id !== null && id !== "" && !Number.isNaN(Number(id))) return { id_prof: Number(id) };
        if (typeof obj?.prenom === "string" && obj.prenom.trim()) prenomOnly = { prenom: obj.prenom.trim() };
        else if (typeof obj?.pseudo === "string" && obj.pseudo.trim()) prenomOnly = { prenom: obj.pseudo.trim() };
      } catch {
        // valeur simple (ex. clé "prenom" ou "pseudo" = "Judickael")
        if (/prenom|pseudo|username|user/i.test(key) && raw.trim() && raw.length < 100) prenomOnly = { prenom: raw.trim() };
      }
    }
  }
  return prenomOnly;
}

function clearStoredUser() {
  for (const storage of [window.localStorage, window.sessionStorage]) {
    const toRemove: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (!key) continue;
      try {
        const value = JSON.parse(storage.getItem(key) || "");
        if (value?.id_prof !== undefined || value?.user?.id_prof !== undefined || typeof value?.prenom === "string") toRemove.push(key);
      } catch {
        /* ignore */
      }
    }
    toRemove.forEach((key) => storage.removeItem(key));
  }
}

function fileToDataUrl(file: File, max = 400): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Lecture du fichier impossible."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Ce fichier n'est pas une image valide."));
      img.onload = () => {
        const ratio = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * ratio);
        canvas.height = Math.round(img.height * ratio);
        canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/* ---------- échelles et formats ---------- */

function niceMax(max: number, steps: number, fallback: number): number {
  if (!isFinite(max) || max <= 0) return fallback;
  const raw = max / steps;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / p;
  const nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return nf * p * steps;
}

const fmtMs = (v: number) => `${Math.round(v * 10) / 10} ms`;

function fmtVolume(v: number): string {
  if (v >= 1e6) return `${+(v / 1e6).toFixed(1)}M`;
  if (v >= 1e3) return `${+(v / 1e3).toFixed(1)}k`;
  return `${Math.round(v * 10) / 10}`;
}

/** Courbe lissée monotone (pas de dépassement sous la ligne de base). */
function smoothPath(pts: [number, number][]): string {
  const n = pts.length;
  if (n === 0) return "";
  if (n === 1) return `M${pts[0][0]},${pts[0][1]}`;
  const dx: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = pts[i + 1][0] - pts[i][0];
    m[i] = (pts[i + 1][1] - pts[i][1]) / dx[i];
  }
  const t: number[] = new Array(n).fill(0);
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
        const k = 3 / Math.sqrt(s);
        t[i] = k * a * m[i];
        t[i + 1] = k * b * m[i];
      }
    }
  }
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += `C${pts[i][0] + h},${pts[i][1] + t[i] * h} ${pts[i + 1][0] - h},${pts[i + 1][1] - t[i + 1] * h} ${pts[i + 1][0]},${pts[i + 1][1]}`;
  }
  return d;
}

/* ---------- onglets : encoche dans la carte + bleu DERRIÈRE ---------- */

const CARD_RIGHT = 1884;
const fx = (n: number) => +n.toFixed(2);

/** Géométrie de l'encoche de l'onglet sélectionné (mesurée sur le SVG). */
function notchOf(tab: TabDef) {
  const h = tab.lw / 2 + 48.5;
  const TL = tab.cx - h;
  const TR = tab.cx + h;
  return { TL, TR, first: TL < 436, last: TR > CARD_RIGHT };
}

/** Carte blanche du bas : bord haut à y=467, creusé jusqu'à y=526.5 sous l'onglet sélectionné. */
function pocketPath(tab: TabDef): string {
  const { TL, TR, first, last } = notchOf(tab);
  let d = "M35 546.543C35 535.498 43.9543 526.544 55 526.544";
  if (!first) {
    d +=
      "H363.247C368.827 526.544 374.153 524.213 377.939 520.114L421.061 473.43C424.847 469.331 430.173 467 435.753 467" +
      `H${fx(TL)}C${fx(TL + 6.05)} 467 ${fx(TL + 11.78)} 469.738 ${fx(TL + 15.57)} 474.448` +
      `L${fx(TL + 51.57)} 519.096C${fx(TL + 55.36)} 523.805 ${fx(TL + 61.09)} 526.544 ${fx(TL + 67.14)} 526.544`;
  }
  if (last) {
    d += "H1864C1875.05 526.544 1884 535.498 1884 546.544";
  } else {
    d +=
      `H${fx(TR - 66.38)}C${fx(TR - 60.26)} 526.544 ${fx(TR - 54.48)} 523.74 ${fx(TR - 50.68)} 518.935` +
      `L${fx(TR - 15.7)} 474.608C${fx(TR - 11.9)} 469.803 ${fx(TR - 6.12)} 467 ${fx(TR)} 467` +
      "H1864C1875.05 467 1884 475.954 1884 487";
  }
  d += "V1048C1884 1059.05 1875.05 1068 1864 1068H55C43.9543 1068 35 1059.05 35 1048V546.543Z";
  return d;
}

/** Onglet bleu : dessiné AVANT la carte blanche, il n'apparaît que dans l'encoche. */
function bluePath(tab: TabDef): string {
  const { TL, TR, first, last } = notchOf(tab);
  if (first) {
    return `M363.247 526.544C368.827 526.544 374.153 524.213 377.939 520.114L421.061 473.43C424.847 469.331 430.173 467 435.753 467H${fx(TR - 2)}V526.544Z`;
  }
  if (last) {
    return `M${fx(TL + 2)} 526.544V467H1864C1875.05 467 1884 475.954 1884 487V526.544Z`;
  }
  return `M${fx(TL + 2)} 526.544V467H${fx(TR - 2)}V526.544Z`;
}

/* ---------- jauge ---------- */

const polar = (cx: number, cy: number, r: number, deg: number): [number, number] => [
  cx + r * Math.cos((deg * Math.PI) / 180),
  cy + r * Math.sin((deg * Math.PI) / 180),
];

function arc(cx: number, cy: number, r: number, a0: number, a1: number): string {
  const [x0, y0] = polar(cx, cy, r, a0);
  const [x1, y1] = polar(cx, cy, r, a1);
  return `M${x0} ${y0}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`;
}

function Gauge({ cx, cy, value, color, label }: { cx: number; cy: number; value: number; color: string; label: string }) {
  const v = Math.max(0, Math.min(100, value)) / 100;
  const angle = 135 + 270 * v;
  const [tx, ty] = polar(cx, cy + 13, 18.5, angle);
  return (
    <g>
      <text x={cx} y={cy - 40} textAnchor="middle" fontSize={11} fontWeight={700} fill="#1E1E1E">
        {label}
      </text>
      <path d={arc(cx, cy, 31.5, 135, 405)} stroke="#254287" strokeOpacity={0.22} strokeWidth={8} strokeLinecap="round" fill="none" />
      {v > 0.005 && <path d={arc(cx, cy, 31.5, 135, angle)} stroke={color} strokeWidth={8} strokeLinecap="round" fill="none" />}
      <line x1={cx} y1={cy + 13} x2={tx} y2={ty} stroke="#64748B" strokeWidth={4} strokeLinecap="round" />
      <circle cx={cx} cy={cy + 13} r={4} fill="#64748B" />
      <text x={cx + 2} y={cy + 24.5} textAnchor="middle" fontSize={10} fontWeight={700} fill="#1E1E1E">
        {Math.round(value)}%
      </text>
    </g>
  );
}

/* ---------- courbe ---------- */

const X0 = 931;
const X1 = 1519;

function Chart({
  points,
  pick,
  top,
  base,
  color,
  fill,
  fmt,
  labelBaseline,
  fallbackMax,
}: {
  points: Point[];
  pick: (p: Point) => number;
  top: number;
  base: number;
  color: string;
  fill: string;
  fmt: (v: number) => string;
  labelBaseline: number;
  fallbackMax: number;
}) {
  const values = points.map(pick);
  const max = niceMax(Math.max(0, ...values), 6, fallbackMax);
  const grid = Array.from({ length: 7 }, (_, i) => top + ((base - top) * i) / 6); // du haut (max) vers le bas (0)

  const coords: [number, number][] = values.map((v, i) => [
    X0 + ((X1 - X0) * i) / Math.max(1, values.length - 1),
    base - (v / max) * (base - top),
  ]);
  const line = smoothPath(coords);
  const area = coords.length >= 2 ? `${line}L${coords[coords.length - 1][0]},${base}L${coords[0][0]},${base}Z` : "";

  const xLabels = Array.from({ length: 7 }, (_, j) => {
    if (points.length) return points[Math.round((j * (points.length - 1)) / 6)].label;
    const d = new Date(Date.now() - (6 - j) * (HOURS / 6) * 3600e3);
    return `${String(d.getHours()).padStart(2, "0")}h`;
  });

  return (
    <g>
      {grid.map((y, i) => (
        <g key={i}>
          <line x1={898} x2={1579} y1={y} y2={y} stroke="#A1A1A1" strokeWidth={1} />
          <text x={841} y={y + 3.5} fontSize={10} fontWeight={500} fill="#64748B">
            {fmt((max * (6 - i)) / 6)}
          </text>
        </g>
      ))}
      {area && <path d={area} fill={fill} fillOpacity={0.32} stroke={color} strokeWidth={1} />}
      {xLabels.map((label, j) => (
        <text key={j} x={X0 + ((X1 - X0) * j) / 6} y={labelBaseline} textAnchor="middle" fontSize={10} fontWeight={500} fill="#64748B">
          {label}
        </text>
      ))}
    </g>
  );
}

/* ============================================================
   SURVEILLANCE D'UN ONGLET (logs, courbes, santé)
   ============================================================ */

type MonitorData = { logs: LogLine[]; metrics: Metrics | null; health: Health | null; online: boolean; loaded: boolean };
const EMPTY_MONITOR: MonitorData = { logs: [], metrics: null, health: null, online: false, loaded: false };

function useMonitor(tab: TabDef, nonce: number): MonitorData {
  const [data, setData] = useState<MonitorData>(EMPTY_MONITOR);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    setData(EMPTY_MONITOR);

    const tick = async () => {
      const [logs, metrics, health] = await Promise.allSettled([
        getJSON<{ lines: LogLine[] }>(`${tab.monitor}/monitor/logs?limit=200`),
        getJSON<Metrics>(`${tab.monitor}/monitor/metrics?hours=${HOURS}&buckets=${BUCKETS}`),
        getJSON<Health>(`${tab.monitor}/monitor/health`),
      ]);
      if (!alive) return;
      setData({
        logs: logs.status === "fulfilled" ? logs.value.lines : [],
        metrics: metrics.status === "fulfilled" ? metrics.value : null,
        health: health.status === "fulfilled" ? health.value : null,
        online: [logs, metrics, health].some((r) => r.status === "fulfilled"),
        loaded: true,
      });
      timer = setTimeout(tick, REFRESH_MS);
    };

    tick();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [tab.key, tab.monitor, nonce]);

  return data;
}

/* ============================================================
   PAGE
   ============================================================ */

export default function ProfilPage() {
  const router = useRouter();

  /* ---------- mise à l'échelle 1920 × 1080 ---------- */
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const resize = () => setScale(document.documentElement.clientWidth / 1920);
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  /* ---------- profil ---------- */
  const [profile, setProfile] = useState<Profile | null>(null);
  const [draft, setDraft] = useState<{ email: string; prenom: string; image: string | null }>({ email: "", prenom: "", image: null });
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<Toast>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const notify = (text: string, error = false, ms = 3800) => {
    setToast({ text, error });
    window.setTimeout(() => setToast(null), ms);
  };

  useEffect(() => {
    const user = findStoredUser();
    if (!user) {
      console.warn("[profil] Aucune session trouvée. localStorage :", Object.keys(window.localStorage), "sessionStorage :", Object.keys(window.sessionStorage));
      notify("Session introuvable : la page de login doit enregistrer la réponse de l'API (id_prof ou prenom). Test rapide : /profil?prenom=TonPrenom", true, 15000);
      return;
    }
    const url =
      user.id_prof !== undefined
        ? `${PROFILE_API}/profile/${user.id_prof}`
        : `${PROFILE_API}/profile/by-prenom/${encodeURIComponent(user.prenom ?? "")}`;
    getJSON<Profile>(url, 5000)
      .then((p) => {
        setProfile(p);
        setDraft({ email: p.email, prenom: p.prenom, image: p.image });
      })
      .catch(() => notify("Impossible de charger le profil (l'api profile est il lancé ? port 8008).", true, 8000));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const dirty = !!profile && (draft.email !== profile.email || draft.prenom !== profile.prenom || draft.image !== profile.image);

  const pickImage = async (file?: File) => {
    if (!file) return;
    try {
      const image = await fileToDataUrl(file);
      setDraft((d) => ({ ...d, image }));
    } catch (error) {
      notify(error instanceof Error ? error.message : "Image invalide.", true);
    }
  };

  const save = async () => {
    if (!profile || !dirty || saving) return;
    if (!draft.prenom.trim()) {
      notify("Le prénom ne peut pas être vide.", true);
      return;
    }
    const body: Record<string, string> = {};
    if (draft.email !== profile.email) body.email = draft.email;
    if (draft.prenom !== profile.prenom) body.prenom = draft.prenom;
    if (draft.image !== profile.image) body.image = draft.image ?? "";

    setSaving(true);
    try {
      const response = await fetch(`${PROFILE_API}/profile/${profile.id_prof}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.detail || "Échec de la sauvegarde.");
      const updated: Profile = { id_prof: result.id_prof, email: result.email, prenom: result.prenom, statut: result.statut, image: result.image };
      setProfile(updated);
      setDraft({ email: updated.email, prenom: updated.prenom, image: updated.image });
      setEditing(false);
      notify("Profil sauvegardé.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Échec de la sauvegarde.", true);
    } finally {
      setSaving(false);
    }
  };

  const logout = () => {
    if (dirty && !window.confirm("Des modifications ne sont pas sauvegardées. Se déconnecter quand même ?")) return;
    clearStoredUser();
    router.replace(LOGIN_ROUTE);
  };

  /* ---------- onglets, surveillance, contrôle ---------- */
  const [tabKey, setTabKey] = useState(TABS[0].key);
  const tab = TABS.find((t) => t.key === tabKey) ?? TABS[0];
  const [nonce, setNonce] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const monitor = useMonitor(tab, nonce);

  const logsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = logsRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [monitor.logs, tabKey]);

  const control = async (action: "stop" | "restart" | "start") => {
    const names = { stop: "arrêter", restart: "redémarrer", start: "démarrer" };
    if (action !== "start" && !window.confirm(`Voulez-vous vraiment ${names[action]} « ${tab.label} » ?`)) return;
    const url = tab.kind === "db" ? `${tab.monitor}/monitor/control/${action}` : `${MANAGER_API}/services/${tab.key}/${action}`;
    setBusy(action);
    try {
      const response = await fetch(url, { method: "POST" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.detail || "L'action a échoué.");
      notify(result.message || "Action effectuée.");
    } catch (error) {
      const message = error instanceof TypeError ? `Gestionnaire injoignable (${tab.kind === "db" ? "db_monitor, port 8010" : "service_manager, port 8090"}).` : (error as Error).message;
      notify(message, true);
    } finally {
      setBusy(null);
      setNonce((n) => n + 1);
    }
  };

  /* ---------- valeurs affichées ---------- */
  const points = monitor.metrics?.points ?? [];
  const summary = monitor.metrics?.summary;
  const health = monitor.health;
  const pocket = useMemo(() => pocketPath(tab), [tab]);
  const blue = useMemo(() => bluePath(tab), [tab]);

  const gauges = [
    { label: "Processeur", cx: 1656.5, cy: 644.6, color: "#FF4D00", value: health?.cpu ?? 0 },
    { label: "Mémoire", cx: 1798.5, cy: 644.6, color: "#8A38F5", value: health?.memory ?? 0 },
    { label: "Disque", cx: 1656.5, cy: 748.6, color: "#0F172A", value: health?.disk ?? 0 },
    { label: "Réseau", cx: 1798.5, cy: 748.6, color: "#0084FF", value: health?.network ?? 0 },
  ];

  const abs = (left: number, top: number, width?: number, height?: number): React.CSSProperties => ({
    position: "absolute",
    left,
    top,
    width,
    height,
  });

  const levelColor = (level: string) => (level === "ERROR" ? "#FB3838" : level === "WARN" ? "#FF8800" : "#64748B");

  return (
    <div className={poppins.className} style={{ width: "100%", height: 1080 * scale, overflow: "hidden", background: "#fff" }}>
      <div style={{ position: "relative", width: 1920, height: 1080, transform: `scale(${scale})`, transformOrigin: "0 0", background: "#fff" }}>
        {/* ======================= FONDS ======================= */}
        <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }} fill="none">
          <path
            d="M35 44C35 32.9543 43.9543 24 55 24H1865.63C1876.82 24 1885.83 33.1772 1885.63 44.3631L1878.86 417.363C1878.66 428.265 1869.76 437 1858.86 437H55C43.9543 437 35 428.046 35 417V44Z"
            fill="white"
            style={{ filter: SHADOW_FILTER }}
          />
          {/* onglet bleu : DERRIÈRE la carte, visible seulement dans l'encoche */}
          <path d={blue} fill="#0051FF" fillOpacity={0.87} style={{ filter: "drop-shadow(4px -4px 8px rgba(0,0,0,.25))" }} />
          <path d={pocket} fill="white" style={{ filter: SHADOW_FILTER }} />
        </svg>

        {/* ======================= TITRE ======================= */}
        <div style={{ ...abs(66, 46), fontSize: 36, fontWeight: 700, lineHeight: "48px", color: "#000", whiteSpace: "nowrap" }}>
          Profil de l&apos;utilisateur :
        </div>

        {/* ======================= AVATAR ======================= */}
        {draft.image ? (
          <img
            src={draft.image}
            alt="Photo de profil"
            style={{ ...abs(95.5, 109.5, 314, 314), borderRadius: "50%", objectFit: "cover", border: "10px solid #A1A1A1", boxSizing: "border-box" }}
          />
        ) : (
          <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}>
            <path d="M252.5 176.75C241.406 176.75 230.561 180.04 221.336 186.204C212.111 192.367 204.922 201.128 200.676 211.378C196.431 221.627 195.32 232.906 197.484 243.787C199.648 254.668 204.991 264.663 212.836 272.508C220.681 280.353 230.676 285.695 241.557 287.86C252.438 290.024 263.716 288.913 273.966 284.668C284.216 280.422 292.977 273.232 299.14 264.008C305.304 254.783 308.594 243.938 308.594 232.844C308.594 217.967 302.684 203.699 292.164 193.179C281.645 182.66 267.377 176.75 252.5 176.75Z" fill="#A1A1A1" />
            <path d="M252.5 109.438C221.436 109.437 191.07 118.649 165.241 135.907C139.412 153.166 119.281 177.695 107.393 206.395C95.5056 235.094 92.3952 266.674 98.4555 297.141C104.516 327.609 119.475 355.594 141.44 377.56C163.406 399.526 191.392 414.484 221.859 420.545C252.326 426.605 283.906 423.495 312.605 411.607C341.305 399.719 365.835 379.588 383.093 353.759C400.351 327.93 409.563 297.564 409.563 266.5C409.515 224.859 392.952 184.937 363.508 155.493C334.063 126.048 294.141 109.485 252.5 109.438ZM342.172 366.639C341.954 351.92 335.959 337.876 325.479 327.537C315 317.199 300.877 311.394 286.156 311.375H218.844C204.125 311.397 190.005 317.203 179.528 327.541C169.051 337.88 163.058 351.921 162.84 366.639C142.495 348.473 128.148 324.556 121.699 298.055C115.249 271.554 117.001 243.719 126.723 218.235C136.444 192.752 153.677 170.823 176.138 155.351C198.6 139.879 225.231 131.595 252.506 131.595C279.78 131.595 306.411 139.879 328.873 155.351C351.335 170.823 368.567 192.752 378.289 218.235C388.01 243.719 389.762 271.554 383.313 298.055C376.863 324.556 362.516 348.473 342.172 366.639Z" fill="#A1A1A1" />
          </svg>
        )}

        {/* Bouton Modifier (photo) */}
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { pickImage(e.target.files?.[0]); e.target.value = ""; }} />
        <button
          onClick={() => fileRef.current?.click()}
          style={{ ...abs(460, 242, 231, 64), border: "none", borderRadius: 15, background: "#0051FF", boxShadow: BOX_SHADOW, cursor: "pointer", color: "#fff", fontFamily: "inherit" }}
        >
          <span style={{ position: "absolute", left: 59, top: 0, lineHeight: "64px", fontSize: 24, fontWeight: 500 }}>Modifier</span>
          <svg width={231} height={64} viewBox="460 242 231 64" style={{ position: "absolute", left: 0, top: 0 }} fill="none">
            <path d="M641.222 278.747L661.617 258.35C662.422 257.579 663.498 257.154 664.613 257.166C665.728 257.178 666.794 257.627 667.583 258.415C668.372 259.204 668.82 260.27 668.833 261.385C668.845 262.5 668.421 263.576 667.65 264.382L647.252 284.778C646.786 285.244 646.194 285.561 645.548 285.69L639 287L640.31 280.45C640.439 279.805 640.756 279.212 641.222 278.747Z" stroke="white" strokeWidth={3.33333} strokeLinecap="round" strokeLinejoin="round" />
            <path d="M658.167 262.833L663.167 267.833" stroke="white" strokeWidth={3.33333} />
          </svg>
        </button>

        {/* ======================= IDENTITÉ ======================= */}
        <div style={{ ...abs(1007, 134), fontSize: 20, fontWeight: 600, lineHeight: "39px", color: "#64748B" }}>email :</div>
        <div style={{ ...abs(1007, 195), fontSize: 20, fontWeight: 600, lineHeight: "39px", color: "#64748B" }}>Prénom :</div>
        <div style={{ ...abs(1007, 252), fontSize: 20, fontWeight: 600, lineHeight: "39px", color: "#64748B" }}>Statut :</div>

        {[
          { top: 134, field: "email" as const, placeholder: "email" },
          { top: 195, field: "prenom" as const, placeholder: "Prénom" },
        ].map(({ top, field, placeholder }) => (
          <input
            key={field}
            value={draft[field]}
            readOnly={!editing}
            placeholder={placeholder}
            maxLength={150}
            onChange={(e) => setDraft((d) => ({ ...d, [field]: e.target.value }))}
            style={{
              ...abs(1134, top, 601, 39),
              boxSizing: "border-box",
              border: editing ? "2px solid #0051FF" : "2px solid transparent",
              borderRadius: 15,
              background: "#fff",
              boxShadow: INSET_SHADOW,
              padding: "0 18px",
              fontFamily: "inherit",
              fontSize: 18,
              fontWeight: 500,
              color: "#1E1E1E",
              outline: "none",
              cursor: editing ? "text" : "default",
            }}
          />
        ))}

        {/* Crayon : modifier email / prénom */}
        <button
          onClick={() => setEditing((v) => !v)}
          title={editing ? "Terminer la modification" : "Modifier le email et le prénom"}
          style={{ ...abs(1692, 196, 40, 40), background: "transparent", border: "none", cursor: "pointer", padding: 0 }}
        >
          <svg width={40} height={40} viewBox="1692 196 40 40" fill="none">
            <path d="M1700.32 222.403L1718.16 204.556C1718.87 203.882 1719.81 203.51 1720.79 203.52C1721.76 203.531 1722.7 203.923 1723.39 204.613C1724.08 205.303 1724.47 206.236 1724.48 207.212C1724.49 208.187 1724.12 209.129 1723.44 209.834L1705.6 227.681C1705.19 228.088 1704.67 228.366 1704.1 228.479L1698.38 229.625L1699.52 223.894C1699.63 223.329 1699.91 222.81 1700.32 222.403Z" stroke={editing ? "#0051FF" : "#64748B"} strokeWidth={3.33333} strokeLinecap="round" strokeLinejoin="round" />
            <path d="M1715.15 208.479L1719.52 212.854" stroke={editing ? "#0051FF" : "#64748B"} strokeWidth={3.33333} />
          </svg>
        </button>

        {/* Statut (colonne statut) */}
        {profile &&
          (profile.statut ? (
            <>
              <div style={{ ...abs(1138, 252), fontSize: 20, fontWeight: 600, lineHeight: "39px", color: "#00FF00" }}>Active</div>
              <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}>
                <path d="M1218 258C1213.03 258 1209 262.035 1209 267C1209 269.865 1210.32 271.395 1211.58 272.895C1212.06 273.45 1212.55 274.035 1213 274.71C1213.27 275.115 1213.47 275.565 1213.6 276H1212V279H1224V276H1222.39C1222.54 275.565 1222.72 275.115 1222.99 274.71C1223.44 274.05 1223.92 273.465 1224.4 272.91C1225.68 271.41 1227 269.85 1227 267C1227 262.035 1222.96 258 1218 258ZM1216.5 252.375V255H1219.5V249.75H1216.5V252.375ZM1203.82 256.755L1203 258L1202.17 259.245L1204.42 260.745L1206.67 262.245L1207.5 261L1208.32 259.755L1206.07 258.255L1203.82 256.755ZM1210.24 251.175L1209 252L1207.75 252.825L1209.25 255.075L1210.75 257.325L1212 256.5L1213.24 255.675L1211.74 253.425L1210.24 251.175ZM1232.17 256.755L1229.92 258.255L1227.67 259.755L1228.5 261L1229.32 262.245L1231.57 260.745L1233.82 259.245L1233 258L1232.17 256.755ZM1224.25 253.425L1222.75 255.675L1224 256.5L1225.24 257.325L1226.74 255.075L1228.24 252.825L1227 252L1225.75 251.175L1224.25 253.425Z" fill="#08FF08" />
              </svg>
            </>
          ) : (
            <>
              <div style={{ ...abs(1138, 252), fontSize: 20, fontWeight: 600, lineHeight: "39px", color: "#FF0000" }}>Désactivé</div>
              <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}>
                <path transform="translate(-168 0)" d="M1425 257C1420.03 257 1416 261.035 1416 266C1416 268.865 1417.32 270.395 1418.58 271.895C1419.06 272.45 1419.55 273.035 1420 273.71C1420.27 274.115 1420.47 274.565 1420.6 275H1419V278H1431V275H1429.39C1429.54 274.565 1429.72 274.115 1429.99 273.71C1430.44 273.05 1430.92 272.465 1431.4 271.91C1432.68 270.41 1434 268.85 1434 266C1434 261.035 1429.96 257 1425 257ZM1429.11 269.96C1428.6 270.56 1428.03 271.22 1427.49 272.03C1426.84 272.99 1426.48 274.055 1426.27 274.985H1423.69C1423.48 274.055 1423.12 272.99 1422.48 272.03C1421.92 271.205 1421.35 270.53 1420.84 269.93C1419.72 268.61 1418.98 267.74 1418.98 265.985C1418.98 262.67 1421.67 259.985 1424.98 259.985C1428.3 259.985 1430.98 262.67 1430.98 265.985C1430.98 267.725 1430.23 268.61 1429.09 269.945L1429.11 269.96ZM1423.5 251.375V254H1426.5V248.75H1423.5V251.375ZM1410.82 255.755L1410 257L1409.17 258.245L1411.42 259.745L1413.67 261.245L1414.5 260L1415.32 258.755L1413.07 257.255L1410.82 255.755ZM1417.24 250.175L1416 251L1414.75 251.825L1416.25 254.075L1417.75 256.325L1419 255.5L1420.24 254.675L1418.74 252.425L1417.24 250.175ZM1439.17 255.755L1436.92 257.255L1434.67 258.755L1435.5 260L1436.32 261.245L1438.57 259.745L1440.82 258.245L1440 257L1439.17 255.755ZM1431.25 252.425L1429.75 254.675L1431 255.5L1432.24 256.325L1433.74 254.075L1435.24 251.825L1434 251L1432.75 250.175L1431.25 252.425Z" fill="#FF0000" />
              </svg>
            </>
          ))}

        {/* Sauvegarder (visible seulement si quelque chose a changé) */}
        {dirty && (
          <button
            onClick={save}
            disabled={saving}
            style={{
              ...abs(1224, 308, 260, 64),
              border: "none",
              borderRadius: 15,
              background: "#12B76A",
              boxShadow: BOX_SHADOW,
              cursor: saving ? "wait" : "pointer",
              color: "#fff",
              fontFamily: "inherit",
              fontSize: 24,
              fontWeight: 500,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 14,
              opacity: saving ? 0.7 : 1,
            }}
          >
            {saving ? "Envoi…" : "Sauvegarder"}
            <svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
              <polyline points="17 21 17 13 7 13 7 21" />
              <polyline points="7 3 7 8 15 8" />
            </svg>
          </button>
        )}

        {/* Déconnexion */}
        <button
          onClick={logout}
          style={{ ...abs(1504, 308, 231, 64), border: "none", borderRadius: 15, background: "#0051FF", boxShadow: BOX_SHADOW, cursor: "pointer", color: "#fff", fontFamily: "inherit" }}
        >
          <span style={{ position: "absolute", left: 21, top: 0, lineHeight: "64px", fontSize: 24, fontWeight: 500 }}>Déconnexion</span>
          <svg width={231} height={64} viewBox="1504 308 231 64" style={{ position: "absolute", left: 0, top: 0 }} fill="white">
            <path d="M1697.33 328.333H1709V325H1694V355H1709V351.667H1697.33V328.333Z" />
            <path d="M1724 340L1717.33 333.333V338.333H1704V341.667H1717.33V346.667L1724 340Z" />
          </svg>
        </button>

        {/* ======================= ONGLETS ======================= */}
        {TABS.map((t) => {
          const active = t.key === tabKey;
          return (
            <button
              key={t.key}
              onClick={() => setTabKey(t.key)}
              style={{
                ...abs(t.cx - (t.lw + 32) / 2, 471, t.lw + 32, 56),
                background: "transparent",
                border: "none",
                cursor: "pointer",
                fontFamily: "inherit",
                fontSize: 16,
                fontWeight: 600,
                color: active ? "#fff" : "#64748B",
                whiteSpace: "nowrap",
                paddingBottom: 10,
              }}
            >
              {t.label}
            </button>
          );
        })}

        {/* ======================= PANNEAUX ======================= */}
        {[
          [54, 548, 767, 502],
          [834, 548, 767, 260],
          [834, 825, 767, 225],
          [1614, 548, 256, 260],
          [1614, 825, 256, 225],
        ].map(([l, t, w, h]) => (
          <div key={`${l}-${t}`} style={{ ...abs(l, t, w, h), background: "#fff", borderRadius: 15, boxShadow: BOX_SHADOW }} />
        ))}

        {/* Titres */}
        <div style={{ ...abs(73, 555), fontSize: 20, fontWeight: 600, lineHeight: "28px", color: "#64748B", whiteSpace: "nowrap" }}>
          Journaux (logs) de l&apos;API — {tab.label}
        </div>
        <div style={{ ...abs(851, 555), fontSize: 20, fontWeight: 600, lineHeight: "28px", color: "#64748B", whiteSpace: "nowrap" }}>
          Courbe du temps de réponse / Latence (en ms)
        </div>
        <div style={{ ...abs(851, 832), fontSize: 20, fontWeight: 600, lineHeight: "28px", color: "#64748B", whiteSpace: "nowrap" }}>
          Courbe du volume de requêtes / Trafic
        </div>
        <div style={{ ...abs(1614, 555, 256), textAlign: "center", fontSize: 20, fontWeight: 600, lineHeight: "28px", color: "#64748B" }}>Service de santé</div>
        <div style={{ ...abs(1614, 832, 256), textAlign: "center", fontSize: 20, fontWeight: 600, lineHeight: "28px", color: "#64748B" }}>Service de contrôle</div>

        {/* ======================= LOGS ======================= */}
        <div
          ref={logsRef}
          style={{
            ...abs(64, 597, 748, 442),
            boxSizing: "border-box",
            border: "3px solid #64748B",
            borderRadius: 15,
            background: "#fff",
            boxShadow: BOX_SHADOW,
            overflowY: "auto",
            padding: "10px 14px",
            fontFamily: "ui-monospace, SFMono-Regular, Consolas, 'Courier New', monospace",
            fontSize: 13,
            lineHeight: "19px",
            color: "#1E1E1E",
          }}
        >
          {!monitor.loaded && <div style={{ color: "#64748B" }}>Chargement des logs…</div>}
          {monitor.loaded && !monitor.online && (
            <div style={{ color: "#FB3838", fontWeight: 600 }}>
              Service hors ligne : impossible de joindre {tab.monitor.replace("http://", "")}.
              <br />
              <span style={{ color: "#64748B", fontWeight: 400 }}>Utilisez « Démarrer » dans le service de contrôle.</span>
            </div>
          )}
          {monitor.online && monitor.logs.length === 0 && <div style={{ color: "#64748B" }}>Aucun log pour le moment.</div>}
          {monitor.logs.map((line, i) => (
            <div key={i} style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
              <span style={{ color: "#94A3B8" }}>{line.t} </span>
              <span style={{ color: levelColor(line.level), fontWeight: 700 }}>{line.level.padEnd(5, " ")} </span>
              {line.message}
            </div>
          ))}
        </div>

        {/* ======================= SOUS-TITRES DES COURBES ======================= */}
        <div style={{ ...abs(843, 588), fontSize: 12, fontWeight: 700, color: "#1E1E1E" }}>Temps de réponse moyen</div>
        <div style={{ position: "absolute", right: 1920 - 1590, top: 588, fontSize: 12, fontWeight: 700, color: "#1E1E1E", whiteSpace: "nowrap" }}>
          moy : <span style={{ color: "#0051FF" }}>{fmtMs(summary?.avg_ms ?? 0)}</span>
          &nbsp;&nbsp;&nbsp;pic : <span style={{ color: "#FFA500" }}>{fmtMs(summary?.peak_ms ?? 0)}</span>
        </div>
        <div style={{ ...abs(843, 866), fontSize: 12, fontWeight: 700, color: "#1E1E1E" }}>
          Total requêtes : <span style={{ color: "#0051FF" }}>{fmtVolume(summary?.total_requests ?? 0)}</span>
        </div>
        <div style={{ position: "absolute", right: 1920 - 1590, top: 866, fontSize: 12, fontWeight: 700, color: "#1E1E1E", whiteSpace: "nowrap" }}>
          pic : <span style={{ color: "#FFA500" }}>{fmtVolume(summary?.peak_per_hour ?? 0)}/h</span>
        </div>

        {/* ======================= COURBES + JAUGES ======================= */}
        <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }} fill="none">
          <Chart points={points} pick={(p) => p.avg_ms} top={618.9} base={781.6} color="#5151FF" fill="#191970" fmt={(v) => `${Math.round(v * 10) / 10} ms`} labelBaseline={803.5} fallbackMax={60} />
          <Chart points={points} pick={(p) => p.requests} top={886.8} base={1017.7} color="#FF4D00" fill="#FF4D00" fmt={fmtVolume} labelBaseline={1038.5} fallbackMax={6} />
          {gauges.map((g) => (
            <Gauge key={g.label} cx={g.cx} cy={g.cy} value={g.value} color={g.color} label={g.label} />
          ))}
        </svg>

        {/* ======================= SERVICE DE CONTRÔLE ======================= */}
        {[
          { action: "stop" as const, label: "Arrêter", top: 875, bg: "#FB3838" },
          { action: "restart" as const, label: "Redémarrer", top: 932, bg: "#FF8800" },
          { action: "start" as const, label: "Démarrer", top: 989, bg: "#80FF00" },
        ].map(({ action, label, top, bg }) => (
          <button
            key={action}
            onClick={() => control(action)}
            disabled={busy !== null}
            style={{
              ...abs(1630, top, 223, 52),
              border: "none",
              borderRadius: 20,
              background: bg,
              boxShadow: BOX_SHADOW,
              color: "#fff",
              fontFamily: "inherit",
              fontSize: 24,
              fontWeight: 500,
              cursor: busy ? "wait" : "pointer",
              opacity: busy && busy !== action ? 0.55 : 1,
            }}
          >
            {busy === action ? "…" : label}
          </button>
        ))}
      </div>

      {/* ======================= NOTIFICATION ======================= */}
      {toast && (
        <div
          style={{
            position: "fixed",
            left: "50%",
            top : "89%",
            transform: "translateX(-50%)",
            background: toast.error ? "#FB3838" : "#1E1E1E",
            color: "#fff",
            padding: "12px 22px",
            borderRadius: 12,
            fontSize: 15,
            fontWeight: 500,
            boxShadow: "0 6px 20px rgba(0,0,0,.25)",
            zIndex: 50,
            maxWidth: "90vw",
          }}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
