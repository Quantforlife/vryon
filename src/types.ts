export interface EventConfig {
  name: string;
  organiser: string;
  location: string;
  date: string;
  venue: string;
  registrationUrl: string;
  email: string;
  collegeWebsite: string;
  social: Record<string, string>;
  teaserVideo: string;
  collegeLogo: string;
}

export interface SessionConfig {
  title: string;
  speaker?: string;
  photo?: string;
  bio?: string;
  description?: string;
  datetime?: string;
  category?: string;
}

export interface CompetitionConfig {
  name: string;
  description?: string;
  url?: string;
}

export interface WaitlistConfig {
  label: string;
  url: string;
}

export interface SiteConfig {
  event: EventConfig;
  sessions: SessionConfig[];
  competitions: CompetitionConfig[];
  waitlists: WaitlistConfig[];
  hackathon: Record<string, string>;
}

export interface WarpBackground {
  setProgress(progress: number): void;
  dispose(): void;
}
