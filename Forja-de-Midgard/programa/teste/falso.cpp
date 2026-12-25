// Jogo de mentira: mesmo nome, versao, assinaturas e formato de inventario. Le ordens em comando.txt.
#include <windows.h>
#include <cstdio>
#include <cstdint>
#include <cstring>
#include <map>
#include <string>
typedef uint64_t u64;
struct ItemCat{u64 id;int cat,origem,bloqueado;const char*nome,*grupo;};
#include "../src/catalogo.inc"
extern "C" { void f_getitem(); u64 g_global,g_aloc,g_idx;
 int alinh=0,extra=0; static FILE* lg; static CRITICAL_SECTION cs;
 #define AL() if(((u64)__builtin_frame_address(0)&15)!=0) alinh++
 struct Item{u64 t1,x,id;}; struct Cab{u64 slots;int n;int cap;}; 
 static unsigned char vobj[0x1000]; static Cab* cab; static bool carregado=true, naoentrega=false; static u64 bufA[0x400],bufC[32],D[4],vt[64],P[2],arr[8],alocObj[2],alocVt[16],glob[0x100],tmpI[16];
 static std::map<u64,Item*>* itens;
 static u64 tipoObj(const char* t){ u64* t3=new u64[4]{0,0,(u64)t,0}; u64* t2=new u64[1]{(u64)t3}; return (u64) new u64[6]{0,0,(u64)t2,0,0,0}; }
 static const char* tipoDe(int c){ const char* t[]={"","Weapon - Axe","Armor - Torso","Rune","Tattoo","PlayerShipPartCustomization","Rideable","Eagle","CommonGoods","Hair","CommonGoods","Quest Items","Collectibles","Crafting Materials","CommonGoods","CommonGoods","","","Weapon","Weapon"}; return t[c]; }
 static void por(u64 id,int q,const char* tipo,const wchar_t* nome){
   if(cab->n==cab->cap){ int nc=cab->cap+8; void* m=calloc(nc,0x48); memcpy(m,(void*)cab->slots,cab->n*0x48); cab->slots=(u64)m; cab->cap=nc; }
   Item*& it=(*itens)[id]; if(!it) it=new Item{tipoObj(tipo),0,id}; unsigned char* s=(unsigned char*)cab->slots+0x48*cab->n; memset(s,0,0x48); *(int*)s=q; *(u64*)(s+8)=(u64)it; *(int*)(s+0x20)=tipo[0]=='W'?cab->n%27+1:0;
   if(nome){ u64* ob=new u64[4]{0,0,(u64)nome,0}; u64* h=new u64[2]{(u64)ob,0x80000000}; *(u64*)(s+0x10)=(u64)h; }
   cab->n++; }
 u64 c_nada(){return 0;} int c_zero(){return 0;}
 void c_getitem(u64 id,int q,int a,int b,u64 c,u64 d,u64 e){ AL(); if(a!=0||b!=2||c!=3||d!=1||e!=2||*(int*)((char*)glob+0x480)!=2) extra++; EnterCriticalSection(&cs); fprintf(lg,"getitem %016llX %d\n",id,q); fflush(lg); for(auto&k:CATALOGO) if(k.id==id&&!naoentrega) por(id,q,tipoDe(k.cat),0); LeaveCriticalSection(&cs); }
 u64 c_inv1(){ AL(); return carregado?(u64)bufA:0; } u64 c_inv2(u64 b){ AL(); if(b!=0x1234) extra++; return (u64)bufC; } u64 c_v(u64 d){ if(d!=(u64)D) extra++; return (u64)P; }
 void c_texto(u64 p,u64* o,int um){ AL(); if(um!=1) extra++; *o=*(u64*)p; } void c_cria(){ AL(); fprintf(lg,"tls+\n"); fflush(lg);} void c_apaga(){ fprintf(lg,"tls-\n"); fflush(lg);} }
int main(){ InitializeCriticalSection(&cs); lg=fopen("jogo.log","wb"); itens=new std::map<u64,Item*>; cab=(Cab*)(vobj+16); cab->cap=8; cab->slots=(u64)calloc(8,0x48);
 glob[0x90]=777; g_global=(u64)glob; alocVt[3]=(u64)c_cria; alocVt[4]=(u64)c_apaga; alocObj[0]=(u64)alocVt; g_aloc=(u64)alocObj; static unsigned char ix[0x50]; ix[0x41]=3; g_idx=(u64)ix;
 bufA[0x15F8/8]=0x1234; bufC[0x70/8]=(u64)D; D[0]=(u64)vt; vt[0xA0/8]=(u64)c_v; P[0]=(u64)arr; arr[3]=(u64)cab+0x324;
 por(0x1BFDB9F655ull,5000,"Money",L"Prata"); por(0xABC123,1,"HiddenBlade",L"Lâmina Oculta"); por(0xABC124,1,"Quest Items",L"Carta selada");
 int n=0; for(auto&c:CATALOGO) if(c.origem==0&&c.cat!=11&&n<60){ if(n%2==0) por(c.id,1,tipoDe(c.cat),c.cat==1?L"Machado em português":0); n++; }
 u64 rep=0; for(auto&c:CATALOGO) if(c.cat==3&&c.origem==0){ if(!rep) rep=c.id; } for(int i=0;i<3;i++) por(rep,1,"Rune",L"Runa repetida");
 { const ItemCat* p=0; for(auto&c:CATALOGO) if(c.origem==8&&!p) p=&c; por(p->id,1,"Weapon - Axe",0); }
 f_getitem==nullptr?(void)0:(void)0; WNDCLASSW w{}; w.lpfnWndProc=DefWindowProcW; w.lpszClassName=L"falso"; w.hbrBackground=CreateSolidBrush(RGB(60,80,60)); RegisterClassW(&w); HWND h=CreateWindowW(L"falso",L"Valhalla de mentira",WS_POPUP|WS_VISIBLE,0,0,GetSystemMetrics(0),GetSystemMetrics(1),0,0,0,0); SetForegroundWindow(h);
 for(;;){ MSG m; while(PeekMessageW(&m,0,0,0,PM_REMOVE)) DispatchMessageW(&m); Sleep(50); FILE* f=fopen("comando.txt","r"); if(!f) continue; char l[128]={}; fgets(l,128,f); fclose(f); remove("comando.txt"); EnterCriticalSection(&cs);
   if(!strncmp(l,"viajar",6)){ // some tudo que entrou depois do inicio
     int base=cab->cap; (void)base; static int ini=0; int k=atoi(l+6); cab->n-=k; }
   if(!strncmp(l,"menu",4)) carregado=false; if(!strncmp(l,"volta",5)) carregado=true; if(!strncmp(l,"recusa",6)) naoentrega=true; if(!strncmp(l,"entrega",7)) naoentrega=false;
   if(!strncmp(l,"frente",6)) SetForegroundWindow(h);
   if(!strncmp(l,"outro",5)) cab->n=25;
   if(!strncmp(l,"estado",6)){ fprintf(lg,"estado n=%d alinh=%d extra=%d flag=%llu\n",cab->n,alinh,extra,glob[0x90]); for(int i=0;i<cab->n;i++){ u64 s=cab->slots+0x48*i; fprintf(lg,"%d %016llX %d\n",i,(*(Item**)(s+8))->id,*(int*)s);} fflush(lg);} 
   if(!strncmp(l,"fim",3)) return 0; LeaveCriticalSection(&cs); } }
