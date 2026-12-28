<div align="center">

<p><img src=".github/free-analysis-button.png" width="560" alt="The Free Analysis button below Game Review on Chess.com, circled in red"></p>

<p><img src="assets/logo.svg" width="88" alt="FreeAnalysis logo"></p>

# FreeAnalysis

**Free game review for your Chess.com games.**

No ads. No account. No limits. Just one click after your game.

[**⬇ Download**](https://github.com/trshh/freeanalysis/archive/refs/heads/main.zip) · [Install](#install) · [FAQ](#faq)

<img src=".github/review-demo.gif" width="860" alt="FreeAnalysis stepping through Morphy's Opera Game and marking the queen sacrifice as brilliant">

</div>

## Install

1. [**Download the ZIP**](https://github.com/trshh/freeanalysis/archive/refs/heads/main.zip) and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and pick the unzipped folder.

Done. Works in Chrome, Edge and other Chromium browsers.

## Use

1. Finish a game on Chess.com.
2. Click the blue **Free Analysis** button.

That's it. Your review opens in a new tab.

> Want to review an older game? Click the extension icon and enter your username, or paste a PGN.

## What you get

<img src=".github/review-summary.png" width="860" alt="Game summary with accuracy, evaluation graph and move counts">

| | |
|---|---|
| <img src="assets/classifications/brilliant.svg" width="28" alt=""> | **Every move rated**, from brilliant to blunder |
| <img src="assets/classifications/best.svg" width="28" alt=""> | **The better move**, shown right on the board |
| <img src="assets/classifications/excellent.svg" width="28" alt=""> | **Accuracy** for both players and an evaluation graph |
| <img src="assets/classifications/book.svg" width="28" alt=""> | **Opening names** |
| <img src="assets/classifications/great.svg" width="28" alt=""> | **Try your own ideas** with live Stockfish on the board |
| <img src="assets/classifications/good.svg" width="28" alt=""> | **Your board and pieces**, copied from your Chess.com settings |

## FAQ

**Is it really free?**
Yes. Stockfish runs on your own computer, so there is no server to pay for.

**Does it unlock Chess.com premium?**
No. It doesn't touch Chess.com's Game Review. It is a separate analysis.

**Can I use it during a game?**
No. The button only appears once the game is over.

**What about my data?**
There is no tracking. Your games and reviews are stored in your browser. The extension only talks to Chess.com, to load your games.

**Why do the ratings differ from Chess.com?**
The move ratings are our own, so they won't always match.

**Does it support Chess960 or other variants?**
Not yet, only standard chess.

## Credits

[Stockfish.js](https://github.com/nmrugg/stockfish.js) · [chess.js](https://github.com/jhlywa/chess.js) · [Staunty](https://github.com/lichess-org/lila/tree/master/public/piece/staunty) pieces by sadsnake1 · [Figtree](https://github.com/erikdkennedy/figtree) font · openings by [lichess-org](https://github.com/lichess-org/chess-openings)

Code licensed under [GPL-3.0](LICENSE). The pieces are [CC BY-NC-SA 4.0](assets/pieces/LICENSE). Not affiliated with Chess.com.
