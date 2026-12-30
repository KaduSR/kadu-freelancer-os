# Kadu Radar — política de fontes e conectores

## Princípio
Disponibilidade técnica de scraper/API não equivale a autorização. Cada fonte exige método, licença/termos, escopo e limites aprovados. Falha de autorização implica manual/importação.

## Trilho A — plataformas
Workana, 99Freelas, Upwork, Freelancer.com e Malt. Manter cadastro manual/importação ou API oficial com escopo aprovado. Não fazer scraping autenticado, usar cookies, contornar CAPTCHA, rate limits ou controles. Nunca enviar proposta/mensagem automaticamente.

## Trilho B — fontes externas (F5)
Candidatas: RemoteOK, Remotive, We Work Remotely, Hacker News, Reddit API, Wellfound, LaraJobs, Python Job Board, Product Hunt, Serper/Google Maps API, Crunchbase/Dealroom e diretórios setoriais via Apify. Cada fonte requer validação de termos, licença, privacidade e finalidade. Product Hunt é sinal de descoberta, não autorização de contato. LinkedIn scraping fica excluído.

Inbound: formulário kadudev.com, newsletter/conteúdo com captura consentida e contatos iniciados pelo interessado.

## Estados
MANUAL, PENDING_REVIEW, AUTHORIZED, ACTIVE, PAUSED, BLOCKED, ERROR. Só AUTHORIZED pode ativar. Guardar evidência, responsável, escopo e revisão.

## Contrato do conector
sourceId, connectorVersion, capabilities, healthCheck, fetchPage(cursor, since, limit), normalize(raw), rate-limit state, redaction, timeout, retry com backoff, pausa em 401/403/429 e SourceSyncRun.

## Proveniência
Toda oportunidade deve guardar originChannel e source original. PLATFORM não pode virar DIRECT/INBOUND por atualização automática. Não utilizar um contato de plataforma como lead B2B.
