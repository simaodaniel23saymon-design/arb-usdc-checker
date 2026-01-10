# arb-usdc-checker

Site para consulta publica de transferencias USDC na rede Arbitrum One.

## Funcionalidades
- Consulta transferencias de USDC entre um endereco pagador e um endereco receptor.
- Leitura exclusiva de dados publicos on-chain via eventos `Transfer` do contrato USDC.
- Nenhuma transacao e enviada, nenhum login e necessario.

## Tecnologias
- Node.js
- Funcoes serverless (Vercel)
- ethers.js
- Arbitrum One
- HTML, CSS e JavaScript puro

## Como executar localmente
1. Instale as dependencias:
   ```bash
   npm install
   ```
2. Inicie o ambiente da Vercel:
   ```bash
   npx vercel dev
   ```
3. Acesse http://localhost:3000 para usar a interface estatica servida em `public/` e a API em `/api/transfers`.

## Estrutura de pastas
```
arb-usdc-checker/
├── api/
│   └── transfers.js
├── public/
│   ├── index.html
│   ├── script.js
│   └── style.css
├── package.json
└── README.md
```

## Disclaimer
Este site apenas consulta dados publicos da blockchain Arbitrum.
Nao possui vinculo com nenhum projeto nem oferece qualquer promessa financeira.
