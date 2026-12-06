import React from "react";

interface MarqueProps extends React.SVGProps<SVGSVGElement> {
  className?: string;
}

export const Marque: React.FC<MarqueProps> = ({
  className = "",
  ...props
}) => {
  return (
    <svg
      width="105"
      height="16"
      viewBox="0 0 105 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className}`}
      {...props}
    >
      <style>{`
        /* Animation de glissement / pulsation du bloc principal */
        @keyframes slidePulse {
          0%, 100% {
            transform: translateX(0px);
            opacity: 1;
          }
          50% {
            transform: translateX(4px);
            opacity: 0.8;
          }
        }

        /* Animation de clignotement pour les petits rectangles clairs */
        @keyframes fadePulse {
          0%, 100% {
            opacity: 0.42;
          }
          50% {
            opacity: 0.85;
          }
        }

        .anim-main {
          animation: slidePulse 2.5s ease-in-out infinite;
        }

        .anim-sub-1 {
          animation: fadePulse 1.8s ease-in-out infinite;
        }

        .anim-sub-2 {
          animation: fadePulse 1.8s ease-in-out 0.4s infinite;
        }
      `}</style>

      {/* Bloc principal sombre avec ombre */}
      <g filter="url(#single-row-shadow)" className="anim-main">
        <rect x="4" y="3" width="52" height="8" rx="4" fill="#64748B" />
      </g>

      {/* Premier petit rectangle gris clair */}
      <rect
        x="61.2617"
        y="5"
        width="19.4393"
        height="5"
        rx="2.5"
        fill="#BFBFBF"
        fillOpacity="0.42"
        className="anim-sub-1"
      />

      {/* Deuxième petit rectangle gris clair */}
      <rect
        x="83.6167"
        y="5"
        width="19.4393"
        height="5"
        rx="2.5"
        fill="#BFBFBF"
        fillOpacity="0.42"
        className="anim-sub-2"
      />

      {/* Définition unique du filtre d'ombre */}
      <defs>
        <filter
          id="single-row-shadow"
          x="0"
          y="0"
          width="60"
          height="16"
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
          <feOffset dy="1" />
          <feGaussianBlur stdDeviation="2" />
          <feComposite in2="hardAlpha" operator="out" />
          <feColorMatrix
            type="matrix"
            values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.25 0"
          />
          <feBlend
            mode="normal"
            in2="BackgroundImageFix"
            result="effect1_dropShadow"
          />
          <feBlend
            mode="normal"
            in="SourceGraphic"
            in2="effect1_dropShadow"
            result="shape"
          />
        </filter>
      </defs>
    </svg>
  );
};

export default Marque;