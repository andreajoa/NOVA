// NOVA owner panel page. Plain HTML + JS (no app shell), protected by the panel password.
import { isOwner, panelConfigured } from "@/lib/painel/core"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const CSS = `
:root{--bg:#050505;--card:#0d0d0c;--card2:#131312;--line:#232321;--text:#F5F5F0;--muted:#9a9a92;--dim:#6b6b65;--acc:#D7FF00;--accInk:#0a0a0a;--good:#4ade80;--warn:#fbbf24;--bad:#f87171;--blue:#7dd3fc}
*{box-sizing:border-box}html,body{margin:0;background:var(--bg);color:var(--text);font:14px/1.45 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased}
a{color:var(--acc)}button,input,select{font:inherit;color:inherit}
.wrap{max-width:1280px;margin:0 auto;padding:16px}
header.top{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;padding:8px 0 16px}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;letter-spacing:-.02em;font-size:20px}
.brand i{width:12px;height:12px;border-radius:50%;background:var(--acc);display:inline-block;box-shadow:0 0 18px var(--acc)}
.brand small{font-weight:500;color:var(--muted);font-size:13px;letter-spacing:0}
.controls{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.seg{display:flex;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:3px}
.seg button{background:none;border:0;padding:6px 11px;border-radius:7px;color:var(--muted);cursor:pointer}
.seg button.on{background:var(--acc);color:var(--accInk);font-weight:700}
.btn{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:7px 12px;cursor:pointer;color:var(--text)}
.btn:hover{border-color:#3a3a36}.btn.primary{background:var(--acc);color:var(--accInk);border-color:var(--acc);font-weight:700}
nav.tabs{display:flex;gap:4px;overflow-x:auto;border-bottom:1px solid var(--line);margin-bottom:18px;scrollbar-width:none}
nav.tabs button{background:none;border:0;border-bottom:2px solid transparent;padding:10px 12px;color:var(--muted);cursor:pointer;white-space:nowrap}
nav.tabs button.on{color:var(--text);border-bottom-color:var(--acc);font-weight:600}
.grid{display:grid;gap:12px}.k4{grid-template-columns:repeat(4,minmax(0,1fr))}.k2{grid-template-columns:repeat(2,minmax(0,1fr))}.k3{grid-template-columns:repeat(3,minmax(0,1fr))}
@media(max-width:960px){.k4{grid-template-columns:repeat(2,minmax(0,1fr))}.k3,.k2{grid-template-columns:1fr}}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px;min-width:0}
.card h3{margin:0 0 10px;font-size:13px;font-weight:600;color:var(--muted);text-transform:uppercase;letter-spacing:.06em}
.kpi .v{font-size:28px;font-weight:800;letter-spacing:-.03em;font-variant-numeric:tabular-nums}.kpi .l{color:var(--muted);font-size:13px}.kpi .s{color:var(--dim);font-size:12px;margin-top:2px}
.kpi.acc{background:linear-gradient(160deg,#1a1f00,var(--card) 70%);border-color:#3b4500}.kpi.acc .v{color:var(--acc)}
.live-dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--good);margin-right:6px;animation:p 1.6s infinite}@keyframes p{50%{opacity:.25}}
.alerts{border-color:#5a3b00;background:#1a1200}.alerts li{margin:4px 0;color:#fde7b0}.alerts ul{margin:0;padding-left:18px}
.tbl{overflow-x:auto;border:1px solid var(--line);border-radius:12px}
table{width:100%;border-collapse:collapse;font-size:13px}th,td{padding:8px 10px;text-align:left;border-bottom:1px solid var(--line);white-space:nowrap;vertical-align:top}
th{color:var(--muted);font-weight:600;background:var(--card2);position:sticky;top:0;cursor:pointer;user-select:none}td.num,th.num{text-align:right;font-variant-numeric:tabular-nums}
tr.click{cursor:pointer}tr.click:hover td{background:#141413}tbody tr:last-child td{border-bottom:0}
.pill{display:inline-block;padding:1px 8px;border-radius:999px;font-size:12px;border:1px solid var(--line);color:var(--muted)}
.pill.good{color:var(--good);border-color:#14532d}.pill.warn{color:var(--warn);border-color:#5a3b00}.pill.bad{color:var(--bad);border-color:#5b1d1d}.pill.acc{color:var(--acc);border-color:#3b4500}
.muted{color:var(--muted)}.dim{color:var(--dim)}.small{font-size:12px}.mt{margin-top:12px}.row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.bars .b{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;margin:6px 0}
.bars .t{position:relative;padding:4px 8px;border-radius:6px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.bars .t span{position:relative;z-index:1}.bars .t:before{content:"";position:absolute;inset:0;width:var(--w);background:#1e2400;border-right:2px solid var(--acc);border-radius:6px}
.funnel .st{display:grid;grid-template-columns:150px minmax(0,1fr) 70px;gap:10px;align-items:center;margin:8px 0}
.funnel .bar{height:26px;background:var(--acc);border-radius:6px;min-width:3px}.funnel .pct{color:var(--muted);text-align:right}
@media(max-width:600px){.funnel .st{grid-template-columns:100px minmax(0,1fr) 54px}}
.feed{max-height:520px;overflow:auto}.feed .e{display:grid;grid-template-columns:64px minmax(0,1fr);gap:8px;padding:7px 0;border-bottom:1px solid var(--line)}
.feed .e:last-child{border-bottom:0}.feed .w{color:var(--dim);font-size:12px;font-variant-numeric:tabular-nums}
input.search{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:7px 11px;min-width:220px;max-width:100%}
svg text{fill:var(--muted);font-size:11px}
.modal{position:fixed;inset:0;background:rgba(0,0,0,.7);display:none;align-items:flex-start;justify-content:center;padding:24px 16px;overflow:auto;z-index:20}
.modal.on{display:flex}.modal .box{background:var(--card);border:1px solid var(--line);border-radius:16px;max-width:820px;width:100%;padding:18px}
.login{min-height:100vh;display:grid;place-items:center;padding:16px}.login form{width:100%;max-width:360px;background:var(--card);border:1px solid var(--line);border-radius:18px;padding:26px}
.login input{width:100%;background:#000;border:1px solid var(--line);border-radius:10px;padding:12px;margin:14px 0 10px}
.err{color:var(--bad);min-height:20px}.empty{padding:26px;text-align:center;color:var(--dim)}
.legend{display:flex;gap:14px;flex-wrap:wrap;font-size:12px;color:var(--muted)}.legend i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:5px;vertical-align:-1px}
`

