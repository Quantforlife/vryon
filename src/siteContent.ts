import type {
  CompetitionConfig,
  SessionConfig,
  SiteConfig,
  WaitlistConfig,
} from "./types";
import { resolveAssetUrl } from "./assets";

type OpenInfoDialog = () => void;

function requiredElement<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Missing required site element: ${selector}`);
  }
  return element;
}

function makePlaceholder(openInfoDialog: OpenInfoDialog): HTMLButtonElement {
  const button = document.createElement("button");
  button.className = "link";
  button.type = "button";
  button.textContent = "KNOW MORE";
  button.setAttribute("aria-haspopup", "dialog");
  button.addEventListener("click", openInfoDialog);
  return button;
}

function setOrPlaceholder(
  element: HTMLElement,
  value: string,
  openInfoDialog: OpenInfoDialog,
): void {
  element.replaceChildren();
  if (value.trim()) {
    element.textContent = value;
  } else {
    element.append(makePlaceholder(openInfoDialog));
  }
}

function safeExternalUrl(rawUrl: string, context: string): URL | undefined {
  try {
    const url = new URL(rawUrl);
    if (
      (url.protocol === "https:" || url.protocol === "http:") &&
      !url.username &&
      !url.password
    ) {
      return url;
    }
  } catch {
    console.error(`${context}: invalid URL.`);
    return undefined;
  }

  console.error(`${context}: only HTTP and HTTPS URLs are allowed.`);
  return undefined;
}

function addSessionCard(session: SessionConfig): HTMLElement {
  const card = document.createElement("article");
  const metadata = [session.category, session.datetime].filter(Boolean).join(" · ");

  if (metadata) {
    const meta = document.createElement("p");
    meta.className = "mono";
    meta.textContent = metadata;
    card.append(meta);
  }

  const heading = document.createElement("h3");
  heading.textContent = session.title;
  card.append(heading);

  const speaker = [session.speaker, session.bio].filter(Boolean).join(" — ");
  if (speaker) {
    const detail = document.createElement("p");
    detail.textContent = speaker;
    card.append(detail);
  }

  if (session.description) {
    const description = document.createElement("p");
    description.textContent = session.description;
    card.append(description);
  }

  if (session.photo) {
    const image = new Image();
    image.src = resolveAssetUrl(session.photo);
    image.alt = session.speaker ? `Portrait of ${session.speaker}` : "";
    image.width = 64;
    card.prepend(image);
  }

  return card;
}

function addCompetitionCard(
  competition: CompetitionConfig,
  container: HTMLElement,
): void {
  const card = document.createElement("article");
  const heading = document.createElement("h3");
  heading.textContent = competition.name;
  card.append(heading);

  if (competition.description) {
    const description = document.createElement("p");
    description.textContent = competition.description;
    card.append(description);
  }

  if (competition.url) {
    const url = safeExternalUrl(competition.url, "Competition link");
    if (url) {
      const link = document.createElement("a");
      link.className = "link";
      link.href = url.href;
      link.rel = "noopener noreferrer";
      link.target = "_blank";
      link.textContent = "Details →";
      card.append(link);
    }
  }

  container.append(card);
}

function addWaitlistButton(
  waitlist: WaitlistConfig,
  index: number,
  container: HTMLElement,
): boolean {
  if (!waitlist || typeof waitlist.label !== "string" || !waitlist.label.trim()) {
    console.error(`Waitlist entry ${index + 1} needs a label and Google Forms URL.`);
    return false;
  }

  const url = safeExternalUrl(waitlist.url, `Waitlist entry ${index + 1}`);
  if (
    !url ||
    (url.protocol !== "https:" ||
      url.port ||
      (url.hostname !== "forms.gle" && url.hostname !== "docs.google.com"))
  ) {
    console.error(
      `Waitlist entry ${index + 1} must use a Google Forms responder URL.`,
    );
    return false;
  }

  const isFormsShortLink =
    url.hostname === "forms.gle" &&
    /^\/[A-Za-z0-9_-]+\/?$/.test(url.pathname);
  const isFormsResponder =
    url.hostname === "docs.google.com" &&
    /^\/forms\/(?:u\/\d+\/)?d\/(?:e\/)?[A-Za-z0-9_-]+\/viewform\/?$/.test(
      url.pathname,
    );

  if (!isFormsShortLink && !isFormsResponder) {
    console.error(
      `Waitlist entry ${index + 1} must use a Google Forms responder URL.`,
    );
    return false;
  }

  const button = document.createElement("a");
  button.className = "btn";
  button.href = url.href;
  button.target = "_blank";
  button.rel = "noopener noreferrer";
  button.textContent = waitlist.label.trim();
  container.append(button);
  return true;
}

export function renderSiteContent(
  config: SiteConfig,
  openInfoDialog: OpenInfoDialog,
): void {
  setOrPlaceholder(
    requiredElement<HTMLElement>("#mDate"),
    config.event.date,
    openInfoDialog,
  );
  setOrPlaceholder(
    requiredElement<HTMLElement>("#mVenue"),
    config.event.venue,
    openInfoDialog,
  );
  setOrPlaceholder(
    requiredElement<HTMLElement>("#mLoc"),
    config.event.location,
    openInfoDialog,
  );

  if (config.event.collegeLogo) {
    const image = new Image();
    image.src = resolveAssetUrl(config.event.collegeLogo);
    image.alt = `${config.event.organiser} logo`;
    image.style.maxWidth = "220px";
    requiredElement("#logoSlot").replaceWith(image);
  }

  if (config.event.collegeWebsite) {
    const url = safeExternalUrl(config.event.collegeWebsite, "College website");
    if (url) {
      const link = document.createElement("a");
      link.className = "link";
      link.href = url.href;
      link.rel = "noopener noreferrer";
      link.target = "_blank";
      link.textContent = "Visit college website →";
      requiredElement("#collegeLink").append(link);
    }
  }

  const sessionList = requiredElement("#sessionList");
  if (config.sessions.length === 0) {
    const placeholder = document.createElement("div");
    placeholder.className = "tba mono";
    placeholder.append(makePlaceholder(openInfoDialog));
    sessionList.append(placeholder);
  } else {
    config.sessions.forEach((session) => sessionList.append(addSessionCard(session)));
  }

  const hackathonList = requiredElement("#hackList");
  Object.entries(config.hackathon).forEach(([label, value]) => {
    const item = document.createElement("div");
    const title = document.createElement("p");
    title.className = "mono";
    title.textContent = label;
    const detail = document.createElement("p");
    if (value.trim()) {
      detail.textContent = value;
    } else {
      detail.className = "tba";
      detail.append(makePlaceholder(openInfoDialog));
    }
    item.append(title, detail);
    hackathonList.append(item);
  });

  const competitions = requiredElement("#competitions");
  const competitionNav = requiredElement<HTMLAnchorElement>("#navComp");
  if (config.competitions.length > 0) {
    competitions.hidden = false;
    config.competitions.forEach((competition) =>
      addCompetitionCard(competition, requiredElement("#compList")),
    );
  } else {
    competitionNav.hidden = true;
  }

  const cta = requiredElement("#cta");
  if (config.event.registrationUrl) {
    const url = safeExternalUrl(config.event.registrationUrl, "Registration link");
    if (url) {
      const registration = document.createElement("a");
      registration.className = "btn";
      registration.href = url.href;
      registration.rel = "noopener noreferrer";
      registration.textContent = "REGISTER NOW";
      cta.append(registration);
    }
  } else {
    const button = document.createElement("button");
    button.className = "btn";
    button.type = "button";
    button.textContent = "KNOW MORE";
    button.setAttribute("aria-haspopup", "dialog");
    button.addEventListener("click", openInfoDialog);
    cta.append(button);
  }

  const waitlistCount = config.waitlists.reduce(
    (count, waitlist, index) =>
      count + Number(addWaitlistButton(waitlist, index, cta)),
    0,
  );
  if (waitlistCount > 0) {
    cta.classList.add("has-waitlists");
  }

  const contact = requiredElement("#contact");
  if (config.event.email.trim()) {
    const email = document.createElement("a");
    email.className = "link";
    email.href = `mailto:${config.event.email}`;
    email.textContent = config.event.email;
    contact.append(email);
  } else {
    contact.append(makePlaceholder(openInfoDialog));
  }

  const social = requiredElement("#social");
  Object.entries(config.event.social)
    .filter(([, url]) => url.trim())
    .forEach(([network, rawUrl]) => {
      const url = safeExternalUrl(rawUrl, `${network} social link`);
      if (!url) {
        return;
      }

      const link = document.createElement("a");
      link.href = url.href;
      link.rel = "noopener noreferrer";
      link.target = "_blank";
      link.textContent = network;
      social.append(link);
    });
}
