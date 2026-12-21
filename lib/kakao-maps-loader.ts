let kakaoMapsPromise: Promise<boolean> | null = null;
let failedCore: KakaoMapsNamespace | undefined;

function forgetFailedCore() {
  if (!failedCore) return;
  // The bootstrap reuses either alias, including its pending load queue. Drop
  // only our failed instance, after giving a late download a chance to finish.
  const { daum } = window as Window & { daum?: { maps?: KakaoMapsNamespace } };
  for (const owner of [window.kakao, daum]) {
    if (owner?.maps === failedCore) Reflect.deleteProperty(owner, "maps");
  }
  failedCore = undefined;
}

export function loadKakaoMapsSdk(): Promise<boolean> {
  if (typeof window === "undefined") {
    return Promise.resolve(false);
  }

  if (isKakaoMapsReady()) {
    failedCore = undefined;
    return Promise.resolve(true);
  }

  if (kakaoMapsPromise) {
    return kakaoMapsPromise;
  }

  const appKey = process.env.NEXT_PUBLIC_KAKAO_MAP_KEY;
  if (!appKey) {
    return Promise.resolve(false);
  }

  forgetFailedCore();
  kakaoMapsPromise = new Promise<boolean>((resolve) => {
    const existingScript = document.getElementById("kakao-maps-sdk");
    const script = existingScript ?? document.createElement("script");
    let settled = false;
    let pollTimer: number | undefined;
    // With autoload=false the bootstrap must finish before the core can start.
    // Bound each network stage separately, even when multiple views share it.
    const deadline = () => window.setTimeout(() => finish(isKakaoMapsReady()), 10_000);
    let timeout = deadline();
    let loadingCore: KakaoMapsNamespace | undefined;
    let coreScript: HTMLScriptElement | undefined;
    function finish(loaded: boolean) {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      window.clearTimeout(pollTimer);
      script.removeEventListener("load", onLoad);
      script.removeEventListener("error", onError);
      coreScript?.removeEventListener("error", onError);
      if (!loaded) {
        failedCore = loadingCore;
        coreScript?.remove();
        script.remove();
      }
      resolve(loaded);
    }
    function poll() {
      if (settled) return;
      window.clearTimeout(pollTimer);
      if (isKakaoMapsReady()) finish(true);
      else pollTimer = window.setTimeout(poll, 100);
    }
    function onLoad() {
      try {
        const maps = window.kakao?.maps;
        if (!maps?.load) return poll();
        if (loadingCore) return;
        loadingCore = maps;
        window.clearTimeout(timeout);
        timeout = deadline();
        // maps.load has a success callback only. Watch the script it injected
        // for early failure, keeping the timeout if the SDK changes its URL.
        const existing = new Set(document.scripts);
        maps.load(poll);
        if (!settled) {
          coreScript = Array.from(document.scripts).find(s =>
            !existing.has(s) && /\/mapjsapi\/js\/main\/.*\/kakao\.js(?:[?#]|$)/.test(s.src));
          coreScript?.addEventListener("error", onError);
        }
      } catch { finish(false); }
    }
    function onError() { finish(false); }
    script.addEventListener("load", onLoad);
    script.addEventListener("error", onError);
    if (existingScript) onLoad();
    else {
      const sdkScript = script as HTMLScriptElement;
      sdkScript.id = "kakao-maps-sdk";
      sdkScript.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${appKey}&autoload=false`;
      sdkScript.async = true;
      try { document.head.appendChild(sdkScript); } catch { finish(false); }
    }
  }).then(loaded => {
    if (!loaded) kakaoMapsPromise = null;
    return loaded;
  });

  return kakaoMapsPromise;
}

function isKakaoMapsReady() {
  const maps = window.kakao?.maps;
  return Boolean(
    maps?.LatLng &&
      maps.Map &&
      maps.Marker &&
      maps.MarkerImage &&
      maps.Size &&
      maps.Point &&
      maps.InfoWindow &&
      maps.event,
  );
}
