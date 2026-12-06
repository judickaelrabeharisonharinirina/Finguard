import { useId, type CSSProperties } from "react";

/**
 * FinguardLoader : écran de chargement animé (logo qui se dessine + graphique + barre de progression).
 * Aucune dépendance. Fonctionne en Server ou Client Component (App Router ou Pages Router).
 *
 * Usage :
 *   <FinguardLoader />                 // boucle automatique, plein écran
 *   <FinguardLoader progress={42} />   // barre pilotée par ton état (0-100)
 *   <FinguardLoader fullScreen={false} size={80} showBrand={false} />  // version inline
 */

export interface FinguardLoaderProps {
  /** Largeur du logo en px (la barre et l'espacement suivent). Défaut : 120 */
  size?: number;
  /** 0-100. Si absent, la barre tourne en boucle avec l'animation. */
  progress?: number;
  /** Plein écran fixe (true) ou bloc inline (false). Défaut : true */
  fullScreen?: boolean;
  /** Affiche le mot "Finguard" en bas à droite (plein écran uniquement). Défaut : true */
  showBrand?: boolean;
  /** Couleur de fond du mode plein écran. Défaut : #ffffff */
  background?: string;
  /** Texte lu par les lecteurs d'écran. */
  label?: string;
  className?: string;
}

/* ───────────── Tracés (extraits du Figma, repère d'origine 1920x1080) ───────────── */

// Les 4 côtés du cadre, dans l'ordre d'apparition : gauche, haut, droite, bas
const SIDES: string[] = ["M916.095 476.034L929.932 462V589.4H904V487.87L916.095 476.034Z", "M917.997 474.127L904 488H1031.07V462H929.803L917.997 474.127Z", "M1044.9 603.966L1031.07 618V490.6H1057V592.13L1044.9 603.966Z", "M1043 605.873L1057 592H929.932V618H1031.2L1043 605.873Z"];

// Courbe / flèche (partie haute du graphique)
const ARROW = "M943.49 536.889C943.494 535.771 944.012 534.717 944.896 534.031L965.72 517.876C967.31 516.643 969.485 516.483 971.238 517.47L1003.64 535.711C1004.83 536.38 1006.23 536.535 1007.54 536.14L1015.32 533.786C1017.68 533.073 1020.06 534.83 1020.08 537.295C1020.09 538.905 1019.06 540.336 1017.52 540.829L1007.51 544.056C1006.21 544.476 1004.79 544.343 1003.59 543.688L971.248 526.081C969.473 525.115 967.292 525.311 965.719 526.579L949.402 539.73C947.022 541.648 943.481 539.947 943.49 536.889Z";

// Pièces du graphique : 0-3 = sommets, 4-7 = barres
const CHART: string[] = ["M943.511 524.474C943.526 519.662 947.44 515.773 952.252 515.789L956.376 515.802C958.911 515.81 960.959 517.872 960.951 520.406L943.482 533.73L943.511 524.474Z", "M982.523 515.776C982.538 510.967 986.449 507.081 991.258 507.097C996.067 507.113 999.953 511.024 999.938 515.833L999.909 524.897C999.899 528.301 996.22 530.429 993.264 528.741L984.216 523.575C983.157 522.97 982.504 521.842 982.508 520.621L982.523 515.776Z", "M1002.33 510.826C1002.34 506.02 1006.25 502.138 1011.06 502.153C1015.86 502.169 1019.74 506.077 1019.73 510.882L1019.68 527.489C1019.67 529.678 1018.24 531.608 1016.15 532.252L1007.02 535.06C1006.06 535.357 1005.02 535.245 1004.14 534.75C1002.98 534.096 1002.26 532.865 1002.26 531.533L1002.33 510.826Z", "M963.011 515.994C963.02 513.1 965.374 510.761 968.268 510.771L973.002 510.786C977.124 510.799 980.456 514.152 980.443 518.275C980.438 519.705 978.893 520.599 977.651 519.889L969.609 515.293C968.747 514.8 967.67 514.897 966.91 515.535L965.164 517.002C964.31 517.719 963.007 517.109 963.011 515.994Z", "M943.947 547.868C943.952 546.346 944.65 544.909 945.843 543.964L950.125 540.573L952.719 538.425C955.984 535.721 960.922 538.052 960.908 542.292L960.823 569.623C960.809 574.302 957.004 578.083 952.325 578.068C947.646 578.053 943.865 574.247 943.879 569.569L943.947 547.868Z", "M963.49 532.095C963.495 530.543 964.22 529.082 965.452 528.139L965.986 527.731C967.56 526.527 969.696 526.367 971.433 527.322L977.824 530.838C979.427 531.719 980.42 533.406 980.414 535.235L980.307 569.719C980.292 574.396 976.49 578.174 971.813 578.159C967.137 578.144 963.358 574.341 963.373 569.664L963.49 532.095Z", "M982.519 541.069C982.53 537.5 986.341 535.231 989.484 536.922L996.888 541.053C998.476 541.939 999.457 543.617 999.452 545.436L999.376 569.678C999.361 574.358 995.556 578.139 990.876 578.124C986.197 578.109 982.415 574.303 982.43 569.623L982.519 541.069Z", "M1002.72 546.879C1002.73 545.632 1004.04 544.825 1005.15 545.388C1005.55 545.587 1006.01 545.622 1006.43 545.487L1013.14 543.319C1016.38 542.275 1019.69 544.694 1019.68 548.094L1019.61 569.575C1019.6 574.258 1015.79 578.042 1011.1 578.027C1006.42 578.012 1002.64 574.203 1002.65 569.52L1002.72 546.879Z"];

