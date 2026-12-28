import { FormEvent, useEffect, useMemo, useState } from "react";
import { Building2, Check, Globe2, MapPin, Plus, Search, ShieldAlert, X } from "lucide-react";

type Prospect = {
  id: string;
  source: string;
  status: string;
  score: number;
  temperature: string;
  country?: string | null;
  city?: string | null;
  segment?: string | null;
  problemDetected?: string | null;
  recommendedService?: string | null;
  doNotContact: boolean;
  createdAt: string;
  company?: { id: string; name: string; website?: string | null; domain?: string | null } | null;
  contact?: { id: string; name?: string | null; email?: string | null; phone?: string | null } | null;
};

type Draft = {
  companyName: string;
  website: string;
  city: string;
  country: string;
  segment: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  source: string;
  recommendedService: string;
};

const emptyDraft: Draft = {
  companyName: "", website: "", city: "", country: "BR", segment: "",
  contactName: "", contactEmail: "", contactPhone: "", source: "MANUAL",
  recommendedService: ""
};

const statusNames: Record<string, string> = {
  NEW: "Novo", QUALIFIED: "Qualificado", CONTACTED: "Contatado",
  REPLIED: "Respondeu", MEETING: "Reunião", CONVERTED: "Convertido",
  LOST: "Perdido", DO_NOT_CONTACT: "Não contatar"
};

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

