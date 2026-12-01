/* ==========================================================================
   VYRON SUMMIT — quality.js   (Graphics quality & performance: "AUTO")
   --------------------------------------------------------------------------
   Loaded BEFORE the main script. It decides how detailed the 3D background
   should be for each visitor, so low-end phones/laptops don't freeze or crash.

   Setting (index.html, inside VYRON_CONFIG):   graphics: "AUTO"
     "AUTO"    - recommended. Picks a level from the device, then keeps watching
                 the frame rate and lowers the quality by itself if it runs slowly.
     "HIGH" / "MEDIUM" / "LOW"  - force one level (no automatic changes).
     "OFF"     - no 3D at all; simple dark animated background.
   Testing: add  ?quality=low  (or high / medium / off / auto)  to the page URL.

   What AUTO looks at: software/weak GPU, WebGL support, device memory, CPU cores,
   phone/tablet, "Data Saver" mode. While running it watches the real FPS.
   ========================================================================== */
(function () {
  "use strict";

  /* ---------- Quality levels (these feed the 3D scene in the main script) ----------
       dpr    max pixel ratio (sharpness; the biggest cost on phones/retina screens)
       city   number of buildings          rain  number of rain streaks
       fx     > 0.5 = shadows,  >= 0.6 = glow/bloom post-processing
       aa     anti-aliasing               fps   frame-rate cap (0 = no cap)          */
  var PRESETS = {
    high:   { dpr: 2,   city: 420, rain: 5000, fx: 1,   aa: true,  fps: 0  }, // the original look
    medium: { dpr: 1.5, city: 300, rain: 2500, fx: 0.55, aa: true,  fps: 0  }, // shadows, no glow
    low:    { dpr: 1,   city: 160, rain: 900,  fx: 0.4, aa: false, fps: 30 }  // light: no shadows/glow
  };
  var RANK = { off: 0, low: 1, medium: 2, high: 3 };

  var cfg = (window.VYRON_CONFIG && window.VYRON_CONFIG.graphics) || "AUTO";
  var urlQ = "";
  try { urlQ = new URLSearchParams(location.search).get("quality") || ""; } catch (e) {}
  var mode = String(urlQ || cfg).toLowerCase();
  if (mode !== "high" && mode !== "medium" && mode !== "low" && mode !== "off") mode = "auto";

  /* ---------- Device detection (only used in AUTO) ---------- */
  function probeGL() {
    // Briefly opens a WebGL context to learn what GPU the browser really uses.
    var out = { ok: false, gl2: false, software: false, maxTex: 0, renderer: "" };
    var c, gl;
    try {
      c = document.createElement("canvas");
      gl = c.getContext("webgl2");
      out.gl2 = !!gl;
      gl = gl || c.getContext("webgl") || c.getContext("experimental-webgl");
      if (!gl) return out;
      out.ok = true;
      out.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 0;
      var ext = gl.getExtension("WEBGL_debug_renderer_info");
      out.renderer = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || "");
      out.software = /swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic|mesa offscreen/i.test(out.renderer);
      var lose = gl.getExtension("WEBGL_lose_context");
      if (lose) lose.loseContext(); // free the temporary context straight away
    } catch (e) {}
    return out;
  }

  function detect() {
    var tier = "high";
    var why = [];
    var lower = function (t, reason) {
      if (RANK[t] < RANK[tier]) tier = t;
      why.push(reason);
    };

    var gl = probeGL();
    if (!gl.ok) lower("off", "WebGL not available");
    else {
      if (gl.software) lower("off", "software renderer (" + gl.renderer + ")");
      if (!gl.gl2) lower("low", "WebGL1 only");
      if (gl.maxTex && gl.maxTex < 4096) lower("low", "small max texture size");
    }

    var mem = navigator.deviceMemory;            // GB (Chrome/Android/Edge only)
    if (mem && mem <= 2) lower("low", "device memory " + mem + "GB");
    else if (mem && mem <= 4) lower("medium", "device memory " + mem + "GB");

    var cores = navigator.hardwareConcurrency;
    if (cores && cores <= 2) lower("low", cores + " CPU cores");
    else if (cores && cores <= 4) lower("medium", cores + " CPU cores");

    var phone = false;
    try {
      phone = matchMedia("(pointer:coarse)").matches ||
              /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    } catch (e) {}
    if (phone) lower("medium", "phone/tablet");

    var conn = navigator.connection || {};
    if (conn.saveData) lower("low", "Data Saver on");
    if (/^(slow-2g|2g)$/.test(conn.effectiveType || "")) lower("low", "very slow connection");

    return { tier: tier, why: why };
  }

  /* ---------- Decide ---------- */
  var tier, reason;
  if (mode === "auto") {
    var d = detect();
    tier = d.tier;
    reason = d.why.length ? d.why.join("; ") : "capable device";
  } else {
    tier = mode;
    reason = "set manually (" + (urlQ ? "URL" : "config") + ")";
  }

  var gfx = (window.VYRON_GFX = {
    mode: mode,
    tier: tier,
    reason: reason,
    off: tier === "off",
    // The 3D scene reads this when it starts. A copy, because it may be lowered at runtime.
    preset: PRESETS[tier] ? Object.assign({}, PRESETS[tier]) : null,
    watch: watch
  });
  try { console.info("[VYRON] graphics: " + tier.toUpperCase() + " (" + mode + ") - " + reason); } catch (e) {}

  /* ---------- Live FPS watchdog (AUTO only) ----------
     Called by the main script once the 3D scene exists:  watch(world, fallback)
     If the page runs slowly for ~4 seconds it lowers the quality one step; if it
     is still slow after the last step it switches the 3D off (simple background). */
  function watch(world, fallback) {
    if (mode !== "auto" || !world || !world.degrade) return;

    var MIN_FPS = 24;       // below this counts as "slow"
    var SEVERE_FPS = 8;     // below this it's really struggling: act after a single measurement
    var WINDOW_MS = 2000;   // measure over this long
    var STRIKES = 2;        // consecutive slow windows before stepping down
    var WARMUP_MS = 1200;   // ignore shader-compile hiccups after (re)start

    var last = 0, winStart = 0, frames = 0, strikes = 0, warmUntil = 0, running = true;

    function active() {
      return !document.hidden && !document.body.classList.contains("is-loading");
    }
    function reset(now) { winStart = now; frames = 0; last = 0; }

    document.addEventListener("visibilitychange", function () { warmUntil = performance.now() + WARMUP_MS; reset(performance.now()); });
    new MutationObserver(function () { warmUntil = performance.now() + WARMUP_MS; reset(performance.now()); })
      .observe(document.body, { attributes: true, attributeFilter: ["class"] });

    function tick(now) {
      if (!running) return;
      requestAnimationFrame(tick);
      if (!active() || now < warmUntil) { reset(now); return; }
      if (!winStart) winStart = now;
      frames++;
      var elapsed = now - winStart;
      if (elapsed < WINDOW_MS) return;

      var fps = (frames * 1000) / elapsed;
      if (fps < MIN_FPS) {
        strikes += fps < SEVERE_FPS ? STRIKES : 1;
        if (strikes >= STRIKES) {
          strikes = 0;
          var stepped = false;
          try { stepped = world.degrade(); } catch (e) {}
          if (stepped) {
            gfx.tier = "lowered";
            try { console.info("[VYRON] graphics lowered (" + fps.toFixed(0) + " fps)"); } catch (e) {}
            warmUntil = now + WARMUP_MS;
          } else {
            running = false;
            try { console.info("[VYRON] graphics switched OFF (" + fps.toFixed(0) + " fps)"); } catch (e) {}
            fallback();
            return;
          }
        }
      } else {
        strikes = 0;
      }
      reset(now);
    }
    requestAnimationFrame(tick);
  }
})();
