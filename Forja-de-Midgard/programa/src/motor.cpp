#include "motor.h"
#include <tlhelp32.h>
#include <shlobj.h>
#include <algorithm>
#include <cstdio>
#include <cstring>
#include <ctime>
#include <thread>
#include <filesystem>
#include <fstream>
namespace fs=std::filesystem;
#include "catalogo.inc"
const ItemCat* const g_catalogo=CATALOGO; const int g_ncatalogo=sizeof CATALOGO/sizeof *CATALOGO;
const char* const* const g_origens=ORIGENS; const int g_norigens=sizeof ORIGENS/sizeof *ORIGENS;
Motor g_motor;
extern "C" { extern const unsigned char ponte_ini[], ponte_fim[], ponte_t_adicionar[], ponte_t_inventario[], ponte_t_nomes[]; }
#pragma pack(push,8)
struct Cab { int trava,qtd; u64 item,global,aloc,rcx,getitem,sleep,inv1,inv2,idx,objeto,texto,vetor; };
#pragma pack(pop)

std::string u8(const std::wstring& w){ int n=WideCharToMultiByte(CP_UTF8,0,w.data(),(int)w.size(),0,0,0,0); std::string s(n,0); WideCharToMultiByte(CP_UTF8,0,w.data(),(int)w.size(),&s[0],n,0,0); return s; }
std::wstring w16(const std::string& s){ int n=MultiByteToWideChar(CP_UTF8,0,s.data(),(int)s.size(),0,0); std::wstring w(n,0); MultiByteToWideChar(CP_UTF8,0,s.data(),(int)s.size(),&w[0],n); return w; }
// minusculas e sem acento, para a busca
std::string simplificar(const std::string& s){
  std::wstring w=w16(s),d; int n=FoldStringW(MAP_COMPOSITE,w.data(),(int)w.size(),0,0); d.resize(n);
  if(n) FoldStringW(MAP_COMPOSITE,w.data(),(int)w.size(),&d[0],n);
  std::wstring r; for(wchar_t c:d) if(c<0x300||c>0x36F) r+=(wchar_t)towlower(c);
  return u8(r);
}
const ItemCat* catalogoPorId(u64 id){ static const std::map<u64,const ItemCat*> m=[]{ std::map<u64,const ItemCat*> x; for(auto&c:CATALOGO)x[c.id]=&c; return x;}(); auto i=m.find(id); return i==m.end()?nullptr:i->second; }
bool origemLivre(int o){ return o>=0&&o<ORIGENS_LIVRES; }
bool podeAdicionar(const ItemCat& c){ return origemLivre(c.origem)&&!c.bloqueado&&c.cat!=11; }
const char* nomeCategoria(int c){ static const char* n[]={"Outros","Armas e escudos","Armaduras e roupas","Runas","Tatuagens","Navio","Montarias","Corvos","Assentamento","Cabelo e barba","Companheiros","Missões e chaves","Peixes","Materiais","Outros","Sem categoria","Outros","Outros","Extras da comunidade","Saga Esquecida"}; return c>=0&&c<20?n[c]:n[0]; }

static std::string hexa(u64 v){ char b[24]; snprintf(b,sizeof b,"%016llX",(unsigned long long)v); return b; }
static std::string nomeDe(u64 id){ auto c=catalogoPorId(id); return c?c->nome:hexa(id); }
// Itens que a limpeza nunca toca. Tipo vazio ou desconhecido tambem fica protegido.
static bool tipoProtegido(const std::string& t,const ItemCat* c,u64 id){
  if(id==0x1BFDB9F655ull) return true;                         // prata
  if(c&&c->cat==11) return true;
  static const char* livres[]={"Weapon","Armor","Disguise","Rune","Tattoo","Beard","Hair","CosmeticScheme","Rideable","Eagle","PlayerShipPartCustomization","Crafting Material","Consummable","Edible","Head","Hood","Mask"};
  for(auto l:livres) if(t.compare(0,strlen(l),l)==0) return false;
  if(t.compare(0,12,"Collectibles")==0||t.compare(0,11,"CommonGoods")==0) return c==nullptr;
  return true;
}

bool Motor::lerMem(u64 e,void* p,size_t n){ SIZE_T k=0; return e>65536&&ReadProcessMemory(proc,(void*)e,p,n,&k)&&k==n; }
bool Motor::gravarMem(u64 e,const void* p,size_t n){ SIZE_T k=0; return e>65536&&WriteProcessMemory(proc,(void*)e,p,n,&k)&&k==n; }
void Motor::dizer(const std::string& s,int tom){ std::lock_guard<std::mutex> l(mt); est.aviso=s; est.tomAviso=tom; }
Estado Motor::estado(){ std::lock_guard<std::mutex> l(mt); return est; }
void Motor::inventario(std::vector<Espaco>& v,u64& g){ std::lock_guard<std::mutex> l(mt); if(g!=est.geracao){ v=inv; g=est.geracao; } }
void Motor::enfileirar(Tarefa t){ { std::lock_guard<std::mutex> l(mt); tarefas.push_back(t); } SetEvent(acorda); }

