// Work at a fixed preview scale. Track positions are normalized again when sampling the original.
const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function inkProfiles({ width, height, data }) {
  const stride = width + 1;
  const gray = new Uint8Array(width * height);
  const integral = new Uint32Array(stride * (height + 1));
  for (let y = 0; y < height; y++) {
    let sum = 0;
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      gray[p] = (data[p * 4] + 2 * data[p * 4 + 1] + data[p * 4 + 2]) / 4;
      sum += gray[p];
      integral[(y + 1) * stride + x + 1] = integral[y * stride + x + 1] + sum;
    }
  }
  const row = new Uint32Array(stride * height);
  const radius = Math.max(3, Math.round(height / 120));
  for (let y = 0; y < height; y++) {
    const top = Math.max(0, y - radius), bottom = Math.min(height, y + radius + 1);
    for (let x = 0; x < width; x++) {
      const left = Math.max(0, x - radius), right = Math.min(width, x + radius + 1);
      const background = (integral[bottom * stride + right] - integral[bottom * stride + left] -
        integral[top * stride + right] + integral[top * stride + left]) / ((right - left) * (bottom - top));
      row[y * stride + x + 1] = row[y * stride + x] + clamp(background - gray[y * width + x] - 12, 0, 150);
    }
  }
  function ink(x, y, radius) {
    x = Math.round(x);
    y = clamp(Math.round(y), 0, height - 1);
    const a = clamp(x - radius, 0, width), b = clamp(x + radius + 1, 0, width);
    return (row[y * stride + b] - row[y * stride + a]) / (2 * radius + 1);
  }
  return { width, height, gray, ink };
}

function regularRows(centers, height) {
  let best, start = 0, pitch = 0;
  for (let i = 1; i <= centers.length; i++) {
    const gap = centers[i] - centers[i - 1];
    const plausible = gap >= height / 190 && gap <= height / 22;
    if (plausible && (!pitch || (gap > .76 * pitch && gap < 1.28 * pitch))) {
      pitch = pitch ? mix(pitch, gap, .25) : gap;
      continue;
    }
    const span = centers[i - 1] - centers[start];
    if (i - start >= 16 && span >= .4 * height && (!best || span > best.span)) {
      best = { centers: centers.slice(start, i), span };
    }
    start = plausible ? i - 1 : i;
    pitch = plausible ? gap : 0;
  }
  return best;
}

function numberTracks(map) {
  const { width, height, ink } = map, candidates = [];
  const radius = Math.max(3, Math.round(height * .008));
  for (let x = radius; x < width - radius; x += 4) {
    for (let tilt = -.08; tilt <= .081; tilt += .0125) {
      const xAt = y => x + tilt * (y - height / 2);
      const centers = [];
      let start = -1;
      for (let y = 0; y <= height; y++) {
        if (y < height && ink(xAt(y), y, radius) >= 1.8) {
          if (start < 0) start = y;
        } else if (start >= 0) {
          if (y - start >= 2) centers.push((start + y - 1) / 2);
          start = -1;
        }
      }
      const track = regularRows(centers, height);
      if (!track) continue;
      const mean = (offset, radius) => track.centers.reduce((sum, y) => sum + ink(xAt(y) + offset, y, radius), 0) / track.centers.length;
      const middle = mean(0, 7), left = mean(-.026 * height, 4), right = mean(.024 * height, 4);
      if (middle < 5 || left > middle * .5 || right > middle * .45) continue;
      const score = track.span * (.85 + .15 * Math.min(1, middle / 25)) * (1 - Math.min(.3, .4 * (left + right) / (middle + 1)));
      candidates.push({ ...track, x, xAt, score });
    }
  }
  return candidates.sort((a, b) => b.score - a.score);
}

function labelEdge(map, quantity, amount, pitch) {
  const samples = [];
  const radius = Math.max(3, Math.round(pitch * .7));
  for (let i = 1; i <= 9; i++) {
    const y = quantity.centers[Math.round(i * .1 * (quantity.centers.length - 1))];
    const q = quantity.xAt(y), gap = amount.x - quantity.x;
    let best = -Infinity, edge = 0;
    for (let x = Math.max(radius * 2, Math.round(q - 3.35 * gap)); x < q - 1.4 * gap; x++) {
      let score = 0;
      for (let dy = -4 * pitch; dy < 4 * pitch; dy += 2) {
        score += map.ink(x + radius / 2, y + dy, Math.floor(radius / 2)) -
          1.8 * map.ink(x - radius / 2, y + dy, Math.floor(radius / 2));
      }
      if (score > best) { best = score; edge = x; }
    }
    samples.push({ x: edge, y });
  }
  let best = [];
  for (let i = 0; i < samples.length - 1; i++) {
    for (const end of samples.slice(i + 1)) {
      const start = samples[i];
      const tilt = (end.x - start.x) / (end.y - start.y);
      if (Math.abs(tilt) > .15) continue;
      const fit = samples.filter(s => Math.abs(s.x - start.x - tilt * (s.y - start.y)) < pitch * .27);
      if (fit.length > best.length) best = fit;
    }
  }
  if (best.length < 5) return null;
  const slopes = best.flatMap((start, i) => best.slice(i + 1).map(end => (end.x - start.x) / (end.y - start.y)));
  const tilt = median(slopes);
  const origin = median(best.map(s => s.x - tilt * s.y));
  const xAt = y => origin + tilt * y;
  return samples.filter(s => Math.abs(xAt(s.y) - s.x) < pitch * .7).length >= 5 ? xAt : null;
}

