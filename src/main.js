import { patterns, loadPatternImages } from './patterns.js';

const canvas = document.querySelector('#drawing');
const context = canvas.getContext('2d');
const committedCanvas = document.createElement('canvas');
const committedContext = committedCanvas.getContext('2d');
const brushCanvas = document.createElement('canvas');
const brushContext = brushCanvas.getContext('2d');
const sizeInput = document.querySelector('#stroke-size');
const sizeTrack = document.querySelector('.size-track');
const opacityButton = document.querySelector('#opacity-control');
const opacityPopover = document.querySelector('#opacity-popover');
const opacityInput = document.querySelector('#marker-opacity');
const opacityPreview = document.querySelector('.opacity-preview');
const opacityOutput = document.querySelector('#opacity-value');
const colorButton = document.querySelector('#custom-color-control');
const colorPopover = document.querySelector('#color-popover');
const colorWheel = document.querySelector('#color-wheel');
const hueInput = document.querySelector('#color-hue');
const saturationInput = document.querySelector('#color-saturation');
const brightnessInput = document.querySelector('#color-brightness');
const patternButton = document.querySelector('[data-tool="pattern"]');
const patternPopover = document.querySelector('#pattern-popover');
const patternChoices = document.querySelector('#pattern-choices');
const patternStatus = document.querySelector('#pattern-status');
const tools = document.querySelectorAll('[data-tool]');
const markerIllustration = document.querySelector('.marker');
const crayonIllustration = document.querySelector('.crayon');
const swatches = document.querySelectorAll('[data-color]');
const undoButton = document.querySelector('#undo');
const redoButton = document.querySelector('#redo');
const clearButton = document.querySelector('#clear-drawing');
const downloadButton = document.querySelector('#download-drawing');
const cursor = document.createElement('div');
cursor.className = 'stroke-cursor';
cursor.setAttribute('aria-hidden', 'true');
cursor.hidden = true;
document.body.append(cursor);
const strokes = [];
const redoStrokes = [];
let selectedTool = 'marker';
let selectedColor = document.querySelector('[data-color][aria-pressed="true"]').dataset.color;
let selectedOpacity = Number(opacityInput.value) / 100;
let activeStroke = null;
let activePointer = null;
let pageWidth = 0;
let pageHeight = 0;
let sizeScrollDelta = 0;
let colorPointer = null;
let selectedPattern = patterns[0];

function updateCursor() {
  const diameter = activeStroke?.width ?? Number(sizeInput.value);
  cursor.style.width = `${diameter}px`;
  cursor.style.height = `${diameter}px`;
}

function updateSizeControl() {
  const value = Number(sizeInput.value);
  const minimum = Number(sizeInput.min);
  const maximum = Number(sizeInput.max);
  sizeTrack.style.setProperty('--stroke-diameter', `${value}px`);
  sizeTrack.style.setProperty('--stroke-position', (maximum - value) / (maximum - minimum));
  sizeInput.setAttribute('aria-valuetext', `${value} pixels`);
  updateCursor();
}

