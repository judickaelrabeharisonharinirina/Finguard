'use client';

import React, { useRef, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { NAV_ART, BUTTON_W, BUTTON_H } from './NavButtonsArt';

/**
 * Navbar "Verre Liquide" avec 5 boutons cliquables.
 *
 * États de chaque bouton (issus de Component_5.svg) :
 *  - actif       : bleu + pastille  → le bouton sélectionné (un seul à la fois)
 *  - curseur     : grand, noir + pastille → survol souris (ou focus clavier) d'un bouton non sélectionné
 *  - désactivé   : petit, noir simple → tous les autres
 *
 * Par défaut "accueil" est sélectionné.
 *
 * Props :
 *  - value / defaultValue : id sélectionné (contrôlé / non contrôlé), défaut 'accueil'
 *  - onChange(id)         : appelé à chaque changement de sélection
 */

export const NAV_ITEMS = [
  { id: 'accueil', label: 'Accueil' },
  { id: 'requete', label: 'Requête' },
  { id: 'entreprise', label: 'Entreprise' },
  { id: 'historique', label: 'Historiques' },
  { id: 'parametre', label: 'Paramètre' },
];

// Routes (app router) : chaque bouton gère une page du dossier dashboard
//  - accueil    → app/dashboard/accueil/page.tsx
//  - requete    → app/dashboard/page.tsx  (directement, sans sous-dossier)
//  - entreprise → app/dashboard/entreprise/page.tsx
//  - historique → app/dashboard/historique/page.tsx
//  - parametre  → app/dashboard/parametre/page.tsx
export const NAV_ROUTES = {
  accueil: '/dashboard/acceuil',
  requete: '/dashboard/requette',
  entreprise: '/dashboard/entreprise',
  historique: '/dashboard/historique',
  parametre: '/dashboard/parametre',
};

// Retrouve le bouton correspondant à l'URL courante (null si hors dashboard)
const idFromPath = (pathname) => {
  if (!pathname) return null;
  const p = pathname.replace(/\/+$/, '') || '/';
  for (const [id, route] of Object.entries(NAV_ROUTES)) {
    if (id !== 'requete' && (p === route || p.startsWith(route + '/'))) return id;
  }
  return p === NAV_ROUTES.requete ? 'requete' : null;
};

// Placement des boutons dans le viewBox 1227 × 82 (à droite du logo)
const BTN_GAP = 12;
const BTN_X0 =
  1221 - 16 - (NAV_ITEMS.length * BUTTON_W + (NAV_ITEMS.length - 1) * BTN_GAP);
const BTN_Y = 41 - BUTTON_H / 2; // centré dans la barre (y 6 → 76)

const LAYER_STYLE = {
  transition: 'opacity 200ms ease',
  pointerEvents: 'none',
};

export const Navs = ({
  className = '',
  style = {},
  value,
  defaultValue = 'accueil',
  onChange,
}) => {
  const isControlled = value !== undefined;
  const [inner, setInner] = useState(defaultValue);
  const router = useRouter();
  const pathname = usePathname();
  // L'URL fait foi quand on est dans le dashboard ; sinon valeur interne (défaut : accueil)
  const selected = isControlled ? value : idFromPath(pathname) ?? inner;

  const [hovered, setHovered] = useState(null);
  const [focused, setFocused] = useState(null);
  const refs = useRef({});

  const select = (id) => {
    if (!isControlled) setInner(id);
    if (id !== selected && onChange) onChange(id);
    if (id !== selected && NAV_ROUTES[id]) router.push(NAV_ROUTES[id]);
  };

  const onKeyDown = (e, index) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      select(NAV_ITEMS[index].id);
      return;
    }
    let next = null;
    if (e.key === 'ArrowRight') next = (index + 1) % NAV_ITEMS.length;
    if (e.key === 'ArrowLeft') next = (index - 1 + NAV_ITEMS.length) % NAV_ITEMS.length;
    if (next !== null) {
      e.preventDefault();
      const id = NAV_ITEMS[next].id;
      select(id);
      refs.current[id]?.focus();
    }
  };

  return (
    <div
      className={`relative w-full flex items-center justify-start rounded-[24px]  backdrop-blur-[6px] backdrop-saturate-150 transition-all duration-300 hover:border-white/15 hover:bg-white/[0.08] overflow-hidden group ${className}`}
      style={style}
    >
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 1227 82"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-auto max-h-[82px]"
      >
        <g filter="url(#filter_liquid_glass)">
          {/* Rectangle intérieur avec effet Verre Liquide appliqué */}
          <rect
            x="6"
            y="6"
            width="1215"
            height="70"
            rx="20"
            fill="url(#paint_liquid_bg)"
            className="transition-opacity duration-300 group-hover:opacity-100"
            fillOpacity="0.85"
            shapeRendering="crispEdges"
            stroke="url(#glass_border_gradient)"
            strokeWidth="0.75"
          />
        </g>

        {/* Formes vectorielles du logo & texte */}
        <path
          d="M30.2249 36.4466C30.228 35.2087 31.234 34.2077 32.472 34.2109L33.5361 34.2136C34.1864 34.2153 34.7122 34.7438 34.7106 35.3941L30.219 38.8155L30.2249 36.4466Z"
          fill="url(#paint0_linear_544_3101)"
        />
        <path
          d="M40.2527 34.2171C40.2558 32.9797 41.2614 31.9792 42.4989 31.9823C43.7363 31.9855 44.737 32.9913 44.7339 34.2287L44.7281 36.549C44.7259 37.422 43.7836 37.9688 43.0246 37.5374L40.6893 36.2101C40.4169 36.0553 40.2489 35.7658 40.2496 35.4524L40.2527 34.2171Z"
          fill="url(#paint1_linear_544_3101)"
        />
        <path
          d="M45.3426 32.9481C45.3456 31.7112 46.3508 30.7111 47.5877 30.7143C48.8246 30.7175 49.8248 31.7227 49.8217 32.9596L49.8116 36.9988C49.8099 37.6865 49.3607 38.293 48.7033 38.4951L46.5539 39.1559C46.3066 39.2319 46.0389 39.2033 45.8132 39.0769C45.5137 38.909 45.3285 38.5922 45.3294 38.2488L45.3426 32.9481Z"
          fill="url(#paint2_linear_544_3101)"
        />
        <path
          d="M35.2383 34.2671C35.2402 33.5239 35.8442 32.9229 36.5874 32.9249L37.8102 32.928C38.8686 32.9307 39.7245 33.791 39.7219 34.8495C39.721 35.2165 39.3246 35.4462 39.0057 35.2646L36.9347 34.0851C36.7132 33.9589 36.4365 33.984 36.2412 34.1479L35.791 34.5257C35.5718 34.7096 35.2376 34.5533 35.2383 34.2671Z"
          fill="url(#paint3_linear_544_3101)"
        />
        <path
          d="M30.2198 39.6325C30.2206 39.3449 30.3538 39.0737 30.581 38.8974L33.9867 36.2549C35.5749 35.0226 37.7468 34.8613 39.4998 35.8456L45.3408 39.1255C45.8669 39.4209 46.4906 39.4891 47.068 39.3142L48.692 38.8225C49.2979 38.6391 49.91 39.0899 49.9144 39.723C49.9173 40.1367 49.6515 40.5045 49.2578 40.6315L47.5456 41.1839C46.6602 41.4696 45.6964 41.38 44.8788 40.936L38.3405 37.3859C37.2876 36.8142 35.9943 36.9316 35.0615 37.6834L31.7391 40.3616C31.1276 40.8545 30.2179 40.4179 30.2198 39.6325Z"
          fill="#0088FF"
        />
        <path
          d="M30.2198 39.6325C30.2206 39.3449 30.3538 39.0737 30.581 38.8974L33.9867 36.2549C35.5749 35.0226 37.7468 34.8613 39.4998 35.8456L45.3408 39.1255C45.8669 39.4209 46.4906 39.4891 47.068 39.3142L48.692 38.8225C49.2979 38.6391 49.91 39.0899 49.9144 39.723C49.9173 40.1367 49.6515 40.5045 49.2578 40.6315L47.5456 41.1839C46.6602 41.4696 45.6964 41.38 44.8788 40.936L38.3405 37.3859C37.2876 36.8142 35.9943 36.9316 35.0615 37.6834L31.7391 40.3616C31.1276 40.8545 30.2179 40.4179 30.2198 39.6325Z"
          fill="black"
          fillOpacity="0.15"
        />
        <path
          d="M30.3327 42.7211C30.3341 42.1524 30.595 41.6155 31.0413 41.263L31.9231 40.5667C33.0302 39.6523 34.7019 40.4424 34.6983 41.8784L34.6831 48.0064C34.6801 49.2114 33.7009 50.1857 32.4959 50.1826C31.2909 50.1795 30.3166 49.2001 30.3196 47.9952L30.3327 42.7211Z"
          fill="url(#paint4_linear_544_3101)"
        />
        <path
          d="M35.3546 38.4723C35.3558 38.0248 35.5651 37.6033 35.9209 37.332C36.3727 36.9875 36.9849 36.9412 37.4834 37.2138L38.3795 37.7038C39.2037 38.1545 39.7154 39.0199 39.713 39.9592L39.693 48.0305C39.69 49.2351 38.7111 50.209 37.5065 50.2059C36.302 50.2028 35.3279 49.2238 35.3309 48.0193L35.3546 38.4723Z"
          fill="url(#paint5_linear_544_3101)"
        />
        <path
          d="M40.2484 40.7014C40.2507 39.7823 41.2309 39.1967 42.0414 39.6302L43.5827 40.4855C44.2174 40.8377 44.6104 41.5071 44.6086 42.2328L44.5942 48.0208C44.5912 49.2258 43.6119 50.2002 42.4068 50.1971C41.2017 50.194 40.2272 49.2146 40.2302 48.0095L40.2484 40.7014Z"
          fill="url(#paint6_linear_544_3101)"
        />
        <path
          d="M45.4431 42.1866C45.4439 41.8654 45.7824 41.6573 46.0694 41.8015C46.1707 41.8525 46.288 41.8615 46.396 41.8267L47.5095 41.4679C48.6463 41.1016 49.8098 41.9513 49.8068 43.1457L49.7947 47.9946C49.7917 49.2002 48.8119 50.1751 47.6063 50.172C46.4006 50.1688 45.4257 49.1889 45.4287 47.9833L45.4431 42.1866Z"
          fill="url(#paint7_linear_544_3101)"
        />
        <path
          opacity="0.4"
          d="M24.6154 25.0876L27.7795 22.5327H51.9885V28.7908H20.0581L24.6154 25.0876Z"
          fill="#0F172A"
        />
        <path
          d="M27.8666 28.6567L20.0001 28.6567L27.8666 22.5328L27.8666 28.6567Z"
          fill="#0F172A"
        />
        <path
          opacity="0.4"
          d="M23.6866 25.834L27.8375 22.5327V52.5028H20.0581V28.6186L23.6866 25.834Z"
          fill="#0F172A"
        />
        <path
          opacity="0.4"
          d="M55.3846 56.9124L52.2205 59.4673H28.0115V53.2092H59.9419L55.3846 56.9124Z"
          fill="#0F172A"
        />
        <path
          d="M52.1334 53.3433L59.9999 53.3433L52.1334 59.4672L52.1334 53.3433Z"
          fill="#0F172A"
        />
        <path
          opacity="0.4"
          d="M56.3134 56.166L52.1625 59.4673V29.4972H59.9419V53.3814L56.3134 56.166Z"
          fill="#0F172A"
        />
        <path
          d="M76.38 33.96V36.7H70.66V39.66H74.94V42.32H70.66V48H67.24V33.96H76.38ZM79.8975 35.68C79.2975 35.68 78.8042 35.5067 78.4175 35.16C78.0442 34.8 77.8575 34.36 77.8575 33.84C77.8575 33.3067 78.0442 32.8667 78.4175 32.52C78.8042 32.16 79.2975 31.98 79.8975 31.98C80.4842 31.98 80.9642 32.16 81.3375 32.52C81.7242 32.8667 81.9175 33.3067 81.9175 33.84C81.9175 34.36 81.7242 34.8 81.3375 35.16C80.9642 35.5067 80.4842 35.68 79.8975 35.68ZM81.5975 36.84V48H78.1775V36.84H81.5975ZM90.8759 36.72C92.1826 36.72 93.2226 37.1467 93.9959 38C94.7826 38.84 95.1759 40 95.1759 41.48V48H91.7759V41.94C91.7759 41.1933 91.5826 40.6133 91.1959 40.2C90.8093 39.7867 90.2893 39.58 89.6359 39.58C88.9826 39.58 88.4626 39.7867 88.0759 40.2C87.6893 40.6133 87.4959 41.1933 87.4959 41.94V48H84.0759V36.84H87.4959V38.32C87.8426 37.8267 88.3093 37.44 88.8959 37.16C89.4826 36.8667 90.1426 36.72 90.8759 36.72ZM101.793 36.68C102.579 36.68 103.266 36.84 103.853 37.16C104.453 37.48 104.913 37.9 105.233 38.42V36.84H108.653V47.98C108.653 49.0067 108.446 49.9333 108.033 50.76C107.633 51.6 107.013 52.2667 106.173 52.76C105.346 53.2533 104.313 53.5 103.073 53.5C101.419 53.5 100.079 53.1067 99.0525 52.32C98.0258 51.5467 97.4392 50.4933 97.2925 49.16H100.673C100.779 49.5867 101.033 49.92 101.433 50.16C101.833 50.4133 102.326 50.54 102.913 50.54C103.619 50.54 104.179 50.3333 104.593 49.92C105.019 49.52 105.233 48.8733 105.233 47.98V46.4C104.899 46.92 104.439 47.3467 103.853 47.68C103.266 48 102.579 48.16 101.793 48.16C100.873 48.16 100.039 47.9267 99.2925 47.46C98.5458 46.98 97.9525 46.3067 97.5125 45.44C97.0858 44.56 96.8725 43.5467 96.8725 42.4C96.8725 41.2533 97.0858 40.2467 97.5125 39.38C97.9525 38.5133 98.5458 37.8467 99.2925 37.38C100.039 36.9133 100.873 36.68 101.793 36.68ZM105.233 42.42C105.233 41.5667 104.993 40.8933 104.513 40.4C104.046 39.9067 103.473 39.66 102.793 39.66C102.113 39.66 101.533 39.9067 101.053 40.4C100.586 40.88 100.353 41.5467 100.353 42.4C100.353 43.2533 100.586 43.9333 101.053 44.44C101.533 44.9333 102.113 45.18 102.793 45.18C103.473 45.18 104.046 44.9333 104.513 44.44C104.993 43.9467 105.233 43.2733 105.233 42.42ZM122.147 36.84V48H118.727V46.48C118.38 46.9733 117.907 47.3733 117.307 47.68C116.72 47.9733 116.067 48.12 115.347 48.12C114.493 48.12 113.74 47.9333 113.087 47.56C112.433 47.1733 111.927 46.62 111.567 45.9C111.207 45.18 111.027 44.3333 111.027 43.36V36.84H114.427V42.9C114.427 43.6467 114.62 44.2267 115.007 44.64C115.393 45.0533 115.913 45.26 116.567 45.26C117.233 45.26 117.76 45.0533 118.147 44.64C118.533 44.2267 118.727 43.6467 118.727 42.9V36.84H122.147ZM123.923 42.4C123.923 41.2533 124.137 40.2467 124.563 39.38C125.003 38.5133 125.597 37.8467 126.343 37.38C127.09 36.9133 127.923 36.68 128.843 36.68C129.63 36.68 130.317 36.84 130.903 37.16C131.503 37.48 131.963 37.9 132.283 38.42V36.84H135.703V48H132.283V46.42C131.95 46.94 131.483 47.36 130.883 47.68C130.297 48 129.61 48.16 128.823 48.16C127.917 48.16 127.09 47.9267 126.343 47.46C125.597 46.98 125.003 46.3067 124.563 45.44C124.137 44.56 123.923 43.5467 123.923 42.4ZM132.283 42.42C132.283 41.5667 132.043 40.8933 131.563 40.4C131.097 39.9067 130.523 39.66 129.843 39.66C129.163 39.66 128.583 39.9067 128.103 40.4C127.637 40.88 127.403 41.5467 127.403 42.4C127.403 43.2533 127.637 43.9333 128.103 44.44C128.583 44.9333 129.163 45.18 129.843 45.18C130.523 45.18 131.097 44.9333 131.563 44.44C132.043 43.9467 132.283 43.2733 132.283 42.42ZM141.598 38.7C141.998 38.0867 142.498 37.6067 143.098 37.26C143.698 36.9 144.364 36.72 145.098 36.72V40.34H144.158C143.304 40.34 142.664 40.5267 142.238 40.9C141.811 41.26 141.598 41.9 141.598 42.82V48H138.178V36.84H141.598V38.7ZM146.052 42.4C146.052 41.2533 146.266 40.2467 146.692 39.38C147.132 38.5133 147.726 37.8467 148.472 37.38C149.219 36.9133 150.052 36.68 150.972 36.68C151.706 36.68 152.372 36.8333 152.972 37.14C153.586 37.4467 154.066 37.86 154.412 38.38V33.2H157.832V48H154.412V46.4C154.092 46.9333 153.632 47.36 153.032 47.68C152.446 48 151.759 48.16 150.972 48.16C150.052 48.16 149.219 47.9267 148.472 47.46C147.726 46.98 147.132 46.3067 146.692 45.44C146.266 44.56 146.052 43.5467 146.052 42.4ZM154.412 42.42C154.412 41.5667 154.172 40.8933 153.692 40.4C153.226 39.9067 152.652 39.66 151.972 39.66C151.292 39.66 150.712 39.9067 150.232 40.4C149.766 40.88 149.532 41.5467 149.532 42.4C149.532 43.2533 149.766 43.9333 150.232 44.44C150.712 44.9333 151.292 45.18 151.972 45.18C152.652 45.18 153.226 44.9333 153.692 44.44C154.172 43.9467 154.412 43.2733 154.412 42.42Z"
          fill="url(#paint8_linear_544_3101)"
        />

        {/* ───────── Boutons de navigation ───────── */}
        <g role="tablist" aria-label="Navigation principale">
          {NAV_ITEMS.map((item, i) => {
            const isSelected = selected === item.id;
            const isHot = hovered === item.id || focused === item.id;
            // 1 seul état visible : actif > curseur > désactivé
            const state = isSelected ? 'active' : isHot ? 'hover' : 'disabled';
            const x = BTN_X0 + i * (BUTTON_W + BTN_GAP);

            return (
              <g
                key={item.id}
                ref={(el) => (refs.current[item.id] = el)}
                transform={`translate(${x} ${BTN_Y})`}
                role="tab"
                aria-selected={isSelected}
                aria-label={item.label}
                tabIndex={isSelected ? 0 : -1}
                style={{ cursor: 'pointer', outline: 'none' }}
                onClick={() => select(item.id)}
                onKeyDown={(e) => onKeyDown(e, i)}
                onMouseEnter={() => setHovered(item.id)}
                onMouseLeave={() => setHovered((h) => (h === item.id ? null : h))}
                onFocus={() => setFocused(item.id)}
                onBlur={() => setFocused((f) => (f === item.id ? null : f))}
              >
                {/* Zone cliquable (couvre toute la pastille, même entre les glyphes) */}
                <rect width={BUTTON_W} height={BUTTON_H} rx="20" fill="transparent" />

                {/* Les 3 états sont superposés, on fond-enchaîne l'opacité */}
                {['disabled', 'hover', 'active'].map((s) => (
                  <g key={s} style={{ ...LAYER_STYLE, opacity: state === s ? 1 : 0 }}>
                    {s !== 'disabled' && (
                      <rect
                        width={BUTTON_W}
                        height={BUTTON_H}
                        rx="20"
                        fill="#D9D9D9"
                        fillOpacity="0.2"
                      />
                    )}
                    {NAV_ART[item.id][s]}
                  </g>
                ))}
              </g>
            );
          })}
        </g>

        <defs>
          {/* Dégradé de fond pour le rectangle "Verre Liquide" */}
          <linearGradient id="paint_liquid_bg" x1="6" y1="6" x2="1221" y2="76" gradientUnits="userSpaceOnUse">
            <stop stopColor="white" stopOpacity="0.1" />
            <stop offset="0.4" stopColor="white" stopOpacity="0.05" />
            <stop offset="0.6" stopColor="white" stopOpacity="0.05" />
            <stop offset="1" stopColor="white" stopOpacity="0.15" />
          </linearGradient>

          {/* Dégradé simulé pour le contour du verre */}
          <linearGradient id="glass_border_gradient" x1="0" y1="0" x2="1227" y2="82" gradientUnits="userSpaceOnUse">
            <stop stopColor="white" stopOpacity="0.3" />
            <stop offset="0.5" stopColor="white" stopOpacity="0.08" />
            <stop offset="1" stopColor="white" stopOpacity="0.25" />
          </linearGradient>

          {/* Lueur douce des icônes (reprise du SVG des boutons) */}
          <filter id="navIconGlow" x="-30%" y="-30%" width="160%" height="160%" colorInterpolationFilters="sRGB">
            <feDropShadow dx="0" dy="0" stdDeviation="2" floodColor="black" floodOpacity="0.25" />
          </filter>

          {/* Filtre de Verre Liquide pour le rectangle */}
          <filter
            id="filter_liquid_glass"
            x="0"
            y="0"
            width="1227"
            height="82"
            filterUnits="userSpaceOnUse"
            colorInterpolationFilters="sRGB"
          >
            <feFlood floodOpacity="0" result="BackgroundImageFix" />
            <feColorMatrix
              in="SourceAlpha"
              type="matrix"
              values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0"
              result="hardAlpha"
            />
            {/* Ombre portée douce pour l'épaisseur */}
            <feOffset dy="3" />
            <feGaussianBlur stdDeviation="5" />
            <feComposite in2="hardAlpha" operator="out" />
            <feColorMatrix
              type="matrix"
              values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.15 0"
            />
            <feBlend
              mode="normal"
              in2="BackgroundImageFix"
              result="effect1_dropShadow_liquid"
            />
            {/* Brillance interne simulée */}
            <feGaussianBlur in="SourceAlpha" stdDeviation="1" result="blur_inner" />
            <feComposite in="SourceAlpha" in2="blur_inner" operator="out" result="inner_shine"/>
            <feFlood floodColor="white" floodOpacity="0.5" result="flood_shine" />
            <feComposite in="flood_shine" in2="inner_shine" operator="in" result="shine_final" />

            <feBlend
              mode="screen"
              in="shine_final"
              in2="effect1_dropShadow_liquid"
              result="shape_with_shine"
            />
          </filter>

          {/* Dégradés d'origine du logo */}
          <linearGradient id="paint0_linear_544_3101" x1="32.472" y1="34.2109" x2="32.4601" y2="38.8213" gradientUnits="userSpaceOnUse">
            <stop stopColor="#0088FF" />
            <stop offset="1" stopColor="#005299" />
          </linearGradient>
          <linearGradient id="paint1_linear_544_3101" x1="42.4989" y1="31.9823" x2="42.4821" y2="38.497" gradientUnits="userSpaceOnUse">
            <stop stopColor="#0088FF" />
            <stop offset="1" stopColor="#005299" />
          </linearGradient>
          <linearGradient id="paint2_linear_544_3101" x1="47.5877" y1="30.7143" x2="47.5656" y2="39.2785" gradientUnits="userSpaceOnUse">
            <stop stopColor="#0088FF" />
            <stop offset="1" stopColor="#005299" />
          </linearGradient>
          <linearGradient id="paint3_linear_544_3101" x1="37.4842" y1="32.9272" x2="37.4771" y2="35.6656" gradientUnits="userSpaceOnUse">
            <stop stopColor="#0088FF" />
            <stop offset="1" stopColor="#005299" />
          </linearGradient>
          <linearGradient id="paint4_linear_544_3101" x1="32.5255" y1="38.2615" x2="32.4947" y2="50.1826" gradientUnits="userSpaceOnUse">
            <stop stopColor="#0088FF" />
            <stop offset="1" stopColor="#005299" />
          </linearGradient>
          <linearGradient id="paint5_linear_544_3101" x1="37.5399" y1="36.7678" x2="37.5052" y2="50.2059" gradientUnits="userSpaceOnUse">
            <stop stopColor="#0088FF" />
            <stop offset="1" stopColor="#005299" />
          </linearGradient>
          <linearGradient id="paint6_linear_544_3101" x1="42.4354" y1="38.6795" x2="42.4057" y2="50.1971" gradientUnits="userSpaceOnUse">
            <stop stopColor="#0088FF" />
            <stop offset="1" stopColor="#005299" />
          </linearGradient>
          <linearGradient id="paint7_linear_544_3101" x1="47.6298" y1="40.72" x2="47.6054" y2="50.172" gradientUnits="userSpaceOnUse">
            <stop stopColor="#0088FF" />
            <stop offset="1" stopColor="#005299" />
          </linearGradient>
          <linearGradient id="paint8_linear_544_3101" x1="66" y1="41" x2="160" y2="41" gradientUnits="userSpaceOnUse">
            <stop stopColor="#0088FF" />
            <stop offset="1" stopColor="#000DFF" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
};

export default Navs;
