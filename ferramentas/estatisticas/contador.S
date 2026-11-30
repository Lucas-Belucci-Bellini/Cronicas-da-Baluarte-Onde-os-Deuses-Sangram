# Contadores em Assembly x86-64 (System V, sintaxe AT&T), chamados por estatisticas.cpp.
#
#   uint64_t contar_palavras(const uint8_t *texto, size_t tamanho);
#       Conta sequências de bytes que não são espaço ASCII (espaço, \t \n \v \f \r).
#       Letras acentuadas em UTF-8 contam como parte da palavra.
#
#   uint64_t contar_caracteres(const uint8_t *texto, size_t tamanho);
#       Conta caracteres UTF-8: todo byte que não é de continuação (10xxxxxx).

        .text

        .globl  contar_palavras
        .type   contar_palavras, @function
contar_palavras:
        xorl    %eax, %eax              # rax = palavras
        xorl    %ecx, %ecx              # ecx = 1 quando estamos dentro de uma palavra
        testq   %rsi, %rsi
        jz      .Lpal_fim
.Lpal_laco:
        movzbl  (%rdi), %edx
        cmpb    $32, %dl
        je      .Lpal_espaco
        cmpb    $9, %dl
        jb      .Lpal_letra
        cmpb    $13, %dl
        jbe     .Lpal_espaco
.Lpal_letra:
        testl   %ecx, %ecx
        jnz     .Lpal_prox
        incq    %rax                    # começo de palavra nova
        movl    $1, %ecx
        jmp     .Lpal_prox
.Lpal_espaco:
        xorl    %ecx, %ecx
.Lpal_prox:
        incq    %rdi
        decq    %rsi
        jnz     .Lpal_laco
.Lpal_fim:
        ret
        .size   contar_palavras, .-contar_palavras

        .globl  contar_caracteres
        .type   contar_caracteres, @function
contar_caracteres:
        xorl    %eax, %eax
        testq   %rsi, %rsi
        jz      .Lcar_fim
.Lcar_laco:
        movzbl  (%rdi), %edx
        andl    $0xC0, %edx
        cmpl    $0x80, %edx             # byte de continuação? não conta
        je      .Lcar_prox
        incq    %rax
.Lcar_prox:
        incq    %rdi
        decq    %rsi
        jnz     .Lcar_laco
.Lcar_fim:
        ret
        .size   contar_caracteres, .-contar_caracteres

        .section .note.GNU-stack,"",@progbits
