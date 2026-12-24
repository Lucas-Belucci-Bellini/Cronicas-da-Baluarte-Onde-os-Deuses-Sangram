// Forja de Midgard: janela, atalhos, bandeja e telas.
#include "motor.h"
#include <d3d11.h>
#include <shellapi.h>
#include <shlobj.h>
#include <algorithm>
#include <cstring>
#include "imgui.h"
#include "imgui_impl_win32.h"
#include "imgui_impl_dx11.h"
extern IMGUI_IMPL_API LRESULT ImGui_ImplWin32_WndProcHandler(HWND,UINT,WPARAM,LPARAM);
static ID3D11Device* dev; static ID3D11DeviceContext* ctx; static IDXGISwapChain* sc; static ID3D11RenderTargetView* rtv;
enum Modo { OCULTO, MINI, PAINEL }; static Modo modo=OCULTO; static HWND jan; static HWND janJogo; static bool sairAgora=false; static float esc=1;
static const UINT WM_BANDEJA=WM_APP+1; static NOTIFYICONDATAW ban; static UINT msgBarra; static ImFont* fTitulo; static bool avisouBandeja=false;
static Estado E; static std::vector<Espaco> inv; static u64 ger=0;
static std::set<u64> marcaInv, marcaCat; static bool revisar=false, desequipei=false; static std::vector<Alvo> aRemover; static std::vector<std::string> nomesRemover;
static const ImVec4 OURO(.95f,.78f,.49f,1), MENTA(.53f,.89f,.80f,1), ALERTA(.96f,.64f,.55f,1), SUAVE(.66f,.75f,.80f,1);