// Mot "Finguard"
const WORDMARK: string[] = ["M1825.38 1041.96V1044.7H1819.66V1047.66H1823.94V1050.32H1819.66V1056H1816.24V1041.96H1825.38ZM1828.9 1043.68C1828.3 1043.68 1827.8 1043.51 1827.42 1043.16C1827.04 1042.8 1826.86 1042.36 1826.86 1041.84C1826.86 1041.31 1827.04 1040.87 1827.42 1040.52C1827.8 1040.16 1828.3 1039.98 1828.9 1039.98C1829.48 1039.98 1829.96 1040.16 1830.34 1040.52C1830.72 1040.87 1830.92 1041.31 1830.92 1041.84C1830.92 1042.36 1830.72 1042.8 1830.34 1043.16C1829.96 1043.51 1829.48 1043.68 1828.9 1043.68ZM1830.6 1044.84V1056H1827.18V1044.84H1830.6ZM1839.88 1044.72C1841.18 1044.72 1842.22 1045.15 1843 1046C1843.78 1046.84 1844.18 1048 1844.18 1049.48V1056H1840.78V1049.94C1840.78 1049.19 1840.58 1048.61 1840.2 1048.2C1839.81 1047.79 1839.29 1047.58 1838.64 1047.58C1837.98 1047.58 1837.46 1047.79 1837.08 1048.2C1836.69 1048.61 1836.5 1049.19 1836.5 1049.94V1056H1833.08V1044.84H1836.5V1046.32C1836.84 1045.83 1837.31 1045.44 1837.9 1045.16C1838.48 1044.87 1839.14 1044.72 1839.88 1044.72ZM1850.79 1044.68C1851.58 1044.68 1852.27 1044.84 1852.85 1045.16C1853.45 1045.48 1853.91 1045.9 1854.23 1046.42V1044.84H1857.65V1055.98C1857.65 1057.01 1857.45 1057.93 1857.03 1058.76C1856.63 1059.6 1856.01 1060.27 1855.17 1060.76C1854.35 1061.25 1853.31 1061.5 1852.07 1061.5C1850.42 1061.5 1849.08 1061.11 1848.05 1060.32C1847.03 1059.55 1846.44 1058.49 1846.29 1057.16H1849.67C1849.78 1057.59 1850.03 1057.92 1850.43 1058.16C1850.83 1058.41 1851.33 1058.54 1851.91 1058.54C1852.62 1058.54 1853.18 1058.33 1853.59 1057.92C1854.02 1057.52 1854.23 1056.87 1854.23 1055.98V1054.4C1853.9 1054.92 1853.44 1055.35 1852.85 1055.68C1852.27 1056 1851.58 1056.16 1850.79 1056.16C1849.87 1056.16 1849.04 1055.93 1848.29 1055.46C1847.55 1054.98 1846.95 1054.31 1846.51 1053.44C1846.09 1052.56 1845.87 1051.55 1845.87 1050.4C1845.87 1049.25 1846.09 1048.25 1846.51 1047.38C1846.95 1046.51 1847.55 1045.85 1848.29 1045.38C1849.04 1044.91 1849.87 1044.68 1850.79 1044.68ZM1854.23 1050.42C1854.23 1049.57 1853.99 1048.89 1853.51 1048.4C1853.05 1047.91 1852.47 1047.66 1851.79 1047.66C1851.11 1047.66 1850.53 1047.91 1850.05 1048.4C1849.59 1048.88 1849.35 1049.55 1849.35 1050.4C1849.35 1051.25 1849.59 1051.93 1850.05 1052.44C1850.53 1052.93 1851.11 1053.18 1851.79 1053.18C1852.47 1053.18 1853.05 1052.93 1853.51 1052.44C1853.99 1051.95 1854.23 1051.27 1854.23 1050.42ZM1871.15 1044.84V1056H1867.73V1054.48C1867.38 1054.97 1866.91 1055.37 1866.31 1055.68C1865.72 1055.97 1865.07 1056.12 1864.35 1056.12C1863.49 1056.12 1862.74 1055.93 1862.09 1055.56C1861.43 1055.17 1860.93 1054.62 1860.57 1053.9C1860.21 1053.18 1860.03 1052.33 1860.03 1051.36V1044.84H1863.43V1050.9C1863.43 1051.65 1863.62 1052.23 1864.01 1052.64C1864.39 1053.05 1864.91 1053.26 1865.57 1053.26C1866.23 1053.26 1866.76 1053.05 1867.15 1052.64C1867.53 1052.23 1867.73 1051.65 1867.73 1050.9V1044.84H1871.15ZM1872.92 1050.4C1872.92 1049.25 1873.14 1048.25 1873.56 1047.38C1874 1046.51 1874.6 1045.85 1875.34 1045.38C1876.09 1044.91 1876.92 1044.68 1877.84 1044.68C1878.63 1044.68 1879.32 1044.84 1879.9 1045.16C1880.5 1045.48 1880.96 1045.9 1881.28 1046.42V1044.84H1884.7V1056H1881.28V1054.42C1880.95 1054.94 1880.48 1055.36 1879.88 1055.68C1879.3 1056 1878.61 1056.16 1877.82 1056.16C1876.92 1056.16 1876.09 1055.93 1875.34 1055.46C1874.6 1054.98 1874 1054.31 1873.56 1053.44C1873.14 1052.56 1872.92 1051.55 1872.92 1050.4ZM1881.28 1050.42C1881.28 1049.57 1881.04 1048.89 1880.56 1048.4C1880.1 1047.91 1879.52 1047.66 1878.84 1047.66C1878.16 1047.66 1877.58 1047.91 1877.1 1048.4C1876.64 1048.88 1876.4 1049.55 1876.4 1050.4C1876.4 1051.25 1876.64 1051.93 1877.1 1052.44C1877.58 1052.93 1878.16 1053.18 1878.84 1053.18C1879.52 1053.18 1880.1 1052.93 1880.56 1052.44C1881.04 1051.95 1881.28 1051.27 1881.28 1050.42ZM1890.6 1046.7C1891 1046.09 1891.5 1045.61 1892.1 1045.26C1892.7 1044.9 1893.36 1044.72 1894.1 1044.72V1048.34H1893.16C1892.3 1048.34 1891.66 1048.53 1891.24 1048.9C1890.81 1049.26 1890.6 1049.9 1890.6 1050.82V1056H1887.18V1044.84H1890.6V1046.7ZM1895.05 1050.4C1895.05 1049.25 1895.27 1048.25 1895.69 1047.38C1896.13 1046.51 1896.73 1045.85 1897.47 1045.38C1898.22 1044.91 1899.05 1044.68 1899.97 1044.68C1900.71 1044.68 1901.37 1044.83 1901.97 1045.14C1902.59 1045.45 1903.07 1045.86 1903.41 1046.38V1041.2H1906.83V1056H1903.41V1054.4C1903.09 1054.93 1902.63 1055.36 1902.03 1055.68C1901.45 1056 1900.76 1056.16 1899.97 1056.16C1899.05 1056.16 1898.22 1055.93 1897.47 1055.46C1896.73 1054.98 1896.13 1054.31 1895.69 1053.44C1895.27 1052.56 1895.05 1051.55 1895.05 1050.4ZM1903.41 1050.42C1903.41 1049.57 1903.17 1048.89 1902.69 1048.4C1902.23 1047.91 1901.65 1047.66 1900.97 1047.66C1900.29 1047.66 1899.71 1047.91 1899.23 1048.4C1898.77 1048.88 1898.53 1049.55 1898.53 1050.4C1898.53 1051.25 1898.77 1051.93 1899.23 1052.44C1899.71 1052.93 1900.29 1053.18 1900.97 1053.18C1901.65 1053.18 1902.23 1052.93 1902.69 1052.44C1903.17 1051.95 1903.41 1051.27 1903.41 1050.42Z"];

