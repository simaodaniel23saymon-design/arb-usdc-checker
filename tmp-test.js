import handler from "./api/transfers.js";

const req = { query: { from: "abc", to: "def" } };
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

handler(req, res).catch(err => console.error(err));
