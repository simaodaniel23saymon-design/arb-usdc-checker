import { ethers } from "ethers";

const RPC_URL = process.env.ARBITRUM_RPC_URL ?? "https://arb1.arbitrum.io/rpc";
const USDC_ADDRESS = "0xaf88d065e77c8cC2239327C5EDb3A432268e5831";
const BLOCK_LOOKBACK = 30_000;
const QUERY_CHUNK = 1_500;
const MAX_EVENTS = 50;
const BLOCK_TIME_SECONDS = 0.26;

const provider = new ethers.JsonRpcProvider(RPC_URL);
const USDC_ABI = [
  "event Transfer(address indexed from, address indexed to, uint256 value)"
];
const usdc = new ethers.Contract(USDC_ADDRESS, USDC_ABI, provider);

const ADVISORY_MESSAGE = "Nenhum pagamento foi detectado ate o momento.\nEste contrato pode estar programado para revisar pagamentos pendentes.\nEm situacoes de alto volume, algumas transferencias podem ser processadas posteriormente.\nCaso o pagamento tenha sido realizado recentemente, aguarde alguns minutos e consulte novamente.";

const PENDING_RESPONSE = {
  found: false,
  status: "pending",
  message: "Nenhum pagamento encontrado ate o momento. O contrato pode estar em ciclo de revisao.",
  history: [],
  advisory: ADVISORY_MESSAGE
};

function respond(res, payload) {
  return res.status(200).json(payload);
}

function buildInvalidResponse(message) {
  return {
    found: false,
    status: "invalid-request",
    message
  };
}

function buildWindowHours(toBlock, fromBlock) {
  const blockSpan = Math.max(toBlock - fromBlock, 0);
  const hours = Math.max(
    1,
    Math.round((blockSpan * BLOCK_TIME_SECONDS) / 3600)
  );
  return hours;
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return respond(res, buildInvalidResponse("Use somente o metodo GET."));
  }

  const { from, to } = req.query ?? {};

  if (!from || !to) {
    return respond(res, buildInvalidResponse("Informe os enderecos pagador e recebedor."));
  }

  let sender;
  let receiver;

  try {
    sender = ethers.getAddress(from);
    receiver = ethers.getAddress(to);
  } catch {
    return respond(res, buildInvalidResponse("Informe enderecos validos no formato checksum ou hexadecimal."));
  }

  try {
    const currentBlock = await provider.getBlockNumber();
    const fromBlock = Math.max(currentBlock - BLOCK_LOOKBACK, 0);
    const toBlock = currentBlock;
    const filter = usdc.filters.Transfer(sender, receiver);
    const events = [];

    let chunkEnd = toBlock;

    while (chunkEnd >= fromBlock && events.length < MAX_EVENTS) {
      const chunkStart = Math.max(chunkEnd - QUERY_CHUNK + 1, fromBlock);
      const segment = await usdc.queryFilter(filter, chunkStart, chunkEnd);

      if (segment.length) {
        events.push(...segment);
      }

      if (chunkStart === fromBlock) {
        break;
      }

      chunkEnd = chunkStart - 1;
    }

    if (!events.length) {
      const windowHours = buildWindowHours(toBlock, fromBlock);
      return respond(res, {
        ...PENDING_RESPONSE,
        history: [],
        windowHours,
        fromBlock,
        toBlock
      });
    }

    const blockCache = new Map();
    const ordered = events
      .sort((a, b) => {
        if (a.blockNumber !== b.blockNumber) {
          return b.blockNumber - a.blockNumber;
        }
        return b.logIndex - a.logIndex;
      })
      .slice(0, MAX_EVENTS);

    const history = [];

    for (const event of ordered) {
      let block = blockCache.get(event.blockNumber);

      if (!block) {
        block = await provider.getBlock(event.blockNumber);
        blockCache.set(event.blockNumber, block);
      }

      history.push({
        txHash: event.transactionHash,
        amount: ethers.formatUnits(event.args.value, 6),
        timestamp: block.timestamp * 1000
      });
    }

    const windowHours = buildWindowHours(toBlock, fromBlock);

    return respond(res, {
      found: true,
      status: "complete",
      message: "Pagamento localizado na janela monitorada.",
      lastPayment: history[0],
      history,
      windowHours,
      fromBlock,
      toBlock
    });
  } catch (error) {
    console.error("transfers handler failure", error);
    return respond(res, {
      ...PENDING_RESPONSE,
      history: [],
      detail: "Erro interno ao consultar a blockchain.",
      status: "pending",
      code: "provider-error"
    });
  }
}
