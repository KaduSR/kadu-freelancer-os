# Kadu Radar — política de outreach do Trilho B

Versão: 1.0 | Estado: proposta para revisão antes de F5

## 1. Escopo
Aplica-se exclusivamente a leads DIRECT e INBOUND fora das plataformas freelance. Não autoriza outreach em leads PLATFORM. A política é requisito de produto, não parecer jurídico.

## 2. Default deny
Todo lead nasce com outreachEnabled=false. Um lead só pode ser elegível quando:
- originChannel é DIRECT ou INBOUND, imutável após criação salvo correção administrativa auditada;
- origem e data da coleta estão registradas;
- país/jurisdição e tipo de destinatário são conhecidos;
- base legal de tratamento e permissão de marketing eletrônico foram verificadas separadamente;
- finalidade e justificativa estão documentadas;
- e-mail é corporativo/profissional e foi obtido por fonte permitida;
- não existe suppression, reclamação ou bounce impeditivo;
- mailbox, cap, janela e kill switch permitem o envio.

Não inferir elegibilidade só pelo domínio corporativo ou por o endereço ser genérico.

## 3. Jurisdição e base legal
GDPR legítimo interesse para tratamento de dados não equivale automaticamente a autorização de marketing eletrônico. Verificar ePrivacy e lei nacional do destinatário. Para Portugal, revisão específica da Lei 41/2004 e alterações. Para Brasil, revisão LGPD e regras de marketing aplicáveis. Destinatários individuais, profissionais em nome próprio e pessoas coletivas podem ter regimes distintos.

Antes de campanha, registrar LIA quando aplicável, avaliação de necessidade/proporcionalidade, expectativa razoável, transparência, direito de oposição e fonte dos dados. Em caso de dúvida, não enviar até revisão jurídica.

## 4. Supressão
- Normalizar e-mail com trim/lowercase e política consistente de Unicode/IDN.
- Guardar hash para lookup e dados mínimos necessários para impedir novo contato.
- Suppression global por endereço, não apenas por lead.
- Opt-out, reclamação e hard bounce bloqueiam imediatamente.
- Não remover supressão por reimportação, reclassificação ou novo lead.
- Registrar origem, motivo, timestamp e ator/evento.
- Acesso restrito e retenção mínima compatível com obrigação de respeitar oposição.

## 5. Sequência e limites
No máximo três toques, somente quando a lei permitir:
- Dia 0: mensagem factual, contextual e identificada.
- Dia 3: follow-up apenas se não houve resposta, bounce ou oposição e a regra local permitir.
- Dia 7: encerramento/último toque, com oposição simples.
Após resposta, reclamação, opt-out ou sinal ambíguo, interromper a sequência e encaminhar para revisão. Não usar tracking pixels. Não usar assuntos enganosos, falsos Re: ou personalização inventada.

Volume por mailbox será definido após revisão de provedor, DNS e entregabilidade. Não há volume fixo autorizado por esta política. Não usar rotação de caixas para contornar limites ou reputação.

## 6. Domínio e e-mail
Decisão de produto: avaliar kadudev.com existente; não comprar domínio novo agora.
- Inventariar MX, SPF, DKIM, DMARC, DNSSEC se aplicável e provedor atual.
- Confirmar se o provedor permite outbound comercial e webhooks.
- Considerar subdomínio dedicado de envio, sem presumir que está criado.
- Não publicar SPF duplicado; manter um único registro consolidado.
- Não alterar MX, SPF ou DMARC do domínio principal sem plano de rollback.
- DKIM deve ser fornecido pelo serviço de envio.
- PTR/rDNS é responsabilidade do provedor que controla o IP.
- Monitorar relatórios DMARC e reputação antes de aumentar volume.
- Não utilizar warmup artificial, contas rotativas ou técnicas para evitar filtros.

## 7. Auditoria
Cada tentativa deve registrar:
- lead/prospect e originChannel;
- fonte e data de coleta;
- jurisdição e tipo de destinatário;
- base legal e evidência/LIA quando aplicável;
- mailbox/provedor;
- template/prompt version e conteúdo efetivamente enviado;
- idempotency key e provider message ID;
- status, timestamps, bounce, resposta e opt-out;
- resultado do guardrail e motivo de bloqueio.

Logs não devem conter credenciais, tokens ou conteúdo desnecessário. Acesso restrito e política de retenção documentada.

## 8. Kill switch e operação
OUTREACH_ENABLED=false é o default. O backend valida a flag, além do n8n. Um operador pode pausar globalmente, por mailbox, fonte ou campanha. Falha de consulta de suppression, base legal, provider ou auditoria resulta em bloqueio (fail closed).

## 9. Incidentes
Pausar imediatamente em reclamação elevada, bounce acima do limite, falha de suppression, envio a PLATFORM, assinatura de webhook inválida em volume anômalo ou divergência de auditoria. Preservar evidências, investigar causa, corrigir e exigir aprovação antes de retomar.

## 10. Aprovação
Esta política deve ser revisada por profissional jurídico para cada jurisdição-alvo e aprovada pelo proprietário antes de qualquer piloto live. Até lá, somente dry-run.