function scrollStrokeSize(event) {
  if (event.ctrlKey || event.deltaY === 0 || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
  event.preventDefault();
  const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16
    : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? pageHeight : 1;
  if (Math.sign(event.deltaY) !== Math.sign(sizeScrollDelta)) sizeScrollDelta = 0;
  sizeScrollDelta += event.deltaY * unit;
  // Accumulate small trackpad movements instead of jumping a size on every event.
  const steps = Math.trunc(sizeScrollDelta / 40);
  if (steps === 0) return;
  sizeScrollDelta -= steps * 40;
  const minimum = Number(sizeInput.min);
  const maximum = Number(sizeInput.max);
  const value = Math.max(minimum, Math.min(maximum, Number(sizeInput.value) - steps));
  sizeInput.value = String(value);
  if (value === minimum || value === maximum) sizeScrollDelta = 0;
  updateSizeControl();
}

function updateOpacityControl() {
  selectedOpacity = Number(opacityInput.value) / 100;
  opacityPreview.style.opacity = String(selectedOpacity);
  opacityOutput.value = `${opacityInput.value}%`;
  opacityInput.setAttribute('aria-valuetext', `${opacityInput.value}% opaque`);
  opacityButton.setAttribute('aria-description', `${opacityInput.value}% opaque`);
}

function positionPopover(popover, invoker) {
  const button = invoker.getBoundingClientRect();
  if (popover === patternPopover) popover.style.maxHeight = `${Math.max(120, button.top - 24)}px`;
  const style = getComputedStyle(popover);
  const width = Number.parseFloat(style.width);
  const height = Math.min(Number.parseFloat(style.height), window.innerHeight - 24);
  if (popover === patternPopover) {
    popover.style.left = `${Math.max(12, Math.min(window.innerWidth - width - 12, button.left + button.width / 2 - width / 2))}px`;
    popover.style.top = `${Math.max(12, button.top - height - 12)}px`;
    return;
  }
  popover.style.left = `${Math.max(12, button.left - width - 12)}px`;
  popover.style.top = `${Math.max(12, Math.min(
    window.innerHeight - height - 12,
    button.top + button.height / 2 - height / 2,
  ))}px`;
}

function colorFromHsb(hue, saturation, brightness) {
  const chroma = brightness / 100 * saturation / 100;
  const secondary = chroma * (1 - Math.abs(hue / 60 % 2 - 1));
  const offset = brightness / 100 - chroma;
  const channels = [
    [chroma, secondary, 0], [secondary, chroma, 0], [0, chroma, secondary],
    [0, secondary, chroma], [secondary, 0, chroma], [chroma, 0, secondary],
  ][Math.floor(hue / 60) % 6];
  return `#${channels.map(channel => Math.round((channel + offset) * 255).toString(16).padStart(2, '0')).join('')}`;
}

function syncColorPicker() {
  const channels = selectedColor.match(/[a-f\d]{2}/gi).map(channel => Number.parseInt(channel, 16) / 255);
  const [red, green, blue] = channels;
  const maximum = Math.max(...channels);
  const difference = maximum - Math.min(...channels);
  let hue = 0;
  if (difference) {
    if (maximum === red) hue = (green - blue) / difference;
    else if (maximum === green) hue = (blue - red) / difference + 2;
    else hue = (red - green) / difference + 4;
  }
  hueInput.value = String(Math.round((hue * 60 + 360) % 360));
  saturationInput.value = String(Math.round(maximum ? difference / maximum * 100 : 0));
  brightnessInput.value = String(Math.round(maximum * 100));
  updateColorPicker();
}

function selectColor(color, custom = false) {
  selectedColor = color;
  markerIllustration.style.setProperty('--marker-color', color);
  crayonIllustration.style.setProperty('--marker-color', color);
  colorButton.setAttribute('aria-pressed', String(custom));
  for (const swatch of swatches) {
    swatch.setAttribute('aria-pressed', String(!custom && swatch.dataset.color === color));
  }
}

function updateColorPicker() {
  const hue = Number(hueInput.value);
  const saturation = Number(saturationInput.value);
  const brightness = Number(brightnessInput.value);
  const angle = hue / 180 * Math.PI;
  colorWheel.style.setProperty('--color-x', `${50 + Math.cos(angle) * saturation / 2}%`);
  colorWheel.style.setProperty('--color-y', `${50 + Math.sin(angle) * saturation / 2}%`);
  colorWheel.style.setProperty('--custom-color', colorFromHsb(hue, saturation, brightness));
  colorPopover.style.setProperty('--hue-color', colorFromHsb(hue, 100, 100));
  colorPopover.style.setProperty('--bright-color', colorFromHsb(hue, saturation, 100));
  for (const [input, output, suffix, spoken] of [
    [hueInput, '#hue-value', '°', ' degrees'],
    [saturationInput, '#saturation-value', '%', '%'],
    [brightnessInput, '#brightness-value', '%', '%'],
  ]) {
    document.querySelector(output).value = `${input.value}${suffix}`;
    input.setAttribute('aria-valuetext', `${input.value}${spoken}`);
  }
}

function chooseCustomColor() {
  selectColor(colorFromHsb(Number(hueInput.value), Number(saturationInput.value), Number(brightnessInput.value)), true);
  updateColorPicker();
}

function chooseWheelColor(event) {
  if (event.pointerId !== colorPointer) return;
  const bounds = colorWheel.getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width * 2 - 1;
  const y = (event.clientY - bounds.top) / bounds.height * 2 - 1;
  const distance = Math.hypot(x, y);
  if (distance > .01) hueInput.value = String(Math.round((Math.atan2(y, x) * 180 / Math.PI + 360) % 360));
  saturationInput.value = String(Math.round(Math.min(1, distance) * 100));
  if (Number(brightnessInput.value) === 0) brightnessInput.value = '100';
  chooseCustomColor();
}

function moveCursor(event) {
  const bounds = canvas.getBoundingClientRect();
  cursor.hidden = event.pointerType === 'touch'
    || event.clientX < bounds.left || event.clientX >= bounds.right
    || event.clientY < bounds.top || event.clientY >= bounds.bottom;
  cursor.style.left = `${event.clientX}px`;
  cursor.style.top = `${event.clientY}px`;
}

function hideCursor() {
  cursor.hidden = true;
}

function pointFromEvent(event) {
  const bounds = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - bounds.left) / bounds.width,
    y: (event.clientY - bounds.top) / bounds.height,
  };
}

