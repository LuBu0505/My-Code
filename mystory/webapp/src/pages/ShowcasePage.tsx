/**
 * 故事展示页面
 * 
 * 功能：
 * 1. 时间筛选器（1天/3天/7天/15天/30天/自定义）
 * 2. 分类过滤（生活/工作/学习/运动/杂项）
 * 3. 标签过滤
 * 4. 故事线播放器
 * 5. BGM上传和选择
 */

import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Music,
  Image as ImageIcon,
  Video,
  Calendar,
  Filter,
  Tag,
  Clock,
  Upload,
  Download,
  Share,
  Settings,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { useShowcaseStore } from '@/store/showcase-store';
import { StoryForShowcase } from '@/types/showcase';
import { ScrollArea } from '@/components/ui/scroll-area';
import { getMediaUrl, getThumbUrl } from '@/lib/api';

// 故事播放器组件
const StoryPlayer: React.FC<{ story: StoryForShowcase; isActive: boolean }> = ({ 
  story, 
  isActive 
}) => {
  const [currentMediaIndex, setCurrentMediaIndex] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaFiles = story.media_files || [];
  
  const currentMedia = mediaFiles[currentMediaIndex];
  
  // 如果是视频且激活，自动播放
  useEffect(() => {
    if (isActive && currentMedia?.file_type === 'video' && videoRef.current) {
      videoRef.current.play().catch(console.error);
    }
  }, [isActive, currentMedia]);
  
  const handleNextMedia = () => {
    if (currentMediaIndex < mediaFiles.length - 1) {
      setCurrentMediaIndex(currentMediaIndex + 1);
    }
  };
  
  const handlePrevMedia = () => {
    if (currentMediaIndex > 0) {
      setCurrentMediaIndex(currentMediaIndex - 1);
    }
  };
  
  if (mediaFiles.length === 0) {
    return (
      <div className="flex items-center justify-center h-96 bg-gray-100 dark:bg-gray-800 rounded-lg">
        <div className="text-center">
          <ImageIcon className="w-12 h-12 mx-auto text-gray-400 mb-4" />
          <p className="text-gray-500">无媒体文件</p>
          <p className="text-gray-400 text-sm mt-2">{story.description || '纯文字故事'}</p>
        </div>
      </div>
    );
  }
  
  return (
    <div className="relative h-96 overflow-hidden rounded-lg bg-black">
      {/* 当前媒体 */}
      {currentMedia && (
        <>
          {currentMedia.file_type === 'video' ? (
            <video
              ref={videoRef}
              src={getMediaUrl(currentMedia.file_url)}
              className="w-full h-full object-contain"
              controls
              autoPlay={isActive}
              muted={!isActive}
            />
          ) : (
            <img
              src={getMediaUrl(currentMedia.file_url)}
              alt={story.title || '故事图片'}
              className="w-full h-full object-contain"
            />
          )}
        </>
      )}
      
      {/* 导航按钮 */}
      {mediaFiles.length > 1 && (
        <>
          <Button
            variant="ghost"
            size="icon"
            className="absolute left-4 top-1/2 -translate-y-1/2 bg-black/50 text-white hover:bg-black/70"
            onClick={handlePrevMedia}
            disabled={currentMediaIndex === 0}
          >
            <ChevronLeft className="w-6 h-6" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-4 top-1/2 -translate-y-1/2 bg-black/50 text-white hover:bg-black/70"
            onClick={handleNextMedia}
            disabled={currentMediaIndex === mediaFiles.length - 1}
          >
            <ChevronRight className="w-6 h-6" />
          </Button>
          
          {/* 缩略图指示器 */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1">
            {mediaFiles.map((_, idx) => (
              <button
                key={idx}
                className={cn(
                  "w-2 h-2 rounded-full transition-all",
                  idx === currentMediaIndex 
                    ? "bg-white w-4" 
                    : "bg-white/50"
                )}
                onClick={() => setCurrentMediaIndex(idx)}
              />
            ))}
          </div>
        </>
      )}
      
      {/* 滚动字幕 */}
      {isActive && (story.description || story.rich_content) && (
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-4">
          <ScrollArea className="h-16">
            <p className="text-white text-sm animate-marquee">
              {story.description || '故事内容...'}
            </p>
          </ScrollArea>
        </div>
      )}
    </div>
  );
};

// 时间筛选器组件
const TimeRangeFilter: React.FC<{
  value: string;
  onChange: (value: string) => void;
  customStart: Date | null;
  customEnd: Date | null;
  onCustomStartChange: (date: Date | null) => void;
  onCustomEndChange: (date: Date | null) => void;
}> = ({ 
  value, 
  onChange, 
  customStart, 
  customEnd, 
  onCustomStartChange, 
  onCustomEndChange 
}) => {
  const presets = [
    { label: '今天', value: '1d' },
    { label: '最近3天', value: '3d' },
    { label: '最近7天', value: '7d' },
    { label: '最近15天', value: '15d' },
    { label: '最近30天', value: '30d' },
    { label: '自定义', value: 'custom' },
  ];
  
  return (
    <div className="space-y-4">
      <div className="flex gap-2 flex-wrap">
        {presets.map(preset => (
          <Button
            key={preset.value}
            variant={value === preset.value ? "default" : "outline"}
            size="sm"
            onClick={() => onChange(preset.value)}
          >
            {preset.label}
          </Button>
        ))}
      </div>
      
      {value === 'custom' && (
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label>开始日期</Label>
            <Input
              type="date"
              value={customStart ? format(customStart, 'yyyy-MM-dd') : ''}
              onChange={(e) => {
                const date = e.target.value ? new Date(e.target.value) : null;
                onCustomStartChange(date);
              }}
            />
          </div>
          <div>
            <Label>结束日期</Label>
            <Input
              type="date"
              value={customEnd ? format(customEnd, 'yyyy-MM-dd') : ''}
              onChange={(e) => {
                const date = e.target.value ? new Date(e.target.value) : null;
                onCustomEndChange(date);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

// 分类筛选器组件
const CategoryFilter: React.FC<{
  selected: string[];
  onChange: (selected: string[]) => void;
}> = ({ selected, onChange }) => {
  const categories = ['生活', '工作', '学习', '运动', '杂项'];
  
  const handleToggle = (category: string) => {
    if (selected.includes(category)) {
      onChange(selected.filter(c => c !== category));
    } else {
      onChange([...selected, category]);
    }
  };
  
  return (
    <div className="space-y-2">
      {categories.map(category => (
        <div key={category} className="flex items-center space-x-2">
          <Checkbox
            id={`category-${category}`}
            checked={selected.includes(category)}
            onCheckedChange={() => handleToggle(category)}
          />
          <Label htmlFor={`category-${category}`} className="cursor-pointer">
            {category}
          </Label>
          <Badge variant="outline" className="ml-auto">
            0 {/* TODO: 获取实际数量 */}
          </Badge>
        </div>
      ))}
    </div>
  );
};

// 主展示页面
const ShowcasePage: React.FC = () => {
  const navigate = useNavigate();
  const {
    stories,
    isLoading,
    timeRange,
    selectedCategories,
    bgmUrl,
    isPlaying,
    currentStoryIndex,
    fetchTimelineStories,
    setTimeRange,
    setSelectedCategories,
    setBgmUrl,
    play,
    pause,
    nextStory,
    prevStory,
    jumpToStory,
  } = useShowcaseStore();
  
  const [activeTab, setActiveTab] = useState('filter');
  const [customStartDate, setCustomStartDate] = useState<Date | null>(null);
  const [customEndDate, setCustomEndDate] = useState<Date | null>(null);
  
  // 加载故事
  useEffect(() => {
    fetchTimelineStories();
  }, [fetchTimelineStories]);
  
  // 处理时间范围变化
  const handleTimeRangeChange = (value: string) => {
    setTimeRange(value);
  };
  
  // 处理分类变化
  const handleCategoryChange = (selected: string[]) => {
    setSelectedCategories(selected);
  };
  
  // 处理BGM上传
  const handleBgmUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // TODO: 上传到服务器并获取URL
      const url = URL.createObjectURL(file);
      setBgmUrl(url);
    }
  };
  
  // 播放控制
  const handlePlay = () => {
    if (isPlaying) {
      pause();
    } else {
      play();
    }
  };
  
  const currentStory = stories[currentStoryIndex];
  
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-950 p-4 md:p-6">
      <div className="max-w-7xl mx-auto">
        {/* 顶部标题和导航 */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
              故事展示
            </h1>
            <p className="text-gray-600 dark:text-gray-400 mt-2">
              创建属于你的时光回忆录
            </p>
          </div>
          <div className="flex gap-2">
            <Button 
              variant="outline" 
              onClick={() => navigate('/')}
            >
              返回首页
            </Button>
            <Button variant="default">
              <Share className="w-4 h-4 mr-2" />
              分享展示
            </Button>
          </div>
        </div>
        
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* 左侧控制面板 */}
          <div className="lg:col-span-1 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Filter className="w-5 h-5" />
                  筛选器
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* 时间范围 */}
                <div>
                  <Label className="mb-3 block">时间范围</Label>
                  <TimeRangeFilter
                    value={timeRange}
                    onChange={handleTimeRangeChange}
                    customStart={customStartDate}
                    customEnd={customEndDate}
                    onCustomStartChange={setCustomStartDate}
                    onCustomEndChange={setCustomEndDate}
                  />
                </div>
                
                {/* 分类筛选 */}
                <div>
                  <Label className="mb-3 block">分类</Label>
                  <CategoryFilter
                    selected={selectedCategories}
                    onChange={handleCategoryChange}
                  />
                </div>
                
                {/* 应用筛选按钮 */}
                <Button 
                  className="w-full"
                  onClick={fetchTimelineStories}
                  disabled={isLoading}
                >
                  {isLoading ? '加载中...' : '应用筛选'}
                </Button>
              </CardContent>
            </Card>
            
            {/* BGM控制 */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Music className="w-5 h-5" />
                  背景音乐
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-2">
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => document.getElementById('bgm-upload')?.click()}
                  >
                    <Upload className="w-4 h-4 mr-2" />
                    上传音乐
                  </Button>
                  <input
                    id="bgm-upload"
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={handleBgmUpload}
                  />
                  
                  {bgmUrl && (
                    <Button 
                      variant="ghost" 
                      size="sm"
                      onClick={() => setBgmUrl(null)}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  )}
                </div>
                
                {bgmUrl && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600 dark:text-gray-400">
                        当前音乐: {bgmUrl.split('/').pop()}
                      </span>
                      <span className="text-xs text-gray-500">03:45</span>
                    </div>
                    <Slider defaultValue={[30]} max={100} step={1} />
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
          
          {/* 右侧主内容区 */}
          <div className="lg:col-span-3 space-y-6">
            {/* 播放器控制栏 */}
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={prevStory}
                      disabled={currentStoryIndex === 0}
                    >
                      <SkipBack className="w-5 h-5" />
                    </Button>
                    
                    <Button
                      variant="default"
                      size="icon"
                      className="w-12 h-12"
                      onClick={handlePlay}
                    >
                      {isPlaying ? (
                        <Pause className="w-6 h-6" />
                      ) : (
                        <Play className="w-6 h-6" />
                      )}
                    </Button>
                    
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={nextStory}
                      disabled={currentStoryIndex === stories.length - 1}
                    >
                      <SkipForward className="w-5 h-5" />
                    </Button>
                  </div>
                  
                  <div className="flex items-center gap-4">
                    <div className="text-center">
                      <div className="text-lg font-semibold">
                        {currentStoryIndex + 1} / {stories.length}
                      </div>
                      <div className="text-sm text-gray-500">
                        {currentStory && format(new Date(currentStory.happened_at), 'yyyy-MM-dd HH:mm')}
                      </div>
                    </div>
                    
                    <Button variant="ghost" size="icon">
                      <Settings className="w-5 h-5" />
                    </Button>
                  </div>
                </div>
                
                {/* 进度条 */}
                <div className="mt-4">
                  <Slider 
                    value={[currentStoryIndex]} 
                    max={Math.max(0, stories.length - 1)}
                    step={1}
                    onValueChange={([value]) => jumpToStory(value)}
                  />
                  <div className="flex justify-between text-sm text-gray-500 mt-2">
                    <span>开始</span>
                    <span>总时长: {stories.reduce((sum, s) => sum + s.duration_estimate, 0)}秒</span>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            {/* 故事播放器 */}
            <Card>
              <CardContent className="p-0">
                {currentStory ? (
                  <StoryPlayer 
                    story={currentStory} 
                    isActive={isPlaying} 
                  />
                ) : (
                  <div className="h-96 flex items-center justify-center">
                    <div className="text-center">
                      <ImageIcon className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                      <p className="text-gray-600 dark:text-gray-400">
                        {stories.length === 0 ? '没有找到符合条件的故事' : '请选择要播放的故事'}
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
            
            {/* 故事缩略图网格 */}
            <Card>
              <CardHeader>
                <CardTitle>故事列表</CardTitle>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <div className="text-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 dark:border-white mx-auto"></div>
                    <p className="mt-2 text-gray-500">加载故事中...</p>
                  </div>
                ) : stories.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-gray-500">没有找到故事，请调整筛选条件</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {stories.map((story, index) => (
                      <button
                        key={story.id}
                        className={cn(
                          "relative overflow-hidden rounded-lg border-2 transition-all",
                          index === currentStoryIndex
                            ? "border-blue-500 ring-2 ring-blue-500/20"
                            : "border-transparent hover:border-gray-300 dark:hover:border-gray-700"
                        )}
                        onClick={() => jumpToStory(index)}
                      >
                        {/* 缩略图 */}
                        {story.media_files && story.media_files.length > 0 ? (
                          <div className="aspect-square overflow-hidden bg-gray-100 dark:bg-gray-800">
                            {story.media_files[0].file_type === 'video' ? (
                              <div className="relative w-full h-full">
                                <img
                                  src={getMediaUrl(story.media_files[0].thumbnail_url || story.media_files[0].file_url)}
                                  alt={story.title || '故事缩略图'}
                                  className="w-full h-full object-cover"
                                />
                                <Video className="absolute bottom-2 right-2 w-5 h-5 text-white bg-black/50 rounded p-1" />
                              </div>
                            ) : (
                              <img
                                src={getThumbUrl(story.media_files[0])}
                                alt={story.title || '故事缩略图'}
                                className="w-full h-full object-cover"
                              />
                            )}
                          </div>
                        ) : (
                          <div className="aspect-square flex items-center justify-center bg-gray-100 dark:bg-gray-800">
                            <ImageIcon className="w-8 h-8 text-gray-400" />
                          </div>
                        )}
                        
                        {/* 底部信息 */}
                        <div className="p-2 bg-white dark:bg-gray-900">
                          <p className="text-xs font-medium truncate text-gray-900 dark:text-white">
                            {story.title || format(new Date(story.happened_at), 'MM-dd HH:mm')}
                          </p>
                          <div className="flex items-center justify-between mt-1">
                            <Badge variant="outline" className="text-xs">
                              {story.category || '未分类'}
                            </Badge>
                            <span className="text-xs text-gray-500">
                              {story.duration_estimate}s
                            </span>
                          </div>
                        </div>
                        
                        {/* 播放指示器 */}
                        {index === currentStoryIndex && isPlaying && (
                          <div className="absolute top-2 right-2">
                            <div className="flex gap-0.5">
                              {[1, 2, 3, 2, 1].map((h, i) => (
                                <div
                                  key={i}
                                  className="w-1 bg-blue-500 animate-pulse"
                                  style={{ height: `${h * 4}px` }}
                                />
                              ))}
                            </div>
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
        
        {/* 底部信息 */}
        <div className="mt-8 text-center text-sm text-gray-500">
          <p>
            共 {stories.length} 个故事，总时长约{' '}
            {Math.floor(stories.reduce((sum, s) => sum + s.duration_estimate, 0) / 60)} 分{' '}
            {stories.reduce((sum, s) => sum + s.duration_estimate, 0) % 60} 秒
          </p>
        </div>
      </div>
      
      {/* 全局样式 */}
      <style jsx>{`
        @keyframes marquee {
          0% { transform: translateX(100%); }
          100% { transform: translateX(-100%); }
        }
        .animate-marquee {
          animation: marquee 20s linear infinite;
          white-space: nowrap;
        }
      `}</style>
    </div>
  );
};

export default ShowcasePage;