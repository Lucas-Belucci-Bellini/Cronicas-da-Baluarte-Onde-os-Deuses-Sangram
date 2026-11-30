;; Contador da Biblioteca Baluarte em WebAssembly escrito à mão (formato texto).
;; Compilado para public/contador.wasm por scripts/preparar.ts e usado por src/contador.ts.
;;
;;   contar_palavras(ptr, len) -> i32
;;       Mesma regra de ferramentas/estatisticas/contador.S: palavra = sequência de
;;       bytes que não são espaço ASCII (espaço, \t \n \v \f \r).
;;   contar_ocorrencias(ptr, len, agulha, alen) -> i32
;;       Quantas vezes os bytes da agulha aparecem no texto (sem sobreposição).
(module
  (memory (export "memoria") 1)

  (func (export "contar_palavras") (param $p i32) (param $n i32) (result i32)
    (local $fim i32) (local $c i32) (local $dentro i32) (local $total i32)
    (local.set $fim (i32.add (local.get $p) (local.get $n)))
    (block $sai
      (loop $laco
        (br_if $sai (i32.ge_u (local.get $p) (local.get $fim)))
        (local.set $c (i32.load8_u (local.get $p)))
        (if (i32.or
              (i32.eq (local.get $c) (i32.const 32))
              (i32.and (i32.ge_u (local.get $c) (i32.const 9))
                       (i32.le_u (local.get $c) (i32.const 13))))
          (then (local.set $dentro (i32.const 0)))
          (else
            (if (i32.eqz (local.get $dentro))
              (then
                (local.set $total (i32.add (local.get $total) (i32.const 1)))
                (local.set $dentro (i32.const 1))))))
        (local.set $p (i32.add (local.get $p) (i32.const 1)))
        (br $laco)))
    (local.get $total))

  (func (export "contar_ocorrencias")
    (param $p i32) (param $n i32) (param $a i32) (param $m i32) (result i32)
    (local $i i32) (local $j i32) (local $total i32) (local $limite i32)
    (if (i32.or (i32.eqz (local.get $m)) (i32.gt_u (local.get $m) (local.get $n)))
      (then (return (i32.const 0))))
    (local.set $limite (i32.sub (local.get $n) (local.get $m)))
    (block $sai
      (loop $laco
        (br_if $sai (i32.gt_u (local.get $i) (local.get $limite)))
        (local.set $j (i32.const 0))
        (block $difere
          (loop $compara
            (br_if $difere
              (i32.ne
                (i32.load8_u (i32.add (local.get $p) (i32.add (local.get $i) (local.get $j))))
                (i32.load8_u (i32.add (local.get $a) (local.get $j)))))
            (local.set $j (i32.add (local.get $j) (i32.const 1)))
            (br_if $compara (i32.lt_u (local.get $j) (local.get $m)))))
        (if (i32.eq (local.get $j) (local.get $m))
          (then
            (local.set $total (i32.add (local.get $total) (i32.const 1)))
            (local.set $i (i32.add (local.get $i) (local.get $m))))
          (else (local.set $i (i32.add (local.get $i) (i32.const 1)))))
        (br $laco)))
    (local.get $total))
)
