// Estatísticas de leitura da Biblioteca Baluarte (C++17 + Assembly x86-64).
//
// Percorre historias/<id>/*.md, conta palavras e caracteres com as rotinas de
// contador.S e grava um JSON que o site usa para mostrar tamanho e tempo de leitura.
//
// uso: estatisticas <pasta-historias> <saida.json>

#include <algorithm>
#include <cstdint>
#include <cstdio>
#include <filesystem>
#include <fstream>
#include <iostream>
#include <map>
#include <sstream>
#include <string>
#include <vector>

extern "C" {
std::uint64_t contar_palavras(const std::uint8_t* texto, std::size_t tamanho);
std::uint64_t contar_caracteres(const std::uint8_t* texto, std::size_t tamanho);
}

namespace fs = std::filesystem;

namespace {

constexpr double kPalavrasPorMinuto = 230.0;

struct Contagem {
    std::uint64_t palavras = 0;
    std::uint64_t caracteres = 0;
    std::uint64_t linhas = 0;
    std::uint64_t titulos = 0;    // linhas que começam com '#'
    std::uint64_t capitulos = 0;  // títulos que anunciam um capítulo ("Cap 1", "Capítulo 2"...)
};

std::string ler_arquivo(const fs::path& caminho) {
    std::ifstream in(caminho, std::ios::binary);
    std::ostringstream ss;
    ss << in.rdbuf();
    return ss.str();
}

// Um título é capítulo quando, depois de '#', espaços e '*', vem "Cap" e então
// espaço, ponto, dígito ou o "í" de "Capítulo".
bool titulo_de_capitulo(const std::string& linha) {
    std::size_t i = 0;
    while (i < linha.size() && (linha[i] == '#' || linha[i] == ' ' || linha[i] == '*')) ++i;
    if (linha.compare(i, 3, "Cap") != 0 && linha.compare(i, 3, "CAP") != 0) return false;
    i += 3;
    if (i >= linha.size()) return false;
    const unsigned char c = static_cast<unsigned char>(linha[i]);
    return c == ' ' || c == '.' || (c >= '0' && c <= '9') || c == 0xC3 || c == 'i' || c == 'I';
}

Contagem analisar(const std::string& texto) {
    Contagem c;
    const auto* bytes = reinterpret_cast<const std::uint8_t*>(texto.data());
    c.palavras = contar_palavras(bytes, texto.size());
    c.caracteres = contar_caracteres(bytes, texto.size());

    std::size_t inicio = 0;
    while (inicio < texto.size()) {
        std::size_t fim = texto.find('\n', inicio);
        if (fim == std::string::npos) fim = texto.size();
        ++c.linhas;
        if (texto[inicio] == '#') {
            const std::string linha = texto.substr(inicio, fim - inicio);
            if (linha.find_first_not_of("# ") != std::string::npos) {
                ++c.titulos;
                if (titulo_de_capitulo(linha)) ++c.capitulos;
            }
        }
        inicio = fim + 1;
    }
    return c;
}

std::string json_texto(const std::string& s) {
    std::string out = "\"";
    for (unsigned char ch : s) {
        switch (ch) {
            case '"': out += "\\\""; break;
            case '\\': out += "\\\\"; break;
            case '\n': out += "\\n"; break;
            default:
                if (ch < 0x20) {
                    char buf[8];
                    std::snprintf(buf, sizeof buf, "\\u%04x", ch);
                    out += buf;
                } else {
                    out += static_cast<char>(ch);
                }
        }
    }
    return out + "\"";
}

long minutos(std::uint64_t palavras) {
    return std::max(1L, static_cast<long>(palavras / kPalavrasPorMinuto + 0.5));
}

std::string json_contagem(const Contagem& c) {
    std::ostringstream o;
    o << "{\"palavras\":" << c.palavras << ",\"caracteres\":" << c.caracteres
      << ",\"linhas\":" << c.linhas << ",\"titulos\":" << c.titulos
      << ",\"capitulos\":" << c.capitulos << ",\"minutos\":" << minutos(c.palavras) << "}";
    return o.str();
}

}  // namespace

int main(int argc, char** argv) {
    if (argc != 3) {
        std::cerr << "uso: estatisticas <pasta-historias> <saida.json>\n";
        return 2;
    }
    const fs::path raiz = argv[1];
    std::vector<fs::path> pastas;
    for (const auto& e : fs::directory_iterator(raiz))
        if (e.is_directory()) pastas.push_back(e.path());
    std::sort(pastas.begin(), pastas.end());

    std::ostringstream json;
    json << "{\"gerado_por\":\"ferramentas/estatisticas (C++ + x86-64)\",\"palavras_por_minuto\":"
         << kPalavrasPorMinuto << ",\"historias\":{";
    bool primeira_historia = true;
    std::uint64_t total = 0;

    for (const auto& pasta : pastas) {
        std::vector<fs::path> arquivos;
        for (const auto& e : fs::directory_iterator(pasta)) {
            const auto nome = e.path().filename().string();
            // Partes de imagens embutidas (base64) não são texto de leitura.
            if (e.path().extension() == ".md" && nome.find("imagens") == std::string::npos)
                arquivos.push_back(e.path());
        }
        std::sort(arquivos.begin(), arquivos.end());

        Contagem soma;
        std::ostringstream partes;
        bool primeira_parte = true;
        for (const auto& arq : arquivos) {
            const Contagem c = analisar(ler_arquivo(arq));
            soma.palavras += c.palavras;
            soma.caracteres += c.caracteres;
            soma.linhas += c.linhas;
            soma.titulos += c.titulos;
            soma.capitulos += c.capitulos;
            partes << (primeira_parte ? "" : ",") << json_texto(arq.filename().string()) << ":"
                   << json_contagem(c);
            primeira_parte = false;
        }
        total += soma.palavras;

        const std::string id = pasta.filename().string();
        json << (primeira_historia ? "" : ",") << json_texto(id) << ":{\"total\":"
             << json_contagem(soma) << ",\"partes\":{" << partes.str() << "}}";
        primeira_historia = false;
        std::cout << id << ": " << arquivos.size() << " partes, " << soma.palavras
                  << " palavras, ~" << minutos(soma.palavras) << " min\n";
    }
    json << "},\"palavras_total\":" << total << "}\n";

    fs::create_directories(fs::path(argv[2]).parent_path());
    std::ofstream(argv[2], std::ios::binary) << json.str();
    return 0;
}
