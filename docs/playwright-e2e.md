# Playwright E2E

## Requisitos
- Node.js 22+
- Dependências npm instaladas
- Chromium instalado pelo Playwright

## Instalação
```bash
npm install
npm run test:e2e:install
```

## Executar
```bash
npm run test:e2e
npm run test:e2e:headed
npm run test:e2e:ui
```

A suíte inicia o Vite local em `127.0.0.1:5173`. Ela intercepta as rotas de API necessárias e não grava dados reais. Não aponte testes com API simulada para produção.

Os relatórios são gravados em `playwright-report/` e os resultados em `test-results/`; ambos são ignorados pelo Git.

## Cobertura
- Login e provisionamento inicial.
- Login recusado e redirecionamento sem sessão.
- Acesso à Central de Fontes e filtros de APIs oficiais.

Os testes validam interações de navegador e a integração visual com a fronteira HTTP simulada. Eles não substituem testes de integração do backend ou testes de autenticação real.