function setInk(stroke) {
  context.globalAlpha = stroke.tool === 'eraser' ? 1 : stroke.opacity;
  context.globalCompositeOperation = stroke.tool === 'eraser' ? 'destination-out' : 'source-over';
  context.strokeStyle = stroke.color;
  context.fillStyle = stroke.color;
  context.lineWidth = stroke.width;
  context.lineCap = 'round';
  context.lineJoin = 'round';
}

function paintStroke(stroke) {
  if (stroke.tool === 'clear') {
    context.save();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.restore();
    return;
  }
  setInk(stroke);
  if (stroke.tool === 'crayon') {
    paintCrayonStroke(stroke);
    return;
  }
  if (stroke.tool === 'pattern') {
    paintPatternStroke(stroke);
    return;
  }
  const points = stroke.points;
  const first = points[0];
  context.beginPath();
  if (points.length === 1) {
    context.arc(first.x * pageWidth, first.y * pageHeight, stroke.width / 2, 0, Math.PI * 2);
    context.fill();
    return;
  }

  traceStroke(stroke, context);
  context.stroke();
}

function traceStroke(stroke, target) {
  const points = stroke.points;
  target.beginPath();
  target.moveTo(points[0].x * pageWidth, points[0].y * pageHeight);
  for (let index = 1; index < points.length - 1; index += 1) {
    const point = points[index];
    const next = points[index + 1];
    target.quadraticCurveTo(
      point.x * pageWidth, point.y * pageHeight,
      (point.x + next.x) / 2 * pageWidth,
      (point.y + next.y) / 2 * pageHeight,
    );
  }
  const last = points.at(-1);
  target.lineTo(last.x * pageWidth, last.y * pageHeight);
}

function resetBrushLayer() {
  brushContext.save();
  brushContext.setTransform(1, 0, 0, 1, 0, 0);
  brushContext.clearRect(0, 0, brushCanvas.width, brushCanvas.height);
  brushContext.restore();
}

