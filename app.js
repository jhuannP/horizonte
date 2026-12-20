const $=q=>document.querySelector(q),root=$('#root'),dlg=$('#panel')
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const ic=(n,z=18)=>'<svg aria-hidden="true" viewBox="0 0 24 24" width="'+z+'" height="'+z+'" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icons[n]+'</svg>'
const safe=v=>/^https?:\/\//i.test(v)?esc(v):''
const amt=(v,c=0)=>v==null?'A confirmar':'R$ '+Number(v).toLocaleString('pt-BR',{minimumFractionDigits:c,maximumFractionDigits:c})
const cash=v=>amt(v,2),wage=(j,full=false)=>!j.max?'A confirmar':((j.min&&j.min!==j.max)?amt(j.min,full?2:0)+' a ':'')+amt(j.max,full?2:0)
const plain=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
const spTime=()=>new Date().toLocaleString('sv-SE',{timeZone:'America/Sao_Paulo'}).replace(' ','T')
const today=()=>spTime().slice(0,10)
const dt=(v,y=true)=>v?v.slice(0,10).split('-').slice(y?0:1).reverse().join('/'):'A confirmar'
const dateLong=(v)=>new Date(v.slice(0,10)+'T12:00:00').toLocaleDateString('pt-BR',{day:'numeric',month:'long',year:'numeric'})
const months='jan fev mar abr mai jun jul ago set out nov dez'.split(' ')
const short=v=>v?Number(v.slice(8,10))+' '+months[Number(v.slice(5,7))-1]+' '+v.slice(0,4):'A confirmar'
const timed=v=>v?.length>10?' · '+v.slice(11,16):''
const bt=(act,txt,icon='',cl='',id='',extra='')=>'<button type="button" class="'+cl+'" data-act="'+act+'" data-id="'+esc(id)+'" '+extra+'>'+(icon?ic(icon):'')+txt+'</button>'
const link=(url,label,cl='')=>safe(url)?'<a class="'+cl+'" href="'+safe(url)+'" rel="noopener noreferrer" target="_blank">'+label+ic('ArrowUpRight',16)+'</a>':''
const dot=(s,c='')=>'<span class="badge '+c+'">'+esc(s)+'</span>'
const nav=[['home','Visão geral','LayoutDashboard'],['radar','Radar','Compass'],['jobs','Concursos','Landmark'],['track','Inscrições','ListChecks'],['courses','Graduações','GraduationCap'],['market','Mercado','ChartNoAxesColumn'],['plan','Meu plano','Map'],['alerts','Alertas','Bell'],['settings','Preferências','Settings2']]
const statuses=['Não informado','Não inscrito','Tenho interesse','Inscrito','Prova feita','Aprovado','Convocado','Não aprovado','Descartado']
const options=(list,val)=>list.map(v=>'<option '+(val===v?'selected':'')+'>'+esc(v)+'</option>').join('')
const opt=(name,list,val)=>'<select name="'+name+'">'+options(list,val)+'</select>'
const initial={radar:['Todas','Todas as áreas','Situação','Custo','Formato'],jobs:['Todos os vínculos','Requisitos','Abertas e futuras','Acima de R$ 2.500','Prioridade'],track:['Todas as etapas'],courses:['Somente EaD','Todas as áreas','Qualquer valor','Recomendação','Todos os canais','Todas as faculdades','Toda duração','Todos os polos','Todos os graus','Todo ingresso']}
let state,data,pg,toastTimer,query='',filters={},saving=false
const goal=()=>state.settings.target||6000,budget=()=>state.settings.limit||300
const mark=j=>state.marks[j.id]||{},status=j=>mark(j).status||statuses[0],fav=j=>!!mark(j).fav
const added=k=>state.custom.filter(v=>v.kind===k)
const jobs=()=>[...data.jobs,...added('job')],courses=()=>[...data.courses,...added('course')]
const grades=['Compatível','Verificar','Futuro','Incompatível']
const flags=['green','yellow','muted','red']
const openStatus=j=>j.suspended?'Suspenso':j.end&&spTime()>(j.end.length===10?j.end+'T23:59':j.end)+':59'?'Encerrado':j.start&&spTime()<j.start?'Em breve':'Aberto'
const above=j=>!j.max||j.max>2500
const active=j=>['Aberto','Em breve'].includes(openStatus(j))
const compatible=j=>active(j)&&j.fit==='Compatível'&&status(j)!=='Descartado'
const tracked=j=>statuses.slice(3,8).includes(status(j))
const chosen=()=>courses().filter(j=>mark(j).compare)
const score=j=>(active(j)?0:200)+(status(j)==='Descartado'?90:0)+(fav(j)?-60:0)+Math.max(0,grades.indexOf(j.fit))*10+(j.max>=goal()?-5:0)+(j.regime==='Militar'?6:0)
function notify(s){let t=$('#toast');(dlg.open?dlg:document.body).append(t);t.textContent=s;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),3900)}
const storageKey='horizonte:registros:v1'
function readState(){
 const saved=localStorage.getItem(storageKey)
 return saved?JSON.parse(saved):{version:0,marks:{},custom:[],settings:{},goals:[],notes:''}
}
let cache,timeFetched=0
async function getData(force=false){
 if(!cache||force||Date.now()-timeFetched>900000){
  const r=await fetch('catalogo.json?v=20261220-1',{cache:'no-cache'})
  if(!r.ok)throw Error('Falha ao obter o catálogo')
  cache=await r.json();timeFetched=Date.now()
 }
 return {catalog:cache,state:readState()}
}
async function save(fn,msg='Salvo neste navegador',cb=()=>{}){
 if(saving)return
 saving=true
 try{
  const current=readState()
  if(current.version!==state.version){state=current;render();notify('Outra aba salvou mudanças. Confira e tente de novo.');return}
  const next=structuredClone(state)
  fn(next)
  next.version=state.version+1
  localStorage.setItem(storageKey,JSON.stringify(next))
  state=next;render();cb();notify(msg)
 }catch{notify('Falha ao salvar. Verifique o espaço e as permissões deste navegador.')}finally{saving=false}
}
function importedState(raw){
 const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v)
 const validId=id=>typeof id==='string'&&/^[A-Za-z0-9-]{1,90}$/.test(id)&&!(id in Object.prototype)
 const str=(v,n=100000)=>{if(typeof v!=='string'||v.length>n)throw Error();return v}
 const num=(v,m)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>m)throw Error();return v}
 const date=v=>{if(!/^\d{4}-\d\d-\d\d$/.test(str(v,10)))throw Error();return v}
 const r=raw.state
 if(!obj(r)||!obj(r.marks)||!Array.isArray(r.goals)||!Array.isArray(r.custom)||!obj(r.settings))throw Error()
 let out={goals:r.goals.map(g=>({text:str(g.text,500),done:g.done===true})),marks:{},custom:[],notes:str(r.notes),settings:{}}
 for(const k of ['target','limit'])if(r.settings[k])out.settings[k]=num(r.settings[k],1000000)
 if(r.settings.read)out.settings.read=date(r.settings.read)
 if(r.settings.credentials)out.settings.credentials=str(r.settings.credentials)
 for(const [id,m] of Object.entries(r.marks)){
  if(!validId(id)||!obj(m))throw Error()
  const v={fav:m.fav===true,compare:m.compare===true}
  for(const k of ['notes','fee','status','updated','evidence','checkpoint'])if(m[k]!=null)v[k]=str(m[k])
  out.marks[id]=v
 }
 out.radarCustom=(r.radarCustom||[]).map(j=>{
  if(!obj(j)||!validId(j.id)||!j.id.startsWith('manual-')||!rTypes.includes(j.type)||!['Inscrição','Submissão'].includes(j.stage)||!safe(j.url))throw Error()
  const o={manual:true,price:j.price==null?null:num(j.price,1000000000),flow:j.end?'Prazo':'Sob consulta'}
  for(const k of ['id','type','title','org','mode','field','stage','url','work','output','action'])o[k]=str(j[k])
  for(const k of ['checked','end','when','until'])o[k]=j[k]?date(j[k]):''
  return o
 })
 for(const item of r.custom){
  if(!validId(item.id)||!item.id.startsWith('manual-')||!['job','course'].includes(item.kind)||!item.title||!item.org)throw Error()
  let j={}
  for(const k of ['id','kind','title','org','place','regime','fit','hours','places','ref','mode','degree','field','url','apply','req','work','action','period'])if(item[k]!=null)j[k]=str(item[k])
  for(const k of ['max','min','price','semesters','fee'])if(item[k]!=null)j[k]=num(item[k],1000000000)
  for(const k of ['checked','start','end','test'])j[k]=item[k]?date(item[k]):''
  if(j.kind==='job'&&(!j.end||!j.regime||!grades.includes(j.fit)))throw Error()
  if([j.url,j.apply].some(s=>s&&!safe(s)))throw Error()
  out.custom.push(j)
 }
 if(Array.isArray(raw.formation)&&raw.formation.length<=20)out.formation=raw.formation.map(row=>{
  if(!Array.isArray(row)||row.length!==3)throw Error()
  return row.map(v=>str(v,1600))
 })
 if(raw.degree&&obj(raw.degree))out.degree={title:str(raw.degree.title,120),credits:str(raw.degree.credits,120),extra:str(raw.degree.extra,120),percent:num(raw.degree.percent,100)}
 return out
}
let pendingImport
document.addEventListener('change',async e=>{
 if(e.target.id!=='backupFile')return
 const file=e.target.files[0];if(!file)return
 e.target.value=''
 try{
  if(file.size>5000000)throw Error()
  pendingImport=importedState(JSON.parse(await file.text()))
  show('Restaurar registros?','<p>O arquivo contém '+Object.keys(pendingImport.marks).length+' acompanhamentos, '+pendingImport.goals.length+' metas e '+pendingImport.custom.length+' cadastros manuais.</p><p>Ao confirmar, os registros e as preferências deste navegador serão substituídos. O catálogo público permanecerá igual.</p><div class="inline">'+bt('backup','Salvar cópia atual','Download','border')+bt('confirmImport','Substituir registros','Check','primary')+'</div>')
 }catch{pendingImport=null;notify('Arquivo inválido. Selecione uma cópia JSON exportada pelo Horizonte.')}
})
function go(k,f=null){if(dlg.open)dlg.close();if(f)filters[k]=f;query='';location.hash=k;render();window.scrollTo(0,0)}
function brand(){return '<img src="logo.svg" alt="" width="37" height="37">Horizonte'}
function render(){
 pg=nav.find(n=>n[0]===location.hash.slice(1).split('/')[0])?.[0]||'home'
 let last=data.runs[0],unread=(state.settings.read||'')!==last.day
 root.innerHTML='<aside><div class="brand">'+brand()+'</div><nav>'+nav.map(([k,s,i],n)=>(n===4?'<small>Desenvolvimento</small>':n===7?'<small>Sistema</small>':'')+'<a href="#'+k+'" class="'+(pg===k?'active':'')+'">'+ic(i,19)+s+(k==='alerts'&&unread?'<i class="pin"></i>':'')+'</a>').join('')+'</nav><div class="foot"><div class="avatar">SP</div><div><b>Horizonte</b><span>Neste navegador</span></div></div></aside><div class="shade" data-act="menu"></div><main><header>'+bt('menu','','Menu','square mobile','','aria-label="Menu"')+'<h1>'+nav.find(n=>n[0]===pg)[1]+'</h1><div class="actions"><span class="today">'+ic('CalendarDays',17)+dateLong(today())+'</span>'+bt('search','','Search','square','','aria-label="Pesquisar" title="Pesquisar"')+bt('alerts',unread?'<i class="pin"></i>':'','Bell','square','','aria-label="Alertas"')+bt('add','<span>Adicionar</span>','Plus','primary','','aria-label="Adicionar"')+'</div></header><div class="content">'+({home,radar:radarPage,jobs:jobPage,track:jobPage,courses:coursePage,market,plan,alerts,settings}[pg]())+'</div></main>'
 results()
}
function home(){
 let all=jobs().filter(above),eligible=all.filter(compatible),ops=all.filter(x=>openStatus(x)==='Aberto'),a=all.filter(tracked)
 let list=all.filter(x=>active(x)&&status(x)!=='Descartado').sort((a,b)=>score(a)-score(b))
 let best=list.find(compatible), c=courses().filter(x=>x.mode==='EaD'&&budgetable(x)&&x.price<=budget())
 return '<section class="banner"><div><div class="eyebrow"><i></i> Meta de renda mensal</div><div class="salary">'+amt(goal())+' <em>/ mês</em></div><p>'+(eligible.filter(x=>x.max>=goal()).length?eligible.filter(x=>x.max>=goal()).length+' '+(eligible.filter(x=>x.max>=goal()).length===1?'oportunidade compatível atinge':'oportunidades compatíveis atingem')+' sua meta.':'Nenhum edital compatível atinge a meta hoje.')+'</p>'+bt(best?'open':'jobs',(best?'Ver '+esc(best.org)+' · '+amt(best.max):'Explorar concursos')+ic('ArrowRight',16),'','heroBtn',best?.id)+'</div></section>'+
 '<div class="stats">'+[['jobs','Landmark',ops.length,'Opções abertas','teal'],['eligible','CircleCheckBig',eligible.length,'Compatíveis','blue'],['track','ListChecks',a.length,'Inscrições feitas','gold'],['courses','GraduationCap',c.length,'EaD no orçamento','violet']].map(([k,i,n,s,c])=>bt(k,'<i class="ico '+c+'">'+ic(i,22)+'</i><div><strong>'+n+'</strong><span>'+s+'</span></div>','','stat')).join('')+'</div>'+
 radarSummary()+'<div class="columns"><section class="box focus">'+sectionTitle('Concursos em foco','jobs','Ver todos')+
 (list.length?'<div class="focuslist">'+list.slice(0,4).map(j=>bt('open',badgeOrg(j)+'<div class="copy"><b>'+esc(j.title)+'</b><span>'+esc(j.org)+' · '+esc(j.regime)+' · '+esc(j.hours)+'</span></div><div class="pay"><b>'+amt(j.max)+'</b><span>'+(j.fit!=='Compatível'?j.fit==='Futuro'?'exige formação':'a verificar':j.max>=goal()?'atinge a meta':'mensal')+'</span></div>'+ic('ChevronRight',16),'','focusrow',j.id)).join('')+'</div>':empty())+'</section><section class="box dates">'+sectionTitle('Próximos prazos','agenda','Agenda')+agenda(4)+'</section></div>'+
 '<div class="columns"><section class="box">'+sectionTitle('Salários por área','market','Mercado')+'<p class="sub">Médias CLT no Brasil · Base de dezembro de 2026</p>'+bars(data.market)+'</section><section class="box">'+sectionTitle('Formação','plan','Ver plano')+degree()+'<div class="line"></div>'+bt('courses','Comparar graduações '+ic('ArrowRight',16),'','wide')+'</section></div>'+footnote()
}
function footnote(){return '<div class="footnote">'+ic('RefreshCw',14)+' Última busca em '+dt(data.runs[0].day)+' · '+esc(data.runs[0].coverage)+'</div>'}
function sectionTitle(t,k='',s=''){return '<div class="sectionTitle"><h2>'+t+'</h2>'+(k?bt(k,s+ic('ArrowUpRight',15),'','link'):'')+'</div>'}
function badgeOrg(j){let c={USP:'usp','Coren-SP':'coren',CETESB:'cet',CDHU:'cdhu','PM-SP':'pm','SEDUC-SP':'sed','SME-SP':'sme','TJ-SP':'tj'}[j.org];return '<i class="org '+(c||'')+'">'+({usp:'USP',coren:ic('FileCheck2',22),cet:ic('Layers3',23),sed:ic('BookOpen',22),cdhu:'CDHU',pm:ic('ShieldCheck',23),sme:ic('School',22),tj:ic('Landmark',22)}[c]||ic('Building2',20))+'</i>'}
const rTypes=['Curso','Congresso','Pesquisa','Bolsa']
const rIcons={Curso:'BookOpen',Congresso:'Users',Pesquisa:'FlaskConical',Bolsa:'GraduationCap'}
const rStates=['Não avaliado','Tenho interesse','Em preparação','Em revisão','Inscrito','Submetido','Aceito','Em andamento','Concluído','Apresentado','Publicado','Não aceito','Descartado']
const radarItems=()=>[...(data.opportunities||[]),...(state.radarCustom||[])]
const rStatus=j=>mark(j).status||rStates[0]
const rDone=j=>rStates.slice(8).includes(rStatus(j))
const rSaved=j=>fav(j)||mark(j).checkpoint==='Verificado'||rStatus(j)!==rStates[0]||!!(mark(j).notes||mark(j).evidence)
const rPhase=j=>j.closed||openStatus(j)==='Encerrado'||(!j.end&&j.when&&j.when<today())?'Encerrado':j.suspended?'Suspenso':j.flow==='Prazo'?openStatus(j):j.flow
const rOpen=j=>['Aberto','Contínuo','Em breve','Sob consulta'].includes(rPhase(j))
const rCheck=j=>j.checkpoint&&j.checkpoint>=today()&&rOpen(j)&&mark(j).checkpoint!=='Verificado'
const rCost=j=>j.stipend?cash(j.stipend)+'/mês':j.price===0?'Grátis':j.price==null?'Valor a confirmar':amt(j.price,j.price%1?2:0)
const rDate=j=>j.when?dt(j.when,!j.until||j.until===j.when||j.when.slice(0,4)!==j.until.slice(0,4))+(j.until&&j.until!==j.when?' a '+dt(j.until):''):'Sem data definida'
const rLimit=j=>rCheck(j)?j.checkpointLabel+' até '+dt(j.checkpoint):({Monitorar:'Aguardar edital',Contínuo:'Acesso contínuo','Sob consulta':'Consultar vagas',Suspenso:'Suspenso',Encerrado:'Encerrado','Em breve':j.stage+' a partir de '+dt(j.start)+timed(j.start)})[rPhase(j)]||j.stage+' até '+dt(j.end)+timed(j.end)
const rChecked=()=>data.opportunities?.map(j=>j.checked).sort().at(-1)
const rRank=j=>(rDone(j)?500:0)+(rCheck(j)?-10:0)+(rOpen(j)?0:100)+(rPhase(j)==='Em breve'?4:0)+(j.priority||3)*10
const rSort=(a,b)=>rRank(a)-rRank(b)||(a.end||'z').slice(0,10).localeCompare((b.end||'z').slice(0,10))||(a.price??1e6)-(b.price??1e6)
const rPick=()=>radarItems().filter(j=>rOpen(j)&&rStates.slice(0,4).includes(rStatus(j))&&j.flow==='Prazo'&&!j.manual).sort((a,b)=>Number(!!rCheck(b))-Number(!!rCheck(a))||Number(fav(b))-Number(fav(a))||rSort(a,b))[0]
function radarSummary(){
 const j=rPick()
 return bt('radar','<span class="rDial">'+ic('Compass',26)+'</span><span><small>Radar acadêmico</small><strong>'+esc(j?j.title:'Cursos, congressos e pesquisa')+'</strong><span>'+esc(j?j.org+' · '+rLimit(j):'Ver oportunidades e registros pessoais')+'</span></span><span class="rArrow"><span>Explorar radar</span>'+ic('ArrowRight')+'</span>','','rSummary')
}
function rAgenda(){
 const out=[]
 for(const j of radarItems().filter(j=>!rDone(j)&&!j.suspended&&!j.closed)){
   const add=(d,s)=>{if(d&&d.slice(0,10)>=today())out.push({j,d,s})}
   if(rStates.slice(0,4).includes(rStatus(j))&&rOpen(j)){
     if(rCheck(j))add(j.checkpoint,j.checkpointLabel)
     if(rPhase(j)==='Em breve')add(j.start,'Abertura')
     add(j.end,j.stage)
   }
   if(rSaved(j))add(j.when,'Atividade')
 }
 return out
}
function radarPage(){
 const f=filters.radar??=[...initial.radar],list=radarItems(),j=rPick()
 const groups=[['Todas','Todas'],['Curso','Cursos'],['Congresso','Congressos'],['Pesquisa','Pesquisa'],['Bolsa','Bolsas'],['Salvas','Meu percurso']]
 const pills=groups.filter(([k])=>!rTypes.includes(k)||list.some(o=>o.type===k)).map(([k,v])=>{
   const n=list.filter(o=>k==='Salvas'?rSaved(o):(k==='Todas'||k===o.type)&&!rDone(o)&&rPhase(o)!=='Encerrado').length
   return bt('rTab',v+' <span>'+n+'</span>','','rTab',k,'aria-pressed="'+(k===f[0])+'"')
 }).join('')
 const pick=(i,values)=>'<select aria-label="'+values[0]+'" data-filter="'+i+'">'+options(values,f[i])+'</select>'
 const hero=j?'<section class="rHero"><div><small>'+ic('Compass',16)+' Próximo passo · '+esc(j.org)+'</small><h2>'+esc(j.title)+'</h2><p>'+esc(rCheck(j)?j.checkpointAction:j.action)+'</p><div class="inline">'+bt('open','Ver recomendação '+ic('ArrowRight',16),'','primary',j.id)+'<span>'+esc([rCost(j),j.mode==='A confirmar'?'':j.mode].filter(Boolean).join(' · '))+'</span></div></div><div class="rDue">'+ic('CalendarClock',23)+'<b>'+esc(rLimit(j))+'</b><span>'+esc(j.type==='Bolsa'?'Vigência':j.stage==='Submissão'?'Evento':'Atividades')+' · '+esc(rDate(j))+'</span></div></section>':''
 return '<div class="intro rIntro"><div><h2>Oportunidades de formação</h2><p>Última verificação acadêmica em '+dt(rChecked())+'</p></div><div class="inline">'+bt('jobs','Concursos','Landmark','border')+bt('courses','Graduações','GraduationCap','border')+'</div></div>'+hero+
 '<div class="rTabs">'+pills+'</div><div class="rTools"><label class="search">'+ic('Search',17)+'<input type="search" id="query" aria-label="Buscar no radar" placeholder="Tema, evento ou instituição" value="'+esc(query)+'"></label>'+
 pick(1,['Todas as áreas',...new Set(list.map(o=>o.field))])+pick(2,['Situação','Aberto','Em breve','Submissões','Contínuo','Sob consulta','Monitorar','Encerrado','Favoritos','Com comprovante','Todas as datas'])+
 pick(3,['Custo','Grátis','Pagos','A confirmar','Com bolsa'])+pick(4,['Formato','Online','Presencial','Híbrido'])+
 bt('reset','','RotateCw','square','','aria-label="Limpar filtros" title="Limpar filtros"')+'</div><div id="radarResults"></div>'+
 '<div class="rBottom">'+bt('newradar','Cadastrar oportunidade','Plus','border')+bt('agenda','Ver agenda completa','CalendarDays','border')+'</div>'
}
function radarResults(){
 const [group,field,phase,price,mode]=filters.radar
 const list=radarItems().filter(j=>
  (group==='Todas'||group===j.type||group==='Salvas'&&rSaved(j))&&
  (field==='Todas as áreas'||field===j.field)&&(mode==='Formato'||j.mode===mode)&&
  (phase==='Situação'?group==='Salvas'||!rDone(j)&&rPhase(j)!=='Encerrado':
   phase==='Todas as datas'||phase===rPhase(j)||phase==='Submissões'&&j.stage==='Submissão'&&rOpen(j)||phase==='Favoritos'&&fav(j)||phase==='Com comprovante'&&mark(j).evidence)&&
  (price==='Custo'||price==='Grátis'&&j.price===0||price==='Pagos'&&j.price>0||price==='A confirmar'&&j.price==null&&!j.stipend||price==='Com bolsa'&&j.stipend)&&
  plain([j.title,j.org,j.type,j.stage,j.mode,j.field,j.place,j.req,j.work,j.output,j.action,rStatus(j),mark(j).notes].join(' ')).includes(plain(query.trim()))
 ).sort(rSort)
 const follow=group==='Salvas'
 const calls=list.filter(j=>j.stage==='Submissão'&&rOpen(j)).length
 const count=follow?list.filter(j=>mark(j).evidence).length+' com comprovante':calls+(calls===1?' chamada para trabalhos':' chamadas para trabalhos')
 $('#radarResults').innerHTML='<div class="rCount"><span aria-live="polite">'+list.length+(list.length===1?' resultado':' resultados')+' · '+count+'</span>'+bt('newradar','Adicionar','Plus','link')+'</div>'+
 (!list.length?empty(follow&&!query?'Favorite uma oportunidade ou registre sua etapa para acompanhá-la aqui.':'Nenhuma oportunidade com estes filtros.')+bt('reset','Ver todas','','border'):
 '<div class="rList">'+list.map(j=>'<article class="rRow"><div class="rIcon r'+j.type+'">'+ic(rIcons[j.type]||'Compass',22)+'</div><div class="rText"><small>'+esc(j.org+' · '+j.field)+'</small>'+bt('open',esc(j.title),'','rTitle',j.id)+'<p>'+esc(follow?j.output||j.work:j.work||j.output)+'</p><div class="rMeta">'+esc([j.type,j.mode,rCost(j),j.when?rDate(j):j.hours].filter(Boolean).join(' · '))+'</div></div><div class="rRight"><b>'+esc(rLimit(j))+'</b><small>'+esc(rStatus(j)!==rStates[0]?rStatus(j):j.manual?'Cadastro pessoal':j.flow==='Prazo'?rPhase(j):j.stage)+'</small>'+bt('open','Detalhes'+ic('ChevronRight',15),'','link',j.id)+'</div>'+book(j)+'</article>').join('')+'</div>')
}
function radarDetail(j){
 const m=mark(j)
 const overlaps=radarItems().filter(o=>o.type!=='Bolsa'&&j.type!=='Bolsa'&&o.id!==j.id&&rStatus(o)!=='Descartado'&&rOpen(o)&&j.when&&o.when&&o.when<=(j.until||j.when)&&j.when<=(o.until||o.when))
 const deadlines=radarItems().filter(o=>j.id!==o.id&&j.stage==='Submissão'&&o.stage===j.stage&&j.end&&o.end?.slice(0,10)===j.end.slice(0,10)&&rOpen(o))
 const conflict=overlaps.length?'Confira os horários. Há datas em comum com '+overlaps.map(o=>o.title).join(' e ')+'.':deadlines.length?'Mesmo prazo de submissão de '+deadlines.map(o=>o.title).join(' e ')+'. Priorize o trabalho com resultados já revisados.':''
 const dates=j.flow==='Prazo'?[j.start?dt(j.start)+timed(j.start):'',dt(j.end)+timed(j.end)].filter(Boolean).join(' a '):rLimit(j)
 const facts=[[j.stage,dates],['Realização',rDate(j)],[j.stipend?'Bolsa mensal':'Custo',rCost(j)],['Formato',[j.mode,j.hours].filter(Boolean).join(' · ')]]
 show(j.title,'<div class="inline">'+dot(j.type,'green')+dot(j.field)+dot(rPhase(j),rPhase(j)==='Aberto'?'green':'muted')+book(j)+'</div>'+
 '<p>'+esc([j.place,(j.manual?'Cadastro pessoal de ':'Fonte verificada em ')+dt(j.checked)].filter(Boolean).join(' · '))+'</p><div class="details">'+facts.map(([k,v])=>'<div><small>'+esc(k)+'</small><b>'+esc(v)+'</b></div>').join('')+'</div>'+
 (j.checkpoint?info(j.checkpointLabel+' · '+dt(j.checkpoint),j.checkpoint>=today()?j.checkpointAction:'Prazo docente encerrado. Confira o calendário de estudantes.'):'' )+
 (conflict&&rOpen(j)?'<div class="rWarning">'+ic('CalendarClock')+'<span>'+esc(conflict)+'</span></div>':'')+
 '<div class="inline">'+link(j.url,j.manual?'Ver fonte':'Fonte oficial','primary')+link(j.rules,j.type==='Bolsa'?'Edital':j.org==='LNCC'?'Taxas e inscrição':j.org==='IME · USP'?'Calendário':'Ementa','border')+'</div>'+
 (j.work?info('Como contribui para a formação',j.work):'')+(j.output?info('Entrega sugerida',j.output):'')+(j.req?info('Requisitos e condições',j.req):'')+
 (j.action&&rPhase(j)!=='Encerrado'&&!rDone(j)?info('Próximo passo',j.action):'')+
 '<form id="detail" data-id="'+esc(j.id)+'">'+label('Minha etapa',opt('status',rStates,rStatus(j)))+(j.checkpoint?label('Acompanhamento do prazo docente',opt('checkpoint',['A verificar','Verificado'],m.checkpoint)):'')+label('Comprovante ou produção','<input name="evidence" maxlength="500" placeholder="Referência, nome do arquivo ou DOI" value="'+esc(m.evidence)+'">')+
 label('Anotações','<textarea rows="3" name="notes" placeholder="Dúvidas, revisão e próximas ações">'+esc(m.notes)+'</textarea>')+
 '<p class="hint">Os registros ficam neste dispositivo. Use a cópia em Preferências para transferi-los. Registre no Lattes apenas atividades comprovadas.</p><div class="inline"><button class="primary">Salvar acompanhamento</button>'+(j.manual?bt('editradar','Editar cadastro','Pencil','border',j.id):'')+'</div></form>',j.org)
}
function radarForm(j={}){
 const field=(k,t,type='text',req=false)=>label(t,'<input type="'+type+'" name="'+k+'" value="'+esc(j[k])+'" '+(req?'required ':'')+(type==='number'?'min="0" step=".01"':'')+'>')
 show(j.id?'Editar oportunidade':'Nova oportunidade','<form id="createRadar" data-id="'+esc(j.id)+'">'+field('title','Nome','text',true)+field('org','Instituição','text',true)+'<div class="formGrid">'+label('Tipo',opt('type',rTypes,j.type))+label('Formato',opt('mode',['Online','Híbrido','Presencial','A confirmar'],j.mode))+field('field','Área','text',true)+field('price','Custo em reais, se conhecido','number')+label('Prazo de',opt('stage',['Inscrição','Submissão'],j.stage))+field('end','Data limite','date')+field('when','Início da atividade','date')+field('until','Último dia','date')+'</div>'+field('url','Link da fonte','url',true)+field('work','Contribuição para a formação')+field('output','Entrega sugerida')+field('action','Próximo passo')+'<button class="primary">Salvar oportunidade</button></form>','Apenas neste dispositivo')
}
function saveRadar(v,id){
 if(!safe(v.url)||!v.title.trim()||!v.org.trim()||!v.field.trim()){notify('Confira o nome, a instituição, a área e o link da fonte.');return}
 if(v.until&&(!v.when||v.until<v.when)){notify('Confira as datas de realização.');return}
 const o={...v,id:id||'manual-'+crypto.randomUUID(),price:v.price===''?null:Number(v.price),flow:v.end?'Prazo':'Sob consulta',manual:true,checked:today()}
 save(s=>{s.radarCustom=[o,...(s.radarCustom||[]).filter(j=>j.id!==id)]},'Cadastro salvo',()=>{go('radar',[...initial.radar]);radarDetail(o)})
}
function agenda(n){
 let days=jobs().filter(j=>status(j)!=='Descartado'&&!j.suspended&&(!n||(above(j)&&j.fit!=='Incompatível'&&j.fit!=='Futuro')||tracked(j))).flatMap(j=>[[j.start,'Início das inscrições'],[j.end,'Fim das inscrições'],[j.test,'Prova prevista']].filter(([d,s])=>d&&(s==='Fim das inscrições'?active(j)&&!tracked(j):s==='Início das inscrições'?openStatus(j)==='Em breve':d.slice(0,10)>=today()&&(active(j)||tracked(j)))).map(([d,s])=>({j,d,s}))).sort((a,b)=>a.d.slice(0,10).localeCompare(b.d.slice(0,10))||score(a.j)-score(b.j)||a.d.localeCompare(b.d))
 days=days.concat(rAgenda()).sort((a,b)=>a.d.localeCompare(b.d))
 days=days.filter(({j,d,s},i)=>days.findIndex(x=>x.j.org===j.org&&x.s===s&&x.d===d&&(j.org==='SEDUC-SP'||j.id===x.j.id))===i)
 return '<div class="events">'+(days.slice(0,n||100).map(({j,d,s})=>bt('open','<div class="cal"><b>'+d.slice(8,10)+'</b><small>'+months[Number(d.slice(5,7))-1]+'</small></div><div class="copy"><b>'+esc(j.org)+' · '+(j.type?esc(s):s==='Prova prevista'?'Prova':s.startsWith('Início')?'Abertura':'Inscrições')+'</b><span>'+(n?esc(j.title):esc(j.title)+' · '+s+' · '+d.slice(0,4))+timed(d)+(s==='Prova prevista'&&j.period?' · '+esc(j.period):'')+'</span></div>'+(!n?dot(j.type||j.fit,flags[grades.indexOf(j.fit)]):''),'','event',j.id)).join('')||empty())+'</div>'
}
function empty(msg='Nenhum resultado com estes filtros.'){return '<div class="empty">'+ic('SearchX',25)+'<p>'+msg+'</p></div>'}
function bars(arr){let max=Math.max(goal(),...arr.map(x=>x.value));return '<div class="bars">'+arr.map(v=>'<a href="'+safe(v.url)+'" target="_blank" rel="noopener noreferrer" title="Abrir fonte · '+v.hours+' h semanais"><span>'+esc(v.title)+'</span><div><i style="width:'+v.value*100/max+'%"></i><u style="left:'+goal()*100/max+'%"></u></div><b>'+amt(v.value)+'</b></a>').join('')+'<small><i></i> Meta de '+amt(goal())+' brutos/mês</small></div>'}
function degree(){
 const d=state.degree,n=state.goals.length,done=state.goals.filter(g=>g.done).length,fraction=d?Number(d.percent):n?Math.round(done*100/n):0
 return '<div class="degree"><div class="ring" style="background:conic-gradient(#248971 '+fraction+'%,#ecf1ee 0)"><b>'+(d||n?fraction+'%':ic("GraduationCap",28))+'</b></div><div><b>'+(d?esc(d.title):n?done+' de '+n+' metas concluídas':'Monte seu plano')+'</b><p>'+(d?esc(d.credits):chosen().length+' de 2 cursos em comparação')+'</p><span>'+(d?esc(d.extra):'Registros deste navegador')+'</span></div></div>'
}
function label(t,s){return '<label><span>'+t+'</span>'+s+'</label>'}
function searchbar(list){return '<div class="tools"><label class="search">'+ic('Search',17)+'<input id="query" aria-label="Pesquisar" placeholder="Buscar no painel" value="'+esc(query)+'"></label>'+list.map((l,i)=>'<select aria-label="'+l[0]+'" data-filter="'+i+'">'+options(l,filters[pg][i])+'</select>').join('')+bt('reset','','RotateCw','square','','aria-label="Limpar filtros" title="Limpar filtros"')+'</div><div id="results"></div>'}
function clashes(){
 let byDay={}
 for(let j of jobs().filter(j=>j.test&&j.test>=today()&&(compatible(j)||tracked(j))&&status(j)!=='Descartado')){
 let a=byDay[j.test]??=[];if(!a.some(o=>o.org===j.org&&o.title===j.title))a.push(j)}
 return Object.entries(byDay).filter(([,a])=>a.length>1).map(([day,a])=>'<div class="clash">'+ic("CalendarClock",20)+'<div><b>Provas no mesmo dia · '+dt(day)+'</b><p>'+a.map(j=>esc(j.org)+' ('+esc(j.period||"turno a confirmar")+')').join(' e ')+'. Confira os locais e o tempo entre os portões.</p></div></div>').join('')
}
function jobPage(){
 filters[pg]??=[...initial[pg]]
 let track=pg==='track'
 return '<div class="intro"><div><h2>'+(track?'Minhas candidaturas':'Oportunidades no setor público')+'</h2><p>'+(track?'Registre a etapa, a taxa e suas anotações. Tudo fica salvo neste navegador.':'São Paulo · Corte de R$ 2.500 brutos. Valores não publicados ficam sinalizados.')+'</p></div><div class="inline">'+bt('agenda','Agenda','CalendarDays','border')+bt('export','CSV','Download','border')+'</div></div>'+
 clashes()+(track?'<div class="steps">'+[['Tenho interesse','Interesse'],['Inscrito','Inscrito'],['Prova feita','Prova feita'],['Aprovado','Aprovado'],['Convocado','Convocado']].map(([s,t])=>bt('step','<strong>'+jobs().filter(j=>status(j)===s).length+'</strong>'+t,'',filters.track[0]===s?'selected':'',s)).join('')+'</div>':'')+
 searchbar(track?[['Todas as etapas',...statuses]]:[['Todos os vínculos',...new Set(jobs().map(x=>x.regime))],['Requisitos',...grades],['Abertas e futuras','Aberto','Em breve','Encerrado','Suspenso','Todas as datas'],['Acima de R$ 2.500','Atinge a meta','Qualquer salário'],['Prioridade','Prazo','Maior salário','Favoritos']])+
 '<p class="hint">'+(track?'“Não informado” indica que ainda não há registro da sua decisão. Inscrições em duas modalidades do mesmo edital podem compartilhar a mesma taxa.':'“Compatível” indica escolaridade de nível médio na triagem inicial. Confira todos os requisitos antes de pagar. As duas modalidades de Física da SEDUC fazem parte do mesmo edital. Datas sem hora pedem conferência na banca.')+'</p>'+footnote()}