void Motor::iniciar(){
  wchar_t p[MAX_PATH]; SHGetFolderPathW(0,CSIDL_LOCAL_APPDATA,0,0,p);
  dir=std::wstring(p)+L"\\ForjaDeMidgard"; std::error_code ec; fs::create_directories(dir,ec);
  carregarRegistro(); est.pastaCopias=u8(dir+L"\\Copias"); est.aviso="Abra o Valhalla e carregue a campanha.";
  acorda=CreateEventW(0,FALSE,FALSE,0); fio=new std::thread([this]{laco();});
}
void Motor::encerrar(){ sair=true; SetEvent(acorda); if(fio){fio->join(); delete fio; fio=nullptr;} }

// ---------- registro do que o menu adicionou ----------
void Motor::carregarRegistro(){
  auto abrir=[&](const std::wstring& p,bool raven){
    std::ifstream f(fs::path(p),std::ios::binary); std::string l;
    while(std::getline(f,l)){
      while(!l.empty()&&(l.back()=='\r'||l.back()==' ')) l.pop_back();
      std::string id,ev;
      if(raven){ if(l.size()==18&&l[16]==','){ id=l.substr(0,16); ev=l.substr(17,1);} }
      else { size_t a=l.find(';'); if(a!=std::string::npos&&l.size()>=a+19&&l[a+2]==';'){ ev=l.substr(a+1,1); id=l.substr(a+3,16);} }
      if(id.size()!=16) continue; char* fim; u64 v=strtoull(id.c_str(),&fim,16);
      if(*fim||!v||!strchr("VPX",ev[0])) continue; reg[v]=ev[0];
    }
  };
  wchar_t t[MAX_PATH]; if(GetTempPathW(MAX_PATH,t)) abrir(std::wstring(t)+L"Valhalla-Dispatch-Safety-v1.csv",true); // usado pela tabela antiga
  abrir(dir+L"\\registro.csv",false);
}
void Motor::registrar(const char* ev,u64 id,const std::string& extra){ historico(ev,id,extra); reg[id]=ev[0]; }
void Motor::historico(const char* ev,u64 id,const std::string& extra){
  char h[32]; time_t a=time(0); strftime(h,sizeof h,"%Y-%m-%d %H:%M:%S",localtime(&a));
  std::ofstream f(fs::path(dir+L"\\registro.csv"),std::ios::app|std::ios::binary);
  f<<h<<';'<<ev<<';'<<hexa(id)<<';'<<nomeDe(id)<<';'<<extra<<"\r\n"; f.flush();
  if(!f) throw std::string("Não consegui gravar o registro. Nada foi enviado ao jogo.");
}

// ---------- copia do save ----------
static std::vector<fs::path> acharSaves(){
  std::vector<std::wstring> bases; wchar_t b[MAX_PATH]; DWORD n=sizeof b;
  if(RegGetValueW(HKEY_LOCAL_MACHINE,L"SOFTWARE\\WOW6432Node\\Ubisoft\\Launcher",L"InstallDir",RRF_RT_REG_SZ,0,b,&n)==0) bases.push_back(b);
  for(auto v:{L"ProgramFiles(x86)",L"ProgramFiles"}){ DWORD k=GetEnvironmentVariableW(v,b,MAX_PATH); if(k&&k<MAX_PATH) bases.push_back(std::wstring(b)+L"\\Ubisoft\\Ubisoft Game Launcher"); }
  std::vector<fs::path> r; std::set<std::wstring> v; std::error_code ec;
  for(auto& x:bases) for(fs::directory_iterator i(fs::path(x)/L"savegames",ec),e;!ec&&i!=e;i.increment(ec)){
    fs::path p=i->path()/L"13504"; std::error_code e2; if(!fs::is_directory(p,e2)) continue;
    auto k=fs::weakly_canonical(p,e2).wstring(); for(auto&c:k)c=towlower(c); if(v.insert(k).second) r.push_back(p); }
  return r;
}
// CopyFileW no lugar de fs::copy, que falha no Windows com o MinGW. Confere o tamanho de cada arquivo.
static int copiarPasta(const fs::path& de,const fs::path& para){
  int n=0; for(auto&x:fs::recursive_directory_iterator(de)){ fs::path d=para/x.path().lexically_relative(de);
    if(x.is_directory()){ fs::create_directories(d); continue; } if(!x.is_regular_file()) continue;
    fs::create_directories(d.parent_path()); if(!CopyFileW(x.path().c_str(),d.c_str(),FALSE)||fs::file_size(d)!=x.file_size()) throw std::string("copia"); n++; }
  return n;
}
void Motor::garantirCopia(){
  if(copiaFeita||copiaDispensada) return;
  auto origens=acharSaves(); if(!saves.empty()) origens.assign(1,fs::path(saves));
  if(origens.empty()){ { std::lock_guard<std::mutex> l(mt); est.semCopia=true; } throw std::string("Não achei a pasta do save. Escolha a pasta na aba Ajuda antes de mudar o inventário."); }
  fs::path base=fs::path(dir)/L"Copias"; wchar_t h[32]; time_t a=time(0); wcsftime(h,32,L"%Y-%m-%d_%H-%M-%S",localtime(&a));
  try{
    fs::path tmp=base/(std::wstring(h)+L".incompleta"); int n=0;
    for(auto& o:origens){ fs::path d=tmp/(std::to_wstring(++n)+L"_"+o.parent_path().filename().wstring()); fs::create_directories(d); if(!copiarPasta(o,d)) throw std::string("vazia"); }
    fs::rename(tmp,base/h);
  }catch(...){ throw std::string("A cópia do save falhou. Nada foi alterado no jogo."); }
  copiaFeita=true;
  std::vector<fs::path> todas; std::error_code ec; for(auto&x:fs::directory_iterator(base,ec)) if(x.is_directory()&&x.path().filename().wstring().size()==19) todas.push_back(x.path());
  std::sort(todas.begin(),todas.end()); while(todas.size()>10){ fs::remove_all(todas.front(),ec); todas.erase(todas.begin()); }
}
void Motor::pastaSaves(const std::wstring& p){ enfileirar([this,p]{ saves=p; copiaFeita=false; garantirCopia(); { std::lock_guard<std::mutex> l(mt); est.semCopia=false; } dizer("Cópia do save guardada.",1); }); }
void Motor::seguirSemCopia(){ enfileirar([this]{ copiaDispensada=true; { std::lock_guard<std::mutex> l(mt); est.semCopia=false; } dizer("Certo, sem cópia automática nesta sessão.",2); }); }

