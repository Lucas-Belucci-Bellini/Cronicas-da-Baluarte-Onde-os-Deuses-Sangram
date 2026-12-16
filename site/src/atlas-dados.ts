export function extrairAtlas(md: string) {
  const graphs = Array.from(md.matchAll(/^```mermaid\s*\n([\s\S]*?)^```/gm)).map((m,i)=>{
    const nodes = new Map<string,string>();
    const edges: {a:string;b:string;tipo:string}[] = [];
    const node=(id:string,label?:string)=>{if(label || !nodes.has(id)) nodes.set(id,label??id);};
    for(const line of m[1].split('\n')){
      if(!line.trim() || /^flowchart\s/.test(line.trim())) continue;
      const e=line.match(/^\s*(\w+)(?:\[([^\]]*)\])?\s*(-->|---|-\.->)\s*(\w+)(?:\[([^\]]*)\])?\s*$/);
      if(e){node(e[1],e[2]);node(e[4],e[5]);edges.push({a:e[1],b:e[4],tipo:e[3]});continue;}
      const n=line.match(/^\s*(\w+)\[([^\]]*)\]\s*$/);
      if(n){node(n[1],n[2]);continue;}
      throw new Error('Atlas: linha não reconhecida: '+line);
    }
    return {titulo:i===0?'Atlas institucional':'Organograma das equipes',nodes:Array.from(nodes,([id,nome])=>({id,nome})),edges};
  });
  if(graphs.length!==2) throw new Error('Atlas: esperados dois diagramas');
  return graphs;
}