function filtered(){
 let f=filters[pg]||[], match=j=>plain([j.title,j.org,j.place,j.field,j.mode,j.regime,j.ref,j.req,j.work,j.action,j.source,j.degree,j.term,j.title==='Análise e Desenvolvimento de Sistemas'?'ADS':'',mark(j).notes].join(' ')).includes(plain(query.trim()))
 if(pg==='courses')return courseFilter(f,match)
 return jobs().filter(j=>match(j)&&(pg==='track'?f[0]===initial.track[0]||status(j)===f[0]:(f[0]===initial.jobs[0]||f[0]===j.regime)&&(f[1]===initial.jobs[1]||f[1]===j.fit)&&(f[2]===initial.jobs[2]?active(j):f[2]==='Todas as datas'||f[2]===openStatus(j))&&(f[3]===initial.jobs[3]?above(j):f[3]==='Qualquer salário'||j.max>=goal())&&(f[4]!=='Favoritos'||fav(j)))).sort((a,b)=>f[4]==='Maior salário'?b.max-a.max:f[4]==='Prazo'?(a.end||'').localeCompare(b.end||''):score(a)-score(b))
}
function book(j){return bt('fav','','Bookmark','plain'+(fav(j)?' saved':''),j.id,'aria-label="Favoritar '+esc(j.title)+'" aria-pressed="'+fav(j)+'"')}
function results(){if(pg==='radar')return radarResults()
 if(!$('#results'))return
 let arr=filtered(),track=pg==='track'
 $('#results').innerHTML='<div class="count">'+arr.length+(arr.length===1?' resultado':' resultados')+'</div>'+(!arr.length?empty()+bt('reset','Limpar filtros','','border'):pg==='courses'?courseRows(arr):'<div class="tablewrap"><table><thead><tr><th>Cargo e órgão</th>'+(track?'<th>Etapa</th><th>Taxa</th><th>Prova</th><th>Registro</th>':'<th>Salário mensal</th><th>Inscrições</th><th>Requisitos</th><th>Etapa</th>')+'<th></th></tr></thead><tbody>'+arr.map(j=>'<tr data-act="open" data-id="'+esc(j.id)+'"><td>'+bt('open',badgeOrg(j)+'<div class="copy"><b>'+esc(j.title)+'</b><span>'+esc(j.org)+' · '+esc(j.regime)+'</span></div>','','job',j.id)+'</td>'+(track?'<td>'+stepper(j)+'</td><td>'+cash(j.fee)+'<small>'+esc(mark(j).fee||'Sem registro')+'</small></td><td>'+dt(j.test)+'<small>'+esc(j.period)+'</small></td><td><span class="note">'+esc(mark(j).notes||'Adicionar nota')+'</span></td>':'<td><b>'+cash(j.max)+'</b><small>'+((j.min&&j.min!==j.max)?'desde '+cash(j.min)+' · ':'')+esc(j.hours)+'</small></td><td>'+(openStatus(j)==='Em breve'?'Abre '+dt(j.start):dt(j.end))+'<small>'+openStatus(j)+timed(openStatus(j)==='Em breve'?j.start:j.end)+'</small></td><td>'+dot(j.fit,flags[grades.indexOf(j.fit)])+'</td><td>'+stepper(j)+'</td>')+'<td>'+book(j)+'</td></tr>').join('')+'</tbody></table></div>')}