// ---------- processo ----------
static std::string versaoArquivo(const wchar_t* p){
  DWORD z,n=GetFileVersionInfoSizeW(p,&z); if(!n) return ""; std::vector<char> b(n); VS_FIXEDFILEINFO* i; UINT k;
  if(!GetFileVersionInfoW(p,0,n,b.data())||!VerQueryValueW(b.data(),L"\\",(void**)&i,&k)) return "";
  if(!i->dwFileVersionMS&&!i->dwFileVersionLS) return "";
  char s[48]; snprintf(s,sizeof s,"%d.%d.%d",HIWORD(i->dwFileVersionMS),LOWORD(i->dwFileVersionMS),HIWORD(i->dwFileVersionLS)); return s;
}
void Motor::abrirJogo(){
  DWORD achado=0; HANDLE s=CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS,0); PROCESSENTRY32W e; e.dwSize=sizeof e;
  for(BOOL ok=Process32FirstW(s,&e);ok;ok=Process32NextW(s,&e)) if(!_wcsicmp(e.szExeFile,L"ACValhalla.exe")||!_wcsicmp(e.szExeFile,L"ACValhalla_plus.exe")){achado=e.th32ProcessID;break;}
  CloseHandle(s); if(!achado) return;
  HANDLE h=OpenProcess(PROCESS_CREATE_THREAD|PROCESS_QUERY_INFORMATION|PROCESS_VM_OPERATION|PROCESS_VM_READ|PROCESS_VM_WRITE|SYNCHRONIZE,FALSE,achado);
  if(!h){ dizer("O Windows negou o acesso ao jogo. Feche a Forja e abra como administrador.",2); return; }
  std::string v; HANDLE m=CreateToolhelp32Snapshot(TH32CS_SNAPMODULE,achado); MODULEENTRY32W me; me.dwSize=sizeof me;
  if(m==INVALID_HANDLE_VALUE||!Module32FirstW(m,&me)){ if(m!=INVALID_HANDLE_VALUE)CloseHandle(m); CloseHandle(h); return; }
  CloseHandle(m); modulo=(u64)me.modBaseAddr; tamModulo=me.modBaseSize; v=versaoArquivo(me.szExePath);
  proc=h; pid=achado;
  { std::lock_guard<std::mutex> l(mt); est.jogoAberto=true; est.versao=v; est.pid=pid; }
  dizer("Jogo encontrado. Carregue a campanha e clique em Conectar.");
}
void Motor::fecharJogo(bool saiu){
  if(!proc) return;
  if(!saiu&&fioJogo){ int v=0; lerMem(ponte,&v,4); if(v==0){ v=2; gravarMem(ponte,&v,4); if(WaitForSingleObject(fioJogo,5000)==WAIT_OBJECT_0) VirtualFreeEx(proc,(void*)ponte,0,MEM_RELEASE); } }
  else if(!saiu&&ponte) VirtualFreeEx(proc,(void*)ponte,0,MEM_RELEASE);
  if(fioJogo) CloseHandle(fioJogo); CloseHandle(proc); proc=nullptr; fioJogo=nullptr; ponte=0; pid=0; temInv=false; desf.clear(); ids.clear(); vistos.clear(); vezes.clear(); outroSave=false; faltasSeguidas=0;
  std::lock_guard<std::mutex> l(mt); inv.clear(); est.geracao++; est.jogoAberto=est.conectado=est.temLeitura=false; est.fila=Fila(); est.sumidos.clear(); est.podeDesfazer=0; est.pid=0;
  est.aviso="O jogo foi fechado."; est.tomAviso=0;
}
void Motor::exigirVivo(){ if(!proc||WaitForSingleObject(proc,0)!=WAIT_TIMEOUT) throw std::string("O jogo foi fechado."); if(!ponte) throw std::string("Clique em Conectar com a campanha carregada."); }