const LOGIN = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>NOVA · Painel do dono</title><style>${CSS}</style></head>
<body><div class="login"><form id="f"><div class="brand"><i></i>NOVA <small>painel do dono</small></div>
<p class="muted small" style="margin:10px 0 0">Quem visitou, de onde veio, quem se cadastrou e quem pagou.</p>
<input id="p" type="password" autocomplete="current-password" placeholder="Senha" autofocus required>
<div class="err" id="e"></div><button class="btn primary" style="width:100%;padding:11px">Entrar</button></form></div>
<script>
document.getElementById('f').onsubmit=async function(ev){ev.preventDefault();var e=document.getElementById('e');e.textContent='';
var r=await fetch('/api/painel/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({password:document.getElementById('p').value})});
if(r.ok){location.reload();return}var j={};try{j=await r.json()}catch(x){}e.textContent=j.error||'Não foi possível entrar.'};
</script></body></html>`

const NOT_SET = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>NOVA · Painel</title><style>${CSS}</style></head><body><div class="login"><div class="card">Painel sem senha configurada (NOVA_PAINEL_SENHA_HASH).</div></div></body></html>`

const APP_JS = String.raw`
var S={days:30,tab:'geral',data:null,sort:{}};
var $=function(s){return document.querySelector(s)};
function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
var nf=new Intl.NumberFormat('pt-BR');function n(v){return nf.format(Math.round(Number(v)||0))}
function money(v,cur){return (cur&&cur!=='USD'?cur+' ':'US$ ')+Number(v||0).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})}
var regionNames;try{regionNames=new Intl.DisplayNames(['pt-BR'],{type:'region'})}catch(e){}
function flag(c){if(!c||c.length!==2)return '';return String.fromCodePoint.apply(null,c.toUpperCase().split('').map(function(x){return 127397+x.charCodeAt(0)}))}
function country(c){if(!c)return 'Desconhecido';var nm=c;try{nm=regionNames.of(c)}catch(e){}return flag(c)+' '+nm}
function place(o){var p=[o.city,o.region].filter(Boolean).join(' / ');return (p?esc(p)+' · ':'')+(o.country?esc(country(o.country)):'<span class="dim">sem local</span>')}
function dt(ms){if(!ms)return '—';var d=new Date(Number(ms));return d.toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'})}
function ago(ms){var s=Math.round((Date.now()-Number(ms))/1000);if(s<60)return s+'s';if(s<3600)return Math.floor(s/60)+'min';if(s<86400)return Math.floor(s/3600)+'h';return Math.floor(s/86400)+'d'}
function dur(s){s=Math.round(Number(s)||0);if(s<60)return s+'s';var m=Math.floor(s/60);if(m<60)return m+'min '+(s%60)+'s';return Math.floor(m/60)+'h '+(m%60)+'min'}
function pct(a,b){return b?Math.round(a/b*1000)/10+'%':'—'}
var PLAN={basic:'Basic',plus:'Plus',ultra:'Ultra',business:'Business',ad_starter:'Ad Starter',ad_growth:'Ad Growth',ad_scale:'Ad Scale',trial:'Grátis (trial)',admin:'Admin',free:'Grátis'};
function plan(p){return PLAN[p]||p||'—'}
var SUB={active:['ativa','good'],past_due:['pagamento atrasado','warn'],canceled:['cancelada','bad'],unpaid:['não paga','bad'],trialing:['em teste','acc'],incomplete:['incompleta','warn'],incomplete_expired:['expirou','bad'],paused:['pausada','warn']};
function subPill(s){if(!s)return '<span class="dim">—</span>';var m=SUB[s]||[s,''];return '<span class="pill '+m[1]+'">'+esc(m[0])+'</span>'}

async function load(fresh){
  $('#upd').textContent='atualizando…';
  var r=await fetch('/api/painel/data?days='+S.days+(fresh?'&fresh=1':''),{cache:'no-store'});
  if(r.status===401){location.reload();return}
  S.data=await r.json();render();
  $('#upd').textContent='atualizado '+new Date(S.data.generatedAt).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
}
function kpi(label,value,sub,cls){return '<div class="card kpi '+(cls||'')+'"><div class="l">'+label+'</div><div class="v">'+value+'</div>'+(sub?'<div class="s">'+sub+'</div>':'')+'</div>'}
function bars(list,key,label,fmt){if(!list||!list.length)return '<div class="empty">Ainda sem dados neste período.</div>';var max=Math.max.apply(null,list.map(function(x){return Number(x[key])||0}))||1;
  return '<div class="bars">'+list.map(function(x){var w=Math.max(2,Math.round((Number(x[key])||0)/max*100));return '<div class="b"><div class="t" style="--w:'+w+'%"><span>'+label(x)+'</span></div><div class="num">'+(fmt?fmt(x):n(x[key]))+'</div></div>'}).join('')+'</div>'}
function table(id,cols,rows,opts){opts=opts||{};if(!rows.length)return '<div class="tbl"><div class="empty">'+(opts.empty||'Nada aqui neste período.')+'</div></div>';
  var st=S.sort[id];if(st){var c=cols[st.i];rows=rows.slice().sort(function(a,b){var x=c.sort?c.sort(a):a[c.k],y=c.sort?c.sort(b):b[c.k];x=x==null?'':x;y=y==null?'':y;return (x>y?1:x<y?-1:0)*st.d})}
  return '<div class="tbl"><table><thead><tr>'+cols.map(function(c,i){return '<th class="'+(c.num?'num':'')+'" data-t="'+id+'" data-i="'+i+'">'+c.h+(st&&st.i===i?(st.d>0?' ▲':' ▼'):'')+'</th>'}).join('')+'</tr></thead><tbody>'+
  rows.map(function(r){return '<tr'+(opts.click?' class="click" data-j="'+esc(opts.click(r))+'"':'')+'>'+cols.map(function(c){return '<td class="'+(c.num?'num':'')+'">'+(c.f?c.f(r):esc(r[c.k]))+'</td>'}).join('')+'</tr>'}).join('')+'</tbody></table></div>'}

function chart(daily){if(!daily.length)return '<div class="empty">Ainda sem visitas registradas neste período. O contador começou a funcionar agora; as visitas aparecem aqui em tempo real.</div>';
  var W=Math.max(600,daily.length*26),H=220,P=28,maxV=Math.max(1,Math.max.apply(null,daily.map(function(d){return d.visitors}))),maxS=Math.max(1,Math.max.apply(null,daily.map(function(d){return Math.max(d.signups,d.payments)})));
  var bw=(W-P*2)/daily.length,svg='<svg viewBox="0 0 '+W+' '+H+'" width="100%" height="'+H+'" preserveAspectRatio="none" role="img" aria-label="Visitantes, cadastros e pagamentos por dia">';
  for(var g=0;g<=4;g++){var y=P+(H-P*2)*g/4;svg+='<line x1="'+P+'" x2="'+(W-P)+'" y1="'+y+'" y2="'+y+'" stroke="#1c1c1a"/>'}
  daily.forEach(function(d,i){var h=(H-P*2)*d.visitors/maxV,x=P+i*bw;svg+='<rect x="'+(x+bw*.15)+'" y="'+(H-P-h)+'" width="'+(bw*.7)+'" height="'+h+'" rx="3" fill="#D7FF00" opacity=".85"><title>'+d.day+': '+d.visitors+' visitantes, '+d.pageviews+' páginas, '+d.signups+' cadastros, '+d.payments+' pagamentos</title></rect>';
    if(d.signups){var ys=H-P-(H-P*2)*d.signups/maxS;svg+='<circle cx="'+(x+bw/2)+'" cy="'+ys+'" r="4" fill="#7dd3fc"><title>'+d.signups+' cadastros</title></circle>'}
    if(d.payments){var yp=H-P-(H-P*2)*d.payments/maxS;svg+='<circle cx="'+(x+bw/2)+'" cy="'+yp+'" r="5" fill="#4ade80"><title>'+d.payments+' pagamentos</title></circle>'}
    if(daily.length<=31||i%Math.ceil(daily.length/20)===0)svg+='<text x="'+(x+bw/2)+'" y="'+(H-8)+'" text-anchor="middle">'+d.day.slice(8)+'/'+d.day.slice(5,7)+'</text>'});
  return '<div style="overflow-x:auto">'+svg+'</svg></div><div class="legend mt"><span><i style="background:#D7FF00"></i>Visitantes</span><span><i style="background:#7dd3fc;border-radius:50%"></i>Cadastros</span><span><i style="background:#4ade80;border-radius:50%"></i>Pagamentos</span></div>'}

function feed(list){if(!list.length)return '<div class="empty">Sem atividade ainda.</div>';return '<div class="feed">'+list.map(function(e){
  var who=e.email?'<b>'+esc(e.email)+'</b>':'Visitante';var what=e.ev==='click'?'clicou em <b>'+esc(e.label)+'</b> em '+esc(e.path):'abriu <b>'+esc(e.path)+'</b>';
  return '<div class="e click" data-j="'+esc(e.uid||e.vid)+'"><div class="w">'+ago(e.ts)+'</div><div>'+who+' '+what+'<div class="small dim">'+place(e)+' · '+esc(e.dev||'')+' · '+esc(e.br||'')+(e.src?' · veio de '+esc(e.src):'')+'</div></div></div>'}).join('')+'</div>'}

var R={};
R.geral=function(d){var k=d.kpis,a=d.alerts.length?'<div class="card alerts mt" style="margin:0 0 12px"><h3>⚠️ Precisa de atenção</h3><ul>'+d.alerts.map(function(x){return '<li>'+esc(x)+'</li>'}).join('')+'</ul></div>':'';
  var er=d.errors.length?'<div class="card mt" style="margin:0 0 12px;border-color:#5b1d1d"><h3>Fonte com erro</h3>'+d.errors.map(function(x){return '<div class="small">'+esc(x)+'</div>'}).join('')+'</div>':'';
  var preview=d.preview||{};
  var f=[['Visitantes',k.visitors],['Cadastros',k.signups],['Abriram o checkout',k.checkoutsStarted],['Pagaram',k.checkoutsPaid]],fm=Math.max(1,f[0][1],f[1][1]);
  return a+er+'<div class="grid k4">'+kpi('<span class="live-dot"></span>Online agora',n(k.online),'últimos 5 minutos')+kpi('Visitantes',n(k.visitors),n(k.sessions)+' visitas · '+n(k.pageviews)+' páginas')+kpi('Cadastros no período',n(k.signups),n(k.signupsTotal)+' contas no total')+kpi('Receita no período',money(k.revenue),k.payments+' pagamento(s) · total histórico '+money(k.revenueAll),'acc')+'</div>'+
  '<div class="grid k4 mt">'+kpi('Receita mensal recorrente',money(k.mrr),k.activeSubs+' assinatura(s) ativa(s)')+kpi('Clientes que já pagaram',n(k.payingCustomers),'desde o início')+kpi('Tempo médio por visita',dur(k.avgSessionSec),'saíram sem ver 2ª página: '+k.bounceRate+'%')+kpi('Visitante → cadastro',pct(k.signups,k.visitors),'cadastro → pagou: '+pct(k.checkoutsPaid,k.signups))+'</div>'+
  '<div class="card mt"><h3>Da prévia ao editor</h3><p class="small dim">Sessões únicas por ação desde a ativação da medição. Uma sessão pode testar o exemplo e o próprio link.</p><div class="grid k4">'+
    kpi('Links enviados',n(preview.nova_preview_start||0),n(preview.nova_preview_error||0)+' sessões com erro')+
    kpi('Prévias geradas',n(preview.nova_preview_ready||0),'Com link da loja')+
    kpi('Exemplo aberto',n(preview.nova_demo||0),'Sem enviar link')+
    kpi('Editor aberto',n(preview.nova_editor_open||0),n(preview.nova_continue_editor||0)+' sessões clicaram para continuar')+'</div></div>'+
  '<div class="grid k2 mt"><div class="card"><h3>Por dia</h3>'+chart(d.daily)+'</div><div class="card"><h3>Funil do período</h3><div class="funnel">'+f.map(function(s,i){return '<div class="st"><div>'+s[0]+'</div><div><div class="bar" style="width:'+Math.max(1,Math.round(s[1]/fm*100))+'%"></div></div><div class="pct"><b>'+n(s[1])+'</b>'+(i?'<br><span class="small">'+pct(s[1],f[i-1][1])+'</span>':'')+'</div></div>'}).join('')+'</div><p class="small dim">Visitantes contados desde que o contador entrou no ar. Cadastros vêm do login (Clerk); checkout e pagamentos vêm da Stripe.</p></div></div>'+
  '<div class="grid k2 mt"><div class="card"><h3>Ao vivo — últimas ações</h3>'+feed(d.live.slice(0,40))+'</div><div><div class="card"><h3>De onde vieram</h3>'+bars(d.sources.slice(0,8),'visitors',function(x){return esc(x.src||'Direto')+(x.med?' <span class="dim">· '+esc(x.med)+'</span>':'')})+'</div><div class="card mt"><h3>Cidades</h3>'+bars(d.cities.slice(0,8),'visitors',function(x){return place(x)})+'</div></div></div>'};

R.visitantes=function(d){return '<p class="muted">Cada linha é uma pessoa (um navegador). Clique para ver tudo o que ela fez, página por página.</p>'+table('vis',[
  {h:'Última visita',k:'last_ts',f:function(r){return dt(r.last_ts)+' <span class="dim small">('+ago(r.last_ts)+')</span>'}},
  {h:'Quem',k:'email',f:function(r){return r.email?'<b>'+esc(r.email)+'</b>':'<span class="dim">anônimo</span>'}},
  {h:'Cidade',k:'city',f:place},{h:'Veio de',k:'src',f:function(r){return esc(r.src||'Direto')+(r.ref&&r.ref!==r.src?' <span class="dim small">'+esc(r.ref)+'</span>':'')+(r.cmp?' <span class="pill">'+esc(r.cmp)+'</span>':'')}},
  {h:'Entrou por',k:'landing'},{h:'Aparelho',k:'dev',f:function(r){return esc(r.dev)+' <span class="dim small">'+esc(r.os)+' · '+esc(r.br)+'</span>'}},
  {h:'Páginas',k:'pv',num:1},{h:'Visitas',k:'sessions',num:1},{h:'Tempo',k:'dur',num:1,f:function(r){return dur(r.dur)}},{h:'1ª visita',k:'first_ts',f:function(r){return dt(r.first_ts)}}
 ],d.visitors,{click:function(r){return r.uid||r.vid},empty:'Ainda sem visitantes neste período.'})};

R.cadastros=function(d){var q=(S.q||'').toLowerCase(),list=d.accounts.filter(function(a){return a.created>=d.since}).filter(function(a){return !q||(a.email+' '+a.name+' '+a.city+' '+a.source+' '+a.plan).toLowerCase().indexOf(q)>=0});
  return '<div class="row" style="justify-content:space-between;margin-bottom:10px"><input class="search" id="q" placeholder="Buscar e-mail, nome, cidade, origem…" value="'+esc(S.q||'')+'"><div class="row"><span class="muted small">'+n(list.length)+' cadastro(s) no período · '+n(d.accounts.length)+' no total</span><button class="btn" id="csv">Baixar planilha (CSV)</button></div></div>'+
  table('acc',[
  {h:'Cadastrou em',k:'created',f:function(r){return dt(r.created)}},
  {h:'Pessoa',k:'email',f:function(r){return '<b>'+esc(r.email||'—')+'</b>'+(r.name?'<div class="small dim">'+esc(r.name)+'</div>':'')}},
  {h:'Entrou com',k:'via'},
  {h:'Veio de',k:'source',f:function(r){return r.source?esc(r.source)+(r.campaign?' <span class="pill">'+esc(r.campaign)+'</span>':''):'<span class="dim">antes do contador</span>'}},
  {h:'Cidade',k:'city',f:function(r){return r.country?place(r):'<span class="dim">—</span>'}},
  {h:'Plano no app',k:'plan',f:function(r){return r.inDb?esc(plan(r.plan)):'<span class="pill warn">fora do banco</span>'}},
  {h:'Assinatura',k:'subStatus',f:function(r){return r.subStatus?subPill(r.subStatus)+' <span class="small">'+esc(plan(r.subPlan))+' '+money(r.subAmount)+'/'+(r.subInterval==='anual'?'ano':'mês')+'</span>':'<span class="dim">—</span>'}},
  {h:'Já pagou',k:'paid',num:1,f:function(r){return r.paid?'<b style="color:var(--good)">'+money(r.paid)+'</b>':'<span class="dim">—</span>'}},
  {h:'Gerações',k:'generations',num:1,f:function(r){return n(r.generations)+(r.freeUsed?' <span class="dim small">+'+n(r.freeUsed)+' grátis</span>':'')}},
  {h:'Créditos',k:'credits',num:1,f:function(r){return r.credits==null?'—':n(r.credits)}},
  {h:'Lojas',k:'stores',num:1,f:function(r){return r.stores?'<span title="'+esc(r.shops)+'">'+n(r.stores)+'</span>':'—'}},
  {h:'Último acesso',k:'lastActive',f:function(r){return r.lastActive?ago(r.lastActive)+' atrás':'<span class="dim">nunca</span>'}}
 ],list,{click:function(r){return r.id},empty:'Nenhum cadastro neste período.'})};

R.pagamentos=function(d){var k=d.kpis,ps=d.payments.filter(function(p){return p.at>=d.since});
  return '<div class="grid k4">'+kpi('Receita no período',money(k.revenue),ps.length+' pagamento(s)','acc')+kpi('Receita total (histórico)',money(k.revenueAll),d.payments.length+' pagamento(s)')+kpi('Receita mensal recorrente',money(k.mrr),k.activeSubs+' assinatura(s) ativa(s)')+kpi('Clientes pagantes',n(k.payingCustomers),'pessoas diferentes que já pagaram')+'</div>'+
  '<h3 class="muted mt" style="margin-top:20px">Pagamentos recebidos</h3>'+table('pay',[
   {h:'Data',k:'at',f:function(r){return dt(r.at)}},{h:'Cliente',k:'email',f:function(r){return '<b>'+esc(r.email||r.customer)+'</b>'}},
   {h:'O que contratou',k:'plan',f:function(r){return esc(plan(r.plan))+(r.interval?' <span class="dim small">'+esc(r.interval)+'</span>':'')}},
   {h:'Tipo',k:'kind',f:function(r){return '<span class="pill '+(r.kind==='Assinatura nova'?'acc':'')+'">'+esc(r.kind)+'</span>'}},
   {h:'Valor',k:'amount',num:1,f:function(r){return '<b>'+money(r.amount,r.currency)+'</b>'}}
  ],ps,{click:function(r){return r.userId||''},empty:'Nenhum pagamento neste período.'})+
  '<h3 class="muted mt" style="margin-top:20px">Assinaturas (todas)</h3>'+table('sub',[
   {h:'Começou',k:'started',f:function(r){return dt(r.started)}},{h:'Cliente',k:'email',f:function(r){return '<b>'+esc(r.email||r.customer)+'</b>'}},
   {h:'Plano',k:'plan',f:function(r){return esc(plan(r.plan))}},{h:'Situação',k:'status',f:function(r){return subPill(r.status)}},
   {h:'Valor',k:'amount',num:1,f:function(r){return money(r.amount,r.currency)+'/'+(r.interval==='anual'?'ano':'mês')}},
   {h:'Próxima cobrança',k:'periodEnd',f:function(r){return r.status==='canceled'?'<span class="dim">—</span>':dt(r.periodEnd)}},
   {h:'Cancelou em',k:'canceledAt',f:function(r){return r.canceledAt?dt(r.canceledAt):'<span class="dim">—</span>'}}
  ],d.subscriptions,{click:function(r){return r.userId||''},empty:'Nenhuma assinatura.'})};

R.checkout=function(d){var cs=d.checkouts.filter(function(c){return c.at>=d.since}),ab=cs.filter(function(c){return !c.paid});
  return '<div class="grid k4">'+kpi('Abriram o checkout',n(cs.length),'no período')+kpi('Pagaram',n(cs.length-ab.length),pct(cs.length-ab.length,cs.length)+' de conversão','acc')+kpi('Abandonaram',n(ab.filter(function(c){return c.status==='expired'}).length),'checkout expirou sem pagar')+kpi('Ainda abertos',n(ab.filter(function(c){return c.status==='open'}).length),'podem pagar nas próximas 24h')+'</div>'+
  '<p class="muted mt">Toda vez que alguém clicou para assinar e chegou na tela de pagamento da Stripe.</p>'+table('chk',[
   {h:'Quando',k:'at',f:function(r){return dt(r.at)}},{h:'Pessoa',k:'account',f:function(r){return r.account?'<b>'+esc(r.account)+'</b>':'<span class="dim">não informou e-mail</span>'}},
   {h:'Plano escolhido',k:'plan',f:function(r){return esc(plan(r.plan))+(r.interval?' <span class="dim small">'+esc(r.interval)+'</span>':'')}},
   {h:'Valor',k:'amount',num:1,f:function(r){return money(r.amount,r.currency)}},
   {h:'Resultado',k:'paid',f:function(r){return r.paid?'<span class="pill good">pagou</span>':r.status==='open'?'<span class="pill warn">aberto</span>':'<span class="pill bad">abandonou</span>'}}
  ],cs,{click:function(r){return r.userId||''},empty:'Ninguém abriu o checkout neste período.'})};

R.paginas=function(d){return '<div class="grid k2"><div><h3 class="muted">Páginas mais vistas</h3>'+table('pg',[
   {h:'Página',k:'path'},{h:'Vezes',k:'views',num:1,f:function(r){return n(r.views)}},{h:'Pessoas',k:'visitors',num:1,f:function(r){return n(r.visitors)}},
   {h:'Tempo médio',k:'avg_dur',num:1,f:function(r){return r.avg_dur==null?'—':dur(r.avg_dur)}},{h:'Rolou até',k:'avg_scroll',num:1,f:function(r){return r.avg_scroll==null?'—':Math.round(r.avg_scroll)+'%'}}
  ],d.pages)+'</div><div><h3 class="muted">Por onde entraram (1ª página)</h3>'+table('ld',[{h:'Página',k:'path'},{h:'Visitas',k:'sessions',num:1,f:function(r){return n(r.sessions)}}],d.landings)+'</div></div>'+
  '<h3 class="muted mt" style="margin-top:20px">O que clicaram</h3>'+table('ck',[{h:'Botão / link',k:'label'},{h:'Na página',k:'path'},{h:'Cliques',k:'n',num:1,f:function(r){return n(r.n)}},{h:'Pessoas',k:'visitors',num:1,f:function(r){return n(r.visitors)}}],d.clicks)};

R.origem=function(d){var c=function(x){return n(x.visitors)};return '<div class="grid k2"><div class="card"><h3>Origem</h3>'+bars(d.sources,'visitors',function(x){return esc(x.src||'Direto')+(x.med?' <span class="dim">· '+esc(x.med)+'</span>':'')})+'</div>'+
  '<div class="card"><h3>Sites que mandaram gente</h3>'+bars(d.referrers,'visitors',function(x){return esc(x.ref)})+'</div></div>'+
  '<div class="grid k2 mt"><div class="card"><h3>Países</h3>'+bars(d.countries,'visitors',function(x){return esc(country(x.country))})+'</div><div class="card"><h3>Cidades</h3>'+bars(d.cities,'visitors',function(x){return place(x)})+'</div></div>'+
  '<div class="grid k3 mt"><div class="card"><h3>Aparelho</h3>'+bars(d.devices,'visitors',function(x){return esc(x.k||'—')})+'</div><div class="card"><h3>Sistema</h3>'+bars(d.oses,'visitors',function(x){return esc(x.k||'—')})+'</div><div class="card"><h3>Navegador / app</h3>'+bars(d.browsers,'visitors',function(x){return esc(x.k||'—')})+'</div></div>'+
  '<div class="card mt"><h3>Campanhas (utm_campaign)</h3>'+bars(d.campaigns,'visitors',function(x){return esc(x.cmp)+' <span class="dim">· '+esc(x.src)+'</span>'})+'<p class="small dim">Para medir um post, anúncio ou e-mail, use links assim: <code>https://www.novvideos.online/?utm_source=instagram&amp;utm_campaign=nome-do-post</code></p></div>'};

var TABS=[['geral','Visão geral'],['visitantes','Visitantes'],['cadastros','Cadastros'],['pagamentos','Pagamentos'],['checkout','Checkout'],['paginas','Páginas e cliques'],['origem','Origem e cidades']];
function render(){if(!S.data)return;$('#tabs').innerHTML=TABS.map(function(t){return '<button class="'+(S.tab===t[0]?'on':'')+'" data-tab="'+t[0]+'">'+t[1]+'</button>'}).join('');
  $('#main').innerHTML=R[S.tab](S.data);var q=$('#q');if(q){q.oninput=function(){S.q=q.value;var p=q.selectionStart;render();var q2=$('#q');q2.focus();q2.setSelectionRange(p,p)}}
  var c=$('#csv');if(c)c.onclick=csv}
function csv(){var d=S.data,cols=['created','email','name','via','source','campaign','landing','city','region','country','plan','credits','generations','freeUsed','stores','paid','subStatus','subPlan','lastActive'];
  var lines=[cols.join(',')].concat(d.accounts.map(function(a){return cols.map(function(k){var v=a[k];if(k==='created'||k==='lastActive')v=v?new Date(v).toISOString():'';return '"'+String(v==null?'':v).replace(/"/g,'""')+'"'}).join(',')}));
  var blob=new Blob([lines.join('\n')],{type:'text/csv'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='nova-cadastros.csv';a.click()}
async function journey(id){if(!id)return;$('#mbody').innerHTML='<div class="empty">Carregando…</div>';$('#modal').classList.add('on');
  var acc=S.data.accounts.find(function(a){return a.id===id})||null;var r=await fetch('/api/painel/visitor?id='+encodeURIComponent(id));var j=await r.json();var v=(j.visitor||[])[0]||{};
  var pays=S.data.payments.filter(function(p){return acc&&(p.userId===acc.id||(p.email&&p.email.toLowerCase()===acc.email.toLowerCase()))});
  var h='<div class="row" style="justify-content:space-between"><h2 style="margin:0">'+esc(acc?acc.email:'Visitante anônimo')+'</h2><button class="btn" id="mclose">Fechar</button></div>';
  if(acc)h+='<p class="muted">Cadastrou '+dt(acc.created)+' · entrou com '+esc(acc.via)+' · plano '+esc(plan(acc.plan))+' · '+n(acc.generations)+' gerações · já pagou '+money(acc.paid)+'</p>';
  if(v.vid)h+='<p class="muted">1ª visita '+dt(v.first_ts)+' · veio de <b>'+esc(v.src||'Direto')+'</b>'+(v.ref?' ('+esc(v.ref)+')':'')+(v.cmp?' · campanha '+esc(v.cmp):'')+' · entrou por '+esc(v.landing||'—')+'<br>'+place(v)+' · '+esc(v.dev)+' '+esc(v.os)+' '+esc(v.br)+' · '+n(v.pv)+' páginas em '+n(v.sessions)+' visita(s), '+dur(v.dur)+'</p>';
  else if(acc)h+='<p class="dim">Esta conta foi criada antes do contador de visitas entrar no ar (ou num navegador que bloqueia estatísticas).</p>';
  if(pays.length)h+='<h3 class="muted">Pagamentos</h3>'+pays.map(function(p){return '<div>'+dt(p.at)+' — <b>'+money(p.amount,p.currency)+'</b> · '+esc(plan(p.plan))+' · '+esc(p.kind)+'</div>'}).join('');
  var ev=j.events||[];h+='<h3 class="muted mt">Caminho no site ('+ev.length+' ações)</h3>'+(ev.length?'<div class="feed">'+ev.map(function(e){var t=e.ev==='pv'?'abriu <b>'+esc(e.path)+'</b>'+(e.newses?' <span class="pill acc">nova visita'+(e.src?' · '+esc(e.src):'')+'</span>':''):e.ev==='click'?'clicou em <b>'+esc(e.label)+'</b>':'ficou '+dur(e.dur)+' em '+esc(e.path)+' (rolou '+e.sc+'%)';
    return '<div class="e"><div class="w">'+dt(e.ts).slice(0,14)+'</div><div>'+t+'<div class="small dim">'+place(e)+'</div></div></div>'}).join('')+'</div>':'<div class="empty">Sem ações registradas.</div>');
  $('#mbody').innerHTML=h;$('#mclose').onclick=function(){$('#modal').classList.remove('on')}}
document.addEventListener('click',function(e){var t=e.target.closest('[data-tab]');if(t){S.tab=t.getAttribute('data-tab');render();window.scrollTo(0,0);return}
  var th=e.target.closest('th[data-t]');if(th){var id=th.getAttribute('data-t'),i=+th.getAttribute('data-i'),s=S.sort[id];S.sort[id]={i:i,d:s&&s.i===i?-s.d:-1};render();return}
  var dj=e.target.closest('[data-j]');if(dj&&dj.getAttribute('data-j')){journey(dj.getAttribute('data-j'));return}
  var rg=e.target.closest('[data-days]');if(rg){S.days=+rg.getAttribute('data-days');document.querySelectorAll('[data-days]').forEach(function(b){b.classList.toggle('on',b===rg)});load(false);return}
  if(e.target.id==='modal')$('#modal').classList.remove('on')});
$('#refresh').onclick=function(){load(true)};
$('#logout').onclick=async function(){await fetch('/api/painel/logout',{method:'POST'});location.reload()};
load(false);setInterval(function(){if(document.visibilityState==='visible'&&!$('#modal').classList.contains('on'))load(false)},60000);
`

const APP = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>NOVA · Painel do dono</title><style>${CSS}</style></head>
<body><div class="wrap"><header class="top"><div class="brand"><i></i>NOVA <small>painel do dono · <span id="upd">carregando…</span></small></div>
<div class="controls"><div class="seg"><button data-days="1">Hoje</button><button data-days="7">7 dias</button><button data-days="30" class="on">30 dias</button><button data-days="90">90 dias</button><button data-days="0">Tudo</button></div>
<button class="btn" id="refresh" title="Buscar agora na Stripe e no Clerk">Atualizar</button><button class="btn" id="logout">Sair</button></div></header>
<nav class="tabs" id="tabs"></nav><main id="main"><div class="empty">Carregando dados reais (Stripe, login e visitas)…</div></main></div>
<div class="modal" id="modal"><div class="box" id="mbody"></div></div>
<script>${APP_JS}</script></body></html>`

export async function GET(req: Request) {
  const headers = { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow", "referrer-policy": "no-referrer" }
  if (!panelConfigured()) return new Response(NOT_SET, { status: 503, headers })
  return new Response(isOwner(req) ? APP : LOGIN, { headers })
}
