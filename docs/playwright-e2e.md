# Testes E2E com Playwright

## Requisitos

- Node.js 22 ou superior.
- Dependências npm instaladas.
- Chromium instalado pelo Playwright.

## Instalar

```bash
npm install
npm run test:e2e:install
```

## Executar

```bash
npm run test:e2e
```

Modo com navegador visível:

```bash
npm run test:e2e:headed
```

Modo interativo:

```bash
npm run test:e2e:ui
```

## Ambiente

Por padrão, Playwright inicia o Vite em `http://127.0.0.1:5173`. Para testar um ambiente local já iniciado ou um ambiente de homologação explicitamente autorizado:

```bash
PLAYWRIGHT_BASE_URL=http://127.0.0.1:5173 npm run test:e2e
```

Não apontar os testes com dados mockados para produção. A suíte intercepta as chamadas de autenticação e dados com respostas controladas para validar os fluxos do navegador sem criar usuários, sessões ou oportunidades reais.

## Cobertura inicial

- Renderização do login.
- Resposta de credenciais inválidas.
- Redirecionamento após login aprovado.
- Bloqueio visual de rota sem sessão.
- Exibição do provisionamento inicial.

Os testes atuais são E2E de frontend com API simulada na fronteira HTTP. Eles não substituem testes de integração do backend nem provam que a autenticação foi implantada no domínio de produção.

Relatórios HTML e evidências são gerados localmente em `playwright-report/` e `test-results/`, ignorados pelo Git.
