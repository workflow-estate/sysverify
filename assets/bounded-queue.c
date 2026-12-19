/* Standalone CBMC demonstration, not a proof of an external queue.
 * cbmc bounded-queue.c --function harness --bounds-check --pointer-check --unwind 5 --unwinding-assertions --trace
 * Repeat with -DFIXED for the corrected variant.
 */
#include <assert.h>
#include <stdbool.h>
#define CAPACITY 4u
typedef struct { unsigned items[CAPACITY]; unsigned length; } queue;
extern unsigned nondet_uint(void);
static bool push(queue *q, unsigned value) {
#ifdef FIXED
    if (q->length >= CAPACITY) return false;
#else
    if (q->length > CAPACITY) return false;
#endif
    q->items[q->length++] = value;
    return true;
}
void harness(void) {
    queue q = {{0}, 0};
    q.length = nondet_uint();
    __CPROVER_assume(q.length <= CAPACITY);
    unsigned before = q.length;
    bool accepted = push(&q, nondet_uint());
    assert(q.length <= CAPACITY);
    assert(accepted == (before < CAPACITY));
    assert(q.length == before + (accepted ? 1u : 0u));
}
