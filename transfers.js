import { ethers } from "ethers";

const RPC_URL = "https://arb1.arbitrum.io/rpc";
const USDC_ADDRESS = "0xaf88d065e77c8cC2239327C5EDb3A432268e5831";

const provider = new ethers.JsonRpcProvider(RPC_URL);
const USDC_ABI = [
  "event Transfer(address indexed from, address indexed to, uint256 value)"
];
const WINDOW_MS = 72 * 60 * 60 * 1000; // 72 hours
const MAX_LOOKBACK_BLOCKS = 1_200_000; // ~72h on Arbitrum (~0.26s per block)
const CHUNK_SIZE_BLOCKS = 5_000;
const MAX_BATCH_RESULTS = 100;

const usdc = new ethers.Contract(USDC_ADDRESS, USDC_ABI, provider);
const ADVISORY_MESSAGE = "Nenhum pagamento foi detectado at\u00e9 o momento.\nEste contrato pode estar programado para revisar pagamentos pendentes.\nEm situa\u00e7\u00f5es de alto volume, algumas transfer\u00eancias podem ser processadas posteriormente.\nCaso o pagamento tenha sido realizado recentemente, aguarde e consulte novamente.";

export default async function handler(req, res) {
  const { from, to } = req.query;

  if (!from || !to) {
    return res.status(400).json({
      found: false,
      message: "Enderecos obrigatorios"
    });
  }

  const sanitized = {};

  try {
    sanitized.from = ethers.getAddress(from);
    sanitized.to = ethers.getAddress(to);
  } catch {
    return res.status(400).json({
      found: false,
      message: "Informe enderecos validos"
    });
  }

  try {
    const filter = usdc.filters.Transfer(sanitized.from, sanitized.to);
    const latestBlock = await provider.getBlockNumber();
    const collected = [];
    let end = latestBlock;
    const minBlock = Math.max(latestBlock - MAX_LOOKBACK_BLOCKS, 0);

    while (end >= minBlock && collected.length < MAX_BATCH_RESULTS) {
      const start = Math.max(end - CHUNK_SIZE_BLOCKS + 1, minBlock);
      const batch = await usdc.queryFilter(filter, start, end);

      if (batch.length) {
        collected.push(...batch);
      }

      if (start === minBlock) {
        break;
      }

      end = start - 1;
    }

    if (collected.length === 0) {
      return res.json({
        found: false,
        message: "Nao encontramos pagamentos nas ultimas 72 horas entre esses enderecos",
        history: [],
        windowHours: 72,
        advisory: ADVISORY_MESSAGE
      });
    }

    const cutoffMs = Date.now() - WINDOW_MS;
    const blockCache = new Map();
    const history = [];

    const ordered = collected.sort((a, b) => {
      if (a.blockNumber !== b.blockNumber) {
        return b.blockNumber - a.blockNumber;
      }

      return b.logIndex - a.logIndex;
    });

    for (const e of ordered) {
      let block = blockCache.get(e.blockNumber);

      if (!block) {
        block = await provider.getBlock(e.blockNumber);
        blockCache.set(e.blockNumber, block);
      }

      const eventTimestampMs = block.timestamp * 1000;

      if (eventTimestampMs < cutoffMs) {
        continue;
      }

      history.push({
        txHash: e.transactionHash,
        amount: Number(e.args.value) / 1e6,
        timestamp: eventTimestampMs
      });

      if (history.length === 50) {
        break;
      }
    }

    if (history.length === 0) {
      return res.json({
        found: false,
        message: "Nao encontramos pagamentos nas ultimas 72 horas entre esses enderecos",
        history: [],
        windowHours: 72,
        advisory: ADVISORY_MESSAGE
      });
    }

    return res.json({
      found: true,
      message: "Pagamento(s) encontrado(s)",
      lastPayment: history[0],
      history,
      windowHours: 72
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      found: false,
      message: "Erro ao consultar a blockchain"
    });
  }
}
