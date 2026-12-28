import {useEffect,useMemo,useState} from "react";
import {Activity,ArrowRight,ArrowUpRight,Bell,BriefcaseBusiness,Check,ChevronDown,CircleDollarSign,Eye,EyeOff,FileText,Globe2,LayoutDashboard,Link2,LockKeyhole,LogOut,Menu,Plus,Search,Send,Settings2,ShieldCheck,Sparkles,Target,TrendingUp,UserRound,X} from "lucide-react";
import {Area,AreaChart,CartesianGrid,ResponsiveContainer,Tooltip,XAxis,YAxis} from "recharts";
import Prospects from "./Prospects";

type View="dashboard"|"opportunities"|"prospects"|"proposals"|"pipeline"|"pricing"|"profile"|"integrations"|"settings";
type Opportunity={id:string|number;title:string;company:string;platform:string;budget:string;fit:number|null;skills:string[];status:string;posted:string;level:string;url?:string|null;description?:string|null;createdAt?:string};
type DashboardStats={activeOpportunities:number;prospects:number;proposals:number;won:number;unreadNotifications:number};
const activity=[{day:"Seg",opportunities:5,proposals:2},{day:"Ter",opportunities:8,proposals:3},{day:"Qua",opportunities:6,proposals:2},{day:"Qui",opportunities:11,proposals:4},{day:"Sex",opportunities:9,proposals:3},{day:"Sáb",opportunities:14,proposals:5},{day:"Dom",opportunities:12,proposals:4}];
const nav=[{group:"WORKSPACE",items:[["dashboard","Dashboard",LayoutDashboard],["opportunities","Oportunidades",Target],["proposals","Propostas",FileText],["pipeline","Pipeline",Activity]]},{group:"CAPTAÇÃO B2B",items:[["prospects","Leads e empresas",BriefcaseBusiness]]},{group:"GESTÃO",items:[["pricing","Precificação",CircleDollarSign],["profile","Perfil profissional",UserRound],["integrations","Central de Fontes",Link2]]}] as const;
const labels:Record<View,string>={dashboard:"Dashboard",opportunities:"Oportunidades",prospects:"Leads e empresas",proposals:"Propostas",pipeline:"Pipeline",pricing:"Precificação",profile:"Perfil profissional",integrations:"Central de Fontes",settings:"Configurações"};
const KADU_DEV_SYMBOL_URL="https://raw.githubusercontent.com/KaduSR/Portfolio-Pessoal/main/Kadu-Dev-Gold-Standard-Design-System/03-WEBP-Lossless-Transparente/kadu-dev-simbolo-k-codigo-transparente.webp";
const KADU_DEV_WORDMARK_URL="https://raw.githubusercontent.com/KaduSR/Portfolio-Pessoal/main/Kadu-Dev-Gold-Standard-Design-System/03-WEBP-Lossless-Transparente/kadu-dev-wordmark-transparente.webp";
function KaduDevBrand({className}:{className:string}){return <div className={className} role="img" aria-label="Kadu Dev CRM — Sales & Prospecting"><img className="kadu-brand-symbol" src={KADU_DEV_SYMBOL_URL} alt="" aria-hidden="true" width={380} height={439} decoding="async"/><div className="kadu-brand-copy"><div className="kadu-brand-name"><img className="kadu-brand-wordmark" src={KADU_DEV_WORDMARK_URL} alt="" aria-hidden="true" width={575} height={150} decoding="async"/><span className="kadu-brand-product">CRM</span></div><small className="kadu-brand-description">SALES &amp; PROSPECTING</small></div></div>}