function paintCrayonStroke(stroke) {
  resetBrushLayer();
  brushContext.fillStyle = stroke.color;
  brushContext.strokeStyle = stroke.color;
  brushContext.lineWidth = stroke.width * .68;
  brushContext.lineCap = 'round';
  brushContext.lineJoin = 'round';
  if (stroke.points.length > 1) {
    traceStroke(stroke, brushContext);
    brushContext.stroke();
  }

  let seed = stroke.seed;
  const radius = stroke.width / 2;
  const roughness = Math.max(.8, stroke.width * .12);
  const spacing = Math.max(.75, stroke.width / 10);
  const vertices = Math.max(20, Math.ceil(stroke.width * Math.PI / 1.5));
  const directions = Array.from({ length: vertices }, (_, index) => {
    const angle = index / vertices * Math.PI * 2;
    return [Math.cos(angle), Math.sin(angle)];
  });
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function stamp(x, y) {
    brushContext.beginPath();
    for (const [index, [dx, dy]] of directions.entries()) {
      const edge = radius - random() * roughness;
      if (index === 0) brushContext.moveTo(x + dx * edge, y + dy * edge);
      else brushContext.lineTo(x + dx * edge, y + dy * edge);
    }
    brushContext.closePath();
    brushContext.fill();
  }

  walkStroke(stroke, spacing, stamp);
  const grainSize = Math.max(1.6, stroke.width * .045);
  const grainCells = new Set();
  const grainShape = [[-1, 0], [-.5, -.6], [.1, -1], [1, .15], [.4, .6], [-.3, 1]];
  // Remove grain from this stroke only, revealing any artwork beneath it.
  brushContext.save();
  brushContext.globalCompositeOperation = 'destination-out';
  const grainPaths = [new Path2D(), new Path2D()];
  walkStroke(stroke, stroke.width / 3, (x, y) => {
    const firstColumn = Math.max(0, Math.floor((x - radius) / grainSize));
    const lastColumn = Math.min(Math.ceil(pageWidth / grainSize) - 1, Math.floor((x + radius) / grainSize));
    const firstRow = Math.max(0, Math.floor((y - radius) / grainSize));
    const lastRow = Math.min(Math.ceil(pageHeight / grainSize) - 1, Math.floor((y + radius) / grainSize));
    for (let row = firstRow; row <= lastRow; row += 1) {
      for (let column = firstColumn; column <= lastColumn; column += 1) {
        const key = `${column},${row}`;
        if (grainCells.has(key)) continue;
        grainCells.add(key);
        seed = (stroke.seed ^ Math.imul(column, 374761393) ^ Math.imul(row, 668265263)) >>> 0;
        if (random() > .35) continue;
        const centerX = (column + random()) * grainSize;
        const centerY = (row + random()) * grainSize;
        const angle = random() * Math.PI * 2;
        const cosine = Math.cos(angle);
        const sine = Math.sin(angle);
        const chip = random() < .035;
        const halfLength = chip ? 1 + random() * stroke.width * .04 : .25 + random() * grainSize * .45;
        const halfWidth = chip ? .8 + random() * stroke.width * .015 : .2 + random() * grainSize * .25;
        const grainPath = grainPaths[chip ? 1 : 0];
        for (const [index, [gx, gy]] of grainShape.entries()) {
          const jitter = .65 + random() * .35;
          const dx = gx * halfLength * jitter;
          const dy = gy * halfWidth * jitter;
          const px = centerX + dx * cosine - dy * sine;
          const py = centerY + dx * sine + dy * cosine;
          if (index === 0) grainPath.moveTo(px, py);
          else grainPath.lineTo(px, py);
        }
        grainPath.closePath();
      }
    }
  });
  for (const [index, path] of grainPaths.entries()) {
    brushContext.globalAlpha = index === 0 ? .6 : 1;
    brushContext.fill(path);
  }

  const samples = [];
  walkStroke(stroke, Math.min(2, stroke.width / 8), (x, y) => samples.push({ x, y }));
  const grooves = Math.max(1, Math.round(stroke.width / 6));
  seed = stroke.seed ^ 0x9e3779b9;
  brushContext.lineCap = 'round';
  brushContext.lineJoin = 'round';
  for (let groove = 0; groove < grooves; groove += 1) {
    const offset = ((groove + .2 + random() * .6) / grooves - .5) * stroke.width * .88;
    brushContext.globalAlpha = .15 + random() * .25;
    brushContext.lineWidth = .25 + random() * stroke.width * .01;
    brushContext.setLineDash(Array.from(
      { length: 10 }, (_, index) => .5 + random() * stroke.width * (index % 2 ? .28 : .45),
    ));
    brushContext.lineDashOffset = random() * stroke.width;
    brushContext.beginPath();
    for (const [index, sample] of samples.entries()) {
      const previous = samples[Math.max(0, index - 1)];
      const next = samples[Math.min(samples.length - 1, index + 1)];
      const dx = next.x - previous.x;
      const dy = next.y - previous.y;
      const length = Math.hypot(dx, dy) || 1;
      const x = sample.x - dy / length * offset;
      const y = sample.y + dx / length * offset;
      if (index === 0) brushContext.moveTo(x, y);
      else brushContext.lineTo(x, y);
    }
    brushContext.stroke();
  }
  brushContext.restore();
  // Composite once so overlapping crayon stamps keep the selected opacity.
  context.drawImage(brushCanvas, 0, 0, pageWidth, pageHeight);
}

