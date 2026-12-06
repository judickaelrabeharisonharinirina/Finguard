"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { Poppins } from "next/font/google";
import s from "./forgot.module.css";

const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "700"] });

// ---------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------
const getApiUrl = () => {
  if (typeof window !== "undefined") {
    const hostname = window.location.hostname;
    // Si vous êtes sur l'IP du PC ou localhost, on garde la même IP avec le port 8003
    return `http://${hostname}:8012`;
  }
  return process.env.NEXT_PUBLIC_DASHBOARD_API_URL ?? "http://localhost:8012";
};

export const API_URL = getApiUrl();
const REGISTER_HREF = "/register"; // lien « Inscrivez vous ici »
const LOGIN_HREF = "/login"; //       bouton « Se connecter »

const STEP_LABELS = ["Identification de l’utilisateur", "Vérification unique", "Nouvelle mot de passe"];
const TITLES = ["Récuperation de compte", "Confirmation d’identiter", "Finalisation du procédure"];

const LEAD: string[][] = [
  ["Vous êtes dans la page de mot de passe oublié ,afin", "de confirmer votre identification veuillez suivre les", "procédure."],
  ["La clé d’utilisateur unique est la combinaison de mot", "qu’on vous a fournis lors de la creation du compte", "commencent par ‘FIN’."],
  ["Félicitation vous êtes sur l’etape finale du procédure", "de récupération de compte ."],
];

const DESC: string[][] = [
  [
    "Pour pouvoir recuperer votre compte vous devez entre votre email ou le pseudo qui est lier avec",
    "ce compte dans la case si desous afin de prouver votre identité.",
  ],
  [
    "Pour continuer veuiller inserer votre clé d’utilisateur unique qu’on vous a fourni pendant la",
    "création du compte.",
  ],
  [
    "Vous êtes sur l’étape finale de la récuperation de compte, veuillez inserer votre nouvelle mot de",
    "passe pour sécuriser le compte .",
  ],
];

const DESC_DONE = [
  "Votre mot de passe a bien été modifié. Voici votre nouvelle clé d’utilisateur unique :",
  "elle remplace l’ancienne, conservez-la précieusement.",
];

// ---------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------
async function post<T>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Impossible de contacter le serveur. Vérifie que l’API (port 8012) est lancée.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data?.detail === "string" ? data.detail : "Une erreur est survenue.");
  }
  return data as T;
}

/** Met en forme la saisie en FIN-XXXX-XXXX (majuscules, tirets automatiques). */
function formatKey(raw: string): string {
  const v = raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 11);
  let out = v.slice(0, 3);
  if (v.length > 3) out += "-" + v.slice(3, 7);
  if (v.length > 7) out += "-" + v.slice(7, 11);
  return out;
}

function Lines({ lines }: { lines: string[] }) {
  return (
    <>
      {lines.map((line, i) => (
        <span key={i}>
          {line}
          {i < lines.length - 1 && <br className={s.dbr} />}
          {i < lines.length - 1 && <span className={s.dbr2}> </span>}
        </span>
      ))}
    </>
  );
}

function EyeIcon({ hidden }: { hidden: boolean }) {
  return (
    <svg viewBox="0 0 38 24" fill="none" aria-hidden="true">
      <g transform="translate(-1531 -2243)" opacity="0.8">
        <path d="M1550 2264.67C1556.72 2264.67 1562.81 2260.92 1566.08 2255C1562.81 2249.08 1556.72 2245.33 1550 2245.33C1543.28 2245.33 1537.19 2249.08 1533.92 2255C1537.19 2260.92 1543.28 2264.67 1550 2264.67ZM1550 2243.33C1558.01 2243.33 1564.95 2248.08 1568.33 2255C1564.95 2261.92 1558.01 2266.67 1550 2266.67C1541.99 2266.67 1535.05 2261.92 1531.67 2255C1535.05 2248.08 1541.99 2243.33 1550 2243.33ZM1550 2259.67C1551.24 2259.67 1552.42 2259.18 1553.3 2258.3C1554.18 2257.42 1554.67 2256.24 1554.67 2255C1554.67 2253.76 1554.18 2252.58 1553.3 2251.7C1552.42 2250.83 1551.24 2250.33 1550 2250.33C1548.76 2250.33 1547.58 2250.83 1546.7 2251.7C1545.83 2252.58 1545.33 2253.76 1545.33 2255C1545.33 2256.24 1545.83 2257.42 1546.7 2258.3C1547.58 2259.18 1548.76 2259.67 1550 2259.67ZM1550 2261.67C1548.23 2261.67 1546.54 2260.96 1545.29 2259.71C1544.04 2258.46 1543.33 2256.77 1543.33 2255C1543.33 2253.23 1544.04 2251.54 1545.29 2250.29C1546.54 2249.04 1548.23 2248.33 1550 2248.33C1551.77 2248.33 1553.46 2249.04 1554.71 2250.29C1555.96 2251.54 1556.67 2253.23 1556.67 2255C1556.67 2256.77 1555.96 2258.46 1554.71 2259.71C1553.46 2260.96 1551.77 2261.67 1550 2261.67Z" fill="#BFBFBF" fillRule="evenodd" clipRule="evenodd" />
      </g>
      {hidden && <line x1="6" y1="22" x2="32" y2="2" stroke="#BFBFBF" strokeWidth="2" strokeLinecap="round" opacity="0.8" />}
    </svg>
  );
}

