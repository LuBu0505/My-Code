/**
 * 展示功能相关类型定义
 */

import { MediaType } from './story';

// API响应类型
export interface TimeRangeFilter {
  start_date?: string;
  end_date?: string;
  preset?: string;
}

export interface StoryFilter {
  time_range?: TimeRangeFilter;
  categories?: string[];
  tags?: string[];
  has_video?: boolean;
  has_photos?: boolean;
  limit: number;
  offset: number;
}

export interface MediaFile {
  id: number;
  story_id: number;
  file_type: MediaType;
  original_name?: string;
  file_path: string;
  file_url: string;
  thumbnail_url?: string;
  file_size?: number;
  width?: number;
  height?: number;
  duration?: number;
  sort_order: number;
  created_at: string;
}

export interface StoryForShowcase {
  id: number;
  title?: string;
  description?: string;
  category?: string;
  tags: string[];
  happened_at: string;
  media_files: MediaFile[];
  rich_content?: string;
  duration_estimate: number;
}

export interface TimelineResponse {
  stories: StoryForShowcase[];
  total: number;
  time_range_start: string;
  time_range_end: string;
  categories_summary: Record<string, number>;
}

export interface BGMInfo {
  id: string;
  name: string;
  url: string;
  duration: number;
  file_size: number;
}

export interface CategoriesSummary {
  categories: Record<string, number>;
}

export interface PopularTags {
  tags: Array<{ name: string; count: number }>;
}

// 播放器配置类型
export interface PlayerConfig {
  transitionType: TransitionType;
  transitionDuration: number;
  playSpeed: number;
  isLooping: boolean;
  showSubtitles: boolean;
  subtitleSpeed: number;
  subtitleSize: number;
}

export type TransitionType = 'fade' | 'slide' | 'zoom' | 'flip' | 'cube' | 'card';

// 转场动画配置
export interface TransitionConfig {
  type: TransitionType;
  duration: number;
  easing?: string;
  direction?: 'horizontal' | 'vertical' | 'diagonal';
}

// BGM配置
export interface BGMConfig {
  url: string | null;
  volume: number;
  isPlaying: boolean;
  fadeInDuration: number;
  fadeOutDuration: number;
  loop: boolean;
}

// 字幕配置
export interface SubtitleConfig {
  enabled: boolean;
  position: 'bottom' | 'top' | 'center';
  backgroundColor: string;
  textColor: string;
  fontSize: number;
  fontFamily: string;
  speed: number;
  maxLines: number;
}

// 导出配置
export interface ShowcaseExportConfig {
  stories: StoryForShowcase[];
  playerConfig: PlayerConfig;
  bgmConfig: BGMConfig;
  subtitleConfig: SubtitleConfig;
  metadata: {
    title: string;
    description: string;
    createdAt: string;
    duration: number;
    storyCount: number;
    author: string;
  };
}

// 时间范围预设
export type TimeRangePreset = '1d' | '3d' | '7d' | '15d' | '30d' | 'custom';

export const TIME_RANGE_PRESETS: Record<TimeRangePreset, string> = {
  '1d': '今天',
  '3d': '最近3天',
  '7d': '最近7天',
  '15d': '最近15天',
  '30d': '最近30天',
  'custom': '自定义',
};

// 分类选项
export const CATEGORY_OPTIONS = [
  { value: '生活', label: '生活', color: '#3B82F6' },
  { value: '工作', label: '工作', color: '#10B981' },
  { value: '学习', label: '学习', color: '#8B5CF6' },
  { value: '运动', label: '运动', color: '#EF4444' },
  { value: '杂项', label: '杂项', color: '#F59E0B' },
];

// 转场动画类型
export const TRANSITION_TYPES: { value: TransitionType; label: string; description: string }[] = [
  { value: 'fade', label: '淡入淡出', description: '平滑的透明度变化' },
  { value: 'slide', label: '滑动', description: '水平或垂直滑动切换' },
  { value: 'zoom', label: '缩放', description: '放大缩小效果' },
  { value: 'flip', label: '翻转', description: '3D卡片翻转效果' },
  { value: 'cube', label: '立方体', description: '3D立方体旋转' },
  { value: 'card', label: '卡片堆叠', description: '卡片堆叠切换效果' },
];

// BGM推荐列表
export const RECOMMENDED_BGM = [
  {
    id: 'bgm1',
    name: '宁静钢琴',
    url: '/bgm/peaceful-piano.mp3',
    duration: 180,
    mood: '平静',
    tempo: '慢',
  },
  {
    id: 'bgm2',
    name: '夏日微风',
    url: '/bgm/summer-breeze.mp3',
    duration: 210,
    mood: '欢快',
    tempo: '中',
  },
  {
    id: 'bgm3',
    name: '回忆时光',
    url: '/bgm/memories-time.mp3',
    duration: 240,
    mood: '怀旧',
    tempo: '慢',
  },
  {
    id: 'bgm4',
    name: '清晨阳光',
    url: '/bgm/morning-sunshine.mp3',
    duration: 195,
    mood: '温暖',
    tempo: '中',
  },
  {
    id: 'bgm5',
    name: '夜晚星空',
    url: '/bgm/night-stars.mp3',
    duration: 225,
    mood: '梦幻',
    tempo: '慢',
  },
];

// 工具函数
export function getCategoryColor(category?: string): string {
  if (!category) return '#6B7280';
  
  const option = CATEGORY_OPTIONS.find(opt => opt.value === category);
  return option?.color || '#6B7280';
}

export function getTransitionDuration(transitionType: TransitionType): number {
  const durations: Record<TransitionType, number> = {
    fade: 1000,
    slide: 800,
    zoom: 1200,
    flip: 1500,
    cube: 2000,
    card: 1000,
  };
  return durations[transitionType] || 1000;
}

export function calculateTotalDuration(stories: StoryForShowcase[]): number {
  return stories.reduce((total, story) => total + story.duration_estimate, 0);
}

export function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;
  
  if (hours > 0) {
    return `${hours}小时${minutes}分钟`;
  } else if (minutes > 0) {
    return `${minutes}分钟${remainingSeconds}秒`;
  } else {
    return `${remainingSeconds}秒`;
  }
}

export function getCategoryIcon(category: string): string {
  const icons: Record<string, string> = {
    '生活': '🏠',
    '工作': '💼',
    '学习': '📚',
    '运动': '⚽',
    '杂项': '📦',
  };
  return icons[category] || '📝';
}

export function validateStoryForShowcase(story: any): story is StoryForShowcase {
  return (
    story &&
    typeof story.id === 'number' &&
    typeof story.happened_at === 'string' &&
    Array.isArray(story.media_files) &&
    typeof story.duration_estimate === 'number'
  );
}