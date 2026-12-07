//! Separador da Biblioteca Baluarte.
//!
//! `separar`          lê historias/plano.json, corta cada original em partes (uma pasta por
//!                    história) e grava historias/manifesto.json com SHA-256 de tudo.
//! `verificar`        junta as partes na ordem e confere, byte a byte e por SHA-256, que o
//!                    resultado é idêntico ao original. Sai com código 1 se algo se perdeu.
//! `exportar-imagens` decodifica as imagens embutidas (base64) das partes do tipo "imagens"
//!                    para arquivos que o site serve.
//!
//! O texto nunca é reescrito: cortes acontecem só em começo de linha.

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::ExitCode;

#[derive(Deserialize)]
struct Plano {
    historias: Vec<HistoriaPlano>,
}

#[derive(Deserialize)]
struct HistoriaPlano {
    id: String,
    titulo: String,
    original: String,
    pasta: String,
    cortes: Vec<Corte>,
}

#[derive(Deserialize)]
struct Corte {
    linha: String,
    titulo: String,
    #[serde(default)]
    tipo: Option<String>,
    #[serde(default)]
    prefixo: bool,
}

#[derive(Serialize, Deserialize)]
struct Manifesto {
    sobre: String,
    historias: Vec<HistoriaManifesto>,
}

#[derive(Serialize, Deserialize)]
struct HistoriaManifesto {
    id: String,
    titulo: String,
    original: String,
    pasta: String,
    bytes: u64,
    linhas: usize,
    sha256: String,
    partes: Vec<Parte>,
}

#[derive(Serialize, Deserialize, Clone)]
struct Parte {
    ordem: usize,
    arquivo: String,
    titulo: String,
    tipo: String,
    linha_inicial: usize,
    linhas: usize,
    bytes: u64,
    sha256: String,
}

type Resultado<T> = Result<T, String>;

fn main() -> ExitCode {
    let args: Vec<String> = std::env::args().collect();
    let comando = args.get(1).map(String::as_str).unwrap_or("ajuda");
    let raiz = PathBuf::from(args.get(2).map(String::as_str).unwrap_or("."));
    let resultado = match comando {
        "separar" => separar(&raiz).and_then(|_| verificar(&raiz)),
        "verificar" => verificar(&raiz),
        "juntar" => juntar(&raiz).and_then(|_| verificar(&raiz)),
        "exportar-imagens" => {
            let destino = args
                .get(3)
                .map(PathBuf::from)
                .unwrap_or_else(|| raiz.join("site/public/imagens"));
            exportar_imagens(&raiz, &destino)
        }
        _ => {
            eprintln!("uso: separador <separar|juntar|verificar|exportar-imagens> [raiz] [destino]");
            return ExitCode::from(2);
        }
    };
    match resultado {
        Ok(()) => ExitCode::SUCCESS,
        Err(e) => {
            eprintln!("ERRO: {e}");
            ExitCode::FAILURE
        }
    }
}

fn sha256(bytes: &[u8]) -> String {
    let mut h = Sha256::new();
    h.update(bytes);
    h.finalize().iter().map(|b| format!("{b:02x}")).collect()
}

fn ler(caminho: &Path) -> Resultado<Vec<u8>> {
    fs::read(caminho).map_err(|e| format!("não consegui ler {}: {e}", caminho.display()))
}

fn ler_manifesto(raiz: &Path) -> Resultado<Manifesto> {
    serde_json::from_slice(&ler(&raiz.join("historias/manifesto.json"))?)
        .map_err(|e| format!("manifesto.json inválido: {e}"))
}

/// Posição (em bytes) do começo de cada linha.
fn inicios_de_linha(bytes: &[u8]) -> Vec<usize> {
    let mut v = vec![0];
    for (i, b) in bytes.iter().enumerate() {
        if *b == b'\n' && i + 1 < bytes.len() {
            v.push(i + 1);
        }
    }
    v
}

/// Texto da linha que começa em `inicio`, sem o `\n` e sem espaços no fim.
fn texto_da_linha(bytes: &[u8], inicio: usize) -> &[u8] {
    let fim = bytes[inicio..]
        .iter()
        .position(|b| *b == b'\n')
        .map_or(bytes.len(), |p| inicio + p);
    let mut linha = &bytes[inicio..fim];
    while let Some((ultimo, resto)) = linha.split_last() {
        if ultimo.is_ascii_whitespace() {
            linha = resto;
        } else {
            break;
        }
    }
    linha
}