static void alvoRender(){ ID3D11Texture2D* t; if(sc->GetBuffer(0,IID_PPV_ARGS(&t))==S_OK){ dev->CreateRenderTargetView(t,0,&rtv); t->Release(); } }
static bool criarD3D(){
  DXGI_SWAP_CHAIN_DESC d{}; d.BufferCount=2; d.BufferDesc.Format=DXGI_FORMAT_R8G8B8A8_UNORM; d.BufferUsage=DXGI_USAGE_RENDER_TARGET_OUTPUT; d.OutputWindow=jan; d.SampleDesc.Count=1; d.Windowed=TRUE; d.SwapEffect=DXGI_SWAP_EFFECT_DISCARD;
  D3D_FEATURE_LEVEL q[]={D3D_FEATURE_LEVEL_11_0,D3D_FEATURE_LEVEL_10_0},r;
  for(auto t:{D3D_DRIVER_TYPE_HARDWARE,D3D_DRIVER_TYPE_WARP}) if(SUCCEEDED(D3D11CreateDeviceAndSwapChain(0,t,0,0,q,2,D3D11_SDK_VERSION,&d,&sc,&dev,&r,&ctx))){ alvoRender(); return true; }
  return false;
}
static bool ehJogo(HWND h){ DWORD p=0; GetWindowThreadProcessId(h,&p); return p&&p==E.pid; }
static void trocar(Modo m){
  if(m==modo) return; HWND fg=GetForegroundWindow(); if(fg&&ehJogo(fg)) janJogo=fg;
  HMONITOR mon=MonitorFromWindow(janJogo&&IsWindow(janJogo)?janJogo:jan,MONITOR_DEFAULTTOPRIMARY); MONITORINFO i; i.cbSize=sizeof i; GetMonitorInfoW(mon,&i); RECT r=i.rcMonitor;
  Modo antes=modo; modo=m; int W=r.right-r.left,H=r.bottom-r.top;
  if(m==OCULTO) ShowWindow(jan,SW_HIDE);
  else{
    int w=(int)((m==PAINEL?1060:350)*esc),h=(int)((m==PAINEL?720:172)*esc); w=std::min(w,W-20); h=std::min(h,H-20);
    int x=m==PAINEL?r.left+(W-w)/2:r.right-w-24,y=m==PAINEL?r.top+(H-h)/2:r.top+24;
    LONG_PTR ex=WS_EX_TOPMOST|WS_EX_TOOLWINDOW|(m==MINI?WS_EX_NOACTIVATE:0); SetWindowLongPtrW(jan,GWL_EXSTYLE,ex);
    SetWindowPos(jan,HWND_TOPMOST,x,y,w,h,SWP_FRAMECHANGED|SWP_SHOWWINDOW|(m==MINI?SWP_NOACTIVATE:0));
    if(m==PAINEL){ SetForegroundWindow(jan); SetFocus(jan); }
  }
  if(antes==PAINEL&&janJogo&&IsWindow(janJogo)) SetForegroundWindow(janJogo);
}
static void recolher(){ if(!avisouBandeja){ avisouBandeja=true; ban.uFlags=NIF_INFO; wcscpy(ban.szInfoTitle,L"A Forja continua ligada"); wcscpy(ban.szInfo,L"Aperte Insert no jogo para abrir o menu. Para sair, use o ícone aqui na bandeja."); Shell_NotifyIconW(NIM_MODIFY,&ban); } trocar(OCULTO); }
static void bandeja(){ ban.cbSize=sizeof ban; ban.hWnd=jan; ban.uID=1; ban.uFlags=NIF_MESSAGE|NIF_ICON|NIF_TIP; ban.uCallbackMessage=WM_BANDEJA; ban.hIcon=LoadIconW(GetModuleHandleW(0),MAKEINTRESOURCEW(1)); wcscpy(ban.szTip,L"Forja de Midgard"); Shell_NotifyIconW(NIM_ADD,&ban); }
// Os atalhos so existem enquanto o jogo ou a Forja esta na frente.
static void atalhos(){
  static bool on=false; HWND f=GetForegroundWindow(); bool q=f&&(f==jan||ehJogo(f)); if(q&&f!=jan) janJogo=f;
  if(q==on) return; on=q;
  if(q){ RegisterHotKey(jan,1,MOD_NOREPEAT,VK_INSERT); RegisterHotKey(jan,2,MOD_NOREPEAT,VK_HOME); RegisterHotKey(jan,3,MOD_NOREPEAT,VK_END); RegisterHotKey(jan,4,MOD_NOREPEAT|MOD_CONTROL|MOD_SHIFT,'M'); }
  else for(int i=1;i<5;i++) UnregisterHotKey(jan,i);
}
static LRESULT CALLBACK Proc(HWND h,UINT m,WPARAM w,LPARAM l){
  if(modo!=OCULTO&&ImGui::GetCurrentContext()&&ImGui_ImplWin32_WndProcHandler(h,m,w,l)) return 1;
  if(m==msgBarra&&m){ bandeja(); return 0; }
  switch(m){
    case WM_SIZE: if(dev&&w!=SIZE_MINIMIZED){ ctx->ClearState(); if(rtv){rtv->Release();rtv=0;} ctx->Flush(); sc->ResizeBuffers(0,LOWORD(l),HIWORD(l),DXGI_FORMAT_UNKNOWN,0); alvoRender(); } return 0;
    case WM_HOTKEY: if(w==1||w==4) trocar(modo==PAINEL?OCULTO:PAINEL); else if(w==2) trocar(modo==MINI?OCULTO:MINI); else if(w==3) g_motor.pausar(); return 0;
    case WM_MOUSEACTIVATE: if(modo==MINI) return MA_NOACTIVATE; break;
    case WM_CLOSE: recolher(); return 0;
    case WM_BANDEJA: if(LOWORD(l)==WM_LBUTTONUP) trocar(PAINEL); else if(LOWORD(l)==WM_RBUTTONUP){ HMENU k=CreatePopupMenu(); AppendMenuW(k,0,1,L"Abrir a Forja"); AppendMenuW(k,0,2,L"Minipainel"); AppendMenuW(k,MF_SEPARATOR,0,0); AppendMenuW(k,0,3,L"Sair"); POINT p; GetCursorPos(&p); SetForegroundWindow(h); int r=TrackPopupMenu(k,TPM_RETURNCMD|TPM_RIGHTBUTTON,p.x,p.y,0,h,0); DestroyMenu(k); if(r==1)trocar(PAINEL); if(r==2)trocar(MINI); if(r==3)sairAgora=true; } return 0;
    case WM_QUERYENDSESSION: return TRUE; case WM_ENDSESSION: if(w) sairAgora=true; return 0;
    case WM_DESTROY: PostQuitMessage(0); return 0; }
  return DefWindowProcW(h,m,w,l);
}
static void arrastar(){ if(ImGui::IsWindowHovered(ImGuiHoveredFlags_ChildWindows)&&!ImGui::IsAnyItemHovered()&&ImGui::IsMouseClicked(0)&&ImGui::GetMousePos().y<46*esc){ ReleaseCapture(); SendMessageW(jan,WM_NCLBUTTONDOWN,HTCAPTION,0); ImGui::GetIO().AddMouseButtonEvent(0,false); } }
static bool botao(const char* t,bool forte=false,bool ok=true,float w=0){
  if(forte){ ImGui::PushStyleColor(ImGuiCol_Button,OURO); ImGui::PushStyleColor(ImGuiCol_ButtonHovered,ImVec4(1,.86f,.6f,1)); ImGui::PushStyleColor(ImGuiCol_ButtonActive,ImVec4(.85f,.68f,.4f,1)); ImGui::PushStyleColor(ImGuiCol_Text,ImVec4(.05f,.08f,.11f,1)); }
  ImGui::BeginDisabled(!ok); bool r=ImGui::Button(t,ImVec2(w,0)); ImGui::EndDisabled(); if(forte) ImGui::PopStyleColor(4); return r; }