function walkStroke(stroke, spacing, visit) {
  const points = stroke.points.map(point => ({ x: point.x * pageWidth, y: point.y * pageHeight }));
  let start = points[0];
  visit(start.x, start.y);
  function curve(control, end) {
    const length = Math.hypot(control.x - start.x, control.y - start.y)
      + Math.hypot(end.x - control.x, end.y - control.y);
    const steps = Math.max(1, Math.ceil(length / spacing));
    for (let index = 1; index <= steps; index += 1) {
      const t = index / steps;
      visit(
        (1 - t) ** 2 * start.x + 2 * (1 - t) * t * control.x + t ** 2 * end.x,
        (1 - t) ** 2 * start.y + 2 * (1 - t) * t * control.y + t ** 2 * end.y,
      );
    }
    start = end;
  }
  for (let index = 1; index < points.length - 1; index += 1) {
    const point = points[index];
    const next = points[index + 1];
    curve(point, { x: (point.x + next.x) / 2, y: (point.y + next.y) / 2 });
  }
  if (points.length > 1) {
    const last = points.at(-1);
    curve({ x: (start.x + last.x) / 2, y: (start.y + last.y) / 2 }, last);
  }
}

function paintPatternStroke(stroke) {
  resetBrushLayer();
  const pattern = patterns.find(pattern => pattern.id === stroke.pattern);
  const tileWidth = stroke.width * 1.5;
  const spacing = tileWidth * .92;
  function stamp(x, y, angle) {
    brushContext.save();
    brushContext.translate(x, y);
    brushContext.rotate(angle);
    brushContext.drawImage(pattern.image, -tileWidth / 2, -stroke.width / 2, tileWidth, stroke.width);
    brushContext.restore();
  }
  let previous = null;
  let traveled = 0;
  let stamped = false;
  walkStroke(stroke, Math.min(2, stroke.width / 8), (x, y) => {
    if (previous) {
      const dx = x - previous.x;
      const dy = y - previous.y;
      const length = Math.hypot(dx, dy);
      if (length === 0) return;
      const angle = Math.atan2(dy, dx);
      if (!stamped) {
        stamp(previous.x, previous.y, angle);
        stamped = true;
      }
      for (let offset = spacing - traveled; offset <= length; offset += spacing) {
        stamp(previous.x + dx * offset / length, previous.y + dy * offset / length, angle);
      }
      traveled = (traveled + length) % spacing;
    }
    previous = { x, y };
  });
  if (!stamped) stamp(previous.x, previous.y, 0);
  context.drawImage(brushCanvas, 0, 0, pageWidth, pageHeight);
}

function saveCommittedDrawing() {
  committedContext.clearRect(0, 0, committedCanvas.width, committedCanvas.height);
  committedContext.drawImage(canvas, 0, 0);
}

function renderActiveStroke() {
  // Restore finished strokes before reshaping the live curve and its cursor-facing tip.
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.globalAlpha = 1;
  context.globalCompositeOperation = 'source-over';
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(committedCanvas, 0, 0);
  context.restore();
  if (activeStroke) paintStroke(activeStroke);
}

function redrawDrawing() {
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.restore();
  for (const stroke of strokes) {
    if (stroke !== activeStroke) paintStroke(stroke);
  }
  saveCommittedDrawing();
  if (activeStroke) renderActiveStroke();
}

function updateHistoryButtons() {
  undoButton.disabled = activeStroke !== null || strokes.length === 0;
  redoButton.disabled = activeStroke !== null || redoStrokes.length === 0;
  clearButton.disabled = activeStroke !== null || strokes.length === 0 || strokes.at(-1).tool === 'clear';
  downloadButton.disabled = activeStroke !== null;
}

