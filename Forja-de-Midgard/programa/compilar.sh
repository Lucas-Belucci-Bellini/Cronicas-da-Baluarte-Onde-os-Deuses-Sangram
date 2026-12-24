#!/bin/sh
# Gera ForjaDeMidgard.exe no Linux. Precisa de g++-mingw-w64-x86-64 e do Dear ImGui 1.92 ou mais novo.
# Uso: IMGUI=/caminho/do/imgui ./compilar.sh
set -e
cd "$(dirname "$0")"; : "${IMGUI:?Defina IMGUI com a pasta do Dear ImGui}"; mkdir -p obj
X=x86_64-w64-mingw32; F="$EXTRA -std=c++20 -O2 -DUNICODE -D_UNICODE -D_WIN32_WINNT=0x0A00 -I$IMGUI -I$IMGUI/backends"
for f in "$IMGUI"/imgui.cpp "$IMGUI"/imgui_draw.cpp "$IMGUI"/imgui_tables.cpp "$IMGUI"/imgui_widgets.cpp "$IMGUI"/imgui_stacklayout.cpp "$IMGUI"/backends/imgui_impl_win32.cpp "$IMGUI"/backends/imgui_impl_dx11.cpp; do
  [ -f "$f" ] || continue
  o=obj/$(basename "$f" .cpp).o; [ -f "$o" ] || $X-g++ $F -c "$f" -o "$o" & done; wait
$X-g++ $F -Wall -c src/motor.cpp -o obj/motor.o & $X-g++ $F -Wall -c src/main.cpp -o obj/main.o & wait
$X-gcc -c src/ponte.S -o obj/ponte.o; (cd src && $X-windres forja.rc -O coff -o ../obj/res.o)
$X-g++ -static -s -mwindows -municode obj/*.o -o ../ForjaDeMidgard.exe -ld3d11 -ldxgi -ld3dcompiler -ldwmapi -lgdi32 -lshell32 -lole32 -lversion -ladvapi32
ls -l ../ForjaDeMidgard.exe