// ---------- assinaturas ----------
struct Padrao { const char* nome; const char* txt; std::vector<unsigned char> v,m; size_t anc=0,tam=0; u64 end=0; int n=0; };
static void preparar(Padrao& p){
  std::string s; for(const char* c=p.txt;*c;c++) if(*c!=' ') s+=*c;
  for(size_t i=0;i+1<s.size();i+=2){ int v=0,m=0; for(int k=0;k<2;k++){ char c=s[i+k]; v<<=4;m<<=4; if(c!='?'){ v|=c<='9'?c-'0':c-'A'+10; m|=15; } } p.v.push_back(v); p.m.push_back(m); }
  size_t ini=0,n=0; for(size_t i=0;i<=p.m.size();i++){ if(i<p.m.size()&&p.m[i]==255){ if(!n) ini=i; n++; if(n>p.tam){p.tam=n;p.anc=ini;} } else n=0; }
}
static void procurar(Padrao& p,const unsigned char* b,size_t n,size_t novo,u64 base){
  // Horspool sobre o maior trecho fixo do padrao. "novo": so contam inicios antes dele.
  const unsigned char* a=&p.v[p.anc]; size_t t=p.tam; size_t pula[256]; for(auto&x:pula)x=t; for(size_t i=0;i+1<t;i++)pula[a[i]]=t-1-i;
  for(size_t i=p.anc;i+t<=n;i+=pula[b[i+t-1]]) if(b[i+t-1]==a[t-1]&&!memcmp(b+i,a,t)){
    size_t ini=i-p.anc; if(ini>=novo||ini+p.v.size()>n) continue; bool ok=true;
    for(size_t k=0;k<p.v.size()&&ok;k++) ok=(b[ini+k]&p.m[k])==p.v[k];
    if(ok){ p.n++; if(!p.end) p.end=base+ini; } }
}
void Motor::instalar(){
  std::string v; { std::lock_guard<std::mutex> l(mt); v=est.versao; }
  if(!v.empty()&&v!="1.8.0") throw "Esta versão do jogo é a "+v+". A Forja foi feita para a 1.8.0, então não vou mexer nela.";
  Padrao P[]={ {"call1","48 89 5C 24 08 48 89 6C 24 10 48 89 74 24 18 48 89 7C 24 20 41 56 48 81 EC E0 00 00 00 48 8B D9"},
   {"aob1","48 8B 0D ?? ?? ?? ?? 33 D2 48 81 C1 80 04 00 00 E8 ?? ?? ?? ?? 48 8B D8"},
   {"aobE","48 8B 05 ?? ?? ?? ?? 8B 90 ?? ?? 00 00 3? ?? 0F 93 ?0 C3"},
   {"inv1","48895C24??574883EC??4889CF4881C1A8000000E8????????84C075??488D87????????488B5C24??4883C4??5FC3"},
   {"inv2","488B0D????????41B001498BD6E8????????4885C074??488BC8E8????????48894424??488D4C24??0FB68424????????45"},
   {"inv3","488B1D????????488B48??488B01FF90????????0FB64B??488B00488B0CC84885C974??488B010F28D6488BD6"},
   {"inv4","E8????????4885C074??488B90????????4885D274??488B80????????48"},
   {"inv5","FF90????????41B101488D5424??450FB6C1488BC8E8????????488D5424??"} };
  for(auto&p:P) preparar(p);
  const size_t BL=8<<20, SB=128; std::vector<unsigned char> b(BL+SB);
  for(u64 a=modulo,f=modulo+tamModulo;a<f;){ MEMORY_BASIC_INFORMATION i; if(!VirtualQueryEx(proc,(void*)a,&i,sizeof i)) break;
    u64 fr=std::min(f,(u64)i.BaseAddress+i.RegionSize);
    if(i.State==MEM_COMMIT&&(i.Protect&(PAGE_EXECUTE_READ|PAGE_EXECUTE_READWRITE|PAGE_EXECUTE_WRITECOPY))&&!(i.Protect&PAGE_GUARD))
      for(u64 x=a;x<fr;x+=BL){ size_t n=(size_t)std::min<u64>(BL+SB,fr-x); if(sair) throw std::string("Encerrando."); if(!lerMem(x,b.data(),n)) continue; for(auto&p:P) procurar(p,b.data(),n,BL,x); }
    a=fr; }
  for(auto&p:P){ if(!p.end) throw std::string("Não reconheci esta versão do jogo (assinatura ")+p.nome+"). Nada foi alterado.";
    if(v.empty()&&p.n!=1) throw std::string("Não consegui confirmar a versão do jogo (assinatura ")+p.nome+"). Nada foi alterado."; }
  auto rel=[&](u64 ins,int des,int tam){ return ins+tam+(long long)le<int>(ins+des); };
  auto cham=[&](u64 ins){ if(le<unsigned char>(ins)!=0xE8) throw std::string("O código do jogo está diferente do esperado. Nada foi alterado."); return rel(ins,1,5); };
  Cab c{}; c.global=rel(P[1].end,3,7); c.aloc=rel(P[2].end,3,7); c.rcx=P[1].end; c.getitem=P[0].end; c.sleep=(u64)GetProcAddress(GetModuleHandleW(L"kernel32.dll"),"Sleep");
  c.inv1=cham(P[6].end); c.inv2=cham(P[4].end+0x1A); c.idx=rel(P[5].end,3,7); c.objeto=P[3].end; c.texto=cham(P[7].end+0x15);
  size_t n=ponte_fim-ponte_ini; std::vector<unsigned char> cod(ponte_ini,ponte_fim); memcpy(cod.data(),&c,sizeof c);
  u64 r=(u64)VirtualAllocEx(proc,0,n,MEM_COMMIT|MEM_RESERVE,PAGE_EXECUTE_READWRITE);
  if(!r||!gravarMem(r,cod.data(),n)) throw std::string("Não consegui preparar a ligação com o jogo.");
  ponte=r; std::lock_guard<std::mutex> l(mt); est.conectado=true;
}
void Motor::rodar(u64 e,u64 par,DWORD ms){
  HANDLE t=CreateRemoteThread(proc,0,0,(LPTHREAD_START_ROUTINE)e,(void*)par,0,0); if(!t) throw std::string("O Windows bloqueou a ligação com o jogo. Veja se o antivírus está barrando a Forja.");
  DWORD r=WaitForSingleObject(t,ms); CloseHandle(t); if(r!=WAIT_OBJECT_0) throw std::string("O jogo demorou para responder. Tente de novo.");
}
u64 Motor::chamarInventario(){ exigirVivo(); rodar(ponte+(ponte_t_inventario-ponte_ini),0,8000); u64 v=le<u64>(ponte+offsetof(Cab,vetor)); if(!v) throw std::string("Nenhuma campanha carregada."); return v; }