function Mark({name}:{name:string}){const txt:Record<string,string>={Workana:"W","99Freelas":"99",Upwork:"U",Fiverr:"F"};const cls=name.toLowerCase().replace(/[^a-z0-9]/g,"");return <span className={"platform-mark "+cls}>{txt[name]||name[0]}</span>}
function Badge({children,tone="neutral"}:{children:React.ReactNode;tone?:string}){return <span className={"pill "+tone}>{children}</span>}
function Btn({children,onClick,outline=false,disabled=false}:{children:React.ReactNode;onClick?:()=>void;outline?:boolean;disabled?:boolean}){return <button disabled={disabled} onClick={onClick} className={"btn "+(outline?"btn-outline":"btn-primary")}>{children}</button>}
function Header({kicker,title,desc,action}:{kicker:string;title:string;desc:string;action?:React.ReactNode}){return <div className="page-header"><div><div className="eyebrow gold-text">{kicker}</div><h1>{title}</h1><p>{desc}</p></div>{action}</div>}
function Stat({label,value,delta,foot,icon:Icon}:{label:string;value:string;delta:string;foot:string;icon:any}){return <div className="stat-card"><div className="stat-top"><span className="eyebrow">{label}</span><span className="stat-icon"><Icon size={17}/></span></div><div className="stat-value">{value}</div><div className="stat-foot"><span className="trend"><ArrowUpRight size={13}/>{delta}</span><span>{foot}</span></div></div>}
function ShellBrand(){return <KaduDevBrand className="brand"/>}
function Dashboard({opportunities,navigate,add,stats}:{opportunities:Opportunity[];navigate:(v:View)=>void;add:()=>void;stats:DashboardStats}){
 const [periodDays,setPeriodDays]=useState("7");
 const platforms=["Workana","99Freelas","Upwork","Fiverr"].map(name=>[name,opportunities.filter(o=>o.platform===name).length]);
 const total=platforms.reduce((n,row)=>n+Number(row[1]),0)||1;
 const activity=useMemo(()=>Array.from({length:Number(periodDays)},(_,i)=>{
   const date=new Date();date.setHours(0,0,0,0);date.setDate(date.getDate()-(Number(periodDays)-1-i));
   const day=periodDays==="7"?date.toLocaleDateString("pt-BR",{weekday:"short"}):date.toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"});
   const count=opportunities.filter(o=>o.createdAt&&new Date(o.createdAt).toDateString()===date.toDateString()).length;
   return {day,opportunities:count};
 }),[opportunities,periodDays]);
 const pendingAnalysis=opportunities.filter(o=>o.fit===null||o.fit===undefined).length;
 const actions=[
   {title:"Analisar oportunidades",description:pendingAnalysis+" oportunidade(s) sem análise de aderência",icon:Sparkles,target:"opportunities" as View},
   {title:"Revisar propostas",description:stats.proposals+" proposta(s) cadastrada(s)",icon:FileText,target:"proposals" as View},
   {title:"Acompanhar leads B2B",description:stats.prospects+" empresa(s) no CRM",icon:BriefcaseBusiness,target:"prospects" as View}
 ];
 return <>
 <Header kicker="VISÃO GERAL / WORKSPACE PESSOAL" title="Seu próximo projeto começa aqui." desc="Acompanhe oportunidades, propostas e resultados em um só lugar." action={<Btn onClick={add}><Plus size={16}/> Nova oportunidade</Btn>}/>
 <div className="stats-grid"><Stat label="Leads B2B" value={String(stats.prospects??0)} delta="CRM" foot="empresas captadas" icon={BriefcaseBusiness}/><Stat label="Oportunidades abertas" value={String(stats.activeOpportunities)} delta="Banco real" foot="em andamento" icon={Target}/><Stat label="Propostas cadastradas" value={String(stats.proposals)} delta="Persistidas" foot="rascunhos e enviadas" icon={Send}/><Stat label="Projetos ganhos" value={String(stats.won)} delta="Pipeline" foot="marcados como ganho" icon={TrendingUp}/><Stat label="Notificações" value={String(stats.unreadNotifications)} delta="Workspace" foot="não lidas" icon={Bell}/></div>
 <div className="dashboard-grid"><section className="panel chart-panel"><div className="panel-head"><div><div className="eyebrow">PERFORMANCE</div><h2>Atividade de prospecção</h2><p>Oportunidades cadastradas no Workspace</p></div><select className="select-mini" aria-label="Período do gráfico" value={periodDays} onChange={e=>setPeriodDays(e.target.value)}><option value="7">Últimos 7 dias</option><option value="30">Últimos 30 dias</option><option value="90">Últimos 90 dias</option></select></div><div className="chart-legend"><span><i className="dot gold-dot"/> Oportunidades</span></div><div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><AreaChart data={activity} margin={{top:10,right:8,left:-22,bottom:0}}><defs><linearGradient id="goldFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#d7a83c" stopOpacity={.28}/><stop offset="100%" stopColor="#d7a83c" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#302e28" strokeDasharray="3 5" vertical={false}/><XAxis dataKey="day" tickLine={false} axisLine={false} tick={{fill:"#8d8a81",fontSize:11}}/><YAxis tickLine={false} axisLine={false} tick={{fill:"#8d8a81",fontSize:11}}/><Tooltip contentStyle={{background:"#1b1b18",border:"1px solid #454031",borderRadius:8,color:"#ece7dc"}}/><Area type="monotone" dataKey="opportunities" stroke="#d7a83c" fill="url(#goldFill)" strokeWidth={2.2}/></AreaChart></ResponsiveContainer></div></section>
 <section className="panel"><div className="panel-head"><div><div className="eyebrow">ORIGEM</div><h2>Por plataforma</h2><p>Oportunidades cadastradas</p></div></div><div className="platform-list">{platforms.map(([name,count]:any)=><div className="platform-row" key={name}><div className="platform-row-top"><div className="platform-name"><Mark name={name}/>{name}</div><strong>{count}<small> oportunidades</small></strong></div><div className="progress-track"><span style={{width:(Number(count)/total*100)+"%"}}/></div></div>)}</div><button className="text-link" onClick={()=>navigate("integrations")}>Gerenciar plataformas <ArrowRight size={14}/></button></section></div>
 <div className="lower-grid"><section className="panel"><div className="panel-head"><div><div className="eyebrow">RECENTES</div><h2>Oportunidades em destaque</h2></div><button className="text-link" onClick={()=>navigate("opportunities")}>Ver todas <ArrowRight size={14}/></button></div><div className="table-wrap"><table><thead><tr><th>PROJETO</th><th>PLATAFORMA</th><th>ORÇAMENTO</th><th>FIT IA</th><th>STATUS</th></tr></thead><tbody>{opportunities.slice(0,4).map(o=><tr key={o.id}><td><div className="project-title">{o.title}</div><div className="muted tiny">{o.company} · {o.posted}</div></td><td><div className="table-platform"><Mark name={o.platform}/>{o.platform}</div></td><td className="money">{o.budget}</td><td><span className="fit-score">{o.fit??"—"}{o.fit!==null&&o.fit!==undefined?"%":""}</span></td><td><Badge tone={o.status==="Nova"?"gold":"neutral"}>{o.status}</Badge></td></tr>)}</tbody></table></div>{!opportunities.length&&<div className="empty-state">Nenhuma oportunidade foi cadastrada ainda.</div>}</section>
 <section className="panel focus-panel"><div className="panel-head"><div><div className="eyebrow">PRÓXIMOS PASSOS</div><h2>Ações do Workspace</h2></div><span className="focus-count">{actions.length}</span></div>{actions.map(({title,description,icon:Icon,target})=><button type="button" className="focus-item focus-action" key={title} onClick={()=>navigate(target)}><span className="focus-icon"><Icon size={15}/></span><div><strong>{title}</strong><p>{description}</p></div><ArrowRight size={14}/></button>)}<div className="focus-footer"><span className="muted tiny">Dados consultados do PostgreSQL</span><span className="status-dot"/><span className="muted tiny">Painel atualizado</span></div></section></div></>;
}
function Opportunities({items,onAdd,onAnalyze,query,setQuery}:{items:Opportunity[];onAdd:()=>void;onAnalyze:(id:string|number)=>void;query:string;setQuery:(s:string)=>void}){
 const [filterPlatform,setFilterPlatform]=useState("Todas");
 const [filterStatus,setFilterStatus]=useState("Todos");
 const [sortBy,setSortBy]=useState("recent");
 const platforms=useMemo(()=>["Todas",...Array.from(new Set(items.map(o=>o.platform))).sort()], [items]);
 const statuses=useMemo(()=>["Todos",...Array.from(new Set(items.map(o=>o.status))).sort()], [items]);
 const rows=useMemo(()=>{
   const result=items.filter(o=>{
     const matchesQuery=(o.title+" "+o.platform+" "+o.company+" "+(o.description||"")+" "+o.skills.join(" ")).toLowerCase().includes(query.toLowerCase());
     return matchesQuery&&(filterPlatform==="Todas"||o.platform===filterPlatform)&&(filterStatus==="Todos"||o.status===filterStatus);
   });
   return result.sort((a,b)=>{
     if(sortBy==="fit")return (b.fit??-1)-(a.fit??-1);
     if(sortBy==="title")return a.title.localeCompare(b.title,"pt-BR");
     return new Date(b.createdAt||0).getTime()-new Date(a.createdAt||0).getTime();
   });
 },[items,query,filterPlatform,filterStatus,sortBy]);
 return <>
 <Header kicker="WORKSPACE / CAPTURA" title="Oportunidades" desc="Centralize projetos das quatro plataformas e priorize os melhores encaixes." action={<Btn onClick={onAdd}><Plus size={16}/> Adicionar</Btn>}/>
 <div className="toolbar"><div className="search-field"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar por projeto, cliente, competência ou plataforma..."/></div><label className="toolbar-control"><span>Plataforma</span><select className="toolbar-select" value={filterPlatform} onChange={e=>setFilterPlatform(e.target.value)}>{platforms.map(value=><option key={value}>{value}</option>)}</select></label><label className="toolbar-control"><span>Status</span><select className="toolbar-select" value={filterStatus} onChange={e=>setFilterStatus(e.target.value)}>{statuses.map(value=><option key={value}>{value}</option>)}</select></label><label className="toolbar-control"><span>Ordenar</span><select className="toolbar-select" value={sortBy} onChange={e=>setSortBy(e.target.value)}><option value="recent">Mais recentes</option><option value="fit">Maior match IA</option><option value="title">Título A–Z</option></select></label></div>
 <div className="opportunity-results-count">{rows.length} de {items.length} oportunidade(s)</div>
 <div className="opportunity-cards">{rows.map(o=><article className="panel opportunity-card" key={o.id}><div className="opp-card-top"><div className="table-platform"><Mark name={o.platform}/>{o.platform}<span className="muted">· {o.posted}</span></div><Badge tone={o.status==="Nova"?"gold":"neutral"}>{o.status}</Badge></div><h3>{o.title}</h3><p className="muted">{o.company} · {o.level}</p>{o.description&&<p className="opportunity-description">{o.description}</p>}<div className="skill-list">{o.skills.map(s=><span key={s}>{s}</span>)}</div><div className="opp-card-footer"><div><div className="eyebrow">ORÇAMENTO</div><strong>{o.budget}</strong></div><div className="fit-block"><span className="eyebrow">MATCH SCORE</span><strong>{o.fit!==null&&o.fit!==undefined?o.fit+"%":"Pendente"}</strong></div><button className="source-detail-trigger" onClick={()=>onAnalyze(o.id)}><Sparkles size={14}/> Analisar</button></div></article>)}</div>
 {!rows.length&&<div className="empty-state">Nenhuma oportunidade corresponde aos filtros selecionados.</div>}
 </>;
}
function Proposals(){
 const [rows,setRows]=useState<any[]>([]);
 const [opportunities,setOpportunities]=useState<Opportunity[]>([]);
 const [creating,setCreating]=useState(false);
 const [editingId,setEditingId]=useState<string|null>(null);
 const [title,setTitle]=useState("");
 const [platform,setPlatform]=useState("Workana");
 const [budget,setBudget]=useState("");
 const [content,setContent]=useState("");
 const [opportunityId,setOpportunityId]=useState("");
 const [estimatedDays,setEstimatedDays]=useState("");
 const [filterPlatform,setFilterPlatform]=useState("Todas");
 const [filterStatus,setFilterStatus]=useState("Todas");
 const [notice,setNotice]=useState("");
 const [busy,setBusy]=useState<string|null>(null);
 const load=async()=>{
   const [proposalsResponse,opportunitiesResponse]=await Promise.all([
     fetch("/api/proposals",{credentials:"same-origin"}),
     fetch("/api/opportunities",{credentials:"same-origin"})
   ]);
   if(!proposalsResponse.ok||!opportunitiesResponse.ok)throw new Error("Não foi possível carregar a central comercial.");
   setRows(await proposalsResponse.json());
   setOpportunities(await opportunitiesResponse.json());
 };
 useEffect(()=>{void load().catch(e=>setNotice(e instanceof Error?e.message:"Falha ao carregar propostas."));},[]);
 const resetForm=()=>{setCreating(false);setEditingId(null);setTitle("");setPlatform("Workana");setBudget("");setContent("");setOpportunityId("");setEstimatedDays("");};
 const beginEdit=(row:any)=>{
   setEditingId(row.id);setCreating(true);setTitle(row.title);setPlatform(row.platform);setBudget(row.budget||"");setContent(row.content||"");setOpportunityId(row.opportunityId||"");setEstimatedDays(row.estimatedDays?String(row.estimatedDays):"");
   setNotice("");
 };
 const save=async()=>{
   setBusy("save");setNotice("");
   try{
     const payload={title,platform,budget,content,opportunityId:opportunityId||null,estimatedDays:estimatedDays?Number(estimatedDays):null};
     const response=await fetch(editingId?"/api/proposals/"+encodeURIComponent(editingId):"/api/proposals",{
       method:editingId?"PATCH":"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)
     });
     const data=await response.json().catch(()=>({}));
     if(!response.ok)throw new Error(data.error||"Não foi possível salvar a proposta.");
     await load();resetForm();setNotice(editingId?"Proposta atualizada.":"Proposta registrada na fila de revisão.");
   }catch(e){setNotice(e instanceof Error?e.message:"Falha ao salvar.");}
   finally{setBusy(null);}
 };
 const action=async(id:string,actionName:"approve"|"reject"|"mark-sent",payload:Record<string,unknown>={})=>{
   setBusy(id+actionName);setNotice("");
   try{
     const response=await fetch("/api/proposals/"+encodeURIComponent(id)+"/"+actionName,{
       method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)
     });
     const data=await response.json().catch(()=>({}));
     if(!response.ok)throw new Error(data.error||"A ação não foi concluída.");
     await load();
     const messages={approve:"Proposta aprovada. O envio continua manual.",reject:"Proposta rejeitada e arquivada.", "mark-sent":"Envio manual registrado no histórico."};
     setNotice(messages[actionName]);
   }catch(e){setNotice(e instanceof Error?e.message:"Falha ao executar ação.");}
   finally{setBusy(null);}
 };
 const copy=async(value:string)=>{
   try{await navigator.clipboard.writeText(value);setNotice("Texto da proposta copiado. Entre na plataforma e cole no formulário.");}
   catch{setNotice("Não foi possível copiar automaticamente. Selecione e copie o texto da proposta.");}
 };
 const filtered=rows.filter(row=>(filterPlatform==="Todas"||row.platform===filterPlatform)&&(filterStatus==="Todas"||row.status===filterStatus));
 const counts={
   pending:rows.filter(x=>["Rascunho","Pendente de revisão"].includes(x.status)).length,
   approved:rows.filter(x=>x.status==="Aprovada").length,
   sent:rows.filter(x=>x.status==="Enviada manualmente").length,
   rejected:rows.filter(x=>x.status==="Rejeitada").length
 };
 const tone=(status:string)=>status==="Aprovada"||status==="Enviada manualmente"?"green":status==="Pendente de revisão"||status==="Rascunho"?"gold":"neutral";
 return <>
   <Header kicker="WORKSPACE / CENTRAL COMERCIAL" title="Central de Propostas" desc="Oportunidades de múltiplas plataformas, rascunhos do Hermes e aprovação humana antes do envio." action={<Btn onClick={()=>{resetForm();setCreating(v=>!v);}}><Plus size={16}/> Nova proposta</Btn>}/>
   <div className="stats-grid">
     <Stat label="Aguardando revisão" value={String(counts.pending)} delta="Hermes + manual" foot="precisam da sua decisão" icon={FileText}/>
     <Stat label="Aprovadas" value={String(counts.approved)} delta="Revisão humana" foot="prontas para envio manual" icon={Check}/>
     <Stat label="Enviadas manualmente" value={String(counts.sent)} delta="Confirmadas por você" foot="histórico registrado" icon={Send}/>
     <Stat label="Rejeitadas" value={String(counts.rejected)} delta="Sem envio" foot="fora da fila ativa" icon={BriefcaseBusiness}/>
   </div>
   <section className="proposal-flow-note">
     <div className="proposal-flow-icon"><ShieldCheck size={18}/></div>
     <div><strong>Você mantém o controle da conta.</strong><p>O Hermes prepara o texto e organiza a oportunidade. Você revisa, aprova, entra na plataforma e envia. O botão “Registrar envio” apenas registra que você já enviou; ele não acessa nem envia nada à plataforma.</p></div>
   </section>
   {creating&&<section className="panel proposal-form" data-testid="proposal-editor">
     <div className="eyebrow gold-text">{editingId?"EDITAR PROPOSTA":"NOVO RASCUNHO"}</div>
     <h2>{editingId?"Revisar conteúdo":"Preparar proposta"}</h2>
     <label>Projeto / título<input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Nome do projeto"/></label>
     <div className="proposal-form-grid">
       <label>Plataforma<select value={platform} onChange={e=>{setPlatform(e.target.value);setOpportunityId("");}}>{["Workana","99Freelas","Upwork","Fiverr"].map(x=><option key={x}>{x}</option>)}</select></label>
       <label>Orçamento proposto<input value={budget} onChange={e=>setBudget(e.target.value)} placeholder="Ex.: R$ 1.500"/></label>
       <label>Prazo estimado (dias)<input type="number" min="1" max="365" value={estimatedDays} onChange={e=>setEstimatedDays(e.target.value)} placeholder="Ex.: 7"/></label>
       <label>Oportunidade vinculada<select value={opportunityId} onChange={e=>setOpportunityId(e.target.value)}><option value="">Sem vínculo</option>{opportunities.filter(o=>o.platform===platform).map(o=><option key={o.id} value={String(o.id)}>{o.title}</option>)}</select></label>
     </div>
     <label>Texto da proposta<textarea value={content} onChange={e=>setContent(e.target.value)} rows={8} maxLength={20000} placeholder="Contexto, abordagem, entregáveis, prazo, orçamento e próximos passos..."/></label>
     <div className="proposal-char-count">{content.length.toLocaleString("pt-BR")} / 20.000 caracteres</div>
     <div className="modal-actions"><Btn outline onClick={resetForm}>Cancelar</Btn><Btn disabled={!title.trim()||busy==="save"} onClick={()=>void save()}>{busy==="save"?"Salvando…":"Salvar para revisão"} <ArrowRight size={15}/></Btn></div>
   </section>}
   <section className="panel proposal-queue">
     <div className="proposal-queue-head"><div><div className="eyebrow">FILA MULTIPLATAFORMA</div><h2>Propostas e revisões</h2><p>Um histórico único, separado por origem e estado de aprovação.</p></div><div className="proposal-filters">
       <select aria-label="Filtrar por plataforma" value={filterPlatform} onChange={e=>setFilterPlatform(e.target.value)}>{["Todas","Workana","99Freelas","Upwork","Fiverr"].map(x=><option key={x}>{x}</option>)}</select>
       <select aria-label="Filtrar por estado" value={filterStatus} onChange={e=>setFilterStatus(e.target.value)}>{["Todas","Rascunho","Pendente de revisão","Aprovada","Enviada manualmente","Rejeitada"].map(x=><option key={x}>{x}</option>)}</select>
     </div></div>
     {filtered.length===0?<div className="empty-state">Nenhuma proposta neste filtro. Cadastre uma oportunidade ou peça ao Hermes para preparar um rascunho.</div>:<div className="proposal-list">
       {filtered.map(row=><article className="proposal-item" key={row.id}>
         <div className="proposal-item-top"><div className="proposal-platform"><Mark name={row.platform}/><strong>{row.platform}</strong><span>· {row.origin==="HERMES"?"Gerada pelo Hermes":"Cadastro manual"}</span></div><Badge tone={tone(row.status)}>{row.status}</Badge></div>
         <div className="proposal-item-title"><div><h3>{row.title}</h3><span className="muted tiny">{row.opportunity?.title?"Oportunidade: "+row.opportunity.title:"Sem oportunidade vinculada"} · {row.createdAt?new Date(row.createdAt).toLocaleString("pt-BR"):""}</span></div><div className="proposal-item-meta">{row.budget&&<span>{row.budget}</span>}{row.estimatedDays&&<span>{row.estimatedDays} dias</span>}</div></div>
         <div className="proposal-content">{row.content||"O rascunho ainda não possui texto. Edite antes de aprovar."}</div>
         {row.rejectionReason&&<div className="proposal-rejection">Motivo registrado: {row.rejectionReason}</div>}
         {row.opportunity?.url&&<a className="proposal-origin-link" href={row.opportunity.url} target="_blank" rel="noreferrer"><Link2 size={13}/> Abrir oportunidade na plataforma</a>}
         <div className="proposal-actions">
           {row.content&&<Btn outline onClick={()=>void copy(row.content)}><FileText size={14}/> Copiar proposta</Btn>}
           {["Rascunho","Pendente de revisão","Aprovada"].includes(row.status)&&<Btn outline onClick={()=>beginEdit(row)}>Editar</Btn>}
           {["Rascunho","Pendente de revisão"].includes(row.status)&&<Btn disabled={busy===row.id+"approve"} onClick={()=>void action(row.id,"approve")}>{busy===row.id+"approve"?"Aprovando…":"Aprovar conteúdo"} <Check size={14}/></Btn>}
           {row.status==="Aprovada"&&<Btn disabled={busy===row.id+"mark-sent"} onClick={()=>{if(window.confirm("Confirma que você já entrou na "+row.platform+" e enviou esta proposta manualmente?"))void action(row.id,"mark-sent",{confirmManualSend:true});}}><Send size={14}/> Registrar envio manual</Btn>}
           {["Rascunho","Pendente de revisão","Aprovada"].includes(row.status)&&<button className="proposal-reject-btn" onClick={()=>{if(window.confirm("Rejeitar esta proposta? Ela sairá da fila de revisão."))void action(row.id,"reject",{reason:"Rejeitada pelo proprietário durante a revisão."});}}>Rejeitar</button>}
         </div>
         {(row.approvedAt||row.sentAt)&&<div className="proposal-audit">{row.approvedAt&&<span>Aprovada em {new Date(row.approvedAt).toLocaleString("pt-BR")}</span>}{row.sentAt&&<span>Envio manual confirmado em {new Date(row.sentAt).toLocaleString("pt-BR")}</span>}</div>}
       </article>)}
     </div>}
   </section>
   {notice&&<div className="notice" role="status">{notice}</div>}
 </>;
}

