import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GarageModal } from './components/GarageModal';
import { LeaderboardModal } from './components/LeaderboardModal';
import { PendingCheckout, ShopModal } from './components/ShopModal';
import { GameOverModal, PauseModal, ResetConfirmModal } from './components/StatusModal';
import { TitleOverlay } from './components/TitleOverlay';
import { GameAudio } from './game/audio';
import {
  clearParkourLeaderboard,
  getNextTargetToBeat,
  recordLeaderboardRun,
} from './game/leaderboard';
import { PARKOURS } from './game/parkours';
import { createInitialCarState, getHeightFromRoadM, stepVehiclePhysics } from './game/physics';
import { GameRenderer } from './game/renderer';
import {
  creditVerifiedDiamondPack,
  exchangeDiamondsForDollars,
  findCountryRegion,
  findDiamondPack,
  findPaymentApp,
  getLocalizedPackPrice,
  PaymentAppId,
} from './game/shop';
import { loadSaveData, persistSaveData, purchaseParkour, purchaseVehicle, resetSaveData } from './game/storage';
import { createRoadSampler, RoadSampler } from './game/terrain';
import {
  CarState,
  GameStatus,
  HudSnapshot,
  InputState,
  ParkourId,
  RunSummary,
  SaveData,
  UpgradeLevels,
  VehicleConfig,
  VehicleId,
} from './game/types';
import { getEffectiveVehicle, getUpgradeCost, KMH_PER_PX, MAX_UPGRADE_LEVEL, VEHICLES } from './game/vehicles';

function getInitialAutoStart(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('autostart') === '1';
}

