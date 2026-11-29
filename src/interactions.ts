import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { resolveAssetUrl } from "./assets";
import type { WarpBackground } from "./types";

function requiredElement<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Missing required site element: ${selector}`);
  }
  return element;
}

function setupRevealAnimations(): void {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  gsap.utils.toArray<HTMLElement>(".panel > *, .final > *").forEach((element) => {
    element.classList.add("rv");
    gsap.fromTo(
      element,
      { opacity: 0, y: 24 },
      {
        opacity: 1,
        y: 0,
        duration: 1.1,
        ease: "power3.out",
        scrollTrigger: { trigger: element, start: "top 88%", once: true },
      },
    );
  });
}

function setupNavigation(): void {
  const menu = requiredElement<HTMLButtonElement>("#menu");
  const links = requiredElement<HTMLElement>("#links");
  menu.addEventListener("click", () => {
    const expanded = links.classList.toggle("open");
    menu.setAttribute("aria-expanded", String(expanded));
  });
  links.addEventListener("click", (event) => {
    if ((event.target as HTMLElement).closest("a")) {
      links.classList.remove("open");
      menu.setAttribute("aria-expanded", "false");
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      links.classList.remove("open");
      menu.setAttribute("aria-expanded", "false");
    }
  });

  const sectionLinks = Array.from(
    document.querySelectorAll<HTMLAnchorElement>('#links a[href^="#"]'),
  );
  const sectionObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) {
          return;
        }
        sectionLinks.forEach((link) => {
          if (link.hash === `#${entry.target.id}`) {
            link.setAttribute("aria-current", "location");
          } else {
            link.removeAttribute("aria-current");
          }
        });
      });
    },
    { rootMargin: "-45% 0px -45% 0px" },
  );

  document.querySelectorAll("main section[id]").forEach((section) => {
    sectionObserver.observe(section);
  });
}

function setupPageProgress(
  getBackground: () => WarpBackground | undefined,
): void {
  const progressBar = requiredElement<HTMLElement>("#prog");
  let pendingFrame = false;

  const update = (): void => {
    pendingFrame = false;
    const scrollableHeight =
      document.documentElement.scrollHeight - window.innerHeight;
    const progress =
      scrollableHeight > 0
        ? window.scrollY / scrollableHeight
        : 0;
    const boundedProgress = Math.max(0, Math.min(1, progress));

    progressBar.style.transform = `scaleX(${boundedProgress})`;
    getBackground()?.setProgress(boundedProgress);
  };

  const scheduleUpdate = (): void => {
    if (!pendingFrame) {
      pendingFrame = true;
      window.requestAnimationFrame(update);
    }
  };

  window.addEventListener("scroll", scheduleUpdate, { passive: true });
  window.addEventListener("resize", scheduleUpdate, { passive: true });
  update();
}

function startBackground(): Promise<WarpBackground | undefined> {
  const canvas = requiredElement<HTMLCanvasElement>("#gl");

  return import("./warpBackground")
    .then(({ createWarpBackground }) =>
      createWarpBackground(canvas, () => {
        console.error("Warp background: WebGL context was lost; using CSS fallback.");
        canvas.hidden = true;
        document.body.classList.add("no-webgl");
      }),
    )
    .then((background) => {
      document.body.classList.remove("no-webgl");
      canvas.hidden = false;
      return background;
    })
    .catch((error: unknown) => {
      console.error("Warp background could not start; using CSS fallback.", error);
      canvas.hidden = true;
      document.body.classList.add("no-webgl");
      return undefined;
    });
}

