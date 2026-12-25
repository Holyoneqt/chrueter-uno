# Product rules

## Requirements

- Uno is played with physical cards. The app only records scores.
- From the dashboard, people can create a game or join one with a code.
- The dashboard shows all games to everyone, grouped by status with the newest first, and updates in real time. Its heading is "Games", not the prototype's "Your games".
- Anyone can open any game from the dashboard. Codes are a shortcut for finding a game, not a way to keep it private.
- Every game has exactly 10 rounds. The lowest total after round 10 wins.
- The game view shows the current standings, and a table with every round: each player's score for the round and their total so far.
- Everyone viewing a game sees changes in real time.
- Only the person who created a game can enter its scores. Everyone else can watch. The score form is shown only to the creator, and the database enforces the rule too.
- The creator can correct any saved round, including after round 10. Totals, ranks and the winner update for everyone.
- Players can join until round 1 is saved. After that the list of players is fixed, so every player has a score in every saved round. The database enforces this too.
- Each player enters their own name when they join. The creator can add players who have no device.
- Until round 1 is saved, the creator can add, rename or remove players. After that, names and players are fixed.

### Joining a game

The prototype skips the name, so build it as follows:

1. On the dashboard, a person selects a game, or enters its code and presses "Open game". This opens `#/game/:code`, the same address a shared link uses.
2. Before round 1 is saved, anyone who isn't a player yet sees a "Join this game" panel with a "Your name" field and a "Join game" button. They can watch without joining.
3. After joining, the panel disappears and their name shows in the standings for everyone.
4. Once round 1 is saved, the panel closes for everyone. People who aren't players see "This game has already started, so you're watching."

- The create form also asks for the creator's name, because the creator is the first player.
- Each browser can join as one player per game. Only the creator can add more. Someone who returns in the same browser is recognised and not asked again.
- If the name is taken, say so: "Someone in this game is already called Mira. Add an initial or use another name."

### Managing players

The prototype doesn't show this, so build it as follows:

- Until round 1 is saved, the creator sees "Rename" and "Remove" buttons for each player in the standings. Their accessible names include the player: "Remove Mira".
- Below the standings, the creator also sees a "Player name" field with an "Add player" button. Confirm with "Mira added."
- Adding and renaming follow the same rules as joining: required, 20 characters at most, not already taken.
- Removing asks first: "Remove Mira from this game?", with "Remove" and "Cancel". Confirm with "Mira removed."
- The creator can rename themselves, but not remove themselves.
- A removed player who joined on their own device sees the "Join this game" panel again and can rejoin.

### Correcting a round

The prototype doesn't show this, so build it as follows:

- Each saved round in the table has an "Edit" button that only the creator sees. Its accessible name includes the round: "Edit round 3".
- It opens the score form filled with that round's scores, titled "Correct round 3", with the buttons "Save changes" and "Cancel". Afterwards the form returns to the next round, with anything already typed there intact.
- The same score rules apply. Rounds can be corrected, but not deleted or reordered.
- Confirm with "Changes to round 3 saved."

## Working assumptions

These come from the prototype and have not been confirmed by the project owner. Follow them, but keep each one easy to change.

| Topic | Assumption |
|---|---|
| Round score | Each player scores the cards left in their hand: number cards at face value, Skip, Reverse and Draw Two 20, wild cards 50. Whoever went out scores 0. |
| Ties | Players with the same total share a rank. A game can have more than one winner. |
| Number of players | Round 1 can be saved once at least 2 players have joined. |

## Open questions

None at the moment. Add new ones here, and ask the project owner before building the part that depends on the answer.

## Data

```js
{
  code: 'KX4P',
  name: 'Friday final',
  color: 'blue',                       // red | yellow | green | blue
  isCreator: true,                     // worked out by api.js for the current visitor
  myPlayerId: 'p1',                    // also from api.js; null when only watching
  players: [{ id: 'p1', name: 'Mira' }],
  rounds: [
    { number: 1, scores: { p1: 0 } }   // player id → score
  ]
}
```

- **Code:** 4 characters, unique, not case-sensitive. Leave out `I`, `O`, `0` and `1`, which are easy to misread.
- **Player names:** required, trimmed, 20 characters at most, unique within a game (not case-sensitive).
- **Scores:** whole numbers, 0 or more, one for every player in the game when the round is saved.
- **Rounds:** saved in order. A round number can exist only once per game, enforced by the database, so two people saving at the same time can't create it twice.

## Calculated values

Never store these. Calculate them from `rounds`:

- **Status:** no rounds is "Waiting to start", 1 to 9 is "Playing now", 10 is "Finished".
- **Next round:** number of saved rounds + 1.
- **Totals, running totals, ranks and winners.**

## Wording

- Sentence case, short and direct.
- Error messages say what is wrong and how to fix it: "No game uses code AB12. Check the code with your host."
- A confirmation uses the same verb as its button: "Save round 7", then "Round 7 saved."
- Don't use Uno's logo or card artwork.