export default function App() {
  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());
  const [status, setStatus] = useState<GameStatus>(() =>
    getInitialAutoStart() ? 'playing' : 'title'
  );
  const [garageOpen, setGarageOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [leaderboardParkourId, setLeaderboardParkourId] = useState<ParkourId>(saveData.selectedParkour);
  const [selectedCountry, setSelectedCountry] = useState<string>('GLOBAL');
  const [selectedApp, setSelectedApp] = useState<PaymentAppId>('auto');
  const [stripeConfigured, setStripeConfigured] = useState<boolean | null>(null);
  const [checkoutLoadingPackId, setCheckoutLoadingPackId] = useState<string | null>(null);
  const [verifyingPayment, setVerifyingPayment] = useState(false);
  const [pendingCheckout, setPendingCheckout] = useState<PendingCheckout | null>(null);
  const [shopFeedback, setShopFeedback] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const [shopNotice, setShopNotice] = useState<string | null>(null);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [pedalUi, setPedalUi] = useState<{
    gas: boolean;
    brake: boolean;
    backFlip: boolean;
    frontFlip: boolean;
  }>({
    gas: false,
    brake: false,
    backFlip: false,
    frontFlip: false,
  });
  const [hud, setHud] = useState<HudSnapshot>(() => {
    const initTarget = getNextTargetToBeat(
      saveData.leaderboard?.[saveData.selectedParkour] || [],
      0
    );
    return {
      distanceM: 0,
      bestDistanceM: saveData.bestDistances[saveData.selectedParkour] || 0,
      nextTargetM: initTarget?.targetDistanceM ?? null,
      nextTargetRank: initTarget?.targetRank ?? null,
      heightFromRoadM: 0,
      coins: 0,
      fuelPct: 100,
      speedKmh: 0,
      maxSpeedKmh: VEHICLES[saveData.selectedVehicle].maxSpeedKmh,
      rpm: 0,
      flips: 0,
      zoneName: 'Start Gate',
      boostReady: false,
      lowFuel: false,
    };
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<GameRenderer>(new GameRenderer());
  const audioRef = useRef<GameAudio>(new GameAudio());

  const statusRef = useRef<GameStatus>(status);
  const saveRef = useRef<SaveData>(saveData);
  const garageOpenRef = useRef<boolean>(garageOpen);
  const shopOpenRef = useRef<boolean>(shopOpen);
  const leaderboardOpenRef = useRef<boolean>(leaderboardOpen);
  const resetModalOpenRef = useRef<boolean>(resetModalOpen);

  // Simulation mutable state stored in refs outside React render cycle
  const roadRef = useRef<RoadSampler>(createRoadSampler(saveData.selectedParkour));
  const vehicleRef = useRef<VehicleConfig>(
    getEffectiveVehicle(
      VEHICLES[saveData.selectedVehicle],
      saveData.upgrades[saveData.selectedVehicle]
    )
  );
  const carRef = useRef<CarState>(createInitialCarState(vehicleRef.current, roadRef.current));

  const keyInputRef = useRef<InputState>({ gas: false, brake: false, backFlip: false, frontFlip: false });
  const touchInputRef = useRef<InputState>({ gas: false, brake: false, backFlip: false, frontFlip: false });

  const hitstopRef = useRef<number>(0);
  const crashBeatRef = useRef<number>(-1);
  const noticeTimerRef = useRef<number | null>(null);

  const showShopNotice = useCallback((msg: string) => {
    setShopNotice(msg);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setShopNotice(null);
      noticeTimerRef.current = null;
    }, 2800);
  }, []);

  useEffect(() => {
    statusRef.current = status;
    document.body.dataset.state = status;
  }, [status]);

  useEffect(() => {
    saveRef.current = saveData;
    audioRef.current.setMuted(saveData.muted);
    persistSaveData(saveData);
  }, [saveData]);

  useEffect(() => {
    garageOpenRef.current = garageOpen;
  }, [garageOpen]);

  useEffect(() => {
    shopOpenRef.current = shopOpen;
  }, [shopOpen]);

  useEffect(() => {
    leaderboardOpenRef.current = leaderboardOpen;
  }, [leaderboardOpen]);

  useEffect(() => {
    resetModalOpenRef.current = resetModalOpen;
  }, [resetModalOpen]);

  const clearInputs = useCallback(() => {
    keyInputRef.current.gas = false;
    keyInputRef.current.brake = false;
    keyInputRef.current.backFlip = false;
    keyInputRef.current.frontFlip = false;
    touchInputRef.current.gas = false;
    touchInputRef.current.brake = false;
    touchInputRef.current.backFlip = false;
    touchInputRef.current.frontFlip = false;
    setPedalUi({ gas: false, brake: false, backFlip: false, frontFlip: false });
  }, []);

  const resetWorld = useCallback((vId: VehicleId, pId: ParkourId, upgrades: UpgradeLevels) => {
    const road = createRoadSampler(pId);
    const effVehicle = getEffectiveVehicle(VEHICLES[vId], upgrades);
    const car = createInitialCarState(effVehicle, road);
    roadRef.current = road;
    vehicleRef.current = effVehicle;
    carRef.current = car;
    hitstopRef.current = 0;
    crashBeatRef.current = -1;
    rendererRef.current.resetCamera(car);
    const nextTarget = getNextTargetToBeat(
      saveRef.current.leaderboard?.[pId] || [],
      0
    );
    setHud({
      distanceM: 0,
      bestDistanceM: saveRef.current.bestDistances[pId] || 0,
      nextTargetM: nextTarget?.targetDistanceM ?? null,
      nextTargetRank: nextTarget?.targetRank ?? null,
      heightFromRoadM: getHeightFromRoadM(car, effVehicle, road),
      coins: 0,
      fuelPct: 100,
      speedKmh: 0,
      maxSpeedKmh: effVehicle.maxSpeedKmh,
      rpm: 0,
      flips: 0,
      zoneName: 'Start Gate',
      boostReady: false,
      lowFuel: false,
    });
  }, []);

  const startRun = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    clearInputs();
    const curSave = saveRef.current;
    resetWorld(
      curSave.selectedVehicle,
      curSave.selectedParkour,
      curSave.upgrades[curSave.selectedVehicle]
    );
    setRunSummary(null);
    setGarageOpen(false);
    setShopOpen(false);
    setLeaderboardOpen(false);
    statusRef.current = 'playing';
    document.body.dataset.state = 'playing';
    setStatus('playing');
    audioRef.current.startEngine();
    canvasRef.current?.focus();
  }, [clearInputs, resetWorld]);

  const pauseRun = useCallback(() => {
    if (statusRef.current !== 'playing') return;
    clearInputs();
    audioRef.current.stopEngine();
    statusRef.current = 'paused';
    document.body.dataset.state = 'paused';
    setStatus('paused');
  }, [clearInputs]);

  const resumeRun = useCallback(() => {
    if (statusRef.current !== 'paused') return;
    clearInputs();
    statusRef.current = 'playing';
    document.body.dataset.state = 'playing';
    setStatus('playing');
    audioRef.current.startEngine();
    canvasRef.current?.focus();
  }, [clearInputs]);

  const returnToTitle = useCallback(() => {
    clearInputs();
    audioRef.current.stopEngine();
    const curSave = saveRef.current;
    resetWorld(
      curSave.selectedVehicle,
      curSave.selectedParkour,
      curSave.upgrades[curSave.selectedVehicle]
    );
    setRunSummary(null);
    statusRef.current = 'title';
    document.body.dataset.state = 'title';
    setStatus('title');
  }, [clearInputs, resetWorld]);

  const handleConfirmResetGame = useCallback(() => {
    clearInputs();
    audioRef.current.stopEngine();
    const fresh = resetSaveData();
    saveRef.current = fresh;
    setSaveData(fresh);
    setPendingCheckout(null);
    setShopFeedback(null);
    setRunSummary(null);
    setGarageOpen(false);
    setShopOpen(false);
    setLeaderboardOpen(false);
    setResetModalOpen(false);
    resetWorld(fresh.selectedVehicle, fresh.selectedParkour, fresh.upgrades[fresh.selectedVehicle]);
    statusRef.current = 'title';
    document.body.dataset.state = 'title';
    setStatus('title');
    showShopNotice('Game reset to fresh start');
  }, [clearInputs, resetWorld, showShopNotice]);

  const handleSelectVehicle = useCallback(
    (vId: VehicleId) => {
      const cur = saveRef.current;
      const wasUnlocked = cur.unlockedVehicles.includes(vId) || VEHICLES[vId].price === 0;
      const { nextSave, unlocked } = purchaseVehicle(cur, vId);
      if (!unlocked) {
        const v = VEHICLES[vId];
        showShopNotice(`Need $${v.price.toLocaleString()} coins to unlock ${v.name}`);
        return;
      }
      if (!wasUnlocked) {
        audioRef.current.playCoin(100);
        showShopNotice(`Unlocked ${VEHICLES[vId].name}!`);
      }
      saveRef.current = nextSave;
      setSaveData(nextSave);
      if (statusRef.current === 'title') {
        resetWorld(vId, nextSave.selectedParkour, nextSave.upgrades[vId]);
      }
    },
    [resetWorld, showShopNotice]
  );

  const handleSelectParkour = useCallback(
    (pId: ParkourId) => {
      const cur = saveRef.current;
      const wasUnlocked = cur.unlockedParkours.includes(pId) || PARKOURS[pId].price === 0;
      const { nextSave, unlocked } = purchaseParkour(cur, pId);
      if (!unlocked) {
        const p = PARKOURS[pId];
        showShopNotice(`Need $${p.price.toLocaleString()} coins to unlock ${p.name}`);
        return;
      }
      if (!wasUnlocked) {
        audioRef.current.playCoin(100);
        showShopNotice(`Unlocked ${PARKOURS[pId].name}!`);
      }
      saveRef.current = nextSave;
      setSaveData(nextSave);
      if (statusRef.current === 'title') {
        resetWorld(nextSave.selectedVehicle, pId, nextSave.upgrades[nextSave.selectedVehicle]);
      }
    },
    [resetWorld, showShopNotice]
  );

  const handleClearMapLeaderboard = useCallback(
    (pId: ParkourId) => {
      const next = clearParkourLeaderboard(saveRef.current, pId);
      saveRef.current = next;
      setSaveData(next);
      showShopNotice(`Cleared ${PARKOURS[pId].name} leaderboard`);
    },
    [showShopNotice]
  );

  const handleUpgrade = useCallback(
    (vId: VehicleId, part: keyof UpgradeLevels) => {
      setSaveData((prev) => {
        const curLvl = prev.upgrades[vId][part] ?? 0;
        if (curLvl >= MAX_UPGRADE_LEVEL) return prev;
        const cost = getUpgradeCost(curLvl);
        if (prev.totalCoins < cost) return prev;
        const nextUpgrades = {
          ...prev.upgrades,
          [vId]: {
            ...prev.upgrades[vId],
            [part]: curLvl + 1,
          },
        };
        const next = {
          ...prev,
          totalCoins: prev.totalCoins - cost,
          upgrades: nextUpgrades,
        };
        if (statusRef.current === 'title' && prev.selectedVehicle === vId) {
          resetWorld(vId, prev.selectedParkour, nextUpgrades[vId]);
        }
        return next;
      });
    },
    [resetWorld]
  );

  const handleVerifyStripeSession = useCallback(
    async (sessionId: string) => {
      setVerifyingPayment(true);
      try {
        const resp = await fetch('/api/shop/verify-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId }),
        });
        const data = (await resp.json()) as {
          ok?: boolean;
          packId?: string;
          diamonds?: number;
          error?: string;
        };
        if (!resp.ok || !data.ok || !data.packId) {
          const errText = data.error || 'Payment has not completed yet.';
          setShopFeedback({ kind: 'error', text: errText });
          showShopNotice(errText);
          return;
        }

        const { nextSave, credited, pack } = creditVerifiedDiamondPack(
          saveRef.current,
          data.packId
        );
        if (!credited || !pack) return;
        saveRef.current = nextSave;
        setSaveData(nextSave);
        setPendingCheckout(null);
        audioRef.current.playCoin(100);
        const successMsg = `Payment verified! +${pack.diamonds.toLocaleString()} Diamonds credited.`;
        setShopFeedback({ kind: 'success', text: successMsg });
        showShopNotice(successMsg);
      } catch {
        setShopFeedback({
          kind: 'error',
          text: 'Could not reach the payment server to verify your Stripe session.',
        });
      } finally {
        setVerifyingPayment(false);
      }
    },
    [showShopNotice]
  );

  const handleShopCountryChange = useCallback(
    (countryCode: string) => {
      const region = findCountryRegion(countryCode);
      setSelectedCountry(region.code);
      setSelectedApp((prevApp) => (region.apps.includes(prevApp) ? prevApp : 'auto'));
      setShopFeedback(null);
    },
    []
  );

  const handleStartStripeCheckout = useCallback(
    async (packId: string, countryCode: string, paymentApp: PaymentAppId) => {
      const pack = findDiamondPack(packId);
      if (!pack) return;
      const region = findCountryRegion(countryCode);
      const appOption = findPaymentApp(paymentApp, region);
      const localized = getLocalizedPackPrice(pack, region);

      setShopFeedback(null);
      setCheckoutLoadingPackId(packId);
      try {
        const resp = await fetch('/api/shop/checkout-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ packId, countryCode: region.code, paymentApp: appOption.id }),
        });
        const data = (await resp.json()) as {
          url?: string;
          sessionId?: string;
          displayPrice?: string;
          paymentApp?: string;
          error?: string;
          stripeConfigured?: boolean;
        };
        if (typeof data.stripeConfigured === 'boolean') {
          setStripeConfigured(data.stripeConfigured);
        }
        if (!resp.ok || !data.url || !data.sessionId) {
          setShopFeedback({
            kind: 'error',
            text: data.error || 'Unable to start real-money Stripe Checkout.',
          });
          return;
        }

        if (!data.url.startsWith('https://checkout.stripe.com/')) {
          setShopFeedback({ kind: 'error', text: 'Invalid checkout URL returned by server.' });
          return;
        }

        const checkoutInfo: PendingCheckout = {
          packId: pack.id,
          label: pack.label,
          displayPrice: data.displayPrice || localized.displayPrice,
          paymentApp: data.paymentApp || appOption.label,
          url: data.url,
          sessionId: data.sessionId,
        };
        setPendingCheckout(checkoutInfo);

        // Navigate directly when standalone; inside an iframe use explicit Stripe link + Verify button
        if (window.self === window.top) {
          window.location.assign(data.url);
        }
      } catch {
        setShopFeedback({
          kind: 'error',
          text: 'Network error starting Stripe Checkout. Please try again.',
        });
      } finally {
        setCheckoutLoadingPackId(null);
      }
    },
    []
  );

  const handleBuyGameDollars = useCallback((packId: string) => {
    const { nextSave, bought, pack } = exchangeDiamondsForDollars(saveRef.current, packId);
    if (!bought || !pack) {
      setShopFeedback({ kind: 'error', text: 'Not enough Diamonds for this pack.' });
      return;
    }
    saveRef.current = nextSave;
    setSaveData(nextSave);
    audioRef.current.playCoin(100);
    setShopFeedback({
      kind: 'success',
      text: `Converted ${pack.diamondCost.toLocaleString()} Diamonds into $${pack.gameDollars.toLocaleString()} Game Dollars!`,
    });
  }, []);

  const toggleMute = useCallback(() => {
    setSaveData((prev) => {
      const muted = !prev.muted;
      audioRef.current.setMuted(muted);
      if (!muted && statusRef.current === 'playing') {
        audioRef.current.startEngine();
      }
      return { ...prev, muted };
    });
  }, []);

  const syncPedalUi = useCallback(() => {
    const gas = keyInputRef.current.gas || touchInputRef.current.gas;
    const brake = keyInputRef.current.brake || touchInputRef.current.brake;
    const backFlip = keyInputRef.current.backFlip || touchInputRef.current.backFlip;
    const frontFlip = keyInputRef.current.frontFlip || touchInputRef.current.frontFlip;
    setPedalUi((prev) =>
      prev.gas === gas &&
      prev.brake === brake &&
      prev.backFlip === backFlip &&
      prev.frontFlip === frontFlip
        ? prev
        : { gas, brake, backFlip, frontFlip }
    );
  }, []);

  const handleTouchGas = useCallback(
    (held: boolean) => {
      touchInputRef.current.gas = held;
      syncPedalUi();
    },
    [syncPedalUi]
  );

  const handleTouchBrake = useCallback(
    (held: boolean) => {
      touchInputRef.current.brake = held;
      syncPedalUi();
    },
    [syncPedalUi]
  );

  const handleTouchBackFlip = useCallback(
    (held: boolean) => {
      touchInputRef.current.backFlip = held;
      syncPedalUi();
    },
    [syncPedalUi]
  );

  const handleTouchFrontFlip = useCallback(
    (held: boolean) => {
      touchInputRef.current.frontFlip = held;
      syncPedalUi();
    },
    [syncPedalUi]
  );

  // Sync body state attribute on mount + check Stripe payment status/return URL
  useEffect(() => {
    document.body.dataset.state = status;

    fetch('/api/shop/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { stripeConfigured?: boolean } | null) => {
        if (d && typeof d.stripeConfigured === 'boolean') {
          setStripeConfigured(d.stripeConfigured);
        }
      })
      .catch(() => {
        setStripeConfigured(false);
      });

    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get('stripe_session_id');
    const canceled = params.get('stripe_canceled');
    if (sessionId) {
      params.delete('stripe_session_id');
      const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
      window.history.replaceState({}, '', nextUrl);
      setShopOpen(true);
      void handleVerifyStripeSession(sessionId);
    } else if (canceled === '1') {
      params.delete('stripe_canceled');
      const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
      window.history.replaceState({}, '', nextUrl);
      setShopOpen(true);
      setShopFeedback({
        kind: 'error',
        text: 'Stripe Checkout was canceled — no real payment was charged.',
      });
    }

    return () => {
      audioRef.current.stopEngine();
    };
    // Mount once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keyboard Listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;

      if (statusRef.current === 'title') {
        if (
          (code === 'Enter' || code === 'Space') &&
          !garageOpenRef.current &&
          !shopOpenRef.current &&
          !leaderboardOpenRef.current &&
          !resetModalOpenRef.current
        ) {
          e.preventDefault();
          startRun();
        } else if (code === 'Escape' && resetModalOpenRef.current) {
          e.preventDefault();
          setResetModalOpen(false);
        } else if (code === 'Escape' && garageOpenRef.current) {
          e.preventDefault();
          setGarageOpen(false);
        } else if (code === 'Escape' && shopOpenRef.current) {
          e.preventDefault();
          setShopOpen(false);
        } else if (code === 'Escape' && leaderboardOpenRef.current) {
          e.preventDefault();
          setLeaderboardOpen(false);
        } else if (code === 'KeyM') {
          toggleMute();
        }
        return;
      }

      if (statusRef.current === 'gameover') {
        if (code === 'Enter' || code === 'Space' || code === 'KeyR') {
          e.preventDefault();
          startRun();
        }
        return;
      }

      if (code === 'Escape' || code === 'KeyP') {
        e.preventDefault();
        if (resetModalOpenRef.current) {
          setResetModalOpen(false);
        } else if (statusRef.current === 'playing') {
          pauseRun();
        } else if (statusRef.current === 'paused') {
          resumeRun();
        }
        return;
      }

      if (code === 'KeyR' && statusRef.current === 'playing') {
        e.preventDefault();
        startRun();
        return;
      }

      if (code === 'KeyM') {
        toggleMute();
        return;
      }

      if (statusRef.current !== 'playing') return;

      if (!saveRef.current.muted) {
        audioRef.current.startEngine();
      }

      if (code === 'ArrowRight' || code === 'KeyD') {
        keyInputRef.current.gas = true;
        syncPedalUi();
      } else if (code === 'ArrowLeft' || code === 'KeyA') {
        keyInputRef.current.brake = true;
        syncPedalUi();
      } else if (code === 'KeyW' || code === 'ArrowUp' || code === 'KeyQ') {
        e.preventDefault();
        keyInputRef.current.backFlip = true;
        syncPedalUi();
      } else if (code === 'KeyS' || code === 'ArrowDown' || code === 'KeyE') {
        e.preventDefault();
        keyInputRef.current.frontFlip = true;
        syncPedalUi();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === 'ArrowRight' || code === 'KeyD') {
        keyInputRef.current.gas = false;
        syncPedalUi();
      } else if (code === 'ArrowLeft' || code === 'KeyA') {
        keyInputRef.current.brake = false;
        syncPedalUi();
      } else if (code === 'KeyW' || code === 'ArrowUp' || code === 'KeyQ') {
        keyInputRef.current.backFlip = false;
        syncPedalUi();
      } else if (code === 'KeyS' || code === 'ArrowDown' || code === 'KeyE') {
        keyInputRef.current.frontFlip = false;
        syncPedalUi();
      }
    };

    const onBlur = () => {
      clearInputs();
    };

    const onVisibility = () => {
      if (document.hidden) clearInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [clearInputs, pauseRun, resumeRun, startRun, syncPedalUi, toggleMute]);

  // Isolated 60fps Canvas Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let hudTimer = 0;
    let dpr = Math.min(2, window.devicePixelRatio || 1);
    let viewW = window.innerWidth;
    let viewH = window.innerHeight;

    let needsStaticDraw = true;
    const handleResize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      viewW = window.innerWidth;
      viewH = window.innerHeight;
      canvas.width = Math.floor(viewW * dpr);
      canvas.height = Math.floor(viewH * dpr);
      needsStaticDraw = true;
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    const finalizeRun = (car: CarState) => {
      const curSave = saveRef.current;
      const pId = curSave.selectedParkour;
      const vId = curSave.selectedVehicle;

      const recorded = recordLeaderboardRun(
        {
          ...curSave,
          totalCoins: curSave.totalCoins + car.coinsEarned,
        },
        {
          parkourId: pId,
          vehicleId: vId,
          distanceM: car.maxDistanceM,
          flipsCount: car.flipsCount,
        }
      );

      saveRef.current = recorded.nextSave;
      setSaveData(recorded.nextSave);

      setRunSummary({
        distanceM: car.maxDistanceM,
        bestDistanceM: recorded.nextSave.bestDistances[pId] || 0,
        isNewBest: recorded.isNewBest,
        leaderboardRank: recorded.rank,
        leaderboardEntryId: recorded.entryId,
        coinsEarned: car.coinsEarned,
        flipsCount: car.flipsCount,
        reason: car.crashReason || 'crash',
        vehicleId: vId,
        parkourId: pId,
      });

      audioRef.current.stopEngine();
      statusRef.current = 'gameover';
      document.body.dataset.state = 'gameover';
      setStatus('gameover');
    };

    let lastRenderedKey = '';

    const tick = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      const curStatus = statusRef.current;
      const curParkour = PARKOURS[saveRef.current.selectedParkour];
      const car = carRef.current;
      const vehicle = vehicleRef.current;
      const road = roadRef.current;

      const isStaticModal =
        curStatus === 'paused' ||
        curStatus === 'gameover' ||
        garageOpenRef.current ||
        shopOpenRef.current ||
        leaderboardOpenRef.current ||
        resetModalOpenRef.current;
      const stateKey = `${curStatus}-${saveRef.current.selectedVehicle}-${saveRef.current.selectedParkour}-${garageOpenRef.current}-${shopOpenRef.current}-${leaderboardOpenRef.current}-${resetModalOpenRef.current}`;
      if (stateKey !== lastRenderedKey) {
        lastRenderedKey = stateKey;
        needsStaticDraw = true;
      }

      if (
        curStatus === 'title' &&
        !garageOpenRef.current &&
        !shopOpenRef.current &&
        !leaderboardOpenRef.current &&
        !resetModalOpenRef.current
      ) {
        // Gentle idle showcase animation on start gate
        stepVehiclePhysics(
          car,
          { gas: false, brake: false, backFlip: false, frontFlip: false },
          vehicle,
          curParkour,
          road,
          dt
        );
        car.fuel = car.maxFuel;
        car.crashed = false;
        car.crashReason = null;
        rendererRef.current.updateEffects(dt, car, curParkour, false);
        needsStaticDraw = true;
      } else if (curStatus === 'playing') {
        needsStaticDraw = true;
        // Handle crash beat countdown (0.48s after crash before showing Game Over modal)
        if (crashBeatRef.current >= 0) {
          crashBeatRef.current -= dt;
          rendererRef.current.updateEffects(dt, car, curParkour, false);
          if (crashBeatRef.current <= 0) {
            crashBeatRef.current = -1;
            finalizeRun(car);
          }
        } else if (hitstopRef.current > 0) {
          // Sim freeze during brief hitstop while effects & shake tick
          hitstopRef.current = Math.max(0, hitstopRef.current - dt);
          rendererRef.current.updateEffects(dt, car, curParkour, true);
        } else {
          const input: InputState = {
            gas: keyInputRef.current.gas || touchInputRef.current.gas,
            brake: keyInputRef.current.brake || touchInputRef.current.brake,
            backFlip: keyInputRef.current.backFlip || touchInputRef.current.backFlip,
            frontFlip: keyInputRef.current.frontFlip || touchInputRef.current.frontFlip,
          };

          const fuelDt = document.hidden ? dt : Math.min(Math.max(rawDt, 0.001), 3.0);
          const { events, impactIntensity } = stepVehiclePhysics(
            car,
            input,
            vehicle,
            curParkour,
            road,
            dt,
            fuelDt
          );

          if (impactIntensity > 0.25) {
            rendererRef.current.addTrauma(impactIntensity * 0.45);
            audioRef.current.playBump(impactIntensity);
          }

          for (let i = 0; i < events.length; i++) {
            const ev = events[i];
            if (ev.type === 'coin') {
              audioRef.current.playCoin(ev.bonusCoins);
              rendererRef.current.spawnParticles(ev.x, ev.y, 7, '#FACC15', 45, 130, -90, 3.5);
              rendererRef.current.spawnFloatingText(ev.x, ev.y, ev.label, '#FDE047');
            } else if (ev.type === 'fuel') {
              audioRef.current.playFuel();
              rendererRef.current.spawnParticles(ev.x, ev.y, 12, '#EF4444', 50, 150, -100, 4.5);
              rendererRef.current.spawnFloatingText(ev.x, ev.y, ev.label, '#4ADE80');
            } else if (ev.type === 'backflip' || ev.type === 'frontflip') {
              audioRef.current.playFlip();
              rendererRef.current.addTrauma(0.25);
              rendererRef.current.spawnParticles(car.x, car.y, 16, '#38BDF8', 70, 210, -120, 4.5);
              rendererRef.current.spawnFloatingText(ev.x, ev.y, ev.label, '#38BDF8');
            } else if (ev.type === 'bigair') {
              audioRef.current.playFlip();
              rendererRef.current.spawnFloatingText(ev.x, ev.y, ev.label, '#FBBF24');
            }
          }

          if (car.crashed) {
            if (car.crashReason === 'crash') {
              hitstopRef.current = 0.055;
              crashBeatRef.current = 0.48;
              rendererRef.current.addTrauma(0.85);
              rendererRef.current.spawnParticles(car.x, car.y - 10, 24, '#F97316', 90, 260, -140, 5);
              audioRef.current.playCrash();
            } else {
              // Out of fuel
              crashBeatRef.current = 0.35;
              audioRef.current.stopEngine();
            }
          } else {
            audioRef.current.updateEngine(car.rpm, input.gas || input.brake);
          }

          rendererRef.current.updateEffects(dt, car, curParkour, true);

          hudTimer += dt;
          if (hudTimer >= 0.065 || car.crashed) {
            hudTimer = 0;
            const speedPx = Math.hypot(car.vx, car.vy);
            const speedKmh = Math.min(
              vehicle.maxSpeedKmh,
              Math.round(speedPx * KMH_PER_PX)
            );
            const fuelPct = (car.fuel / car.maxFuel) * 100;
            const roadHere = road.sample(car.x);
            const nextTarget = getNextTargetToBeat(
              saveRef.current.leaderboard?.[curParkour.id] || [],
              car.maxDistanceM
            );
            setHud({
              distanceM: car.maxDistanceM,
              bestDistanceM: Math.max(
                saveRef.current.bestDistances[curParkour.id] || 0,
                car.maxDistanceM
              ),
              nextTargetM: nextTarget?.targetDistanceM ?? null,
              nextTargetRank: nextTarget?.targetRank ?? null,
              heightFromRoadM: getHeightFromRoadM(car, vehicle, road),
              coins: car.coinsEarned,
              fuelPct,
              speedKmh,
              maxSpeedKmh: vehicle.maxSpeedKmh,
              rpm: car.rpm,
              flips: car.flipsCount,
              zoneName: roadHere.zoneName,
              boostReady: car.boostTimer > 0,
              lowFuel: fuelPct <= 24,
            });
          }
        }
      }

      if (!isStaticModal || needsStaticDraw) {
        needsStaticDraw = false;
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        rendererRef.current.render(
          ctx,
          viewW,
          viewH,
          car,
          vehicle,
          curParkour,
          road,
          curStatus === 'title'
        );
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return (
    <main className="relative w-full h-full overflow-hidden bg-slate-950">
      {/* Isolated Canvas Mount */}
      <div className="fixed inset-0 z-0">
        <canvas
          ref={canvasRef}
          data-testid="game-canvas"
          tabIndex={0}
          className="block w-full h-full outline-none"
        />
      </div>

      {/* Title Screen Overlay */}
      {status === 'title' && (
        <TitleOverlay
          saveData={saveData}
          shopNotice={shopNotice}
          onSelectVehicle={handleSelectVehicle}
          onSelectParkour={handleSelectParkour}
          onStart={startRun}
          onOpenGarage={() => setGarageOpen(true)}
          onOpenShop={() => {
            setShopFeedback(null);
            setShopOpen(true);
          }}
          onOpenLeaderboard={(parkourId) => {
            setLeaderboardParkourId(parkourId || saveRef.current.selectedParkour);
            setLeaderboardOpen(true);
          }}
          onOpenReset={() => setResetModalOpen(true)}
          onToggleMute={toggleMute}
        />
      )}

      {/* Active Gameplay HUD */}
      {(status === 'playing' || status === 'paused') && (
        <GameHud
          hud={hud}
          muted={saveData.muted}
          gasHeld={pedalUi.gas}
          brakeHeld={pedalUi.brake}
          backFlipHeld={pedalUi.backFlip}
          frontFlipHeld={pedalUi.frontFlip}
          onToggleMute={toggleMute}
          onPause={pauseRun}
          onRestart={startRun}
          onGasChange={handleTouchGas}
          onBrakeChange={handleTouchBrake}
          onBackFlipChange={handleTouchBackFlip}
          onFrontFlipChange={handleTouchFrontFlip}
        />
      )}

      {/* Garage Upgrades Modal */}
      {garageOpen && (
        <GarageModal
          saveData={saveData}
          onUpgrade={handleUpgrade}
          onClose={() => setGarageOpen(false)}
        />
      )}

      {/* Diamonds & Game Dollars Shop Modal */}
      {shopOpen && (
        <ShopModal
          saveData={saveData}
          selectedCountry={selectedCountry}
          selectedApp={selectedApp}
          stripeConfigured={stripeConfigured}
          checkoutLoadingPackId={checkoutLoadingPackId}
          verifyingPayment={verifyingPayment}
          pendingCheckout={pendingCheckout}
          shopFeedback={shopFeedback}
          onCountryChange={handleShopCountryChange}
          onAppChange={setSelectedApp}
          onStartCheckout={handleStartStripeCheckout}
          onVerifySession={handleVerifyStripeSession}
          onBuyGameDollars={handleBuyGameDollars}
          onClose={() => setShopOpen(false)}
        />
      )}

      {/* Course Leaderboard Modal */}
      {leaderboardOpen && (
        <LeaderboardModal
          saveData={saveData}
          initialParkourId={leaderboardParkourId}
          onSelectParkour={handleSelectParkour}
          onClearMap={handleClearMapLeaderboard}
          onClose={() => setLeaderboardOpen(false)}
        />
      )}

      {/* Pause Modal */}
      {status === 'paused' && (
        <PauseModal
          onResume={resumeRun}
          onRestart={startRun}
          onTitle={returnToTitle}
          onResetGame={() => setResetModalOpen(true)}
        />
      )}

      {/* Reset Game Confirmation Modal */}
      {resetModalOpen && (
        <ResetConfirmModal
          onConfirm={handleConfirmResetGame}
          onCancel={() => setResetModalOpen(false)}
        />
      )}

      {/* Game Over Modal */}
      {status === 'gameover' && runSummary && (
        <GameOverModal
          summary={runSummary}
          leaderboardEntries={saveData.leaderboard?.[runSummary.parkourId] || []}
          onRetry={startRun}
          onTitle={returnToTitle}
        />
      )}
    </main>
  );
}