// ---------- leitura ----------
std::vector<Espaco> Motor::foto(u64& vet,u64& base,int& n){
  vet=chamarInventario(); base=le<u64>(vet); n=le<int>(vet+8)&0x7FFF;
  if(base<=65536||n<10||n>7000) throw std::string("O inventário lido não faz sentido. Espere a campanha terminar de carregar.");
  std::vector<unsigned char> b((size_t)n*0x48); if(!lerMem(base,b.data(),b.size())) throw std::string("O inventário mudou durante a leitura. Tente de novo.");
  std::vector<Espaco> r; r.reserve(n); int erros=0,conhecidos=0; std::map<u64,std::pair<u64,std::string>> cache;
  for(int i=0;i<n;i++){ unsigned char* s=&b[i*0x48]; Espaco e; e.indice=i; e.end=base+i*0x48ull; memcpy(&e.qtd,s,4); memcpy(&e.item,s+8,8); memcpy(&e.poder,s+0x20,4);
    auto it=cache.find(e.item);
    if(it==cache.end()){ std::pair<u64,std::string> x; if(e.item>65536&&lerMem(e.item+0x10,&x.first,8)){ u64 p=e.item; bool ok=true; for(int d:{0,0x10,0,0x10}) if(!lerMem(p+d,&p,8)){ok=false;break;}
        char t[65]={}; if(ok&&p>65536){ SIZE_T k=0; ReadProcessMemory(proc,(void*)p,t,64,&k); for(char* q=t;*q;q++) if((unsigned char)*q<32||(unsigned char)*q>126){ *q=0; break; } } x.second=t; } it=cache.emplace(e.item,x).first; }
    e.id=it->second.first; e.tipo=it->second.second;
    if(!e.id||e.id>=(1ull<<56)||e.qtd<0||e.qtd>=1000000000){ erros++; continue; }
    e.cat=catalogoPorId(e.id); if(e.cat) conhecidos++; r.push_back(e); }
  if(erros>std::max(1,n/40)||r.size()<10||conhecidos<5) throw std::string("O inventário lido não parece confiável. Nada foi alterado.");
  return r;
}
void Motor::buscarNomes(std::vector<Espaco>& v){
  std::vector<u64> bl(1); std::vector<u64> quem; std::set<u64> ja;
  for(auto&e:v) if(!nomes.count(e.id)&&ja.insert(e.id).second){ bl.push_back(e.end); bl.push_back(0); quem.push_back(e.id); }
  if(quem.empty()) return; bl[0]=quem.size(); size_t n=bl.size()*8;
  u64 m=(u64)VirtualAllocEx(proc,0,n,MEM_COMMIT|MEM_RESERVE,PAGE_READWRITE); if(!m) return;
  bool fim=false; try{ if(gravarMem(m,bl.data(),n)){ rodar(ponte+(ponte_t_nomes-ponte_ini),m,15000); fim=true; lerMem(m,bl.data(),n);
    for(size_t i=0;i<quem.size();i++){ wchar_t t[129]={}; u64 p=bl[2+i*2]; SIZE_T k=0; if(p>65536) ReadProcessMemory(proc,(void*)p,t,256,&k); t[128]=0; std::wstring w; for(wchar_t*q=t;*q;q++) if(*q>=32) w+=*q; nomes[quem[i]]=u8(w); } } }catch(...){ if(!fim) return; }
  VirtualFreeEx(proc,(void*)m,0,MEM_RELEASE);
}
void Motor::lerTudo(bool comNomes){
  u64 a,b,a2,b2; int n,n2; std::vector<Espaco> v;
  for(int t=0;;t++){ v=foto(a,b,n); auto w=foto(a2,b2,n2); bool ig=a==a2&&b==b2&&n==n2&&v.size()==w.size(); for(size_t i=0;ig&&i<v.size();i++) ig=v[i].id==w[i].id&&v[i].item==w[i].item; if(ig){v=w;break;} if(t==2) throw std::string("O inventário mudou durante a leitura. Tente de novo."); }
  if(comNomes) buscarNomes(v);
  std::map<u64,int> cop; for(auto&e:v) if(e.qtd>0) cop[e.id]++;
  for(auto&e:v) if(e.qtd>0){ auto r=reg.find(e.id); if(r!=reg.end()&&r->second=='P'&&!est.fila.ativa) registrar("V",e.id,"confirmado depois"); }
  for(auto&e:v){ auto i=nomes.find(e.id); e.nome=i!=nomes.end()&&!i->second.empty()?i->second:e.cat?e.cat->nome:"Sem nome ("+hexa(e.id)+")"; e.protegido=tipoProtegido(e.tipo,e.cat,e.id); e.copias=std::max(1,cop[e.id]); auto r=reg.find(e.id); e.daForja=r!=reg.end()&&r->second=='V'; e.duplicavel=aceitaDuplicar(e); }
  if(temInv) compararLeituras(v); for(auto&e:v) if(e.qtd>0) vistos.insert(e.id);
  ultimaLeitura=GetTickCount(); temInv=true;
  { std::lock_guard<std::mutex> l(mt); inv=v; est.geracao++; est.temLeitura=true; }
  calcularSumidos();
}
// Anota tudo o que saiu do inventario entre duas leituras. Serve para descobrir a causa.
void Motor::compararLeituras(const std::vector<Espaco>& novo){
  std::map<u64,int> q; std::set<u64> nz; for(auto&e:novo){ q[e.id]+=e.qtd; if(!e.qtd) nz.insert(e.id); }
  std::set<u64> ja; std::string t; int alheios=0; char h[32]; time_t a=time(0); strftime(h,sizeof h,"%Y-%m-%d %H:%M:%S",localtime(&a));
  for(auto&e:inv) if(e.qtd>0&&q[e.id]==0&&ja.insert(e.id).second){
    auto r=reg.find(e.id); if(r!=reg.end()&&r->second=='X') continue;
    bool dur=!e.protegido&&e.tipo.compare(0,5,"Craft")&&e.tipo.compare(0,5,"Consu")&&e.tipo.compare(0,5,"Edibl")&&e.tipo.compare(0,5,"Commo");
    if(!e.daForja&&dur&&e.cat&&origemLivre(e.cat->origem)) alheios++; // pagos nao contam: eles somem junto na viagem
    t+=std::string(h)+";"+hexa(e.id)+";"+e.nome+";"+e.tipo+";"+(e.cat?g_origens[e.cat->origem]:"Fora do catálogo")+";"+(nz.count(e.id)?"quantidade zerada":"espaço removido")+";"+(e.daForja?"adicionado pelo menu":"do jogo")+";"+std::to_string(inv.size())+">"+std::to_string(novo.size())+"\r\n"; }
  if(alheios>=5) outroSave=true;
  if(t.empty()) return; fs::path p=fs::path(dir)/L"sumicos.csv"; std::error_code ec; bool cab=!fs::exists(p,ec);
  std::ofstream f(p,std::ios::app|std::ios::binary); if(cab) f<<"\xEF\xBB\xBFHora;ID;Nome;Tipo;Origem;Como saiu;Quem adicionou;Tamanho do inventário\r\n"; f<<t;
}
void Motor::calcularSumidos(){
  std::set<u64> tem,zero; for(auto&e:inv){ if(e.qtd>0) tem.insert(e.id); else zero.insert(e.id); }
  std::vector<Sumido> s; for(auto&r:reg) if(r.second=='V'&&!tem.count(r.first)){ auto c=catalogoPorId(r.first); if(c&&c->cat>=11&&c->cat<=13) continue; // missoes, peixes e materiais se gastam
    bool vz=zero.count(r.first); s.push_back({r.first,nomeDe(r.first),c?g_origens[c->origem]:"Origem incerta",c&&podeAdicionar(*c)&&!vz,vz}); }
  std::lock_guard<std::mutex> l(mt); est.sumidos=s;
}

