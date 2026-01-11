import Head from "next/head";
import Script from "next/script";
import { useCallback, useEffect, useState } from "react";

import { getWeekSignature } from "../lib/access-rotation";

const ACCESS_STORAGE_KEY = "arb-usdc-access";

function parseStoredSession(raw) {
  if (typeof raw !== "string") {
    return null;
  }

  try {
    const parsed = JSON.parse(raw);

    if (parsed && parsed.granted === true && typeof parsed.weekSignature === "number") {
      return parsed;
    }
  } catch (error) {
    console.error("Failed to parse stored session", error);
  }

  return null;
}

export default function Home() {
  const [hasAccess, setHasAccess] = useState(false);
  const [isCheckingAccess, setIsCheckingAccess] = useState(true);
  const [code, setCode] = useState("");
  const [isSubmittingCode, setIsSubmittingCode] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    try {
      const stored = window.localStorage.getItem(ACCESS_STORAGE_KEY);

      if (stored === "granted") {
        window.localStorage.removeItem(ACCESS_STORAGE_KEY);
      } else {
        const session = parseStoredSession(stored);
        const currentSignature = getWeekSignature();

        if (session && session.weekSignature === currentSignature) {
          setHasAccess(true);
        } else if (stored) {
          window.localStorage.removeItem(ACCESS_STORAGE_KEY);
          if (session) {
            setErrorMessage("Codigo atualizado. Informe o codigo da semana atual.");
          }
        }
      }
    } catch (error) {
      console.error("Failed to read access storage", error);
    } finally {
      setIsCheckingAccess(false);
    }
  }, []);

  const handleClick = useCallback(() => {
    if (typeof window !== "undefined" && typeof window.consultar === "function") {
      window.consultar();
    }
  }, []);

  const handleCodeChange = useCallback(event => {
    const value = event.target.value.replace(/\D/g, "").slice(0, 4);
    setCode(value);
    setErrorMessage("");
  }, []);

  const handleCodeSubmit = useCallback(
    async event => {
      event.preventDefault();

      if (isSubmittingCode) {
        return;
      }

      const trimmedCode = code.trim();

      if (trimmedCode.length !== 4) {
        setErrorMessage("Informe os 4 digitos do codigo.");
        return;
      }

      setIsSubmittingCode(true);
      setErrorMessage("");

      try {
        const response = await fetch("/api/validate-code", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ code: trimmedCode })
        });

        let payload;

        try {
          payload = await response.json();
        } catch (error) {
          console.error("Failed to parse validate-code response", error);
          setErrorMessage("Resposta inesperada do servidor.");
          return;
        }

        if (payload?.valid) {
          const weekSignature = typeof payload.weekSignature === "number" ? payload.weekSignature : getWeekSignature();
          try {
            window.localStorage.setItem(
              ACCESS_STORAGE_KEY,
              JSON.stringify({ granted: true, weekSignature })
            );
          } catch (error) {
            console.error("Failed to persist access state", error);
          }

          setHasAccess(true);
          setCode("");
        } else {
          setErrorMessage(payload?.message || "Codigo invalido.");
        }
      } catch (error) {
        console.error("Failed to validate access code", error);
        setErrorMessage("Nao foi possivel validar o codigo agora.");
      } finally {
        setIsSubmittingCode(false);
      }
    },
    [code, isSubmittingCode]
  );

  return (
    <>
      <Head>
        <title>USDC Checker – Arbitrum</title>
        <meta name="description" content="Monitore pagamentos USDC na Arbitrum em tempo real." />
      </Head>
      <div className={`access-overlay${hasAccess ? " access-overlay-hidden" : ""}`} aria-hidden={hasAccess}>
        <div className="access-card" role="dialog" aria-modal="true" aria-labelledby="access-title">
          <h1 id="access-title">Acesso Restrito</h1>
          <p className="access-description">Informe o codigo numerico enviado pela equipe para entrar.</p>
          {errorMessage ? <p className="access-error">{errorMessage}</p> : null}
          {isCheckingAccess ? (
            <p className="access-status">Verificando acesso salvo...</p>
          ) : (
            <form onSubmit={handleCodeSubmit} className="access-form">
              <label htmlFor="access-code" className="access-label">
                Codigo de 4 digitos
              </label>
              <input
                id="access-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={4}
                value={code}
                onChange={handleCodeChange}
                className="access-input"
                placeholder="0000"
                disabled={isSubmittingCode}
              />
              <button type="submit" className="access-submit" disabled={isSubmittingCode}>
                {isSubmittingCode ? "Validando..." : "Entrar"}
              </button>
            </form>
          )}
        </div>
      </div>
      {hasAccess ? (
        <>
          <main>
            <h2>CONSULTA DE PAGAMENTOS USDC ARBITRUM ONE</h2>

            <div className="inputs">
              <input id="from" placeholder="Endereco que paga" />
              <input id="to" placeholder="Endereco que recebe" />
            </div>

            <button type="button" onClick={handleClick}>
              Consultar
            </button>

            <div id="result" className="result" />

            <p className="disclaimer">
              Este site apenas consulta dados publicos da blockchain Arbitrum. Nao possui vinculo com nenhum projeto nem
              oferece qualquer promessa financeira. Nao e um site da PoolPay$, foi pago pelos lideres de equipe para checar
              atrasos.
            </p>
          </main>
          <Script src="/script.js" strategy="afterInteractive" />
        </>
      ) : null}
    </>
  );
}