// Follow thin printed rules through the blank space between the label and quantity columns.
function border(map, left, right, center, pitch, top) {
  const { width, height, gray } = map;
  const first = Math.max(4, Math.round(center - 8 * pitch)), last = Math.min(height - 5, Math.round(center + 5 * pitch));
  const n = last - first + 1, steps = [], parents = [];
  let prior = new Float32Array(n);
  for (let x = Math.max(0, Math.round(left) + 3); x < Math.min(width - 4, right); x += 4) {
    const edge = new Float32Array(n), next = new Float32Array(n), parent = new Int8Array(n);
    for (let j = 0; j < n; j++) {
      for (let k = 0; k < 4; k++) {
        const p = (first + j) * width + x + k;
        const contrast = Math.min(gray[p - 3 * width], gray[p + 3 * width]) - Math.min(gray[p], gray[p + width]);
        edge[j] += clamp((contrast - 3) / 24, 0, 1) / 4;
      }
      let best = prior[j];
      for (const d of [-2, -1, 1, 2]) {
        const score = prior[j + d] - .055 * Math.abs(d);
        if (score > best) { best = score; parent[j] = d; }
      }
      next[j] = best + edge[j];
    }
    prior = next;
    steps.push(edge);
    parents.push(parent);
  }
  if (steps.length < 10) return null;
  const lines = [];
  const peaks = Array.from(prior, (score, j) => ({ score: score / steps.length, j })).sort((a,b) => b.score - a.score);
  for (const peak of peaks) {
    if (peak.score < .59 || peak.score < peaks[0].score * .70) break;
    let j = peak.j;
    const fifths = [0,0,0,0,0], counts = [0,0,0,0,0];
    for (let i = steps.length - 1; i >= 0; i--) {
      const part = Math.floor(5 * i / steps.length);
      fifths[part] += steps[i][j]; counts[part]++;
      j += parents[i][j];
    }
    if (fifths.some((sum,i) => sum / counts[i] < .48)) continue;
    const line = { name: j + first, quantity: peak.j + first };
    if (lines.every(other => Math.abs(other.name - line.name) > pitch * .7)) lines.push(line);
  }
  return lines.sort((a,b) => top ? b.name - a.name : a.name - b.name)[0];
}

// Find whitespace between adjacent printed rows. A smooth offset through the length of the
// receipt keeps an isolated short label or a fold from shifting subsequent rows by one.
function labelCuts(map, boundaries, offsets, xAt, pitch, fraction) {
  const radius = Math.max(2, Math.round(2.5 * pitch)), n = 2 * radius + 1;
  let costs = new Float64Array(n);
  const parents = [];
  for (let i = 0; i < boundaries.length; i++) {
    const y = boundaries[i], next = new Float64Array(n), parent = new Int8Array(n);
    const anchored = i === 0 || i === boundaries.length - 1;
    for (let j = 0; j < n; j++) {
      const shift = j - radius;
      const yy = y + offsets[i] + shift;
      let best = costs[j];
      for (const d of [-1, 1]) {
        const cost = costs[j+d] + Math.abs(d) * 7;
        if (cost < best) { best = cost; parent[j] = d; }
      }
      next[j] = best + Math.abs(shift) * (anchored ? 30 : .09) +
        (anchored ? 0 : map.ink(xAt(y), yy, Math.max(2, Math.round(pitch * fraction))));
    }
    costs = next; parents.push(parent);
  }
  let j = costs.indexOf(Math.min(...costs));
  const cuts = new Array(boundaries.length);
  for (let i = cuts.length - 1; i >= 0; i--) {
    cuts[i] = boundaries[i] + offsets[i] + j - radius;
    j += parents[i][j];
  }
  return cuts;
}

