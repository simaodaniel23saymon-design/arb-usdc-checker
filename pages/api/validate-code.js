import { getRotationState } from "../../lib/access-rotation";

function normalizeCode(input) {
  if (typeof input === "number") {
    return input.toString().padStart(4, "0");
  }

  if (typeof input === "string") {
    return input.trim();
  }

  return "";
}

export default function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ status: "method-not-allowed", message: "Metodo nao permitido." });
  }

  const code = normalizeCode(req.body?.code);

  if (!/^\d{4}$/.test(code)) {
    return res.status(400).json({ status: "invalid-format", message: "Informe um codigo numerico de 4 digitos." });
  }

  const { activeCode, weekSignature, rotationIndex } = getRotationState();

  if (code !== activeCode) {
    return res
      .status(200)
      .json({ valid: false, status: "invalid-code", message: "Codigo invalido para esta semana." });
  }

  res.setHeader("Cache-Control", "no-store, max-age=0");
  return res.status(200).json({ valid: true, status: "ok", weekSignature, rotationIndex });
}