static std::string linhaFila(){ if(!E.fila.ativa) return "Nenhuma fila em andamento."; return std::string(E.fila.parar?"Parando":E.fila.pausada?"Pausada":"Enviando")+"  "+std::to_string(E.fila.feitos)+" de "+std::to_string(E.fila.total)+(E.fila.atual.empty()?"":":  "+E.fila.atual); }
static bool combo(const char* id,int& v,const std::vector<std::string>& o,float w){ ImGui::SetNextItemWidth(w); if(v>=(int)o.size()) v=0; bool m=false; if(ImGui::BeginCombo(id,o[v].c_str())){ for(int i=0;i<(int)o.size();i++) if(ImGui::Selectable(o[i].c_str(),i==v)){v=i;m=true;} ImGui::EndCombo(); } return m; }
static bool contem(const std::string& t,const std::string& b){ size_t i=0; while(i<b.size()){ size_t f=b.find(' ',i); if(f==std::string::npos)f=b.size(); if(f>i&&t.find(b.substr(i,f-i))==std::string::npos) return false; i=f+1; } return true; }
static std::string hexa(u64 v){ char b[24]; snprintf(b,sizeof b,"%016llX",(unsigned long long)v); return b; }
static std::string tipoPt(const Espaco& e){
  static const std::pair<const char*,const char*> t[]={{"Weapon","Arma"},{"Armor","Armadura"},{"Disguise","Roupa"},{"Rune","Runa"},{"Tattoo","Tatuagem"},{"Beard","Barba"},{"Hair","Cabelo"},{"CosmeticScheme","Visual"},{"Rideable","Montaria"},{"Eagle","Corvo"},{"PlayerShipPart","Navio"},{"Crafting","Material"},{"Consummable","Consumível"},{"Edible","Comida"},{"Collectibles","Coleção"},{"CommonGoods","Bens"},{"Head","Cabeça"},{"Hood","Capuz"},{"Mask","Máscara"},{"Quest","Missão"},{"Key","Chave"},{"Money","Dinheiro"},{"Arrow","Flecha"},{"HiddenBlade","Lâmina oculta"},{"BookOfKnowledge","Habilidade"},{"Order Member","Pista da Ordem"}};
  for(auto&x:t) if(!strncmp(e.tipo.c_str(),x.first,strlen(x.first))) return x.second; return e.tipo.empty()?"Desconhecido":e.tipo; }