// ---------- adicionar ----------
// Item livre sempre pode. Item pago so quando foi o proprio jogo que o colocou no inventario:
// se o menu ou a tabela antiga ja mexeu nesse ID, nao da para dizer que ele e do jogador.
bool Motor::aceitaDuplicar(const Espaco& e) const { return e.qtd>0&&!e.protegido&&e.cat&&!e.cat->bloqueado&&e.cat->cat!=11&&(origemLivre(e.cat->origem)||!reg.count(e.id)); }
long long Motor::quanto(u64 id) const { long long n=0; for(auto&e:inv) if(e.id==id) n+=e.qtd; return n; }
void Motor::duplicar(std::vector<u64> v){ enfileirar([=,this]{
  exigirVivo(); if(est.fila.ativa) throw std::string("Já existe uma fila em andamento."); lerTudo(false); garantirCopia();
  std::vector<u64> ok; std::set<u64> ja; for(u64 id:v) for(auto&e:inv) if(e.id==id&&e.duplicavel&&ja.insert(id).second) ok.push_back(id);
  if(ok.empty()) throw std::string("Nenhum dos itens marcados pode ser duplicado.");
  ids=ok; prox=0; qtdFila=1; filaReposicao=false; filaDuplicar=true; Fila f; f.ativa=true; f.total=(int)ok.size();
  { std::lock_guard<std::mutex> l(mt); est.fila=f; } dizer("Duplicando itens em segundo plano."); }); }
void Motor::adicionar(std::vector<u64> v,int qtd,bool rep){ enfileirar([=,this]{
  exigirVivo(); if(est.fila.ativa) throw std::string("Já existe uma fila em andamento."); lerTudo(false); garantirCopia();
  std::vector<u64> ok; for(u64 id:v){ auto c=catalogoPorId(id); if(c&&podeAdicionar(*c)) ok.push_back(id); }
  if(ok.empty()) throw std::string("Nenhum item disponível para adicionar.");
  ids=ok; prox=0; qtdFila=std::max(1,std::min(100,qtd)); filaReposicao=rep; filaDuplicar=false; Fila f; f.ativa=true; f.total=(int)ok.size();
  { std::lock_guard<std::mutex> l(mt); est.fila=f; } dizer("Enviando itens em segundo plano."); }); }