/* ───────────── Animation (boucle de 2,7 s, comme dans la vidéo Figma) ───────────── */

const DURATION = 2.7; // secondes

type Step = [number, string];
const kf = (name: string, steps: Step[]) =>
  `@keyframes ${name}{${steps.map(([p, s]) => `${p}%{${s}}`).join("")}}`;

const keyframes = [
  // 1) Les côtés se dessinent un par un (trait fin), puis s'effacent quand le remplissage arrive
  ...SIDES.map((_, i) => {
    const s = 2 + i * 8;
    return kf(`fgl-draw${i}`, [
      [0, "stroke-dashoffset:1;opacity:0"],
      [s, "stroke-dashoffset:1;opacity:0"],
      [s + 10, "stroke-dashoffset:0;opacity:.6"],
      [54, "opacity:.6"],
      [64, "opacity:0"],
      [100, "opacity:0"],
    ]);
  }),
  // 2) Le cadre se remplit (gris ardoise, 40 %)
  kf("fgl-fill", [
    [0, "opacity:0"],
    [54, "opacity:0"],
    [66, "opacity:.4"],
    [100, "opacity:.4"],
  ]),
  // 3) Les 4 barres poussent depuis le bas, décalées
  ...[0, 1, 2, 3].map((i) =>
    kf(`fgl-bar${i}`, [
      [0, "transform:scaleY(0);opacity:0"],
      [34 + i * 4, "transform:scaleY(0);opacity:0"],
      [48 + i * 4, "transform:scaleY(1);opacity:1"],
      [100, "transform:scaleY(1);opacity:1"],
    ]),
  ),
  // 4) Courbe + sommets apparaissent
  kf("fgl-top", [
    [0, "opacity:0"],
    [56, "opacity:0"],
    [66, "opacity:1"],
    [100, "opacity:1"],
  ]),
  // 5) Fondu de sortie du logo avant la boucle suivante
  kf("fgl-logo", [
    [0, "opacity:1"],
    [86, "opacity:1"],
    [97, "opacity:0"],
    [100, "opacity:0"],
  ]),
  // 6) Barre de progression (mode auto) : 5 % -> 100 %
  kf("fgl-progress", [
    [0, "clip-path:inset(0 94.5% 0 0 round 999px)"],
    [84, "clip-path:inset(0 0% 0 0 round 999px)"],
    [100, "clip-path:inset(0 0% 0 0 round 999px)"],
  ]),
  kf("fgl-track", [
    [0, "opacity:1"],
    [88, "opacity:1"],
    [97, "opacity:0"],
    [100, "opacity:0"],
  ]),
].join("");