function Pipeline({items,onStatusChange}:{items:Opportunity[];onStatusChange:(id:string|number,status:string)=>Promise<void>}){const stages=["Nova","Em análise","Proposta enviada","Negociação","Ganho","Perdido"];return <><Header kicker="GESTÃO / CRM" title="Pipeline comercial" desc="Acompanhe oportunidades persistidas e atualize seu estágio comercial."/><div className="pipeline-grid">{stages.map(stage=>{const rows=items.filter(x=>x.status===stage);return <div className="pipeline-col" key={stage}><div className="pipeline-col-head"><strong>{stage}</strong><span>{rows.length}</span></div>{rows.map(row=><div className="pipeline-card" key={row.id}><div className="eyebrow">{row.platform.toUpperCase()}</div><strong>{row.title}</strong><p className="muted tiny">{row.budget} · {row.company}</p><div className="pipeline-card-foot"><span className="muted tiny">{row.posted}</span><select aria-label={"Alterar estágio de "+row.title} value={row.status} onChange={e=>void onStatusChange(row.id,e.target.value)}>{[...stages,"Perdido"].map(s=><option key={s}>{s}</option>)}</select></div></div>)}</div>})}</div>{items.length===0&&<div className="empty-state">Cadastre oportunidades para preencher o pipeline.</div>}</>}