function stepper(j){return '<select aria-label="Etapa de '+esc(j.title)+'" data-step="'+esc(j.id)+'">'+options(statuses,status(j))+'</select>'}
const courseChannel=j=>j.kind?'Manual':j.source||(/querobolsa\.com\.br/i.test(j.url)?'Quero Bolsa':'Direto')
const zones=/rio pequeno|butanta|pinheiros|sumare|vila leopoldina|agua branca|barra funda|lapa|perdizes/i
const west=j=>zones.test(plain(j.place))
const needsQuote=j=>!!j.stale||!!(j.until&&today()>j.until)
const priceLabel=j=>needsQuote(j)?'Revalidar':j.price==null?'Sob consulta':j.rate||'Por mês'
const degreeLabel=j=>j.semesters?j.semesters+' semestres':'Duração a confirmar'
const budgetable=j=>j.price!=null&&!needsQuote(j)&&!j.closed
const flaggedPrice=j=>j.discounts?.length>1?Math.round(j.standard*(100-Math.min(...j.discounts)))/100:null
const courseLinks=[
 ['quero-bolsa','Quero Bolsa',4,'Quero Bolsa'],
 ['anhanguera','Anhanguera',5,'Anhanguera'],
 ['uninove','UNINOVE',5,'UNINOVE'],
 ['oeste','Zona Oeste',7,'Zona Oeste'],
 ['ensino','Licenciaturas',8,'Licenciatura'],
 ['ead','Só EaD',0,'Somente EaD']
]
function coursePreset(key){
 const p=courseLinks.find(x=>x[0]===key)
 if(key==='curtos'){
  const result=[...initial.courses]
  result[6]='Até 3 anos';result[9]='2027/1'
  return result
 }
 if(!p)return key==='todos'?['Todos os formatos',...initial.courses.slice(1)]:[...initial.courses]
 const v=[...initial.courses]
 v[0]='Todos os formatos'
 v[p[2]]=p[3]
 return v
}
function courseFilter(f,match){
 return courses().filter(j=>!j.closed&&match(j)
   &&(f[0]==='Todos os formatos'||j.mode===(f[0]==='Somente EaD'?'EaD':f[0]))
   &&(f[1]===initial.courses[1]||j.field===f[1])
   &&(f[2]===initial.courses[2]||(f[2]==='A cotar'?!budgetable(j):budgetable(j)&&j.price<=(f[2]==='Até R$ 150'?150:budget())))
   &&(f[3]!=='Favoritos'||fav(j))&&(f[4]===initial.courses[4]||courseChannel(j)===f[4])
   &&(f[5]===initial.courses[5]||j.org===f[5])
   &&(f[6]===initial.courses[6]||j.semesters&&j.semesters<=(f[6]==='Até 2 anos'?4:6))
   &&(f[7]===initial.courses[7]||west(j))
   &&(f[8]===initial.courses[8]||j.degree===f[8])
   &&(f[9]===initial.courses[9]||j.term===f[9])
 ).sort((a,b)=>f[3]==='Menor preço'?Number(budgetable(b))-Number(budgetable(a))||(a.price??Infinity)-(b.price??Infinity):f[3]==='Menor duração'?(a.semesters||100)-(b.semesters||100):0)
}
function courseTools(f){
 const all=courses().filter(c=>!c.closed),unique=key=>Array.from(new Set(all.map(j=>j[key]).filter(Boolean))).sort((a,b)=>a.localeCompare(b,'pt-BR'))
 const lists=[['Somente EaD','Todos os formatos','Semipresencial','Presencial'],['Todas as áreas',...unique('field')],['Qualquer valor','Até R$ 150','No orçamento','A cotar'],['Recomendação','Menor preço','Menor duração','Favoritos'],['Todos os canais','Quero Bolsa','Direto','Manual'],['Todas as faculdades',...unique('org')],['Toda duração','Até 2 anos','Até 3 anos'],['Todos os polos','Zona Oeste'],['Todos os graus',...unique('degree')],['Todo ingresso','2027/1','Início imediato']]
 const select=i=>'<select data-filter="'+i+'" aria-label="'+['Modalidade','Área','Preço','Ordenar','Canal','Faculdade','Duração','Região','Grau','Ingresso'][i]+'" class="'+(f[i]!==initial.courses[i]?'applied':'')+'">'+options(lists[i],f[i])+'</select>'
 const keys=[3,4,6,7,8,9],n=keys.filter(i=>f[i]!==initial.courses[i]).length
 return '<div class="courseTools"><div class="shortcuts">'+courseLinks.map(([slug,label,i,v])=>{
  let on=f[i]===v
  return bt('coursePreset',label+' <span>'+all.filter(j=>slug==='ead'?j.mode==='EaD':slug==='oeste'?west(j):slug==='ensino'?j.degree===v:slug==='quero-bolsa'?courseChannel(j)===v:j.org===v).length+'</span>','',on?'active':'',on?(slug==='ead'?'todos':'reset'):slug,'aria-pressed="'+on+'"')
 }).join('')+'</div><div class="finder"><label class="search">'+ic('Search',17)+'<input id="query" aria-label="Pesquisar graduações" placeholder="Curso, faculdade ou bairro" value="'+esc(query)+'"></label>'+[5,0,1,2].map(select).join('')+bt('reset','','RotateCw','square','','aria-label="Limpar filtros" title="Limpar filtros"')+'</div><details class="advanced" '+(n||filters.advanced?'open':'')+'><summary>'+ic('SlidersHorizontal',16)+' Mais filtros e ordenação'+(n?' · '+n+' ativos':'')+ic('ChevronDown',16)+'</summary><div>'+keys.map(select).join('')+'</div></details></div><div id="results"></div>'
}
function compareCourses(){
 const arr=chosen()
 if(!arr.length)return ''
 const incomplete=arr.some(j=>!budgetable(j)),total=arr.reduce((s,j)=>s+(j.price||0),0),rest=budget()-total
 const projected=arr.reduce((s,j)=>s+(flaggedPrice(j)??j.price??0),0)
 const warn=!incomplete&&projected>total+.01
 return '<section class="compare"><div><small>Simulação mensal inicial</small><h2>'+(incomplete?'A cotar':cash(total))+' <span>de '+amt(budget())+'</span></h2>'+(incomplete?'<p>Falta confirmar uma mensalidade.</p>':'<progress max="'+budget()+'" value="'+total+'"></progress><p class="'+(rest<0?'danger':'')+'">'+(rest>=0?'Saldo de ':'Excede em ')+cash(Math.abs(rest))+' antes de taxas</p>')+'</div><div class="choices">'+[0,1].map(i=>arr[i]?bt('compare','<div><b>'+esc(arr[i].title)+'</b><small>'+esc(arr[i].org)+' · '+cash(arr[i].price)+'</small></div>'+ic('X',16),'','chosen',arr[i].id,'aria-label="Retirar '+esc(arr[i].title)+'"'):'<div class="placeholder">'+ic('Plus',15)+' Escolha mais um curso</div>').join('')+'</div></section>'+
 (warn?'<p class="rateWarn">Com os menores descontos indicados, o cenário sobe para <b>'+cash(projected)+'</b> por mês'+(projected>budget()?', acima do orçamento':'')+'. Estimativa com os preços-base atuais, sem reajustes ou taxas. Confirme os semestres no contrato.</p>':'')+
 (arr.some(j=>j.org==='UNINOVE')?'<p class="rateWarn">O preço promocional da UNINOVE se refere a 2027/1. Peça o valor de 2027/2.</p>':'')
}
function coursePage(){
 filters.courses??=coursePreset(location.hash.split('/')[1])
 const all=courses().filter(c=>!c.closed)
 return '<div class="intro offerIntro"><div><h2>Graduações e bolsas</h2><p>'+all.length+' opções em '+new Set(all.map(c=>c.org)).size+' instituições · Compare até dois cursos.</p></div>'+bt('scholar','Bolsas e ENEM','Award','border')+'</div>'+
 compareCourses()+courseTools(filters.courses)+
 '<p class="hint">Valores anunciados, sujeitos a confirmação. Confira taxas, reajustes, polo e atividades presenciais. A Zona Oeste usa o bairro indicado na oferta. '+link('https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/decreto/d12456.htm','Regras de EaD')+'</p>'+footnote()
}
function courseRows(list){
 return '<div class="courseList offers">'+list.map(j=>{
 const channel=courseChannel(j),isQB=channel==='Quero Bolsa',later=flaggedPrice(j)
 const note=needsQuote(j)?'Revalidar oferta':j.price==null?'Solicite cotação':later&&later>budget()?'Pode ultrapassar a meta':j.discounts?'Desconto variável':j.degree==='Grau a confirmar'?'Conferir diploma':j.org==='UNINOVE'?'Promoção de 2027/1':j.shift||''
 return '<article data-act="open" data-id="'+esc(j.id)+'"><div class="courseCopy"><div class="offerIssuer"><b>'+esc(j.org)+'</b><span class="'+(isQB?'qb':'direct')+'">'+esc(channel)+'</span></div>'+bt('open',esc(j.title),'','textBtn',j.id)+'<div class="offerMeta">'+esc([j.mode,j.degree,degreeLabel(j),j.term].filter(Boolean).join(' · '))+'</div><div class="offerPlace">'+ic('MapPin',14)+esc(j.place||'Polo a confirmar')+'</div></div><div class="pay"><small>'+esc(priceLabel(j))+'</small><b>'+(j.price==null?'A cotar':cash(j.price))+'</b>'+(note?'<small class="condition">'+esc(note)+'</small>':'')+'</div><div class="offerAction">'+bt('compare',mark(j).compare?'Comparando':'Comparar',mark(j).compare?'Check':'Plus',mark(j).compare?'selected':'border',j.id)+link(j.url,isQB?'Ver bolsa':'Ver curso','offerLink')+'</div>'+book(j)+'</article>'
 }).join('')+'</div>'
}
function courseConditions(j){
 const channel=courseChannel(j),later=flaggedPrice(j)
 let s=channel==='Quero Bolsa'?'A assinatura do Clube Quero e eventuais cobranças de manutenção ficam fora da mensalidade. Confirme o custo total antes de pagar.':'Confirme a turma, o polo e as condições de renovação.'
 if(later)s+=' O anúncio indica descontos por semestre de '+j.discounts.map(d=>String(d).replace('.',',')+'%').join(' → ')+'. Com o menor deles e a base atual de '+cash(j.standard)+', a estimativa é '+cash(later)+' por mês, sem reajustes.'
 if(needsQuote(j))s='Preço de referência. A validade para novas matrículas precisa ser reconfirmada. '+s
 return info('Condições da oferta',s)
}
function market(){return '<div class="intro"><div><h2>Referências de renda</h2><p>Valores brutos mensais, sem projeção de salário individual. Clique nas barras para abrir as fontes.</p></div></div>'+
 '<div class="box">'+sectionTitle('Média salarial no Brasil')+'<p class="sub">CLT · 12 meses até outubro de 2026 · Portal Salário com dados do CAGED</p>'+bars(data.market)+'<div class="line"></div><div class="tablewrap"><table><thead><tr><th>Ocupação</th><th>Média nacional</th><th>Horas / semana</th><th>Amostra</th><th>São Paulo capital</th></tr></thead><tbody>'+data.market.map((j,i)=>'<tr><td>'+link(j.url,esc(j.title))+'</td><td>'+cash(j.value)+'</td><td>'+j.hours+' h</td><td>'+j.sample.toLocaleString("pt-BR")+'</td><td>'+({1:link("https://www.salario.com.br/profissao/programador-de-sistemas-de-informacao-cbo-317110/sao-paulo-sp/","R$ 8.561,71 · 41 h"),3:link("https://www.salario.com.br/profissao/desenhista-industrial-grafico-designer-grafico-cbo-262410/sao-paulo-sp/","R$ 6.015,12 · 42 h")}[i]||'Sem recorte')+'</td></tr>').join('')+'</tbody></table></div><p class="hint">Amostras de admissões e desligamentos. Jornadas e níveis de experiência variam. Os dados não medem concursos nem renda de freelancers. Consulta de 19/12/2026.</p></div>'+
 '<section class="box below">'+sectionTitle('Editais e meta de renda')+'<p class="sub">Maior jornada publicada de cada seleção aberta ou futura, inclusive as condicionadas a diploma ou lotação. A PM inclui adicionais.</p>'+bars(jobs().filter(j=>active(j)&&j.max&&safe(j.url)).map(j=>({...j,value:j.max,title:j.org+' · '+j.hours})).sort((a,b)=>b.value-a.value))+'</section>'}
