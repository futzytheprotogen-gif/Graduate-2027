import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Music,
  Plus,
  X,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Edit3,
  Upload,
  ArrowUp,
  Film,
  Image as ImageIcon,
  User,
  ShieldCheck,
  Users,
  Download,
  Search,
  LogOut,
  KeyRound,
  LayoutGrid,
  GalleryHorizontal,
  ExternalLink,
} from 'lucide-react';

/**
 * TIPE DATA UTAMA
 */
type UserRole = 'visitor' | 'editor';
type ViewMode = 'grid' | 'filmstrip';

type ChapterKey =
  | 'Bab I: Pertemuan Pertama'
  | 'Bab II: Tawa di Sela Jam Kosong'
  | 'Bab III: Lelah yang Tak Terucap'
  | 'Bab IV: Hari Terakhir';

type MediaType = 'photo' | 'video' | 'link';

interface MemoryItem {
  id: string;
  title: string;
  date: string;
  chapter: ChapterKey | 'Galeri';
  type: MediaType;
  src: string;
  caption: string;
  isPlaceholder?: boolean;
  createdAt?: number;
  publicId?: string;
  resourceType?: string;
}

interface GuestMessage {
  id: string;
  author: string;
  message: string;
  createdAt: string;
  timestamp?: number;
}

interface VisitorLog {
  id: string;
  name: string;
  enteredAt: string;
  timestamp: number;
  device: string;
  leftMessage: boolean;
}

interface TrackInfo {
  id: string;
  title: string;
  artist?: string;
  mode: 'local' | 'random';
  src?: string;
}

interface LocalAudioTrack {
  id: string;
  judul: string;
  url: string;
  signature: string;
  modifiedAt: number;
}

interface RecapSlide {
  id: string;
  kind: 'cover' | 'memory' | 'message' | 'closing';
  memory?: MemoryItem;
  message?: GuestMessage;
}

interface ChapterCover {
  chapter: ChapterKey;
  src: string;
  publicId?: string;
  resourceType?: string;
  updatedAt?: number;
}

const CHAPTERS: ChapterKey[] = [
  'Bab I: Pertemuan Pertama',
  'Bab II: Tawa di Sela Jam Kosong',
  'Bab III: Lelah yang Tak Terucap',
  'Bab IV: Hari Terakhir',
];

const STORAGE_KEYS = {
  VISITOR_NAME: 'arsip_kelulusan_visitor_name',
  VISITOR_SESSION_ID: 'arsip_kelulusan_visitor_log_id',
  MEMORIES: 'arsip_kelulusan_memories_v2',
  GUESTBOOK: 'arsip_kelulusan_guestbook_v2',
  VISITORS: 'arsip_kelulusan_visitors_v2',
  SETTINGS: 'arsip_kelulusan_settings_v2',
  AUDIO_LIBRARY: 'arsip_kelulusan_audio_library_v1',
  CHAPTER_COVERS: 'arsip_kelulusan_chapter_covers_v1',
};

const getSavedVisitorSession = (): { id: string; name: string } | null => {
  if (typeof window === 'undefined' || window.location.pathname.replace(/\/+$/, '') === '/editor') {
    return null;
  }
  try {
    const id = sessionStorage.getItem(STORAGE_KEYS.VISITOR_SESSION_ID);
    const name = localStorage.getItem(STORAGE_KEYS.VISITOR_NAME)?.trim();
    return id && name ? { id, name } : null;
  } catch {
    return null;
  }
};

/**
 * UTILITAS: Placeholder SVG bernuansa obsidian/sepia
 */
const createPlaceholderSvg = (label: string, sublabel: string) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
    <rect width="1200" height="800" fill="#151517"/>
    <rect x="36" y="36" width="1128" height="728" fill="none" stroke="rgba(255,255,255,0.09)" stroke-width="2"/>
    <line x1="600" y1="300" x2="600" y2="335" stroke="#c8b28e" stroke-opacity="0.5" stroke-width="1"/>
    <text x="600" y="385" fill="#c8b28e" font-family="Georgia, serif" font-size="34" text-anchor="middle" letter-spacing="2">${label}</text>
    <text x="600" y="430" fill="#8c877d" font-family="sans-serif" font-size="16" text-anchor="middle" letter-spacing="1">${sublabel}</text>
    <text x="600" y="495" fill="#5a564e" font-family="sans-serif" font-size="12" text-anchor="middle" letter-spacing="3">SLOT ARSIP — DAPAT DIUBAH OLEH EDITOR</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};

const DEFAULT_MEMORIES: MemoryItem[] = [
  {
    id: 'mem-1',
    title: 'Bimbingan Sejak Hari Pertama',
    date: '18 Juli 2023',
    chapter: 'Bab I: Pertemuan Pertama',
    type: 'photo',
    src: createPlaceholderSvg('Bab I — Hari Pertama', 'Ruang kelas yang masih asing'),
    caption: 'Di hari-hari awal yang masih asing, keramahan dan arahan Bapak/Ibu membuat kami berani melangkah.',
    isPlaceholder: true,
    createdAt: 1700000001000,
  },
  {
    id: 'mem-2',
    title: 'Nasihat di Sela Pelajaran',
    date: '04 November 2023',
    chapter: 'Bab II: Tawa di Sela Jam Kosong',
    type: 'photo',
    src: createPlaceholderSvg('Bab II — Koridor Sore', 'Menunggu hujan reda bersama'),
    caption: 'Di antara pelajaran dan tawa di kelas, selalu ada pesan sederhana yang kelak kami pahami maknanya.',
    isPlaceholder: true,
    createdAt: 1700000002000,
  },
  {
    id: 'mem-3',
    title: 'Kesempatan untuk Bertumbuh',
    date: '12 Maret 2024',
    chapter: 'Bab III: Lelah yang Tak Terucap',
    type: 'photo',
    src: createPlaceholderSvg('Bab III — Meja Belajar', 'Sisa lelah yang terbayar'),
    caption: 'Terima kasih telah memberi kami ruang untuk mencoba, membuat kesalahan, lalu belajar kembali dengan percaya diri.',
    isPlaceholder: true,
    createdAt: 1700000003000,
  },
  {
    id: 'mem-4',
    title: 'Bekal untuk Langkah Berikutnya',
    date: '20 Mei 2025',
    chapter: 'Bab IV: Hari Terakhir',
    type: 'photo',
    src: createPlaceholderSvg('Bab IV — Foto Terakhir', 'Senyum di penghujung masa'),
    caption: 'Kami mungkin telah lulus dari sekolah, tapi nilai dan ketulusan Bapak/Ibu akan ikut kami bawa.',
    isPlaceholder: true,
    createdAt: 1700000004000,
  },
];

const DEFAULT_CHAPTER_COVERS: ChapterCover[] = CHAPTERS.map((chapter) => {
  const memory = DEFAULT_MEMORIES.find((item) => item.chapter === chapter);
  return {
    chapter,
    src: memory?.src ?? createPlaceholderSvg('Foto Bab', chapter),
  };
});

const normalizeChapterCovers = (value: unknown): ChapterCover[] => {
  const candidates = Array.isArray(value) ? value : [];
  return DEFAULT_CHAPTER_COVERS.map((defaultCover) => {
    const match = candidates.find((item) => {
      if (!item || typeof item !== 'object') return false;
      const candidate = item as Record<string, unknown>;
      return candidate.chapter === defaultCover.chapter && typeof candidate.src === 'string';
    });
    if (!match || typeof match !== 'object') return defaultCover;
    const candidate = match as Record<string, unknown>;
    if (typeof candidate.src !== 'string') return defaultCover;
    return {
      chapter: defaultCover.chapter,
      src: candidate.src,
      publicId: typeof candidate.publicId === 'string' ? candidate.publicId : undefined,
      resourceType:
        typeof candidate.resourceType === 'string' ? candidate.resourceType : undefined,
      updatedAt: typeof candidate.updatedAt === 'number' ? candidate.updatedAt : undefined,
    };
  });
};

const DEFAULT_MESSAGES: GuestMessage[] = [
  {
    id: 'msg-1',
    author: 'Angkatan 2025',
    message: 'Untuk seluruh Bapak dan Ibu Guru, terima kasih telah sabar membimbing, mengingatkan, dan percaya pada kami. Banyak pelajaran terbaik justru kami bawa dari sikap dan ketulusan Bapak/Ibu.',
    createdAt: '20 Mei 2025',
    timestamp: 1747720000000,
  },
  {
    id: 'msg-2',
    author: 'Murid-Murid yang Telah Lulus',
    message: 'Setiap nasihat, kesempatan kedua, dan perhatian kecil dari Bapak/Ibu menjadi bekal kami setelah lulus. Semoga kebaikan itu kembali kepada Bapak/Ibu dalam banyak bentuk.',
    createdAt: '21 Mei 2025',
    timestamp: 1747806400000,
  },
];

const DEFAULT_TRACK: TrackInfo = {
  id: 'random',
  title: 'Acak',
  mode: 'random',
};

const createTrackSetting = (id: string, audioTracks: LocalAudioTrack[]): TrackInfo => {
  if (id === 'random') return DEFAULT_TRACK;
  const selected = audioTracks.find((item) => item.id === id);
  if (!selected) return DEFAULT_TRACK;
  return {
    id: selected.id,
    title: selected.judul,
    mode: 'local',
    src: selected.url,
  };
};

const resolveTrackSetting = (
  setting: TrackInfo,
  audioTracks: LocalAudioTrack[]
): TrackInfo => {
  if (setting.mode === 'random') {
    if (audioTracks.length === 0) return DEFAULT_TRACK;
    const index = Math.floor(Math.random() * audioTracks.length);
    return createTrackSetting(audioTracks[index].id, audioTracks);
  }
  return createTrackSetting(setting.id, audioTracks);
};

const normalizeTrackSetting = (
  value: unknown,
  audioTracks: LocalAudioTrack[]
): TrackInfo => {
  if (!value || typeof value !== 'object') return DEFAULT_TRACK;
  const candidate = value as { id?: unknown; mode?: unknown };
  if (candidate.mode === 'random' && candidate.id === 'random') return DEFAULT_TRACK;
  if (candidate.mode === 'local' && typeof candidate.id === 'string') {
    return createTrackSetting(candidate.id, audioTracks);
  }
  return DEFAULT_TRACK;
};

class ApiRequestError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
    public readonly status?: number
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

const requestApi = async <T,>(path: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(path, init);
  let payload: unknown = null;
  if (response.status !== 204 && response.headers.get('content-type')?.includes('application/json')) {
    payload = await response.json();
  }
  if (!response.ok) {
    const body = payload as { code?: string; error?: string } | null;
    throw new ApiRequestError(
      body?.error || `Permintaan gagal (${response.status}).`,
      body?.code,
      response.status
    );
  }
  return payload as T;
};

const canUseLocalFallback = (error: unknown) =>
  error instanceof TypeError ||
  (error instanceof ApiRequestError && error.code === 'TIDB_NOT_CONFIGURED');

/**
 * UTILITAS: Deteksi perangkat singkat dari userAgent
 */
const getShortDeviceLabel = (): string => {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS Mobile';
  if (/Android/i.test(ua)) return 'Android';
  if (/Macintosh|Mac OS/i.test(ua)) return 'macOS';
  if (/Windows/i.test(ua)) return 'Windows';
  if (/Linux/i.test(ua)) return 'Linux';
  return 'Perangkat Web';
};

/**
 * UTILITAS: Format tanggal & waktu Indonesia lokal
 */
const formatIndoDateTime = (date: Date): string =>
  new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);

const formatIndoDateOnly = (date: Date): string =>
  new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(date);

/**
 * UTILITAS: Konversi link YouTube ke embed URL
 */
const getYouTubeEmbedUrl = (url: string): string | null => {
  try {
    const trimmed = url.trim();
    const watchMatch = trimmed.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/);
    if (watchMatch && watchMatch[1]) {
      return `https://www.youtube.com/embed/${watchMatch[1]}?rel=0`;
    }
    return null;
  } catch {
    return null;
  }
};

interface SocialMediaLink {
  href: string;
  provider: string;
  embedUrl?: string;
}

const getSocialMediaLink = (rawUrl: string): SocialMediaLink | null => {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    const hostname = url.hostname.toLowerCase();
    const matchesHost = (domains: string[]) =>
      domains.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
    let provider = '';
    let embedUrl: string | undefined;

    if (matchesHost(['instagram.com'])) {
      provider = 'Instagram';
      const postMatch = url.pathname.match(/^\/(p|reel|tv)\/([^/]+)/i);
      if (postMatch) {
        embedUrl = `https://www.instagram.com/${postMatch[1]}/${encodeURIComponent(postMatch[2])}/embed/`;
      }
    } else if (matchesHost(['pinterest.com', 'pin.it'])) {
      provider = 'Pinterest';
      const pinId = url.pathname.match(/\/pin\/(\d+)/i)?.[1];
      if (pinId) embedUrl = `https://assets.pinterest.com/ext/embed.html?id=${pinId}`;
    } else if (matchesHost(['tiktok.com'])) {
      provider = 'TikTok';
      const videoId = url.pathname.match(/\/video\/(\d+)/i)?.[1];
      if (videoId) embedUrl = `https://www.tiktok.com/embed/v2/${videoId}`;
    } else if (matchesHost(['x.com', 'twitter.com'])) {
      provider = 'X';
      const postId = url.pathname.match(/\/status\/(\d+)/i)?.[1];
      if (postId) embedUrl = `https://platform.twitter.com/embed/Tweet.html?id=${postId}&theme=dark`;
    } else if (matchesHost(['facebook.com', 'fb.watch'])) {
      provider = 'Facebook';
      embedUrl = `https://www.facebook.com/plugins/post.php?href=${encodeURIComponent(url.href)}&show_text=true`;
    } else if (matchesHost(['threads.net', 'threads.com'])) {
      provider = 'Threads';
      const postPath = url.pathname.match(/\/(@[^/]+\/post\/[^/]+)/i)?.[1];
      if (postPath) embedUrl = `https://www.threads.net/${postPath}/embed`;
    } else if (matchesHost(['vimeo.com'])) {
      provider = 'Vimeo';
      const videoId = url.pathname.match(/^\/(\d+)/)?.[1];
      if (videoId) embedUrl = `https://player.vimeo.com/video/${videoId}`;
    } else if (matchesHost(['linkedin.com'])) {
      provider = 'LinkedIn';
    } else if (matchesHost(['reddit.com', 'redd.it'])) {
      provider = 'Reddit';
    } else if (matchesHost(['snapchat.com'])) {
      provider = 'Snapchat';
    } else if (matchesHost(['t.me', 'telegram.me'])) {
      provider = 'Telegram';
    } else if (matchesHost(['bsky.app'])) {
      provider = 'Bluesky';
    } else if (matchesHost(['tumblr.com'])) {
      provider = 'Tumblr';
    } else if (matchesHost(['twitch.tv'])) {
      provider = 'Twitch';
    } else if (matchesHost(['discord.com', 'discord.gg'])) {
      provider = 'Discord';
    }

    return provider ? { href: url.href, provider, embedUrl } : null;
  } catch {
    return null;
  }
};