void Motor::pausar(){ std::lock_guard<std::mutex> l(mt); if(est.fila.ativa) est.fila.pausada=!est.fila.pausada; }
void Motor::parar(){ std::lock_guard<std::mutex> l(mt); if(est.fila.ativa) est.fila.parar=true; }
void Motor::enviar(u64 id,int qtd){
  if(!fioJogo){ fioJogo=CreateRemoteThread(proc,0,0,(LPTHREAD_START_ROUTINE)(ponte+(ponte_t_adicionar-ponte_ini)),0,0,0); if(!fioJogo) throw std::string("O Windows bloqueou a ligação com o jogo."); }
  if(le<int>(ponte)!=0) throw std::string("O jogo ainda está ocupado com o pedido anterior.");
  long long antes=quanto(id); if(!filaDuplicar) registrar("P",id); int um=1;
  if(!gravarMem(ponte+offsetof(Cab,qtd),&qtd,4)||!gravarMem(ponte+offsetof(Cab,item),&id,8)||!gravarMem(ponte,&um,4)) throw std::string("Não consegui enviar o pedido ao jogo.");
  DWORD t=GetTickCount(); while(le<int>(ponte)==1){ exigirVivo(); if(GetTickCount()-t>20000) throw std::string("O jogo não respondeu ao pedido de ")+nomeDe(id)+"."; Sleep(40); }
  for(int i=0;i<6;i++){ for(int k=0;k<(i?30:1);k++){ if(sair) return; Sleep(100); } lerTudo(false); if(quanto(id)>antes){ if(!filaDuplicar) registrar("V",id); return; } }
  throw "O jogo não confirmou "+nomeDe(id)+". Parei a fila e não vou repetir esse item sozinho.";
}
void Motor::passoFila(){
  Fila f; { std::lock_guard<std::mutex> l(mt); f=est.fila; } if(!f.ativa) return;
  auto fim=[&](const std::string& m,int tom){ { std::lock_guard<std::mutex> l(mt); est.fila.ativa=false; est.fila.atual.clear(); } ids.clear(); if(proc&&ponte) try{ lerTudo(true);}catch(...){} dizer(m,tom); };
  std::string res=std::to_string(f.confirmados)+(f.confirmados==1?" item confirmado":" itens confirmados")+" e "+std::to_string(f.pulados)+(f.pulados==1?" pulado":" pulados");
  if(f.parar){ fim("Fila parada: "+res+".",2); return; }
  if(f.pausada) return;
  if(prox>=ids.size()){ fim("Fila concluída: "+res+". Faça um salvamento manual no jogo agora.",1); return; }
  u64 id=ids[prox++]; auto c=catalogoPorId(id);
  { std::lock_guard<std::mutex> l(mt); est.fila.atual=c->nome; }
  try{
    lerTudo(false); bool pula=false; std::string g=c->grupo;
    for(auto&e:inv) if(e.id==id||(!g.empty()&&e.cat&&g==e.cat->grupo)) pula=true;
    auto r=reg.find(id); if(filaReposicao&&r!=reg.end()&&r->second=='P') pula=true; // sem confirmacao, so repete se a pessoa pedir
    if(filaDuplicar){ pula=true; for(auto&e:inv) if(e.id==id&&e.duplicavel) pula=false; }
    if(!pula){ enviar(id,c->cat==13?qtdFila:1); }
    std::lock_guard<std::mutex> l(mt); est.fila.feitos++; if(pula) est.fila.pulados++; else est.fila.confirmados++;
  }catch(std::string& e){ fim(e,2); }
}
void Motor::repor(){ std::vector<u64> v; { std::lock_guard<std::mutex> l(mt); for(auto&s:est.sumidos) if(s.reposivel) v.push_back(s.id); } if(!v.empty()) adicionar(v,1,true); }
void Motor::esquecer(std::vector<u64> v){ enfileirar([=,this]{ for(u64 id:v) registrar("X",id,"esquecido"); if(temInv) calcularSumidos(); dizer("Pronto, não aviso mais sobre esses itens."); }); }

