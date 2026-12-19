/**
 * 展示功能的状态管理
 * 
 * 管理：
 * 1. 故事列表和筛选条件
 * 2. 播放状态
 * 3. BGM控制
 * 4. 转场动画
 */

import { create } from 'zustand';
import { api } from '@/lib/api';
import { StoryForShowcase } from '@/types/showcase';

interface ShowcaseState {
  // 故事数据
  stories: StoryForShowcase[];
  isLoading: boolean;
  error: string | null;
  
  // 筛选条件
  timeRange: string; // '1d', '3d', '7d', '15d', '30d', 'custom'
  selectedCategories: string[];
  selectedTags: string[];
  hasVideo: boolean | null;
  hasPhotos: boolean | null;
  
  // 播放状态
  isPlaying: boolean;
  currentStoryIndex: number;
  playSpeed: number; // 播放速度，1为正常
  isLooping: boolean;
  
  // BGM控制
  bgmUrl: string | null;
  bgmVolume: number;
  isBgmPlaying: boolean;
  
  // 转场设置
  transitionType: string; // 'fade', 'slide', 'zoom', 'flip'
  transitionDuration: number; // 毫秒
  
  // 字幕设置
  showSubtitles: boolean;
  subtitleSpeed: number;
  subtitleSize: number;
  
  // 操作函数
  fetchTimelineStories: () => Promise<void>;
  setTimeRange: (range: string) => void;
  setSelectedCategories: (categories: string[]) => void;
  setSelectedTags: (tags: string[]) => void;
  setHasVideo: (hasVideo: boolean | null) => void;
  setHasPhotos: (hasPhotos: boolean | null) => void;
  
  // 播放控制
  play: () => void;
  pause: () => void;
  nextStory: () => void;
  prevStory: () => void;
  jumpToStory: (index: number) => void;
  setPlaySpeed: (speed: number) => void;
  toggleLoop: () => void;
  
  // BGM控制
  setBgmUrl: (url: string | null) => void;
  setBgmVolume: (volume: number) => void;
  toggleBgm: () => void;
  
  // 转场设置
  setTransitionType: (type: string) => void;
  setTransitionDuration: (duration: number) => void;
  
  // 字幕设置
  toggleSubtitles: () => void;
  setSubtitleSpeed: (speed: number) => void;
  setSubtitleSize: (size: number) => void;
  
  // 导出功能
  exportShowcase: () => Promise<string>;
}

