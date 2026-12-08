import { PARKOURS } from './parkours';
import { ParkourId, PickupItem, RoadSample, RoadSign } from './types';

export const PIXELS_PER_METER = 18;

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

// Deterministic hash in [0, 1)
function hash1D(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

interface ParkourSection {
  startX: number;
  endX: number;
  type: 'ramp' | 'rollers' | 'steps' | 'bridge';
  label: string;
}

const PARKOUR_LABELS: Record<ParkourSection['type'], string> = {
  rollers: 'Log Rollers',
  ramp: 'Mega Launch Ramp',
  steps: 'Rock Staircase',
  bridge: 'Canyon Dip',
};

const PATTERN: ParkourSection['type'][] = ['rollers', 'ramp', 'steps', 'bridge'];

export interface RoadSampler {
  parkourId: ParkourId;
  sample: (x: number) => RoadSample;
  getPickupsInRange: (minX: number, maxX: number) => PickupItem[];
  getSignsInRange: (minX: number, maxX: number) => RoadSign[];
}

export function createRoadSampler(parkourId: ParkourId): RoadSampler {
  const cfg = PARKOURS[parkourId];
  const seedOffset =
    parkourId === 'countryside'
      ? 1.1
      : parkourId === 'canyon'
      ? 3.7
      : parkourId === 'glacier'
      ? 6.3
      : parkourId === 'moon'
      ? 9.2
      : parkourId === 'flat'
      ? 12.4
      : 15.3;

  const baseY = 360;

  // Determine which parkour obstacle zone (if any) covers x
  // Zones repeat every 2600px starting at x = 1350 (~75m), width ~850px
  const cycleLen = 2700;
  const firstZoneStart = 1350;

  const flatRampStart = 5000 * PIXELS_PER_METER;
  const flatRampCycle = 650 * PIXELS_PER_METER;
  const flatRampLen = 2200;

  function getSectionAt(x: number): ParkourSection | null {
    if (parkourId === 'flat') {
      if (x < flatRampStart) return null;
      const rel = x - flatRampStart;
      const idx = Math.floor(rel / flatRampCycle);
      const localX = rel - idx * flatRampCycle;
      if (localX > flatRampLen) return null;
      const startX = flatRampStart + idx * flatRampCycle;
      return {
        startX,
        endX: startX + flatRampLen,
        type: 'ramp',
        label: idx % 2 === 1 ? 'Colossal Ramp' : 'Mega Ramp',
      };
    }
    if (x < firstZoneStart) return null;
    const rel = x - firstZoneStart;
    const idx = Math.floor(rel / cycleLen);
    const localX = rel - idx * cycleLen;
    const zoneWidth = 900;
    if (localX > zoneWidth) return null;

    const pIdx = (idx + Math.floor(seedOffset)) % PATTERN.length;
    const type = PATTERN[pIdx];
    const startX = firstZoneStart + idx * cycleLen;
    return {
      startX,
      endX: startX + zoneWidth,
      type,
      label: PARKOUR_LABELS[type],
    };
  }

  function rawHeight(x: number): {
    y: number;
    featureType: RoadSample['featureType'];
    zoneName: string;
  } {
    // Behind start or spawn runway: gentle flat start so player never spawns on a cliff
    if (x <= 180) {
      const backWall = x < -180 ? -Math.min(260, (-180 - x) * 0.65) : 0;
      return { y: baseY + backWall, featureType: 'normal', zoneName: 'Start Gate' };
    }

    // Flat highway road is flat until 5000m, then features giant launch ramps
    if (parkourId === 'flat') {
      const sec = getSectionAt(x);
      if (sec) {
        const u = (x - sec.startX) / (sec.endX - sec.startX);
        const peakHeight = sec.label === 'Colossal Ramp' ? 540 : 440;
        let rise = 0;
        if (u < 0.56) {
          const r = u / 0.56;
          rise = Math.pow(smoothstep(r), 1.35) * peakHeight;
        } else {
          const d = (u - 0.56) / 0.44;
          rise = (1 - smoothstep(d)) * peakHeight;
        }
        return {
          y: baseY - rise,
          featureType: 'ramp',
          zoneName: sec.label,
        };
      }
      return { y: baseY, featureType: 'normal', zoneName: 'Flat Highway' };
    }

    // Smoothly ramp up terrain amplitude after x=180..600
    const introFade = smoothstep((x - 180) / 420);
    // Progressive difficulty factor as distance grows (capped so it stays driveable)
    const distMeters = Math.max(0, x / PIXELS_PER_METER);
    const difficulty = 1 + Math.min(0.65, distMeters / 1600);
    const amp = cfg.amplitudeScale * difficulty * introFade;

    // Multi-octave smooth hills (screen Y increases downward, so minus = higher hill)
    const h1 = Math.sin(x * 0.0024 + seedOffset) * 58;
    const h2 = Math.sin(x * 0.0063 + seedOffset * 2.1) * 26;
    const h3 = Math.sin(x * 0.0135 + seedOffset * 0.7) * 10;
    const longSlope = Math.sin(x * 0.00075 + seedOffset) * 85;

    let y = baseY - (h1 + h2 + h3 + longSlope) * amp;
    let featureType: RoadSample['featureType'] = 'normal';
    let zoneName = parkourId === 'lowgmoon' ? 'Moon Surface' : 'Open Trail';

    const sec = getSectionAt(x);
    if (sec) {
      zoneName = sec.label;
      featureType = sec.type;
      const u = (x - sec.startX) / (sec.endX - sec.startX); // 0..1
      // Fade parkour feature in and out over edges
      const edgeEnv = smoothstep(u / 0.14) * smoothstep((1 - u) / 0.14);

      if (sec.type === 'rollers') {
        // Rhythmic whoops / log bumps
        const wave = Math.sin(u * Math.PI * 10) * 24 * (0.9 + difficulty * 0.15);
        y += wave * edgeEnv;
      } else if (sec.type === 'ramp') {
        // Smooth dip into a crisp launch ramp then landing slope
        if (u < 0.45) {
          const r = u / 0.45;
          y -= Math.pow(r, 1.7) * 115 * edgeEnv;
        } else {
          const d = (u - 0.45) / 0.55;
          y -= (1 - smoothstep(d)) * 115 * edgeEnv;
        }
      } else if (sec.type === 'steps') {
        // Rounded stair-step climbs (smoothly beveled so wheels climb without catching infinite slopes)
        const stepCount = 5;
        const s = u * stepCount;
        const stepIdx = Math.floor(s);
        const frac = s - stepIdx;
        const smoothStep = stepIdx + smoothstep(Math.max(0, (frac - 0.3) / 0.5));
        const rise = (smoothStep / stepCount) * 90;
        y -= rise * Math.sin(u * Math.PI) * 1.15;
      } else if (sec.type === 'bridge') {
        // Fast suspension bridge valley dip
        const dip = Math.sin(u * Math.PI) * 110;
        y += dip * edgeEnv;
      }
    }

    return { y, featureType, zoneName };
  }

  function sample(x: number): RoadSample {
    const eps = 3;
    const center = rawHeight(x);
    const left = rawHeight(x - eps);
    const right = rawHeight(x + eps);
    const slope = (right.y - left.y) / (eps * 2);
    const len = Math.hypot(1, slope);
    // Outward normal pointing UP (negative screen Y)
    const nx = slope / len;
    const ny = -1 / len;
    return {
      y: center.y,
      slope,
      nx,
      ny,
      featureType: center.featureType,
      zoneName: center.zoneName,
    };
  }

  // Chunk-based deterministic pickups & road signs
  const pickupCache = new Map<number, PickupItem[]>();
  const signCache = new Map<number, RoadSign[]>();
  const chunkSize = 900;

  function ensureChunkPickups(chunkIdx: number): PickupItem[] {
    if (pickupCache.has(chunkIdx)) return pickupCache.get(chunkIdx)!;
    const items: PickupItem[] = [];
    if (chunkIdx < 0) {
      pickupCache.set(chunkIdx, items);
      return items;
    }

    const startX = chunkIdx * chunkSize;
    const endX = startX + chunkSize;

    // Coin clusters (2 clusters per 900px chunk)
    for (let c = 0; c < 2; c++) {
      const clusterBaseX = Math.max(260, startX + 160 + c * 410 + hash1D(chunkIdx * 13 + c) * 90);
      if (clusterBaseX > endX - 40) continue;
      const count = 4 + Math.floor(hash1D(chunkIdx * 7 + c) * 3);
      const isRampChunk = sample(clusterBaseX).featureType === 'ramp';
      for (let i = 0; i < count; i++) {
        const px = clusterBaseX + i * 44;
        const ground = sample(px).y;
        const arcOffset = isRampChunk ? Math.sin((i / (count - 1)) * Math.PI) * 70 : 0;
        const kind: PickupItem['kind'] =
          chunkIdx > 3 && i === count - 1
            ? 'coin100'
            : i % 3 === 1
            ? 'coin25'
            : 'coin5';
        items.push({
          id: chunkIdx * 100 + c * 20 + i,
          x: px,
          y: ground - 34 - arcOffset,
          kind,
          collected: false,
        });
      }
    }

    // Fuel canister every 2 chunks (~1800px = 100m, very fair & readable)
    if (chunkIdx > 0 && chunkIdx % 2 === 1) {
      const fuelX = startX + 350 + hash1D(chunkIdx * 29) * 200;
      const ground = sample(fuelX).y;
      items.push({
        id: chunkIdx * 100 + 99,
        x: fuelX,
        y: ground - 26,
        kind: 'fuel',
        collected: false,
      });
    }

    pickupCache.set(chunkIdx, items);
    return items;
  }

  function ensureChunkSigns(chunkIdx: number): RoadSign[] {
    if (signCache.has(chunkIdx)) return signCache.get(chunkIdx)!;
    const signs: RoadSign[] = [];
    if (chunkIdx < 0) {
      signCache.set(chunkIdx, signs);
      return signs;
    }
    const startX = chunkIdx * chunkSize;
    const endX = startX + chunkSize;

    // Every 100m (1800px) place a distance post
    const stepPx = 100 * PIXELS_PER_METER;
    const firstM = Math.ceil(Math.max(1800, startX) / stepPx) * stepPx;
    for (let sx = firstM; sx < endX; sx += stepPx) {
      const meters = Math.round(sx / PIXELS_PER_METER);
      signs.push({
        x: sx,
        label: `${meters}m`,
        kind: 'distance',
      });
    }

    // Parkour zone entry signs
    const sec = getSectionAt(startX + 40);
    if (sec && sec.startX >= startX && sec.startX < endX) {
      signs.push({
        x: sec.startX,
        label: sec.label,
        kind: 'parkour',
      });
    }

    signCache.set(chunkIdx, signs);
    return signs;
  }

  function getPickupsInRange(minX: number, maxX: number): PickupItem[] {
    const c0 = Math.floor(minX / chunkSize);
    const c1 = Math.floor(maxX / chunkSize);
    const result: PickupItem[] = [];
    for (let c = c0; c <= c1; c++) {
      const list = ensureChunkPickups(c);
      for (let i = 0; i < list.length; i++) {
        if (list[i].x >= minX && list[i].x <= maxX) {
          result.push(list[i]);
        }
      }
    }
    return result;
  }

  function getSignsInRange(minX: number, maxX: number): RoadSign[] {
    const c0 = Math.floor(minX / chunkSize);
    const c1 = Math.floor(maxX / chunkSize);
    const result: RoadSign[] = [];
    for (let c = c0; c <= c1; c++) {
      const list = ensureChunkSigns(c);
      for (let i = 0; i < list.length; i++) {
        if (list[i].x >= minX && list[i].x <= maxX) {
          result.push(list[i]);
        }
      }
    }
    return result;
  }

  return {
    parkourId,
    sample,
    getPickupsInRange,
    getSignsInRange,
  };
}
