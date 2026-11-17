/* The token's cards step aside while it is moved with the arrow keys.

   The quick card and the item panel sit beside the selected token, and a token
   walked a cell at a time across the map ends up under them. Each arrow press
   hides them (a body class; styles/stage.css does the fade) and they come back,
   fading in, three seconds after the last press. */

const QUIET_MS = 3000;
let timer = 0;

/** An arrow key moved the selection: hide the cards, and bring them back later. */
export function cardsQuiet() {
  document.body.classList.add('cards-quiet');
  clearTimeout(timer);
  timer = setTimeout(() => document.body.classList.remove('cards-quiet'), QUIET_MS);
}
