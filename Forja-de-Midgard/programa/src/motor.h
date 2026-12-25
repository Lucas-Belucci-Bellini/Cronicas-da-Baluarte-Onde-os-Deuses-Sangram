// Motor da Forja de Midgard: acha o jogo, le o inventario, adiciona, limpa e desfaz.
#pragma once
#include <windows.h>
#include <atomic>
#include <map>
#include <mutex>
#include <set>
#include <string>
#include <vector>
#include <deque>
#include <functional>
#include <thread>
#include <cstdint>
typedef uint64_t u64;
struct ItemCat { u64 id; int cat; int origem; int bloqueado; const char* nome; const char* grupo; };
extern const ItemCat* const g_catalogo; extern const int g_ncatalogo;
extern const char* const* const g_origens; extern const int g_norigens;
const ItemCat* catalogoPorId(u64 id);
bool origemLivre(int origem);          // jogo base e conteudo gratuito
bool podeAdicionar(const ItemCat& c);  // livre, sem bloqueio e fora de missoes
const char* nomeCategoria(int cat);

struct Espaco {            // um espaco do inventario do jogo
  u64 end=0, item=0, id=0; int indice=0;
  int qtd=0, poder=0;
  std::string tipo, nome;  // tipo interno do jogo e nome mostrado
  const ItemCat* cat=nullptr;
  bool protegido=false; bool daForja=false; bool duplicavel=false; int copias=1;
};
struct Fila { bool ativa=false, pausada=false, parar=false; int total=0, feitos=0, confirmados=0, pulados=0; std::string atual; };
struct Sumido { u64 id; std::string nome, origem; bool reposivel; bool vazio; };
struct Alvo { u64 end, item, id; int qtd; };

struct Estado {            // copia que a tela le
  bool jogoAberto=false, conectado=false, ocupado=false, temLeitura=false;
  std::string versao, aviso; int tomAviso=0; // 0 normal, 1 bom, 2 atencao
  u64 geracao=0; std::vector<Espaco> inv; Fila fila; std::vector<Sumido> sumidos;
  int podeDesfazer=0; bool semCopia=false; std::string pastaCopias; DWORD pid=0;
};

class Motor {
public:
  void iniciar(); void encerrar();
  Estado estado();                       // sem a lista (barata) quando a geracao nao mudou
  void inventario(std::vector<Espaco>& v, u64& ger);
  void conectar(); void ler();
  void adicionar(std::vector<u64> ids, int qtd, bool reposicao=false);
  void duplicar(std::vector<u64> ids);   // mais uma copia do que ja esta no inventario
  void limpar(std::vector<Alvo> alvos);
  void desfazer(); void repor(); void esquecer(std::vector<u64> ids);
  void pausar(); void parar();
  std::atomic<bool> vigiar{true}, reporSozinho{true};
  void pastaSaves(const std::wstring& p); void seguirSemCopia();
  std::wstring pasta() const { return dir; }
private:
  typedef std::function<void()> Tarefa;
  void laco(); void enfileirar(Tarefa t); void dizer(const std::string& s,int tom=0);
  void abrirJogo(); void fecharJogo(bool jogoSaiu); void instalar();
  void lerTudo(bool nomes); std::vector<Espaco> foto(u64& vetor,u64& base,int& n);
  u64 chamarInventario(); void rodar(u64 end,u64 par,DWORD ms); void buscarNomes(std::vector<Espaco>&);
  void passoFila(); void enviar(u64 id,int qtd); long long quanto(u64 id) const; bool aceitaDuplicar(const Espaco& e) const; void garantirCopia();
  void registrar(const char* ev,u64 id,const std::string& extra=""); void historico(const char* ev,u64 id,const std::string& extra); void anotarLimpeza(const Alvo& a,const std::vector<Alvo>& feitos); std::set<u64> eraDaForja; void carregarRegistro();
  void calcularSumidos(); void exigirVivo();
  bool lerMem(u64 e,void* p,size_t n); bool gravarMem(u64 e,const void* p,size_t n);
  template<class T> T le(u64 e){ T v{}; if(!lerMem(e,&v,sizeof v)) throw std::string("Não consegui ler a memória do jogo."); return v; }
  std::thread* fio=nullptr; std::atomic<bool> sair{false};
  std::mutex mt; std::deque<Tarefa> tarefas; HANDLE acorda=nullptr; Estado est;
  std::wstring dir, saves; bool copiaFeita=false, copiaDispensada=false;
  HANDLE proc=nullptr; DWORD pid=0; u64 modulo=0; DWORD tamModulo=0;
  u64 ponte=0; HANDLE fioJogo=nullptr;
  std::vector<Espaco> inv; bool temInv=false; std::map<u64,std::string> nomes;
  std::map<u64,char> reg;               // ultimo evento: V confirmado, P pendente, X limpo ou esquecido
  std::set<u64> vistos;                 // vistos nesta sessao do programa
  std::vector<u64> ids; size_t prox=0; int qtdFila=1; bool filaReposicao=false, filaDuplicar=false; std::map<u64,int> vezes; bool outroSave=false; void compararLeituras(const std::vector<Espaco>&);
  std::vector<Alvo> desf; int faltasSeguidas=0; DWORD ultimaLeitura=0,intervalo=10000; std::string resumoErro;
};
extern Motor g_motor;
std::string u8(const std::wstring& w); std::wstring w16(const std::string& s);
std::string simplificar(const std::string& s);