const milestones=[
 ['Concursos','Conferir os próximos prazos','Compare o salário bruto, a jornada e o local. Verifique a escolaridade e os documentos exigidos antes de pagar uma taxa.'],
 ['Estudos','Combinar trabalho e formação','Reserve os horários fixos de trabalho, aulas e deslocamentos. Confira os estágios e compromissos presenciais de cada semestre.'],
 ['Graduações','Comparar duas opções','Considere mensalidade, possíveis reajustes e idas ao polo. Confira quais diplomas aparecem nos editais de interesse.'],
 ['Pesquisa','Planejar uma entrega','Escolha um projeto de pesquisa ou de ensino. Defina o próximo resultado que pode ser apresentado e registre uma meta.']
]
function plan(){return '<div class="intro"><div><h2>Plano de carreira e formação</h2><p>Crie metas aqui ou importe o plano do Mac em Preferências.</p></div>'+bt('newgoal','Nova meta','Plus','border')+'</div>'+radarSummary()+'<div class="columns"><div class="box timeline">'+sectionTitle('Trajetória proposta')+(state.formation||milestones).map(([d,t,p])=>'<article><small>'+esc(d)+'</small><h3>'+esc(t)+'</h3><p>'+esc(p)+'</p></article>').join('')+'</div><div><div class="box">'+sectionTitle('Formação')+degree()+'<p class="hint">Sua cópia pessoal fica salva somente neste navegador. Para transferir os dados, use a cópia JSON em Preferências.</p>'+bt("settings","Abrir preferências","Settings2","border")+'</div><div class="box below">'+sectionTitle('Minhas metas')+(state.goals.map((g,i)=>'<div class="goal">'+bt('checkgoal',esc(g.text),g.done?'CircleCheck':'CircleDashed',g.done?'done':'',i)+bt('editgoal','','Pencil','plain',i,'aria-label="Editar meta"')+'</div>').join('')||'<p>Adicione suas decisões e acompanhe o que já foi feito.</p>')+'<form id="notes">'+label('Notas pessoais','<textarea name="notes" rows="5">'+esc(state.notes)+'</textarea>')+'<button class="border">Salvar notas</button></form></div></div></div>'}
function alerts(){return '<div class="intro"><div><h2>Busca diária</h2><p>Concursos, graduações, cursos, congressos e pesquisa</p></div>'+bt('reload','Atualizar painel','RefreshCw','border')+'</div><div class="columns"><div class="box">'+sectionTitle('Histórico de buscas')+radarSummary()+data.runs.map(r=>'<article class="log"><h3>'+short(r.day)+'</h3><p>'+esc(r.note)+'</p><p class="sub">'+esc(r.coverage)+'</p>'+[...new Set([...(r.new||[]),...(r.changes||[])])].map(id=>{let j=get(id);return j?bt("open",esc(j.org+' · '+j.title)+ic('ChevronRight',15),'','logline',id):''}).join('')+'</article>').join('')+'</div><div><div class="box">'+sectionTitle('Catálogo público')+dot('Concursos e graduações · '+dt(data.runs[0].day),'green')+'<p>As novas ofertas aparecem depois de cada publicação. Consulte o edital antes de se inscrever.</p><p>Suas marcações ficam neste navegador. Faça uma cópia em Preferências antes de mudar de aparelho ou limpar os dados do site.</p></div><div class="box below">'+sectionTitle('Prazos','agenda','Todos')+agenda(3)+'</div></div></div>'}
function settings(){return '<div class="columns"><section class="box">'+sectionTitle('Critérios pessoais')+'<form id="prefs">'+label('Meta mensal bruta em reais','<input name="target" type="number" min="1" max="1000000" required value="'+goal()+'">')+label('Teto mensal para graduações em reais','<input name="limit" type="number" min="1" max="100000" required value="'+budget()+'">')+label('Minhas observações sobre a busca','<textarea rows="3" name="credentials" placeholder="Informe somente critérios de formação e localidade">'+esc(state.settings.credentials||'')+'</textarea>')+'<button class="primary">Salvar critérios</button></form></section><div><div class="box">'+sectionTitle('Seus dados')+'<p>Inscrições, metas e notas ficam neste navegador. A cópia JSON serve para transferir seus dados entre aparelhos. Se importar o arquivo do Mac, ele também traz o plano de formação. Não há sincronização automática.</p>'+bt('backup','Baixar cópia dos registros','Download','border')+bt('loadBackup','Importar cópia JSON','FileDown','border')+'<input type="file" accept=".json,application/json" id="backupFile" class="backupFile"><p class="hint">O arquivo JSON inclui suas notas pessoais. Guarde-o em local privado.</p>'+bt('exportAll','Exportar concursos em CSV','FileDown','border')+'</div><div class="box below">'+sectionTitle('Fontes e limites')+'<p>Datas e preços têm data de consulta. Confirme os documentos, o polo e as condições antes de qualquer pagamento. Não há inscrições ou compras automáticas.</p>'+link('https://emec.mec.gov.br/','Cadastro e-MEC')+' · '+link('https://imagens.usp.br/praca-do-relogio/','Referência da ilustração')+' · '+link(new URL('lucide.txt',location.href).href,'Ícones Lucide')+'</div></div></div>'}
function show(t,html,over='Horizonte'){
 document.body.append($('#toast'));dlg.innerHTML='<div class="modalHead"><div><small>'+esc(over)+'</small><h2>'+esc(t)+'</h2></div>'+bt('close','','X','square','','aria-label="Fechar"')+'</div><div class="modalBody">'+html+'</div>';if(!dlg.open)dlg.showModal();dlg.scrollTop=0
}
function get(id){return [...jobs(),...courses(),...radarItems()].find(x=>x.id===id)}
function info(h,p){return '<h3>'+esc(h)+'</h3><p>'+esc(p)+'</p>'}
function detail(j){
 if(!j)return
 if(j.type)return radarDetail(j)
 const job=!!j.regime,m=mark(j),pairs=job?[['Remuneração',wage(j,true)],['Jornada',j.hours],['Período',dt(j.start)+' a '+dt(j.end)+timed(j.end)],['Taxa',cash(j.fee)],['Vagas',j.places],['Prova prevista',dt(j.test)+(j.period?' · '+j.period:'')]]:[[priceLabel(j),j.price==null?'A cotar':cash(j.price)],['Canal',courseChannel(j)],['Ingresso',j.term||'A confirmar'],['Referência sem bolsa',j.standard?cash(j.standard):'A confirmar'],['Duração',j.semesters?j.semesters+' semestres':'A confirmar'],['Formato',j.mode],['Grau',j.degree]]
 show(j.title,'<div class="inline">'+(job?dot(j.fit,flags[grades.indexOf(j.fit)])+dot(openStatus(j))+dot(j.regime):dot(j.field,'green')+bt('compare',m.compare?'Retirar da comparação':'Comparar',m.compare?'Check':'Plus','border',j.id))+book(j)+'</div><p>'+esc([j.ref,j.place].filter(Boolean).join(' · '))+'</p><div class="details">'+pairs.map(([h,v])=>'<div><small>'+h+'</small><b>'+esc(v)+'</b></div>').join('')+'</div>'+
 (job?info('Requisitos',j.req):courseConditions(j))+info(job?'O que você faria':'Conexão com seu plano',j.work)+info('Antes de decidir',j.action)+
 '<div class="inline">'+link(j.url,job?'Ver edital ou fonte':courseChannel(j)==='Quero Bolsa'?'Ver no Quero Bolsa':'Ver na faculdade','primary')+(j.amend?link(j.amend,'Retificação','border'):'')+(job?link(j.apply,'Página da seleção','border'):link(j.listing,'Outros polos','border')+link(j.official,'Ver na faculdade','border')+link(j.rules,'Regulamento','border'))+'</div><p class="sub">Conferência em '+dt(j.checked)+' · '+(j.kind?'Registro manual':'Catálogo público')+'</p>'+
 '<form id="detail" data-id="'+esc(j.id)+'">'+(job?'<div class="formGrid">'+label('Minha etapa',opt('status',statuses,status(j)))+label('Pagamento',opt('fee',['Sem registro','Pendente','Pago','Isenção solicitada','Isento','Sem taxa'],m.fee))+'</div>':label('Situação',opt('status',['Pesquisando','Pedir cotação','Cotação recebida','Matriculado','Descartado'],m.status)))+
 label('Anotações','<textarea rows="3" name="notes" placeholder="Documentos, contatos e próximos passos">'+esc(m.notes)+'</textarea>')+'<div class="inline"><button class="primary">Salvar acompanhamento</button>'+(j.kind?bt('edit','Editar cadastro','Pencil','border',j.id):'')+'</div></form>',j.org)
}
function scholar(){show('Bolsas e condições',info('UNINOVE · 2027/1','O edital admite ENEM de 2015 a 2025 para dispensar a redação do processo seletivo. A campanha de isenção da primeira parcela, até 22/12/2026 em polos próprios participantes, pede antecipar a segunda. Consulte as mensalidades de 2027/2.')+link('https://portal.uninove.br/ofertas/promocao/ead-2027-01-1','Regulamento da UNINOVE')+info('Canal de contratação','O Quero Bolsa não listava bolsas EaD da UNINOVE em 19/12/2026. As referências dessa faculdade foram consultadas no canal direto. Compare sempre o mesmo polo, turno e modalidade.')+link('https://querobolsa.com.br/uninove/cursos/a-distancia-ead','Consultar o Quero Bolsa')+info('Gran Faculdade','Aceita edições desde 2009. O percentual de 2027 não está confirmado. Compare a bolsa do ENEM com o preço promocional direto.')+link('https://faculdade.grancursosonline.com.br/formas-de-ingresso/enem/','Ingresso pelo ENEM')+info('Quero Bolsa e Educa Mais Brasil','Peça o valor total em seis meses. Inclua a assinatura, eventual manutenção, ida ao polo e renovação. No Educa Mais a renovação é semestral.')+link('https://querobolsa.com.br/central-de-ajuda/financeiro-e-regras/pagamento-assinatura-manutencao-desconto','Regras do Quero Bolsa')+' · '+link('https://www.educamaisbrasil.com.br/taxa-de-manutencao','Educa Mais')+info('Filtros importantes','O ProUni não permite a concessão a matriculado em instituição pública gratuita. A oferta da Cruzeiro do Sul com desconto de 25% pelo ENEM em 2027/1 é presencial, fora do filtro. A legislação prevê atividades presenciais inclusive no EaD. Confirme o polo e sua frequência.')+link('https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2022/lei/l14350.htm','Lei 14.350')+' · '+link('https://www.cruzeirodosulvirtual.com.br/wp-content/uploads/2026/10/Regulamento-Descontos-Comerciais-27.1.pdf','Regulamento 2027/1')+' · '+link('https://emec.mec.gov.br/','e-MEC'))}
function addForm(kind,j={}){
 let job=kind==='job',field=(k,t,type='text',required=false)=>label(t,'<input name="'+k+'" type="'+type+'" value="'+esc(j[k]||'')+'" '+(required?'required ':'')+(type==='number'?'step="0.01" min="0"':'')+'>')
 show((j.id?'Editar ':'Adicionar ')+(job?'concurso':'graduação'),'<form id="create" data-kind="'+kind+'" data-id="'+esc(j.id)+'">'+field('title',job?'Cargo':'Curso','text',true)+'<div class="formGrid">'+field('org','Instituição','text',true)+field('place','Local ou polo')+(job?
 label('Vínculo',opt('regime',['Efetivo','CLT','Temporário','Militar','Outro'],j.regime))+label('Requisitos',opt('fit',['Verificar',...grades.filter(s=>s!=='Verificar')],j.fit))+field('max','Salário bruto (R$)','number')+field('hours','Jornada')+field('start','Início','date')+field('end','Fim da inscrição','date',true)+field('test','Prova','date')+field('fee','Taxa (R$)','number')+field('places','Vagas')+field('ref','Edital'):
 label('Formato',opt('mode',['EaD','Semipresencial','Presencial'],j.mode))+label('Área',opt('field',['Ensino','Tecnologia','Dados','Arte','Outra'],j.field))+field('price','Mensalidade (R$)','number',true)+field('semesters','Duração em semestres','number')+field('degree','Grau'))+'</div>'+field('url','Link da fonte','url')+(job?field('req','Requisitos do edital')+field('apply','Página da seleção','url'):'')+field('work',job?'Atividades':'Conteúdo')+field('action','O que verificar')+'<button class="primary">Salvar cadastro</button></form>')
}
function goalForm(id){show('Meta pessoal','<form id="goal" data-id="'+id+'">'+label('O que você quer alcançar?','<textarea name="text" required maxlength="500" rows="4">'+esc(state.goals[id]?.text)+'</textarea>')+'<button class="primary">Salvar meta</button></form>')}
function download(name,s,type){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([s],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)}
function csv(list){
 let line=['Instituição','Cargo','Vínculo','Local','Salário mínimo','Salário máximo','Horas','Vagas','Requisitos','Início','Fim','Prova','Turno','Taxa','Etapa','Pagamento','Notas','Fonte']
 let values=[line,...list.map(j=>[j.org,j.title,j.regime,j.place,j.min,j.max,j.hours,j.places,j.req,j.start,j.end,j.test,j.period,j.fee,status(j),mark(j).fee,mark(j).notes,j.url])]
 download('concursos-'+today()+'.csv','\ufeff'+values.map(arr=>arr.map(v=>'"'+String(typeof v==='number'?String(v).replace('.',','):v??'').replace(/^([\s]*[=+@-])/,"'$1").replaceAll('"','""')+'"').join(';')).join('\r\n'),'text/csv;charset=utf-8')
}
function globalSearch(value){let a=[...jobs(),...courses(),...radarItems()].filter(j=>plain([j.title,j.org,j.ref,j.place,j.work,j.field,j.regime,j.source,j.degree,j.term,j.type,j.stage,j.output,j.req].join(' ')).includes(plain(value)))
 $('#hits').innerHTML=a.map(j=>bt('open',ic(j.regime?'Landmark':'GraduationCap')+'<div class="copy"><b>'+esc(j.title)+'</b><span>'+esc(j.org)+' · '+esc(j.mode||openStatus(j))+'</span></div>'+ic('ChevronRight',16),'','logline',j.id)).join('')||empty()}
