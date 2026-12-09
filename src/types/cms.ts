export interface GeneralSettings {
  siteTitle: string;
  siteDescription: string;
  seoKeywords: string;
  ogImage: string;
  faviconUrl: string;
  maintenanceMode: boolean;
  maintenanceTitle?: string;
  maintenanceEta?: string;
  maintenanceMessage: string;
}

export interface LogoSettings {
  text: string;
  fontFamily: string;
  fontSizeDesktop: number;
  fontSizeHeader: number;
  letterSpacing: string;
  alignment: 'left' | 'center' | 'right';
  color: string;
  imageUrl: string;
}

export interface ThemeSettings {
  polarity: 'light' | 'dark';
  bgColor: string;
  surfaceColor: string;
  textColor: string;
  mutedColor: string;
  borderColor: string;
  accentColor: string;
  headingFont: string;
  bodyFont: string;
  monoFont: string;
  spacingScale: 'compact' | 'editorial' | 'expansive';
  layoutDensity: 'asymmetric' | 'modular';
  animationsEnabled: boolean;
  customCursorEnabled: boolean;
  grainEnabled: boolean;
  customCss: string;
}

export interface HomeSettings {
  heroKicker: string;
  introText: string;
  subIntro: string;
  heroImageUrl: string;
  heroImageCaption: string;
  ctaLabel: string;
  ctaLink: string;
  secondaryCtaLabel: string;
  secondaryCtaLink: string;
  roles: string[];
  sectionOrder: string[];
  visibleSections: Record<string, boolean>;
  sectionHeadings: Record<string, string>;
}

export interface TimelineEntry {
  year: string;
  title: string;
  detail: string;
}

export interface AboutSettings {
  heading: string;
  lead: string;
  bio: string;
  philosophy: string;
  portraitUrl: string;
  skills: string[];
  tools: string[];
  interests: string[];
  timeline: TimelineEntry[];
}

export interface SocialLinkItem {
  label: string;
  url: string;
}

export interface ContactSettings {
  heading: string;
  subheading: string;
  email: string;
  location: string;
  availabilityText: string;
  inquiryTypes: string[];
  socialLinks: SocialLinkItem[];
}

export interface FooterSettings {
  copyrightText: string;
  tagline: string;
  showTripleTapHint: boolean;
}

export interface SiteSettingsBundle {
  general: GeneralSettings;
  logo: LogoSettings;
  theme: ThemeSettings;
  home: HomeSettings;
  about: AboutSettings;
  contact: ContactSettings;
  footer: FooterSettings;
}

export interface NavigationItem {
  id: number;
  label: string;
  destination: string;
  is_external: number;
  visible: number;
  sort_order: number;
  open_in_new_tab: number;
}

export interface PageSection {
  id: number;
  page_id: number;
  section_type: string;
  title: string;
  content: { body?: string; imageUrl?: string; caption?: string; ctaLabel?: string; ctaUrl?: string };
  visible: boolean;
  sort_order: number;
  layout_variant: string;
}

export interface CustomPage {
  id: number;
  slug: string;
  title: string;
  description: string;
  hero_heading: string;
  hero_subheading: string;
  published: boolean;
  sections?: PageSection[];
}

export interface ProjectCategory {
  id: number;
  name: string;
  slug: string;
  description: string;
  sort_order: number;
  project_count?: number;
}

export interface ProjectMediaItem {
  id?: number;
  media_type: 'image' | 'video';
  url: string;
  caption: string;
  sort_order?: number;
}

export interface Project {
  id: number;
  title: string;
  slug: string;
  summary: string;
  descriptionHtml: string;
  thumbnailUrl: string;
  videoUrl: string;
  tools: string[];
  projectDate: string;
  externalUrl: string;
  repoUrl: string;
  client: string;
  role: string;
  status: 'published' | 'draft';
  featured: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  categories: Array<{ id: number; name: string; slug: string }>;
  media: ProjectMediaItem[];
}

export interface ExperienceItem {
  id: number;
  organization: string;
  position: string;
  description: string;
  start_date: string;
  end_date: string;
  isCurrent: boolean;
  skills: string[];
  image_url: string;
  external_url: string;
  sort_order: number;
}

export interface EducationItem {
  id: number;
  institution: string;
  degree: string;
  field: string;
  start_date: string;
  end_date: string;
  description: string;
  achievements: string[];
  sort_order: number;
}

export interface ArtworkItem {
  id: number;
  title: string;
  collection: string;
  medium: string;
  dimensions: string;
  year: string;
  image_url: string;
  processImages: string[];
  caption: string;
  featured: boolean;
  sort_order: number;
}

export interface MusicTrack {
  number: string;
  title: string;
  duration: string;
  bpm?: string;
}

export interface MusicRelease {
  id: number;
  title: string;
  artist_name: string;
  release_type: string;
  release_date: string;
  cover_url: string;
  audio_url: string;
  soundcloud_url: string;
  soundcloud_embed_url?: string;
  soundcloud_style?: 'classic' | 'visual';
  spotify_url: string;
  youtube_url: string;
  description: string;
  tracks: MusicTrack[];
  featured: boolean;
  sort_order: number;
}

export interface SocialAccount {
  id: number;
  platform: string;
  handle: string;
  profile_url: string;
  connected: boolean;
  displayOnSite: boolean;
  api_mode: string;
  notes?: string;
  last_synced_at: string | null;
}

export interface SocialPost {
  id: number;
  platform: string;
  source_type: 'api_synced' | 'official_embed' | 'manual';
  post_url: string;
  embed_url: string;
  thumbnail_url: string;
  caption: string;
  author_handle: string;
  published_at: string;
  scheduled_for: string | null;
  pinned: boolean;
  featured: boolean;
  hidden: boolean;
  sort_order: number;
}

export interface ContactMessage {
  id: number;
  name: string;
  email: string;
  inquiry_type: string;
  subject: string;
  message: string;
  status: 'new' | 'read' | 'archived';
  created_at: string;
}

export interface MediaAsset {
  id: number;
  filename: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  url: string;
  created_at: string;
}

export interface BootstrapPayload {
  settings: SiteSettingsBundle;
  navigation: NavigationItem[];
  pages: CustomPage[];
  categories: ProjectCategory[];
  featuredProjects: Project[];
  featuredArtwork: ArtworkItem[];
  featuredMusic: MusicRelease[];
  featuredSocialPosts: SocialPost[];
  socialAccounts: SocialAccount[];
  isAdminAuthenticated: boolean;
}