const getSafeExternalUrl = (rawUrl: string): string | null => {
  try {
    const url = new URL(rawUrl);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
};

export default function App() {
  // === State Role & Gerbang Masuk ===
  const [role, setRole] = useState<UserRole>('visitor');
  const [isEditorPath, setIsEditorPath] = useState(
    () => window.location.pathname.replace(/\/+$/, '') === '/editor'
  );
  const [restoredVisitorSession] = useState(getSavedVisitorSession);
  const [visitorName, setVisitorName] = useState<string>(restoredVisitorSession?.name || '');
  const [currentVisitorLogId, setCurrentVisitorLogId] = useState<string | null>(
    restoredVisitorSession?.id || null
  );
  const [nameInput, setNameInput] = useState<string>('');
  const [nameError, setNameError] = useState<string>('');
  const [editorPasswordInput, setEditorPasswordInput] = useState('');
  const [editorAuthError, setEditorAuthError] = useState('');
  const [isEditorAuthenticating, setIsEditorAuthenticating] = useState(false);
  const [isCheckingEditorSession, setIsCheckingEditorSession] = useState(
    () => window.location.pathname.replace(/\/+$/, '') === '/editor'
  );
  const [hasEntered, setHasEntered] = useState<boolean>(() => Boolean(restoredVisitorSession));
  const [isTransitioning, setIsTransitioning] = useState<boolean>(false);

  // === State Motion & UI ===
  const [scrollProgress, setScrollProgress] = useState(0);
  const [headerVisible, setHeaderVisible] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const lastScrollYRef = useRef(0);

  // === State Arsip Memori ===
  const [memories, setMemories] = useState<MemoryItem[]>(DEFAULT_MEMORIES);
  const [chapterCovers, setChapterCovers] = useState<ChapterCover[]>(DEFAULT_CHAPTER_COVERS);
  const [lightboxId, setLightboxId] = useState<string | null>(null);
  const [isRecapOpen, setIsRecapOpen] = useState(false);
  const [recapSlideIndex, setRecapSlideIndex] = useState(0);
  const [isRecapPlaying, setIsRecapPlaying] = useState(true);
  const [dataStoreMode, setDataStoreMode] = useState<'loading' | 'cloud' | 'local' | 'unavailable'>('loading');
  const [storageNotice, setStorageNotice] = useState('');
  const [hasLoadedArchive, setHasLoadedArchive] = useState(false);

  // === State Manager Modal (Khusus Editor) ===
  const [isManagerOpen, setIsManagerOpen] = useState<boolean>(false);
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null);
  const [isChapterCoverModalOpen, setIsChapterCoverModalOpen] = useState(false);
  const [editingChapter, setEditingChapter] = useState<ChapterKey | null>(null);
  const [chapterCoverFile, setChapterCoverFile] = useState<File | null>(null);
  const [chapterCoverSrc, setChapterCoverSrc] = useState('');
  const [chapterCoverError, setChapterCoverError] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formDate, setFormDate] = useState('');
  const [formType, setFormType] = useState<MediaType>('photo');
  const [formSrc, setFormSrc] = useState('');
  const [formCaption, setFormCaption] = useState('');
  const [formError, setFormError] = useState('');
  const [localUploadName, setLocalUploadName] = useState('');
  const [localMediaFile, setLocalMediaFile] = useState<File | null>(null);

  // === State Buku Tamu ===
  const [guestMessages, setGuestMessages] = useState<GuestMessage[]>(DEFAULT_MESSAGES);
  const [newMessage, setNewMessage] = useState('');
  const [messageAuthorInput, setMessageAuthorInput] = useState('');
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [messageStatus, setMessageStatus] = useState('');

  // === State Daftar Pengunjung (Khusus Editor) ===
  const [visitorLogs, setVisitorLogs] = useState<VisitorLog[]>([]);
  const [isVisitorsDrawerOpen, setIsVisitorsDrawerOpen] = useState(false);
  const [visitorSearch, setVisitorSearch] = useState('');
  const [visitorFilter, setVisitorFilter] = useState<'all' | 'messaged' | 'silent'>('all');

  // === State Audio Soundtrack ===
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0.5);
  const [progress, setProgress] = useState(0);
  const [audioTracks, setAudioTracks] = useState<LocalAudioTrack[]>([]);
  const [track, setTrack] = useState<TrackInfo>(DEFAULT_TRACK);
  const [activeTrack, setActiveTrack] = useState<TrackInfo>(DEFAULT_TRACK);
  const [visitorTrackOverride, setVisitorTrackOverride] = useState<string | null>(null);
  const [isAudioModalOpen, setIsAudioModalOpen] = useState(false);
  const [audioDraftId, setAudioDraftId] = useState(DEFAULT_TRACK.id);
  const [previewTrack, setPreviewTrack] = useState<TrackInfo>(DEFAULT_TRACK);
  const [isPreviewingAudio, setIsPreviewingAudio] = useState(false);
  const [audioModalError, setAudioModalError] = useState('');
  const [audioPlaybackError, setAudioPlaybackError] = useState('');

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioTracksRef = useRef<LocalAudioTrack[]>([]);
  const trackRef = useRef<TrackInfo>(DEFAULT_TRACK);
  const objectUrlsRef = useRef<string[]>([]);

  const loadArchive = useCallback(async () => {
    try {
      const { tracks: availableTracks } = await requestApi<{ tracks: LocalAudioTrack[] }>(
        '/api/audio-tracks'
      );
      audioTracksRef.current = availableTracks;
      setAudioTracks(availableTracks);
      const archive = await requestApi<{
        memories: MemoryItem[];
        chapterCovers: ChapterCover[];
        messages: GuestMessage[];
        track: TrackInfo;
      }>('/api/archive');
      setMemories(archive.memories);
      setChapterCovers(normalizeChapterCovers(archive.chapterCovers));
      setGuestMessages(archive.messages);
      const savedTrack = normalizeTrackSetting(archive.track, availableTracks);
      trackRef.current = savedTrack;
      setTrack(savedTrack);
      setActiveTrack(resolveTrackSetting(savedTrack, availableTracks));
      setVisitorTrackOverride(null);
      setDataStoreMode('cloud');
      setStorageNotice('');
    } catch (error) {
      if (canUseLocalFallback(error)) {
        setDataStoreMode('local');
        setStorageNotice(
          'TiDB belum dikonfigurasi atau tidak terjangkau. Data saat ini disimpan di browser ini saja.'
        );
        return;
      }
      setDataStoreMode('unavailable');
      setStorageNotice(
        error instanceof Error ? error.message : 'Data arsip gagal dimuat dari TiDB.'
      );
    } finally {
      setHasLoadedArchive(true);
    }
  }, []);

  const loadVisitorLogs = useCallback(async () => {
    try {
      const visitors = await requestApi<VisitorLog[]>('/api/visitors');
      setVisitorLogs(visitors);
    } catch (error) {
      if (canUseLocalFallback(error)) {
        setDataStoreMode('local');
        setStorageNotice(
          'TiDB belum dikonfigurasi atau tidak terjangkau. Log pengunjung hanya tersedia di browser ini.'
        );
        return;
      }
      setStorageNotice(
        error instanceof Error ? error.message : 'Log pengunjung gagal dimuat dari TiDB.'
      );
    }
  }, []);

  // === Inisialisasi Font & Local Fallback ===
  useEffect(() => {
    const id = 'editorial-graduation-fonts';
    if (!document.getElementById(id)) {
      const link = document.createElement('link');
      link.id = id;
      link.rel = 'stylesheet';
      link.href =
        'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400&family=Plus+Jakarta+Sans:wght@300;400;500;600&display=swap';
      document.head.appendChild(link);
    }

    // Muat state lokal untuk fallback cepat
    try {
      const savedMemories = localStorage.getItem(STORAGE_KEYS.MEMORIES);
      if (savedMemories) {
        const parsed = JSON.parse(savedMemories);
        if (Array.isArray(parsed) && parsed.length > 0) setMemories(parsed);
      }
      const savedMessages = localStorage.getItem(STORAGE_KEYS.GUESTBOOK);
      if (savedMessages) {
        const parsed = JSON.parse(savedMessages);
        if (Array.isArray(parsed) && parsed.length > 0) setGuestMessages(parsed);
      }
      const savedVisitors = localStorage.getItem(STORAGE_KEYS.VISITORS);
      if (savedVisitors) {
        const parsed = JSON.parse(savedVisitors);
        if (Array.isArray(parsed)) setVisitorLogs(parsed);
      }
      const savedVisitorId = sessionStorage.getItem(STORAGE_KEYS.VISITOR_SESSION_ID);
      if (savedVisitorId) setCurrentVisitorLogId(savedVisitorId);
      const savedChapterCovers = localStorage.getItem(STORAGE_KEYS.CHAPTER_COVERS);
      if (savedChapterCovers) {
        setChapterCovers(normalizeChapterCovers(JSON.parse(savedChapterCovers)));
      }
      const savedSettings = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      if (savedSettings) {
        const parsed = JSON.parse(savedSettings);
        if (parsed.track) {
          const savedTrack = normalizeTrackSetting(parsed.track, audioTracksRef.current);
          trackRef.current = savedTrack;
          setTrack(savedTrack);
          setActiveTrack(resolveTrackSetting(savedTrack, audioTracksRef.current));
        }
      }
    } catch {
      // Abaikan error localStorage
    }

    return () => {
      audioElRef.current?.pause();
      previewAudioRef.current?.pause();
      objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  useEffect(() => {
    void loadArchive();
  }, [loadArchive]);

  useEffect(() => {
    const handlePopState = () => {
      const nextIsEditorPath = window.location.pathname.replace(/\/+$/, '') === '/editor';
      setIsEditorPath(nextIsEditorPath);
      setHasEntered(false);
      setIsTransitioning(false);
      setRole('visitor');
      setEditorAuthError('');
      if (!nextIsEditorPath) {
        try {
          sessionStorage.removeItem(STORAGE_KEYS.VISITOR_SESSION_ID);
        } catch (error) {
          console.error('Gagal menghapus sesi pengunjung:', error);
        }
        setCurrentVisitorLogId(null);
        void fetch('/api/editor/logout', { method: 'POST' }).catch((error: unknown) => {
          console.error('Gagal mengakhiri sesi editor:', error);
        });
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (!isEditorPath) {
      setIsCheckingEditorSession(false);
      return;
    }
    let active = true;
    setIsCheckingEditorSession(true);

    fetch('/api/editor/session', { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error('Backend lokal tidak merespons.');
        return response.json();
      })
      .then((sessionState: { authenticated: boolean }) => {
        if (active && sessionState.authenticated) {
          setRole('editor');
          setVisitorName('Editor');
          setHasEntered(true);
          void loadVisitorLogs();
        } else if (active) {
          setRole('visitor');
          setHasEntered(false);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setEditorAuthError(
            error instanceof Error
              ? `${error.message} Jalankan aplikasi dengan npm run dev.`
              : 'Backend lokal tidak tersedia. Jalankan aplikasi dengan npm run dev.'
          );
        }
      })
      .finally(() => {
        if (active) setIsCheckingEditorSession(false);
      });

    return () => {
      active = false;
    };
  }, [isEditorPath, loadVisitorLogs]);

  // === Scroll Progress Bar & Scroll-Direction-Aware Header ===
  useEffect(() => {
    if (!hasEntered) return;
    let ticking = false;

    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const currentY = window.scrollY;
          const docHeight = document.documentElement.scrollHeight - window.innerHeight;
          const pct = docHeight > 0 ? Math.min(100, Math.max(0, (currentY / docHeight) * 100)) : 0;
          setScrollProgress(pct);

          if (currentY < 80) {
            setHeaderVisible(true);
          } else if (currentY > lastScrollYRef.current + 6) {
            setHeaderVisible(false);
          } else if (currentY < lastScrollYRef.current - 6) {
            setHeaderVisible(true);
          }
          lastScrollYRef.current = currentY;
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [hasEntered]);

  // === Clip-Path Reveal sekali jalan (IntersectionObserver + unobserve) ===
  useEffect(() => {
    if (!hasEntered) return;
    const targets = document.querySelectorAll('[data-reveal="true"]');
    if (targets.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );

    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [hasEntered, viewMode, memories.length, guestMessages.length]);

  // === Sinkronisasi Audio Lokal ===
  useEffect(() => {
    const effectiveVol = isMuted ? 0 : volume;
    if (audioElRef.current) {
      audioElRef.current.volume = effectiveVol;
      audioElRef.current.muted = isMuted;
    }
  }, [volume, isMuted]);

  const startPlayback = useCallback(() => {
    const audio = audioElRef.current;
    if (!audio) return;
    if (!activeTrack.src) {
      setIsPlaying(false);
      setAudioPlaybackError('Belum ada file audio di folder public/audio.');
      return;
    }
    setAudioPlaybackError('');
    audio.volume = isMuted ? 0 : volume;
    audio.muted = isMuted;
    audio
      .play()
      .then(() => setIsPlaying(true))
      .catch((error: unknown) => {
        setIsPlaying(false);
        setAudioPlaybackError(
          error instanceof DOMException && error.name === 'NotAllowedError'
            ? 'Autoplay diblokir browser. Tekan tombol putar untuk memulai backsound.'
            : 'Audio gagal diputar. Pastikan file MP3 tersedia di folder public/audio.'
        );
      });
  }, [activeTrack.src, isMuted, volume]);

  useEffect(() => {
    const audio = audioElRef.current;
    if (!audio) return;
    audio.load();
    if (!isPlaying) return;
    setAudioPlaybackError('');
    audio
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => {
        setIsPlaying(false);
        setAudioPlaybackError('Audio gagal diputar. Pastikan file MP3 tersedia di folder public/audio.');
      });
  }, [activeTrack.src]);

  const togglePlayback = () => {
    if (isPlaying) {
      audioElRef.current?.pause();
      setIsPlaying(false);
    } else {
      startPlayback();
    }
  };

  // === Pencatatan Kunjungan Pengunjung ===
  const recordVisitorEntry = async (name: string) => {
    try {
      if (dataStoreMode !== 'local') {
        const visitor = await requestApi<VisitorLog>('/api/visitors', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, device: getShortDeviceLabel() }),
        });
        setVisitorLogs((prev) => [visitor, ...prev]);
        setCurrentVisitorLogId(visitor.id);
        sessionStorage.setItem(STORAGE_KEYS.VISITOR_SESSION_ID, visitor.id);
        return;
      }
    } catch (error) {
      setStorageNotice(
        error instanceof Error
          ? `${error.message} Kunjungan ini disimpan di browser.`
          : 'Kunjungan gagal disimpan ke TiDB; data disimpan di browser.'
      );
      if (canUseLocalFallback(error)) setDataStoreMode('local');
    }

    const now = new Date();
    const localEntry: VisitorLog = {
      id: `vis-${Date.now()}`,
      name,
      enteredAt: formatIndoDateTime(now),
      timestamp: now.getTime(),
      device: getShortDeviceLabel(),
      leftMessage: false,
    };
    setVisitorLogs((prev) => {
      const updated = [localEntry, ...prev];
      try {
        localStorage.setItem(STORAGE_KEYS.VISITORS, JSON.stringify(updated));
      } catch (error) {
        console.error('Gagal menyimpan log pengunjung ke browser:', error);
      }
      return updated;
    });
    setCurrentVisitorLogId(localEntry.id);
    try {
      sessionStorage.setItem(STORAGE_KEYS.VISITOR_SESSION_ID, localEntry.id);
    } catch (error) {
      console.error('Gagal menyimpan sesi pengunjung ke browser:', error);
    }
  };

  // === Handler Masuk sebagai Pengunjung ===
  const handleEnterVisitor = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameInput.trim();
    if (!cleaned) {
      setNameError('Tuliskan namamu terlebih dahulu agar halaman ini tahu harus menyapa siapa.');
      return;
    }
    setNameError('');
    setRole('visitor');
    setVisitorName(cleaned);
    try {
      localStorage.setItem(STORAGE_KEYS.VISITOR_NAME, cleaned);
    } catch {}

    await recordVisitorEntry(cleaned);
    startPlayback();

    setIsTransitioning(true);
    window.setTimeout(() => {
      setHasEntered(true);
      setIsTransitioning(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 450);
  };

  // === Handler Login sebagai Editor ===
  const handleEnterEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editorPasswordInput) {
      setEditorAuthError('Masukkan password editor.');
      return;
    }

    setIsEditorAuthenticating(true);
    setEditorAuthError('');
    try {
      const response = await fetch('/api/editor/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: editorPasswordInput }),
      });
      const result: { authenticated?: boolean; error?: string } = await response.json();
      if (!response.ok || !result.authenticated) {
        throw new Error(result.error || 'Password editor tidak cocok.');
      }

      setRole('editor');
      setVisitorName('Editor');
      setEditorPasswordInput('');
      void loadVisitorLogs();
      startPlayback();
      setIsTransitioning(true);
      window.setTimeout(() => {
        setHasEntered(true);
        setIsTransitioning(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }, 450);
    } catch (error) {
      setEditorAuthError(error instanceof Error ? error.message : 'Login editor gagal. Coba lagi.');
    } finally {
      setIsEditorAuthenticating(false);
    }
  };

  const navigateToEditor = () => {
    if (!isEditorPath) window.history.pushState({}, '', '/editor');
    setIsEditorPath(true);
    setIsCheckingEditorSession(true);
    setHasEntered(false);
    setRole('visitor');
    setEditorAuthError('');
    setEditorPasswordInput('');
  };

  const handleExitEditorToVisitor = async () => {
    window.history.pushState({}, '', '/');
    setIsEditorPath(false);
    setIsCheckingEditorSession(false);
    setRole('visitor');
    setHasEntered(false);
    setEditorAuthError('');
    setIsManagerOpen(false);
    setIsAudioModalOpen(false);
    setIsVisitorsDrawerOpen(false);
    try {
      sessionStorage.removeItem(STORAGE_KEYS.VISITOR_SESSION_ID);
    } catch (error) {
      console.error('Gagal menghapus sesi pengunjung:', error);
    }
    setCurrentVisitorLogId(null);
    try {
      const response = await fetch('/api/editor/logout', { method: 'POST' });
      if (!response.ok) throw new Error('Backend lokal gagal mengakhiri sesi editor.');
    } catch (error) {
      console.error('Gagal mengakhiri sesi editor:', error);
    }
  };

  const handleChangeVisitorName = () => {
    try {
      sessionStorage.removeItem(STORAGE_KEYS.VISITOR_SESSION_ID);
      localStorage.removeItem(STORAGE_KEYS.VISITOR_NAME);
    } catch (error) {
      console.error('Gagal menghapus data sesi pengunjung:', error);
    }
    setCurrentVisitorLogId(null);
    setNameInput('');
    setHasEntered(false);
  };

  // === Filter & Lightbox ===
  const filteredMemories = useMemo(() => {
    return memories.filter((memory) => !memory.isPlaceholder);
  }, [memories]);
  const recapPhotos = useMemo(
    () =>
      memories
        .filter((memory) => memory.type === 'photo' && !memory.isPlaceholder)
        .slice()
        .sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0)),
    [memories]
  );
  const recapSlides = useMemo<RecapSlide[]>(() => {
    const photoSlides = recapPhotos.map((memory) => ({
      id: `memory-${memory.id}`,
      kind: 'memory' as const,
      memory,
    }));
    const messageSlides = guestMessages
      .slice()
      .sort((a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0))
      .slice(0, 3)
      .map((message) => ({
        id: `message-${message.id}`,
        kind: 'message' as const,
        message,
      }));
    return [
      { id: 'recap-cover', kind: 'cover' },
      ...photoSlides,
      ...messageSlides,
      { id: 'recap-closing', kind: 'closing' },
    ];
  }, [recapPhotos, guestMessages]);
  const activeRecapSlide = recapSlides[recapSlideIndex];

  const activeLightboxIndex = useMemo(
    () => filteredMemories.findIndex((m) => m.id === lightboxId),
    [filteredMemories, lightboxId]
  );
  const activeLightboxItem = activeLightboxIndex >= 0 ? filteredMemories[activeLightboxIndex] : null;

  const goPrevLightbox = useCallback(() => {
    if (activeLightboxIndex < 0 || filteredMemories.length === 0) return;
    const prevIdx = (activeLightboxIndex - 1 + filteredMemories.length) % filteredMemories.length;
    setLightboxId(filteredMemories[prevIdx].id);
  }, [activeLightboxIndex, filteredMemories]);

  const goNextLightbox = useCallback(() => {
    if (activeLightboxIndex < 0 || filteredMemories.length === 0) return;
    const nextIdx = (activeLightboxIndex + 1) % filteredMemories.length;
    setLightboxId(filteredMemories[nextIdx].id);
  }, [activeLightboxIndex, filteredMemories]);

  useEffect(() => {
    if (!lightboxId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxId(null);
      if (e.key === 'ArrowLeft') goPrevLightbox();
      if (e.key === 'ArrowRight') goNextLightbox();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxId, goPrevLightbox, goNextLightbox]);

  useEffect(() => {
    if (!isRecapOpen || !isRecapPlaying) return;
    if (recapSlideIndex >= recapSlides.length - 1) {
      setIsRecapPlaying(false);
      return;
    }
    const timer = window.setTimeout(
      () => setRecapSlideIndex((current) => Math.min(current + 1, recapSlides.length - 1)),
      6200
    );
    return () => window.clearTimeout(timer);
  }, [isRecapOpen, isRecapPlaying, recapSlideIndex, recapSlides.length]);

  useEffect(() => {
    if (!isRecapOpen) return;
    const handleRecapKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsRecapOpen(false);
      if (event.key === 'ArrowLeft') {
        setRecapSlideIndex((current) => Math.max(0, current - 1));
      }
      if (event.key === 'ArrowRight') {
        setRecapSlideIndex((current) => Math.min(recapSlides.length - 1, current + 1));
      }
    };
    window.addEventListener('keydown', handleRecapKeydown);
    return () => window.removeEventListener('keydown', handleRecapKeydown);
  }, [isRecapOpen, recapSlides.length]);

  const openRecap = () => {
    setRecapSlideIndex(0);
    setIsRecapPlaying(true);
    setIsRecapOpen(true);
  };

  // === CRUD Momen (Khusus Editor) ===
  const openChapterCoverEditor = (chapter: ChapterKey) => {
    if (role !== 'editor') return;
    const cover = chapterCovers.find((item) => item.chapter === chapter);
    setEditingChapter(chapter);
    setChapterCoverFile(null);
    setChapterCoverSrc(
      cover?.src.startsWith('data:image/svg+xml') ? '' : cover?.src ?? ''
    );
    setChapterCoverError('');
    setIsChapterCoverModalOpen(true);
  };

  const handleChapterCoverUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 50 * 1024 * 1024) {
      setChapterCoverError('Pilih file gambar dengan ukuran maksimal 50 MB.');
      event.target.value = '';
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    objectUrlsRef.current.push(objectUrl);
    setChapterCoverFile(file);
    setChapterCoverSrc(objectUrl);
    setChapterCoverError('');
  };

  const handleSaveChapterCover = async (event: React.FormEvent) => {
    event.preventDefault();
    if (role !== 'editor' || !editingChapter) return;
    if (!chapterCoverFile && !chapterCoverSrc.trim()) {
      setChapterCoverError('Pilih foto atau masukkan URL gambar.');
      return;
    }

    let savedCover: ChapterCover | null = null;
    let warning = '';
    let isLocalSave = dataStoreMode === 'local';
    if (dataStoreMode !== 'local') {
      try {
        const body = new FormData();
        body.append('chapter', editingChapter);
        if (chapterCoverFile) body.append('file', chapterCoverFile);
        else body.append('src', chapterCoverSrc.trim());
        const response = await requestApi<{ cover: ChapterCover; warning?: string }>(
          '/api/chapter-covers',
          { method: 'PUT', body }
        );
        savedCover = response.cover;
        warning = response.warning || '';
      } catch (error) {
        if (!canUseLocalFallback(error)) {
          setChapterCoverError(
            error instanceof Error ? error.message : 'Foto sampul bab gagal disimpan.'
          );
          return;
        }
        isLocalSave = true;
        setDataStoreMode('local');
      }
    }

    const nextCover: ChapterCover = savedCover ?? {
      chapter: editingChapter,
      src: chapterCoverSrc.trim(),
    };
    const updatedCovers = normalizeChapterCovers([
      ...chapterCovers.filter((item) => item.chapter !== editingChapter),
      nextCover,
    ]);
    setChapterCovers(updatedCovers);
    let persistenceError = '';
    if (!isLocalSave || !chapterCoverFile) {
      try {
        localStorage.setItem(STORAGE_KEYS.CHAPTER_COVERS, JSON.stringify(updatedCovers));
      } catch (error) {
        console.error('Gagal menyimpan foto sampul bab ke browser:', error);
        persistenceError = 'Sampul tampil saat ini, tetapi browser gagal menyimpannya secara lokal.';
      }
    }
    setStorageNotice(
      warning ||
        persistenceError ||
        (isLocalSave
          ? chapterCoverFile
            ? 'TiDB tidak tersedia. File sampul hanya tampil sampai halaman ini ditutup dan belum tersimpan.'
            : 'Sampul bab hanya tersimpan di browser ini karena TiDB tidak tersedia.'
          : '')
    );
    setIsChapterCoverModalOpen(false);
    setEditingChapter(null);
    setChapterCoverFile(null);
    setChapterCoverSrc('');
    setChapterCoverError('');
  };

  const resetManagerForm = () => {
    setEditingMemoryId(null);
    setFormTitle('');
    setFormDate('');
    setFormType('photo');
    setFormSrc('');
    setFormCaption('');
    setFormError('');
    setLocalUploadName('');
    setLocalMediaFile(null);
  };

  const openEditMemory = (item: MemoryItem) => {
    if (role !== 'editor') return;
    setEditingMemoryId(item.id);
    setFormTitle(item.title);
    setFormDate(item.date);
    setFormType(item.type);
    setFormSrc(item.isPlaceholder ? '' : item.src);
    setFormCaption(item.caption);
    setFormError('');
    setLocalUploadName('');
    setLocalMediaFile(null);
  };

  const handleLocalMediaUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^(image|video)\//i.test(file.type) || file.size > 50 * 1024 * 1024) {
      setFormError('Pilih file gambar/video dengan ukuran maksimal 50 MB.');
      e.target.value = '';
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    objectUrlsRef.current.push(objectUrl);
    setLocalMediaFile(file);
    setFormSrc(objectUrl);
    setLocalUploadName(file.name);
    setFormType(file.type.startsWith('video/') ? 'video' : 'photo');
    setFormError('');
  };

  const handleSaveMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (role !== 'editor') return;
    if (!formTitle.trim() || !formSrc.trim()) {
      setFormError('Judul momen dan file/URL foto atau video wajib diisi.');
      return;
    }

    const payload: Omit<MemoryItem, 'id'> = {
      title: formTitle.trim(),
      date: formDate.trim() || formatIndoDateOnly(new Date()),
      chapter: 'Galeri',
      type: formType,
      src: formSrc.trim(),
      caption: formCaption.trim() || 'Sebuah kenangan yang layak disimpan.',
      isPlaceholder: false,
      createdAt: Date.now(),
    };

    try {
      if (dataStoreMode !== 'local') {
        const body = new FormData();
        body.append('title', payload.title);
        body.append('date', payload.date);
        body.append('chapter', payload.chapter);
        body.append('type', payload.type);
        body.append('caption', payload.caption);
        if (localMediaFile) body.append('file', localMediaFile);
        else body.append('src', payload.src);
        const saved = await requestApi<MemoryItem>(
          editingMemoryId ? `/api/memories/${editingMemoryId}` : '/api/memories',
          { method: editingMemoryId ? 'PUT' : 'POST', body }
        );
        setMemories((prev) =>
          editingMemoryId
            ? prev.map((memory) => (memory.id === editingMemoryId ? saved : memory))
            : [saved, ...prev]
        );
        setStorageNotice('');
        resetManagerForm();
        return;
      }
    } catch (error) {
      if (!canUseLocalFallback(error)) {
        setFormError(error instanceof Error ? error.message : 'Momen gagal disimpan.');
        return;
      }
      setDataStoreMode('local');
      setStorageNotice('TiDB belum tersedia. Perubahan momen ini hanya tersimpan di browser ini.');
    }

    setMemories((prev) => {
      const updated = editingMemoryId
        ? prev.map((memory) =>
            memory.id === editingMemoryId ? { id: editingMemoryId, ...payload } : memory
          )
        : [{ id: `mem-${Date.now()}`, ...payload }, ...prev];
      try {
        const serializable = updated.map((memory) =>
          memory.src.startsWith('blob:')
            ? { ...memory, src: createPlaceholderSvg(memory.title, 'File lokal') }
            : memory
        );
        localStorage.setItem(STORAGE_KEYS.MEMORIES, JSON.stringify(serializable));
      } catch (error) {
        console.error('Gagal menyimpan momen ke browser:', error);
      }
      return updated;
    });
    resetManagerForm();
  };

  const handleDeleteMemory = async (id: string) => {
    if (role !== 'editor') return;
    try {
      if (dataStoreMode !== 'local') {
        await requestApi<void>(`/api/memories/${id}`, { method: 'DELETE' });
        setStorageNotice('');
      }
    } catch (error) {
      if (!canUseLocalFallback(error)) {
        setStorageNotice(error instanceof Error ? error.message : 'Momen gagal dihapus.');
        return;
      }
      setDataStoreMode('local');
      setStorageNotice('TiDB belum tersedia. Penghapusan momen ini hanya berlaku di browser ini.');
    }
    setMemories((prev) => {
      const updated = prev.filter((m) => m.id !== id);
      try {
        localStorage.setItem(STORAGE_KEYS.MEMORIES, JSON.stringify(updated));
      } catch {}
      return updated;
    });
    if (editingMemoryId === id) resetManagerForm();
  };

  // === Pengaturan Soundtrack (Khusus Editor) ===
  const saveTrackSetting = async (newTrack: TrackInfo) => {
    if (role === 'editor' && dataStoreMode !== 'local') {
      try {
        await requestApi<{ track: TrackInfo }>('/api/settings/track', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ track: newTrack }),
        });
        setStorageNotice('');
      } catch (error) {
        if (!canUseLocalFallback(error)) throw error;
        setDataStoreMode('local');
        setStorageNotice('TiDB belum tersedia. Pengaturan soundtrack hanya tersimpan di browser ini.');
      }
    }

    trackRef.current = newTrack;
    setTrack(newTrack);
    setActiveTrack(resolveTrackSetting(newTrack, audioTracksRef.current));
    setVisitorTrackOverride(null);
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify({ track: newTrack }));
    } catch (error) {
      console.error('Gagal menyimpan pengaturan soundtrack ke browser:', error);
    }
  };

  useEffect(() => {
    if (role !== 'editor' || !hasEntered || !hasLoadedArchive) return;
    let active = true;
    let isScanning = false;

    const scanAudioFolder = async () => {
      if (isScanning) return;
      isScanning = true;
      try {
        const { tracks: latestTracks } = await requestApi<{ tracks: LocalAudioTrack[] }>(
          '/api/audio-tracks',
          { cache: 'no-store' }
        );
        if (!active) return;
        audioTracksRef.current = latestTracks;
        setAudioTracks(latestTracks);

        const savedLibrary = localStorage.getItem(STORAGE_KEYS.AUDIO_LIBRARY);
        const previousSignatures = savedLibrary
          ? (JSON.parse(savedLibrary) as Record<string, string>)
          : null;
        const changedTracks = previousSignatures
          ? latestTracks.filter((item) => previousSignatures[item.id] !== item.signature)
          : [];
        const selectedTrackRemoved =
          trackRef.current.mode === 'local' &&
          !latestTracks.some((item) => item.id === trackRef.current.id);

        if (changedTracks.length > 0) {
          await saveTrackSetting(createTrackSetting(changedTracks[0].id, latestTracks));
          setStorageNotice(`Backsound otomatis diganti ke ${changedTracks[0].judul}.`);
        } else if (
          !previousSignatures &&
          latestTracks.length > 0 &&
          trackRef.current.mode === 'random'
        ) {
          await saveTrackSetting(createTrackSetting(latestTracks[0].id, latestTracks));
          setStorageNotice(`Backsound otomatis dipilih: ${latestTracks[0].judul}.`);
        } else if (selectedTrackRemoved) {
          await saveTrackSetting(DEFAULT_TRACK);
          setStorageNotice('File soundtrack yang dipilih tidak ditemukan; pilihan diatur ke Acak.');
        }

        const nextSignatures = Object.fromEntries(
          latestTracks.map((item) => [item.id, item.signature])
        );
        localStorage.setItem(STORAGE_KEYS.AUDIO_LIBRARY, JSON.stringify(nextSignatures));
      } catch (error) {
        if (active) {
          setStorageNotice(
            error instanceof Error ? `Deteksi file audio gagal: ${error.message}` : 'Deteksi file audio gagal.'
          );
        }
      } finally {
        isScanning = false;
      }
    };

    void scanAudioFolder();
    const intervalId = window.setInterval(() => {
      void scanAudioFolder();
    }, 2500);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [role, hasEntered, hasLoadedArchive]);

  const handlePreviewAudio = () => {
    const audio = previewAudioRef.current;
    if (!audio) return;
    if (isPreviewingAudio) {
      audio.pause();
      setIsPreviewingAudio(false);
      return;
    }
    if (!previewTrack.src) {
      setAudioModalError('Belum ada file audio di folder public/audio.');
      return;
    }
    setAudioModalError('');
    audio.currentTime = 0;
    audio
      .play()
      .then(() => setIsPreviewingAudio(true))
      .catch(() => {
        setIsPreviewingAudio(false);
        setAudioModalError('Preview gagal. Pastikan MP3 tersedia di folder public/audio.');
      });
  };

  const handleSaveAudioSelection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (role !== 'editor') return;
    const newTrack = createTrackSetting(audioDraftId, audioTracks);
    try {
      await saveTrackSetting(newTrack);
    } catch (error) {
      setAudioModalError(error instanceof Error ? error.message : 'Pengaturan soundtrack gagal disimpan.');
      return;
    }
    previewAudioRef.current?.pause();
    setIsPreviewingAudio(false);
    setProgress(0);
    setIsAudioModalOpen(false);
    setAudioModalError('');
  };

  const handleOpenAudioSettings = () => {
    if (role !== 'editor') return;
    setAudioDraftId(track.id);
    setPreviewTrack(resolveTrackSetting(track, audioTracks));
    setAudioModalError('');
    setIsPreviewingAudio(false);
    previewAudioRef.current?.pause();
    setIsAudioModalOpen(true);
  };

  const handleVisitorTrackChange = (id: string) => {
    setVisitorTrackOverride(id);
    setActiveTrack(resolveTrackSetting(createTrackSetting(id, audioTracks), audioTracks));
    setProgress(0);
    setAudioPlaybackError('');
  };

  // === Buku Tamu (Pengunjung dapat menulis; Editor dapat mengelola semua pesan) ===
  const resetMessageEditor = () => {
    setEditingMessageId(null);
    setMessageAuthorInput('');
    setNewMessage('');
    setMessageStatus('');
  };

  const openEditMessage = (entry: GuestMessage) => {
    if (role !== 'editor') return;
    setEditingMessageId(entry.id);
    setMessageAuthorInput(entry.author);
    setNewMessage(entry.message);
    setMessageStatus('');
    document.getElementById('guestbook-message')?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  };

  const handlePostMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = newMessage.trim();
    const author =
      role === 'editor'
        ? messageAuthorInput.trim() || visitorName || 'Editor'
        : visitorName || 'Tamu';
    if (!content) {
      setMessageStatus('Tulis isi pesan terlebih dahulu.');
      return;
    }
    if (content.length > 5000) {
      setMessageStatus('Pesan maksimal 5.000 karakter.');
      return;
    }
    if (!author || author.length > 100) {
      setMessageStatus('Nama penulis maksimal 100 karakter.');
      return;
    }
    const now = new Date();
    const entryData: Omit<GuestMessage, 'id'> = {
      author,
      message: content,
      createdAt: formatIndoDateOnly(now),
      timestamp: now.getTime(),
    };

    let savedEntry: GuestMessage | null = null;
    try {
      if (dataStoreMode !== 'local') {
        savedEntry = await requestApi<GuestMessage>(
          editingMessageId ? `/api/messages/${editingMessageId}` : '/api/messages',
          {
            method: editingMessageId ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              author: entryData.author,
              message: entryData.message,
              ...(role === 'visitor' && !editingMessageId
                ? { visitorId: currentVisitorLogId }
                : {}),
            }),
          }
        );
        setStorageNotice('');
      }
    } catch (error) {
      if (!canUseLocalFallback(error)) {
        setMessageStatus(error instanceof Error ? error.message : 'Pesan gagal disimpan.');
        return;
      }
      setDataStoreMode('local');
      setStorageNotice('TiDB belum tersedia. Pesan ini hanya tersimpan di browser ini.');
    }
    const localEntry: GuestMessage = savedEntry || {
      id: editingMessageId || `msg-${Date.now()}`,
      ...entryData,
    };
    setGuestMessages((prev) => {
      const updated = editingMessageId
        ? prev.map((existing) =>
            existing.id === editingMessageId
              ? {
                  ...existing,
                  ...localEntry,
                  createdAt: existing.createdAt,
                  timestamp: existing.timestamp,
                }
              : existing
          )
        : [localEntry, ...prev];
      try {
        localStorage.setItem(STORAGE_KEYS.GUESTBOOK, JSON.stringify(updated));
      } catch (error) {
        console.error('Gagal menyimpan pesan ke browser:', error);
      }
      return updated;
    });
    if (role === 'visitor' && !editingMessageId && currentVisitorLogId) {
      setVisitorLogs((prev) => {
        const updated = prev.map((v) =>
          v.id === currentVisitorLogId ? { ...v, leftMessage: true } : v
        );
        try {
          localStorage.setItem(STORAGE_KEYS.VISITORS, JSON.stringify(updated));
        } catch (error) {
          console.error('Gagal memperbarui log pengunjung di browser:', error);
        }
        return updated;
      });
    }

    setNewMessage('');
    setMessageAuthorInput('');
    setEditingMessageId(null);
    setMessageStatus(
      `${editingMessageId ? 'Perubahan pesan' : 'Pesan'} telah tersimpan ${
        savedEntry ? 'di arsip bersama.' : 'di browser ini.'
      }`
    );
    window.setTimeout(() => setMessageStatus(''), 3500);
  };

  const handleDeleteMessage = async (id: string) => {
    if (role !== 'editor') return;
    try {
      if (dataStoreMode !== 'local') {
        await requestApi<void>(`/api/messages/${id}`, { method: 'DELETE' });
        setStorageNotice('');
      }
    } catch (error) {
      if (!canUseLocalFallback(error)) {
        setStorageNotice(error instanceof Error ? error.message : 'Pesan gagal dihapus.');
        return;
      }
      setDataStoreMode('local');
      setStorageNotice('TiDB belum tersedia. Penghapusan pesan ini hanya berlaku di browser ini.');
    }
    if (editingMessageId === id) resetMessageEditor();
    setGuestMessages((prev) => {
      const updated = prev.filter((m) => m.id !== id);
      try {
        localStorage.setItem(STORAGE_KEYS.GUESTBOOK, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  // === Pengunjung Analytics & Log (Khusus Editor) ===
  const handleDeleteVisitorLog = async (id: string) => {
    if (role !== 'editor') return;
    try {
      if (dataStoreMode !== 'local') {
        await requestApi<void>(`/api/visitors/${id}`, { method: 'DELETE' });
        setStorageNotice('');
      }
    } catch (error) {
      if (!canUseLocalFallback(error)) {
        setStorageNotice(error instanceof Error ? error.message : 'Log pengunjung gagal dihapus.');
        return;
      }
      setDataStoreMode('local');
      setStorageNotice('TiDB belum tersedia. Penghapusan log ini hanya berlaku di browser ini.');
    }
    setVisitorLogs((prev) => {
      const updated = prev.filter((v) => v.id !== id);
      try {
        localStorage.setItem(STORAGE_KEYS.VISITORS, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const handleExportVisitorsCsv = () => {
    if (role !== 'editor' || visitorLogs.length === 0) return;
    const header = ['Nama Pengunjung', 'Waktu Masuk', 'Perangkat', 'Status Pesan'];
    const rows = visitorLogs.map((v) => [
      `"${v.name.replace(/"/g, '""')}"`,
      `"${v.enteredAt}"`,
      `"${v.device}"`,
      v.leftMessage ? '"Sudah Tulis Pesan"' : '"Belum Tulis Pesan"',
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `daftar-pengunjung-arsip-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const uniqueVisitorCount = useMemo(() => {
    const set = new Set(visitorLogs.map((v) => v.name.trim().toLowerCase()));
    return set.size;
  }, [visitorLogs]);

  const filteredVisitors = useMemo(() => {
    return visitorLogs.filter((v) => {
      const matchesSearch = v.name.toLowerCase().includes(visitorSearch.trim().toLowerCase());
      if (!matchesSearch) return false;
      if (visitorFilter === 'messaged') return v.leftMessage;
      if (visitorFilter === 'silent') return !v.leftMessage;
      return true;
    });
  }, [visitorLogs, visitorSearch, visitorFilter]);

  const renderMediaContent = (item: MemoryItem, isLightbox = false) => {
    const ytEmbed = getYouTubeEmbedUrl(item.src);
    if (ytEmbed) {
      return (
        <iframe
          src={ytEmbed}
          title={item.title}
          className={
            isLightbox ? 'w-full h-[60vh] md:h-[70vh] bg-[#0a0a09]' : 'w-full h-full object-cover'
          }
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      );
    }

    const socialLink = getSocialMediaLink(item.src);
    if (socialLink) {
      if (socialLink.embedUrl) {
        return (
          <iframe
            src={socialLink.embedUrl}
            title={`${item.title} — ${socialLink.provider}`}
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            allow="encrypted-media; picture-in-picture"
            allowFullScreen
            className={
              isLightbox
                ? 'h-[60vh] w-full max-w-3xl bg-[#151517] md:h-[70vh]'
                : 'h-full w-full bg-[#151517]'
            }
          />
        );
      }

      return (
        <div
          className={`flex w-full flex-col items-center justify-center gap-2 bg-[#151517] px-5 text-center ${
            isLightbox ? 'min-h-[40vh] max-w-3xl' : 'h-full'
          }`}
        >
          <ExternalLink className="h-6 w-6 text-[#C8B28E]" strokeWidth={1.5} />
          <span className="font-serif-ed text-xl text-[#f2eee6]">{socialLink.provider}</span>
          <span className="text-xs text-[#8c877d]">Buka postingan melalui tautan sumber.</span>
        </div>
      );
    }

    if (item.type === 'link') {
      return (
        <div
          className={`flex w-full flex-col items-center justify-center gap-2 bg-[#151517] px-5 text-center ${
            isLightbox ? 'min-h-[40vh] max-w-3xl' : 'h-full'
          }`}
        >
          <ExternalLink className="h-6 w-6 text-[#C8B28E]" strokeWidth={1.5} />
          <span className="font-serif-ed text-xl text-[#f2eee6]">Tautan media sosial</span>
          <span className="text-xs text-[#8c877d]">Buka postingan melalui tautan sumber.</span>
        </div>
      );
    }

    if (item.type === 'video') {
      return (
        <video
          src={item.src}
          controls={isLightbox}
          muted={!isLightbox}
          playsInline
          className={
            isLightbox ? 'max-h-[72vh] w-auto mx-auto bg-[#0a0a09]' : 'w-full h-full object-cover'
          }
        />
      );
    }
    return (
      <img
        src={item.src}
        alt={item.title}
        onLoad={(e) => e.currentTarget.classList.add('is-loaded')}
        className={
          isLightbox
            ? 'max-h-[72vh] max-w-full w-auto mx-auto object-contain'
            : 'media-zoom w-full h-full object-cover'
        }
      />
    );
  };

  const renderSocialSourceLink = (
    rawUrl: string,
    lightbox = false,
    allowAnyExternalUrl = false
  ) => {
    const socialLink = getSocialMediaLink(rawUrl);
    const href = socialLink?.href ?? (allowAnyExternalUrl ? getSafeExternalUrl(rawUrl) : null);
    if (!href) return null;
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={`absolute z-20 inline-flex items-center gap-1.5 border border-white/20 bg-[#0F0F10]/90 px-3 py-2 text-[10px] uppercase tracking-[0.12em] text-[#eae6de] transition-colors hover:border-[#C8B28E] hover:text-[#C8B28E] ${
          lightbox ? 'bottom-4 right-4' : 'bottom-3 left-3'
        }`}
      >
        <ExternalLink className="h-3 w-3" />
        {socialLink ? `Buka di ${socialLink.provider}` : 'Buka tautan'}
      </a>
    );
  };

  return (
    <div
      className="min-h-screen bg-[#0F0F10] text-[#eae6de] selection:bg-[#C8B28E]/30 selection:text-[#f5f2eb]"
      style={{ fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif" }}
    >
      {/* CSS Motion System 60fps & Editorial Tokens */}
      <style>{`
        :root {
          --ease-out: cubic-bezier(0.22, 1, 0.36, 1);
          --ease-in-out: cubic-bezier(0.65, 0, 0.35, 1);
          --ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
          --dur-fast: 180ms;
          --dur-base: 380ms;
          --dur-slow: 680ms;
        }
        html {
          scroll-behavior: smooth;
          background: #0F0F10;
        }
        body {
          overflow-x: clip;
          background: #0F0F10;
        }
        button, input, textarea, select {
          -webkit-tap-highlight-color: transparent;
        }
        button {
          touch-action: manipulation;
        }
        button:active {
          transform: scale(0.985);
        }
        button, input, textarea, select {
          transition-property: border-color, color, background-color, opacity, transform;
          transition-duration: var(--dur-fast);
          transition-timing-function: var(--ease-out);
        }
        .font-serif-ed {
          font-family: 'Cormorant Garamond', Georgia, serif;
        }
        .tabular-nums {
          font-variant-numeric: tabular-nums;
        }
        @keyframes maskedLineUp {
          from { opacity: 0; transform: translateY(105%); }
          to { opacity: 1; transform: translateY(0); }
        }
        .mask-line {
          overflow: hidden;
          display: block;
        }
        .mask-line > span {
          display: block;
          animation: maskedLineUp var(--dur-slow) var(--ease-out) both;
        }
        .mask-line:nth-child(2) > span {
          animation-delay: 70ms;
        }
        .mask-line:nth-child(3) > span {
          animation-delay: 140ms;
        }
        .gate-card {
          animation: panelIn var(--dur-base) var(--ease-out) both;
          box-shadow: 0 24px 80px rgba(0, 0, 0, 0.24);
        }
        @keyframes panelIn {
          from { opacity: 0; transform: translateY(12px) scale(0.985); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .modal-panel {
          animation: panelIn var(--dur-base) var(--ease-out) both;
        }
        .modal-backdrop {
          animation: backdropIn var(--dur-fast) var(--ease-out) both;
        }
        @keyframes backdropIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        [data-reveal="true"] {
          opacity: 0;
          clip-path: inset(8% 0 0 0);
          transform: translateY(18px);
          transition:
            opacity var(--dur-slow) var(--ease-out),
            clip-path var(--dur-slow) var(--ease-out),
            transform var(--dur-slow) var(--ease-out);
        }
        [data-reveal="true"].is-revealed {
          opacity: 1;
          clip-path: inset(0 0 0 0);
          transform: translateY(0);
        }
        @media (hover: hover) and (pointer: fine) {
          .group:hover .media-zoom {
            transform: scale(1.035);
          }
          .memory-card .memory-image {
            border-color: rgba(200, 178, 142, 0.38);
          }
          .memory-card .memory-title {
            transform: translateX(4px);
            color: #f5f2eb;
          }
        }
        .media-zoom {
          opacity: 0;
          transition: transform var(--dur-slow) var(--ease-out);
        }
        .media-zoom.is-loaded {
          opacity: 1;
          transition:
            transform var(--dur-slow) var(--ease-out),
            opacity var(--dur-base) var(--ease-out);
        }
        .memory-image,
        .memory-title,
        .memory-card {
          transition:
            transform var(--dur-base) var(--ease-out),
            border-color var(--dur-fast) var(--ease-out),
            color var(--dur-fast) var(--ease-out);
        }
        .filmstrip-scroll {
          scroll-snap-type: x mandatory;
          -webkit-overflow-scrolling: touch;
          scrollbar-width: none;
        }
        .filmstrip-scroll::-webkit-scrollbar {
          display: none;
        }
        .filmstrip-item {
          scroll-snap-align: center;
          transition: transform var(--dur-base) var(--ease-out);
        }
        .filmstrip-item:active {
          transform: scale(0.985);
        }
        @keyframes recapSlideEnter {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes recapImageEnter {
          from {
            opacity: 0.55;
            transform: scale(1.035);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
        @keyframes recapProgress {
          to {
            transform: scaleX(1);
          }
        }
        .recap-slide-enter {
          animation: recapSlideEnter 520ms var(--ease-out) both;
        }
        .recap-slide-enter img {
          animation: recapImageEnter 900ms var(--ease-out) both;
        }
        .recap-progress-active {
          animation: recapProgress 6200ms linear both;
        }
        @media (prefers-reduced-motion: reduce) {
          *, *::before, *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
            scroll-behavior: auto !important;
          }
          [data-reveal="true"] {
            opacity: 1 !important;
            clip-path: none !important;
            transform: none !important;
          }
        }
      `}</style>

      {/* Pemutar dan preview menggunakan aset MP3 lokal dari public/audio. */}
      <audio
        ref={audioElRef}
        src={activeTrack.src}
        preload="none"
        loop
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          if (el.duration && Number.isFinite(el.duration)) {
            setProgress((el.currentTime / el.duration) * 100);
          }
        }}
        onError={() => {
          setIsPlaying(false);
          setAudioPlaybackError('Audio gagal dimuat. Pastikan MP3 tersedia di folder public/audio.');
        }}
      />
      <audio
        ref={previewAudioRef}
        src={previewTrack.src}
        preload="none"
        onEnded={() => setIsPreviewingAudio(false)}
        onError={() => {
          setIsPreviewingAudio(false);
          setAudioModalError('Preview gagal dimuat. Pastikan MP3 tersedia di folder public/audio.');
        }}
      />

      {/* Scroll Progress Bar 2px di tepi paling atas */}
      {hasEntered && (
        <div className="fixed top-0 left-0 right-0 z-50 h-[2px] bg-transparent pointer-events-none">
          <div
            className="h-full origin-left bg-[#C8B28E]"
            style={{ transform: `scaleX(${scrollProgress / 100})` }}
          />
        </div>
      )}

      {/* =========================================================
          1. GERBANG MASUK DUA ROLE (PENGUNJUNG & EDITOR)
         ========================================================= */}
      {!hasEntered && isCheckingEditorSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F0F10] px-6">
          <p role="status" className="text-sm text-[#9c978d]">
            Memeriksa sesi editor…
          </p>
        </div>
      )}

      {!hasEntered && !isCheckingEditorSession && (
        <div
          className={`modal-backdrop fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0F0F10] px-6 transition-opacity duration-500 ${
            isTransitioning ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <div className="gate-card w-full max-w-md border border-[rgba(255,255,255,0.09)] bg-[#151517] p-8 md:p-11">
            <p className="text-[11px] uppercase tracking-[0.26em] text-[#C8B28E] mb-6 tabular-nums">
              Arsip Kelulusan · 2025–2026
            </p>

            {isEditorPath ? (
              <>
                <h1 className="font-serif-ed text-3xl md:text-4xl font-normal leading-[1.18] text-[#f2eee6] mb-4">
                  <span className="mask-line">
                    <span>Akses khusus editor.</span>
                  </span>
                </h1>
                <p className="text-sm text-[#9c978d] leading-relaxed mb-7">
                  Masukkan password untuk mengelola arsip ini.
                </p>

                <form onSubmit={handleEnterEditor} className="space-y-5">
                  <div>
                    <label className="sr-only" htmlFor="editor-password">
                      Password editor
                    </label>
                    <input
                      id="editor-password"
                      type="password"
                      autoComplete="current-password"
                      autoFocus
                      required
                      value={editorPasswordInput}
                      onChange={(e) => {
                        setEditorPasswordInput(e.target.value);
                        if (editorAuthError) setEditorAuthError('');
                      }}
                      placeholder="Password editor"
                      className="w-full border-b border-[rgba(255,255,255,0.18)] bg-transparent py-3 text-base text-[#f2eee6] placeholder:text-[#5c5952] focus:border-[#C8B28E] focus:outline-none"
                    />
                  </div>
                  {editorAuthError && (
                    <p role="alert" className="text-xs leading-relaxed text-[#d19a8a]">
                      {editorAuthError}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={isEditorAuthenticating}
                    className="w-full border border-[#C8B28E] bg-[#C8B28E]/10 py-3.5 text-xs uppercase tracking-[0.2em] text-[#e5d5b8] hover:bg-[#C8B28E] hover:text-[#0F0F10] disabled:cursor-wait disabled:opacity-60"
                  >
                    {isEditorAuthenticating ? 'Memverifikasi…' : 'Masuk sebagai Editor'}
                  </button>
                </form>
                <button
                  type="button"
                  onClick={() => void handleExitEditorToVisitor()}
                  className="mt-6 text-xs text-[#8c877d] underline-offset-4 hover:text-[#C8B28E] hover:underline"
                >
                  Kembali ke halaman pengunjung
                </button>
              </>
            ) : (
              <>
                <h1 className="font-serif-ed text-3xl md:text-4xl font-normal leading-[1.18] text-[#f2eee6] mb-4">
                  <span className="mask-line">
                    <span>Masukkan namamu sebelum</span>
                  </span>
                  <span className="mask-line">
                    <span>membuka arsip ini.</span>
                  </span>
                </h1>

                <p className="text-sm text-[#9c978d] leading-relaxed mb-8">
                    Persembahan kenangan dari kami, para murid yang telah lulus, untuk seluruh Bapak dan Ibu Guru. Masukkan namamu untuk membuka arsip dan meninggalkan jejak kunjungan.
                </p>

                <form onSubmit={handleEnterVisitor} className="space-y-5">
                  <div>
                    <label htmlFor="visitor-name" className="sr-only">
                      Nama lengkap atau panggilan
                    </label>
                    <input
                      id="visitor-name"
                      type="text"
                      autoFocus
                      value={nameInput}
                      onChange={(e) => {
                        setNameInput(e.target.value);
                        if (nameError) setNameError('');
                      }}
                      placeholder="Tulis nama panggilan atau lengkapmu..."
                      className="w-full border-b border-[rgba(255,255,255,0.18)] bg-transparent py-3 text-base text-[#f2eee6] placeholder:text-[#5c5952] focus:border-[#C8B28E] focus:outline-none transition-colors"
                    />
                    {nameError && <p className="mt-2 text-xs text-[#d19a8a]">{nameError}</p>}
                  </div>

                  <button
                    type="submit"
                    className="w-full border border-[#C8B28E] bg-[#C8B28E]/10 py-3.5 text-xs uppercase tracking-[0.2em] text-[#e5d5b8] hover:bg-[#C8B28E] hover:text-[#0F0F10] transition-colors duration-300"
                  >
                    Buka Persembahan
                  </button>
                </form>
                <button
                  type="button"
                  onClick={navigateToEditor}
                  className="mt-7 inline-flex items-center gap-2 text-xs text-[#8c877d] hover:text-[#C8B28E]"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Masuk sebagai editor
                </button>
              </>
            )}

            {!isEditorPath && (
              <p className="mt-8 flex items-center gap-2 text-[11px] text-[#78736a]">
                <Volume2 className="h-3.5 w-3.5 text-[#C8B28E]" strokeWidth={1.5} />
                Nyalakan suara perangkatmu untuk suasana yang lebih utuh.
              </p>
            )}
            {storageNotice && (
              <p role="status" className="mt-5 border-t border-[rgba(255,255,255,0.09)] pt-4 text-xs leading-relaxed text-[#d19a8a]">
                {storageNotice}
              </p>
            )}
          </div>
        </div>
      )}

      {/* =========================================================
          2. KONTEN UTAMA ARSIP
         ========================================================= */}
      {hasEntered && (
        <div className="pb-28">
          {storageNotice && (
            <p
              role="status"
              className="mx-auto max-w-6xl border-b border-[#d19a8a]/25 bg-[#d19a8a]/5 px-6 py-3 text-xs leading-relaxed text-[#d19a8a]"
            >
              {storageNotice}
            </p>
          )}
          {/* Header Navigasi Scroll-Direction-Aware */}
          <header
            className={`sticky top-0 z-30 border-b border-[rgba(255,255,255,0.09)] bg-[#0F0F10]/95 backdrop-blur-sm transition-transform duration-300 ${
              headerVisible ? 'translate-y-0' : '-translate-y-full'
            }`}
          >
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-6 py-4">
              <div className="flex items-center gap-3 min-w-0">
                <span className="font-serif-ed text-lg md:text-xl tracking-wide text-[#f2eee6] shrink-0">
                  Jejak Terakhir
                </span>

                <span className="hidden sm:inline-block h-3 w-[1px] bg-[rgba(255,255,255,0.14)]" />

                {role === 'editor' ? (
                  <span className="inline-flex items-center gap-1.5 border border-[#C8B28E]/50 bg-[#C8B28E]/10 px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-[#C8B28E]">
                    <ShieldCheck className="h-3 w-3" strokeWidth={1.5} />
                    Mode Editor
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleChangeVisitorName}
                    className="hidden sm:inline-flex items-center gap-1.5 text-[11px] tracking-wide text-[#8c877d] hover:text-[#C8B28E] transition-colors truncate"
                  >
                    <User className="h-3 w-3 shrink-0" strokeWidth={1.5} />
                    <span className="truncate">{visitorName} · Ganti</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                {role === 'editor' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setIsVisitorsDrawerOpen(true)}
                      className="inline-flex items-center gap-1.5 border border-[rgba(255,255,255,0.12)] px-3 py-1.5 text-[11px] uppercase tracking-[0.14em] text-[#eae6de] hover:border-[#C8B28E] hover:text-[#C8B28E] transition-colors"
                    >
                      <Users className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span className="hidden md:inline">Pengunjung</span>
                      <span className="tabular-nums text-[#C8B28E]">({visitorLogs.length})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        resetManagerForm();
                        setIsManagerOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 border border-[#C8B28E]/70 px-3 py-1.5 text-[11px] uppercase tracking-[0.14em] text-[#e5d5b8] hover:border-[#C8B28E] hover:bg-[#C8B28E]/10 transition-colors"
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span className="hidden sm:inline">Pasang Foto &amp; Video</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleExitEditorToVisitor}
                      className="border border-[rgba(255,255,255,0.12)] p-1.5 text-[#8c877d] hover:text-[#f2eee6] hover:border-[#C8B28E] transition-colors"
                      title="Keluar ke Mode Pengunjung"
                      aria-label="Keluar ke Mode Pengunjung"
                    >
                      <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleChangeVisitorName}
                      className="sm:hidden inline-flex items-center border border-[rgba(255,255,255,0.12)] px-2.5 py-1.5 text-[11px] text-[#9c978d]"
                    >
                      {visitorName}
                    </button>
                    <button
                      type="button"
                      onClick={navigateToEditor}
                      className="inline-flex items-center gap-1.5 border border-[rgba(255,255,255,0.09)] px-3 py-1.5 text-[11px] uppercase tracking-[0.14em] text-[#78736a] hover:border-[#C8B28E]/60 hover:text-[#C8B28E] transition-colors"
                    >
                      <KeyRound className="h-3 w-3" strokeWidth={1.5} />
                      <span>Editor</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </header>

          {/* Hero / Surat Pembuka */}
          <section className="mx-auto max-w-4xl px-6 pt-20 pb-20 md:pt-28 md:pb-24 border-b border-[rgba(255,255,255,0.09)]">
            <p className="text-[11px] uppercase tracking-[0.28em] text-[#C8B28E] mb-8">
              Persembahan Kelulusan · Untuk seluruh Bapak/Ibu Guru
            </p>
            <h1 className="font-serif-ed text-4xl sm:text-5xl md:text-6xl font-normal leading-[1.12] text-[#f5f2eb] mb-8">
              <span className="mask-line">
                <span>Untuk Bapak dan Ibu Guru,</span>
              </span>
              <span className="mask-line">
                <span>terima kasih telah</span>
              </span>
              <span className="mask-line">
                <span>membimbing perjalanan kami.</span>
              </span>
            </h1>
            <div className="max-w-2xl space-y-5 text-[15px] leading-[1.85] text-[#a6a196]">
              <p>
                Kami, murid-murid yang telah menuntaskan perjalanan di sekolah ini, menyimpan banyak cerita tentang perhatian, nasihat, dan kesabaran Bapak/Ibu Guru.
              </p>
              <p>
                Halaman ini adalah hadiah kecil untuk semua guru yang menemani langkah kami—di ruang kelas, di lorong sekolah, dan di setiap kesempatan untuk tumbuh.
              </p>
            </div>
          </section>

          {/* Bab perjalanan — berdiri terpisah dari galeri */}
          <section className="mx-auto max-w-6xl px-6 py-16 md:py-20 border-b border-[rgba(255,255,255,0.09)]">
            <div className="mb-9 max-w-2xl">
              <p className="text-[11px] uppercase tracking-[0.24em] text-[#C8B28E] mb-2">
                Perjalanan · Empat Bab
              </p>
              <h2 className="font-serif-ed text-3xl md:text-4xl font-normal text-[#f2eee6] mb-3">
                Cerita kami, selangkah demi selangkah.
              </h2>
              <p className="text-sm leading-relaxed text-[#8c877d]">
                Setiap bab memiliki satu foto khusus, terpisah dari kumpulan foto dan video galeri.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-l border-t border-[rgba(255,255,255,0.09)]">
              {CHAPTERS.map((chapter, index) => {
                const cover = chapterCovers.find((item) => item.chapter === chapter);
                return (
                <article
                  key={chapter}
                  className="group border-r border-b border-[rgba(255,255,255,0.09)]"
                >
                  <div className="memory-image relative aspect-[4/3] overflow-hidden bg-[#151517]">
                    <img
                      src={cover?.src ?? DEFAULT_CHAPTER_COVERS[index].src}
                      alt={`Foto sampul ${chapter}`}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.035]"
                    />
                    <span className="absolute left-3 top-3 border border-white/15 bg-[#0F0F10]/85 px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-[#C8B28E]">
                      Bab 0{index + 1}
                    </span>
                    {role === 'editor' && (
                      <button
                        type="button"
                        onClick={() => openChapterCoverEditor(chapter)}
                        className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 border border-white/20 bg-[#0F0F10]/90 px-3 py-2 text-[10px] uppercase tracking-[0.12em] text-[#eae6de] transition-colors hover:border-[#C8B28E] hover:text-[#C8B28E] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#C8B28E]"
                      >
                        <Edit3 className="h-3 w-3" />
                        Ubah Foto
                      </button>
                    )}
                  </div>
                  <div className="p-4">
                    <p className="mb-1 text-[10px] uppercase tracking-[0.14em] text-[#78736a]">
                      Foto Sampul Bab
                    </p>
                    <h3 className="font-serif-ed text-xl text-[#f2eee6]">
                      {chapter.split(': ')[1]}
                    </h3>
                  </div>
                </article>
                );
              })}
            </div>
          </section>

          {/* Rekap foto dengan narasi otomatis dari galeri dan buku tamu */}
          <section className="mx-auto max-w-6xl px-6 py-12 md:py-16">
            <div className="relative flex flex-col items-start justify-between gap-7 overflow-hidden border border-[rgba(200,178,142,0.28)] bg-[#151517] p-6 md:flex-row md:items-end md:p-9">
              <div className="pointer-events-none absolute -right-12 -top-20 h-56 w-56 rounded-full border border-[rgba(200,178,142,0.12)]" />
              <div className="relative max-w-2xl">
                <p className="mb-3 text-[10px] uppercase tracking-[0.22em] text-[#C8B28E]">
                  Rekap Kenangan · {recapPhotos.length} Foto
                </p>
                <h2 className="mb-3 font-serif-ed text-3xl font-normal text-[#f2eee6] md:text-4xl">
                  Biarkan kenangan bercerita.
                </h2>
                <p className="text-sm leading-relaxed text-[#9c978d]">
                  Tayangan pelan berisi foto, keterangan, dan pesan-pesan dari buku tamu.
                </p>
              </div>
              <button
                type="button"
                onClick={openRecap}
                disabled={recapPhotos.length === 0}
                className="relative inline-flex shrink-0 items-center gap-2 border border-[#C8B28E] px-5 py-3 text-[11px] uppercase tracking-[0.16em] text-[#e5d5b8] transition-colors hover:bg-[#C8B28E] hover:text-[#0F0F10] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-[#e5d5b8]"
              >
                <Play className="h-3.5 w-3.5" />
                Mulai Rekap
              </button>
              {recapPhotos.length === 0 && (
                <p className="relative text-xs text-[#8c877d]">
                  Tambahkan foto melalui Editor untuk mengaktifkan rekap.
                </p>
              )}
            </div>
          </section>

          {/* Galeri Memori (Grid & Swipe Filmstrip) */}
          <section id="photo-gallery" className="mx-auto max-w-6xl scroll-mt-24 px-6 py-12">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[rgba(255,255,255,0.09)] pb-6 mb-12">
              <div>
                <p className="text-[11px] uppercase tracking-[0.24em] text-[#C8B28E] mb-2 tabular-nums">
                  Galeri · {filteredMemories.length} Momen
                </p>
                <h2 className="font-serif-ed text-3xl md:text-4xl font-normal text-[#f2eee6]">
                  Foto &amp; Video
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {/* Switch Mode Tampilan */}
                <div className="flex border border-[rgba(255,255,255,0.09)]">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`p-2 transition-colors ${
                      viewMode === 'grid'
                        ? 'bg-[#C8B28E]/15 text-[#C8B28E]'
                        : 'text-[#78736a] hover:text-[#eae6de]'
                    }`}
                    aria-label="Tampilan Grid"
                    title="Tampilan Grid"
                  >
                    <LayoutGrid className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('filmstrip')}
                    className={`p-2 border-l border-[rgba(255,255,255,0.09)] transition-colors ${
                      viewMode === 'filmstrip'
                        ? 'bg-[#C8B28E]/15 text-[#C8B28E]'
                        : 'text-[#78736a] hover:text-[#eae6de]'
                    }`}
                    aria-label="Tampilan Swipe Filmstrip"
                    title="Tampilan Swipe Filmstrip"
                  >
                    <GalleryHorizontal className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            </div>

            {filteredMemories.length === 0 ? (
              <div className="border border-[rgba(255,255,255,0.09)] p-12 text-center">
                <p className="text-sm text-[#8c877d] mb-4">
                  Galeri belum memiliki foto atau video.
                </p>
                {role === 'editor' && (
                  <button
                    type="button"
                    onClick={() => {
                      resetManagerForm();
                      setIsManagerOpen(true);
                    }}
                    className="border border-[#C8B28E] px-4 py-2 text-xs uppercase tracking-[0.16em] text-[#C8B28E] hover:bg-[#C8B28E] hover:text-[#0F0F10] transition-colors"
                  >
                    Tambahkan Foto ke Galeri
                  </button>
                )}
              </div>
            ) : viewMode === 'grid' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-14">
                {filteredMemories.map((item, idx) => (
                  <article
                    key={item.id}
                    data-reveal="true"
                    className="memory-card group flex flex-col"
                    style={{ transitionDelay: `${Math.min(idx * 60, 240)}ms` }}
                  >
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setLightboxId(item.id)}
                        className="memory-image relative aspect-[3/2] w-full overflow-hidden border border-[rgba(255,255,255,0.09)] bg-[#151517] text-left focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#C8B28E]"
                        aria-label={`Buka momen ${item.title}`}
                      >
                        {renderMediaContent(item, false)}

                        <div className="absolute top-3 left-3 flex items-center gap-2">
                          <span className="inline-flex items-center gap-1 border border-[rgba(255,255,255,0.1)] bg-[#0F0F10]/85 px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-[#C8B28E]">
                            {item.type === 'link' || getSocialMediaLink(item.src) ? (
                              <>
                                <ExternalLink className="h-3 w-3" strokeWidth={1.5} /> Tautan
                              </>
                            ) : item.type === 'video' ? (
                              <>
                                <Film className="h-3 w-3" strokeWidth={1.5} /> Video
                              </>
                            ) : (
                              <>
                                <ImageIcon className="h-3 w-3" strokeWidth={1.5} /> Foto
                              </>
                            )}
                          </span>
                        </div>
                      </button>
                      {renderSocialSourceLink(item.src, false, item.type === 'link')}

                      {/* Aksi Edit/Hapus hanya muncul untuk Editor */}
                      {role === 'editor' && (
                        <div className="absolute top-3 right-3 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              openEditMemory(item);
                              setIsManagerOpen(true);
                            }}
                            className="border border-[rgba(255,255,255,0.14)] bg-[#0F0F10]/90 p-1.5 text-[#C8B28E] hover:border-[#C8B28E]"
                            aria-label={`Edit ${item.title}`}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMemory(item.id)}
                            className="border border-[rgba(255,255,255,0.14)] bg-[#0F0F10]/90 p-1.5 text-[#a67668] hover:border-[#d19a8a]"
                            aria-label={`Hapus ${item.title}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="pt-5 border-b border-[rgba(255,255,255,0.09)] pb-6 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-4 text-[11px] uppercase tracking-[0.16em] text-[#8c877d] mb-2 tabular-nums">
                          <span>Galeri</span>
                          <span>{item.date}</span>
                        </div>
                        <h3 className="memory-title font-serif-ed text-2xl font-normal text-[#f2eee6] mb-2">
                          {item.title}
                        </h3>
                        <p className="text-sm leading-relaxed text-[#9c978d]">{item.caption}</p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              /* Mode Swipe Filmstrip (CSS Scroll Snap) */
              <div className="filmstrip-scroll flex gap-6 overflow-x-auto pb-6">
                {filteredMemories.map((item) => (
                  <article
                    key={item.id}
                    className="filmstrip-item group w-[84vw] sm:w-[62vw] md:w-[46vw] shrink-0 flex flex-col"
                  >
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setLightboxId(item.id)}
                        className="relative aspect-[3/2] w-full overflow-hidden border border-[rgba(255,255,255,0.09)] bg-[#151517]"
                      >
                        {renderMediaContent(item, false)}
                      </button>
                      {renderSocialSourceLink(item.src, false, item.type === 'link')}
                    </div>
                    <div className="pt-4 border-b border-[rgba(255,255,255,0.09)] pb-5">
                      <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.16em] text-[#8c877d] mb-1.5 tabular-nums">
                        <span>Galeri</span>
                        <span>{item.date}</span>
                      </div>
                      <h3 className="font-serif-ed text-2xl text-[#f2eee6] mb-1">{item.title}</h3>
                      <p className="text-sm text-[#9c978d]">{item.caption}</p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Buku Tamu Perpisahan */}
          <section className="mx-auto max-w-3xl px-6 py-20 border-t border-[rgba(255,255,255,0.09)]">
            <p className="text-[11px] uppercase tracking-[0.26em] text-[#C8B28E] mb-3">
              Buku Tamu · Surat untuk Para Guru
            </p>
            <h2 className="font-serif-ed text-3xl md:text-4xl font-normal text-[#f2eee6] mb-3">
              Sampaikan pesan untuk Bapak/Ibu Guru.
            </h2>
            <p className="text-sm text-[#8c877d] mb-10">
              {role === 'editor'
                ? 'Kelola pesan yang tampil di buku tamu; pengunjung dapat membaca dan meninggalkan komentar.'
                : 'Tinggalkan ucapan, doa, atau kenangan untuk para guru kami. Namamu akan tercantum sebagai pengirim.'}
            </p>

            <form onSubmit={handlePostMessage} className="mb-14 space-y-4">
              {role === 'editor' && (
                <input
                  type="text"
                  value={messageAuthorInput}
                  onChange={(e) => setMessageAuthorInput(e.target.value)}
                  placeholder="Nama penulis pesan (opsional)"
                  maxLength={100}
                  aria-label="Nama penulis pesan"
                  className="w-full border border-[rgba(255,255,255,0.09)] bg-[#151517] px-4 py-3 text-sm text-[#eae6de] placeholder:text-[#5c5952] focus:border-[#C8B28E] focus:outline-none"
                />
              )}
              <label htmlFor="guestbook-message" className="sr-only">
                Tulis pesan untuk para guru
              </label>
              <textarea
                id="guestbook-message"
                rows={4}
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Tuliskan ucapan, doa, atau momen yang ingin kamu kenang bersama Bapak/Ibu Guru..."
                className="w-full border border-[rgba(255,255,255,0.09)] bg-[#151517] p-4 text-sm text-[#eae6de] placeholder:text-[#5c5952] focus:border-[#C8B28E] focus:outline-none transition-colors resize-none"
              />
              <div className="flex items-center justify-between gap-4">
                <span className="text-xs text-[#78736a]">
                  {role === 'editor' ? 'Editor' : 'Tertanda:'}{' '}
                  <span className="text-[#C8B28E]">
                    {role === 'editor' ? messageAuthorInput.trim() || visitorName : visitorName}
                  </span>
                </span>
                <div className="flex items-center gap-3">
                  {editingMessageId && (
                    <button
                      type="button"
                      onClick={resetMessageEditor}
                      className="text-xs text-[#8c877d] hover:text-[#eae6de]"
                    >
                      Batal Edit
                    </button>
                  )}
                  <button
                    type="submit"
                    className="border border-[#C8B28E] bg-[#C8B28E]/10 px-6 py-2.5 text-[11px] uppercase tracking-[0.2em] text-[#e5d5b8] hover:bg-[#C8B28E] hover:text-[#0F0F10] transition-colors"
                  >
                    {editingMessageId
                      ? 'Simpan Perubahan'
                      : role === 'editor'
                        ? 'Tambah Pesan'
                        : 'Simpan Pesan'}
                  </button>
                </div>
              </div>
              {messageStatus && <p className="text-xs text-[#C8B28E]">{messageStatus}</p>}
            </form>

            {/* Daftar Pesan */}
            <div className="divide-y divide-[rgba(255,255,255,0.09)] border-t border-[rgba(255,255,255,0.09)]">
              {guestMessages.map((msg, idx) => (
                <article
                  key={msg.id}
                  data-reveal="true"
                  className="py-7"
                  style={{ transitionDelay: `${Math.min(idx * 50, 200)}ms` }}
                >
                  <p className="font-serif-ed text-xl md:text-2xl font-normal italic leading-relaxed text-[#e8e3da] mb-4">
                    “{msg.message}”
                  </p>
                  <div className="flex items-center justify-between gap-4 text-[11px] uppercase tracking-[0.16em] text-[#8c877d] tabular-nums">
                    <span className="text-[#C8B28E]">— {msg.author}</span>
                    <div className="flex items-center gap-3">
                      <span>{msg.createdAt}</span>
                      {role === 'editor' && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditMessage(msg)}
                            className="text-[#C8B28E] hover:text-[#e5d5b8] transition-colors"
                            aria-label={`Edit pesan dari ${msg.author}`}
                            title="Edit Pesan"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMessage(msg.id)}
                            className="text-[#a67668] hover:text-[#d19a8a] transition-colors"
                            aria-label={`Hapus pesan dari ${msg.author}`}
                            title="Hapus Pesan"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Epilog Penutup */}
          <footer className="mx-auto max-w-3xl px-6 py-24 text-center border-t border-[rgba(255,255,255,0.09)]">
            <p className="text-[11px] uppercase tracking-[0.28em] text-[#C8B28E] mb-6">Epilog</p>
            <h2 className="font-serif-ed text-3xl sm:text-4xl md:text-5xl font-normal leading-tight text-[#f5f2eb] mb-6">
              Untuk Bapak dan Ibu Guru, dengan hormat.
            </h2>
            <p className="mx-auto max-w-xl text-sm leading-[1.85] text-[#9c978d] mb-10">
              Kami telah melangkah ke perjalanan berikutnya, tetapi perhatian, ketegasan, dan kebaikan Bapak/Ibu akan selalu menjadi bagian dari cara kami tumbuh. Terima kasih—dari kami, murid-murid yang pernah Bapak/Ibu bimbing.
            </p>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="inline-flex items-center gap-2 border border-[rgba(255,255,255,0.09)] px-5 py-2.5 text-[11px] uppercase tracking-[0.2em] text-[#C8B28E] hover:border-[#C8B28E] transition-colors"
            >
              <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.5} />
              Kembali ke Awal
            </button>
          </footer>
        </div>
      )}

      {/* =========================================================
          3. BILAH AUDIO PERSISTEN
         ========================================================= */}
      {hasEntered && (
        <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-[rgba(255,255,255,0.09)] bg-[#0F0F10]/95 backdrop-blur-sm">
          <div className="h-[1px] w-full bg-[rgba(255,255,255,0.08)]">
            <div
              className="h-full bg-[#C8B28E] transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
            />
          </div>

          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={togglePlayback}
                className="flex h-9 w-9 shrink-0 items-center justify-center border border-[rgba(255,255,255,0.16)] text-[#e5d5b8] hover:border-[#C8B28E] transition-colors"
                aria-label={isPlaying ? 'Jeda soundtrack' : 'Putar soundtrack'}
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 ml-0.5" />}
              </button>

              <div className="min-w-0">
                <p className="truncate text-xs text-[#eae6de]">{activeTrack.title}</p>
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#78736a] truncate">
                  {visitorTrackOverride ? 'Pilihan perangkat ini' : 'Pilihan editor'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-4">
              <select
                value={visitorTrackOverride ?? track.id}
                onChange={(e) => handleVisitorTrackChange(e.target.value)}
                aria-label="Pilih backsound untuk perangkat ini"
                className="max-w-[120px] border border-[rgba(255,255,255,0.12)] bg-[#0F0F10] px-2 py-1.5 text-[11px] text-[#eae6de] focus:border-[#C8B28E] focus:outline-none"
              >
                <option value="random">Acak</option>
                {audioTracks.map((audioTrack) => (
                  <option key={audioTrack.id} value={audioTrack.id}>
                    {audioTrack.judul}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsMuted((prev) => !prev)}
                  className="text-[#8c877d] hover:text-[#C8B28E] transition-colors"
                  aria-label={isMuted ? 'Nyalakan suara' : 'Bisukan suara'}
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="h-4 w-4" strokeWidth={1.5} />
                  ) : (
                    <Volume2 className="h-4 w-4" strokeWidth={1.5} />
                  )}
                </button>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={isMuted ? 0 : volume}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    setVolume(val);
                    if (val > 0 && isMuted) setIsMuted(false);
                  }}
                  aria-label="Volume audio"
                  className="hidden w-20 accent-[#C8B28E] cursor-pointer sm:block"
                />
              </div>

              {role === 'editor' && (
                <button
                  type="button"
                  onClick={handleOpenAudioSettings}
                  className="inline-flex items-center gap-1.5 border border-[rgba(255,255,255,0.12)] px-3 py-1.5 text-[11px] uppercase tracking-[0.14em] text-[#C8B28E] hover:border-[#C8B28E] transition-colors"
                >
                  <Music className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Atur</span>
                </button>
              )}
            </div>
          </div>
          {audioPlaybackError && (
            <p role="status" className="mx-auto max-w-6xl px-5 pb-2 text-[11px] text-[#d19a8a]">
              {audioPlaybackError}
            </p>
          )}
        </div>
      )}

      {isRecapOpen && activeRecapSlide && (
        <div
          className="modal-backdrop fixed inset-0 z-[60] flex flex-col bg-[#0b0b0c] p-4 md:p-8"
          role="dialog"
          aria-modal="true"
          aria-label="Rekap kenangan"
        >
          <div className="mx-auto flex w-full max-w-6xl items-center gap-1.5">
            {recapSlides.map((slide, index) => (
              <div key={slide.id} className="h-[2px] flex-1 overflow-hidden bg-white/10">
                <div
                  className={`recap-progress-fill h-full origin-left bg-[#C8B28E] ${
                    index === recapSlideIndex && isRecapPlaying ? 'recap-progress-active' : ''
                  }`}
                  style={{
                    transform: `scaleX(${index < recapSlideIndex ? 1 : 0})`,
                  }}
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() => setIsRecapOpen(false)}
              className="ml-3 border border-white/15 p-2 text-[#a6a196] hover:border-[#C8B28E] hover:text-[#f2eee6]"
              aria-label="Tutup rekap"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div
            key={activeRecapSlide.id}
            className="recap-slide-enter mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center py-6"
            aria-live="polite"
          >
            {activeRecapSlide.kind === 'cover' && (
              <div className="mx-auto max-w-3xl text-center">
                <p className="mb-5 text-[10px] uppercase tracking-[0.3em] text-[#C8B28E]">
                  Sebuah kilas balik · {recapPhotos.length} foto
                </p>
                <h2 className="font-serif-ed text-5xl font-normal leading-tight text-[#f2eee6] sm:text-6xl md:text-7xl">
                  Ada pelajaran dan kebaikan yang ingin kami simpan selamanya.
                </h2>
                <p className="mx-auto mt-7 max-w-xl text-sm leading-relaxed text-[#9c978d] md:text-base">
                  Untuk Bapak dan Ibu Guru, dari kami yang pernah tumbuh di kelas-kelas itu.
                </p>
              </div>
            )}

            {activeRecapSlide.kind === 'memory' && activeRecapSlide.memory && (
              <div className="grid items-center gap-7 md:grid-cols-[1.35fr_0.65fr] md:gap-12">
                <figure className="relative overflow-hidden border border-white/10 bg-[#151517]">
                  <img
                    key={activeRecapSlide.memory.id}
                    src={activeRecapSlide.memory.src}
                    alt={activeRecapSlide.memory.title}
                    className="h-[42vh] w-full object-cover sm:h-[54vh] md:h-[62vh]"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                  <figcaption className="absolute bottom-4 left-4 text-[10px] uppercase tracking-[0.18em] text-white/80">
                    Galeri Kenangan
                  </figcaption>
                </figure>
                <div className="max-w-xl">
                  <p className="mb-3 text-[10px] uppercase tracking-[0.2em] text-[#C8B28E]">
                    {activeRecapSlide.memory.date}
                  </p>
                  <h2 className="font-serif-ed text-3xl font-normal leading-tight text-[#f2eee6] md:text-5xl">
                    {activeRecapSlide.memory.title}
                  </h2>
                  <p className="mt-5 text-sm leading-[1.9] text-[#a6a196] md:text-base">
                    {activeRecapSlide.memory.caption}
                  </p>
                </div>
              </div>
            )}

            {activeRecapSlide.kind === 'message' && activeRecapSlide.message && (
              <div className="mx-auto max-w-3xl text-center">
                <p className="mb-6 text-[10px] uppercase tracking-[0.28em] text-[#C8B28E]">
                  Sepucuk pesan untuk dikenang
                </p>
                <blockquote className="font-serif-ed text-3xl font-normal leading-relaxed text-[#f2eee6] sm:text-4xl md:text-5xl">
                  “{activeRecapSlide.message.message}”
                </blockquote>
                <p className="mt-8 text-xs uppercase tracking-[0.16em] text-[#9c978d]">
                  — {activeRecapSlide.message.author}
                </p>
              </div>
            )}

            {activeRecapSlide.kind === 'closing' && (
              <div className="mx-auto max-w-3xl text-center">
                <p className="mb-5 text-[10px] uppercase tracking-[0.3em] text-[#C8B28E]">
                  Dari murid-murid yang telah lulus
                </p>
                <h2 className="font-serif-ed text-5xl font-normal leading-tight text-[#f2eee6] sm:text-6xl md:text-7xl">
                  Terima kasih telah membimbing kami.
                </h2>
                <p className="mx-auto mt-7 max-w-xl text-sm leading-relaxed text-[#9c978d] md:text-base">
                  Setiap nasihat dan perhatian Bapak/Ibu akan selalu menjadi bagian dari perjalanan kami.
                </p>
              </div>
            )}
          </div>

          <div className="mx-auto flex w-full max-w-6xl items-center justify-between border-t border-white/10 pt-4">
            <span className="text-[10px] uppercase tracking-[0.16em] text-[#78736a] tabular-nums">
              {String(recapSlideIndex + 1).padStart(2, '0')} /{' '}
              {String(recapSlides.length).padStart(2, '0')}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRecapSlideIndex((current) => Math.max(0, current - 1))}
                disabled={recapSlideIndex === 0}
                className="border border-white/15 p-2.5 text-[#C8B28E] transition-colors hover:border-[#C8B28E] disabled:opacity-30"
                aria-label="Slide sebelumnya"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsRecapPlaying((current) => !current)}
                className="inline-flex min-w-24 items-center justify-center gap-2 border border-[#C8B28E] px-4 py-2.5 text-[10px] uppercase tracking-[0.14em] text-[#e5d5b8] transition-colors hover:bg-[#C8B28E] hover:text-[#0F0F10]"
              >
                {isRecapPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {isRecapPlaying ? 'Jeda' : 'Putar'}
              </button>
              <button
                type="button"
                onClick={() =>
                  setRecapSlideIndex((current) => Math.min(recapSlides.length - 1, current + 1))
                }
                disabled={recapSlideIndex === recapSlides.length - 1}
                className="border border-white/15 p-2.5 text-[#C8B28E] transition-colors hover:border-[#C8B28E] disabled:opacity-30"
                aria-label="Slide berikutnya"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          4. LIGHTBOX MODAL (FULLSCREEN)
         ========================================================= */}
      {activeLightboxItem && (
        <div
          className="modal-backdrop fixed inset-0 z-50 flex flex-col bg-[#0a0a09]/95 p-4 md:p-8"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex items-center justify-between border-b border-[rgba(255,255,255,0.09)] pb-4 mb-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#C8B28E] tabular-nums">
                Galeri · {activeLightboxItem.date}
              </p>
              <h3 className="font-serif-ed text-2xl text-[#f2eee6]">{activeLightboxItem.title}</h3>
            </div>
            <button
              type="button"
              onClick={() => setLightboxId(null)}
              className="border border-[rgba(255,255,255,0.12)] p-2 text-[#a6a196] hover:border-[#C8B28E] hover:text-[#f2eee6]"
              aria-label="Tutup lightbox"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="relative flex flex-1 items-center justify-center overflow-hidden">
            <button
              type="button"
              onClick={goPrevLightbox}
              className="hidden sm:flex absolute left-2 z-10 border border-[rgba(255,255,255,0.12)] bg-[#0F0F10]/80 p-3 text-[#C8B28E] hover:border-[#C8B28E]"
              aria-label="Momen sebelumnya"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            <div className="relative flex w-full max-w-5xl items-center justify-center">
              {renderMediaContent(activeLightboxItem, true)}
              {renderSocialSourceLink(
                activeLightboxItem.src,
                true,
                activeLightboxItem.type === 'link'
              )}
            </div>

            <button
              type="button"
              onClick={goNextLightbox}
              className="hidden sm:flex absolute right-2 z-10 border border-[rgba(255,255,255,0.12)] bg-[#0F0F10]/80 p-3 text-[#C8B28E] hover:border-[#C8B28E]"
              aria-label="Momen berikutnya"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-4 border-t border-[rgba(255,255,255,0.09)] pt-4 text-center">
            <p className="mx-auto max-w-2xl text-sm text-[#a6a196]">{activeLightboxItem.caption}</p>
          </div>
        </div>
      )}

      {/* =========================================================
          6. PANEL DAFTAR PENGUNJUNG (EDITOR)
         ========================================================= */}
      {isVisitorsDrawerOpen && role === 'editor' && (
        <div
          className="modal-backdrop fixed inset-0 z-50 flex justify-end bg-[#0a0a09]/80"
          role="dialog"
          aria-modal="true"
        >
          <div className="modal-panel h-full w-full max-w-2xl overflow-y-auto border-l border-[rgba(255,255,255,0.1)] bg-[#151517] p-6 md:p-8 flex flex-col">
            <div className="flex items-start justify-between border-b border-[rgba(255,255,255,0.09)] pb-5 mb-6">
              <div>
                <p className="text-[10px] uppercase tracking-[0.22em] text-[#C8B28E] mb-1">
                  Panel Editor · Analitik Real-Time
                </p>
                <h2 className="font-serif-ed text-3xl font-normal text-[#f2eee6]">
                  Daftar Pengunjung
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsVisitorsDrawerOpen(false)}
                className="border border-[rgba(255,255,255,0.12)] p-2 text-[#8c877d] hover:text-[#f2eee6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Metrik Ringkas */}
            <div className="grid grid-cols-3 gap-3 mb-6">
              <div className="border border-[rgba(255,255,255,0.09)] bg-[#0F0F10] p-4">
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#8c877d] mb-1">
                  Total Kunjungan
                </p>
                <p className="font-serif-ed text-3xl text-[#f2eee6] tabular-nums">
                  {visitorLogs.length}
                </p>
              </div>
              <div className="border border-[rgba(255,255,255,0.09)] bg-[#0F0F10] p-4">
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#8c877d] mb-1">
                  Pengunjung Unik
                </p>
                <p className="font-serif-ed text-3xl text-[#C8B28E] tabular-nums">
                  {uniqueVisitorCount}
                </p>
              </div>
              <div className="border border-[rgba(255,255,255,0.09)] bg-[#0F0F10] p-4">
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#8c877d] mb-1">
                  Pesan Buku Tamu
                </p>
                <p className="font-serif-ed text-3xl text-[#f2eee6] tabular-nums">
                  {guestMessages.length}
                </p>
              </div>
            </div>

            {/* Filter, Pencarian & Ekspor CSV */}
            <div className="flex flex-col sm:flex-row gap-3 mb-5">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#78736a]" />
                <input
                  type="text"
                  value={visitorSearch}
                  onChange={(e) => setVisitorSearch(e.target.value)}
                  placeholder="Cari nama pengunjung..."
                  className="w-full border border-[rgba(255,255,255,0.09)] bg-[#0F0F10] pl-9 pr-3 py-2 text-xs text-[#f2eee6] focus:border-[#C8B28E] focus:outline-none"
                />
              </div>

              <select
                value={visitorFilter}
                onChange={(e) => setVisitorFilter(e.target.value as 'all' | 'messaged' | 'silent')}
                className="border border-[rgba(255,255,255,0.09)] bg-[#0F0F10] px-3 py-2 text-xs text-[#eae6de] focus:border-[#C8B28E] focus:outline-none"
              >
                <option value="all">Semua Status</option>
                <option value="messaged">Sudah Tulis Pesan</option>
                <option value="silent">Belum Tulis Pesan</option>
              </select>

              <button
                type="button"
                onClick={handleExportVisitorsCsv}
                disabled={visitorLogs.length === 0}
                className="inline-flex items-center justify-center gap-1.5 border border-[#C8B28E]/60 px-3 py-2 text-[11px] uppercase tracking-[0.14em] text-[#C8B28E] hover:bg-[#C8B28E]/10 disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
            </div>

            {/* Tabel Log Pengunjung */}
            <div className="flex-1 overflow-y-auto border-t border-[rgba(255,255,255,0.09)] divide-y divide-[rgba(255,255,255,0.09)]">
              {filteredVisitors.length === 0 ? (
                <p className="py-10 text-center text-xs text-[#78736a]">
                  Belum ada data kunjungan yang sesuai filter.
                </p>
              ) : (
                filteredVisitors.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between gap-4 py-3.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[#f2eee6] truncate">{v.name}</p>
                      <p className="text-[10px] text-[#78736a] tabular-nums">
                        {v.enteredAt} · {v.device}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={`px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] border ${
                          v.leftMessage
                            ? 'border-[#C8B28E]/50 text-[#C8B28E]'
                            : 'border-[rgba(255,255,255,0.1)] text-[#78736a]'
                        }`}
                      >
                        {v.leftMessage ? 'Tulis Pesan' : 'Hanya Lihat'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteVisitorLog(v.id)}
                        className="text-[#a67668] hover:text-[#d19a8a]"
                        aria-label={`Hapus log ${v.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

          </div>
        </div>
      )}

      {/* =========================================================
          7. MODAL PENGELOLA "PASANG FOTO & VIDEO" (EDITOR)
         ========================================================= */}
      {isManagerOpen && role === 'editor' && (
        <div
          className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#0a0a09]/85 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="modal-panel max-h-[90vh] w-full max-w-4xl overflow-y-auto border border-[rgba(255,255,255,0.1)] bg-[#151517] p-6 md:p-8">
            <div className="flex items-start justify-between border-b border-[rgba(255,255,255,0.09)] pb-5 mb-6">
              <div>
                <p className="text-[11px] uppercase tracking-[0.22em] text-[#C8B28E] mb-1">
                  Pengelola Arsip · Editor
                </p>
                <h2 className="font-serif-ed text-3xl font-normal text-[#f2eee6]">
                  Pasang Foto &amp; Video
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsManagerOpen(false)}
                className="border border-[rgba(255,255,255,0.12)] p-2 text-[#8c877d] hover:text-[#f2eee6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <form onSubmit={handleSaveMemory} className="space-y-4">
                <p className="text-xs uppercase tracking-[0.18em] text-[#a6a196]">
                  {editingMemoryId ? 'Ubah Momen Terpilih' : 'Tambah Momen Baru'}
                </p>

                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Judul momen..."
                  className="w-full border border-[rgba(255,255,255,0.1)] bg-[#0F0F10] px-3 py-2.5 text-sm text-[#f2eee6] focus:border-[#C8B28E] focus:outline-none"
                />

                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    placeholder="Tanggal (mis. 20 Mei 2025)"
                    className="w-full border border-[rgba(255,255,255,0.1)] bg-[#0F0F10] px-3 py-2.5 text-sm text-[#f2eee6] focus:border-[#C8B28E] focus:outline-none"
                  />
                  <select
                    value={formType}
                    onChange={(e) => setFormType(e.target.value as MediaType)}
                    className="w-full border border-[rgba(255,255,255,0.1)] bg-[#0F0F10] px-3 py-2.5 text-sm text-[#f2eee6] focus:border-[#C8B28E] focus:outline-none"
                  >
                    <option value="photo">Foto</option>
                    <option value="video">Video</option>
                    <option value="link">Tautan medsos (semua platform)</option>
                  </select>
                </div>

                <div className="space-y-2 border border-[rgba(255,255,255,0.1)] bg-[#0F0F10] p-3">
                  <p className="text-[11px] uppercase tracking-[0.14em] text-[#C8B28E]">
                    Disimpan di Galeri
                  </p>
                  <p className="text-[11px] leading-relaxed text-[#8c877d]">
                    Tempel URL foto/video langsung atau tautan posting publik Instagram, Pinterest,
                    TikTok, X, Facebook, Threads, dan platform lain. Tautan media sosial tidak
                    diunggah ke Cloudinary. Jika platform tidak punya pratinjau otomatis, pilih
                    “Tautan medsos” agar tautan tetap bisa dibuka pengunjung.
                  </p>
                  <label className="flex items-center gap-2 cursor-pointer text-xs text-[#C8B28E]">
                    <Upload className="h-3.5 w-3.5" />
                    <span>
                      {localUploadName || 'Unggah ke Cloudinary (Foto/Video, maks. 50 MB)'}
                    </span>
                    <input
                      type="file"
                      accept="image/*,video/*"
                      onChange={handleLocalMediaUpload}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="text"
                    value={localMediaFile ? '' : formSrc}
                    onChange={(e) => {
                      setFormSrc(e.target.value);
                      setLocalUploadName('');
                      setLocalMediaFile(null);
                    }}
                    placeholder="URL foto, video, atau postingan media sosial..."
                    className="w-full border-b border-[rgba(255,255,255,0.1)] bg-transparent py-1.5 text-xs text-[#eae6de] focus:border-[#C8B28E] focus:outline-none"
                  />
                  <p className="text-[10px] leading-relaxed text-[#78736a]">
                    URL dipakai langsung, tidak memakai storage Cloudinary. Jika platform membatasi
                    pratinjau, pengunjung tetap bisa membuka postingan aslinya dari tombol sumber.
                    Menghapus momen tidak menghapus file di URL eksternal.
                  </p>
                </div>

                <textarea
                  rows={3}
                  value={formCaption}
                  onChange={(e) => setFormCaption(e.target.value)}
                  placeholder="Keterangan singkat tentang momen ini..."
                  className="w-full border border-[rgba(255,255,255,0.1)] bg-[#0F0F10] px-3 py-2.5 text-sm text-[#f2eee6] focus:border-[#C8B28E] focus:outline-none resize-none"
                />

                {formError && <p className="text-xs text-[#d19a8a]">{formError}</p>}

                <div className="flex items-center gap-3">
                  <button
                    type="submit"
                    className="border border-[#C8B28E] bg-[#C8B28E]/10 px-5 py-2.5 text-[11px] uppercase tracking-[0.18em] text-[#e5d5b8] hover:bg-[#C8B28E] hover:text-[#0F0F10] transition-colors"
                  >
                    {editingMemoryId ? 'Simpan Perubahan' : 'Tambahkan'}
                  </button>
                  {editingMemoryId && (
                    <button
                      type="button"
                      onClick={resetManagerForm}
                      className="text-xs text-[#8c877d] hover:text-[#eae6de]"
                    >
                      Batal Edit
                    </button>
                  )}
                </div>
              </form>

              <div className="space-y-3">
                <p className="text-xs uppercase tracking-[0.18em] text-[#a6a196] tabular-nums">
                  Daftar Momen Galeri ({filteredMemories.length})
                </p>
                <div className="max-h-[400px] space-y-2.5 overflow-y-auto pr-1">
                  {filteredMemories.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 border border-[rgba(255,255,255,0.09)] bg-[#0F0F10] p-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm text-[#eae6de]">{item.title}</p>
                        <p className="text-[10px] uppercase tracking-[0.12em] text-[#78736a]">
                          {item.type} · {item.date} ·{' '}
                          {item.publicId
                            ? 'Cloudinary'
                            : item.isPlaceholder
                              ? 'Contoh'
                              : 'URL eksternal'}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditMemory(item)}
                          className="border border-[rgba(255,255,255,0.1)] p-1.5 text-[#C8B28E] hover:border-[#C8B28E]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteMemory(item.id)}
                          className="border border-[rgba(255,255,255,0.1)] p-1.5 text-[#a67668] hover:border-[#d19a8a]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {isChapterCoverModalOpen && role === 'editor' && editingChapter && (
        <div
          className="modal-backdrop fixed inset-0 z-[70] flex items-center justify-center bg-[#0a0a09]/85 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Ubah foto sampul ${editingChapter}`}
        >
          <form
            onSubmit={handleSaveChapterCover}
            className="modal-panel max-h-[90vh] w-full max-w-lg overflow-y-auto border border-[rgba(255,255,255,0.1)] bg-[#151517] p-6 md:p-8"
          >
            <div className="mb-5 flex items-start justify-between border-b border-[rgba(255,255,255,0.09)] pb-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.22em] text-[#C8B28E]">
                  Sampul Bab · Editor
                </p>
                <h2 className="font-serif-ed text-2xl font-normal text-[#f2eee6]">
                  {editingChapter.split(': ')[1]}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsChapterCoverModalOpen(false);
                  setEditingChapter(null);
                  setChapterCoverFile(null);
                  setChapterCoverSrc('');
                  setChapterCoverError('');
                }}
                className="border border-[rgba(255,255,255,0.12)] p-2 text-[#8c877d] hover:text-[#f2eee6]"
                aria-label="Tutup pengaturan foto sampul"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-5 aspect-[4/3] overflow-hidden border border-white/10 bg-[#0F0F10]">
              <img
                src={chapterCoverSrc || DEFAULT_CHAPTER_COVERS[CHAPTERS.indexOf(editingChapter)].src}
                alt={`Pratinjau sampul ${editingChapter}`}
                className="h-full w-full object-cover"
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 border border-[rgba(255,255,255,0.12)] px-3 py-3 text-xs text-[#C8B28E] hover:border-[#C8B28E]">
              <Upload className="h-3.5 w-3.5" />
              <span>
                {chapterCoverFile?.name || 'Unggah foto khusus (maks. 50 MB)'}
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handleChapterCoverUpload}
                className="hidden"
              />
            </label>
            <div className="my-4 flex items-center gap-3 text-[10px] uppercase tracking-[0.16em] text-[#78736a]">
              <span className="h-px flex-1 bg-white/10" />
              atau gunakan URL gambar
              <span className="h-px flex-1 bg-white/10" />
            </div>
            <input
              type="url"
              value={chapterCoverFile ? '' : chapterCoverSrc}
              onChange={(event) => {
                setChapterCoverSrc(event.target.value);
                setChapterCoverFile(null);
                setChapterCoverError('');
              }}
              placeholder="https://contoh.com/foto.jpg"
              className="w-full border border-[rgba(255,255,255,0.1)] bg-[#0F0F10] px-3 py-2.5 text-sm text-[#f2eee6] focus:border-[#C8B28E] focus:outline-none"
            />
            <p className="mt-2 text-[10px] leading-relaxed text-[#78736a]">
              Setiap bab menyimpan satu foto sampul. Unggahan disimpan di Cloudinary; URL eksternal
              digunakan langsung dan tidak memakai storage Cloudinary.
            </p>
            {chapterCoverError && (
              <p role="alert" className="mt-3 text-xs text-[#d19a8a]">
                {chapterCoverError}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsChapterCoverModalOpen(false)}
                className="border border-white/15 px-4 py-2 text-[11px] uppercase tracking-[0.14em] text-[#a6a196] hover:border-white/30"
              >
                Batal
              </button>
              <button
                type="submit"
                className="border border-[#C8B28E] bg-[#C8B28E]/10 px-4 py-2 text-[11px] uppercase tracking-[0.14em] text-[#e5d5b8] transition-colors hover:bg-[#C8B28E] hover:text-[#0F0F10]"
              >
                Simpan Sampul
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =========================================================
          8. MODAL "GANTI LAGU" (EDITOR)
         ========================================================= */}
      {isAudioModalOpen && role === 'editor' && (
        <div
          className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#0a0a09]/85 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="modal-panel w-full max-w-md border border-[rgba(255,255,255,0.1)] bg-[#151517] p-6 md:p-8">
            <div className="flex items-start justify-between border-b border-[rgba(255,255,255,0.09)] pb-4 mb-5">
              <div>
                <p className="text-[10px] uppercase tracking-[0.22em] text-[#C8B28E]">
                  Audio Latar · Editor
                </p>
                <h2 className="font-serif-ed text-2xl font-normal text-[#f2eee6]">
                  Ganti Soundtrack
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  previewAudioRef.current?.pause();
                  setIsPreviewingAudio(false);
                  setIsAudioModalOpen(false);
                }}
                className="text-[#8c877d] hover:text-[#f2eee6]"
                aria-label="Tutup pengaturan soundtrack"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAudioSelection} className="space-y-4">
              <label className="block text-[11px] uppercase tracking-[0.14em] text-[#8c877d]">
                Pilihan backsound
                <select
                  value={audioDraftId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    previewAudioRef.current?.pause();
                    setIsPreviewingAudio(false);
                    setAudioDraftId(nextId);
                    setPreviewTrack(
                      resolveTrackSetting(createTrackSetting(nextId, audioTracks), audioTracks)
                    );
                    setAudioModalError('');
                  }}
                  className="mt-2 w-full border border-[rgba(255,255,255,0.1)] bg-[#0F0F10] px-3 py-2.5 text-sm normal-case tracking-normal text-[#f2eee6] focus:border-[#C8B28E] focus:outline-none"
                >
                  <option value="random">Acak setiap pengunjung membuka arsip</option>
                  {audioTracks.map((audioTrack) => (
                    <option key={audioTrack.id} value={audioTrack.id}>
                      {audioTrack.judul}
                    </option>
                  ))}
                </select>
              </label>

              <p className="text-xs leading-relaxed text-[#8c877d]">
                Simpan pilihan default untuk semua pengunjung. Pengunjung tetap bisa memilih lagu
                berbeda untuk perangkatnya sendiri.
              </p>
              {audioTracks.length === 0 && (
                <p className="text-xs text-[#d19a8a]">
                  Belum ada file audio. Tambahkan MP3, WAV, OGG, M4A, atau AAC ke public/audio.
                </p>
              )}

              {audioModalError && <p className="text-xs text-[#d19a8a]">{audioModalError}</p>}

              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={handlePreviewAudio}
                  className="inline-flex w-full items-center justify-center gap-2 border border-[rgba(255,255,255,0.12)] py-2.5 text-[11px] uppercase tracking-[0.18em] text-[#e5d5b8] hover:border-[#C8B28E] transition-colors"
                >
                  {isPreviewingAudio ? (
                    <Pause className="h-3.5 w-3.5" />
                  ) : (
                    <Play className="h-3.5 w-3.5" />
                  )}
                  {isPreviewingAudio ? 'Jeda Preview' : 'Preview Lagu'}
                </button>
                <button
                  type="submit"
                  className="w-full border border-[#C8B28E] bg-[#C8B28E]/10 py-2.5 text-[11px] uppercase tracking-[0.18em] text-[#e5d5b8] hover:bg-[#C8B28E] hover:text-[#0F0F10] transition-colors"
                >
                  Simpan Pilihan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}