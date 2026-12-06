"use client";

import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";

/* ============================================================
   FinGuard — Inscription en 3 étapes (design Figma 1628 px, tailles exactes)
   1. Pseudonyme (prenom) + email
   2. Avatar (image) + mot de passe (password) + confirmation (confpass)
   3. Clé utilisateur FIN-XXXX-XXXX (téléchargeable en .txt) + bouton "se connecter"
   API : POST /profile/create (api.py, port 8011)
   La scène fait 1628 x 906 px comme l'artboard ; elle est réduite
   automatiquement si la fenêtre est plus petite (jamais agrandie).
   ============================================================ */
const getApiUrl = () => {
  if (typeof window !== "undefined") {
    const hostname = window.location.hostname;
    // Si vous êtes sur l'IP du PC ou localhost, on garde la même IP avec le port 8003
    return `http://${hostname}:8011`;
  }
  return process.env.NEXT_PUBLIC_DASHBOARD_API_URL ?? "http://localhost:8011";
};

export const API_URL = getApiUrl();
const LOGIN_PATH = "/login"; // page de login existante
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const STAGE_W = 1628;
const STAGE_H = 906;

const LOGO_SVG = `<svg viewBox="55 42 272 250" xmlns="http://www.w3.org/2000/svg" fill="none"><defs><linearGradient id="paint21_linear_736_835" x1="141.754" y1="123.541" x2="141.677" y2="153.393" gradientUnits="userSpaceOnUse">
<stop stop-color="#0088FF"/>
<stop offset="1" stop-color="#005299"/>
</linearGradient>
<linearGradient id="paint22_linear_736_835" x1="206.679" y1="109.11" x2="206.57" y2="151.293" gradientUnits="userSpaceOnUse">
<stop stop-color="#0088FF"/>
<stop offset="1" stop-color="#005299"/>
</linearGradient>
<linearGradient id="paint23_linear_736_835" x1="239.63" y1="100.902" x2="239.487" y2="156.356" gradientUnits="userSpaceOnUse">
<stop stop-color="#0088FF"/>
<stop offset="1" stop-color="#005299"/>
</linearGradient>
<linearGradient id="paint24_linear_736_835" x1="174.209" y1="115.228" x2="174.163" y2="132.959" gradientUnits="userSpaceOnUse">
<stop stop-color="#0088FF"/>
<stop offset="1" stop-color="#005299"/>
</linearGradient>
<linearGradient id="paint25_linear_736_835" x1="142.102" y1="149.769" x2="141.903" y2="226.958" gradientUnits="userSpaceOnUse">
<stop stop-color="#0088FF"/>
<stop offset="1" stop-color="#005299"/>
</linearGradient>
<linearGradient id="paint26_linear_736_835" x1="174.57" y1="140.098" x2="174.345" y2="227.109" gradientUnits="userSpaceOnUse">
<stop stop-color="#0088FF"/>
<stop offset="1" stop-color="#005299"/>
</linearGradient>
<linearGradient id="paint27_linear_736_835" x1="206.267" y1="152.474" x2="206.075" y2="227.051" gradientUnits="userSpaceOnUse">
<stop stop-color="#0088FF"/>
<stop offset="1" stop-color="#005299"/>
</linearGradient>
<linearGradient id="paint28_linear_736_835" x1="239.901" y1="165.689" x2="239.743" y2="226.891" gradientUnits="userSpaceOnUse">
<stop stop-color="#0088FF"/>
<stop offset="1" stop-color="#005299"/>
</linearGradient>
<path id="s5" d="M127.172 158.136C127.176 156.596 127.89 155.143 129.107 154.199L165.909 125.643C167.498 124.411 169.67 124.249 171.422 125.234L228.553 157.314C229.74 157.98 231.147 158.134 232.45 157.739L248.233 152.961C251.43 151.993 254.659 154.371 254.683 157.712L254.699 160.065C254.714 162.248 253.312 164.188 251.235 164.859L232.417 170.93C231.115 171.35 229.698 171.218 228.495 170.566L171.423 139.577C169.649 138.614 167.471 138.811 165.899 140.078L135.304 164.741C132.028 167.381 127.155 165.042 127.165 160.835L127.172 158.136Z"/></defs>
<path d="M127.204 138.017C127.224 130.001 133.739 123.52 141.754 123.541L148.645 123.559C152.855 123.569 156.26 126.992 156.249 131.202L127.166 153.356L127.204 138.017Z" fill="url(#paint21_linear_736_835)"/>
<path d="M192.135 123.58C192.155 115.568 198.666 109.089 206.679 109.11C214.691 109.131 221.17 115.643 221.15 123.655L221.103 142.763C221.093 146.591 216.961 148.988 213.632 147.097L194.644 136.304C193.076 135.413 192.109 133.747 192.114 131.944L192.135 123.58Z" fill="url(#paint22_linear_736_835)"/>
<path d="M225.093 115.366C225.113 107.357 231.621 100.882 239.63 100.902C247.639 100.923 254.115 107.432 254.095 115.441L254.021 145.399C254.015 147.59 252.584 149.522 250.49 150.165L232.475 155.703C231.168 156.105 229.754 155.954 228.561 155.286L227.562 154.726C225.98 153.839 225.001 152.165 225.006 150.351L225.093 115.366Z" fill="url(#paint23_linear_736_835)"/>
<path d="M159.667 123.904C159.679 119.092 163.59 115.201 168.402 115.213L176.32 115.234C183.173 115.251 188.715 120.822 188.698 127.675C188.692 130.052 186.126 131.539 184.061 130.363L170.651 122.726C169.217 121.909 167.425 122.071 166.161 123.132L163.246 125.578C161.827 126.769 159.663 125.757 159.667 123.904Z" fill="url(#paint24_linear_736_835)"/>
<use href="#s5" fill="#000DFF"/>
<use href="#s5" fill="black" fill-opacity="0.2"/>
<path d="M127.912 175.231C127.915 173.705 128.616 172.265 129.813 171.32L138.201 164.695L148.018 156.587C151.283 153.89 156.213 156.22 156.203 160.455L156.072 212.867C156.053 220.67 149.712 226.978 141.91 226.958C134.108 226.938 127.799 220.597 127.818 212.794L127.912 175.231Z" fill="url(#paint25_linear_736_835)"/>
<path d="M160.426 149.005C160.43 147.45 161.157 145.985 162.394 145.042L166.315 142.052C167.886 140.855 170.013 140.694 171.746 141.641L186.057 149.467C187.665 150.346 188.663 152.034 188.658 153.866L188.511 213.024C188.492 220.823 182.154 227.13 174.354 227.109C166.555 227.089 160.248 220.75 160.267 212.951L160.426 149.005Z" fill="url(#paint26_linear_736_835)"/>
<path d="M192.118 160.758C192.128 156.987 196.15 154.583 199.476 156.362L203.716 158.63L217.776 166.432C219.369 167.316 220.355 168.996 220.35 170.817L220.246 212.959C220.226 220.762 213.885 227.071 206.082 227.051C198.279 227.031 191.97 220.689 191.989 212.886L192.118 160.758Z" fill="url(#paint27_linear_736_835)"/>
<path d="M225.742 175.185C225.747 173.106 227.939 171.758 229.797 172.692C230.453 173.022 231.213 173.08 231.912 172.855L247.485 167.837C250.718 166.795 254.027 169.212 254.019 172.609L253.919 212.792C253.899 220.599 247.555 226.911 239.749 226.891C231.942 226.87 225.629 220.526 225.649 212.719L225.742 175.185Z" fill="url(#paint28_linear_736_835)"/>
<path opacity="0.4" d="M90.8842 64.4673L111.371 47.9242H268.125V88.4455H61.3755L90.8842 64.4673Z" fill="#0F172A"/>
<path d="M111.935 87.5766L61.0001 87.5766L111.936 47.9246L111.935 87.5766Z" fill="#0F172A"/>
<path opacity="0.4" d="M84.8697 69.3001L111.747 47.9242V241.98H61.3755V87.3302L84.8697 69.3001Z" fill="#0F172A"/>
<path opacity="0.4" d="M290.116 270.533L269.629 287.076H112.875V246.555H319.625L290.116 270.533Z" fill="#0F172A"/>
<path d="M269.065 247.423L320 247.423L269.065 287.075L269.065 247.423Z" fill="#0F172A"/>
<path opacity="0.4" d="M296.13 265.7L269.253 287.076V93.0197H319.625V247.67L296.13 265.7Z" fill="#0F172A"/></svg>`;
const LOGO_SRC = `data:image/svg+xml;utf8,${encodeURIComponent(LOGO_SVG)}`;