function Pricing(){const [hours,setHours]=useState("20"),[rate,setRate]=useState("50"),[fee,setFee]=useState("10");const gross=Number(hours||0)*Number(rate||0),net=gross*(1-Number(fee||0)/100);return <><Header kicker="GESTÃO / RENTABILIDADE" title="Precificação" desc="Simule valores, taxas e receita líquida antes de enviar uma proposta."/><div className="pricing-grid"><section className="panel price-form"><div className="eyebrow">SIMULADOR DE PROJETO</div><h2>Monte seu orçamento</h2><label>Horas estimadas<input type="number" min="1" value={hours} onChange={e=>setHours(e.target.value)}/></label><label>Valor por hora (R$)<input type="number" min="1" value={rate} onChange={e=>setRate(e.target.value)}/></label><label>Taxa da plataforma (%)<input type="number" min="0" max="100" value={fee} onChange={e=>setFee(e.target.value)}/></label><div className="notice"><ShieldCheck size={16}/> Taxas editáveis. Confirme a comissão real da plataforma.</div></section><section className="panel price-result"><div className="eyebrow">RESUMO FINANCEIRO</div><h2>Seu cenário</h2><div className="price-line"><span>Valor bruto</span><strong>R$ {gross.toLocaleString("pt-BR",{minimumFractionDigits:2})}</strong></div><div className="price-line"><span>Comissão estimada</span><strong>− R$ {(gross-net).toLocaleString("pt-BR",{minimumFractionDigits:2})}</strong></div><div className="price-total"><span>Receita líquida estimada</span><strong>R$ {net.toLocaleString("pt-BR",{minimumFractionDigits:2})}</strong></div><p className="muted tiny">Não inclui impostos, custos operacionais ou retrabalho.</p></section></div></>}
function Profile(){return <><Header kicker="CONFIGURAÇÃO / IDENTIDADE" title="Perfil profissional" desc="Base factual usada pela IA para avaliar oportunidades e gerar propostas."/><div className="profile-grid"><section className="panel profile-card"><div className="profile-avatar">KR</div><h2>Kadu Ribeiro</h2><p className="muted">Software Developer · Full Stack & AI Integration</p><div className="profile-tags">{["React","TypeScript","Node.js","PostgreSQL","APIs REST","Gemini"].map(x=><span key={x}>{x}</span>)}</div><div className="profile-links"><a href="https://kadudev.com" target="_blank" rel="noreferrer"><Globe2 size={15}/> kadudev.com</a><a href="https://github.com/KaduSR" target="_blank" rel="noreferrer"><Link2 size={15}/> GitHub</a></div></section><section className="panel profile-details"><div className="eyebrow">DADOS PARA A IA</div>{[["Experiência prática","Projetos Full Stack e integrações"],["Idioma","Inglês básico (A1)"],["Valor/hora de referência","R$ 50,00"],["Disponibilidade","A configurar"]].map(([a,b])=><div className="detail-row" key={a}><span>{a}</span><strong>{b}</strong></div>)}<div className="notice"><ShieldCheck size={16}/> A IA deverá usar somente experiências comprovadas no currículo e nos projetos cadastrados.</div></section></div></>}

