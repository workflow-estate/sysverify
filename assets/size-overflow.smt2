; Illustrative unsigned 32-bit allocation count * 16 bytes.
; Prove by refuting equivalence of the wrapped product and mathematical-width product.
; Expected: unguarded SAT (wrap counterexample); guarded UNSAT.
; Run: z3 size-overflow.smt2
(set-logic QF_BV)
(declare-fun count () (_ BitVec 32))
(define-fun wrapped () (_ BitVec 32) (bvmul count #x00000010))
(define-fun exact () (_ BitVec 64) (bvmul ((_ zero_extend 32) count) #x0000000000000010))
(assert (not (= ((_ zero_extend 32) wrapped) exact)))
(push 1)
(check-sat)
(get-model)
(pop 1)
(push 1)
(assert (bvule count #x0fffffff))
(check-sat)
(pop 1)
