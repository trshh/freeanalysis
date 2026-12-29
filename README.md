<div align="center">

<p><img src="assets/logo.svg" width="80" alt="FreeAnalysis logo"></p>

<h1>FreeAnalysis</h1>

<p><b>Free game review for Chess.com.</b><br>
A browser extension that analyzes your finished games with Stockfish.</p>

<p><a href="https://github.com/trshh/freeanalysis/archive/refs/heads/main.zip"><img src=".github/download.png" width="250" alt="Download for free"></a></p>

<p><img src=".github/demo-neo.gif" width="860" alt="FreeAnalysis stepping through a game move by move"></p>

</div>

## How it works

Finish a game on Chess.com and click **Free Analysis**. The review opens in a new tab.

<p align="center"><img src=".github/game-over-buttons.png" width="520" alt="The Free Analysis button right below Game Review on Chess.com, circled in red"></p>

## Features

- Rates every move, from brilliant to blunder
- Shows the better move on the board
- Accuracy for both players
- Evaluation graph and opening names
- Try your own moves with live Stockfish
- Opens any position in Lichess with one click
- Uses your Chess.com board and pieces
- No ads, no account, no limits

## Install

1. [Download the ZIP](https://github.com/trshh/freeanalysis/archive/refs/heads/main.zip) and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the unzipped folder.

Works in Chrome, Edge and other Chromium browsers. Keep the folder, the browser loads the extension from it.

## FAQ

**Can I review older games?**
Yes. Click the extension icon and enter your username, or paste a PGN.

**Does it work during a game?**
No. The button only appears when the game is over.

**Does it unlock Chess.com premium?**
No. It is a separate analysis that runs on your computer.

**Why are some ratings different from Chess.com?**
The move ratings are our own, so they won't always match.

**Are variants supported?**
No, only standard chess.

## Credits

[Stockfish.js](https://github.com/nmrugg/stockfish.js), [chess.js](https://github.com/jhlywa/chess.js), [lichess openings](https://github.com/lichess-org/chess-openings), [Staunty pieces](https://github.com/lichess-org/lila/tree/master/public/piece/staunty) by sadsnake1, [Figtree](https://github.com/erikdkennedy/figtree).

Code under [GPL-3.0](LICENSE), pieces under [CC BY-NC-SA 4.0](assets/pieces/LICENSE). Not affiliated with Chess.com.