export default function Prospects() {
  const [rows, setRows] = useState<Prospect[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ALL");
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const response = await fetch("/api/prospects", { credentials: "same-origin" });
    const data = await response.json().catch(() => []);
    if (!response.ok) throw new Error(data.error || "Não foi possível carregar os leads.");
    setRows(Array.isArray(data) ? data : []);
  };

  useEffect(() => {
    void load().catch(error => setNotice(error instanceof Error ? error.message : "Falha ao carregar leads."))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => rows.filter(row => {
    const company = row.company?.name || "";
    const contact = row.contact?.name || "";
    const text = [company, contact, row.city, row.segment, row.source, row.recommendedService].join(" ").toLowerCase();
    return (status === "ALL" || row.status === status) && text.includes(query.toLowerCase());
  }), [rows, query, status]);

  const stats = useMemo(() => ({
    total: rows.length,
    qualified: rows.filter(row => row.status === "QUALIFIED").length,
    hot: rows.filter(row => row.temperature === "HOT" || row.score >= 75).length,
    blocked: rows.filter(row => row.doNotContact || row.status === "DO_NOT_CONTACT").length
  }), [rows]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/prospects", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...draft,
          companyName: draft.companyName.trim(),
          score: 0,
          status: "NEW",
          temperature: "COLD"
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Não foi possível cadastrar a empresa.");
      await load();
      setDraft(emptyDraft);
      setCreating(false);
      setNotice(data.duplicate ? "Lead já cadastrado; registro existente atualizado." : "Lead cadastrado no CRM.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Falha ao salvar lead.");
    } finally {
      setBusy(false);
    }
  };

  const updateStatus = async (id: string, nextStatus: string) => {
    setNotice("");
    const response = await fetch("/api/prospects/" + encodeURIComponent(id), {
      method: "PATCH",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setNotice(data.error || "Não foi possível atualizar o lead.");
      return;
    }
    await load();
  };

  const optOut = async (id: string) => {
    if (!window.confirm("Bloquear este contato para futuras abordagens?")) return;
    const response = await fetch("/api/prospects/" + encodeURIComponent(id) + "/opt-out", {
      method: "POST", credentials: "same-origin"
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setNotice(data.error || "Não foi possível registrar o bloqueio.");
      return;
    }
    await load();
    setNotice("Contato marcado como não contatar.");
  };

  return <div className="prospects-page">
    <div className="page-header">
      <div>
        <div className="eyebrow gold-text">CRM / AQUISIÇÃO B2B</div>
        <h1>Leads e empresas</h1>
        <p>Centralize empresas descobertas, qualifique oportunidades e controle os próximos passos.</p>
      </div>
      <button className="btn btn-primary" onClick={() => { setCreating(value => !value); setNotice(""); }}>
        {creating ? <X size={15}/> : <Plus size={15}/>} {creating ? "Cancelar" : "Novo lead"}
      </button>
    </div>

    <div className="prospect-stats">
      <div className="stat-card"><span className="eyebrow">LEADS NO CRM</span><strong>{stats.total}</strong><small>Empresas identificadas</small></div>
      <div className="stat-card"><span className="eyebrow">QUALIFICADOS</span><strong>{stats.qualified}</strong><small>Prontos para diagnóstico</small></div>
      <div className="stat-card"><span className="eyebrow">ALTA PRIORIDADE</span><strong>{stats.hot}</strong><small>Score ou temperatura alta</small></div>
      <div className="stat-card"><span className="eyebrow">BLOQUEADOS</span><strong>{stats.blocked}</strong><small>Opt-out respeitado</small></div>
    </div>

    {notice && <div className="prospect-notice"><Check size={15}/>{notice}</div>}

    {creating && <form className="panel prospect-form" onSubmit={save}>
      <div className="panel-head">
        <div><div className="eyebrow">CADASTRO MANUAL</div><h2>Adicionar empresa</h2><p>Use dados comerciais públicos e registre a origem do lead.</p></div>
      </div>
      <div className="prospect-form-grid">
        <label>Nome da empresa<input required maxLength={200} value={draft.companyName} onChange={e => setDraft({...draft, companyName:e.target.value})} placeholder="Ex.: Clínica Exemplo"/></label>
        <label>Site<input type="url" value={draft.website} onChange={e => setDraft({...draft, website:e.target.value})} placeholder="https://empresa.com.br"/></label>
        <label>Segmento<input value={draft.segment} onChange={e => setDraft({...draft, segment:e.target.value})} placeholder="Clínica, imobiliária, contabilidade..."/></label>
        <label>Cidade<input value={draft.city} onChange={e => setDraft({...draft, city:e.target.value})} placeholder="Cidade"/></label>
        <label>Nome do contato<input value={draft.contactName} onChange={e => setDraft({...draft, contactName:e.target.value})} placeholder="Responsável comercial"/></label>
        <label>E-mail comercial<input type="email" value={draft.contactEmail} onChange={e => setDraft({...draft, contactEmail:e.target.value})} placeholder="contato@empresa.com.br"/></label>
        <label>Telefone comercial<input value={draft.contactPhone} onChange={e => setDraft({...draft, contactPhone:e.target.value})} placeholder="+55 24 99999-9999"/></label>
        <label>Origem<select value={draft.source} onChange={e => setDraft({...draft, source:e.target.value})}>
          <option value="MANUAL">Cadastro manual</option><option value="GOOGLE_PLACES">Google Places</option>
          <option value="APIFY">Apify</option><option value="REFERRAL">Indicação</option>
          <option value="WEBSITE">Formulário do site</option><option value="OTHER">Outra fonte</option>
        </select></label>
        <label className="wide">Serviço que pode fazer sentido<input value={draft.recommendedService} onChange={e => setDraft({...draft, recommendedService:e.target.value})} placeholder="Site, sistema web, automação n8n, integração de IA..."/></label>
      </div>
      <div className="modal-actions"><button type="button" className="btn btn-outline" onClick={() => setCreating(false)}>Cancelar</button><button disabled={busy || !draft.companyName.trim()} className="btn btn-primary">{busy ? "Salvando..." : "Salvar lead"}</button></div>
    </form>}

    <section className="panel prospect-list-panel">
      <div className="prospect-toolbar">
        <div className="search-field"><Search size={15}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar empresa, contato, cidade ou segmento..."/></div>
        <select value={status} onChange={e => setStatus(e.target.value)} aria-label="Filtrar status">
          <option value="ALL">Todos os status</option>
          {Object.entries(statusNames).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <button className="btn btn-outline" onClick={() => void load()}>Atualizar</button>
      </div>
      {loading ? <div className="empty-state">Carregando leads...</div> : filtered.length === 0 ? <div className="empty-state">Nenhum lead encontrado. Importe empresas pelo n8n ou cadastre manualmente.</div> :
        <div className="table-wrap"><table className="prospect-table">
          <thead><tr><th>EMPRESA</th><th>CONTATO</th><th>ORIGEM</th><th>SCORE</th><th>ETAPA</th><th>PRÓXIMA AÇÃO</th></tr></thead>
          <tbody>{filtered.map(row => <tr key={row.id}>
            <td><div className="project-title">{row.company?.name || "Empresa sem nome"}</div><div className="muted tiny">{row.segment || "Sem segmento"} · {row.city || row.country || "Local não informado"}</div></td>
            <td><div>{row.contact?.name || "—"}</div><div className="muted tiny">{row.contact?.email || row.contact?.phone || ""}</div></td>
            <td><span className="prospect-source">{row.source}</span></td>
            <td><span className="fit-score">{row.score ?? 0}</span></td>
            <td><select className="prospect-status" value={row.doNotContact ? "DO_NOT_CONTACT" : row.status} onChange={e => void updateStatus(row.id,e.target.value)}>
              {Object.entries(statusNames).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
            </select></td>
            <td><div className="prospect-row-actions"><span className="muted tiny">{formatDate(row.createdAt)}</span>{!row.doNotContact && <button className="prospect-block" title="Não contatar" onClick={() => void optOut(row.id)}><ShieldAlert size={14}/></button>}</div></td>
          </tr>)}</tbody>
        </table></div>}
    </section>
    <div className="prospect-footnote"><ShieldAlert size={14}/> A captação não dispara mensagens automaticamente. Respostas, aprovações e descadastros precisam ser respeitados antes de qualquer abordagem.</div>
  </div>;
}
