import type { extrairAtlas } from './atlas-dados.ts';
type Graph = ReturnType<typeof extrairAtlas>[number];
export async function montarAtlas(root: HTMLElement, base: string) {
  const r=await fetch(base+'dados/atlas.json');
  if(!r.ok) throw new Error('Atlas indisponível');
  const graphs=await r.json() as Graph[];
  if(!root.isConnected) return;
  root.innerHTML='<header class="atlas-hero"><p class="rotulo">Crônicas da Baluarte · história em revisão</p><h1>Diagramas da fanfic</h1><p>Explore os lugares, instituições, personagens e equipes registrados no planejamento. Cada seleção mostra suas ligações diretas. Há spoilers e pontos de continuidade ainda em aberto.</p></header><div class="atlas-controls"><select aria-label="Diagrama"><option value="0">Mundo e instituições</option><option value="1">Equipes e comando</option></select><input type="search" aria-label="Pesquisar nós" placeholder="Pesquisar personagem, lugar ou equipe"><button class="botao" data-zoom="-1" aria-label="Diminuir zoom">−</button><button class="botao" data-zoom="1" aria-label="Aumentar zoom">+</button><button class="botao" data-reset>Restaurar</button><button class="botao" data-full>Tela cheia</button></div><p data-count role="status"></p><div class="atlas-layout"><div class="atlas-list" aria-label="Nós do diagrama"></div><div><div class="atlas-canvas" tabindex="0" aria-label="Diagrama: use a rolagem para navegar"><svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Relações do nó selecionado"></svg></div><div data-detail aria-live="polite"></div></div></div><p class="atlas-legenda">Seta: relação dirigida na fonte. Linha simples: associação. Linha pontilhada: proposta. Arestas representam relações narrativas e não provam, por si só, subordinação.</p><p><a href="https://github.com/Lucas-Belucci-Bellini/Cronicas-da-Baluarte-Onde-os-Deuses-Sangram/blob/main/docs/PLANO_RECONSTRUCAO_EVENTO_HISTORICO_BALUARTE.md" target="_blank" rel="noopener noreferrer">Abrir planejamento e referências dos arcos</a></p>';
  const q=<T extends Element>(s:string)=>root.querySelector<T>(s)!;
  const select=q<HTMLSelectElement>('select'),search=q<HTMLInputElement>('input'),list=q<HTMLElement>('.atlas-list'),svg=q<SVGSVGElement>('svg'),detail=q<HTMLElement>('[data-detail]'),canvas=q<HTMLElement>('.atlas-canvas');
  const pager=document.createElement('div');pager.className='atlas-pager';
  const pageLabel=document.createElement('strong'),prev=document.createElement('button'),next=document.createElement('button');
  prev.type=next.type='button';prev.className=next.className='botao';prev.textContent='Anterior';next.textContent='Próxima';
  pager.append(pageLabel,prev,next);canvas.before(pager);
  let selected='',zoom=.9,page=0;
  const pageSize=7,listSize=50;
  const graph=()=>graphs[Number(select.value)];
  const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const el=(tag:string,attrs:Record<string,string>)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
  function draw(){
    const g=graph(), center=g.nodes.find(n=>n.id===selected)??g.nodes[0]; if(!center)return;
    selected=center.id;
    const edges=g.edges.filter(e=>e.a===selected||e.b===selected);
    const pages=Math.max(1,Math.ceil(edges.length/pageSize));page=Math.min(page,pages-1);
    const visible=edges.slice(page*pageSize,(page+1)*pageSize);
    const ids=[...new Set(visible.map(e=>e.a===selected?e.b:e.a))].filter(id=>id!==selected);
    const h=Math.max(420,ids.length*86+80),w=880;
    svg.replaceChildren();svg.setAttribute('viewBox','0 0 '+w+' '+h);svg.style.width=(w*zoom)+'px';svg.style.height=(h*zoom)+'px';
    const labels=new Map(g.nodes.map(n=>[n.id,n.nome]));
    const pos=new Map(ids.map((id,i)=>[id,68+i*86]));
    for(const e of visible){const id=e.a===selected?e.b:e.a;const y=pos.get(id);if(y===undefined)continue;const line=el('path',{d:'M 330 '+h/2+' C 410 '+h/2+' 410 '+y+' 510 '+y,fill:'none',stroke:'#b68c47','stroke-width':'2','stroke-opacity':'.7','stroke-dasharray':e.tipo==='-.->'?'4 5':'none'});svg.append(line);}
    function box(id:string,x:number,y:number,width:number){
      const group=el('g',{tabindex:'0',role:'button','aria-label':labels.get(id)??id,style:'cursor:pointer'});
      group.append(el('rect',{x:String(x),y:String(y-28),width:String(width),height:'56',rx:'8',fill:'var(--atlas-node, #252b35)',stroke:'#b68c47'}));
      const t=el('text',{x:String(x+12),y:String(y-8),fill:'#fff','font-size':'15'});
      const words=(labels.get(id)??id).split(' ');let lines=[''];const limit=width===320?35:40;for(const word of words){if((lines[lines.length-1]+' '+word).length>limit)lines.push(word);else lines[lines.length-1]+=(lines[lines.length-1]?' ':'')+word;}
      lines.slice(0,3).forEach((line,i)=>{const span=el('tspan',{x:String(x+12),dy:i?'15':'0'});span.textContent=line+(i===2&&lines.length>3?'…':'');t.append(span);});group.append(t);
      group.addEventListener('click',()=>choose(id));group.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(id);}});svg.append(group);
    }
    box(selected,10,h/2,320);ids.forEach(id=>box(id,510,pos.get(id)!,360));
    pageLabel.textContent=center.nome+' · '+(edges.length?`${page*pageSize+1}–${Math.min((page+1)*pageSize,edges.length)} de ${edges.length} relações`:'sem relações');
    prev.disabled=page===0;next.disabled=page===pages-1;
    detail.replaceChildren();const title=document.createElement('h2');title.textContent=center.nome;detail.append(title);
    const summary=document.createElement('p');summary.textContent=`Página ${page+1} de ${pages}. Escolha um nó ou use os botões para ver mais relações.`;detail.append(summary);
    const ul=document.createElement('ul');for(const e of visible){const li=document.createElement('li');li.textContent=(labels.get(e.a)??e.a)+' '+e.tipo+' '+(labels.get(e.b)??e.b);ul.append(li);}detail.append(ul);
    canvas.scrollTo(0,0);
  }
  function choose(id:string){selected=id;page=0;draw();renderList();}
  function renderList(){const g=graph(),term=normalize(search.value);const found=g.nodes.filter(n=>normalize(n.nome+' '+n.id).includes(term));list.replaceChildren();for(const n of found.slice(0,listSize)){const b=document.createElement('button');b.type='button';b.textContent=n.nome;b.setAttribute('aria-pressed',String(n.id===selected));b.onclick=()=>choose(n.id);list.append(b);}q('[data-count]').textContent=g.nodes.length+' nós · '+g.edges.length+' relações · '+(term?found.length+' resultados':`mostrando ${Math.min(listSize,found.length)} nós; pesquise para encontrar outros`)+(found.length>listSize?` (primeiros ${listSize})`:'');}
  prev.onclick=()=>{page--;draw();};next.onclick=()=>{page++;draw();};
  select.onchange=()=>{selected='';page=0;search.value='';zoom=.9;draw();renderList();};search.oninput=renderList;
  root.querySelectorAll<HTMLButtonElement>('[data-zoom]').forEach(b=>b.onclick=()=>{zoom=Math.max(.35,Math.min(2.5,zoom+Number(b.dataset.zoom)*.2));draw();});
  q<HTMLButtonElement>('[data-reset]').onclick=()=>{selected='';page=0;zoom=.9;search.value='';canvas.scrollTo(0,0);draw();renderList();};
  q<HTMLButtonElement>('[data-full]').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await root.requestFullscreen();}catch{q('[data-count]').textContent='Tela cheia indisponível neste navegador.';}};
  draw();renderList();
}
