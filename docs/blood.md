# Blood is not Rust or TypeScript

ORC BLOOD pins **Blood 0.0.23**. One statement per line (`;` optional), `//` and `///` comments only, and no imports. Every `blood ok` block below passes `blood check` and every `blood fail` block fails it — run `node docs/check-snippets.mjs` to re-verify.

## Ask the compiler first

Inside a game folder, `blood` is not on `PATH`; call it read-only through `orc blood`:

```sh
orc blood guide                       # overview, 5 core laws, CLI verbs
orc blood guide std                   # compact stdlib signatures
orc blood guide language              # also: ownership, effects, traps, testing
orc blood map --sig 'kit.*'           # list signatures in a package or module (e.g. 'std.text.*')
orc blood show --docs std.Vec.retain  # docs, signature, or callers (--sig, --callers)
```

## Write this, not that

### 1. No `use` or `import`; dotted paths (`.`), never `::`

Only `@prelude` items (`Vec`, `Option`, `Result`, `Map`, `Set`, `Ordering`, `NotFound`) resolve bare. Name everything else by full dotted path.

Write:
```blood ok
namespace s01
pub fn room_left(m: Map<str, u64>) -> u64 {
    std.u64.MAX - m.len()
}
```
Not:
```blood fail
namespace s01_bad
use std::collections::HashMap
pub fn room_left() -> u64 { u64::MAX }
```

### 2. `let` is mutable by default — never write `let mut`

Write:
```blood ok
pub fn tick() -> u64 {
    let n: u64 = 0
    n += 1
    n
}
```
Not:
```blood fail
pub fn tick() -> u64 {
    let mut n: u64 = 0
    n += 1
    n
}
```

### 3. Parameters borrow by default; repeat `mut` and `move` at call sites

Dot calls supply receiver `mut` automatically (`xs.push(n)`). Free calls require `mut` or `move` at the call site.

Write:
```blood ok
priv fn bump(mut n: u64) { n += 1 }
priv fn consume(move xs: Vec<u64>) -> u64 { xs.len() }
pub fn step() -> u64 {
    let n: u64 = 0
    bump(mut n)
    let xs: Vec<u64> = []
    xs.push(n)
    consume(move xs)
}
```
Not:
```blood fail
priv fn bump(mut n: u64) { n += 1 }
pub fn step() -> u64 {
    let n: u64 = 0
    bump(n)
    n
}
```

### 4. Methods are `Type.name(x: Type, ...)`; `self` is reserved

There is no `impl Type { fn ...(&self) }` block. A function named `Type.method` taking `Type` first is callable as `x.method(...)`.

Write:
```blood ok
@derive(Copy)
pub struct Pos { x: f32, y: f32 }
pub fn Pos.shift(mut p: Pos, dx: f32) { p.x += dx }
pub fn moved() -> Pos {
    let p = Pos { x: 1.0, y: 2.0 }
    p.shift(3.0)
    p
}
```
Not:
```blood fail
@derive(Copy)
pub struct Pos { x: f32, y: f32 }
pub fn Pos.shift(mut self: Pos, dx: f32) { self.x += dx }
```

### 5. No `as` casts, no `usize`, and untyped literals need a type

Use `.to_u64()`, `.to_i32()`, `.to_f32()`, etc. Integer `.to_*()` wraps silently; float `.to_*()` saturates (`NaN` -> `0`). Arithmetic (`+ - *`, unary `-`, `/ 0`, shift >= width) traps on overflow unless `@overflow(wrap)`.

Write:
```blood ok
pub fn scale(n: i32) -> f32 {
    let base: u64 = 5
    std.num.max(n, 0).to_u64().to_f32() + base.to_f32()
}
```
Not:
```blood fail
pub fn scale(n: i32) -> f32 {
    let base: u64 = 5
    (n as f32) + base.to_f32()
}
```

### 6. Enum values need `.Variant` or `Enum.Variant` — never bare `Some` / `None`

Write:
```blood ok
pub fn maybe(hit: bool) -> Option<u64> {
    if hit { .Some(7) } else { .None }
}
```
Not:
```blood fail
pub fn maybe(hit: bool) -> Option<u64> {
    if hit { Some(7) } else { None }
}
```

### 7. Test patterns with `is` or `let ... else` — never `if let`

Write:
```blood ok
pub fn double_or_zero(o: Option<u64>) -> u64 {
    let .Some(v) = o else { return 0 }
    if o is .Some(w) && w > 0 { v * 2 } else { v }
}
```
Not:
```blood fail
pub fn double_or_zero(o: Option<u64>) -> u64 {
    if let Some(v) = o { v * 2 } else { 0 }
}
```

### 8. `@derive(Copy)` copies; never `@derive(Clone)` or `copy struct`

`.clone()` is built in structurally for non-linear types. Deriving or implementing `Clone` is rejected.

Write:
```blood ok
@derive(Copy, Eq)
pub struct Tile { x: i32, y: i32 }
pub struct Bag { items: Vec<u64> }
pub fn dup(b: Bag) -> Bag { b.clone() }
```
Not:
```blood fail
@derive(Copy, Clone)
pub struct Tile { x: i32, y: i32 }
```

### 9. Strings are `str` (no `String`, no `+`)

Interpolate with `"$name"` or `"${expr}"` (`"$p.x"` interpolates `p` then literal `".x"`). Append in place with `.push(...)`.

