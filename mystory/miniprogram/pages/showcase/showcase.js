// 故事展示页面逻辑
const app = getApp();

Page({
  data: {
    // 故事数据
    stories: [],
    currentIndex: 0,
    currentStory: null,
    currentMedia: null,
    
    // 播放状态
    isPlaying: false,
    isLooping: false,
    currentTime: 0,
    totalDuration: 0,
    
    // 筛选条件
    timeRanges: [
      { label: '今天', value: '1d' },
      { label: '最近3天', value: '3d' },
      { label: '最近7天', value: '7d' },
      { label: '最近15天', value: '15d' },
      { label: '最近30天', value: '30d' },
      { label: '自定义', value: 'custom' },
    ],
    currentTimeRange: '7d',
    
    categories: [
      { label: '生活', value: '生活', count: 0 },
      { label: '工作', value: '工作', count: 0 },
      { label: '学习', value: '学习', count: 0 },
      { label: '运动', value: '运动', count: 0 },
      { label: '杂项', value: '杂项', count: 0 },
    ],
    currentCategories: [],
    
    // 字幕设置
    showSubtitles: true,
    
    // BGM设置
    showBgmPanel: false,
    bgmList: [],
    currentBgmId: null,
    isBgmPlaying: false,
    
    // 加载状态
    isLoading: false,
    hasMore: true,
    page: 1,
    pageSize: 20,
  },

  onLoad() {
    this.loadInitialData();
  },

  onShow() {
    // 页面显示时恢复播放状态
    if (this.data.isPlaying) {
      this.startAutoPlay();
    }
  },

  onHide() {
    // 页面隐藏时暂停播放
    this.pausePlayback();
  },

  onUnload() {
    // 页面卸载时清理
    this.clearTimers();
  },

  onPullDownRefresh() {
    // 下拉刷新
    this.refreshData();
  },

  // 加载初始数据
  async loadInitialData() {
    this.setData({ isLoading: true });
    
    try {
      // 加载分类统计
      await this.loadCategoriesSummary();
      
      // 加载故事列表
      await this.loadStories();
      
      // 加载BGM列表
      await this.loadBgmList();
      
    } catch (error) {
      console.error('加载数据失败:', error);
      wx.showToast({
        title: '数据加载失败',
        icon: 'error',
      });
    } finally {
      this.setData({ isLoading: false });
      wx.stopPullDownRefresh();
    }
  },

  // 刷新数据
  async refreshData() {
    this.setData({
      page: 1,
      hasMore: true,
      stories: [],
    });
    await this.loadStories();
  },

  // 加载分类统计
  async loadCategoriesSummary() {
    try {
      const response = await app.request('/showcase/categories/summary', 'GET');
      
      if (response.data && response.data.categories) {
        const categories = this.data.categories.map(cat => ({
          ...cat,
          count: response.data.categories[cat.value] || 0,
        }));
        
        this.setData({ categories });
      }
    } catch (error) {
      console.error('加载分类统计失败:', error);
    }
  },

  // 加载故事列表
  async loadStories() {
    if (this.data.isLoading || !this.data.hasMore) return;
    
    this.setData({ isLoading: true });
    
    try {
      const filter = this.buildStoryFilter();
      
      const response = await app.request('/showcase/timeline', 'POST', filter);
      
      if (response.data) {
        let newStories = response.data.stories || [];
        
        // 为每个故事添加hasVideo字段，用于WXML判断
        newStories = newStories.map(story => {
          return {
            ...story,
            hasVideo: story.mediaFiles && story.mediaFiles.some(m => m.type === 'video')
          };
        });
        
        const stories = this.data.page === 1 
          ? newStories 
          : [...this.data.stories, ...newStories];
        
        this.setData({
          stories,
          hasMore: newStories.length >= this.data.pageSize,
          page: this.data.page + 1,
        });
        
        // 如果有故事，设置当前故事
        if (stories.length > 0 && !this.data.currentStory) {
          this.setCurrentStory(0);
        }
      }
    } catch (error) {
      console.error('加载故事失败:', error);
      wx.showToast({
        title: '加载故事失败',
        icon: 'error',
      });
    } finally {
      this.setData({ isLoading: false });
    }
  },

  // 构建故事筛选器
  buildStoryFilter() {
    const { currentTimeRange, currentCategories } = this.data;
    
    return {
      time_range: {
        preset: currentTimeRange,
      },
      categories: currentCategories.length > 0 ? currentCategories : undefined,
      limit: this.data.pageSize,
      offset: (this.data.page - 1) * this.data.pageSize,
    };
  },

  // 加载BGM列表
  async loadBgmList() {
    try {
      const response = await app.request('/showcase/bgm/list', 'GET');
      
      if (response.data && response.data.bgm_files) {
        this.setData({ bgmList: response.data.bgm_files });
      }
    } catch (error) {
      console.error('加载BGM列表失败:', error);
    }
  },

  // 设置当前故事
  setCurrentStory(index) {
    const story = this.data.stories[index];
    if (!story) return;
    
    const mediaFiles = story.media_files || [];
    const currentMedia = mediaFiles.length > 0 ? mediaFiles[0] : null;
    
    this.setData({
      currentIndex: index,
      currentStory: story,
      currentMedia: currentMedia,
      currentTime: 0,
      totalDuration: story.duration_estimate || 0,
    });
    
    // 如果当前正在播放，重新开始计时
    if (this.data.isPlaying) {
      this.startAutoPlay();
    }
  },

  // 切换播放状态
  togglePlay() {
    if (this.data.isPlaying) {
      this.pausePlayback();
    } else {
      this.startPlayback();
    }
  },

  // 开始播放
  startPlayback() {
    if (this.data.stories.length === 0) return;
    
    this.setData({ isPlaying: true });
    this.startAutoPlay();
    
    // 播放BGM
    if (this.data.currentBgmId && !this.data.isBgmPlaying) {
      this.playBgm();
    }
  },

  // 暂停播放
  pausePlayback() {
    this.setData({ isPlaying: false });
    this.clearTimers();
    
    // 暂停BGM
    if (this.data.isBgmPlaying) {
      this.pauseBgm();
    }
  },

  // 开始自动播放计时器
  startAutoPlay() {
    this.clearTimers();
    
    const story = this.data.currentStory;
    if (!story) return;
    
    const duration = (story.duration_estimate || 5) * 1000;
    
    this.autoPlayTimer = setTimeout(() => {
      this.nextStory();
    }, duration);
  },

  // 清理计时器
  clearTimers() {
    if (this.autoPlayTimer) {
      clearTimeout(this.autoPlayTimer);
      this.autoPlayTimer = null;
    }
  },

  // 下一个故事
  nextStory() {
    const { currentIndex, stories, isLooping } = this.data;
    
    if (currentIndex < stories.length - 1) {
      this.setCurrentStory(currentIndex + 1);
    } else if (isLooping) {
      this.setCurrentStory(0);
    } else {
      this.pausePlayback();
    }
  },

  // 上一个故事
  prevStory() {
    const { currentIndex } = this.data;
    
    if (currentIndex > 0) {
      this.setCurrentStory(currentIndex - 1);
    }
  },

  // 选择故事
  selectStory(e) {
    const index = e.currentTarget.dataset.index;
    this.setCurrentStory(index);
  },

  // 切换循环播放
  toggleLoop() {
    this.setData({ isLooping: !this.data.isLooping });
  },

  // 切换字幕显示
  toggleSubtitles() {
    this.setData({ showSubtitles: !this.data.showSubtitles });
  },

  // 切换时间范围
  changeTimeRange(e) {
    const value = e.currentTarget.dataset.value;
    this.setData({ currentTimeRange: value });
  },

  // 切换分类
  toggleCategory(e) {
    const value = e.currentTarget.dataset.value;
    const currentCategories = [...this.data.currentCategories];
    
    const index = currentCategories.indexOf(value);
    if (index > -1) {
      currentCategories.splice(index, 1);
    } else {
      currentCategories.push(value);
    }
    
    this.setData({ currentCategories });
  },

  // 应用筛选
  applyFilters() {
    this.refreshData();
  },

  // 滑块变化
  onSliderChange(e) {
    const value = e.detail.value;
    this.setCurrentStory(value);
  },

  // 视频播放事件
  onVideoPlay() {
    this.setData({ isPlaying: true });
  },

  onVideoPause() {
    this.setData({ isPlaying: false });
  },

  onVideoEnded() {
    this.nextStory();
  },

  // BGM相关
  openBgmPanel() {
    this.setData({ showBgmPanel: true });
  },

  closeBgmPanel() {
    this.setData({ showBgmPanel: false });
  },

  selectBgm(e) {
    const bgmId = e.currentTarget.dataset.id;
    this.setData({ currentBgmId: bgmId });
    
    // 如果正在播放，切换到新的BGM
    if (this.data.isPlaying) {
      this.playBgm();
    }
    
    wx.showToast({
      title: '背景音乐已选择',
      icon: 'success',
    });
  },

  playBgm() {
    // 这里需要实现BGM播放逻辑
    // 由于小程序限制，可能需要使用背景音频API
    console.log('播放BGM:', this.data.currentBgmId);
    this.setData({ isBgmPlaying: true });
  },

  pauseBgm() {
    console.log('暂停BGM');
    this.setData({ isBgmPlaying: false });
  },

  // 上传BGM
  uploadBgm() {
    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: ['mp3', 'wav', 'm4a', 'ogg'],
      success: async (res) => {
        const file = res.tempFiles[0];
        
        wx.showLoading({
          title: '上传中...',
        });
        
        try {
          // 这里需要实现文件上传逻辑
          // 由于小程序限制，可能需要使用服务器中转
          console.log('选择文件:', file);
          
          // 模拟上传成功
          setTimeout(() => {
            wx.hideLoading();
            wx.showToast({
              title: '上传成功',
              icon: 'success',
            });
            
            // 重新加载BGM列表
            this.loadBgmList();
          }, 1500);
          
        } catch (error) {
          wx.hideLoading();
          wx.showToast({
            title: '上传失败',
            icon: 'error',
          });
        }
      },
    });
  },

  // 跳转到创建页面
  goToCreate() {
    wx.switchTab({
      url: '/pages/add/add',
    });
  },

  // 工具函数：格式化时间
  formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  },

  // 工具函数：格式化短日期
  formatShortDate(dateString) {
    if (!dateString) return '';
    
    const date = new Date(dateString);
    const month = date.getMonth() + 1;
    const day = date.getDate();
    return `${month}/${day}`;
  },

  // 工具函数：格式化时长
  formatDuration(seconds) {
    if (!seconds) return '0:00';
    
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  },
});