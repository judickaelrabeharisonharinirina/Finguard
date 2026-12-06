"use client";

import { useState } from "react";
import Image from "next/image";
import "./css/style.css";

import { Login_card_ext } from "@/src/components/card/login/rect_ext";
import { Login_card_int } from "@/src/components/card/login/rect_int";

import Pseudo_log from "@compoments/TexteField/login/pseudo";
import loginLogo from "@compoments/logo/auth/login_logo.svg";
import Pass_log from "@/src/components/TexteField/login/pass";
import Remember from "@/src/components/button/auth/remember";
import Connex_but from "@/src/components/button/auth/connex";
import Seconnecte from "@/src/components/other/se_connecter";

export default function Login() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // États pour récupérer ce que l'utilisateur tape dans les composants personnalisés
  const [pseudo, setPseudo] = useState("");
  const [password, setPassword] = useState("");

  const logoPosition = { top: "-400px", left: "-13px" };
  const text_pos = { top: "-60px", left: "50px" };
  const text_pos_2 = { top: "-5px", left: "50px" };
  const title_conex_pos = { top: "-60px" };
  const log_pseudo_pos = { top: "-60px", left: "-125px" };
  const log_pass_pos = { top: "-40px", left: "-125px" };
  const log_remember_pos = { top: "-15px", left: "-250px" };
  const connex_btn_pos = { top: "-10px" };
  const seconnecte = { top: "8px" };
  const creer = { top: "42px" };

  async function handleLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSuccess("");

    const trimmedPseudo = pseudo.trim();

    if (!trimmedPseudo || !password) {
      setError("Veuillez saisir votre pseudo et votre mot de passe.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("http://192.168.88.5:8007/login", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          pseudo: trimmedPseudo,
          pass: password, 
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.detail || "Pseudo ou mot de passe incorrect."
        );
      }

      setSuccess("Connexion réussie.");

      if (data.id_prof !== undefined && data.id_prof !== null) {
        sessionStorage.setItem("id_prof", String(data.id_prof));
      }

      if (data.prenom) {
        sessionStorage.setItem("prenom", data.prenom);
      }

      window.location.href = "/dashboard/acceuil";
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de contacter le serveur."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen w-full flex flex-col justify-center items-center p-2 sm:p-4 md:p-6 overflow-x-hidden overflow-y-auto">
      <div className="grid grid-cols-1 w-full max-w-[1600px] min-h-[864px] lg:h-[864px] relative my-auto">
        <div className="col-start-1 row-start-1 w-full h-full z-0 hidden lg:block">
          <Login_card_ext />
        </div>

        <div className="col-start-1 row-start-1 w-full h-full z-10 flex flex-col lg:flex-row justify-between items-center pointer-events-none gap-8 lg:gap-0 py-8 lg:py-0">
          <div className="h-full w-full lg:max-w-[889px] pointer-events-auto relative min-h-[300px]">
            <Login_card_int>
              <div className="relative w-full h-full">
                <div
                  className="absolute flex items-center max-w-full"
                  style={{
                    top: logoPosition.top,
                    left: logoPosition.left,
                  }}
                >
                  <div className="w-[18vw] max-w-[259px] h-[18vw] max-h-[259px] min-w-[60px] min-h-[60px] sm:min-w-[100px] sm:min-h-[100px] flex-shrink-0 transform-gpu">
                    <Image
                      src={loginLogo}
                      alt="Logo d'authentification"
                      className="w-full h-full object-contain"
                      priority
                    />
                  </div>

                  <h1 className="text-[clamp(1.75rem,5.5vw,6rem)] font-poppins font-bold ml-2 sm:ml-6 whitespace-nowrap bg-gradient-to-b from-[#2563EB] to-[#153885] bg-clip-text text-transparent">
                    FinGuard
                  </h1>
                </div>

                <div
                  className="absolute flex items-center max-w-full"
                  style={{
                    top: text_pos.top,
                    left: text_pos.left,
                  }}
                >
                  <h1 className="text-[clamp(0.75rem,1.6vw,1.5rem)] text-slate-500 font-poppins font-normal ml-2 sm:ml-6 whitespace-normal lg:whitespace-nowrap">
                    Financial Guardian, le logiciel qui protège vos entreprises
                  </h1>
                </div>

                <div
                  className="absolute flex items-center max-w-full"
                  style={{
                    top: text_pos_2.top,
                    left: text_pos_2.left,
                  }}
                >
                  <h1 className="text-[clamp(0.75rem,1.6vw,1.5rem)] text-[#BFBFBF] font-poppins font-regular ml-2 sm:ml-6 whitespace-normal lg:whitespace-nowrap">
                    Connectez-vous pour voir la situation de votre entreprise
                  </h1>
                </div>
              </div>
            </Login_card_int>
          </div>

          <div className="h-full w-full lg:w-[45%] flex flex-col justify-center items-center px-4 sm:px-8 pointer-events-auto">
            <h1
              style={{ top: title_conex_pos.top }}
              className="relative text-[clamp(2.5rem,6vw,96px)] text-[#2563EB] font-poppins font-medium mb-6 text-center"
            >
              Connexion
            </h1>

            <form
              onSubmit={handleLogin}
              className="w-full flex flex-col items-center"
            >
              {/* Composant Pseudo avec liaison des états */}
              <div
                style={{
                  top: log_pseudo_pos.top,
                  left: log_pseudo_pos.left,
                }}
                className="w-full max-w-[400px] relative font-light"
              >
                <Pseudo_log
                  value={pseudo}
                  onChange={(e) => setPseudo(e.target.value)}
                />
              </div>

              {/* Composant Pass avec liaison des états et bouton œil */}
              <div
                style={{
                  top: log_pass_pos.top,
                  left: log_pass_pos.left,
                }}
                className="w-full max-w-[400px] relative"
              >
                <Pass_log
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />

                <a
                  href="../forgot"
                  className="text-[10px] relative text-[#2563EB] left-5"
                >
                  mot de passe oublié ?
                </a>
              </div>

              <div
                style={{
                  top: log_remember_pos.top,
                  left: log_remember_pos.left,
                }}
                className="relative flex items-center"
              >
                
              </div>

              <div className="relative w-full flex flex-col items-center">
                <div
                  style={{ top: connex_btn_pos.top }}
                  className="relative w-full max-w-[603px] flex justify-center"
                >
                  <Connex_but
                    className="cursor-pointer"
                    disabled={loading}
                  />
                </div>

                {loading && (
                  <p className="mt-3 text-xs text-[#64748B]">
                    Connexion en cours...
                  </p>
                )}

                {error && (
                  <p
                    role="alert"
                    className="mt-3 text-sm text-red-600 text-center max-w-[400px]"
                  >
                    {error}
                  </p>
                )}

                {success && (
                  <p
                    role="status"
                    className="mt-3 text-sm text-green-600 text-center"
                  >
                    {success}
                  </p>
                )}
              </div>

              <div
                className="relative"
                style={{ top: seconnecte.top }}
              >
                <Seconnecte />
              </div>

              <div
                className="relative flex flex-wrap justify-center items-center gap-1"
                style={{ top: creer.top }}
              >
                <h3 className="text-[#64748B] font-light font-poppins text-[10px]">
                  vous n'avez pas de compte ?
                </h3>

                <a
                  href="../register"
                  className="text-[#2563EB] font-light font-poppins text-[10px]"
                >
                  inscrivez-vous ici
                </a>
              </div>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}