function downloadDrawing() {
  if (activeStroke) return;
  const image = document.createElement('canvas');
  image.width = canvas.width;
  image.height = canvas.height;
  const imageContext = image.getContext('2d');
  imageContext.fillStyle = '#fff';
  imageContext.fillRect(0, 0, image.width, image.height);
  imageContext.drawImage(canvas, 0, 0);
  image.toBlob((blob) => {
    if (!blob) {
      window.alert("Your image couldn't be downloaded. Try again.");
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'baird-christmas-pictionary.png';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}

function clearDrawing() {
  if (clearButton.disabled) return;
  strokes.push({ tool: 'clear' });
  redoStrokes.length = 0;
  redrawDrawing();
  updateHistoryButtons();
}

function undo() {
  if (activeStroke || strokes.length === 0) return;
  redoStrokes.push(strokes.pop());
  redrawDrawing();
  updateHistoryButtons();
}

function redo() {
  if (activeStroke || redoStrokes.length === 0) return;
  strokes.push(redoStrokes.pop());
  redrawDrawing();
  updateHistoryButtons();
}

function resizePage() {
  hideCursor();
  const bounds = canvas.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  pageWidth = bounds.width;
  pageHeight = bounds.height;
  canvas.width = Math.max(1, Math.round(pageWidth * ratio));
  canvas.height = Math.max(1, Math.round(pageHeight * ratio));
  committedCanvas.width = canvas.width;
  committedCanvas.height = canvas.height;
  brushCanvas.width = canvas.width;
  brushCanvas.height = canvas.height;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  brushContext.setTransform(ratio, 0, 0, ratio, 0, 0);

  // Replay normalized points so resizing never clears the drawing.
  redrawDrawing();
}

function extendStroke(event) {
  if (event.pointerId !== activePointer || !activeStroke) return;
  const samples = event.getCoalescedEvents?.() || [];
  for (const sample of samples.length ? samples : [event]) {
    const point = pointFromEvent(sample);
    const previous = activeStroke.points.at(-1);
    if (point.x !== previous.x || point.y !== previous.y) activeStroke.points.push(point);
  }
  renderActiveStroke();
}

function finishStroke(event) {
  if (event.pointerId !== activePointer) return;
  if (event.type === 'pointerup') extendStroke(event);
  saveCommittedDrawing();
  activeStroke = null;
  activePointer = null;
  if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
  updateCursor();
  updateHistoryButtons();
  if (event.type === 'pointercancel') hideCursor();
}

canvas.addEventListener('pointerdown', (event) => {
  if (activePointer !== null || !event.isPrimary || event.button !== 0) return;
  event.preventDefault();
  canvas.setPointerCapture(event.pointerId);
  activePointer = event.pointerId;
  activeStroke = {
    tool: selectedTool,
    color: selectedColor,
    opacity: selectedOpacity,
    width: Number(sizeInput.value),
    points: [pointFromEvent(event)],
  };
  if (selectedTool === 'crayon') activeStroke.seed = Math.floor(Math.random() * 4294967296);
  if (selectedTool === 'pattern') activeStroke.pattern = selectedPattern.id;
  strokes.push(activeStroke);
  redoStrokes.length = 0;
  updateHistoryButtons();
  renderActiveStroke();
  moveCursor(event);
});

canvas.addEventListener('pointerenter', moveCursor);
canvas.addEventListener('pointermove', moveCursor);
canvas.addEventListener('pointerleave', hideCursor);
canvas.addEventListener('pointermove', extendStroke);
canvas.addEventListener('pointerup', finishStroke);
canvas.addEventListener('pointercancel', finishStroke);
canvas.addEventListener('lostpointercapture', finishStroke);

sizeInput.addEventListener('input', () => {
  sizeScrollDelta = 0;
  updateSizeControl();
});
for (const target of [canvas, document.querySelector('.stroke-control')]) {
  target.addEventListener('wheel', scrollStrokeSize, { passive: false });
}
opacityInput.addEventListener('input', updateOpacityControl);
for (const input of [hueInput, saturationInput, brightnessInput]) {
  input.addEventListener('input', chooseCustomColor);
}
colorWheel.addEventListener('pointerdown', (event) => {
  if (colorPointer !== null || !event.isPrimary || event.button !== 0) return;
  event.preventDefault();
  colorPointer = event.pointerId;
  colorWheel.setPointerCapture(colorPointer);
  chooseWheelColor(event);
});
colorWheel.addEventListener('pointermove', chooseWheelColor);
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  colorWheel.addEventListener(type, (event) => {
    if (event.pointerId !== colorPointer) return;
    if (type === 'pointerup') chooseWheelColor(event);
    colorPointer = null;
    if (colorWheel.hasPointerCapture(event.pointerId)) colorWheel.releasePointerCapture(event.pointerId);
  });
}
for (const [popover, button, input] of [
  [opacityPopover, opacityButton, opacityInput],
  [colorPopover, colorButton, hueInput],
  [patternPopover, patternButton, null],
]) {
  popover.addEventListener('beforetoggle', (event) => {
    if (event.newState === 'open') {
      if (popover === colorPopover) syncColorPicker();
      positionPopover(popover, button);
    } else if (popover === colorPopover && colorPointer !== null) {
      if (colorWheel.hasPointerCapture(colorPointer)) colorWheel.releasePointerCapture(colorPointer);
      colorPointer = null;
    }
  });
  popover.addEventListener('toggle', (event) => {
    const open = event.newState === 'open';
    button.setAttribute('aria-expanded', String(open));
    if (open) {
      const focusTarget = input ?? patternChoices.querySelector('[aria-pressed="true"]');
      focusTarget.focus({ preventScroll: true });
    }
  });
}
undoButton.addEventListener('click', undo);
redoButton.addEventListener('click', redo);
clearButton.addEventListener('click', clearDrawing);
downloadButton.addEventListener('click', downloadDrawing);

document.addEventListener('keydown', (event) => {
  if (event.defaultPrevented || event.altKey || (!event.metaKey && !event.ctrlKey)) return;
  const key = event.key.toLowerCase();
  if (key === 'z') {
    event.preventDefault();
    if (event.shiftKey) redo();
    else undo();
  } else if (key === 'y' && event.ctrlKey && !event.metaKey) {
    event.preventDefault();
    redo();
  }
});

function selectTool(tool) {
  const changed = selectedTool !== tool.dataset.tool;
  selectedTool = tool.dataset.tool;
  if (changed && (selectedTool === 'marker' || selectedTool === 'crayon')) {
    opacityInput.value = selectedTool === 'crayon' ? '80' : '90';
    updateOpacityControl();
  }
  for (const button of tools) {
    const selected = button === tool;
    button.classList.toggle('is-selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  }
}

for (const tool of tools) {
  tool.addEventListener('click', () => selectTool(tool));
}

for (const pattern of patterns) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'pattern-choice';
  button.dataset.pattern = pattern.id;
  button.setAttribute('aria-label', pattern.label);
  button.setAttribute('aria-pressed', String(pattern === selectedPattern));
  const image = document.createElement('img');
  image.src = pattern.src;
  image.alt = '';
  image.width = 96;
  image.height = 64;
  button.append(image);
  button.addEventListener('click', () => {
    selectedPattern = pattern;
    for (const choice of patternChoices.children) {
      choice.setAttribute('aria-pressed', String(choice === button));
    }
    selectTool(patternButton);
    patternButton.setAttribute('aria-description', `${pattern.label}. Select to change your pattern.`);
    patternPopover.hidePopover();
    patternButton.focus({ preventScroll: true });
  });
  patternChoices.append(button);
}

for (const swatch of swatches) {
  swatch.style.setProperty('--swatch-color', swatch.dataset.color);
  swatch.addEventListener('click', () => {
    selectColor(swatch.dataset.color);
    syncColorPicker();
  });
}

new ResizeObserver(resizePage).observe(canvas);
window.addEventListener('resize', resizePage);
window.addEventListener('resize', () => {
  if (opacityPopover.matches(':popover-open')) positionPopover(opacityPopover, opacityButton);
  if (colorPopover.matches(':popover-open')) positionPopover(colorPopover, colorButton);
  if (patternPopover.matches(':popover-open')) positionPopover(patternPopover, patternButton);
});
window.addEventListener('blur', hideCursor);
document.addEventListener('visibilitychange', hideCursor);
updateSizeControl();
updateOpacityControl();
syncColorPicker();
resizePage();
loadPatternImages().then(() => {
  patternButton.disabled = false;
  patternButton.title = 'Pattern brush';
}, (error) => {
  console.error('Christmas pattern artwork could not be loaded.', error);
  patternButton.title = 'Patterns unavailable';
  patternStatus.hidden = false;
});