Write:
```blood ok
pub fn label(name: str, score: u64) -> str {
    let out: str = "player "
    out.push(name)
    out.push(": ${score + 1}")
    out
}
```
Not:
```blood fail
pub fn label(name: str) -> str {
    "player " + name
}
```

### 10. Comments are `//` and `///` only — never `/* */`

Write:
```blood ok
// Line comments and /// doc comments only.
pub fn answer() -> u64 { 42 }
```
Not:
```blood fail
/* Block comments are rejected by the parser. */
pub fn answer() -> u64 { 42 }
```

### 11. `-> Return` comes before `needs { ... }` and `fails { ... }`

Write:
```blood ok
pub struct Bad { code: u64 }
pub fn check_pos(n: i64) -> u64 fails { Bad } {
    if n < 0 { fail Bad { code: 1 } }
    n.to_u64()
}
```
Not:
```blood fail
pub struct Bad { code: u64 }
pub fn check_pos(n: i64) fails { Bad } -> u64 {
    if n < 0 { fail Bad { code: 1 } }
    n.to_u64()
}
```

### 12. No `std.io.println` — use `dbg(expr)` or `std.sys.Stdio.eprintln`

`dbg(expr)` prints to stderr in native dev builds without a service. Host I/O uses `std.sys.Stdio` with `needs { std.sys.Stdio }`.

Write:
```blood ok
pub fn log_tick(n: u64) needs { std.sys.Stdio } {
    std.sys.Stdio.eprintln("tick $n")
}
```
Not:
```blood fail
pub fn log_tick(n: u64) {
    std.io.println("tick $n")
}
```

### 13. Errors use `fail`, `?`, `??`, and `try { ... } catch { ... }` — not `throw`

Write:
```blood ok
pub struct TooHigh { n: u64 }
priv fn cap(n: u64) -> u64 fails { TooHigh } {
    if n > 10 { fail TooHigh { n } } else { n }
}
pub fn safe_cap(n: u64) -> u64 {
    let a = try { cap(n)? } catch { TooHigh { .. } => 10 }
    a + (cap(n) ?? 10)
}
```
Not:
```blood fail
pub struct TooHigh { n: u64 }
pub fn cap(n: u64) -> u64 {
    if n > 10 { throw TooHigh { n } } else { n }
}
```

### 14. Collections: `.len()`, `for x in xs`, `get_view` — no `.iter()`, no `for k in map`

`v.get(i)?` and `m.get(k)?` clone and fail `NotFound`; prefer `v.get_view(i)` / `m.get_view(k)` (`Option<view T>`) or `v[i]` (borrows, traps out of bounds). Use `for x in mut xs` to edit in place (do not mutate `xs` itself inside that loop).

Write:
```blood ok
pub fn total(xs: Vec<u64>, m: Map<str, u64>) -> u64 {
    let sum: u64 = 0
    for x in xs { sum += x }
    if m.get_view("bonus") is .Some(b) { sum += b }
    sum + xs.len()
}
```
Not:
```blood fail
pub fn total(m: Map<str, u64>) -> u64 {
    let count: u64 = 0
    for k in m { count += 1 }
    count
}
```

### 15. Closures are `{ x => body }` and `A -> B`; stored `fn(A) -> B` cannot capture

Parenthesize trailing brace closures inside `if`, `while`, `for`, and `match` headers.

Write:
```blood ok
priv fn apply(x: u64, f: u64 -> u64) -> u64 { f(x) }
pub fn pick(xs: Vec<u64>, bias: u64) -> u64 {
    let inc: fn(u64) -> u64 = { x => x + 1 }
    if (xs.any { x => x > 0 }) { apply(xs[0], { x => x + bias + inc(0) }) } else { 0 }
}
```
Not:
```blood fail
pub fn pick(xs: Vec<u64>, bias: u64) -> u64 {
    let add_bias: fn(u64) -> u64 = { x => x + bias }
    if (xs.any { x => x > 0 }) { add_bias(xs[0]) } else { 0 }
}
```

### 16. No `dyn` trait objects and no arithmetic operator overloading

Use an `enum`, `<T: Trait>`, or a `service` + `layer` for polymorphism, and named methods (`Vec2.add`) for vector math.

Write:
```blood ok
@derive(Copy)
pub struct Vec2 { x: f32, y: f32 }
pub fn Vec2.add(a: Vec2, b: Vec2) -> Vec2 { Vec2 { x: a.x + b.x, y: a.y + b.y } }
@derive(Copy)
pub enum Body { Ball(f32), Box(Vec2) }
pub fn extent(b: Body) -> f32 {
    match b { .Ball(r) => r, .Box(v) => v.x }
}
```
Not:
```blood fail
pub trait Shape { fn extent(s: Self) -> f32 }
pub fn read_extent(s: dyn Shape) -> f32 { s.extent() }
```

### 17. Stateful loops use `loop (i: u64 = 0) { ... continue(i + 1) }` — no `recur`

Every `loop` must have a `break` or `return` path, and every branch of a stateful `loop` must end in `continue(...)` or `break`.

Write:
```blood ok
pub fn drain_ticks(steps: u64, fuel: u64) -> u64 {
    loop (i: u64 = 0, left: u64 = fuel) {
        if i >= steps || left == 0 { break left }
        continue(i + 1, left - 1)
    }
}
```
Not:
```blood fail
pub fn drain_ticks(steps: u64, fuel: u64) -> u64 {
    loop (i: u64 = 0, left: u64 = fuel) {
        if i >= steps || left == 0 { break left }
        recur(i + 1, left - 1)
    }
}
```