type ImportPreviewData = {
  id: string; fileName: string; status: string; totalRows: number; validRows: number;
  invalidRows: number; duplicateRows: number;
  preview: Array<{rowNumber:number;state:"READY"|"DUPLICATE"|"INVALID";data?:{title:string;platform:string;company:string;budget:string};reason?:string}>;
};
type ImportHistoryItem = {
  id:string;fileName:string;status:string;totalRows:number;validRows:number;invalidRows:number;
  duplicateRows:number;importedRows:number;createdAt:string;committedAt?:string|null;
};
function ImportTool(){
  const [file,setFile]=useState<File|null>(null);
  const [defaultPlatform,setDefaultPlatform]=useState("Workana");
  const [preview,setPreview]=useState<ImportPreviewData|null>(null);
  const [history,setHistory]=useState<ImportHistoryItem[]>([]);
  const [busy,setBusy]=useState<"preview"|"commit"|null>(null);
  const [error,setError]=useState("");
  const [message,setMessage]=useState("");
  const refreshHistory=async()=>{
    const response=await fetch("/api/imports",{credentials:"same-origin"});
    if(!response.ok)throw new Error("Não foi possível carregar o histórico de importações.");
    setHistory(await response.json());
  };
  useEffect(()=>{void refreshHistory().catch(e=>setError(e instanceof Error?e.message:"Falha ao carregar histórico."));},[]);
  const generatePreview=async()=>{
    if(!file){setError("Selecione um arquivo CSV ou JSON.");return;}
    setError("");setMessage("");setPreview(null);
    if(file.size>1_500_000){setError("O arquivo excede o limite de 1,5 MB.");return;}
    setBusy("preview");
    try{
      const content=await file.text();
      const response=await fetch("/api/imports/preview",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({fileName:file.name,content,defaultPlatform})});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||"Não foi possível validar o arquivo.");
      setPreview(data as ImportPreviewData);
    }catch(e){setError(e instanceof Error?e.message:"Falha ao gerar prévia.");}
    finally{setBusy(null);}
  };
  const confirmImport=async()=>{
    if(!preview)return;
    setError("");setMessage("");setBusy("commit");
    try{
      const response=await fetch("/api/imports/"+encodeURIComponent(preview.id)+"/commit",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:"{}"});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||"A importação não foi concluída.");
      setMessage(data.importedRows+" oportunidades importadas; "+data.duplicateRows+" duplicadas e "+data.invalidRows+" inválidas.");
      setPreview(null);setFile(null);
      const input=document.getElementById("opportunity-import-file") as HTMLInputElement|null;
      if(input)input.value="";
      await refreshHistory();
    }catch(e){setError(e instanceof Error?e.message:"Falha ao confirmar importação.");}
    finally{setBusy(null);}
  };
  return <section className="panel import-panel">
    <div className="import-head"><div><div className="eyebrow gold-text">IMPORTAÇÃO DISPONÍVEL</div><h2>Importar oportunidades</h2><p>Envie um CSV ou JSON. O sistema valida e mostra uma prévia antes de gravar.</p></div><Badge tone="green">Ativo</Badge></div>
    <div className="import-controls">
      <label className="import-control"><span>Arquivo CSV ou JSON</span><input id="opportunity-import-file" type="file" accept=".csv,.json,text/csv,application/json" onChange={e=>{setFile(e.target.files?.[0]??null);setPreview(null);setError("");setMessage("");}}/><small>{file?file.name+" · "+Math.ceil(file.size/1024)+" KB":"Máximo 1,5 MB e 500 registros por arquivo."}</small></label>
      <label className="import-control"><span>Plataforma padrão</span><select value={defaultPlatform} onChange={e=>setDefaultPlatform(e.target.value)}>{["Workana","99Freelas","Upwork","Fiverr","Direto","Outro"].map(item=><option key={item}>{item}</option>)}</select><small>Usada quando a coluna plataforma não existir.</small></label>
      <div className="import-control import-action"><span>Etapa de validação</span><button className="btn btn-primary" onClick={()=>void generatePreview()} disabled={!file||busy!==null}>{busy==="preview"?"Validando arquivo…":"Gerar prévia"} <ArrowRight size={15}/></button></div>
    </div>
    {error&&<div className="import-feedback error" role="alert">{error}</div>}
    {message&&<div className="import-feedback success" role="status"><Check size={15}/>{message}</div>}
    {preview&&<div className="import-preview" data-testid="import-preview">
      <div className="import-preview-head"><div><div className="eyebrow">PRÉVIA · {preview.fileName}</div><strong>Revise antes de importar</strong></div><button className="source-detail-trigger" onClick={()=>setPreview(null)}>Cancelar prévia</button></div>
      <div className="import-summary">
        <div><strong>{preview.totalRows}</strong><span>Total</span></div>
        <div className="ready"><strong>{preview.validRows}</strong><span>Prontas</span></div>
        <div className="duplicate"><strong>{preview.duplicateRows}</strong><span>Duplicadas</span></div>
        <div className="invalid"><strong>{preview.invalidRows}</strong><span>Inválidas</span></div>
      </div>
      <div className="import-table-wrap"><table className="import-table"><thead><tr><th>LINHA</th><th>OPORTUNIDADE</th><th>PLATAFORMA</th><th>RESULTADO</th><th>DETALHE</th></tr></thead><tbody>
        {preview.preview.map(row=><tr key={row.rowNumber}><td>{row.rowNumber}</td><td>{row.data?.title||"—"}</td><td>{row.data?.platform||"—"}</td><td><Badge tone={row.state==="READY"?"green":row.state==="DUPLICATE"?"gold":"neutral"}>{row.state==="READY"?"Pronta":row.state==="DUPLICATE"?"Duplicada":"Inválida"}</Badge></td><td>{row.reason||"Será importada"}</td></tr>)}
      </tbody></table></div>
      {preview.totalRows>preview.preview.length&&<p className="muted tiny">Exibindo as primeiras {preview.preview.length} linhas. O resumo considera todas as {preview.totalRows} linhas.</p>}
      <div className="import-confirm"><span className="muted tiny">Somente registros válidos e não duplicados serão gravados.</span><button className="btn btn-primary" onClick={()=>void confirmImport()} disabled={busy!==null||preview.validRows===0}>{busy==="commit"?"Importando…":"Confirmar importação"} <Check size={15}/></button></div>
    </div>}
    <div className="import-history"><div className="import-history-head"><div><div className="eyebrow">HISTÓRICO</div><strong>Importações recentes</strong></div><button className="source-detail-trigger" onClick={()=>void refreshHistory()}>Atualizar <ArrowUpRight size={13}/></button></div>
      {history.length===0?<p className="muted tiny">Nenhum arquivo importado ainda.</p>:history.slice(0,6).map(item=><div className="import-history-row" key={item.id}><span className="import-history-file"><FileText size={15}/>{item.fileName}</span><span className="muted tiny">{item.importedRows} importadas / {item.totalRows} linhas</span><Badge tone={item.status==="COMMITTED"?"green":"neutral"}>{item.status==="COMMITTED"?"Concluída":item.status}</Badge></div>)}
    </div>
    <p className="import-security-note"><ShieldCheck size={14}/> Arquivos são processados pelo backend. A prévia expira em 24 horas; URLs são apenas armazenadas, nunca acessadas pelo importador.</p>
  </section>;
}

