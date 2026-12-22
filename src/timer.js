const display = document.querySelector('#round-time');
const startButton = document.querySelector('#timer-start');
const controls = document.querySelector('#timer-controls');
const toggleButton = document.querySelector('#timer-toggle');
const toggleIcon = document.querySelector('#timer-toggle-icon');
const stopButton = document.querySelector('#timer-stop');
const pauseIcon = toggleIcon.getAttribute('d');
let elapsed = 0;
let startedAt = null;
let interval = null;

function renderTime() {
  const milliseconds = elapsed + (startedAt === null ? 0 : performance.now() - startedAt);
  const seconds = Math.floor(milliseconds / 1000);
  display.value = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function updateToggle() {
  const running = startedAt !== null;
  const label = running ? 'Pause timer' : 'Resume timer';
  toggleButton.setAttribute('aria-label', label);
  toggleButton.title = label;
  toggleIcon.setAttribute('d', running ? pauseIcon : 'M12 8l12 8-12 8Z');
}

function run() {
  startedAt = performance.now();
  interval = window.setInterval(renderTime, 200);
  updateToggle();
  renderTime();
}

startButton.addEventListener('click', () => {
  startButton.hidden = true;
  controls.hidden = false;
  run();
  toggleButton.focus();
});

toggleButton.addEventListener('click', () => {
  if (startedAt === null) {
    run();
  } else {
    elapsed += performance.now() - startedAt;
    startedAt = null;
    window.clearInterval(interval);
    interval = null;
    updateToggle();
    renderTime();
  }
});

stopButton.addEventListener('click', () => {
  window.clearInterval(interval);
  interval = null;
  startedAt = null;
  elapsed = 0;
  renderTime();
  controls.hidden = true;
  startButton.hidden = false;
  startButton.focus();
});