fn slug(titulo: &str) -> String {
    let mut s = String::new();
    for c in titulo.to_lowercase().chars() {
        let c = match c {
            'á' | 'à' | 'â' | 'ã' | 'ä' => 'a',
            'é' | 'è' | 'ê' | 'ë' => 'e',
            'í' | 'ì' | 'î' | 'ï' => 'i',
            'ó' | 'ò' | 'ô' | 'õ' | 'ö' => 'o',
            'ú' | 'ù' | 'û' | 'ü' => 'u',
            'ç' => 'c',
            'ñ' => 'n',
            c => c,
        };
        if c.is_ascii_alphanumeric() {
            s.push(c);
        } else if !s.is_empty() && !s.ends_with('-') {
            s.push('-');
        }
    }
    s.trim_end_matches('-').to_string()
}

struct Limite {
    byte: usize,
    linha: usize,
    titulo: String,
    tipo: String,
}

fn separar(raiz: &Path) -> Resultado<()> {
    let plano: Plano = serde_json::from_slice(&ler(&raiz.join("historias/plano.json"))?)
        .map_err(|e| format!("plano.json inválido: {e}"))?;
    let mut historias = Vec::new();

    for h in &plano.historias {
        let original = ler(&raiz.join(&h.original))?;
        let linhas = inicios_de_linha(&original);

        // Cada corte é procurado, em ordem, a partir do anterior.
        let mut limites: Vec<Limite> = Vec::new();
        let mut cursor = 0;
        for c in &h.cortes {
            let i = (cursor..linhas.len())
                .find(|&i| {
                    let t = texto_da_linha(&original, linhas[i]);
                    if c.prefixo {
                        t.starts_with(c.linha.as_bytes())
                    } else {
                        t == c.linha.trim_end().as_bytes()
                    }
                })
                .ok_or_else(|| format!("[{}] corte não encontrado: {:?}", h.id, c.linha))?;
            limites.push(Limite {
                byte: linhas[i],
                linha: i,
                titulo: c.titulo.clone(),
                tipo: c.tipo.clone().unwrap_or_else(|| "texto".into()),
            });
            cursor = i + 1;
        }

        // Texto antes do primeiro corte vira "Abertura" (ou a história inteira, sem cortes).
        let tem_abertura = limites.first().map_or(true, |l| l.byte != 0);
        if tem_abertura {
            let titulo = if limites.is_empty() { h.titulo.clone() } else { "Abertura".into() };
            limites.insert(0, Limite { byte: 0, linha: 0, titulo, tipo: "texto".into() });
        }
        let primeiro_numero = if tem_abertura && h.cortes.len() > 0 { 0 } else { 1 };

        let pasta = raiz.join(&h.pasta);
        fs::create_dir_all(&pasta).map_err(|e| e.to_string())?;
        for entrada in fs::read_dir(&pasta).map_err(|e| e.to_string())?.flatten() {
            let p = entrada.path();
            if p.extension().is_some_and(|x| x == "md") {
                fs::remove_file(&p).map_err(|e| e.to_string())?;
            }
        }

        let mut partes = Vec::new();
        for (k, l) in limites.iter().enumerate() {
            let proximo = limites.get(k + 1);
            let fim = proximo.map_or(original.len(), |p| p.byte);
            let fatia = &original[l.byte..fim];
            let arquivo = format!("{:02}-{}.md", primeiro_numero + k, slug(&l.titulo));
            fs::write(pasta.join(&arquivo), fatia).map_err(|e| e.to_string())?;
            partes.push(Parte {
                ordem: k,
                arquivo,
                titulo: l.titulo.clone(),
                tipo: l.tipo.clone(),
                linha_inicial: l.linha + 1,
                linhas: proximo.map_or(linhas.len(), |p| p.linha) - l.linha,
                bytes: fatia.len() as u64,
                sha256: sha256(fatia),
            });
        }

        println!("[{}] {} partes gravadas em {}", h.id, partes.len(), h.pasta);
        historias.push(HistoriaManifesto {
            id: h.id.clone(),
            titulo: h.titulo.clone(),
            original: h.original.clone(),
            pasta: h.pasta.clone(),
            bytes: original.len() as u64,
            linhas: linhas.len(),
            sha256: sha256(&original),
            partes,
        });
    }

    let manifesto = Manifesto {
        sobre: "Gerado por ferramentas/separador. Juntar as partes na ordem reproduz o original (mesmo SHA-256). Confira com: separador verificar".into(),
        historias,
    };
    let json = serde_json::to_string_pretty(&manifesto).map_err(|e| e.to_string())?;
    fs::write(raiz.join("historias/manifesto.json"), json + "\n").map_err(|e| e.to_string())?;
    Ok(())
}