const A = `${DURATION}s infinite both`;

const CSS = `
${keyframes}
.fgl-draw{fill:none;stroke:#000;stroke-width:2;stroke-linejoin:round;stroke-dasharray:1;stroke-dashoffset:0;opacity:0}
.fgl-fill{fill:#0F172A;opacity:.4;animation:fgl-fill ${A} ease-in-out}
.fgl-logo{animation:fgl-logo ${A} ease-in-out}
.fgl-bar{transform-box:fill-box;transform-origin:50% 100%}
.fgl-top{animation:fgl-top ${A} ease-in-out}
.fgl-track{animation:fgl-track ${A} linear}
.fgl-progress{animation:fgl-progress ${A} cubic-bezier(.45,.05,.35,1)}
${SIDES.map((_, i) => `.fgl-draw${i}{animation:fgl-draw${i} ${A} ease-in-out}`).join("\n")}
${[0, 1, 2, 3].map((i) => `.fgl-bar${i}{animation:fgl-bar${i} ${A} cubic-bezier(.2,.8,.2,1)}`).join("\n")}
.fgl-controlled .fgl-track,.fgl-controlled .fgl-progress{animation:none}
@media (prefers-reduced-motion:reduce){.fgl-root *{animation:none!important}}
`;

/* ───────────── Composant ───────────── */

