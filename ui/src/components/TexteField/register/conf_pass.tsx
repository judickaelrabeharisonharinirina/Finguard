"use client";
import { useState } from "react";
import "./css/style.css";

export default function Conf_pass() {
    const [showPassword, setShowPassword] = useState(false);

    const togglePasswordVisibility = () => {
        setShowPassword((prevState) => !prevState);
    };

    return (
        <div className="form relative">
            <form onSubmit={(e) => e.preventDefault()}>
                <label htmlFor="conf_pass" className="font-light relative text-[#2563EB] block mb-1">
                    Confirmer
                </label>

                {/* 1. La div parent 'relative' contient le champ et le bouton */}
                <div className="input-container relative flex items-center">
                    <input
                        id="conf_Pass"
                        type={showPassword ? "text" : "password"}
                        placeholder="Veuillez insérer votre mot de passe"
                        style={{ paddingRight: "50px" }} /* 2. Empêche le texte de se superposer à l'icône */
                    />

                    {/* 3. Le bouton est forcé au 1er plan (z-index + position) */}
                    <button
                        type="button"
                        onClick={togglePasswordVisibility}
                        style={{
                            position: "absolute",
                            right: "10px",
                            top: "50%",
                            transform: "translateY(-50%)",
                            zIndex: 99, /* Assure que le bouton est AU-DESSUS du champ input */
                            background: "transparent",
                            border: "none",
                            cursor: "pointer",
                            padding: 0,
                            display: "flex",
                            alignItems: "center"
                        }}
                        aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                    >
                        {showPassword ? (
                            /* Icône œil barré */
                            <svg 
                                width="30" 
                                height="30" 
                                viewBox="0 0 40 40" 
                                fill="none" 
                                xmlns="http://www.w3.org/2000/svg"
                                style={{ pointerEvents: "none" }} /* 4. Désactive les événements sur le SVG pour qu'ils soient tous captés par le button */
                            >
                                <path opacity="0.8" fillRule="evenodd" clipRule="evenodd" d="M31.1167 28.2883L35.7084 32.88L34.2934 34.2933L6.41675 6.41667L7.82841 5L12.5867 9.75833C14.8867 8.83833 17.3867 8.33333 20.0001 8.33333C28.0134 8.33333 34.9534 13.08 38.3334 20C36.7029 23.3522 34.2127 26.2121 31.1167 28.2883ZM14.1434 11.3167L16.9167 14.09C18.175 13.4322 19.6103 13.1933 21.0138 13.4081C22.4173 13.6228 23.7155 14.28 24.7194 15.284C25.7234 16.2879 26.3806 17.5862 26.5954 18.9896C26.8101 20.3931 26.5712 21.8284 25.9134 23.0867L29.6717 26.845C32.2951 25.1783 34.5117 22.84 36.0801 20.0017C32.8101 14.0833 26.7234 10.3333 20.0001 10.3333C18.0069 10.3346 16.0277 10.6669 14.1434 11.3167ZM24.3967 21.57C24.6942 20.7378 24.7492 19.8383 24.5554 18.9761C24.3616 18.1139 23.927 17.3245 23.3021 16.6996C22.6773 16.0747 21.8878 15.6401 21.0256 15.4464C20.1634 15.2526 19.2639 15.3076 18.4317 15.605L24.3967 21.57ZM27.4134 30.2433C25.1134 31.1633 22.6134 31.6683 20.0001 31.6683C11.9867 31.6683 5.04675 26.9217 1.66675 20.0017C3.29728 16.6495 5.78744 13.7895 8.88341 11.7133L10.3284 13.1583C7.65258 14.8657 5.44893 17.2183 3.92008 20C7.19008 25.9167 13.2767 29.6667 20.0001 29.6667C21.9933 29.6654 23.9724 29.3331 25.8567 28.6833L27.4134 30.2433ZM14.0884 16.9167L15.6034 18.4333C15.306 19.2655 15.251 20.165 15.4448 21.0272C15.6385 21.8894 16.0731 22.6788 16.698 23.3037C17.3229 23.9286 18.1124 24.3632 18.9746 24.557C19.8368 24.7508 20.7363 24.6957 21.5684 24.3983L23.0851 25.9117C21.8269 26.5695 20.3915 26.8084 18.988 26.5936C17.5846 26.3788 16.2863 25.7216 15.2824 24.7177C14.2784 23.7137 13.6212 22.4155 13.4065 21.012C13.1917 19.6086 13.4306 18.1749 14.0884 16.9167Z" fill="#BFBFBF"/>
                            </svg>
                        ) : (
                            /* Icône œil normal */
                            <svg 
                                width="30" 
                                height="30" 
                                viewBox="0 0 40 40" 
                                fill="none" 
                                xmlns="http://www.w3.org/2000/svg"
                                style={{ pointerEvents: "none" }} /* 4. Même chose ici */
                            >
                                <g opacity="0.8">
                                    <path d="M20.0001 29.6667C26.7234 29.6667 32.8101 25.9167 36.0801 20C32.8101 14.0834 26.7234 10.3334 20.0001 10.3334C13.2767 10.3334 7.19008 14.0834 3.92008 20C7.19008 25.9167 13.2767 29.6667 20.0001 29.6667ZM20.0001 8.33337C28.0134 8.33337 34.9534 13.08 38.3334 20C34.9534 26.92 28.0134 31.6667 20.0001 31.6667C11.9867 31.6667 5.04675 26.92 1.66675 20C5.04675 13.08 11.9867 8.33337 20.0001 8.33337ZM20.0001 24.6667C21.2378 24.6667 22.4247 24.175 23.2999 23.2999C24.1751 22.4247 24.6667 21.2377 24.6667 20C24.6667 18.7624 24.1751 17.5754 23.2999 16.7002C22.4247 15.825 21.2378 15.3334 20.0001 15.3334C18.7624 15.3334 17.5754 15.825 16.7002 16.7002C15.8251 17.5754 15.3334 18.7624 15.3334 20C15.3334 21.2377 15.8251 22.4247 16.7002 23.2999C17.5754 24.175 18.7624 24.6667 20.0001 24.6667ZM20.0001 26.6667C18.232 26.6667 16.5363 25.9643 15.286 24.7141C14.0358 23.4638 13.3334 21.7682 13.3334 20C13.3334 18.2319 14.0358 16.5362 15.286 15.286C16.5363 14.0358 18.232 13.3334 20.0001 13.3334C21.7682 13.3334 23.4639 14.0358 24.7141 15.286C25.9644 16.5362 26.6667 18.2319 26.6667 20C26.6667 21.7682 25.9644 23.4638 24.7141 24.7141C23.4639 25.9643 21.7682 26.6667 20.0001 26.6667Z" fill="#BFBFBF"/>
                                </g>
                            </svg>
                        )}
                    </button>
                </div>
            </form>
        </div>
    );
}