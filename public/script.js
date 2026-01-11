function setResult(content, state = "info") {
  const result = document.getElementById("result");
  result.className = `result result-${state}`;
  result.innerHTML = content;
}

function buildStatusBadge(status) {
  if (!status) {
    return "";
  }

  return `<p class="status-badge">Status: <strong>${status}</strong></p>`;
}

function resolveState(data) {
  if (data.found) {
    return "success";
  }

  if (data.status === "invalid-request") {
    return "error";
  }

  if (data.status === "pending") {
    return "warning";
  }

  return "info";
}

function renderAdvisory(advisory) {
  if (!advisory) {
    return "";
  }

  return advisory
    .split("\n")
    .map(line => `<p class="advisory-line">${line}</p>`)
    .join("");
}

function renderPayload(data) {
  const statusBadge = buildStatusBadge(data.status);
  const message = data.message ? `<p class="primary-message">${data.message}</p>` : "";
  const advisory = renderAdvisory(data.advisory);

  if (!data.found) {
    const windowInfo = data.windowHours
      ? `<p class="window-info">Janela analisada: ultimos ${data.windowHours} hora(s).</p>`
      : "";
    const detail = data.detail ? `<p class="detail-line">${data.detail}</p>` : "";

    return [statusBadge, message, windowInfo, detail, advisory].filter(Boolean).join("");
  }

  const lines = Array.isArray(data.history)
    ? data.history.map(entry => {
        const date = new Date(entry.timestamp).toLocaleString();
        const hashLink = `https://arbiscan.io/tx/${entry.txHash}`;
        const amount = typeof entry.amount === "number" ? entry.amount : Number(entry.amount);
        const amountDisplay = Number.isFinite(amount) ? amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 6 }) : entry.amount;

        return `
          <div class="history-entry">
            <div class="history-amount">Montante: <strong>${amountDisplay} USDC</strong></div>
            <div>Data: ${date}</div>
            <div>Hash: <a href="${hashLink}" target="_blank" rel="noopener noreferrer">${entry.txHash}</a></div>
          </div>
        `.trim();
      })
    : [];

  const windowInfo = data.windowHours
    ? `<p class="window-info">Janela analisada: ultimos ${data.windowHours} hora(s).</p>`
    : "";

  const detail = data.detail ? `<p class="detail-line">${data.detail}</p>` : "";

  const markup = [
    statusBadge,
    message,
    windowInfo,
    detail,
    `<div class="history-list">${lines.join("")}</div>`
  ]
    .filter(Boolean)
    .join("");

  return markup;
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
    const payloadText = await response.text();
    let data;

    try {
      data = JSON.parse(payloadText);
    } catch {
      setResult(`<p>Resposta inesperada da API.</p>`, "error");
      return;
    }

    if (!data || typeof data !== "object") {
      setResult(`<p>Resposta vazia da API.</p>`, "error");
      return;
    }

    const state = resolveState(data);
    const markup = renderPayload(data);

    if (!markup) {
      setResult(`<p>${data.message ?? "Nenhum dado retornado."}</p>`, state);
      return;
    }

    setResult(markup, state);
  } catch (error) {
    console.error(error);
    setResult("<p>Erro inesperado ao consultar.</p>", "error");
  }
}
