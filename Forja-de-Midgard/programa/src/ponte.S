# Codigo que roda dentro do jogo. Independente de posicao, so usa os campos do cabecalho.
# Logica da tabela Raven Legacy 1.3.0 (Inventory: GetItem e INVEQ), reescrita com pilha alinhada.
.intel_syntax noprefix
.section .rdata,"dr"
.balign 16
.globl ponte_ini
.globl ponte_fim
.globl ponte_t_adicionar
.globl ponte_t_inventario
.globl ponte_t_nomes
ponte_ini:
d_trava:   .long 0      # 0 livre, 1 pedido, 2 encerrar, 3 encerrado
d_qtd:     .long 0
d_item:    .quad 0
d_global:  .quad 0
d_aloc:    .quad 0
d_rcx:     .quad 0
d_getitem: .quad 0
d_sleep:   .quad 0
d_inv1:    .quad 0
d_inv2:    .quad 0
d_idx:     .quad 0
d_objeto:  .quad 0
d_texto:   .quad 0
d_vetor:   .quad 0
.balign 16
ponte_t_adicionar:
  push rbx
  push rsi
  push rdi
  sub rsp, 0x40
  mov rcx, [rip+d_rcx]
  mov rax, [rip+d_aloc]
  mov rax, [rax]
  mov rax, [rax]
  call [rax+0x18]
1:mov ecx, 50
  call [rip+d_sleep]
  mov eax, [rip+d_trava]
  cmp eax, 1
  je 2f
  cmp eax, 2
  je 3f
  jmp 1b
2:mov rax, [rip+d_global]
  mov rdi, [rax]
  add rdi, 0x480
  mov rsi, [rdi]
  mov dword ptr [rdi], 2
  mov qword ptr [rsp+0x30], 2
  mov qword ptr [rsp+0x28], 1
  mov qword ptr [rsp+0x20], 3
  mov r9d, 2
  xor r8d, r8d
  mov edx, [rip+d_qtd]
  mov rcx, [rip+d_item]
  call [rip+d_getitem]
  mov [rdi], rsi
  mov dword ptr [rip+d_trava], 0
  jmp 1b
3:mov rcx, [rip+d_rcx]
  mov rax, [rip+d_aloc]
  mov rax, [rax]
  mov rax, [rax]
  call [rax+0x20]
  mov dword ptr [rip+d_trava], 3
  xor eax, eax
  add rsp, 0x40
  pop rdi
  pop rsi
  pop rbx
  ret
.balign 16
ponte_t_inventario:
  sub rsp, 0x28
  mov qword ptr [rip+d_vetor], 0
  call [rip+d_inv1]
  test rax, rax
  jz 9f
  mov rcx, [rax+0x15F8]
  test rcx, rcx
  jz 9f
  call [rip+d_inv2]
  test rax, rax
  jz 9f
  mov rcx, [rax+0x70]
  test rcx, rcx
  jz 9f
  mov rax, [rcx]
  call [rax+0xA0]
  test rax, rax
  jz 9f
  mov rdx, [rip+d_idx]
  mov rdx, [rdx]
  test rdx, rdx
  jz 9f
  movzx ecx, byte ptr [rdx+0x41]
  mov rax, [rax]
  mov rcx, [rax+rcx*8]
  test rcx, rcx
  jz 9f
  sub rcx, 0x324           # -0x330 + 0x0C
  mov [rip+d_vetor], rcx
9:xor eax, eax
  add rsp, 0x28
  ret
.balign 16
# rcx -> {quad n; {quad espaco; quad texto}[n]}
ponte_t_nomes:
  push rbx
  push rsi
  sub rsp, 0x38
  mov rsi, [rcx]
  lea rbx, [rcx+8]
4:test rsi, rsi
  jz 7f
  mov rcx, [rbx]
  mov rax, [rcx+0x10]
  test rax, rax
  jz 5f
  mov rcx, [rax+8]
  shl rcx, 0x20
  sar rcx, 0x3F
  and rcx, [rax]
  jz 5f
  call [rip+d_objeto]
  test rax, rax
  jz 5f
  mov r8d, 1
  lea rdx, [rsp+0x28]
  mov qword ptr [rdx], 0
  mov rcx, rax
  call [rip+d_texto]
  mov rax, [rsp+0x28]
  mov [rbx+8], rax
5:add rbx, 0x10
  dec rsi
  jmp 4b
7:xor eax, eax
  add rsp, 0x38
  pop rsi
  pop rbx
  ret
.balign 16
ponte_fim:
