import { ethers } from "ethers";
import handler from "./api/transfers.js";

// Helper to find a recent transfer so we have valid addresses for the handler.
async function pickRecentTransfer() {
  const provider = new ethers.JsonRpcProvider("https://arb1.arbitrum.io/rpc");
  const usdc = new ethers.Contract(
    "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
    ["event Transfer(address indexed from, address indexed to, uint256 value)"],
    provider
  );

  const latest = await provider.getBlockNumber();
  let end = latest;
  const chunk = 500; // small chunk to stay under RPC log limits

  while (end >= 0) {
    const start = Math.max(end - chunk, 0);
    const events = await usdc.queryFilter(usdc.filters.Transfer(), start, end);

    if (events.length) {
      return events.find(e => e.args?.value && e.args.value > 0n) ?? events[0];
    }

    if (start === 0) {
      break;
    }

    end = start - 1;
  }

  throw new Error("Nenhum evento Transfer encontrado nos blocos verificados");
}

const sample = await pickRecentTransfer();

const req = {
  query: {
    from: sample.args.from,
    to: sample.args.to
  }
};

const res = {
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(payload) {
    console.log("status", this.statusCode || 200);
    console.log(JSON.stringify(payload, null, 2));
  }
};

await handler(req, res);