/// O caminho inverso de `separar`: quando o texto novo é escrito direto nas partes,
/// refaz cada original juntando as partes na ordem do manifesto e atualiza os SHA-256.
/// Os nomes das partes não mudam. Arquivos .md fora do manifesto continuam sendo apontados
/// pelo `verificar` (decida se viram parte nova no plano ou vão para uma subpasta).
fn juntar(raiz: &Path) -> Resultado<()> {
    let mut manifesto = ler_manifesto(raiz)?;
    for h in &mut manifesto.historias {
        let mut juntado = Vec::new();
        for p in &mut h.partes {
            let bytes = ler(&raiz.join(&h.pasta).join(&p.arquivo))?;
            let novo = sha256(&bytes);
            if novo != p.sha256 {
                println!("[{}] {} mudou ({} -> {} bytes)", h.id, p.arquivo, p.bytes, bytes.len());
                p.sha256 = novo;
                p.bytes = bytes.len() as u64;
            }
            juntado.extend_from_slice(&bytes);
        }
        // Recalcula linha inicial e número de linhas de cada parte.
        let mut linha = 1;
        for p in &mut h.partes {
            let bytes = ler(&raiz.join(&h.pasta).join(&p.arquivo))?;
            p.linha_inicial = linha;
            p.linhas = inicios_de_linha(&bytes).len();
            linha += bytes.iter().filter(|b| **b == b'\n').count();
        }
        let atual = fs::read(raiz.join(&h.original)).unwrap_or_default();
        if atual != juntado {
            fs::write(raiz.join(&h.original), &juntado).map_err(|e| e.to_string())?;
            println!("[{}] original refeito: {} -> {} bytes", h.id, atual.len(), juntado.len());
        }
        h.bytes = juntado.len() as u64;
        h.linhas = inicios_de_linha(&juntado).len();
        h.sha256 = sha256(&juntado);
    }
    let json = serde_json::to_string_pretty(&manifesto).map_err(|e| e.to_string())?;
    fs::write(raiz.join("historias/manifesto.json"), json + "\n").map_err(|e| e.to_string())?;
    Ok(())
}

fn verificar(raiz: &Path) -> Resultado<()> {
    let manifesto = ler_manifesto(raiz)?;
    let mut falhas = Vec::new();

    for h in &manifesto.historias {
        let original = ler(&raiz.join(&h.original))?;
        let sha_original = sha256(&original);
        if sha_original != h.sha256 {
            falhas.push(format!(
                "[{}] o original mudou desde a separação (rode `separador separar`)",
                h.id
            ));
        }

        let mut juntado = Vec::with_capacity(original.len());
        for p in &h.partes {
            let caminho = raiz.join(&h.pasta).join(&p.arquivo);
            match fs::read(&caminho) {
                Ok(b) => {
                    if sha256(&b) != p.sha256 {
                        falhas.push(format!("[{}] {} foi alterada", h.id, p.arquivo));
                    }
                    juntado.extend_from_slice(&b);
                }
                Err(_) => falhas.push(format!("[{}] parte ausente: {}", h.id, p.arquivo)),
            }
        }

        if let Ok(dir) = fs::read_dir(raiz.join(&h.pasta)) {
            for e in dir.flatten() {
                let nome = e.file_name().to_string_lossy().to_string();
                if nome.ends_with(".md") && !h.partes.iter().any(|p| p.arquivo == nome) {
                    falhas.push(format!("[{}] arquivo fora do manifesto: {nome}", h.id));
                }
            }
        }

        if juntado == original {
            println!(
                "OK  [{}] {} partes = original ({} bytes, {} linhas, sha256 {}…)",
                h.id,
                h.partes.len(),
                original.len(),
                h.linhas,
                &sha_original[..16]
            );
        } else {
            let diverge = juntado
                .iter()
                .zip(original.iter())
                .position(|(a, b)| a != b)
                .unwrap_or(juntado.len().min(original.len()));
            falhas.push(format!(
                "[{}] partes juntas ({} bytes) diferem do original ({} bytes) a partir do byte {diverge}",
                h.id,
                juntado.len(),
                original.len()
            ));
        }
    }

    if falhas.is_empty() {
        println!("Nenhum conteúdo perdido.");
        Ok(())
    } else {
        for f in &falhas {
            eprintln!("FALHA {f}");
        }
        Err(format!("{} problema(s) de integridade", falhas.len()))
    }
}