// ---------------------------------------------------------------
// Page
// ---------------------------------------------------------------
export default function ForgotPage() {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [done, setDone] = useState(false);

  const [identifier, setIdentifier] = useState("");
  const [userKey, setUserKey] = useState("");
  const [password, setPassword] = useState("");
  const [confpass, setConfpass] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [showConf, setShowConf] = useState(false);

  const [token, setToken] = useState("");
  const [newKey, setNewKey] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // ----- Étape 1 : recherche par email ou pseudo -----
  async function handleFind(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!identifier.trim()) return setError("Veuillez saisir votre email ou pseudo");
    setLoading(true);
    try {
      const data = await post<{ token: string }>("/forgot/find", { identifier: identifier.trim() });
      setToken(data.token);
      setUserKey("");
      setStep(1);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  // ----- Étape 2 : vérification de la clé utilisateur -----
  async function handleVerify(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (userKey.length < 13) return setError("La clé doit avoir le format FIN-XXXX-XXXX.");
    setLoading(true);
    try {
      const data = await post<{ token: string }>("/forgot/verify", { token, key: userKey });
      setToken(data.token);
      setStep(2);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  // ----- Étape 3 : nouveau mot de passe -----
  async function handleReset(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 8) return setError("Le mot de passe doit contenir au moins 8 caractères.");
    if (password !== confpass) return setError("Le mot de passe et sa confirmation sont différents.");
    setLoading(true);
    try {
      const data = await post<{ new_key: string }>("/forgot/reset", { token, password, confpass });
      setNewKey(data.new_key);
      setPassword("");
      setConfpass("");
      setToken("");
      setDone(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  function backToStart() {
    setError("");
    setToken("");
    setUserKey("");
    setStep(0);
  }

  function downloadKey() {
    const blob = new Blob([`Clé utilisateur FinGuard : ${newKey}\n`], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "finguard-cle-utilisateur.txt";
    a.click();
    URL.revokeObjectURL(url);
  }

  const lead = LEAD[step];
  const desc = done ? DESC_DONE : DESC[step];

  return (
    <div className={s.wrap}>
      <main className={`${s.stage} ${poppins.className}`}>
        <section className={s.card}>
          {/* ================= Panneau gauche ================= */}
          <aside className={s.left}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img 
              className={s.logo} 
              src="/forgot/finguard-logo.svg" 
              alt="FinGuard" 
              width={759} 
              height={240} 
            />
            <p className={s.tagline}>Financial Guarden le logiciel qui protège vos entreprise</p>
            <p className={s.lead}>
              <Lines lines={lead} />
            </p>

            <ol className={s.steps}>
              {STEP_LABELS.map((label, i) => (
                <li
                  key={label}
                  className={`${s.step} ${i === 0 ? s.step1 : i === 1 ? s.step2 : s.step3} ${i === step ? s.stepActive : ""}`}
                  aria-current={i === step ? "step" : undefined}
                >
                  <span className={s.ring}>{i + 1}</span>
                  <span className={s.stepLabel}>{label}</span>
                </li>
              ))}
            </ol>
          </aside>

          {/* ================= Panneau droit ================= */}
          <div className={s.right}>
            <h1 className={s.title}>{TITLES[step]}</h1>
            <p className={s.desc}>
              <Lines lines={desc} />
            </p>

            {/* ---------- Étape 1 ---------- */}
            {step === 0 && (
              <form className={s.form} onSubmit={handleFind} noValidate>
                <div className={`${s.field} ${s.field0}`}>
                  <input
                    className={s.input}
                    type="text"
                    name="identifier"
                    autoComplete="username"
                    placeholder="Entrer votre pseudonyme ou l'email"
                    aria-label="Email ou pseudo"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                  />
                </div>
                {error && <p className={`${s.msg} ${s.f1Msg}`} role="alert">{error}</p>}
                <button className={`${s.btn} ${s.f1Btn}`} type="submit" disabled={loading}>
                  {loading ? "…" : "suivant"}
                </button>
              </form>
            )}

            {/* ---------- Étape 2 ---------- */}
            {step === 1 && (
              <form className={s.form} onSubmit={handleVerify} noValidate>
                <div className={s.keyControl}>
                  <input
                    className={s.keyInput}
                    type="text"
                    name="user-key"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="FIN - xxxx - xxxx"
                    aria-label="Clé d’utilisateur"
                    value={userKey}
                    onChange={(e) => setUserKey(formatKey(e.target.value))}
                  />
                  <button className={s.keyBtn} type="submit" disabled={loading}>
                    {loading ? "…" : "vérifier"}
                  </button>
                </div>
                {error && <p className={`${s.msg} ${s.f2Msg}`} role="alert">{error}</p>}
              </form>
            )}

            {/* ---------- Étape 3 : formulaire ---------- */}
            {step === 2 && !done && (
              <form className={s.form} onSubmit={handleReset} noValidate>
                <label className={`${s.fieldLabel} ${s.lab1}`} htmlFor="new-password">Mot de passe</label>
                <div className={`${s.field} ${s.field1}`}>
                  <input
                    id="new-password"
                    className={s.input}
                    type={showPass ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Veuillez entrer votre mot de passe ici"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className={s.eye}
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={showPass ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                  >
                    <EyeIcon hidden={!showPass} />
                  </button>
                </div>

                <label className={`${s.fieldLabel} ${s.lab2}`} htmlFor="confirm-password">Confirmer le mot de passe</label>
                <div className={`${s.field} ${s.field2}`}>
                  <input
                    id="confirm-password"
                    className={s.input}
                    type={showConf ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Veuillez entrer votre mot de passe ici"
                    value={confpass}
                    onChange={(e) => setConfpass(e.target.value)}
                  />
                  <button
                    type="button"
                    className={s.eye}
                    onClick={() => setShowConf((v) => !v)}
                    aria-label={showConf ? "Masquer la confirmation" : "Afficher la confirmation"}
                  >
                    <EyeIcon hidden={!showConf} />
                  </button>
                </div>

                {error && <p className={`${s.msg} ${s.f3Msg}`} role="alert">{error}</p>}
                <button className={`${s.btn} ${s.f3Btn}`} type="submit" disabled={loading}>
                  {loading ? "…" : "Valider"}
                </button>
              </form>
            )}

            {/* ---------- Étape 3 : terminé → nouvelle clé ---------- */}
            {step === 2 && done && (
              <>
                <label className={`${s.fieldLabel} ${s.lab1}`}>Votre nouvelle clé d’utilisateur</label>
                <div className={s.keyBox}>{newKey}</div>
                <button type="button" className={`${s.btn} ${s.f1Btn}`} onClick={downloadKey}>
                  Télécharger
                </button>
                <Link href={LOGIN_HREF} className={`${s.btn} ${s.f3Btn}`} style={{ display: "grid", placeItems: "center", textDecoration: "none" }}>
                  Se connecter
                </Link>
              </>
            )}

            {/* ---------- Pied de page ---------- */}
            {step === 0 && (
              <p className={s.foot}>
                Vous n’avez pas encore de compte? <Link href={REGISTER_HREF}>Inscrivez vous ici.</Link>
              </p>
            )}
            {step === 1 && (
              <p className={s.foot}>
                Retourner vers la page precedente? <button type="button" onClick={backToStart}>cliquez ici.</button>
              </p>
            )}

            <div className={s.dots} aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <span key={i} className={i === step ? s.dotActive : undefined} />
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