function Integrations({navigate}:{navigate:(v:View)=>void}){
  const [filter,setFilter]=useState<"all"|"direct"|"api"|"browser">("all");
  const [expanded,setExpanded]=useState<string|null>(null);
  const [showPolicy,setShowPolicy]=useState(false);
  const sources=[
    {id:"manual",title:"Cadastro manual",category:"direct",channel:"Workspace",status:"Disponível",tone:"green",icon:"manual",summary:"Registre oportunidades que você encontrou e quer avaliar.",detail:"Use Oportunidades → Adicionar. Os campos informados entram no seu Workspace; a análise e a proposta são etapas posteriores."},
    {id:"csv",title:"Importação CSV / JSON",category:"direct",channel:"Arquivo estruturado",status:"Ativo",tone:"green",icon:"file",summary:"Importe listas CSV/JSON com prévia, validação e deduplicação no backend.",detail:"Envie um arquivo na área Importar oportunidades. O backend normaliza os campos, identifica duplicidades e grava apenas registros válidos após sua confirmação."},
    {id:"workana",title:"Workana",category:"direct",channel:"Entrada manual",status:"Manual",tone:"gold",icon:"workana",summary:"Cadastre manualmente oportunidades encontradas na plataforma.",detail:"A Workana proíbe scripts e processos automatizados para mineração, rastreamento e extração. Use cadastro manual ou arquivo obtido legitimamente. Não conecte cookies de sessão nem automatize leitura da conta."},
    {id:"99freelas",title:"99Freelas",category:"direct",channel:"Entrada manual",status:"Manual",tone:"gold",icon:"99freelas",summary:"Mantenha oportunidades encontradas no 99Freelas dentro do mesmo pipeline.",detail:"Os termos consultados não estabelecem permissão clara para monitoramento automatizado com cookies. Mantenha a entrada manual ou por arquivo legítimo até obter autorização escrita."},
    {id:"upwork",title:"Upwork API",category:"api",channel:"API oficial",status:"Aguardando aprovação",tone:"neutral",icon:"api",summary:"Integração futura condicionada à aprovação do aplicativo e aos escopos concedidos.",detail:"A Upwork admite integrações oficiais sob Tools/API Terms, mas proíbe cookies de sessão em scripts, coleta via interface e monitoramento contínuo do catálogo. O acesso futuro deve ser aprovado, OAuth e limitado às tarefas/escopos concedidos."},
    {id:"fiverr",title:"Fiverr API",category:"api",channel:"API oficial",status:"Aguardando aprovação",tone:"neutral",icon:"api",summary:"Conector futuro para operações e dados explicitamente permitidos pela API.",detail:"Acesso automatizado só é permitido por conexões expressamente autorizadas pela Fiverr. Isso não cria uma exceção para scraping genérico ou cookies de sessão."},
    {id:"playwright",title:"Playwright autorizado",category:"browser",channel:"Automação de navegador",status:"Bloqueado por padrão",tone:"neutral",icon:"browser",summary:"Playwright será usado primeiro para testar o próprio Kadu Freelancer OS.",detail:"Playwright testa o próprio Kadu OS. Não será usado para ler páginas autenticadas ou reutilizar cookies de marketplaces, salvo autorização expressa que cubra exatamente esse método e escopo."}
  ] as const;
  const accountLoginUrls:Record<string,string>={
    workana:"https://www.workana.com/pt/login",
    "99freelas":"https://www.99freelas.com.br/login",
    upwork:"https://www.upwork.com/ab/account-security/login",
    fiverr:"https://www.fiverr.com/login"
  };
  const visibleSources=filter==="all"?sources:sources.filter(source=>source.category===filter);
  const iconFor=(icon:string)=>{
    if(icon==="file")return <FileText size={19}/>;
    if(icon==="api")return <Link2 size={19}/>;
    if(icon==="browser")return <ShieldCheck size={19}/>;
    if(icon==="workana")return <Mark name="Workana"/>;
    if(icon==="99freelas")return <Mark name="99Freelas"/>;
    return <Target size={19}/>;
  };
  return <>
    <Header kicker="INGESTÃO / ORIGENS" title="Central de Fontes" desc="Controle como as oportunidades entram no Workspace e quais integrações podem operar." action={<Btn outline onClick={()=>setShowPolicy(v=>!v)}><ShieldCheck size={15}/> Regras de entrada</Btn>}/>
    <div className="source-overview" data-testid="source-center">
      <article className="source-overview-card"><span className="eyebrow">DISPONÍVEL AGORA</span><strong>Cadastro manual</strong><p>Entrada direta no Workspace.</p><Badge tone="green">Ativo</Badge></article>
      <article className="source-overview-card"><span className="eyebrow">IMPORTAÇÃO FUNCIONAL</span><strong>CSV / JSON</strong><p>Prévia, validação e deduplicação.</p><Badge tone="green">Ativo</Badge></article>
      <article className="source-overview-card"><span className="eyebrow">INTEGRAÇÕES API</span><strong>2 conectores pendentes</strong><p>Dependem de acesso oficial e escopos.</p><Badge tone="neutral">Não conectados</Badge></article>
      <article className="source-overview-card"><span className="eyebrow">PLAYWRIGHT EXTERNO</span><strong>Bloqueado por padrão</strong><p>Somente com autorização documentada.</p><Badge tone="neutral">Desabilitado</Badge></article>
    </div>
    <ImportTool/>\n    {showPolicy&&<section className="source-policy" role="status"><div className="source-policy-icon"><ShieldCheck size={19}/></div><div><strong>Política de coleta do Kadu Freelancer OS</strong><p>O sistema não recebe cookies, senhas ou tokens de sessão copiados do navegador. Cookies de sessão dão acesso à sua conta. Workana e Fiverr restringem scraping; Upwork proíbe uso de cookies em scripts e monitoramento contínuo do catálogo. APIs só entram após aprovação e escopos documentados. O Playwright testa o próprio Workspace.</p></div><button className="icon-btn" aria-label="Fechar regras" onClick={()=>setShowPolicy(false)}><X size={16}/></button></section>}
    <div className="source-section-head"><div><div className="eyebrow">CATÁLOGO DE ENTRADAS</div><h2>Fontes cadastradas</h2><p>Estados atuais e método de entrada previsto para cada origem.</p></div><span className="source-count">{visibleSources.length} fontes</span></div>
    <div className="source-filters" role="group" aria-label="Filtrar fontes">
      {([{id:"all",label:"Todas"},{id:"direct",label:"Manual e arquivos"},{id:"api",label:"APIs oficiais"},{id:"browser",label:"Navegador"}] as const).map(option=><button key={option.id} type="button" className={"source-filter "+(filter===option.id?"active":"")} aria-pressed={filter===option.id} onClick={()=>setFilter(option.id)}>{option.label}</button>)}
    </div>
    <div className="source-grid">
      {visibleSources.map(source=><article className="panel source-card" key={source.id}>
        <div className="source-card-head"><span className={"source-glyph "+source.category}>{iconFor(source.icon)}</span><Badge tone={source.tone}>{source.status}</Badge></div>
        <div className="source-channel">{source.channel}</div>
        <h3>{source.title}</h3>
        <p className="source-summary">{source.summary}</p>
        {expanded===source.id&&<div className="source-detail" role="status">{source.detail}</div>}
        <div className="source-card-footer">
          <div className="source-card-actions">
            {source.id==="manual"?<button type="button" className="text-link" onClick={()=>navigate("opportunities")}>Abrir oportunidades <ArrowRight size={14}/></button>:<button type="button" className="source-detail-trigger" aria-expanded={expanded===source.id} onClick={()=>setExpanded(v=>v===source.id?null:source.id)}>{expanded===source.id?"Ocultar detalhes":"Ver detalhes"} <ChevronDown size={14}/></button>}
            {accountLoginUrls[source.id]&&<a className="text-link" href={accountLoginUrls[source.id]} target="_blank" rel="noreferrer">Entrar na conta <ArrowUpRight size={14}/></a>}
          </div>
          <span className="source-id">{source.id.toUpperCase()}</span>
        </div>
      </article>)}
    </div>
    <section className="source-howto">
      <div className="source-howto-heading"><div className="eyebrow gold-text">FLUXO OPERACIONAL</div><h2>Como uma oportunidade chega até você</h2><p>Uma sequência única, independentemente da origem.</p></div>
      <div className="source-process">
        <div className="source-process-step"><span>01</span><strong>Capturar</strong><p>Cadastro manual ou fonte habilitada.</p></div>
        <ArrowRight size={16}/>
        <div className="source-process-step"><span>02</span><strong>Validar</strong><p>Normalizar dados e identificar duplicidades.</p></div>
        <ArrowRight size={16}/>
        <div className="source-process-step"><span>03</span><strong>Avaliar</strong><p>Match Engine compara com seu perfil.</p></div>
        <ArrowRight size={16}/>
        <div className="source-process-step"><span>04</span><strong>Preparar</strong><p>Hermes cria um rascunho para sua revisão.</p></div>
      </div>
      <div className="source-human-review"><ShieldCheck size={16}/><span>Você revisa a oportunidade e aprova a proposta. O envio para o marketplace continua manual.</span></div>
    </section>
    <div className="source-footer-note"><LockKeyhole size={14}/><span>Importação CSV/JSON está habilitada. Não cole cookies de sessão. Fontes externas usam captura manual, arquivos legítimos ou conectores oficiais autorizados.</span></div>
  </>;
}
function Settings(){const [currentPassword,setCurrentPassword]=useState(""),[newPassword,setNewPassword]=useState(""),[confirmPassword,setConfirmPassword]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);const changePassword=async(e:React.FormEvent)=>{e.preventDefault();setNotice("");if(newPassword!==confirmPassword){setNotice("As novas senhas não coincidem.");return;}if(newPassword.length<14){setNotice("Use pelo menos 14 caracteres.");return;}setBusy(true);try{const r=await fetch("/api/auth/change-password",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({currentPassword,newPassword})});const data=await r.json().catch(()=>({}));if(!r.ok)throw new Error(data.error||"Não foi possível alterar a senha.");setNotice("Senha alterada. Faça login novamente.");window.setTimeout(()=>window.location.replace("/login"),1200);}catch(e){setNotice(e instanceof Error?e.message:"Falha ao alterar senha.");}finally{setBusy(false);}};return <><Header kicker="SISTEMA / PREFERÊNCIAS" title="Configurações" desc="Preferências e controles da conta proprietária."/><section className="panel settings-list">{[["Moeda padrão","BRL · Real brasileiro"],["Idioma da interface","Português (Brasil)"],["Banco de dados","PostgreSQL · persistência ativa"],["Notificações","Somente no dashboard"],["Privacidade","Single-user · sem cadastro público"],["Sessão","Cookie HttpOnly + Secure + SameSite=Strict"]].map(([a,b])=><div className="detail-row" key={a}><span>{a}</span><strong>{b}</strong></div>)}</section><section className="panel settings-security"><div><div className="eyebrow gold-text">SEGURANÇA DA CONTA</div><h2>Alterar senha</h2><p className="muted">A senha é armazenada como hash Argon2id. A troca encerra as sessões existentes.</p><form className="security-form" onSubmit={changePassword}><label>Senha atual<input type="password" autoComplete="current-password" value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)} required/></label><label>Nova senha (mínimo 14 caracteres)<input type="password" autoComplete="new-password" minLength={14} value={newPassword} onChange={e=>setNewPassword(e.target.value)} required/></label><label>Confirmar nova senha<input type="password" autoComplete="new-password" minLength={14} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} required/></label><Btn disabled={busy}>{busy?"Salvando…":"Atualizar senha"}</Btn></form>{notice&&<div className="notice">{notice}</div>}</div></section></>}

