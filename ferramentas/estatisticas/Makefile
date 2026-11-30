# Estatísticas de leitura: C++17 + Assembly x86-64 (GNU as via gcc).
CXX      ?= g++
CXXFLAGS ?= -std=c++17 -O2 -Wall -Wextra -pedantic

estatisticas: estatisticas.o contador.o
	$(CXX) $(CXXFLAGS) -o $@ $^

estatisticas.o: estatisticas.cpp
	$(CXX) $(CXXFLAGS) -c -o $@ $<

contador.o: contador.S
	$(CXX) -c -o $@ $<

teste: estatisticas
	./teste.sh

clean:
	rm -f estatisticas *.o

.PHONY: teste clean