// ---------- limpar ----------
// So marca X quando o menu acompanhava o item e a ultima copia dele saiu. L fica como historico.
void Motor::anotarLimpeza(const Alvo& a,const std::vector<Alvo>& feitos){
  long long resta=quanto(a.id)-a.qtd; for(auto&f:feitos) if(f.id==a.id) resta-=f.qtd;
  auto r=reg.find(a.id); std::string x="limpo, quantidade "+std::to_string(a.qtd);
  if(r==reg.end()||resta>0){ historico("L",a.id,x); return; }
  if(r->second=='V') eraDaForja.insert(a.id);
  registrar("X",a.id,x);
}
void Motor::limpar(std::vector<Alvo> al){ enfileirar([=,this]{
  exigirVivo(); { std::lock_guard<std::mutex> l(mt); if(est.fila.ativa) throw std::string("Espere a fila terminar antes de limpar."); }
  garantirCopia(); lerTudo(false); eraDaForja.clear();
  u64 vet=chamarInventario(),base=le<u64>(vet); int n=le<int>(vet+8)&0x7FFF; std::map<u64,const Espaco*> m; for(auto&e:inv) m[e.end]=&e;
  for(auto&a:al){ auto i=m.find(a.end); if(i==m.end()||i->second->id!=a.id||i->second->item!=a.item||i->second->qtd!=a.qtd) throw std::string("O inventário mudou desde a revisão. Revise a limpeza de novo. Nada foi removido."); if(i->second->protegido) throw std::string("A lista tem item protegido. Nada foi removido."); }
  std::vector<Alvo> feitos; int zero=0;
  try{ int k=0; for(auto&a:al){
      if(++k%25==0&&chamarInventario()!=vet) throw std::string("o inventário mudou de lugar");
      if(le<u64>(vet)!=base||(le<int>(vet+8)&0x7FFF)!=n||le<u64>(a.end+8)!=a.item||le<u64>(a.item+0x10)!=a.id||le<int>(a.end)!=a.qtd) throw std::string("o inventário mudou");
      anotarLimpeza(a,feitos); feitos.push_back(a);
      if(!gravarMem(a.end,&zero,4)||le<int>(a.end)!=0) throw std::string("a gravação falhou"); }
  }catch(std::string& e){ int v=0; for(auto&a:feitos) try{ if(le<u64>(vet)==base&&le<u64>(a.end+8)==a.item&&gravarMem(a.end,&a.qtd,4)){ v++; if(eraDaForja.erase(a.id)) registrar("V",a.id,"limpeza devolvida"); } }catch(...){}
    try{ lerTudo(false);}catch(...){} throw "A limpeza parou porque "+e+". Devolvi "+std::to_string(v)+" de "+std::to_string(feitos.size())+" itens."; }
  desf=feitos; { std::lock_guard<std::mutex> l(mt); est.podeDesfazer=(int)desf.size(); } lerTudo(false);
  dizer(std::to_string(feitos.size())+(feitos.size()==1?" item limpo":" itens limpos")+". Confira no jogo antes de salvar.",1); }); }
void Motor::desfazer(){ enfileirar([this]{
  exigirVivo(); if(desf.empty()) throw std::string("Não há limpeza para desfazer."); lerTudo(false); int v=0; std::set<u64> usado;
  for(auto&a:desf) for(auto&e:inv) if(e.item==a.item&&e.id==a.id&&e.qtd==0&&!usado.count(e.end)){ if(le<u64>(e.end+8)==a.item&&le<int>(e.end)==0&&gravarMem(e.end,&a.qtd,4)&&le<int>(e.end)==a.qtd){ usado.insert(e.end); v++; if(eraDaForja.erase(a.id)) registrar("V",a.id,"limpeza desfeita"); } break; }
  int t=(int)desf.size(); if(v==t) desf.clear(); { std::lock_guard<std::mutex> l(mt); est.podeDesfazer=(int)desf.size(); } lerTudo(false);
  dizer(v==t?"Limpeza desfeita.":"Voltaram "+std::to_string(v)+" de "+std::to_string(t)+" itens. Os outros já saíram do jogo; use a cópia do save.",v==t?1:2); }); }

// ---------- laco ----------
void Motor::conectar(){ enfileirar([this]{ if(!proc) abrirJogo(); if(!proc) throw std::string("Não achei o Valhalla aberto."); if(!ponte){ dizer("Conectando ao jogo…"); instalar(); } lerTudo(true); dizer("Conectado. O inventário foi lido.",1); }); }
void Motor::ler(){ enfileirar([this]{ exigirVivo(); lerTudo(true); dizer("Inventário atualizado.",1); }); }
void Motor::laco(){
  DWORD busca=0;
  while(!sair){
    Tarefa t; { std::lock_guard<std::mutex> l(mt); if(!tarefas.empty()){ t=tarefas.front(); tarefas.pop_front(); est.ocupado=true; } }
    if(t){ try{t();}catch(std::string& e){dizer(e,2);}catch(std::exception& e){dizer(std::string("Falha inesperada: ")+e.what(),2);} std::lock_guard<std::mutex> l(mt); est.ocupado=!tarefas.empty(); continue; }
    if(proc&&WaitForSingleObject(proc,0)!=WAIT_TIMEOUT) fecharJogo(true);
    if(!proc&&GetTickCount()-busca>2000){ busca=GetTickCount(); abrirJogo(); }
    bool fila; { std::lock_guard<std::mutex> l(mt); fila=est.fila.ativa&&(!est.fila.pausada||est.fila.parar); }
    if(fila) passoFila();
    else if(proc&&ponte&&vigiar&&!est.fila.ativa&&GetTickCount()-ultimaLeitura>intervalo){
      size_t antes=est.sumidos.size();
      try{ lerTudo(false); auto s=estado().sumidos; if(outroSave){ outroSave=false; vistos.clear(); vezes.clear(); faltasSeguidas=0; dizer("Parece que outro save foi carregado. Não vou repor nada nele sozinho.",2); }
        else if(s.size()>antes) dizer(std::to_string(s.size())+(s.size()==1?" item sumiu":" itens sumiram")+" do inventário. Veja a aba Sumiram.",2);
        for(auto&e:inv) if(e.qtd>0) vistos.insert(e.id);
        std::vector<u64> v; for(auto&x:s) if(x.reposivel&&vistos.count(x.id)&&vezes[x.id]<10) v.push_back(x.id);
        // So repoe o que ja estava aqui nesta sessao e faltou em duas leituras seguidas.
        faltasSeguidas=v.empty()?0:faltasSeguidas+1;
        if(reporSozinho&&faltasSeguidas>=2){ faltasSeguidas=0; for(u64 id:v) vezes[id]++; adicionar(v,1,true); }
      }catch(std::string&){ ultimaLeitura=GetTickCount(); } }
    WaitForSingleObject(acorda,fila?60:250);
  }
  fecharJogo(false);
}
