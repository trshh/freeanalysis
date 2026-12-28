<div align="center">

<p><img src="assets/logo.svg" width="80" alt="FreeAnalysis logo"></p>

<h1>You blundered. Find out where.</h1>

<p><b>FreeAnalysis adds a free game review to Chess.com.</b><br>
Every move rated. Every mistake explained. No subscription.</p>

<p><a href="https://github.com/trshh/freeanalysis/archive/refs/heads/main.zip"><img src=".github/download.png" width="250" alt="Download for free"></a></p>

<p><img src=".github/review-demo.gif" width="860" alt="FreeAnalysis stepping through a game and marking a queen sacrifice as brilliant"></p>

</div>

## It's one button

Finish a game. Click **Free Analysis**. Watch the evidence pile up.

<p align="center"><img src=".github/free-analysis-button.png" width="520" alt="The Free Analysis button right below Game Review on Chess.com, circled in red"></p>

## It tells you what your opponent won't

| | | |
|:-:|:--|:--|
| <img src="assets/classifications/brilliant.svg" width="30" alt=""> | **Brilliant** | *"A sacrifice that pays off."* Screenshot it. Send it to everyone. |
| <img src="assets/classifications/great.svg" width="30" alt=""> | **Great** | *"The only move that really works here."* And you found it. |
| <img src="assets/classifications/miss.svg" width="30" alt=""> | **Miss** | They handed you the game. You handed it back. |
| <img src="assets/classifications/mistake.svg" width="30" alt=""> | **Mistake** | *"This costs 16% of your winning chances."* Ouch, but useful. |
| <img src="assets/classifications/blunder.svg" width="30" alt=""> | **Blunder** | *"This allows mate in 2."* We don't talk about this one. |

You also get accuracy for both players, an evaluation graph, opening names and the better move drawn on the board. Think you had something stronger? Play it out and Stockfish answers live.

<p align="center"><img src=".github/review-summary.png" width="860" alt="Game summary with accuracy, evaluation graph and move ratings"></p>

## It already looks like your board

Your pieces. Your board. Your colors. FreeAnalysis picks them up from your Chess.com settings, so the review feels like the game you just played.

## So what's the catch?

There isn't one. Stockfish 19 runs on **your** computer, so there are no servers to pay for and nothing to sell you.

- **No ads.** Not even a small one.
- **No account.** Nothing to sign up for.
- **No limits.** Review ten games in a row. We won't judge. Stockfish will.
- **No tracking.** Your reviews stay in your browser.

## Install it before your next game

1. [**Download the ZIP**](https://github.com/trshh/freeanalysis/archive/refs/heads/main.zip) and unzip it somewhere you'll keep it.
2. Open `chrome://extensions` and switch on **Developer mode**.
3. Click **Load unpacked** and choose the unzipped folder.

That's it. Made for Chrome, Edge and other Chromium browsers.

## Questions

<details>
<summary><b>Can I review games I've already played?</b></summary>
<br>
Yes. Click the extension icon and enter your username to see your latest games, or paste any PGN.
</details>

<details>
<summary><b>Is this cheating?</b></summary>
<br>
No. The button only appears once your game is over. It's for learning from the last game, not for winning the current one.
</details>

<details>
<summary><b>Does it unlock Chess.com premium?</b></summary>
<br>
No. It never touches Chess.com's own Game Review. This is a separate analysis with its own engine.
</details>

<details>
<summary><b>How long does a review take?</b></summary>
<br>
A 56-move game took 23 seconds on a 12-thread PC. Pick Fast, Standard or Deep to trade speed for precision.
</details>

<details>
<summary><b>Why is my rating for a move different on Chess.com?</b></summary>
<br>
The move ratings are our own, so they won't always match.
</details>

<details>
<summary><b>What doesn't work yet?</b></summary>
<br>
Chess960 and other variants. Only standard chess for now.
</details>

---

<div align="center">

<h3>Found the move that lost you the game?</h3>

<p>Leave a ⭐ so the next person finds theirs.</p>

<sub>Built on <a href="https://github.com/nmrugg/stockfish.js">Stockfish.js</a>, <a href="https://github.com/jhlywa/chess.js">chess.js</a>, <a href="https://github.com/lichess-org/chess-openings">lichess openings</a>, <a href="https://github.com/lichess-org/lila/tree/master/public/piece/staunty">Staunty pieces</a> by sadsnake1 and <a href="https://github.com/erikdkennedy/figtree">Figtree</a>.<br>
Code under <a href="LICENSE">GPL-3.0</a>, pieces under <a href="assets/pieces/LICENSE">CC BY-NC-SA 4.0</a>. Not affiliated with Chess.com.</sub>

</div>
