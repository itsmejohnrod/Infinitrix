<div align="center">

# 🎮 INFINITRIX

### Our games. Yours to play.

A little challenge for every kind of player.

</div>

---

## Welcome to Infinitrix

Infinitrix brings puzzles, trivia, and guessing games together in one place. Whether you're looking for a quick break or trying to beat your previous score, there's always another round to play.

Choose a game, put your skills to the test, and see how you rank. Each game has its own way to win: solve a puzzle faster, find matching cards in fewer moves, or answer as many questions correctly as you can.

## Pick your game

| Game | How to play | Your goal |
| --- | --- | --- |
| 🧩 **Sudoku** | Fill in the grid using the numbers 1–9, following Sudoku rules. | Finish in the shortest time. |
| 🃏 **Card Memory** | Turn over cards and remember their positions to find matching pairs. | Find every pair in as few moves as possible. |
| 🔎 **Word Detective** | Read the definitions and figure out the words. | Answer as many of the three clues correctly as you can. |
| 💡 **Trivia Challenge** | Choose an answer for each multiple-choice question. | Get the highest score out of 10. |
| ⚡ **Guess the Pokémon** | Look at the Pokémon shown and choose its name. | Answer as many of the three questions correctly as you can. |

Once you've completed a game, your result can appear in the rankings. Sudoku boards come in different difficulties, so its time rankings are best enjoyed as a casual comparison.

## Getting started as a player

1. Open Infinitrix in your browser and sign in to your account.
2. Visit the **Games** page and choose a game.
3. Follow the on-screen instructions and complete your round.
4. Check the rankings to see how you did.

An internet connection is needed to load new rounds. If a game can't reach its provider, an error will appear; try again later. The first visit to the Games page also downloads the PyScript runtime, so it may take a little longer to load.

---

## Running Infinitrix locally

> **Arcade update:** Read `INSTALL_ARCADE.txt` and `THIRD_PARTY_GAMES.md` before installing the arcade update.

### Updating an existing installation

1. Stop the Python server with **Ctrl+C** and back up your Infinitrix folder.
2. Extract the update elsewhere, then copy the contents of its Infinitrix folder into your existing folder. Replace matching source files.
3. Keep your existing `.env`, `.venv`, and entire `instance` folder. These contain your configuration, environment, and account database and are excluded from the archive.
4. In Git Bash, open your project folder and run:

```bash
source .venv/Scripts/activate
python -m pip install -r requirements.txt
python -m uvicorn app:create_app --factory --host 0.0.0.0 --port 8000
```

Visit [localhost:8000](http://localhost:8000) on your computer. To access the site from your phone, connect both devices to the same private Wi-Fi and use your computer's LAN IP address with port `8000`.

If old game names appear, reload without cache or clear the site's cached files. Clearing cookies will also sign you out.

Existing accounts, preferences, authentication settings, and email/Google configuration are retained. Retired game records remain in the database but are excluded from the updated dashboard and rankings. Previous Memory results are also excluded from the revised Card Memory rankings.

### Fresh installation

Use Python 3.11 or newer. Create a virtual environment, install `requirements.txt`, copy `.env.example` to `.env`, and start the app with `python app.py`.

In local console email mode, the first account's verification code is saved in `instance/mailbox.log`. Real email and Google sign-in require your own SMTP and Google OAuth credentials. Keep `.env`, local mail logs, and the SQLite database out of version control.

## Game data and credits

Infinitrix provides the game interface and rules. New rounds use data from these external providers:

| Game | Provider | Data used |
| --- | --- | --- |
| Sudoku | [Dosuku](https://sudoku-api.vercel.app/) | Boards, solutions, and difficulty |
| Card Memory | [Deck of Cards API](https://deckofcardsapi.com/) | Card identities |
| Word Detective | [Free Dictionary API](https://dictionaryapi.dev/) | Word definitions |
| Trivia Challenge | [Open Trivia DB](https://opentdb.com/) | Questions and answer choices |
| Guess the Pokémon | [PokéAPI](https://pokeapi.co/) | Pokémon identities and sprites |

Word Detective uses a small curated word pool, with definitions fetched from the dictionary provider. Guess the Pokémon reuses four choices across its three questions, so later answers may be easier to identify by elimination. Once a round loads, its data is stored on the server for the rest of that round. Answers and scores are checked by the Python API, and completed rounds can only be saved once.

Provider documentation and source: [Deck of Cards API](https://github.com/crobertsbmw/deckofcards), [Dosuku](https://sudoku-api.vercel.app/), [Free Dictionary API](https://github.com/meetDeveloper/freeDictionaryAPI), [Open Trivia DB](https://opentdb.com/api_config.php), and [PokéAPI](https://pokeapi.co/docs/v2).

Open Trivia DB data is licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Dictionary responses may include their own source and license information. Pokémon names and artwork belong to their respective owners; Infinitrix is not affiliated with them. Check provider terms before public use.

## Testing

Run the integration tests with:

```bash
python -m unittest discover -s tests -p test_external.py -v
```

The tests use mocked provider responses to check the five integrations, scoring, duplicate submissions, hidden solutions, and provider outages. Tests from the first edition target retired endpoints and do not apply to this edition.

Live providers and the PyScript browser runtime were not validated in the original build environment. Test each game locally before deployment; provider availability, rate limits, schemas, and terms can change.

Infinitrix is a student project. Public hosting requires suitable persistent storage, HTTPS, working email and Google callbacks, and completed operator, contact, and legal information.