function updateMark(id,v,msg,cb){return save(s=>{s.marks[id]={...s.marks[id],...v,updated:today()}},msg,cb)}
document.addEventListener('click',async e=>{
 if(e.target===dlg){let b=dlg.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dlg.close();return}
 if(e.target.closest('nav a')){root.classList.remove('mobileOpen');if(e.target.closest('a').hash==='#courses'){e.preventDefault();filters.advanced=false;go('courses',[...initial.courses]);return}if(e.target.closest('a').hash==='#alerts')save(s=>s.settings.read=data.runs[0].day,'Histórico consultado')}if(e.target.closest('input,select,option,textarea,a'))return
 let b=e.target.closest('[data-act]');if(!b)return
 let {act:a,id}=b.dataset,j=get(id)
 if(a==='alerts'){go('alerts');if(state.settings.read!==data.runs[0].day)await save(s=>s.settings.read=data.runs[0].day,'Histórico consultado');return}
 if(nav.some(n=>n[0]===a)){let f=initial[a]?[...initial[a]]:null;if(a==='jobs'&&b.classList.contains('stat'))f[2]='Aberto';if(a==='courses'&&b.classList.contains('stat'))f[2]='No orçamento';go(a,f);return}
 if(a==='menu'){root.classList.toggle('mobileOpen');return}
 if(a==='close')dlg.close()
 if(a==='open')detail(j)
 if(a==='eligible'){let f=[...initial.jobs];f[1]='Compatível';go('jobs',f)}
 if(a==='coursePreset'||(a==='reset'&&pg==='courses')){
  const key=a==='reset'||id==='reset'?'':id
  filters.courses=coursePreset(key);query='';filters.advanced=false
  history.replaceState(null,'','#courses'+(key?'/'+key:''))
  render();return
 }
 if(a==='reset'){filters[pg]=[...initial[pg]];query='';render()}
 if(a==='step'){filters.track=[filters.track[0]===id?initial.track[0]:id];render()}
 if(a==='add')show('Adicionar ao painel','<div class="add">'+bt('newjob','Concurso ou processo seletivo','Landmark','border')+bt('newcourse','Graduação ou bolsa','GraduationCap','border')+bt('newradar','Curso, congresso ou pesquisa','Compass','border')+bt('newgoal','Meta pessoal','ListChecks','border')+'</div>')
 if(a==='newradar')radarForm()
 if(a==='editradar')radarForm(j)
 if(a==='rTab'){filters.radar=[...initial.radar];filters.radar[0]=id;query='';render();return}
 if(a==='newjob')addForm('job')
 if(a==='newcourse')addForm('course')
 if(a==='edit')addForm(j.kind,j)
 if(a==='newgoal')goalForm('')
 if(a==='editgoal')goalForm(id)
 if(a==='checkgoal')save(s=>s.goals[id].done=!s.goals[id].done)
 if(a==='scholar')scholar()
 if(a==='export'||a==='exportAll')csv(a==='export'?filtered():jobs())
 if(a==='backup')download('horizonte-'+today()+'.json',JSON.stringify({state,formation:state.formation,degree:state.degree},null,2),'application/json')
 if(a==='loadBackup')$('#backupFile').click()
 if(a==='confirmImport'&&pendingImport)await save(s=>{delete s.formation;delete s.degree;Object.assign(s,pendingImport)},'Cópia importada neste navegador',()=>{pendingImport=null;dlg.close()})
 if(a==='agenda')show('Agenda de oportunidades',clashes()+'<p>Horário de Brasília · Datas previstas conforme as fontes. Confirme eventuais retificações.</p>'+agenda())
 if(a==='fav'||a==='compare'){
   const scroll=a==='compare'&&!mark(j).compare&&!dlg.open&&pg==='courses'
   if(a==='compare'&&!mark(j).compare&&chosen().length>=2){notify('Retire um dos dois cursos antes de adicionar outro.');return}
   const before=dlg.open?Object.fromEntries(new FormData($('#detail'))):{}
   await updateMark(id,a==='fav'?{fav:!fav(j)}:{compare:!mark(j).compare},a==='compare'?'Comparação atualizada':'Painel atualizado',()=>{if(scroll)window.scrollTo(0,0);if(dlg.open){detail(j);for(let [k,v] of Object.entries(before))$('#detail').elements[k].value=v}})
 }
 if(a==='reload'){try{let fresh=await getData(true);data=fresh.catalog;state=fresh.state;render();notify('Catálogo atualizado')}catch{notify('Não foi possível atualizar.')}}
 if(a==='search'){show('Pesquisar no painel','<label class="search">'+ic('Search')+'<input id="global" placeholder="Buscar por tema, instituição ou edital"></label><div id="hits"></div>');globalSearch('');$('#global').focus()}
})
document.addEventListener('input',e=>{let el=e.target;if(el.id==='query'){query=el.value;results()}if(el.id==='global')globalSearch(el.value)})
document.addEventListener('change',e=>{let el=e.target;if(el.dataset.filter!=null){
 if(pg==='courses'){filters.advanced=!!$('.advanced')?.open;history.replaceState(null,'','#courses')}
 filters[pg][el.dataset.filter]=el.value;render()}if(el.dataset.step)updateMark(el.dataset.step,{status:el.value},'Etapa atualizada')})