export const useShowcaseStore = create<ShowcaseState>((set, get) => ({
  // 初始状态
  stories: [],
  isLoading: false,
  error: null,
  
  timeRange: '7d',
  selectedCategories: [],
  selectedTags: [],
  hasVideo: null,
  hasPhotos: null,
  
  isPlaying: false,
  currentStoryIndex: 0,
  playSpeed: 1,
  isLooping: false,
  
  bgmUrl: null,
  bgmVolume: 0.7,
  isBgmPlaying: false,
  
  transitionType: 'fade',
  transitionDuration: 1000,
  
  showSubtitles: true,
  subtitleSpeed: 1,
  subtitleSize: 16,
  
  // 获取故事时间线
  fetchTimelineStories: async () => {
    set({ isLoading: true, error: null });
    
    try {
      const { timeRange, selectedCategories, selectedTags, hasVideo, hasPhotos } = get();
      
      // 构建筛选条件
      const filter = {
        time_range: {
          preset: timeRange,
          start_date: null,
          end_date: null,
        },
        categories: selectedCategories.length > 0 ? selectedCategories : undefined,
        tags: selectedTags.length > 0 ? selectedTags : undefined,
        has_video: hasVideo,
        has_photos: hasPhotos,
        limit: 50,
        offset: 0,
      };
      
      const response = await api.post('/showcase/timeline', filter);
      
      if (response.data) {
        set({ 
          stories: response.data.stories,
          isLoading: false,
          currentStoryIndex: 0,
        });
      }
    } catch (error: any) {
      console.error('获取故事时间线失败:', error);
      set({ 
        error: error.message || '获取故事失败',
        isLoading: false,
        stories: [],
      });
    }
  },
  
  // 筛选条件设置
  setTimeRange: (range: string) => set({ timeRange: range }),
  setSelectedCategories: (categories: string[]) => set({ selectedCategories: categories }),
  setSelectedTags: (tags: string[]) => set({ selectedTags: tags }),
  setHasVideo: (hasVideo: boolean | null) => set({ hasVideo }),
  setHasPhotos: (hasPhotos: boolean | null) => set({ hasPhotos }),
  
  // 播放控制
  play: () => {
    set({ isPlaying: true });
    // 如果BGM已设置，也播放BGM
    const { bgmUrl, isBgmPlaying } = get();
    if (bgmUrl && !isBgmPlaying) {
      set({ isBgmPlaying: true });
    }
  },
  
  pause: () => {
    set({ isPlaying: false });
    // 暂停BGM
    set({ isBgmPlaying: false });
  },
  
  nextStory: () => {
    const { currentStoryIndex, stories, isLooping } = get();
    
    if (currentStoryIndex < stories.length - 1) {
      set({ currentStoryIndex: currentStoryIndex + 1 });
    } else if (isLooping) {
      set({ currentStoryIndex: 0 });
    }
  },
  
  prevStory: () => {
    const { currentStoryIndex } = get();
    if (currentStoryIndex > 0) {
      set({ currentStoryIndex: currentStoryIndex - 1 });
    }
  },
  
  jumpToStory: (index: number) => {
    const { stories } = get();
    if (index >= 0 && index < stories.length) {
      set({ currentStoryIndex: index });
    }
  },
  
  setPlaySpeed: (speed: number) => set({ playSpeed: Math.max(0.5, Math.min(3, speed)) }),
  toggleLoop: () => set(state => ({ isLooping: !state.isLooping })),
  
  // BGM控制
  setBgmUrl: (url: string | null) => set({ bgmUrl: url, isBgmPlaying: false }),
  setBgmVolume: (volume: number) => set({ bgmVolume: Math.max(0, Math.min(1, volume)) }),
  toggleBgm: () => set(state => ({ isBgmPlaying: !state.isBgmPlaying })),
  
  // 转场设置
  setTransitionType: (type: string) => set({ transitionType: type }),
  setTransitionDuration: (duration: number) => 
    set({ transitionDuration: Math.max(200, Math.min(3000, duration)) }),
  
  // 字幕设置
  toggleSubtitles: () => set(state => ({ showSubtitles: !state.showSubtitles })),
  setSubtitleSpeed: (speed: number) => 
    set({ subtitleSpeed: Math.max(0.5, Math.min(3, speed)) }),
  setSubtitleSize: (size: number) => 
    set({ subtitleSize: Math.max(12, Math.min(32, size)) }),
  
  // 导出功能
  exportShowcase: async () => {
    try {
      const state = get();
      const exportData = {
        stories: state.stories,
        settings: {
          bgmUrl: state.bgmUrl,
          transitionType: state.transitionType,
          transitionDuration: state.transitionDuration,
          showSubtitles: state.showSubtitles,
          subtitleSpeed: state.subtitleSpeed,
          subtitleSize: state.subtitleSize,
        },
        timestamp: new Date().toISOString(),
      };
      
      // 这里可以生成一个可分享的链接或文件
      const exportUrl = `mystory:showcase:${btoa(JSON.stringify(exportData))}`;
      return exportUrl;
    } catch (error) {
      console.error('导出失败:', error);
      throw error;
    }
  },
}));

// 自动播放下一故事
let autoPlayTimer: NodeJS.Timeout | null = null;

export const setupAutoPlay = () => {
  const store = useShowcaseStore;
  
  // 清除现有定时器
  if (autoPlayTimer) {
    clearTimeout(autoPlayTimer);
  }
  
  // 监听播放状态
  const unsubscribe = store.subscribe(
    (state) => ({ isPlaying: state.isPlaying, currentStoryIndex: state.currentStoryIndex }),
    (newState, oldState) => {
      if (newState.isPlaying && newState.isPlaying !== oldState?.isPlaying) {
        // 开始播放时设置自动切换
        scheduleNextStory();
      } else if (!newState.isPlaying) {
        // 暂停时清除定时器
        if (autoPlayTimer) {
          clearTimeout(autoPlayTimer);
          autoPlayTimer = null;
        }
      }
    }
  );
  
  function scheduleNextStory() {
    const state = store.getState();
    if (!state.isPlaying || state.stories.length === 0) return;
    
    const currentStory = state.stories[state.currentStoryIndex];
    const duration = currentStory.duration_estimate * 1000 / state.playSpeed;
    
    autoPlayTimer = setTimeout(() => {
      const currentState = store.getState();
      if (currentState.isPlaying) {
        if (currentState.currentStoryIndex < currentState.stories.length - 1) {
          store.getState().nextStory();
          scheduleNextStory();
        } else if (currentState.isLooping) {
          store.getState().jumpToStory(0);
          scheduleNextStory();
        } else {
          store.getState().pause();
        }
      }
    }, duration);
  }
  
  return unsubscribe;
};