export function findReceiptRows(pixels) {
  const { width, height } = pixels;
  if (width < 120 || height < 350 || height <= width * 1.08) return null;
  const map = inkProfiles(pixels), tracks = numberTracks(map);
  const tried = [];
  for (const quantity of tracks) {
    if (tried.some(x => Math.abs(x - quantity.x) < 12)) continue;
    tried.push(quantity.x);
    const amount = tracks.find(t => t.x > quantity.x + .042 * height && t.x < quantity.x + .22 * width &&
      Math.min(t.centers.at(-1), quantity.centers.at(-1)) - Math.max(t.centers[0], quantity.centers[0]) > .75 * quantity.span);
    if (!amount) continue;
    const rows = quantity.centers;
    const pitch = median(rows.slice(1).map((y, i) => y - rows[i]));
    const quantityX = quantity.xAt;
    const labelX = labelEdge(map, quantity, amount, pitch);
    if (!labelX) continue;
    const rule = (y, top) => border(map, labelX(y), quantityX(y), y, pitch, top);
    const top = rule(rows[0] + pitch, true);
    const bottom = rule(rows.at(-1) - pitch * 1.5, false);
    if (!top || !bottom) continue;

    const centers = rows.filter(y => y > top.quantity + .4 * pitch && y < bottom.quantity - .4 * pitch);
    const topOffset = top.name - top.quantity, bottomOffset = bottom.name - bottom.quantity;
    if (centers.length < 16 || centers[0] - top.quantity > 1.65 * pitch ||
        bottom.quantity - centers.at(-1) > 1.65 * pitch || Math.abs(bottomOffset - topOffset) > 2.5 * pitch) continue;

    // Put the outer cuts in the whitespace next to the text so the rules stay outside the rows.
    const cuts = [
      centers[0] - (centers[1] - centers[0]) / 2,
      ...centers.slice(1).map((y, i) => (y + centers[i]) / 2),
      centers.at(-1) + (centers.at(-1) - centers.at(-2)) / 2,
    ];
    const offsets = cuts.map(y => mix(topOffset, bottomOffset, (y - top.quantity) / (bottom.quantity - top.quantity)));
    const innerX = y => mix(labelX(y), quantityX(y), .37);
    const name = labelCuts(map, cuts, offsets, y => labelX(y) + pitch * .7, pitch, .65);
    const inner = labelCuts(map, cuts, name.map((y, i) => (y - cuts[i]) * .8), innerX, pitch, .9);
    const bounds = cuts.map((y, i) => [
      [labelX(y) - pitch * .65, name[i]], [innerX(y), inner[i]],
      [quantityX(y) - pitch * 1.8, y], [quantityX(y) + pitch * 1.65, y],
    ]);
    const crosses = bounds.some((row, i) => row.some(([x, y], j) =>
      x < 0 || x >= width || y < 0 || y >= height ||
      (j > 0 && x <= row[j - 1][0]) || (i > 0 && y - bounds[i - 1][j][1] < pitch * .47)));
    if (crosses) continue;
    return { width, height, bounds, pitch, amountX: amount.xAt(top.quantity), footerX: amount.xAt(bottom.quantity) };
  }
  return null;
}

// Preserve the surrounding receipt and insert a white gutter between the original item rows.
export function renderReceiptRows(source, table) {
  const { bounds, pitch } = table;
  const scaleX = source.width / table.width, scaleY = source.height / table.height;
  const width = Math.max(1, Math.round(median(bounds.map(row => row.at(-1)[0] - row[0][0])) * scaleX));
  const rowHeight = Math.max(1, Math.round(pitch * scaleY));
  const step = rowHeight + Math.max(2, Math.round(rowHeight * .2));
  const first = bounds[0], last = bounds.at(-1), count = bounds.length - 1;
  const headerHeight = Math.min(first[0][1], Math.max(pitch * 10, first[0][1] - .02 * table.height));
  const headerWidth = Math.max(first.at(-1)[0] - first[0][0], table.amountX - first[0][0] + pitch * 3);
  const header = Math.round(width * headerHeight / headerWidth);
  const footerY = Math.max(...last.map(point => point[1]));
  const footerWidth = Math.min(table.width - last[0][0], table.footerX - last[0][0] + pitch * 3);
  const footerHeight = Math.min(table.height - footerY, pitch * 12);
  const footer = Math.round(width * footerHeight / footerWidth);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = header + step * count + footer;
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (header) ctx.drawImage(source, first[0][0] * scaleX, (first[0][1] - headerHeight) * scaleY,
    headerWidth * scaleX, headerHeight * scaleY, 0, 0, width, header);
  const columns = first.map(([x]) => Math.round((x - first[0][0]) / (first.at(-1)[0] - first[0][0]) * width));
  for (let i = 0; i < count; i++) {
    const upper = bounds[i], lower = bounds[i + 1], destY = header + i * step;
    for (let j = 0; j < columns.length - 1; j++) {
      const span = columns[j + 1] - columns[j];
      for (let x = columns[j]; x < columns[j + 1]; x += 4) {
        const slice = Math.min(4, columns[j + 1] - x), t = (x - columns[j]) / span;
        const fromX = mix(upper[j][0], upper[j + 1][0], t);
        const topY = mix(upper[j][1], upper[j + 1][1], t);
        const bottomY = mix(lower[j][1], lower[j + 1][1], t);
        ctx.drawImage(source, fromX * scaleX, topY * scaleY,
          (upper[j + 1][0] - upper[j][0]) * slice / span * scaleX, (bottomY - topY) * scaleY,
          x, destY, slice, rowHeight);
      }
    }
  }
  if (footer) ctx.drawImage(source, last[0][0] * scaleX, footerY * scaleY,
    footerWidth * scaleX, footerHeight * scaleY, 0, header + count * step, width, footer);
  return { canvas, header, step, count };
}