fn decodificar_base64(entrada: &[u8]) -> Resultado<Vec<u8>> {
    fn valor(c: u8) -> Option<u32> {
        match c {
            b'A'..=b'Z' => Some(u32::from(c - b'A')),
            b'a'..=b'z' => Some(u32::from(c - b'a') + 26),
            b'0'..=b'9' => Some(u32::from(c - b'0') + 52),
            b'+' => Some(62),
            b'/' => Some(63),
            _ => None,
        }
    }
    let mut saida = Vec::with_capacity(entrada.len() * 3 / 4);
    let (mut acumulado, mut bits) = (0u32, 0u32);
    for &c in entrada {
        if c == b'=' {
            break;
        }
        if c.is_ascii_whitespace() {
            continue;
        }
        let v = valor(c).ok_or_else(|| format!("caractere base64 inválido: {:?}", c as char))?;
        acumulado = (acumulado << 6) | v;
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            saida.push((acumulado >> bits) as u8);
            acumulado &= (1 << bits) - 1;
        }
    }
    Ok(saida)
}

fn procurar(palheiro: &[u8], agulha: &[u8]) -> Option<usize> {
    palheiro.windows(agulha.len()).position(|w| w == agulha)
}

fn exportar_imagens(raiz: &Path, destino: &Path) -> Resultado<()> {
    let manifesto = ler_manifesto(raiz)?;
    for h in &manifesto.historias {
        let mut mapa = serde_json::Map::new();
        for p in h.partes.iter().filter(|p| p.tipo == "imagens") {
            let bytes = ler(&raiz.join(&h.pasta).join(&p.arquivo))?;
            let pasta = destino.join(&h.id);
            fs::create_dir_all(&pasta).map_err(|e| e.to_string())?;
            // Formato de cada linha: [nome]: <data:image/png;base64,DADOS>
            for linha in bytes.split(|b| *b == b'\n') {
                if !linha.starts_with(b"[") {
                    continue;
                }
                let Some(fecha) = linha.iter().position(|b| *b == b']') else { continue };
                let nome = String::from_utf8_lossy(&linha[1..fecha]).to_string();
                let resto = &linha[fecha + 1..];
                let (Some(ini), Some(m)) = (procurar(resto, b"data:image/"), procurar(resto, b";base64,")) else {
                    continue;
                };
                let extensao = String::from_utf8_lossy(&resto[ini + 11..m]).replace("svg+xml", "svg");
                let mut dados = &resto[m + 8..];
                if let Some(f) = dados.iter().position(|b| *b == b'>') {
                    dados = &dados[..f];
                }
                let arquivo = format!("{nome}.{extensao}");
                fs::write(pasta.join(&arquivo), decodificar_base64(dados)?).map_err(|e| e.to_string())?;
                mapa.insert(nome, serde_json::Value::String(arquivo));
            }
        }
        if !mapa.is_empty() {
            println!("[{}] {} imagens exportadas", h.id, mapa.len());
            let json = serde_json::to_string_pretty(&mapa).map_err(|e| e.to_string())?;
            fs::write(destino.join(&h.id).join("imagens.json"), json).map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn slug_remove_acentos() {
        assert_eq!(slug("Operação Céu em Âmbar"), "operacao-ceu-em-ambar");
        assert_eq!(slug("Guerra Multiversal: O Renascimento"), "guerra-multiversal-o-renascimento");
    }

    #[test]
    fn base64_basico() {
        assert_eq!(decodificar_base64(b"TWFu").unwrap(), b"Man");
        assert_eq!(decodificar_base64(b"TWE=").unwrap(), b"Ma");
    }

    #[test]
    fn linha_ignora_espacos_no_fim() {
        assert_eq!(texto_da_linha(b"# ALFA  \nresto", 0), b"# ALFA");
    }

    #[test]
    fn inicios_nao_conta_linha_vazia_final() {
        assert_eq!(inicios_de_linha(b"a\nb\n"), vec![0, 2]);
    }
}
