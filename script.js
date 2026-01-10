function setResult(content, state = "info") {
  const result = document.getElementById("result");
  result.className = `result result-${state}`;
  result.innerHTML = content;
}

async function consultar() {
  const from = document.getElementById("from").value.trim();
  const to = document.getElementById("to").value.trim();

  if (!from || !to) {
    setResult("<p>Preencha os enderecos pagador e receptor.</p>", "warning");
    return;
  }

  setResult("<p>Consultando...</p>", "loading");

  try {
    const params = new URLSearchParams({ from, to });
    const response = await fetch(`/api/transfers?${params.toString()}`);

    if (!response.ok) {
      let errorContent = "Erro ao consultar a API.";

      try {
        const payload = await response.json();
        if (payload?.message) {
          errorContent = payload.message;
        }
      } catch {
        const text = await response.text().catch(() => null);
        if (text) {
          errorContent = text;
        }
      }

      setResult(`<p>${errorContent}</p>`, "error");
      return;
    }

    const data = await response.json();

    if (!data.found) {
      const windowInfo = data.windowHours
        ? `<p class="window-info">Janela analisada: ultimas ${data.windowHours} horas.</p>`
        : "";
      const advisory = data.advisory
        ? data.advisory
            .split("\n")
            .map(line => `<p class="advisory-line">${line}</p>`)
            .join("")
        : "";
      setResult(`<p>${data.message}</p>${windowInfo}${advisory}`, "warning");
      return;
    }

    const lines = data.history.map(entry => {
      const date = new Date(entry.timestamp).toLocaleString();
      const hashLink = `https://arbiscan.io/tx/${entry.txHash}`;
      return `
        <div class="history-entry">
          <div class="history-amount">Montante: <strong>${entry.amount} USDC</strong></div>
          <div>Data: ${date}</div>
          <div>Hash: <a href="${hashLink}" target="_blank" rel="noopener noreferrer">${entry.txHash}</a></div>
        </div>
      `.trim();
    });

    const windowInfo = data.windowHours
      ? `<p class="window-info">Janela analisada: ultimas ${data.windowHours} horas.</p>`
      : "";

    const markup = [`<p>${data.message}</p>`, windowInfo, `<div class="history-list">${lines.join("")}</div>`]
      .filter(Boolean)
      .join("\n");

    setResult(markup, "success");
  } catch (error) {
    console.error(error);
    setResult("<p>Erro inesperado ao consultar.</p>", "error");
  }
}