function setupIntro(
  teaserVideo: string,
  backgroundPromise: Promise<WarpBackground | undefined>,
): void {
  const body = document.body;
  const loader = requiredElement<HTMLElement>("#loader");
  const enterButton = requiredElement<HTMLButtonElement>("#enter");
  const quietButton = requiredElement<HTMLButtonElement>("#enterQuiet");
  const progress = requiredElement<HTMLElement>("#bar");
  const teaser = requiredElement<HTMLElement>("#teaser");
  const video = requiredElement<HTMLVideoElement>("#vid");
  const skipButton = requiredElement<HTMLButtonElement>("#tskip");
  const muteButton = requiredElement<HTMLButtonElement>("#tmute");
  const replayButton = requiredElement<HTMLButtonElement>("#replay");

  let teaserActive = false;
  let loadTimer = 0;

  const finishTeaser = (): void => {
    if (!teaserActive) {
      return;
    }

    teaserActive = false;
    window.clearTimeout(loadTimer);
    video.pause();
    video.onended = null;
    video.onerror = null;
    teaser.classList.add("out");
    loader.classList.add("out");
    body.classList.remove("is-loading");
    window.setTimeout(() => {
      teaser.hidden = true;
      loader.hidden = true;
      teaser.classList.remove("out");
      loader.classList.remove("out");
      ScrollTrigger.refresh();
      window.scrollTo(0, 0);
    }, 1100);
  };

  const playTeaser = async (withSound: boolean): Promise<void> => {
    teaserActive = true;
    body.classList.add("is-loading");
    loader.classList.add("out");
    teaser.hidden = false;
    teaser.classList.remove("out");
    video.muted = !withSound;
    muteButton.textContent = video.muted ? "SOUND OFF" : "SOUND ON";
    video.currentTime = 0;
    video.onended = finishTeaser;
    video.onerror = () => {
      console.warn("Teaser video could not be loaded; continuing to the site.");
      finishTeaser();
    };
    video.onloadeddata = () => window.clearTimeout(loadTimer);
    loadTimer = window.setTimeout(() => {
      if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
        console.warn("Teaser video did not load in time; continuing to the site.");
        finishTeaser();
      }
    }, 4000);

    if (!video.src) {
      try {
        video.src = resolveAssetUrl(teaserVideo);
      } catch (error) {
        console.error("Teaser video URL is invalid.", error);
        finishTeaser();
        return;
      }
    }

    try {
      await video.play();
    } catch (error) {
      if (withSound) {
        video.muted = true;
        muteButton.textContent = "SOUND OFF";
        try {
          await video.play();
          return;
        } catch (mutedError) {
          console.warn("Teaser playback is unavailable; continuing to the site.", mutedError);
          finishTeaser();
          return;
        }
      }
      console.warn("Teaser playback is unavailable; continuing to the site.", error);
      finishTeaser();
    }
  };

  const showEntryButtons = (): void => {
    enterButton.hidden = false;
    quietButton.hidden = false;
    enterButton.focus({ preventScroll: true });
  };

  enterButton.addEventListener("click", () => void playTeaser(true));
  quietButton.addEventListener("click", () => void playTeaser(false));
  skipButton.addEventListener("click", finishTeaser);
  muteButton.addEventListener("click", () => {
    video.muted = !video.muted;
    muteButton.textContent = video.muted ? "SOUND OFF" : "SOUND ON";
  });
  replayButton.addEventListener("click", () => {
    requiredElement<HTMLElement>("#links").classList.remove("open");
    body.classList.add("is-loading");
    loader.hidden = false;
    void playTeaser(true);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && teaserActive) {
      finishTeaser();
    }
  });

  const startedAt = performance.now();
  const progressTimer = window.setInterval(() => {
    const fraction = Math.min(0.9, (performance.now() - startedAt) / 2800);
    progress.style.width = `${fraction * 100}%`;
  }, 100);

  void Promise.race([
    Promise.all([document.fonts.ready, backgroundPromise]),
    new Promise<void>((resolve) => window.setTimeout(resolve, 5500)),
  ])
    .then(() => {
      window.clearInterval(progressTimer);
      progress.style.width = "100%";
      const minimumLoaderTime = 2500;
      const remaining = Math.max(0, minimumLoaderTime - (performance.now() - startedAt));
      window.setTimeout(showEntryButtons, remaining);
    })
    .catch((error: unknown) => {
      window.clearInterval(progressTimer);
      console.error("Site startup did not complete successfully.", error);
      showEntryButtons();
    });

  window.setTimeout(() => {
    if (enterButton.hidden) {
      showEntryButtons();
    }
  }, 9000);
}

export function setupInteractions(teaserVideo: string): void {
  setupRevealAnimations();
  setupNavigation();

  let background: WarpBackground | undefined;
  setupPageProgress(() => background);
  const backgroundPromise = startBackground();
  setupIntro(teaserVideo, backgroundPromise);
  void backgroundPromise.then((startedBackground) => {
    background = startedBackground;
  });
}