static void telaInventario(){
  static char busca[96]; static int tipo=0,orig=0; static bool dup=false,forja=false; static u64 g=~0ull; static std::vector<int> vis; static std::vector<std::string> tipos{"Todos os tipos"},textos,origens; static bool muda=true;
  if(g!=ger){ g=ger; muda=true; std::string at=tipos[tipo]; std::set<std::string> t; textos.clear(); std::set<u64> ends; for(auto&e:inv){ t.insert(tipoPt(e)); textos.push_back(simplificar(e.nome+" "+(e.cat?e.cat->nome:"")+" "+hexa(e.id)+" "+e.tipo)); ends.insert(e.end); } tipos.assign(1,"Todos os tipos"); tipos.insert(tipos.end(),t.begin(),t.end()); tipo=0; for(int i=0;i<(int)tipos.size();i++) if(tipos[i]==at) tipo=i;
    for(auto i=marcaInv.begin();i!=marcaInv.end();) i=ends.count(*i)?std::next(i):marcaInv.erase(i); }
  if(origens.empty()){ origens.push_back("Todas as origens"); for(int i=0;i<g_norigens;i++) if(std::find(origens.begin(),origens.end(),g_origens[i])==origens.end()) origens.push_back(g_origens[i]); origens.push_back("Fora do catálogo"); }
  ImGui::SetNextItemWidth(300*esc); muda|=ImGui::InputTextWithHint("##b","Buscar por nome ou ID",busca,sizeof busca); ImGui::SameLine(); muda|=combo("##t",tipo,tipos,170*esc); ImGui::SameLine(); muda|=combo("##o",orig,origens,180*esc);
  ImGui::SameLine(); muda|=ImGui::Checkbox("Só repetidos",&dup); ImGui::SameLine(); muda|=ImGui::Checkbox("Só do menu",&forja); if(ImGui::IsItemHovered()) ImGui::SetTooltip("Mostra o que foi adicionado pela Forja ou pela tabela antiga.");
  if(muda){ muda=false; vis.clear(); std::string b=simplificar(busca); for(int i=0;i<(int)inv.size();i++){ auto&e=inv[i]; if(e.qtd<=0||(tipo&&tipoPt(e)!=tipos[tipo])||(dup&&e.copias<2)||(forja&&!e.daForja)) continue; if(orig&&origens[orig]!=(e.cat?g_origens[e.cat->origem]:"Fora do catálogo")) continue; if(contem(textos[i],b)) vis.push_back(i); }
    std::sort(vis.begin(),vis.end(),[](int a,int b){ auto&x=inv[a],&y=inv[b]; if(x.nome!=y.nome) return x.nome<y.nome; return x.poder>y.poder; }); }
  if(ImGui::BeginTable("inv",6,ImGuiTableFlags_ScrollY|ImGuiTableFlags_SizingStretchProp|ImGuiTableFlags_RowBg|ImGuiTableFlags_BordersInnerH|ImGuiTableFlags_Resizable,ImVec2(0,-46*esc))){
    ImGui::TableSetupScrollFreeze(0,1); ImGui::TableSetupColumn("",ImGuiTableColumnFlags_WidthFixed,34*esc); ImGui::TableSetupColumn("Item",0,4); ImGui::TableSetupColumn("Tipo",0,1.4f); ImGui::TableSetupColumn("Origem",0,1.8f); ImGui::TableSetupColumn("Qtd.",0,.7f); ImGui::TableSetupColumn("Poder",0,.7f); ImGui::TableHeadersRow();
    ImGuiListClipper c; c.Begin((int)vis.size()); while(c.Step()) for(int k=c.DisplayStart;k<c.DisplayEnd;k++){ auto&e=inv[vis[k]]; ImGui::PushID(vis[k]); ImGui::TableNextRow(); ImGui::TableNextColumn(); bool m=marcaInv.count(e.end);
      ImGui::BeginDisabled(e.protegido); if(ImGui::Checkbox("##m",&m)){ if(m) marcaInv.insert(e.end); else marcaInv.erase(e.end);} ImGui::EndDisabled(); if(e.protegido&&ImGui::IsItemHovered(ImGuiHoveredFlags_AllowWhenDisabled)) ImGui::SetTooltip("Protegido: a Forja não remove este tipo de item.");
      ImGui::TableNextColumn(); if(e.protegido) ImGui::TextDisabled("%s",e.nome.c_str()); else ImGui::TextUnformatted(e.nome.c_str()); if(e.copias>1){ ImGui::SameLine(); ImGui::TextColored(OURO,"x%d",e.copias); }
      ImGui::TableNextColumn(); ImGui::TextUnformatted(tipoPt(e).c_str()); ImGui::TableNextColumn(); ImGui::TextUnformatted(e.cat?g_origens[e.cat->origem]:"Fora do catálogo"); ImGui::TableNextColumn(); ImGui::Text("%d",e.qtd); ImGui::TableNextColumn(); if(e.poder>0&&e.poder<1000) ImGui::Text("%d",e.poder); ImGui::PopID(); }
    ImGui::EndTable(); }
  if(botao(dup?"Marcar sobras":"Marcar filtrados",false,!vis.empty())){ std::set<u64> ja; for(int i:vis){ auto&e=inv[i]; if(e.protegido) continue; if(dup&&ja.insert(e.id).second){ marcaInv.erase(e.end); continue; } marcaInv.insert(e.end); } }
  ImGui::SameLine(); if(botao("Desmarcar tudo",false,!marcaInv.empty())) marcaInv.clear(); ImGui::SameLine(); if(botao("Atualizar",false,E.conectado)) g_motor.ler();
  std::set<u64> dp; for(auto&e:inv) if(marcaInv.count(e.end)&&e.duplicavel) dp.insert(e.id);
  ImGui::SameLine(); if(botao(("Duplicar ("+std::to_string(dp.size())+")###dp").c_str(),false,!dp.empty()&&!E.fila.ativa&&!E.ocupado)){ g_motor.duplicar(std::vector<u64>(dp.begin(),dp.end())); marcaInv.clear(); }
  if(ImGui::IsItemHovered(ImGuiHoveredFlags_AllowWhenDisabled)) ImGui::SetTooltip("Cria mais uma cópia de cada item marcado. Itens pagos também, desde que tenham vindo do jogo.");
  ImGui::SameLine(); if(botao(("Desfazer ("+std::to_string(E.podeDesfazer)+")###d").c_str(),false,E.podeDesfazer>0&&!E.ocupado)) g_motor.desfazer();
  ImGui::SameLine(); ImGui::TextColored(SUAVE,"%d itens",(int)vis.size()); std::string t="Revisar limpeza ("+std::to_string(marcaInv.size())+")###r"; float w=220*esc; ImGui::SameLine(ImGui::GetContentRegionMax().x-w);
  if(botao(t.c_str(),true,!marcaInv.empty()&&!E.fila.ativa&&!E.ocupado,w)){ aRemover.clear(); nomesRemover.clear(); for(auto&e:inv) if(marcaInv.count(e.end)&&!e.protegido&&e.qtd>0){ aRemover.push_back({e.end,e.item,e.id,e.qtd}); nomesRemover.push_back(e.nome+"   ("+tipoPt(e)+", "+std::to_string(e.qtd)+")"); } desequipei=false; revisar=true; }
}
static void telaAdicionar(){
  static char busca[96]; static int cat=0,mostra=0,qtd=1; static bool muda=true; static u64 g=~0ull; static std::set<u64> tem; static std::vector<std::string> cats{"Todas as categorias"},textos; static std::vector<int> num{-1},vis;
  if(textos.empty()){ std::set<int> u; for(int i=0;i<g_ncatalogo;i++){ auto&c=g_catalogo[i]; u.insert(c.cat); textos.push_back(simplificar(std::string(c.nome)+" "+nomeCategoria(c.cat)+" "+g_origens[c.origem]+" "+hexa(c.id))); } for(int x:u){ cats.push_back(nomeCategoria(x)); num.push_back(x);} }
  if(g!=ger){ g=ger; muda=true; tem.clear(); for(auto&e:inv) tem.insert(e.id); }
  ImGui::SetNextItemWidth(330*esc); muda|=ImGui::InputTextWithHint("##b","Buscar por nome, categoria ou ID",busca,sizeof busca); ImGui::SameLine(); muda|=combo("##c",cat,cats,210*esc); ImGui::SameLine(); muda|=combo("##f",mostra,{"Que posso adicionar","Que já tenho","Pagos ou bloqueados","Catálogo inteiro"},210*esc);
  auto apto=[&](const ItemCat& c){ return podeAdicionar(c)&&!tem.count(c.id); };
  if(muda){ muda=false; vis.clear(); std::string b=simplificar(busca); for(int i=0;i<g_ncatalogo;i++){ auto&c=g_catalogo[i]; if(cat&&c.cat!=num[cat]) continue; if(mostra==0&&!apto(c)) continue; if(mostra==1&&!tem.count(c.id)) continue; if(mostra==2&&podeAdicionar(c)) continue; if(contem(textos[i],b)) vis.push_back(i); }
    for(auto i=marcaCat.begin();i!=marcaCat.end();) i=tem.count(*i)?marcaCat.erase(i):std::next(i); }
  if(ImGui::BeginTable("cat",5,ImGuiTableFlags_ScrollY|ImGuiTableFlags_SizingStretchProp|ImGuiTableFlags_RowBg|ImGuiTableFlags_BordersInnerH|ImGuiTableFlags_Resizable,ImVec2(0,-46*esc))){
    ImGui::TableSetupScrollFreeze(0,1); ImGui::TableSetupColumn("",ImGuiTableColumnFlags_WidthFixed,34*esc); ImGui::TableSetupColumn("Item",0,4); ImGui::TableSetupColumn("Categoria",0,2); ImGui::TableSetupColumn("Origem",0,2); ImGui::TableSetupColumn("Situação",0,1.6f); ImGui::TableHeadersRow();
    ImGuiListClipper c; c.Begin((int)vis.size()); while(c.Step()) for(int k=c.DisplayStart;k<c.DisplayEnd;k++){ auto&e=g_catalogo[vis[k]]; ImGui::PushID(vis[k]); ImGui::TableNextRow(); ImGui::TableNextColumn(); bool m=marcaCat.count(e.id); ImGui::BeginDisabled(!apto(e)); if(ImGui::Checkbox("##m",&m)){ if(m)marcaCat.insert(e.id); else marcaCat.erase(e.id);} ImGui::EndDisabled();
      ImGui::TableNextColumn(); ImGui::TextUnformatted(e.nome); ImGui::TableNextColumn(); ImGui::TextUnformatted(nomeCategoria(e.cat)); ImGui::TableNextColumn(); ImGui::TextUnformatted(g_origens[e.origem]); ImGui::TableNextColumn();
      if(tem.count(e.id)) ImGui::TextColored(OURO,"Já tenho"); else if(podeAdicionar(e)) ImGui::TextColored(MENTA,"Disponível"); else ImGui::TextDisabled(e.bloqueado?"Instável":e.cat==11?"Missão":!origemLivre(e.origem)?"Só consulta":"Bloqueado"); ImGui::PopID(); }
    ImGui::EndTable(); }
  if(botao("Marcar filtrados",false,E.temLeitura)) for(int i:vis) if(apto(g_catalogo[i])) marcaCat.insert(g_catalogo[i].id);
  ImGui::SameLine(); if(botao("Desmarcar tudo",false,!marcaCat.empty())) marcaCat.clear(); ImGui::SameLine(); ImGui::SetNextItemWidth(110*esc); if(ImGui::InputInt("Quantidade dos materiais",&qtd)) qtd=std::max(1,std::min(100,qtd));
  ImGui::SameLine(); ImGui::TextColored(SUAVE,"%d itens",(int)vis.size()); float w=220*esc; ImGui::SameLine(ImGui::GetContentRegionMax().x-w);
  if(botao(("Adicionar ("+std::to_string(marcaCat.size())+")###a").c_str(),true,!marcaCat.empty()&&E.conectado&&!E.fila.ativa&&!E.ocupado,w)){ g_motor.adicionar(std::vector<u64>(marcaCat.begin(),marcaCat.end()),qtd); marcaCat.clear(); }
}
static void telaSumidos(){
  bool v=g_motor.vigiar,r=g_motor.reporSozinho; if(ImGui::Checkbox("Vigiar o inventário a cada 10 segundos",&v)) g_motor.vigiar=v; ImGui::SameLine(0,28*esc); ImGui::BeginDisabled(!v); if(ImGui::Checkbox("Repor sozinho o que sumir",&r)) g_motor.reporSozinho=r; ImGui::EndDisabled();
  ImGui::PushTextWrapPos(0); ImGui::TextColored(SUAVE,"Aqui aparece o que o menu adicionou e que não está mais com o personagem. A reposição automática vale para itens do jogo base e gratuitos que estavam no inventário desde que você conectou. Um item reposto volta sem as melhorias."); ImGui::PopTextWrapPos();
  static std::set<u64> mar; int rep=0; for(auto&s:E.sumidos) rep+=s.reposivel;
  if(ImGui::BeginTable("sum",4,ImGuiTableFlags_ScrollY|ImGuiTableFlags_SizingStretchProp|ImGuiTableFlags_RowBg|ImGuiTableFlags_BordersInnerH,ImVec2(0,-46*esc))){ ImGui::TableSetupScrollFreeze(0,1); ImGui::TableSetupColumn("",ImGuiTableColumnFlags_WidthFixed,34*esc); ImGui::TableSetupColumn("Item",0,4); ImGui::TableSetupColumn("Origem",0,2); ImGui::TableSetupColumn("Situação",0,2.6f); ImGui::TableHeadersRow();
    for(auto&s:E.sumidos){ ImGui::PushID((int)(s.id^(s.id>>32))); ImGui::TableNextRow(); ImGui::TableNextColumn(); bool m=mar.count(s.id); if(ImGui::Checkbox("##m",&m)){ if(m)mar.insert(s.id); else mar.erase(s.id);} ImGui::TableNextColumn(); ImGui::TextUnformatted(s.nome.c_str()); ImGui::TableNextColumn(); ImGui::TextUnformatted(s.origem.c_str()); ImGui::TableNextColumn(); if(s.reposivel) ImGui::TextColored(MENTA,"Pode ser reposto"); else ImGui::TextColored(OURO,s.vazio?"Zerado pelo jogo":"Pago ou de origem incerta"); ImGui::PopID(); }
    ImGui::EndTable(); }
  if(botao(("Não avisar sobre os marcados ("+std::to_string(mar.size())+")###e").c_str(),false,!mar.empty())){ g_motor.esquecer(std::vector<u64>(mar.begin(),mar.end())); mar.clear(); }
  ImGui::SameLine(); if(botao("Abrir relatório de sumiços",false,GetFileAttributesW((g_motor.pasta()+L"\\sumicos.csv").c_str())!=INVALID_FILE_ATTRIBUTES)) ShellExecuteW(0,L"open",(g_motor.pasta()+L"\\sumicos.csv").c_str(),0,0,SW_SHOWNORMAL);
  float w=220*esc; ImGui::SameLine(ImGui::GetContentRegionMax().x-w); if(botao(("Repor itens ("+std::to_string(rep)+")###p").c_str(),true,rep>0&&!E.fila.ativa&&!E.ocupado,w)) g_motor.repor();
}
static void telaAjuda(){
  ImGui::PushTextWrapPos(0);
  ImGui::TextColored(OURO,"Atalhos, com o jogo na frente"); ImGui::TextUnformatted("Insert abre e recolhe o menu (ou Ctrl + Shift + M)\nHome mostra o minipainel\nEnd pausa ou continua a fila"); ImGui::Spacing();
  ImGui::TextColored(OURO,"Se o menu não aparecer por cima do jogo"); ImGui::TextUnformatted("No Valhalla, vá em Opções, Tela, e troque o modo de janela para Sem bordas."); ImGui::Spacing();
  ImGui::TextColored(OURO,"Antes de limpar"); ImGui::TextUnformatted("Desequipe o que vai remover. Dinheiro, flechas, chaves, itens de missão e habilidades ficam protegidos. A limpeza só fica definitiva quando você salva no jogo."); ImGui::Spacing();
  ImGui::TextColored(OURO,"Cópias do save"); ImGui::TextUnformatted("A Forja copia o save antes da primeira mudança de cada sessão e guarda as 10 mais recentes.");
  if(botao("Abrir pasta das cópias")){ std::wstring p=w16(E.pastaCopias); CreateDirectoryW(p.c_str(),0); ShellExecuteW(0,L"open",p.c_str(),0,0,SW_SHOWNORMAL); }
  ImGui::SameLine(); if(botao("Escolher a pasta do save")){ BROWSEINFOW b{}; b.hwndOwner=jan; b.lpszTitle=L"Escolha a pasta do save do Valhalla (geralmente 13504)"; b.ulFlags=BIF_NEWDIALOGSTYLE|BIF_RETURNONLYFSDIRS; if(auto i=SHBrowseForFolderW(&b)){ wchar_t p[MAX_PATH]; if(SHGetPathFromIDListW(i,p)) g_motor.pastaSaves(p); CoTaskMemFree(i); } }
  if(E.semCopia){ ImGui::SameLine(); if(botao("Já fiz minha cópia, seguir sem ela")) g_motor.seguirSemCopia(); }
  ImGui::Spacing(); ImGui::TextColored(OURO,"Créditos"); ImGui::TextUnformatted("Leitura do inventário, envio de itens e catálogo baseados no Raven Legacy 1.3.0 e no trabalho da comunidade do FearLess Cheat Engine. Interface feita com Dear ImGui."); ImGui::PopTextWrapPos();
  if(botao("Fechar a Forja de vez")) sairAgora=true;
}
static void painel(){
  ImGui::PushFont(fTitulo,0); ImGui::TextColored(OURO,"FORJA DE MIDGARD"); ImGui::PopFont(); float x=ImGui::GetContentRegionMax().x;
  ImGui::SameLine(x-354*esc); if(botao(E.conectado?"Conectado":"Conectar",!E.conectado&&E.jogoAberto,E.jogoAberto&&!E.conectado&&!E.ocupado,120*esc)) g_motor.conectar(); ImGui::SameLine(); if(botao("Minipainel",false,true,110*esc)) trocar(MINI); ImGui::SameLine(); if(botao("Recolher",false,true,108*esc)) recolher(); if(modo!=PAINEL) return;
  ImGui::TextColored(E.tomAviso==1?MENTA:E.tomAviso==2?ALERTA:SUAVE,"%s",E.aviso.c_str()); ImGui::Separator();
  float baixo=E.fila.ativa?66*esc:0; ImGui::BeginChild("corpo",ImVec2(0,-baixo-1));
  if(ImGui::BeginTabBar("abas")){ if(ImGui::BeginTabItem("Inventário e limpeza")){ telaInventario(); ImGui::EndTabItem(); } if(ImGui::BeginTabItem("Adicionar itens")){ telaAdicionar(); ImGui::EndTabItem(); }
    if(ImGui::BeginTabItem(("Sumiram ("+std::to_string(E.sumidos.size())+")###s").c_str())){ telaSumidos(); ImGui::EndTabItem(); } if(ImGui::BeginTabItem("Ajuda")){ telaAjuda(); ImGui::EndTabItem(); } ImGui::EndTabBar(); }
  ImGui::EndChild();
  if(E.fila.ativa){ ImGui::ProgressBar(E.fila.total?(float)E.fila.feitos/E.fila.total:0,ImVec2(-230*esc,0),""); ImGui::SameLine(); if(botao(E.fila.pausada?"Continuar":"Pausar",false,true,104*esc)) g_motor.pausar(); ImGui::SameLine(); if(botao("Parar fila",false,true,104*esc)) g_motor.parar(); ImGui::TextColored(MENTA,"%s",linhaFila().c_str()); }
  if(revisar){ ImGui::OpenPopup("Revisar limpeza"); revisar=false; }
  ImGui::SetNextWindowSize(ImVec2(600*esc,500*esc)); ImGui::SetNextWindowPos(ImGui::GetMainViewport()->GetCenter(),0,ImVec2(.5f,.5f));
  if(ImGui::BeginPopupModal("Revisar limpeza",0,ImGuiWindowFlags_NoResize|ImGuiWindowFlags_NoMove)){ ImGui::Text("Estes %d itens vão sair do inventário:",(int)aRemover.size()); ImGui::BeginChild("l",ImVec2(0,-112*esc),ImGuiChildFlags_Borders); ImGuiListClipper c; c.Begin((int)nomesRemover.size()); while(c.Step()) for(int i=c.DisplayStart;i<c.DisplayEnd;i++) ImGui::TextUnformatted(nomesRemover[i].c_str()); ImGui::EndChild();
    ImGui::Checkbox("Nenhum destes itens está equipado",&desequipei); ImGui::TextColored(SUAVE,"Dá para desfazer até você viajar, recarregar ou fechar o jogo.");
    if(botao("Limpar agora",true,desequipei,180*esc)){ g_motor.limpar(aRemover); marcaInv.clear(); ImGui::CloseCurrentPopup(); } ImGui::SameLine(); if(botao("Cancelar",false,true,140*esc)) ImGui::CloseCurrentPopup(); ImGui::EndPopup(); }
}
static void mini(){
  ImGui::TextColored(OURO,"FORJA DE MIDGARD"); ImGui::SameLine(ImGui::GetContentRegionMax().x-28*esc); if(ImGui::Button("X",ImVec2(28*esc,0))){ recolher(); return; }
  ImGui::PushTextWrapPos(0); if(E.fila.ativa){ ImGui::ProgressBar(E.fila.total?(float)E.fila.feitos/E.fila.total:0,ImVec2(-1,8*esc),""); ImGui::TextColored(MENTA,"%s",linhaFila().c_str()); } else ImGui::TextColored(E.tomAviso==1?MENTA:E.tomAviso==2?ALERTA:SUAVE,"%s",E.aviso.c_str()); ImGui::PopTextWrapPos();
  ImGui::SetCursorPosY(ImGui::GetWindowHeight()-42*esc); if(botao("Abrir menu",false,true,112*esc)) trocar(PAINEL); ImGui::SameLine(); if(botao(E.fila.pausada?"Continuar":"Pausar",false,E.fila.ativa,90*esc)) g_motor.pausar(); int rep=0; for(auto&s:E.sumidos) rep+=s.reposivel; ImGui::SameLine(); if(botao(("Repor ("+std::to_string(rep)+")###p").c_str(),false,rep&&!E.fila.ativa&&!E.ocupado,100*esc)) g_motor.repor();
}
int WINAPI wWinMain(HINSTANCE hi,HINSTANCE,LPWSTR,int){
  HANDLE so=CreateMutexW(0,TRUE,L"ForjaDeMidgard.Unica"); if(GetLastError()==ERROR_ALREADY_EXISTS){ HWND o=FindWindowW(L"ForjaDeMidgard",0); if(o) PostMessageW(o,WM_BANDEJA,0,WM_LBUTTONUP); return 0; }
  ImGui_ImplWin32_EnableDpiAwareness(); CoInitializeEx(0,COINIT_APARTMENTTHREADED); msgBarra=RegisterWindowMessageW(L"TaskbarCreated");
  WNDCLASSEXW wc{sizeof wc}; wc.lpfnWndProc=Proc; wc.hInstance=hi; wc.hCursor=LoadCursor(0,IDC_ARROW); wc.hIcon=LoadIconW(hi,MAKEINTRESOURCEW(1)); wc.lpszClassName=L"ForjaDeMidgard"; RegisterClassExW(&wc);
  esc=std::max(1.f,ImGui_ImplWin32_GetDpiScaleForMonitor(MonitorFromPoint({0,0},MONITOR_DEFAULTTOPRIMARY))); int alt=GetSystemMetrics(SM_CYSCREEN); if(720*esc>alt-20) esc=(alt-20)/720.f;
  jan=CreateWindowExW(WS_EX_TOPMOST|WS_EX_TOOLWINDOW,wc.lpszClassName,L"Forja de Midgard",WS_POPUP,0,0,400,300,0,0,hi,0);
  if(!criarD3D()){ MessageBoxW(0,L"Não consegui iniciar o vídeo da Forja (Direct3D 11).",L"Forja de Midgard",MB_ICONERROR); return 1; }
  ImGui::CreateContext(); auto& io=ImGui::GetIO(); io.IniFilename=0; io.ConfigFlags|=ImGuiConfigFlags_NavEnableKeyboard; ImGui::StyleColorsDark(); auto& s=ImGui::GetStyle();
  s.WindowRounding=0; s.FrameRounding=6; s.ChildRounding=6; s.PopupRounding=8; s.GrabRounding=6; s.TabRounding=6; s.FramePadding={10,6}; s.ItemSpacing={8,8}; s.WindowPadding={16,12}; s.CellPadding={6,4}; s.ScaleAllSizes(esc);
  auto cor=[&](int i,float r,float g,float b,float a=1){ s.Colors[i]=ImVec4(r,g,b,a); };
  cor(ImGuiCol_WindowBg,.047f,.082f,.114f); cor(ImGuiCol_PopupBg,.06f,.11f,.15f); cor(ImGuiCol_FrameBg,.105f,.19f,.25f); cor(ImGuiCol_FrameBgHovered,.14f,.25f,.32f); cor(ImGuiCol_FrameBgActive,.16f,.3f,.36f); cor(ImGuiCol_Button,.105f,.21f,.27f); cor(ImGuiCol_ButtonHovered,.13f,.32f,.33f); cor(ImGuiCol_ButtonActive,.13f,.38f,.36f);
  cor(ImGuiCol_Tab,.07f,.13f,.17f); cor(ImGuiCol_TabSelected,.13f,.32f,.29f); cor(ImGuiCol_TabHovered,.15f,.38f,.35f); cor(ImGuiCol_TabSelectedOverline,.53f,.89f,.8f); cor(ImGuiCol_TableHeaderBg,.07f,.15f,.2f); cor(ImGuiCol_TableRowBg,.06f,.11f,.15f); cor(ImGuiCol_TableRowBgAlt,.075f,.135f,.18f); cor(ImGuiCol_CheckMark,.53f,.89f,.8f); cor(ImGuiCol_Header,.13f,.32f,.29f); cor(ImGuiCol_HeaderHovered,.15f,.38f,.35f); cor(ImGuiCol_PlotHistogram,.53f,.89f,.8f); cor(ImGuiCol_TitleBgActive,.08f,.2f,.24f); cor(ImGuiCol_Border,.18f,.3f,.33f); cor(ImGuiCol_Text,.92f,.94f,.94f); cor(ImGuiCol_NavCursor,.95f,.78f,.49f);
  wchar_t wd[MAX_PATH]; GetWindowsDirectoryW(wd,MAX_PATH); auto fonte=[&](const char* n,float t)->ImFont*{ std::string p=u8(wd)+"\\Fonts\\"+n; return GetFileAttributesW(w16(p).c_str())==INVALID_FILE_ATTRIBUTES?nullptr:io.Fonts->AddFontFromFileTTF(p.c_str(),t); };
  s.FontSizeBase=17*esc; ImFont* f=fonte("segoeui.ttf",17*esc); if(!f) f=fonte("tahoma.ttf",17*esc); if(!f) f=io.Fonts->AddFontDefault(); fTitulo=fonte("georgiab.ttf",25*esc); if(!fTitulo) fTitulo=f;
  ImGui_ImplWin32_Init(jan); ImGui_ImplDX11_Init(dev,ctx); bandeja(); g_motor.iniciar(); trocar(PAINEL); bool tinhaJogo=false;
  while(!sairAgora){
    MSG m; while(PeekMessageW(&m,0,0,0,PM_REMOVE)){ TranslateMessage(&m); DispatchMessageW(&m); if(m.message==WM_QUIT) sairAgora=true; }
    E=g_motor.estado(); g_motor.inventario(inv,ger); atalhos();
    if(tinhaJogo&&!E.jogoAberto){ janJogo=0; marcaInv.clear(); marcaCat.clear(); } tinhaJogo=E.jogoAberto;
    if(modo==OCULTO){ MsgWaitForMultipleObjects(0,0,FALSE,150,QS_ALLINPUT); continue; }
    ImGui_ImplDX11_NewFrame(); ImGui_ImplWin32_NewFrame(); ImGui::NewFrame(); ImGui::SetNextWindowPos({0,0}); ImGui::SetNextWindowSize(io.DisplaySize);
    ImGui::Begin("forja",0,ImGuiWindowFlags_NoDecoration|ImGuiWindowFlags_NoMove|ImGuiWindowFlags_NoSavedSettings|ImGuiWindowFlags_NoBringToFrontOnFocus|(modo==MINI?ImGuiWindowFlags_NoScrollWithMouse:0)); if(modo==PAINEL) painel(); else if(modo==MINI) mini(); arrastar(); ImGui::End(); ImGui::Render();
    if(rtv){ const float k[4]={.047f,.082f,.114f,1}; ctx->OMSetRenderTargets(1,&rtv,0); ctx->ClearRenderTargetView(rtv,k); ImGui_ImplDX11_RenderDrawData(ImGui::GetDrawData()); sc->Present(1,0); }
    MsgWaitForMultipleObjects(0,0,FALSE,modo==MINI?200:15,QS_ALLINPUT);
  }
  ShowWindow(jan,SW_HIDE); Shell_NotifyIconW(NIM_DELETE,&ban); g_motor.encerrar(); ImGui_ImplDX11_Shutdown(); ImGui_ImplWin32_Shutdown(); ImGui::DestroyContext(); if(rtv)rtv->Release(); sc->Release(); ctx->Release(); dev->Release(); DestroyWindow(jan); CloseHandle(so); return 0;
}
