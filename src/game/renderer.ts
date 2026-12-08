import { getHeightFromRoadM } from './physics';
import { PIXELS_PER_METER, RoadSampler } from './terrain';
import {
  CarState,
  ParkourConfig,
  PickupItem,
  RoadSign,
  VehicleConfig,
} from './types';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
}

interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

const PARTICLE_POOL_SIZE = 140;
const FLOAT_POOL_SIZE = 12;

export class GameRenderer {
  private particles: Particle[];
  private particleCursor = 0;
  private floats: FloatingText[];
  private floatCursor = 0;

  private camX = 0;
  private camY = 240;
  private camZoom = 1;
  private trauma = 0;
  private time = 0;
  private cachedSkyKey = '';
  private cachedSkyGrad: CanvasGradient | null = null;

  constructor() {
    this.particles = Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 3,
      alpha: 1,
      life: 0,
      maxLife: 0.5,
      color: '#ffffff',
    }));

    this.floats = Array.from({ length: FLOAT_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: -40,
      text: '',
      color: '#FBBF24',
      life: 0,
      maxLife: 1.0,
    }));
  }

  public resetCamera(car: CarState): void {
    this.camX = car.x + 140;
    this.camY = car.y - 40;
    this.camZoom = 1;
    this.trauma = 0;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles[i].active = false;
    }
    for (let i = 0; i < FLOAT_POOL_SIZE; i++) {
      this.floats[i].active = false;
    }
  }

  public addTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  public spawnParticles(
    x: number,
    y: number,
    count: number,
    color: string,
    speedMin: number,
    speedMax: number,
    upBias = -80,
    size = 4
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
      const angle = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 10;
      p.y = y + (Math.random() - 0.5) * 10;
      p.vx = Math.cos(angle) * spd;
      p.vy = Math.sin(angle) * spd + upBias;
      p.size = size * (0.7 + Math.random() * 0.6);
      p.alpha = 1;
      p.life = 0;
      p.maxLife = 0.35 + Math.random() * 0.35;
      p.color = color;
    }
  }

  public spawnFloatingText(x: number, y: number, text: string, color: string): void {
    const f = this.floats[this.floatCursor];
    this.floatCursor = (this.floatCursor + 1) % FLOAT_POOL_SIZE;
    f.active = true;
    f.x = x;
    f.y = y;
    f.vy = -52;
    f.text = text;
    f.color = color;
    f.life = 0;
    f.maxLife = 1.15;
  }

  public updateEffects(dt: number, car: CarState, parkour: ParkourConfig, isPlaying: boolean): void {
    this.time += dt;
    this.trauma = Math.max(0, this.trauma - dt * 1.9);

    // Wheel dust when driving fast on ground
    if (isPlaying && !car.crashed) {
      const speed = Math.hypot(car.vx, car.vy);
      if (speed > 110 && car.rearWheel.grounded && Math.random() < 0.55) {
        this.spawnParticles(
          car.rearWheel.contactX - 8,
          car.rearWheel.contactY - 2,
          1,
          parkour.dustColor,
          20,
          75,
          -35,
          4.2
        );
      }
      // Subtle exhaust puff
      if (car.rpm > 0.25 && Math.random() < 0.25) {
        const cos = Math.cos(car.angle);
        const sin = Math.sin(car.angle);
        const ex = car.x - 42 * cos - 4 * sin;
        const ey = car.y - 42 * sin + 4 * cos;
        this.spawnParticles(ex, ey, 1, 'rgba(226,232,240,0.45)', 12, 32, -25, 5);
      }
    }

    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.vy += 320 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.alpha = 1 - p.life / p.maxLife;
    }

    for (let i = 0; i < FLOAT_POOL_SIZE; i++) {
      const f = this.floats[i];
      if (!f.active) continue;
      f.life += dt;
      if (f.life >= f.maxLife) {
        f.active = false;
        continue;
      }
      f.y += f.vy * dt;
      f.vy *= 0.96;
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    car: CarState,
    vehicle: VehicleConfig,
    parkour: ParkourConfig,
    road: RoadSampler,
    isTitleMode: boolean
  ): void {
    // Smooth camera tracking
    const speed = Math.hypot(car.vx, car.vy);
    const lookAhead = isTitleMode ? 40 : 185 + Math.min(720, car.vx * 0.14);
    const targetCamX = car.x + lookAhead;
    const targetCamY = car.y - (isTitleMode ? 55 : 28);
    const targetZoom = isTitleMode
      ? 1.15
      : Math.max(0.36, Math.min(1.04, 1.02 - (speed / 7600) * 0.66));

    this.camX += (targetCamX - this.camX) * 0.14;
    this.camY += (targetCamY - this.camY) * 0.12;
    this.camZoom += (targetZoom - this.camZoom) * 0.08;

    const shakeMag = this.trauma * this.trauma * 16;
    const shakeX = (Math.random() * 2 - 1) * shakeMag;
    const shakeY = (Math.random() * 2 - 1) * shakeMag;

    // 1. Sky Background (cached gradient)
    const skyKey = `${parkour.id}:${height}`;
    if (this.cachedSkyKey !== skyKey || !this.cachedSkyGrad) {
      this.cachedSkyKey = skyKey;
      const g = ctx.createLinearGradient(0, 0, 0, height);
      g.addColorStop(0, parkour.skyTop);
      g.addColorStop(1, parkour.skyBottom);
      this.cachedSkyGrad = g;
    }
    ctx.fillStyle = this.cachedSkyGrad;
    ctx.fillRect(0, 0, width, height);

    // Stars or atmospheric sun/moon
    if (parkour.hasStars) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let i = 0; i < 36; i++) {
        const sx = ((i * 197.3 - this.camX * 0.03) % width + width) % width;
        const sy = (i * 89.7) % (height * 0.65);
        const r = i % 4 === 0 ? 2 : 1.1;
        ctx.fillRect(sx, sy, r, r);
      }
      const earthX = width * 0.82 - (this.camX * 0.008) % 200;
      const earthY = height * 0.22;
      ctx.beginPath();
      ctx.arc(earthX, earthY, 34, 0, Math.PI * 2);
      ctx.fillStyle = '#0284C7';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(earthX - 8, earthY - 6, 14, 0, Math.PI * 2);
      ctx.fillStyle = '#4ADE80';
      ctx.fill();
    } else {
      const sunX = width * 0.78;
      const sunY = height * 0.2;
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = parkour.sunColor;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 72, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.92;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 380 - this.camX * 0.06 + this.time * 8) % (width + 260) + (width + 260)) % (width + 260) - 130;
        const cy = 65 + (i % 3) * 48;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 62, 20, 0, 0, Math.PI * 2);
        ctx.ellipse(cx - 28, cy + 6, 36, 15, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + 30, cy + 5, 38, 16, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. Parallax Mountain Layers
    this.drawParallaxRidge(ctx, width, height, 0.14, height * 0.64, 70, 0.0032, parkour.farHillColor);
    this.drawParallaxRidge(ctx, width, height, 0.28, height * 0.74, 48, 0.0055, parkour.midHillColor);

    // 3. World-Space Transform
    ctx.save();
    ctx.translate(width * 0.34 + shakeX, height * 0.56 + shakeY);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, -this.camY);

    const viewHalfW = (width / this.camZoom) * 0.75;
    const minWorldX = this.camX - viewHalfW;
    const maxWorldX = this.camX + viewHalfW;
    const bottomWorldY = this.camY + (height / this.camZoom) * 0.85;

    // 4. Signs behind road
    const signs = road.getSignsInRange(minWorldX, maxWorldX);
    this.drawRoadSigns(ctx, signs, road);

    // 5. Big Road & Parkour Terrain
    this.drawTerrain(ctx, minWorldX, maxWorldX, bottomWorldY, parkour, road);

    // 6. Pickups (Coins & Fuel)
    const pickups = road.getPickupsInRange(minWorldX, maxWorldX);
    this.drawPickups(ctx, pickups);

    // 6.5 Airborne vertical road-clearance guide line
    if (!isTitleMode) {
      const heightM = getHeightFromRoadM(car, vehicle, road);
      if (heightM >= 0.8) {
        const groundBelow = road.sample(car.x);
        const topY = car.y + vehicle.wheelRadius;
        if (groundBelow.y > topY + PIXELS_PER_METER * 0.7) {
          ctx.save();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.52)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.moveTo(car.x, topY);
          ctx.lineTo(car.x, groundBelow.y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.arc(car.x, groundBelow.y, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }

    // 7. Vehicle & Driver
    this.drawVehicle(ctx, car, vehicle);

    // 8. Particles & Floating Stunt Text
    this.drawParticles(ctx);
    this.drawFloatingTexts(ctx);

    ctx.restore();

    // 9. Ambient snow overlay for Alpine Glacier
    if (parkour.hasSnow) {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      for (let i = 0; i < 28; i++) {
        const fx = ((i * 151 + this.time * 42 - this.camX * 0.2) % width + width) % width;
        const fy = ((i * 97 + this.time * 68) % height + height) % height;
        ctx.fillRect(fx, fy, 3, 3);
      }
    }
  }

  private drawParallaxRidge(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    parallaxFactor: number,
    baseY: number,
    amp: number,
    freq: number,
    color: string
  ): void {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, height);
    const step = 44;
    const offset = this.camX * parallaxFactor;
    for (let sx = 0; sx <= width + step; sx += step) {
      const wx = sx + offset;
      const y =
        baseY -
        Math.sin(wx * freq) * amp -
        Math.sin(wx * freq * 2.1 + 1.4) * (amp * 0.42);
      ctx.lineTo(sx, y);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
  }

  private drawTerrain(
    ctx: CanvasRenderingContext2D,
    minX: number,
    maxX: number,
    bottomY: number,
    parkour: ParkourConfig,
    road: RoadSampler
  ): void {
    const step = 22;
    const startX = Math.floor(minX / step) * step;

    ctx.beginPath();
    ctx.moveTo(startX, bottomY);
    for (let x = startX; x <= maxX + step; x += step) {
      const s = road.sample(x);
      ctx.lineTo(x, s.y);
    }
    ctx.lineTo(maxX + step, bottomY);
    ctx.closePath();
    ctx.fillStyle = parkour.groundFill;
    ctx.fill();

    // Thick top road crust
    ctx.beginPath();
    for (let x = startX; x <= maxX + step; x += step) {
      const s = road.sample(x);
      if (x === startX) ctx.moveTo(x, s.y);
      else ctx.lineTo(x, s.y);
    }
    ctx.lineWidth = 14;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = parkour.crustColor;
    ctx.stroke();

    // Crisp top highlight
    ctx.beginPath();
    for (let x = startX; x <= maxX + step; x += step) {
      const s = road.sample(x);
      if (x === startX) ctx.moveTo(x, s.y - 4);
      else ctx.lineTo(x, s.y - 4);
    }
    ctx.lineWidth = 4;
    ctx.strokeStyle = parkour.crustHighlight;
    ctx.stroke();

    // Parkour visual road ties / planks along ramp, bridge, and rollers segments
    for (let x = startX; x <= maxX; x += 32) {
      const s = road.sample(x);
      if (s.featureType === 'ramp' || s.featureType === 'bridge') {
        const ang = Math.atan(s.slope);
        ctx.save();
        ctx.translate(x, s.y);
        ctx.rotate(ang);
        ctx.fillStyle = s.featureType === 'ramp' ? '#F59E0B' : '#92400E';
        ctx.fillRect(-10, -7, 20, 9);
        ctx.fillStyle = '#451A03';
        ctx.fillRect(-10, 2, 20, 3);
        ctx.restore();
      } else if (s.featureType === 'rollers') {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(x - 4, s.y, 8, 6);
      }
    }
  }

  private drawRoadSigns(
    ctx: CanvasRenderingContext2D,
    signs: RoadSign[],
    road: RoadSampler
  ): void {
    for (let i = 0; i < signs.length; i++) {
      const sign = signs[i];
      const g = road.sample(sign.x);
      ctx.save();
      ctx.translate(sign.x, g.y);

      // Post
      ctx.fillStyle = '#475569';
      ctx.fillRect(-3, -64, 6, 66);

      if (sign.kind === 'parkour') {
        ctx.fillStyle = '#F59E0B';
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-64, -92, 128, 30, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#0F172A';
        ctx.font = '800 13px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sign.label.toUpperCase(), 0, -77);
      } else {
        ctx.fillStyle = '#0F172A';
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-30, -76, 60, 24, 5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#F8FAFC';
        ctx.font = '700 13px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sign.label, 0, -64);
      }

      ctx.restore();
    }
  }

  private drawPickups(ctx: CanvasRenderingContext2D, pickups: PickupItem[]): void {
    const bob = Math.sin(this.time * 4.2) * 3.5;
    for (let i = 0; i < pickups.length; i++) {
      const p = pickups[i];
      if (p.collected) continue;

      ctx.save();
      ctx.translate(p.x, p.y + bob);

      if (p.kind === 'fuel') {
        // Jerrycan icon
        ctx.fillStyle = '#DC2626';
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-14, -17, 28, 34, 5);
        ctx.fill();
        ctx.stroke();

        // Handle cutout & cap
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(4, -22, 7, 6);
        ctx.fillStyle = '#991B1B';
        ctx.fillRect(-9, -12, 11, 5);

        // White fuel drop / cross mark
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 11px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('FUEL', 0, 4);
      } else {
        const val = p.kind === 'coin100' ? '100' : p.kind === 'coin25' ? '25' : '5';
        const r = p.kind === 'coin100' ? 16 : p.kind === 'coin25' ? 14 : 12;
        const fill = p.kind === 'coin100' ? '#F59E0B' : p.kind === 'coin25' ? '#FBBF24' : '#FDE047';

        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#92400E';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, r - 3.5, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 1.3;
        ctx.stroke();

        ctx.fillStyle = '#78350F';
        ctx.font = `800 ${p.kind === 'coin100' ? 11 : 10}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(val, 0, 0.5);
      }

      ctx.restore();
    }
  }

  private drawVehicle(
    ctx: CanvasRenderingContext2D,
    car: CarState,
    vehicle: VehicleConfig
  ): void {
    const cos = Math.cos(car.angle);
    const sin = Math.sin(car.angle);
    const halfWB = vehicle.wheelBase * 0.5;

    // Draw Driver & Chassis in local car space
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);

    // Driver torso & helmet
    const dx = vehicle.driverOffsetX;
    const dy = vehicle.driverOffsetY;

    // Flowing scarf / strap
    const flutter = Math.sin(this.time * 18 + car.x * 0.05) * 4;
    ctx.beginPath();
    ctx.moveTo(dx - 4, dy + 6);
    ctx.quadraticCurveTo(dx - 16, dy + 3 + flutter, dx - 24, dy + 8 - flutter * 0.6);
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.strokeStyle = vehicle.accentColor;
    ctx.stroke();

    // Driver body
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(dx - 7, dy + 4, 14, 16, 5);
    ctx.fill();

    // Helmet
    ctx.beginPath();
    ctx.arc(dx, dy, vehicle.headRadius, 0, Math.PI * 2);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#0F172A';
    ctx.stroke();

    // Goggles visor
    ctx.fillStyle = '#0EA5E9';
    ctx.beginPath();
    ctx.roundRect(dx + 1, dy - 4, 8.5, 5.5, 2);
    ctx.fill();

    // Chassis body per vehicle archetype
    const w = vehicle.chassisWidth;
    const h = vehicle.chassisHeight;

    if (vehicle.id === 'jeep') {
      // Roll cage
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-26, -h * 0.5);
      ctx.lineTo(-14, -h * 0.5 - 20);
      ctx.lineTo(14, -h * 0.5 - 20);
      ctx.lineTo(24, -h * 0.5);
      ctx.stroke();

      // Main 4x4 body
      ctx.fillStyle = vehicle.primaryColor;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-w * 0.5, -h * 0.5, w, h, [8, 10, 4, 4]);
      ctx.fill();
      ctx.stroke();

      // Racing stripe
      ctx.fillStyle = vehicle.accentColor;
      ctx.fillRect(-w * 0.44, -2, w * 0.88, 6);

      // Spare wheel on rear
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.roundRect(-w * 0.5 - 7, -14, 8, 22, 3);
      ctx.fill();

      // Headlight
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(w * 0.5 - 3, -4, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (vehicle.id === 'dirtbike') {
      // Dirtbike swingarm & frame
      ctx.fillStyle = vehicle.primaryColor;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-w * 0.48, -2);
      ctx.lineTo(-16, -12);
      ctx.lineTo(14, -14);
      ctx.lineTo(w * 0.46, -4);
      ctx.lineTo(18, 10);
      ctx.lineTo(-24, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Seat & tank highlight
      ctx.fillStyle = vehicle.secondaryColor;
      ctx.beginPath();
      ctx.roundRect(-18, -15, 22, 6, 3);
      ctx.fill();

      // Front number plate & fender
      ctx.fillStyle = vehicle.accentColor;
      ctx.beginPath();
      ctx.roundRect(14, -16, 12, 9, 2);
      ctx.fill();
    } else if (vehicle.id === 'monster') {
      // Heavy lifted pickup body
      ctx.fillStyle = vehicle.primaryColor;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(-w * 0.5, -4);
      ctx.lineTo(-w * 0.5, -h * 0.55);
      ctx.lineTo(-14, -h * 0.55);
      ctx.lineTo(-4, -h * 0.95);
      ctx.lineTo(22, -h * 0.95);
      ctx.lineTo(30, -h * 0.5);
      ctx.lineTo(w * 0.5, -h * 0.45);
      ctx.lineTo(w * 0.5, h * 0.35);
      ctx.lineTo(-w * 0.5, h * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Window
      ctx.fillStyle = '#BAE6FD';
      ctx.beginPath();
      ctx.moveTo(-2, -h * 0.85);
      ctx.lineTo(19, -h * 0.85);
      ctx.lineTo(25, -h * 0.52);
      ctx.lineTo(-9, -h * 0.52);
      ctx.closePath();
      ctx.fill();

      // Lime accent decal
      ctx.fillStyle = vehicle.accentColor;
      ctx.fillRect(-w * 0.44, -2, w * 0.88, 6);
    } else if (vehicle.id === 'buggy') {
      // Apex Buggy: wedge chassis + rear wing
      ctx.fillStyle = vehicle.secondaryColor;
      ctx.beginPath();
      ctx.moveTo(-w * 0.52, -16);
      ctx.lineTo(-w * 0.36, -22);
      ctx.lineTo(-w * 0.34, -8);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = vehicle.primaryColor;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-w * 0.48, 8);
      ctx.lineTo(-w * 0.42, -10);
      ctx.lineTo(0, -18);
      ctx.lineTo(w * 0.5, -4);
      ctx.lineTo(w * 0.46, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = vehicle.accentColor;
      ctx.fillRect(-26, -4, 58, 5);
    } else if (vehicle.id === 'lamborghini') {
      // Lamborghini: razor-sharp low angular wedge + carbon wing + side intake
      ctx.fillStyle = vehicle.secondaryColor;
      ctx.beginPath();
      ctx.moveTo(-w * 0.54, -15);
      ctx.lineTo(-w * 0.38, -21);
      ctx.lineTo(-w * 0.35, -7);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = vehicle.primaryColor;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-w * 0.49, 9);
      ctx.lineTo(-w * 0.47, -9);
      ctx.lineTo(-16, -15);
      ctx.lineTo(8, -19);
      ctx.lineTo(w * 0.52, -1);
      ctx.lineTo(w * 0.48, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Tinted angular canopy
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.moveTo(-14, -12);
      ctx.lineTo(6, -16);
      ctx.lineTo(24, -7);
      ctx.lineTo(-10, -7);
      ctx.closePath();
      ctx.fill();

      // Side intake & yellow accent
      ctx.fillStyle = vehicle.secondaryColor;
      ctx.beginPath();
      ctx.moveTo(-26, -2);
      ctx.lineTo(-8, -5);
      ctx.lineTo(-10, 4);
      ctx.lineTo(-26, 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = vehicle.accentColor;
      ctx.fillRect(w * 0.38, -2, 8, 3.5);
    } else if (vehicle.id === 'bmw') {
      // BMW: sleek sport coupe with M-stripes and tinted greenhouse
      ctx.fillStyle = vehicle.primaryColor;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-w * 0.48, 9);
      ctx.lineTo(-w * 0.46, -9);
      ctx.lineTo(-22, -12);
      ctx.lineTo(-6, -22);
      ctx.lineTo(18, -22);
      ctx.lineTo(32, -10);
      ctx.lineTo(w * 0.49, -5);
      ctx.lineTo(w * 0.48, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Sport coupe windows
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.moveTo(-18, -10);
      ctx.lineTo(-4, -19);
      ctx.lineTo(16, -19);
      ctx.lineTo(28, -10);
      ctx.closePath();
      ctx.fill();

      // Signature tri-color motorsport stripe
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(-34, -2, 66, 3);
      ctx.fillStyle = '#1E3A8A';
      ctx.fillRect(-34, 1, 66, 3);
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(-34, 4, 66, 3);

      // Headlight
      ctx.fillStyle = '#E0F2FE';
      ctx.fillRect(w * 0.42, -4, 7, 4);
    } else if (vehicle.id === 'bugatti') {
      // Bugatti: curved Chiron C-line two-tone hypercar + rear aero wing
      ctx.fillStyle = vehicle.secondaryColor;
      ctx.beginPath();
      ctx.roundRect(-w * 0.52, -17, 14, 5, 2);
      ctx.fill();

      // Rear dark carbon half
      ctx.fillStyle = vehicle.secondaryColor;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-w * 0.49, 9);
      ctx.lineTo(-w * 0.47, -10);
      ctx.lineTo(-10, -20);
      ctx.lineTo(14, -20);
      ctx.lineTo(32, -10);
      ctx.lineTo(w * 0.5, -2);
      ctx.lineTo(w * 0.48, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Royal blue front aero body
      ctx.fillStyle = vehicle.primaryColor;
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(14, -19);
      ctx.lineTo(32, -10);
      ctx.lineTo(w * 0.5, -2);
      ctx.lineTo(w * 0.48, 8);
      ctx.lineTo(-4, 8);
      ctx.quadraticCurveTo(-14, -5, 0, -18);
      ctx.closePath();
      ctx.fill();

      // Signature C-line trim
      ctx.strokeStyle = vehicle.accentColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(6, -15);
      ctx.quadraticCurveTo(-14, -4, -2, 7);
      ctx.stroke();

      // Canopy glass
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.moveTo(-6, -11);
      ctx.lineTo(12, -17);
      ctx.lineTo(26, -10);
      ctx.closePath();
      ctx.fill();
    } else if (vehicle.id === 'ninjah2r') {
      // Ninja H2R: aggressive carbon sportbike fairing + aero windscreen + twin exhaust
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(-w * 0.54, 1, 20, 5, 2);
      ctx.fill();

      // Main angular superbike body
      ctx.fillStyle = vehicle.secondaryColor;
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-w * 0.48, -6);
      ctx.lineTo(-18, -12);
      ctx.lineTo(8, -16);
      ctx.lineTo(w * 0.48, -6);
      ctx.lineTo(w * 0.4, 8);
      ctx.lineTo(-22, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Kawasaki green fairing accent
      ctx.fillStyle = vehicle.primaryColor;
      ctx.beginPath();
      ctx.moveTo(-12, -10);
      ctx.lineTo(10, -14);
      ctx.lineTo(w * 0.45, -5);
      ctx.lineTo(20, 6);
      ctx.lineTo(-8, 6);
      ctx.closePath();
      ctx.fill();

      // Lime trellis frame & windscreen
      ctx.fillStyle = vehicle.accentColor;
      ctx.fillRect(-16, -8, 22, 3);
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.moveTo(10, -15);
      ctx.lineTo(24, -22);
      ctx.lineTo(31, -9);
      ctx.closePath();
      ctx.fill();
    } else if (vehicle.id === 'turbo') {
      // Turbo: hyper-aero twin-jet prototype + massive rear wing + cyan turbine intakes
      ctx.fillStyle = vehicle.secondaryColor;
      ctx.beginPath();
      ctx.moveTo(-w * 0.54, -18);
      ctx.lineTo(-w * 0.36, -24);
      ctx.lineTo(-w * 0.34, -6);
      ctx.closePath();
      ctx.fill();

      // Sleek crimson hyper-wedge chassis
      ctx.fillStyle = vehicle.primaryColor;
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-w * 0.5, 9);
      ctx.lineTo(-w * 0.48, -10);
      ctx.lineTo(-14, -16);
      ctx.lineTo(14, -18);
      ctx.lineTo(w * 0.52, -1);
      ctx.lineTo(w * 0.48, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Dark jet canopy
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.moveTo(-10, -12);
      ctx.lineTo(10, -16);
      ctx.lineTo(26, -7);
      ctx.lineTo(-6, -7);
      ctx.closePath();
      ctx.fill();

      // Twin cyan turbine duct & speed stripe
      ctx.fillStyle = vehicle.accentColor;
      ctx.fillRect(-34, -1, 68, 3.5);
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(-w * 0.48, 1, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (vehicle.id === 'hyper') {
      // Hyper: violet plasma needle prototype + twin dorsal fins
      ctx.fillStyle = vehicle.secondaryColor;
      ctx.beginPath();
      ctx.moveTo(-w * 0.54, -20);
      ctx.lineTo(-w * 0.34, -26);
      ctx.lineTo(-w * 0.3, -6);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = vehicle.primaryColor;
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-w * 0.5, 9);
      ctx.lineTo(-w * 0.48, -9);
      ctx.lineTo(-10, -15);
      ctx.lineTo(18, -17);
      ctx.lineTo(w * 0.54, 1);
      ctx.lineTo(w * 0.46, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Plasma cyan cockpit & vent line
      ctx.fillStyle = '#090D16';
      ctx.beginPath();
      ctx.moveTo(-8, -11);
      ctx.lineTo(14, -15);
      ctx.lineTo(28, -5);
      ctx.lineTo(-4, -5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = vehicle.accentColor;
      ctx.fillRect(-36, -1, 74, 3.5);
      ctx.beginPath();
      ctx.arc(-w * 0.48, 1, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Ultra Hyper: gold-and-obsidian warp dart + stacked aero wing + twin thruster glow
      ctx.fillStyle = vehicle.secondaryColor;
      ctx.beginPath();
      ctx.moveTo(-w * 0.56, -22);
      ctx.lineTo(-w * 0.34, -28);
      ctx.lineTo(-w * 0.3, -6);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = vehicle.primaryColor;
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-w * 0.5, 9);
      ctx.lineTo(-w * 0.48, -10);
      ctx.lineTo(-8, -16);
      ctx.lineTo(20, -17);
      ctx.lineTo(w * 0.56, 2);
      ctx.lineTo(w * 0.48, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#090D16';
      ctx.beginPath();
      ctx.moveTo(-8, -12);
      ctx.lineTo(16, -15);
      ctx.lineTo(30, -4);
      ctx.lineTo(-4, -4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = vehicle.accentColor;
      ctx.fillRect(-40, -1, 82, 4);
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(-w * 0.49, 1, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Boost flame burst if boostTimer > 0
    if (car.boostTimer > 0) {
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.moveTo(-w * 0.52, 0);
      ctx.lineTo(-w * 0.52 - 18 - Math.random() * 14, -5);
      ctx.lineTo(-w * 0.52 - 18 - Math.random() * 14, 5);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();

    // Draw both rotating wheels in world coordinates
    this.drawWheel(ctx, car.rearWheel.worldX, car.rearWheel.worldY, vehicle.wheelRadius, car.rearWheel.spinAngle, vehicle);
    this.drawWheel(ctx, car.frontWheel.worldX, car.frontWheel.worldY, vehicle.wheelRadius, car.frontWheel.spinAngle, vehicle);

    // Draw high-visibility exposed 3D helical Shock Proofer coilover springs from fender shock towers to wheel hubs
    const isBike = vehicle.id === 'dirtbike' || vehicle.id === 'ninjah2r';
    const shockLvl = vehicle.shockProoferLevel ?? 0;
    const mounts = [
      {
        lx: -halfWB + (isBike ? 10 : 5),
        ly: -vehicle.chassisHeight * (isBike ? 0.26 : 0.28),
        wheel: car.rearWheel,
        isFront: false,
      },
      {
        lx: halfWB - (isBike ? 11 : 7),
        ly: -vehicle.chassisHeight * (isBike ? 0.45 : 0.34),
        wheel: car.frontWheel,
        isFront: true,
      },
    ];

    for (let i = 0; i < 2; i++) {
      const m = mounts[i];
      const mx = car.x + m.lx * cos - m.ly * sin;
      const my = car.y + m.lx * sin + m.ly * cos;
      this.drawCoiloverStrut(
        ctx,
        mx,
        my,
        m.wheel.worldX,
        m.wheel.worldY,
        shockLvl,
        m.isFront,
        vehicle.id === 'monster',
        m.isFront && car.brakeShockTimer > 0
      );
    }
  }

  private drawCoiloverStrut(
    ctx: CanvasRenderingContext2D,
    mx: number,
    my: number,
    wx: number,
    wy: number,
    shockLvl: number,
    isFront: boolean,
    isMonster: boolean,
    brakeAbsorbing = false
  ): void {
    const dx = wx - mx;
    const dy = wy - my;
    const len = Math.max(14, Math.hypot(dx, dy));
    const ang = Math.atan2(dy, dx);

    const coilColor =
      shockLvl >= 5
        ? '#FACC15'
        : shockLvl >= 3
        ? '#22D3EE'
        : shockLvl >= 1
        ? '#38BDF8'
        : '#E2E8F0';
    const coilShadow =
      shockLvl >= 5
        ? '#B45309'
        : shockLvl >= 3
        ? '#0E7490'
        : shockLvl >= 1
        ? '#0369A1'
        : '#475569';
    const reservoirColor = shockLvl >= 3 ? '#0284C7' : '#1E293B';
    const collarColor = shockLvl >= 5 ? '#22D3EE' : '#F59E0B';

    const amp = (isFront ? 5.0 : 4.4) + (isMonster ? 0.9 : 0) + Math.min(1.8, shockLvl * 0.34);
    const coils = (isFront ? 5 : 4) + Math.min(3, Math.floor((shockLvl + 1) / 2));
    const sStart = len * 0.22;
    const sEnd = len * 0.84;
    const pitch = (sEnd - sStart) / coils;
    const wireW = (isFront ? 2.5 : 2.2) + shockLvl * 0.16;

    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(ang);

    // 0. Active hydraulic shock-absorption aura when front proofer damps high-speed braking dive
    if (brakeAbsorbing) {
      ctx.save();
      ctx.globalAlpha = 0.42;
      ctx.strokeStyle = shockLvl >= 5 ? '#FACC15' : '#38BDF8';
      ctx.lineWidth = amp * 2 + 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sStart, 0);
      ctx.lineTo(sEnd, 0);
      ctx.stroke();
      ctx.restore();
    }

    // 1. Back half-turns of 3D helical spring (behind chrome damper rod)
    ctx.lineCap = 'round';
    ctx.strokeStyle = coilShadow;
    ctx.lineWidth = wireW;
    for (let c = 0; c < coils; c++) {
      const x0 = sStart + c * pitch;
      const xMid = x0 + pitch * 0.5;
      ctx.beginPath();
      ctx.moveTo(x0, -amp);
      ctx.quadraticCurveTo(x0 + pitch * 0.25, -amp * 0.15, xMid, amp);
      ctx.stroke();
    }

    // 2. Chrome damper piston shaft with dark contrast border
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = isMonster ? 5.2 : 4.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(len, 0);
    ctx.stroke();

    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = isMonster ? 3.2 : 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(len, 0);
    ctx.stroke();

    // 3. Upper hydraulic reservoir cylinder + piggyback canister on front/upgraded shocks
    if (isFront || shockLvl >= 1) {
      ctx.fillStyle = reservoirColor;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(2, -9.2, Math.max(7, len * 0.24), 4.4, 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(0, -4.2, len * 0.34, 8.4, 2.2);
    ctx.fill();
    ctx.stroke();

    // Upper shock-tower clevis bracket & mounting pin
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-3.5, -5.2, 7, 10.4, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.arc(0, 0, 1.7, 0, Math.PI * 2);
    ctx.fill();

    // 4. Front half-turns of 3D helical spring + metallic specular sheen (over chrome shaft)
    for (let c = 0; c < coils; c++) {
      const xMid = sStart + (c + 0.5) * pitch;
      const x1 = sStart + (c + 1) * pitch;

      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = wireW + 1.4;
      ctx.beginPath();
      ctx.moveTo(xMid, amp);
      ctx.quadraticCurveTo(xMid + pitch * 0.25, amp * 0.15, x1, -amp);
      ctx.stroke();

      ctx.strokeStyle = coilColor;
      ctx.lineWidth = wireW;
      ctx.beginPath();
      ctx.moveTo(xMid, amp);
      ctx.quadraticCurveTo(xMid + pitch * 0.25, amp * 0.15, x1, -amp);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255,255,255,0.72)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(xMid - 0.3, amp - 0.5);
      ctx.quadraticCurveTo(xMid + pitch * 0.25 - 0.3, amp * 0.15 - 0.5, x1 - 0.3, -amp - 0.5);
      ctx.stroke();
    }

    // 5. Anodized preload adjuster collar & lower spring perch
    ctx.fillStyle = collarColor;
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(sStart - 2.6, -(amp + 1.2), 3.4, (amp + 1.2) * 2, 1.2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(sEnd - 0.8, -(amp + 0.6), 3.0, (amp + 0.6) * 2, 1.2);
    ctx.fill();
    ctx.stroke();

    // 6. Machined lower axle clevis bolt on wheel hub center
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(len, 0, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = collarColor;
    ctx.beginPath();
    ctx.arc(len, 0, 1.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawWheel(
    ctx: CanvasRenderingContext2D,
    wx: number,
    wy: number,
    radius: number,
    spin: number,
    vehicle: VehicleConfig
  ): void {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(spin);

    // Tire outer circle
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fillStyle = '#0F172A';
    ctx.fill();

    // Knobby tread notches
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (radius - 3), Math.sin(a) * (radius - 3));
      ctx.lineTo(Math.cos(a) * (radius + 1), Math.sin(a) * (radius + 1));
      ctx.stroke();
    }

    // Rim
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.55, 0, Math.PI * 2);
    ctx.fillStyle = '#CBD5E1';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#475569';
    ctx.stroke();

    // Spokes
    ctx.strokeStyle = vehicle.accentColor;
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * (radius * 0.52), Math.sin(a) * (radius * 0.52));
      ctx.stroke();
    }

    // Center hub cap
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.18, 0, Math.PI * 2);
    ctx.fillStyle = '#0F172A';
    ctx.fill();

    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < FLOAT_POOL_SIZE; i++) {
      const f = this.floats[i];
      if (!f.active) continue;
      const alpha = Math.max(0, 1 - f.life / f.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '800 20px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#0F172A';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }
  }
}