type Step = 1 | 2 | 3;

export default function Register() {
  const [step, setStep] = useState<Step>(1);
  const [scale, setScale] = useState(1);

  const [prenom, setPrenom] = useState("");
  const [email, setEmail] = useState("");

  const [avatar, setAvatar] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confpass, setConfpass] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [showConf, setShowConf] = useState(false);
  const [autoLogin, setAutoLogin] = useState(false);

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [userKey, setUserKey] = useState("");

  const fileRef = useRef<HTMLInputElement>(null);

  // Mise à l'échelle : taille réelle du design, réduite seulement si l'écran est trop petit
  useEffect(() => {
    const fit = () =>
      setScale(Math.min(1, window.innerWidth / STAGE_W, window.innerHeight / STAGE_H));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  /* ---------- étape 1 ---------- */
  const submitStep1 = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!prenom.trim()) return setError("Le pseudonyme est obligatoire.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()))
      return setError("L’adresse email est invalide.");
    setStep(2);
  };

  /* ---------- avatar ---------- */
  const pickAvatar = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type))
      return setError("Formats acceptés : JPEG, PNG, WEBP et GIF.");
    if (file.size > MAX_IMAGE_SIZE)
      return setError("L’image ne doit pas dépasser 5 Mo.");
    setError("");
    setAvatar(file);
    setPreview(URL.createObjectURL(file));
  };

  /* ---------- étape 2 -> API ---------- */
  const submitStep2 = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    if (password.length < 8)
      return setError("Le mot de passe doit contenir au moins 8 caractères.");
    if (password !== confpass)
      return setError("Le mot de passe et sa confirmation sont différents.");

    const data = new FormData();
    data.append("prenom", prenom.trim());
    data.append("email", email.trim().toLowerCase());
    data.append("password", password);
    data.append("confpass", confpass);
    if (avatar) data.append("image", avatar);

    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/profile/create`, { method: "POST", body: data });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(
          typeof json.detail === "string"
            ? json.detail
            : "Une erreur est survenue pendant la création du compte."
        );
        if (res.status === 409) setStep(1); // email déjà utilisé
        return;
      }
      setUserKey(json?.profile?.keys ?? "");
      setStep(3);
    } catch {
      setError("Impossible de joindre l’API. Vérifie qu’elle est bien lancée.");
    } finally {
      setLoading(false);
    }
  };

  /* ---------- téléchargement de la clé en .txt ---------- */
  const downloadKey = () => {
    if (!userKey) return;
    const content =
      "FinGuard - Clé utilisateur\r\n" +
      "==========================\r\n\r\n" +
      `Clé : ${userKey}\r\n\r\n` +
      "Gardez ce fichier précieusement : cette clé permet de confirmer votre identité " +
      "en cas d’oubli de mot de passe.\r\n";
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "finguard-cle-utilisateur.txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const goLogin = () => {
    window.location.href = LOGIN_PATH;
  };

  return (
    <div className="fg-root">
      <style>{CSS}</style>

      <div className="fg-viewport" style={{ width: STAGE_W * scale, height: STAGE_H * scale }}>
        <div className="fg-stage" style={{ width: STAGE_W, height: STAGE_H, transform: `scale(${scale})` }}>
          {/* grand bloc blanc avec drop shadow tout autour */}
          <div className="abs bigcard" />
          {/* carte verte de gauche */}
          <div className="abs leftcard" />
          <img className="abs" src={LOGO_SRC} alt="FinGuard" style={{ left: 55, top: 42, width: 272, height: 250 }} />

          {step === 1 && (
            <form className="step" onSubmit={submitStep1} noValidate key="s1">
<span className="t grad" style={{top:101.2,fontSize:95.97,lineHeight:"134.36px",fontWeight:700,color:"transparent",left:369.15,backgroundImage:"linear-gradient(90deg,#2563EB 0%,#153885 100%)",WebkitBackgroundClip:"text",backgroundClip:"text",WebkitTextFillColor:"transparent"}}>{"FinGuard"}</span>
<span className="t" style={{top:315.77,fontSize:24,lineHeight:"33.6px",fontWeight:400,color:"#64748B",left:137.05}}>{"Financial Guarden le logiciel qui protège vos entreprise"}</span>
<span className="t" style={{top:403.58,fontSize:24.03,lineHeight:"35.99px",fontWeight:400,color:"#BFBFBF",left:136.97}}>{"Inscrivez vous des maintenant pour pouvoir béneficier"}<br/>{"de notre aides"}</span>
<div className="abs vline" style={{left:369,top:596,height:101}} />
<div className="abs vline" style={{left:369,top:727,height:101}} />
<div className="abs ring on" style={{left:354,top:566}} />
<span className="t" style={{top:566.73,fontSize:20.7,lineHeight:"28.98px",fontWeight:400,color:"#FF0004",left:354,width:30,textAlign:"center"}}>{"1"}</span>
<span className="t" style={{top:566.58,fontSize:21.53,lineHeight:"30.14px",fontWeight:400,color:"#FF0004",opacity:0.8,left:405.04}}>{"Page d’inscription"}</span>
<div className="abs ring" style={{left:354,top:697}} />
<span className="t" style={{top:697.8,fontSize:20.7,lineHeight:"28.98px",fontWeight:400,color:"#FF0004",left:354,width:30,textAlign:"center"}}>{"2"}</span>
<span className="t" style={{top:698.04,fontSize:20,lineHeight:"27.99px",fontWeight:400,color:"#64748B",opacity:0.8,left:405.66}}>{"Préparation de la création de votre compte"}</span>
<div className="abs ring" style={{left:354,top:828}} />
<span className="t" style={{top:828.82,fontSize:20.7,lineHeight:"28.98px",fontWeight:400,color:"#FF0004",left:354,width:30,textAlign:"center"}}>{"3"}</span>
<span className="t" style={{top:829.02,fontSize:20,lineHeight:"28.01px",fontWeight:400,color:"#64748B",opacity:0.8,left:404.56}}>{"Finalisation de l’inscription"}</span>
<span className="t" style={{top:99.81,fontSize:97.88,lineHeight:"137.03px",fontWeight:400,color:"#2563EB",left:1010.46}}>{"Inscription"}</span>
<span className="t" style={{top:277.3,fontSize:15.82,lineHeight:"22.15px",fontWeight:400,color:"#2563EB",left:954.08}}>{"Pseudonyme"}</span>
<span className="t" style={{top:444.48,fontSize:15.65,lineHeight:"21.91px",fontWeight:400,color:"#2563EB",left:954.09}}>{"Email"}</span>
<div className="abs box" style={{left:936,top:305,width:651,height:76}}><input id="prenom" type="text" value={prenom} onChange={(e) => setPrenom(e.target.value)} placeholder="Entrez votre pseudos ici s’il vous plaît" autoComplete="nickname" style={{paddingLeft:20.01,paddingRight:90}} /></div>
<svg className="abs ico" style={{left:1531,top:326.3,width:30,height:33.33}} viewBox="1531 326.33 30 33.33" fill="none"><path d="M1546 343C1550.6 343 1554.33 339.267 1554.33 334.667C1554.33 330.067 1550.6 326.333 1546 326.333C1541.4 326.333 1537.67 330.067 1537.67 334.667C1537.67 339.267 1541.4 343 1546 343ZM1546 329.667C1548.75 329.667 1551 331.917 1551 334.667C1551 337.417 1548.75 339.667 1546 339.667C1543.25 339.667 1541 337.417 1541 334.667C1541 331.917 1543.25 329.667 1546 329.667ZM1532.67 359.667H1559.33C1560.25 359.667 1561 358.917 1561 358V356.333C1561 349.9 1555.77 344.667 1549.33 344.667H1542.67C1536.23 344.667 1531 349.9 1531 356.333V358C1531 358.917 1531.75 359.667 1532.67 359.667ZM1542.67 348H1549.33C1553.93 348 1557.67 351.733 1557.67 356.333H1534.33C1534.33 351.733 1538.07 348 1542.67 348Z" fill="#BFBFBF" fillOpacity="0.8" fillRule="evenodd" clipRule="evenodd"/></svg>
<div className="abs box" style={{left:936,top:472,width:651,height:76}}><input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Entrez votre email ici s’il vous plaît" autoComplete="email" style={{paddingLeft:20.01,paddingRight:90}} /></div>
<svg className="abs ico" style={{left:1528.2,top:496.7,width:35.56,height:26.67}} viewBox="1528.22 496.67 35.56 26.67" fill="none"><path d="M1561.56 496.667H1530.44C1529.86 496.667 1529.29 496.901 1528.87 497.317C1528.46 497.734 1528.22 498.299 1528.22 498.889V521.111C1528.22 521.7 1528.46 522.266 1528.87 522.682C1529.29 523.099 1529.86 523.333 1530.44 523.333H1561.56C1562.14 523.333 1562.71 523.099 1563.13 522.682C1563.54 522.266 1563.78 521.7 1563.78 521.111V498.889C1563.78 498.299 1563.54 497.734 1563.13 497.317C1562.71 496.901 1562.14 496.667 1561.56 496.667ZM1559.84 521.111H1532.29L1540.07 513.067L1538.47 511.522L1530.44 519.822V500.578L1544.26 514.322C1544.67 514.736 1545.24 514.968 1545.82 514.968C1546.41 514.968 1546.97 514.736 1547.39 514.322L1561.56 500.233V519.678L1553.38 511.5L1551.81 513.067L1559.84 521.111ZM1531.9 498.889H1559.76L1545.82 512.744L1531.9 498.889Z" fill="#BFBFBF" fillOpacity="0.8" fillRule="evenodd" clipRule="evenodd"/></svg>
{error && <p className="abs err" style={{left:955,top:560}}>{error}</p>}
<button type="submit" className="abs btn" style={{left:969,top:614,width:603,height:58,fontSize:39.3}}><span className="sh">s’inscrire</span></button>
<span className="t" style={{top:746.63,fontSize:9.93,lineHeight:"13.91px",fontWeight:400,color:"#64748B",left:1196.47}}>{"Avez vous deja un compte?"}</span>
<a className="t link" href={LOGIN_PATH} style={{top:746.47,fontSize:9.96,lineHeight:"13.94px",fontWeight:400,color:"#2563EB",left:1338.43}}>{"se connecter?"}</a>
<div className="abs dot on" style={{left:1226,top:858,width:52,height:8}} />
<div className="abs dot" style={{left:1283.26,top:860,width:19.44,height:5}} />
<div className="abs dot" style={{left:1305.62,top:860,width:19.44,height:5}} />
            </form>
          )}

          {step === 2 && (
            <form className="step" onSubmit={submitStep2} noValidate key="s2">
<span className="t grad" style={{top:101.2,fontSize:95.97,lineHeight:"134.36px",fontWeight:700,color:"transparent",left:369.15,backgroundImage:"linear-gradient(90deg,#2563EB 0%,#153885 100%)",WebkitBackgroundClip:"text",backgroundClip:"text",WebkitTextFillColor:"transparent"}}>{"FinGuard"}</span>
<span className="t" style={{top:315.77,fontSize:24,lineHeight:"33.6px",fontWeight:400,color:"#64748B",left:137.05}}>{"Financial Guarden le logiciel qui protège vos entreprise"}</span>
<span className="t" style={{top:422.77,fontSize:24,lineHeight:"33.6px",fontWeight:400,color:"#BFBFBF",left:136.97}}>{"Vous etes presque pour la création de votre compte"}</span>
<div className="abs vline" style={{left:380,top:536,height:101}} />
<div className="abs vline" style={{left:380,top:667,height:101}} />
<div className="abs ring" style={{left:365,top:506}} />
<span className="t" style={{top:506.73,fontSize:20.7,lineHeight:"28.98px",fontWeight:400,color:"#FF0004",left:365,width:30,textAlign:"center"}}>{"1"}</span>
<span className="t" style={{top:506.58,fontSize:21.53,lineHeight:"30.14px",fontWeight:400,color:"#64748B",opacity:0.8,left:410.04}}>{"Page d’inscription"}</span>
<div className="abs ring on" style={{left:365,top:637}} />
<span className="t" style={{top:637.8,fontSize:20.7,lineHeight:"28.98px",fontWeight:400,color:"#FF0004",left:365,width:30,textAlign:"center"}}>{"2"}</span>
<span className="t" style={{top:638.04,fontSize:20,lineHeight:"27.99px",fontWeight:400,color:"#FF0004",opacity:0.8,left:410.66}}>{"Préparation de la création de votre compte"}</span>
<div className="abs ring" style={{left:365,top:768}} />
<span className="t" style={{top:768.82,fontSize:20.7,lineHeight:"28.98px",fontWeight:400,color:"#FF0004",left:365,width:30,textAlign:"center"}}>{"3"}</span>
<span className="t" style={{top:769.02,fontSize:20,lineHeight:"28.01px",fontWeight:400,color:"#64748B",opacity:0.8,left:409.56}}>{"Finalisation de l’inscription"}</span>
<span className="t" style={{top:52.54,fontSize:40.41,lineHeight:"56.57px",fontWeight:400,color:"#2563EB",left:971.16}}>{"Configuration de votre profile"}</span>
<button type="button" className="abs avatar" onClick={() => fileRef.current?.click()} aria-label="Ajouter un avatar" style={{left:995,top:176,width:213.3,height:213.3}}>{preview ? <img src={preview} alt="Avatar" /> : <svg className="fill" viewBox="995 1182 213.33 213.33" fill="none"><path d="M1171 1216.67V1270.67C1176.63 1272.5 1182.01 1275.04 1187 1278.23V1216.67C1187 1207.47 1183.35 1198.65 1176.85 1192.15C1170.35 1185.65 1161.53 1182 1152.33 1182H1029.67C1020.47 1182 1011.65 1185.65 1005.15 1192.15C998.652 1198.65 995 1207.47 995 1216.67V1339.33C995 1348.53 998.652 1357.35 1005.15 1363.85C1011.65 1370.35 1020.47 1374 1029.67 1374H1091.23C1088.04 1369.01 1085.5 1363.63 1083.67 1358H1029.67C1024.72 1358 1019.97 1356.03 1016.47 1352.53C1012.97 1349.03 1011 1344.28 1011 1339.33V1216.67C1011 1206.36 1019.36 1198 1029.67 1198H1152.33C1162.64 1198 1171 1206.36 1171 1216.67ZM1053.67 1278H1112.7C1102.13 1284.66 1093.55 1294.06 1087.88 1305.19C1082.21 1316.33 1079.65 1328.79 1080.48 1341.25C1053.39 1337.26 1037.67 1318.05 1037.67 1299.33V1294C1037.67 1289.76 1039.35 1285.69 1042.35 1282.69C1045.35 1279.69 1049.42 1278 1053.67 1278ZM1091 1208.67C1098.78 1208.67 1106.24 1211.76 1111.74 1217.26C1117.24 1222.76 1120.33 1230.22 1120.33 1238C1120.33 1245.78 1117.24 1253.24 1111.74 1258.74C1106.24 1264.24 1098.78 1267.33 1091 1267.33C1083.22 1267.33 1075.76 1264.24 1070.26 1258.74C1064.76 1253.24 1061.67 1245.78 1061.67 1238C1061.67 1230.22 1064.76 1222.76 1070.26 1217.26C1075.76 1211.76 1083.22 1208.67 1091 1208.67ZM1208.33 1336.67C1208.33 1321.11 1202.15 1306.19 1191.15 1295.18C1180.15 1284.18 1165.23 1278 1149.67 1278C1134.11 1278 1119.19 1284.18 1108.18 1295.18C1097.18 1306.19 1091 1321.11 1091 1336.67C1091 1352.23 1097.18 1367.15 1108.18 1378.15C1119.19 1389.15 1134.11 1395.33 1149.67 1395.33C1165.23 1395.33 1180.15 1389.15 1191.15 1378.15C1202.15 1367.15 1208.33 1352.23 1208.33 1336.67ZM1155 1342L1155.01 1368.7C1155.01 1370.11 1154.45 1371.47 1153.45 1372.47C1152.45 1373.47 1151.09 1374.03 1149.68 1374.03C1148.26 1374.03 1146.91 1373.47 1145.91 1372.47C1144.91 1371.47 1144.34 1370.11 1144.34 1368.7V1342H1117.62C1116.21 1342 1114.85 1341.44 1113.85 1340.44C1112.85 1339.44 1112.29 1338.08 1112.29 1336.67C1112.29 1335.25 1112.85 1333.9 1113.85 1332.9C1114.85 1331.9 1116.21 1331.33 1117.62 1331.33H1144.33V1304.67C1144.33 1303.25 1144.9 1301.9 1145.9 1300.9C1146.9 1299.9 1148.25 1299.33 1149.67 1299.33C1151.08 1299.33 1152.44 1299.9 1153.44 1300.9C1154.44 1301.9 1155 1303.25 1155 1304.67V1331.33H1181.63C1183.05 1331.33 1184.41 1331.9 1185.41 1332.9C1186.41 1333.9 1186.97 1335.25 1186.97 1336.67C1186.97 1338.08 1186.41 1339.44 1185.41 1340.44C1184.41 1341.44 1183.05 1342 1181.63 1342H1155Z" fill="#BFBFBF" fillRule="evenodd" clipRule="evenodd"/></svg>}</button>
<button type="button" className="abs btn" onClick={() => fileRef.current?.click()} style={{left:1242,top:222,width:324,height:76}} aria-label="Ajouter un avatar" />
<svg className="abs ico no-pe" style={{left:1257.7,top:238.7,width:42.5,height:42.58}} viewBox="1257.75 1244.71 42.5 42.58" fill="none"><path d="M1266.97 1245.38C1274.97 1244.49 1283.03 1244.49 1291.03 1245.38C1295.45 1245.87 1299.02 1249.36 1299.54 1253.8C1300.49 1261.91 1300.49 1270.09 1299.54 1278.2C1299.02 1282.64 1295.45 1286.13 1291.03 1286.62C1283.03 1287.51 1274.97 1287.51 1266.97 1286.62C1262.55 1286.13 1258.98 1282.64 1258.46 1278.2C1257.51 1270.1 1257.51 1261.91 1258.46 1253.8C1258.72 1251.64 1259.71 1249.64 1261.25 1248.11C1262.8 1246.58 1264.81 1245.62 1266.97 1245.38M1279 1253.1C1279.51 1253.1 1280.01 1253.31 1280.37 1253.67C1280.73 1254.03 1280.94 1254.53 1280.94 1255.04V1264.06H1289.96C1290.47 1264.06 1290.97 1264.27 1291.33 1264.63C1291.69 1264.99 1291.9 1265.49 1291.9 1266C1291.9 1266.51 1291.69 1267.01 1291.33 1267.37C1290.97 1267.73 1290.47 1267.94 1289.96 1267.94H1280.94V1276.96C1280.94 1277.48 1280.73 1277.97 1280.37 1278.33C1280.01 1278.69 1279.51 1278.9 1279 1278.9C1278.49 1278.9 1277.99 1278.69 1277.63 1278.33C1277.27 1277.97 1277.06 1277.48 1277.06 1276.96V1267.94H1268.04C1267.53 1267.94 1267.03 1267.73 1266.67 1267.37C1266.31 1267.01 1266.1 1266.51 1266.1 1266C1266.1 1265.49 1266.31 1264.99 1266.67 1264.63C1267.03 1264.27 1267.53 1264.06 1268.04 1264.06H1277.06V1255.04C1277.06 1254.53 1277.27 1254.03 1277.63 1253.67C1277.99 1253.31 1278.49 1253.1 1279 1253.1Z" fill="#000" fillOpacity="0.61" fillRule="evenodd" clipRule="evenodd"/></svg>
<span className="t" style={{top:245.75,fontSize:20.25,lineHeight:"28.35px",fontWeight:400,color:"#FFFFFF",left:1315.93,pointerEvents:"none"}}>{"Ajouter un avatar"}</span>
<input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={pickAvatar} hidden />
<span className="t" style={{top:406.27,fontSize:15.9,lineHeight:"22.26px",fontWeight:400,color:"#2563EB",left:960.08}}>{"Mot de passe"}</span>
<span className="t" style={{top:531.36,fontSize:15.89,lineHeight:"22.24px",fontWeight:400,color:"#2563EB",left:960.12}}>{"Confirmer le mot de passe"}</span>
<div className="abs box" style={{left:942,top:434,width:651,height:76}}><input id="password" type={showPass ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Veuillez entrer votre mot de passe ici" autoComplete="new-password" style={{paddingLeft:20.02,paddingRight:90}} /></div>
<div className="abs box" style={{left:942,top:559,width:651,height:76}}><input id="confpass" type={showConf ? "text" : "password"} value={confpass} onChange={(e) => setConfpass(e.target.value)} placeholder="Veuillez entrer votre mot de passe ici" autoComplete="new-password" style={{paddingLeft:20.02,paddingRight:90}} /></div>
<button type="button" className="abs eye" onClick={() => setShowPass(v => !v)} aria-label="Afficher / masquer" style={{left:1525,top:452.3,width:53,height:40}}></button>
<svg className="abs ico" style={{left:1533.7,top:460.3,width:36.66,height:23.34}} viewBox="1533.67 1466.33 36.66 23.34" fill="none"><path d="M1552 1487.67C1558.72 1487.67 1564.81 1483.92 1568.08 1478C1564.81 1472.08 1558.72 1468.33 1552 1468.33C1545.28 1468.33 1539.19 1472.08 1535.92 1478C1539.19 1483.92 1545.28 1487.67 1552 1487.67ZM1552 1466.33C1560.01 1466.33 1566.95 1471.08 1570.33 1478C1566.95 1484.92 1560.01 1489.67 1552 1489.67C1543.99 1489.67 1537.05 1484.92 1533.67 1478C1537.05 1471.08 1543.99 1466.33 1552 1466.33ZM1552 1482.67C1553.24 1482.67 1554.42 1482.17 1555.3 1481.3C1556.17 1480.42 1556.67 1479.24 1556.67 1478C1556.67 1476.76 1556.17 1475.58 1555.3 1474.7C1554.42 1473.82 1553.24 1473.33 1552 1473.33C1550.76 1473.33 1549.58 1473.82 1548.7 1474.7C1547.82 1475.58 1547.33 1476.76 1547.33 1478C1547.33 1479.24 1547.82 1480.42 1548.7 1481.3C1549.58 1482.17 1550.76 1482.67 1552 1482.67ZM1552 1484.67C1550.23 1484.67 1548.54 1483.96 1547.29 1482.71C1546.04 1481.46 1545.33 1479.77 1545.33 1478C1545.33 1476.23 1546.04 1474.54 1547.29 1473.29C1548.54 1472.04 1550.23 1471.33 1552 1471.33C1553.77 1471.33 1555.46 1472.04 1556.71 1473.29C1557.96 1474.54 1558.67 1476.23 1558.67 1478C1558.67 1479.77 1557.96 1481.46 1556.71 1482.71C1555.46 1483.96 1553.77 1484.67 1552 1484.67Z" fill="#BFBFBF" fillOpacity="0.8" fillRule="evenodd" clipRule="evenodd"/></svg>
{showPass && <svg className="abs ico" style={{left:1533.7,top:460.3,width:36.6,height:23.4}} viewBox="0 0 36.6 23.4"><path d="M3 21.5L33.6 2" stroke="#BFBFBF" strokeWidth="2.4" strokeLinecap="round"/></svg>}
<button type="button" className="abs eye" onClick={() => setShowConf(v => !v)} aria-label="Afficher / masquer" style={{left:1525,top:577.3,width:53,height:40}}></button>
<svg className="abs ico" style={{left:1533.7,top:585.3,width:36.66,height:23.34}} viewBox="1533.67 1466.33 36.66 23.34" fill="none"><path d="M1552 1487.67C1558.72 1487.67 1564.81 1483.92 1568.08 1478C1564.81 1472.08 1558.72 1468.33 1552 1468.33C1545.28 1468.33 1539.19 1472.08 1535.92 1478C1539.19 1483.92 1545.28 1487.67 1552 1487.67ZM1552 1466.33C1560.01 1466.33 1566.95 1471.08 1570.33 1478C1566.95 1484.92 1560.01 1489.67 1552 1489.67C1543.99 1489.67 1537.05 1484.92 1533.67 1478C1537.05 1471.08 1543.99 1466.33 1552 1466.33ZM1552 1482.67C1553.24 1482.67 1554.42 1482.17 1555.3 1481.3C1556.17 1480.42 1556.67 1479.24 1556.67 1478C1556.67 1476.76 1556.17 1475.58 1555.3 1474.7C1554.42 1473.82 1553.24 1473.33 1552 1473.33C1550.76 1473.33 1549.58 1473.82 1548.7 1474.7C1547.82 1475.58 1547.33 1476.76 1547.33 1478C1547.33 1479.24 1547.82 1480.42 1548.7 1481.3C1549.58 1482.17 1550.76 1482.67 1552 1482.67ZM1552 1484.67C1550.23 1484.67 1548.54 1483.96 1547.29 1482.71C1546.04 1481.46 1545.33 1479.77 1545.33 1478C1545.33 1476.23 1546.04 1474.54 1547.29 1473.29C1548.54 1472.04 1550.23 1471.33 1552 1471.33C1553.77 1471.33 1555.46 1472.04 1556.71 1473.29C1557.96 1474.54 1558.67 1476.23 1558.67 1478C1558.67 1479.77 1557.96 1481.46 1556.71 1482.71C1555.46 1483.96 1553.77 1484.67 1552 1484.67Z" fill="#BFBFBF" fillOpacity="0.8" fillRule="evenodd" clipRule="evenodd"/></svg>
{showConf && <svg className="abs ico" style={{left:1533.7,top:585.3,width:36.6,height:23.4}} viewBox="0 0 36.6 23.4"><path d="M3 21.5L33.6 2" stroke="#BFBFBF" strokeWidth="2.4" strokeLinecap="round"/></svg>}
{error && <p className="abs err" style={{left:955,top:644}}>{error}</p>}
<button type="button" className="abs chk" onClick={() => setAutoLogin((v) => !v)} style={{left:947,top:676,width:330,height:32}} aria-label="Se connecter directement après confirmation" />
<svg className="abs ico no-pe" style={{left:953,top:681,width:22,height:22}} viewBox="953 1687 22 22" fill="none"><path d="M975 1698C975 1704.08 970.075 1709 964 1709C957.925 1709 953 1704.08 953 1698C953 1691.92 957.925 1687 964 1687C970.075 1687 975 1691.92 975 1698ZM954.695 1698C954.695 1703.14 958.861 1707.3 964 1707.3C969.139 1707.3 973.305 1703.14 973.305 1698C973.305 1692.86 969.139 1688.7 964 1688.7C958.861 1688.7 954.695 1692.86 954.695 1698Z" fill="#D9D9D9" fillRule="evenodd" clipRule="evenodd"/></svg>
{autoLogin && <div className="abs chk-dot" style={{left:958.5,top:686.5}} />}
<span className="t" style={{top:683.6,fontSize:11.93,lineHeight:"16.7px",fontWeight:400,color:"#64748B",left:981.04,pointerEvents:"none"}}>{"se connecté directement après confirmation"}</span>
<button type="submit" className="abs btn" disabled={loading} style={{left:1420,top:670,width:173,height:52,fontSize:14.5}}>{loading ? "Création..." : "Validé"}</button>
<button type="button" className="abs back" onClick={() => { setError(""); setStep(1); }} style={{left:955,top:760}}>← Retour</button>
<div className="abs dot" style={{left:1226,top:860,width:20,height:5}} />
<div className="abs dot on" style={{left:1250.78,top:858,width:53.5,height:8}} />
<div className="abs dot" style={{left:1308,top:860,width:20,height:5}} />
            </form>
          )}

          {step === 3 && (
            <div className="step" key="s3">
<span className="t grad" style={{top:101.2,fontSize:95.97,lineHeight:"134.36px",fontWeight:700,color:"transparent",left:369.15,backgroundImage:"linear-gradient(90deg,#2563EB 0%,#153885 100%)",WebkitBackgroundClip:"text",backgroundClip:"text",WebkitTextFillColor:"transparent"}}>{"FinGuard"}</span>
<span className="t" style={{top:315.77,fontSize:24,lineHeight:"33.6px",fontWeight:400,color:"#64748B",left:137.05}}>{"Financial Guarden le logiciel qui protège vos entreprise"}</span>
<span className="t" style={{top:371.7,fontSize:24.07,lineHeight:"35.93px",fontWeight:400,color:"#BFBFBF",left:137.05}}>{"Bonne nouvelle votre inscription c bien fini sans erreur"}<br/>{",veuillez attendre le code de verification venant de"}<br/>{"l’administrateur afin de  validé le compte"}</span>
<div className="abs vline" style={{left:380,top:519,height:101}} />
<div className="abs vline" style={{left:380,top:650,height:101}} />
<div className="abs ring" style={{left:365,top:489}} />
<span className="t" style={{top:489.73,fontSize:20.7,lineHeight:"28.98px",fontWeight:400,color:"#FF0004",left:365,width:30,textAlign:"center"}}>{"1"}</span>
<span className="t" style={{top:489.58,fontSize:21.53,lineHeight:"30.14px",fontWeight:400,color:"#64748B",opacity:0.8,left:410.04}}>{"Page d’inscription"}</span>
<div className="abs ring" style={{left:365,top:620}} />
<span className="t" style={{top:620.8,fontSize:20.7,lineHeight:"28.98px",fontWeight:400,color:"#FF0004",left:365,width:30,textAlign:"center"}}>{"2"}</span>
<span className="t" style={{top:621.04,fontSize:20,lineHeight:"27.99px",fontWeight:400,color:"#64748B",opacity:0.8,left:410.16}}>{"Préparation de la création de votre compte"}</span>
<div className="abs ring on" style={{left:365,top:751}} />
<span className="t" style={{top:751.82,fontSize:20.7,lineHeight:"28.98px",fontWeight:400,color:"#FF0004",left:365,width:30,textAlign:"center"}}>{"3"}</span>
<span className="t" style={{top:752.02,fontSize:20,lineHeight:"28.01px",fontWeight:400,color:"#FF0004",opacity:0.8,left:409.56}}>{"Finalisation de l’inscription"}</span>
<span className="t" style={{top:110.58,fontSize:40.43,lineHeight:"60.17px",fontWeight:400,color:"#2563EB",left:652.75,width:1200,textAlign:"center"}}>{"Finalisation de la création de"}<br/>{"votre compte"}</span>
<span className="t" style={{top:230.73,fontSize:13.9,lineHeight:"20.96px",fontWeight:400,color:"#64748B",left:957.04}}>{"Félicitation votre compte a été creer ,nous vous avons générer un clé d’utilisateur unique"}<br/>{"propre a vot re compte ci dessous ,veuillier le garder précieusement afin de confirmer votre"}<br/>{"identié au cas d’oublie de mot de passe ."}</span>
<span className="t" style={{top:293.72,fontSize:13.9,lineHeight:"20.98px",fontWeight:400,color:"#BFBFBF",left:957.1}}>{"Remarque : ce combinaison de mot est votre clé d’identité , il est télechargable sous forme"}<br/>{"de fichier texte  afin de facilite la difficulté de sauvegarde."}</span>
<div className="abs box keybox" style={{left:1077,top:406,width:395,height:83}}><span className={"t key" + (userKey ? " ready" : "")} style={{left:19.31,top:26.85,fontSize:24,lineHeight:"33.6px",fontWeight:700}}>{userKey || "FIN-XXXX-XXXX"}</span><button type="button" className="dl" onClick={downloadKey} disabled={!userKey}>Télécharger</button></div>
<button type="button" className="abs btn" onClick={goLogin} style={{left:969,top:589,width:603,height:58,fontSize:39.3}}><span className="sh">se connecter</span></button>
<div className="abs dot" style={{left:1226,top:860,width:20,height:5}} />
<div className="abs dot" style={{left:1250.51,top:860,width:20,height:5}} />
<div className="abs dot on" style={{left:1274.44,top:858,width:53.5,height:8}} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const CSS = `
@import url("https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&display=swap");

