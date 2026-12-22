import { christmasWords } from './christmas-words.js';

const reel = document.querySelector('#word-reel');
const spinButton = document.querySelector('#spin');
const result = document.querySelector('#word-result');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let currentWord = null;

function showWords(words) {
  reel.replaceChildren(...words.map(word => {
    const item = document.createElement('div');
    item.className = 'word-reel-item';
    item.classList.toggle('is-long', word.length > 24);
    item.textContent = word;
    return item;
  }));
}

async function spin() {
  if (spinButton.disabled) return;
  spinButton.disabled = true;
  result.textContent = 'Picking your word.';
  const choices = christmasWords.filter(word => word !== currentWord);
  for (let index = choices.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [choices[index], choices[other]] = [choices[other], choices[index]];
  }
  const chosen = choices.at(-1);
  if (!reducedMotion.matches) {
    const previews = choices.slice(0, Math.min(40, choices.length - 1));
    const words = ['', currentWord ?? 'Ready to spin', ...previews, chosen, choices[0]];
    showWords(words);
    // Percentages keep the reel aligned if the phone rotates during a spin.
    const offset = (words.length - 3) / words.length * 100;
    const animation = reel.animate([
      { transform: 'translateY(0)' },
      { transform: `translateY(-${offset}%)` },
    ], {
      duration: 3800,
      easing: 'cubic-bezier(0.08, 0.65, 0.12, 1)',
      fill: 'forwards',
    });
    await animation.finished;
    animation.cancel();
  }
  currentWord = chosen;
  showWords([choices.at(-2), chosen, choices[0]]);
  result.textContent = `Your word is ${chosen}.`;
  spinButton.disabled = false;
}

spinButton.addEventListener('click', spin);
spinButton.disabled = false;
