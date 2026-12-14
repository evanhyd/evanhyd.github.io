---
title: "Exponential Decaying and The Wasted Time in KittyEngineV5"
date: 2026-12-13
tags: ["C++", "Software Engineering", "Chess Engine", "Performance"]
summary: "Why the classic max(remainingTime * 0.05, increment) chess engine time management formula wastes base time on high-increment controls, and how a small fix solves it."
---

## A naive strategy

In online chess engine games, a time control typically consists of a base time and an increment, such as `5+1`. This means each player starts with 5 minutes on the clock and gains a 1-second bonus whenever they play a move.

My current chess engine, **KittyEngineV5**, inherited an exponentially decaying time budget strategy from KittyEngineV4 (written back in 2021):

```cpp
// Uses 5% of the remaining time, or the incremental time bonus, whichever is larger.
Duration budget = std::max(remainingTime * 0.05, timeIncrementPerMove);
```

The idea behind this formula is simple: spend 5% of the remaining time, and once 5% of the remaining time drops below the increment, think for at most the increment time to avoid timing out.

For example, in a `10+1` rapid game, the engine thinks for `0.05 * 600 = 30` seconds on the first move, then `(600 - 30 + 1) * 0.05 = 28.55` seconds on the second move, slowly decaying until there are 20 seconds left - at which point it thinks for at most 1 second per move since `max(0.05 * 20, 1) = 1`.

## A deadly flaw

This legacy strategy turns out to be awful whenever the increment becomes larger. Specifically, CCRL (an online chess engine tournament that runs year-round) uses a `45+15` format. Some quick math shows that once the clock burns down to `15 * 20 = 300` seconds, the engine thinks for at most 15 seconds per move - even though there are still **5 minutes** sitting unused on the clock!

This phenomenon becomes even more extreme in certain bullet formats like `1+3`, where the engine thinks for at most 3 seconds whenever the remaining time is below `3 * 20 = 60` seconds - completely wasting the entire 1-minute base time.

Example game: **[https://lichess.org/DaCoUNss](https://lichess.org/DaCoUNss)**

<div class="embed-frame-wrapper">
  <iframe
    src="https://lichess.org/embed/game/DaCoUNss?theme=brown&bg=auto"
    width="100%"
    height="400"
    frameborder="0"
    allowtransparency="true"
    title="Lichess Game DaCoUNss"
    loading="lazy">
  </iframe>
</div>

Here's an example from one of KittyEngineV5's ranked games. Starting at move 70, both KittyEngineV5 and slate-engine's remaining time converges to around 6 minutes. What a waste! This strategy is surprisingly common across many chess engines, as it has been widely copied throughout the open-source community.

## A simple solution

To actually take advantage of the remaining base time, I changed the formula to:

```cpp
if (remainingTime < timeIncrementPerMove) {
  budget = remainingTime - safetyMargin;
} else {
  budget = remainingTime * 0.05 + timeIncrementPerMove;
}
```

## Visualize the difference

I tried to graph this on Desmos, which was surprisingly tricky because of its recursive nature: the time budget for move 40 depends on the remaining time after move 39, which depends on move 38, and so on - something like:

```text
f(x) = f(x - 1) * k + b
```

However, these are first-order linear recurrences! Converting the recursive formulas into their closed forms lets us plot exactly how the clock behaves over the course of a game.

<div class="embed-frame-wrapper">
  <iframe
    src="https://www.desmos.com/calculator/3ryb9yqcby?embed"
    width="100%"
    height="450"
    frameborder="0"
    title="Desmos Time Management Graph"
    loading="lazy">
  </iframe>
</div>

You can also open the interactive graph directly on **[Desmos](https://www.desmos.com/calculator/3ryb9yqcby)**:

- `x` is the move number.
- `R(x)` is the remaining time.
- `T(x)` is the time spent on move `x`.

The **red line** shows the old time management strategy, and the **green line** shows the new strategy. Simply adjusting how the increment is factored into the budget lets the engine utilize the extra base time that was previously left on the table.