export default function FinguardLoader({
  size = 120,
  progress,
  fullScreen = true,
  showBrand = true,
  background = "#ffffff",
  label = "Chargement en cours",
  className,
}: FinguardLoaderProps) {
  const uid = useId().replace(/:/g, "");
  const gid = (n: number) => `${uid}g${n}`;
  const controlled = typeof progress === "number";
  const pct = controlled ? Math.min(100, Math.max(0, progress as number)) : 0;

  // Proportions du Figma : logo 153 px, barre 200 x 11 px, espace 17 px
  const barW = size * (200 / 153);
  const barH = Math.max(4, size * (11 / 153));
  const gap = size * (17 / 153);

  const root: CSSProperties = {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    ...(fullScreen
      ? { position: "fixed", inset: 0, zIndex: 9999, background }
      : null),
  };

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className={`fgl-root${controlled ? " fgl-controlled" : ""}${className ? " " + className : ""}`}
      style={root}
    >
      <style>{CSS}</style>

      {/* Logo */}
      <svg
        width={size}
        height={size * (160 / 157)}
        viewBox="902 460 157 160"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="fgl-logo"
        style={{ overflow: "visible" }}
      >
        <defs>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => (
            <linearGradient key={n} id={gid(n)} x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#0088FF" />
              <stop offset="1" stopColor="#005299" />
            </linearGradient>
          ))}
        </defs>

        {/* Cadre rempli */}
        {SIDES.map((d, i) => (
          <path key={`f${i}`} d={d} className="fgl-fill" />
        ))}

        {/* Cadre en trait (se dessine avant le remplissage) */}
        {SIDES.map((d, i) => (
          <path key={`o${i}`} d={d} pathLength={1} className={`fgl-draw fgl-draw${i}`} />
        ))}

        {/* Sommets + courbe */}
        <g className="fgl-top">
          {[0, 1, 2, 3].map((n) => (
            <path key={n} d={CHART[n]} fill={`url(#${gid(n)})`} />
          ))}
          <path d={ARROW} fill="#000DFF" />
          <path d={ARROW} fill="#000" fillOpacity={0.2} />
        </g>

        {/* Barres */}
        {[0, 1, 2, 3].map((n) => (
          <path
            key={n}
            d={CHART[n + 4]}
            fill={`url(#${gid(n + 4)})`}
            className={`fgl-bar fgl-bar${n}`}
          />
        ))}
      </svg>

      {/* Barre de progression */}
      <div
        className="fgl-track"
        style={{
          marginTop: gap,
          width: barW,
          height: barH,
          borderRadius: 999,
          background: "rgba(100,116,139,.2)",
          overflow: "hidden",
        }}
      >
        <div
          className="fgl-progress"
          style={{
            width: "100%",
            height: "100%",
            borderRadius: 999,
            background: "#64748B",
            ...(controlled
              ? {
                  clipPath: `inset(0 ${100 - pct}% 0 0 round 999px)`,
                  transition: "clip-path .4s ease-out",
                }
              : null),
          }}
        />
      </div>

      {/* Marque en bas à droite */}
      {fullScreen && showBrand && (
        <svg
          aria-hidden="true"
          viewBox="1812 1036 100 30"
          width={100}
          height={30}
          style={{ position: "absolute", right: 24, bottom: 20 }}
        >
          <defs>
            <linearGradient
              id={`${uid}w`}
              gradientUnits="userSpaceOnUse"
              x1="1815"
              y1="1049"
              x2="1909"
              y2="1049"
            >
              <stop stopColor="#0088FF" />
              <stop offset="1" stopColor="#000DFF" />
            </linearGradient>
          </defs>
          {WORDMARK.map((d, i) => (
            <path key={i} d={d} fill={`url(#${uid}w)`} />
          ))}
        </svg>
      )}
    </div>
  );
}
