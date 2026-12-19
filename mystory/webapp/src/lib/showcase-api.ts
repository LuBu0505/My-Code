/**
 * 展示功能API客户端
 */

import { api } from './api';
import {
  StoryFilter,
  TimelineResponse,
  CategoriesSummary,
  PopularTags,
  BGMInfo,
} from '@/types/showcase';

// 获取时间线故事
export async function fetchTimelineStories(filter: StoryFilter): Promise<TimelineResponse> {
  const response = await api.post('/showcase/timeline', filter);
  return response.data;
}

// 获取分类统计
export async function fetchCategoriesSummary(): Promise<CategoriesSummary> {
  const response = await api.get('/showcase/categories/summary');
  return response.data;
}

// 获取热门标签
export async function fetchPopularTags(limit: number = 10): Promise<PopularTags> {
  const response = await api.get('/showcase/tags/popular', {
    params: { limit },
  });
  return response.data;
}

// 上传BGM文件
export async function uploadBGM(file: File, name: string): Promise<BGMInfo> {
  const formData = new FormData();
  formData.append('bgm_file', file);
  formData.append('name', name);
  
  const response = await api.post('/showcase/bgm/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return response.data;
}

// 获取BGM列表
export async function fetchBGMList(): Promise<BGMInfo[]> {
  const response = await api.get('/showcase/bgm/list');
  return response.data.bgm_files || [];
}

// 生成展示分享链接
export async function generateShareLink(
  filter: StoryFilter,
  bgmId?: string,
  settings?: any
): Promise<string> {
  const response = await api.post('/showcase/share/generate', {
    filter,
    bgm_id: bgmId,
    settings,
  });
  return response.data.share_url;
}

// 获取分享的展示
export async function fetchSharedShowcase(shareId: string): Promise<TimelineResponse & { settings: any }> {
  const response = await api.get(`/showcase/share/${shareId}`);
  return response.data;
}

// 导出展示为视频
export async function exportShowcaseAsVideo(
  filter: StoryFilter,
  bgmId?: string,
  settings?: any
): Promise<{ job_id: string; status_url: string }> {
  const response = await api.post('/showcase/export/video', {
    filter,
    bgm_id: bgmId,
    settings,
  });
  return response.data;
}

// 检查导出状态
export async function checkExportStatus(jobId: string): Promise<{
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress?: number;
  download_url?: string;
  error_message?: string;
}> {
  const response = await api.get(`/showcase/export/status/${jobId}`);
  return response.data;
}

// 工具函数：构建时间筛选器
export function buildTimeFilter(
  preset: string,
  customStart?: Date,
  customEnd?: Date
): { preset: string; start_date?: string; end_date?: string } {
  if (preset === 'custom' && customStart && customEnd) {
    return {
      preset: 'custom',
      start_date: customStart.toISOString(),
      end_date: customEnd.toISOString(),
    };
  }
  return { preset };
}

// 工具函数：构建完整筛选器
export function buildStoryFilter(
  timeRange: string,
  categories: string[],
  tags: string[],
  hasVideo?: boolean,
  hasPhotos?: boolean,
  customStart?: Date,
  customEnd?: Date,
  limit: number = 50,
  offset: number = 0
): StoryFilter {
  return {
    time_range: buildTimeFilter(timeRange, customStart, customEnd),
    categories: categories.length > 0 ? categories : undefined,
    tags: tags.length > 0 ? tags : undefined,
    has_video: hasVideo,
    has_photos: hasPhotos,
    limit,
    offset,
  };
}

// 工具函数：计算预估总时长
export function calculateTotalShowcaseDuration(
  stories: TimelineResponse['stories']
): number {
  return stories.reduce((total, story) => total + story.duration_estimate, 0);
}

// 工具函数：格式化时间范围显示
export function formatTimeRangeDisplay(
  timeRange: string,
  customStart?: Date,
  customEnd?: Date
): string {
  if (timeRange === 'custom' && customStart && customEnd) {
    return `${customStart.toLocaleDateString()} - ${customEnd.toLocaleDateString()}`;
  }
  
  const labels: Record<string, string> = {
    '1d': '今天',
    '3d': '最近3天',
    '7d': '最近7天',
    '15d': '最近15天',
    '30d': '最近30天',
    'custom': '自定义时间',
  };
  
  return labels[timeRange] || '未知时间段';
}

// 工具函数：获取分类颜色
export function getCategoryColor(category: string): string {
  const colors: Record<string, string> = {
    '生活': '#3B82F6',
    '工作': '#10B981',
    '学习': '#8B5CF6',
    '运动': '#EF4444',
    '杂项': '#F59E0B',
  };
  return colors[category] || '#6B7280';
}

// 工具函数：验证BGM文件
export function validateBGMFile(file: File): { valid: boolean; error?: string } {
  const validTypes = ['audio/mpeg', 'audio/wav', 'audio/mp4', 'audio/ogg', 'audio/x-m4a'];
  const maxSize = 50 * 1024 * 1024; // 50MB
  
  if (!validTypes.includes(file.type)) {
    return {
      valid: false,
      error: '不支持的文件格式，请上传 MP3、WAV、M4A 或 OGG 格式的音频文件',
    };
  }
  
  if (file.size > maxSize) {
    return {
      valid: false,
      error: '文件大小超过限制，最大支持 50MB',
    };
  }
  
  return { valid: true };
}

// 工具函数：生成预览缩略图URL
export function generateStoryThumbnail(story: TimelineResponse['stories'][0]): string {
  if (story.media_files && story.media_files.length > 0) {
    const firstMedia = story.media_files[0];
    return firstMedia.thumbnail_url || firstMedia.file_url;
  }
  return '';
}