document.addEventListener('submit',e=>{
 e.preventDefault()
 let f=e.target,v=Object.fromEntries(new FormData(f)),id=f.dataset.id
 if(f.id==='createRadar')return saveRadar(v,id)
 if(f.id==='detail')updateMark(id,v,'Acompanhamento salvo',()=>dlg.close())
 if(f.id==='notes')save(s=>s.notes=v.notes)
 if(f.id==='prefs')save(s=>Object.assign(s.settings,{...v,target:+v.target,limit:+v.limit}))
 if(f.id==='goal')save(s=>{if(id==='')s.goals.push({text:v.text,done:false});else s.goals[id].text=v.text},'Meta salva',()=>go('plan'))
 if(f.id==='create'){
   if(v.start&&v.end&&v.end<v.start){notify('O fim deve ser posterior ao início.');return}
   if([v.url,v.apply].some(url=>url&&!safe(url))){notify('Use links HTTP ou HTTPS.');return}
   for(let k of ['max','price','semesters','fee'])if(k in v)v[k]=v[k]===''?null:+v[k]
   let obj={...v,id:id||'manual-'+crypto.randomUUID(),kind:f.dataset.kind,checked:today(),min:v.max}
   save(s=>{if(id)s.custom=s.custom.map(j=>j.id===id?obj:j);else s.custom.unshift(obj)},'Cadastro salvo',()=>{let k=obj.kind==='job'?'jobs':'courses',f=[...initial[k]];if(k==='jobs'){f[2]='Todas as datas';f[3]='Qualquer salário'}else f[0]='Todos os formatos';go(k,f);detail(obj)})
 }
})
window.addEventListener('hashchange',()=>{root.classList.remove('mobileOpen');query='';
 if(location.hash.startsWith('#courses/'))filters.courses=coursePreset(location.hash.split('/')[1])
 render();window.scrollTo(0,0)})
document.addEventListener('keydown',e=>{if(e.key==='Escape')root.classList.remove('mobileOpen');if(e.key==='k'&&(e.ctrlKey||e.metaKey)&&!dlg.open){e.preventDefault();$('[data-act="search"]').click()}})
async function boot(){
 try{let v=await getData();state=v.state;data=v.catalog;render()
 setInterval(async()=>{if(saving||dlg.open||document.hidden||document.activeElement?.matches('input,select,textarea'))return
 try{let r=await getData();if(!saving&&!dlg.open&&(state.version!==r.state.version||JSON.stringify(data)!==JSON.stringify(r.catalog)||['home','jobs','radar'].includes(pg))){data=r.catalog;state=r.state;render()}}catch{}},60000)
 }catch(err){console.error(err);root.innerHTML='<div class="box">Verifique a conexão e a permissão de armazenamento do navegador. <a href="./">Tentar de novo</a></div>'}}
boot()