.fg-root, .fg-root * { box-sizing: border-box; }
.fg-root {
  position: fixed; inset: 0; overflow: auto; background: #fff;
  display: flex; align-items: center; justify-content: center;
  font-family: "Poppins", system-ui, sans-serif; color: #0F172A;
}
.fg-viewport { position: relative; flex: none; }
.fg-stage { position: absolute; left: 0; top: 0; transform-origin: 0 0; background: #fff; }
.fg-root .abs { position: absolute; }
.fg-root .t { position: absolute; white-space: pre; margin: 0; }
.fg-root .grad { display: inline-block; }
.fg-root .step { position: absolute; inset: 0; animation: fg-fade .4s ease both; }
@keyframes fg-fade { from { opacity: 0; } to { opacity: 1; } }

/* blocs */
.fg-root .bigcard {
  left: 24px; top: 18px; width: 1600px; height: 864px; border-radius: 80px; background: #fff;
  box-shadow: 0 0 12px rgba(0,0,0,.18), 0 4px 4px rgba(0,0,0,.25);
}
.fg-root .leftcard {
  left: 22px; top: 18px; width: 889px; height: 864px; border-radius: 80px;
  background: radial-gradient(ellipse 889px 864px at 50% 0%, rgba(0,255,115,.2) 0%, rgba(0,255,115,0) 100%), #fff;
  box-shadow: 0 4px 22px rgba(179,179,179,.25);
}

/* timeline */
.fg-root .vline { width: 1px; background: #FF0000; }
.fg-root .ring { width: 30px; height: 30px; border-radius: 50%; border: 1px solid #FF0000; background: #fff; }
.fg-root .ring.on { background: rgba(255,58,58,.4); }

/* champs */
.fg-root .box {
  border-radius: 20px; background: #fff;
  box-shadow: inset -4px -4px 8px rgba(179,179,179,.25), inset 4px 4px 8px rgba(179,179,179,.25);
}
.fg-root .box input {
  width: 100%; height: 100%; border: 0; outline: 0; background: transparent; border-radius: 20px;
  font: inherit; font-size: 15px; color: #0F172A; padding-bottom: 2px;
}
.fg-root .box input::placeholder { color: #BFBFBF; opacity: .8; font-size: 12.9px; }
.fg-root .box:focus-within { box-shadow: inset -4px -4px 8px rgba(179,179,179,.25), inset 4px 4px 8px rgba(179,179,179,.25), 0 0 0 2px rgba(37,99,235,.45); }
.fg-root .ico, .fg-root .no-pe { pointer-events: none; }
.fg-root .eye, .fg-root .chk, .fg-root .back, .fg-root .avatar { background: none; border: 0; padding: 0; cursor: pointer; font-family: inherit; }
.fg-root .avatar img { width: 100%; height: 100%; object-fit: cover; border-radius: 44px; display: block; }
.fg-root .avatar .fill { width: 100%; height: 100%; display: block; }
.fg-root .chk-dot { width: 11px; height: 11px; border-radius: 50%; background: #2563EB; pointer-events: none; }
.fg-root .back { color: #64748B; font-size: 13px; }
.fg-root .back:hover { color: #2563EB; }
.fg-root .err { margin: 0; color: #E11D48; font-size: 13px; }

/* boutons */
.fg-root .btn {
  border: 0; border-radius: 20px; background: #2563EB; color: #fff; cursor: pointer; font-family: inherit;
  font-weight: 400; display: flex; align-items: center; justify-content: center; padding: 0; transition: filter .15s;
}
.fg-root .btn:hover { filter: brightness(1.08); }
.fg-root .btn:disabled { opacity: .6; cursor: wait; }
.fg-root .sh { text-shadow: 0 4px 4px rgba(0,0,0,.25); line-height: 1; }
.fg-root .link { text-decoration: none; cursor: pointer; }
.fg-root .link:hover { text-decoration: underline; }

/* case clé */
.fg-root .keybox { border-radius: 15px; overflow: hidden; }
.fg-root .key { color: #BFBFBF; }
.fg-root .key.ready { color: #0F172A; }
.fg-root .dl {
  position: absolute; left: 241px; top: 0; width: 154px; height: 83px; border: 0; background: #2563EB; color: #fff;
  font-family: inherit; font-size: 14px; cursor: pointer; transition: filter .15s;
}
.fg-root .dl:hover { filter: brightness(1.08); }
.fg-root .dl:disabled { opacity: .5; cursor: not-allowed; }

/* pastilles */
.fg-root .dot { border-radius: 999px; background: rgba(191,191,191,.42); }
.fg-root .dot.on { background: rgba(100,116,139,.4); box-shadow: 0 1px 4px rgba(0,0,0,.25); }
`;