function Modal({close,save}:{close:()=>void;save:(v:any)=>void}){const [title,setTitle]=useState(""),[platform,setPlatform]=useState("Workana"),[company,setCompany]=useState(""),[budget,setBudget]=useState(""),[url,setUrl]=useState(""),[description,setDescription]=useState(""),[skills,setSkills]=useState("");return <div className="modal-backdrop" onMouseDown={close}><div className="modal opportunity-capture-modal" onMouseDown={e=>e.stopPropagation()}><div className="modal-head"><div><div className="eyebrow gold-text">CAPTURA MANUAL</div><h2>Nova oportunidade</h2></div><button className="icon-btn" aria-label="Fechar" onClick={close}><X size={18}/></button></div><label>Título do projeto<input autoFocus value={title} onChange={e=>setTitle(e.target.value)} placeholder="Ex.: Dashboard financeiro com React"/></label><div className="capture-grid"><label>Plataforma<select value={platform} onChange={e=>setPlatform(e.target.value)}>{["Workana","99Freelas","Upwork","Fiverr"].map(x=><option key={x}>{x}</option>)}</select></label><label>Cliente / empresa<input value={company} onChange={e=>setCompany(e.target.value)} placeholder="Nome do cliente, se informado"/></label><label>Orçamento informado<input value={budget} onChange={e=>setBudget(e.target.value)} placeholder="Ex.: R$ 1.000–1.500"/></label><label>URL da oportunidade<input value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://..."/></label></div><label>Descrição e requisitos<textarea rows={5} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Cole aqui o escopo do projeto e os requisitos que você consultou na plataforma."/></label><label>Competências exigidas<input value={skills} onChange={e=>setSkills(e.target.value)} placeholder="Node.js, React, PostgreSQL (separadas por vírgula)"/></label><div className="modal-actions"><Btn outline onClick={close}>Cancelar</Btn><Btn disabled={!title.trim()} onClick={()=>save({title,platform,company:company.trim()||"Não informado",budget:budget||"A definir",url,description,skills:skills.split(/[;,]/).map(x=>x.trim()).filter(Boolean)})}>Salvar oportunidade <ArrowRight size={15}/></Btn></div><p className="muted tiny">Use apenas informações que você pode legitimamente registrar. A oportunidade será salva no banco do Workspace.</p></div></div>}
function NotificationsPanel({close}:{close:()=>void}){
 const [rows,setRows]=useState<any[]>([]);
 const [loading,setLoading]=useState(true);
 const [notice,setNotice]=useState("");
 const load=async()=>{
   setLoading(true);setNotice("");
   try{
     const response=await fetch("/api/notifications",{credentials:"same-origin"});
     const data=await response.json().catch(()=>[]);
     if(!response.ok)throw new Error(data.error||"Não foi possível carregar as notificações.");
     setRows(Array.isArray(data)?data:[]);
   }catch(error){setNotice(error instanceof Error?error.message:"Falha ao carregar notificações.");}
   finally{setLoading(false);}
 };
 useEffect(()=>{void load();},[]);
 return <section className="panel notifications-panel" aria-label="Notificações"><div className="notifications-head"><div><div className="eyebrow">WORKSPACE</div><h2>Notificações</h2></div><div className="notifications-actions"><button className="text-link" onClick={()=>void load()}>Atualizar</button><button className="icon-btn" aria-label="Fechar notificações" onClick={close}><X size={16}/></button></div></div>{loading?<p className="muted">Carregando notificações…</p>:notice?<p className="notice" role="status">{notice}</p>:rows.length===0?<p className="muted">Nenhuma notificação registrada.</p>:<div className="notifications-list">{rows.map(row=><article className={"notification-row "+(!row.readAt?"unread":"")} key={row.id}><div className="notification-row-icon"><Bell size={15}/></div><div><strong>{row.title}</strong><p>{row.body}</p><time>{row.createdAt?new Date(row.createdAt).toLocaleString("pt-BR"):""}</time></div></article>)}</div>}</section>;
}
function WorkspaceApp(){const [view,setView]=useState<View>("dashboard"),[items,setItems]=useState<Opportunity[]>([]),[query,setQuery]=useState(""),[modal,setModal]=useState(false),[mobile,setMobile]=useState(false),[toast,setToast]=useState(""),[authLoading,setAuthLoading]=useState(true),[authError,setAuthError]=useState(""),[ownerEmail,setOwnerEmail]=useState(""),[stats,setStats]=useState<DashboardStats>({activeOpportunities:0,proposals:0,won:0,unreadNotifications:0,prospects:0});const navigate=(v:View)=>{setView(v);setMobile(false)};useEffect(()=>{let alive=true;const load=async()=>{try{const auth=await fetch("/api/auth/me",{credentials:"same-origin"});if(auth.status===401){window.location.replace("/login");return;}if(!auth.ok)throw new Error("Não foi possível validar sua sessão.");const authData=await auth.json();if(!alive)return;setOwnerEmail(authData.user.email);const [opps,dash]=await Promise.all([fetch("/api/opportunities",{credentials:"same-origin"}),fetch("/api/dashboard",{credentials:"same-origin"})]);if(!opps.ok||!dash.ok)throw new Error("Falha ao carregar os dados do Workspace.");const rows=await opps.json();const metrics=await dash.json();if(!alive)return;setItems(rows.map((row:any)=>({...row,fit:row.fit??null,skills:row.skills||[],posted:row.posted||"agora"})));setStats(metrics);}catch(error){if(alive)setAuthError(error instanceof Error?error.message:"Falha de comunicação com o servidor.");}finally{if(alive)setAuthLoading(false);}};void load();return()=>{alive=false;}},[]);const save=async(v:any)=>{try{const response=await fetch("/api/opportunities",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({title:v.title,platform:v.platform,budget:v.budget,url:v.url,company:v.company||"Cadastro manual",description:v.description||null,skills:Array.isArray(v.skills)?v.skills:[]})});const payload=await response.json().catch(()=>({}));if(!response.ok)throw new Error(payload.error||"Não foi possível salvar.");setItems(x=>[{...payload,fit:payload.fit??null,skills:payload.skills||[],posted:payload.posted||"agora"},...x]);setStats(s=>({...s,activeOpportunities:s.activeOpportunities+1}));setModal(false);setView("opportunities");setToast("Oportunidade salva no banco de dados");window.setTimeout(()=>setToast(""),2800);}catch(error){setToast(error instanceof Error?error.message:"Erro ao salvar");window.setTimeout(()=>setToast(""),3200);}};const analyzeOpportunity=async(id:string|number)=>{try{const response=await fetch("/api/opportunities/"+encodeURIComponent(String(id))+"/analyze",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:"{}"});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"Não foi possível calcular a aderência.");setItems(current=>current.map(item=>item.id===id?{...item,fit:data.fit}:item));const matched=Array.isArray(data.matchedSkills)?data.matchedSkills.join(", "):"";setToast("Match score: "+data.fit+"%"+(matched?". Competências: "+matched:""));window.setTimeout(()=>setToast(""),4500);}catch(error){setToast(error instanceof Error?error.message:"Falha ao analisar oportunidade.");window.setTimeout(()=>setToast(""),3500);}};const logout=async()=>{try{await fetch("/api/auth/logout",{method:"POST",credentials:"same-origin"});}finally{window.location.replace("/login");}};const updateStatus=async(id:string|number,status:string)=>{try{const r=await fetch("/api/opportunities/"+id,{method:"PATCH",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({status})});const data=await r.json();if(!r.ok)throw new Error(data.error||"Falha ao atualizar.");const previous=items.find(item=>item.id===id);setItems(x=>x.map(item=>item.id===id?{...item,...data}:item));const wasActive=Boolean(previous&&!["Ganho","Perdido"].includes(previous.status));const isActive=!["Ganho","Perdido"].includes(status);setStats(s=>({...s,activeOpportunities:s.activeOpportunities+Number(isActive)-Number(wasActive)}));}catch(e){setToast(e instanceof Error?e.message:"Erro ao atualizar pipeline");window.setTimeout(()=>setToast(""),3000);}};const count=useMemo(()=>items.length,[items]);if(authLoading)return <main className="auth-loading"><span className="login-lock"><LockKeyhole size={20}/></span><strong>Validando acesso ao Workspace…</strong></main>;if(authError)return <main className="auth-loading"><strong>Workspace indisponível</strong><p>{authError}</p><button className="btn btn-outline" onClick={()=>window.location.reload()}>Tentar novamente</button></main>;return <div className="app-shell"><aside className={"sidebar "+(mobile?"mobile-open":"")}><div className="sidebar-top"><ShellBrand/><button className="icon-btn mobile-close" onClick={()=>setMobile(false)}><X size={18}/></button></div><div className="workspace-switch"><div className="workspace-glyph"><img src={KADU_DEV_SYMBOL_URL} alt="" aria-hidden="true" width={380} height={439}/></div><div><strong>KaduDev CRM</strong><span>Workspace comercial</span></div><ChevronDown size={15}/></div>{nav.map(g=><div className="nav-group" key={g.group}><div className="nav-label">{g.group}</div>{g.items.map(([id,label,Icon])=><button key={id} className={"nav-item "+(view===id?"active":"")} onClick={()=>navigate(id as View)}><Icon size={17}/><span>{label}</span>{id==="opportunities"&&<small>{items.length}</small>}{id==="proposals"&&<small>{stats.proposals}</small>}</button>)}</div>)}<div className="sidebar-bottom"><div className="ai-status"><span className="ai-orb"><Sparkles size={15}/></span><div><strong>Ferramentas do Hermes</strong><span>MCP protegido por token</span></div><span className="status-dot"/></div><button className={"nav-item "+(view==="settings"?"active":"")} onClick={()=>navigate("settings")}><Settings2 size={17}/><span>Configurações</span></button><div className="user-mini"><div className="avatar">KR</div><div><strong>Kadu Ribeiro</strong><span>{ownerEmail||"Workspace pessoal"}</span></div></div></div></aside>{mobile&&<div className="mobile-scrim" onClick={()=>setMobile(false)}/>}<main className="main-area"><header className="topbar"><div className="top-left"><button className="icon-btn mobile-menu" onClick={()=>setMobile(true)}><Menu size={19}/></button><span className="breadcrumb">Workspace <span>/</span> {labels[view]}</span></div><div className="top-actions"><label className="global-search"><Search size={15}/><input aria-label="Buscar oportunidades" placeholder="Buscar oportunidades" value={query} onFocus={()=>navigate("opportunities")} onChange={e=>{setQuery(e.target.value);if(view!=="opportunities")navigate("opportunities");}}/><kbd>/</kbd></label><button className="icon-btn notification-btn" aria-label="Notificações" aria-expanded={notificationsOpen} onClick={()=>setNotificationsOpen(v=>!v)}><Bell size={18}/>{stats.unreadNotifications>0&&<i/>}</button><div className="top-divider"/><div className="top-avatar">KR</div><button className="icon-btn" aria-label="Sair do Workspace" title="Sair" onClick={logout}><LogOut size={17}/></button></div></header>{notificationsOpen&&<NotificationsPanel close={()=>setNotificationsOpen(false)}/>}<div className="content-area">{view==="dashboard"&&<Dashboard opportunities={items} navigate={navigate} add={()=>setModal(true)} stats={stats}/ >}{view==="prospects"&&<Prospects/>}{view==="opportunities"&&<Opportunities items={items} onAdd={()=>setModal(true)} onAnalyze={analyzeOpportunity} query={query} setQuery={setQuery}/ >}{view==="proposals"&&<Proposals/>}{view==="pipeline"&&<Pipeline items={items} onStatusChange={updateStatus}/>}{view==="pricing"&&<Pricing/>}{view==="profile"&&<Profile/>}{view==="integrations"&&<Integrations navigate={navigate}/ >}{view==="settings"&&<Settings/>}<footer className="app-footer"><span>© 2026 KADUDEV CRM</span><span><i className="status-dot"/> DADOS PERSISTIDOS · {count} oportunidades</span></footer></div></main>{modal&&<Modal close={()=>setModal(false)} save={save}/ >}{toast&&<div className="toast"><Check size={16}/>{toast}</div>}</div>}
function LoginPreview(){const [email,setEmail]=useState(""),[password,setPassword]=useState(""),[visible,setVisible]=useState(false),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);useEffect(()=>{fetch("/api/auth/setup-status").then(r=>r.json()).then(s=>{if(s.setupRequired)window.location.replace("/setup");}).catch(()=>setNotice("O serviço de autenticação está indisponível. Tente novamente mais tarde."));},[]);const submit=async(e:React.FormEvent)=>{e.preventDefault();setBusy(true);setNotice("");try{const response=await fetch("/api/auth/login",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password})});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"Não foi possível entrar.");window.location.replace("/");}catch(error){setNotice(error instanceof Error?error.message:"Falha no login.");}finally{setBusy(false);}};return <main className="login-screen"><div className="login-shell"><aside className="login-visual"><KaduDevBrand className="login-brand"/><div className="login-visual-copy"><div className="eyebrow gold-text">AMBIENTE PESSOAL</div><h1>Seu trabalho.<br/><em>Seu controle.</em></h1><p>Uma central privada para oportunidades, propostas e decisões de negócio.</p></div><div className="login-visual-footer"><div className="login-line"/><span>PROSPECÇÃO · INTELIGÊNCIA · EXECUÇÃO</span></div><div className="login-orbit orbit-one"/><div className="login-orbit orbit-two"/></aside><section className="login-form-panel"><KaduDevBrand className="login-mobile-brand"/><div className="login-form-wrap"><div className="login-lock"><LockKeyhole size={20}/></div><div className="eyebrow gold-text">ACESSO AO WORKSPACE</div><h2>Bem-vindo de volta.</h2><p className="login-lead">Entre com sua conta autorizada para acessar seu ambiente.</p><form onSubmit={submit}><label htmlFor="login-email">E-mail</label><div className="login-input-wrap"><input id="login-email" type="email" autoComplete="username" placeholder="seu@email.com" value={email} onChange={e=>setEmail(e.target.value)} required/></div><div className="login-password-label"><label htmlFor="login-password">Senha</label><button type="button" className="login-forgot" onClick={()=>setNotice("Para trocar a senha, entre no Workspace e use Configurações → Segurança.")}>Esqueci minha senha</button></div><div className="login-input-wrap"><input id="login-password" type={visible?"text":"password"} autoComplete="current-password" placeholder="Digite sua senha" value={password} onChange={e=>setPassword(e.target.value)} required/><button type="button" aria-label={visible?"Ocultar senha":"Mostrar senha"} onClick={()=>setVisible(v=>!v)}>{visible?<EyeOff size={16}/>:<Eye size={16}/>}</button></div><button type="submit" className="login-submit" disabled={busy}>{busy?"Validando…":"Entrar no Workspace"} <ArrowRight size={16}/></button></form>{notice&&<div className="login-notice" role="status">{notice}</div>}<div className="login-preview-warning"><ShieldCheck size={15}/><span>ACESSO PROTEGIDO · CONTA INDIVIDUAL</span></div><div className="login-footer"><span>© 2026 KADUDEV CRM</span><span>ACESSO RESTRITO · SINGLE USER</span></div></div></section></div></main>}
function SetupAccount(){const [token,setToken]=useState(""),[email,setEmail]=useState(""),[password,setPassword]=useState(""),[confirm,setConfirm]=useState(""),[visible,setVisible]=useState(false),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false),[available,setAvailable]=useState<boolean|null>(null);useEffect(()=>{fetch("/api/auth/setup-status").then(r=>r.json()).then(s=>{setAvailable(Boolean(s.setupRequired));if(!s.setupRequired)window.location.replace("/login");}).catch(()=>setNotice("Não foi possível consultar o serviço de configuração."));},[]);const submit=async(e:React.FormEvent)=>{e.preventDefault();setNotice("");if(password!==confirm){setNotice("As senhas não coincidem.");return;}if(password.length<14){setNotice("Use uma senha com pelo menos 14 caracteres.");return;}setBusy(true);try{const response=await fetch("/api/auth/setup",{method:"POST",headers:{"Content-Type":"application/json","X-Setup-Token":token},body:JSON.stringify({email,password})});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"Não foi possível criar a conta.");window.location.replace("/");}catch(error){setNotice(error instanceof Error?error.message:"Falha ao configurar a conta.");}finally{setBusy(false);}};return <main className="login-screen"><div className="login-shell"><aside className="login-visual"><KaduDevBrand className="login-brand"/><div className="login-visual-copy"><div className="eyebrow gold-text">CONFIGURAÇÃO INICIAL</div><h1>Seu acesso.<br/><em>Sua segurança.</em></h1><p>Crie a conta proprietária do seu Workspace. Não existe cadastro público nem senha padrão.</p></div><div className="login-visual-footer"><div className="login-line"/><span>OWNER ONLY · SINGLE USER</span></div></aside><section className="login-form-panel"><KaduDevBrand className="login-mobile-brand"/><div className="login-form-wrap"><div className="login-lock"><ShieldCheck size={20}/></div><div className="eyebrow gold-text">PRIMEIRO ACESSO</div><h2>Criar conta proprietária.</h2><p className="login-lead">Defina seu e-mail e uma senha forte. O código inicial é fornecido separadamente pelo servidor.</p><form onSubmit={submit}><label htmlFor="setup-token">Código inicial de configuração</label><div className="login-input-wrap"><input id="setup-token" value={token} onChange={e=>setToken(e.target.value)} autoComplete="off" placeholder="Cole o código de configuração" required/></div><label htmlFor="setup-email">Seu e-mail</label><div className="login-input-wrap"><input id="setup-email" type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="seu@email.com" required/></div><label htmlFor="setup-password">Senha (mínimo 14 caracteres)</label><div className="login-input-wrap"><input id="setup-password" type={visible?"text":"password"} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} minLength={14} maxLength={128} required/><button type="button" aria-label={visible?"Ocultar senha":"Mostrar senha"} onClick={()=>setVisible(v=>!v)}>{visible?<EyeOff size={16}/>:<Eye size={16}/>}</button></div><label htmlFor="setup-confirm">Confirmar senha</label><div className="login-input-wrap"><input id="setup-confirm" type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} minLength={14} maxLength={128} required/></div><button type="submit" className="login-submit" disabled={busy||available===false}>{busy?"Configurando…":"Criar conta e acessar"} <ArrowRight size={16}/></button></form>{notice&&<div className="login-notice" role="status">{notice}</div>}<div className="login-preview-warning"><ShieldCheck size={15}/><span>O código é de uso único: após a criação da conta, o endpoint de configuração é bloqueado.</span></div><div className="login-footer"><span>© 2026 KADUDEV CRM</span><span>SEM CADASTRO PÚBLICO</span></div></div></section></div></main>}
export default function App(){const path=window.location.pathname.replace(/\/$/,"");if(path==="/login")return <LoginPreview/>;if(path==="/setup")return <SetupAccount/>;return <WorkspaceApp/>}
