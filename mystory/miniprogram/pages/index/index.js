// pages/index/index.js
Page({
  data: {
    userInfo: null,
    stories: [],
    loading: false,
    hasMore: true,
    page: 1,
    pageSize: 10,
    apiBaseUrl: getApp().config.mediaBaseUrl || 'http://localhost:8000',
    quickActions: [
      { id: 'create',   icon: '/assets/icons/add-active.png',      title: '记录故事', color: '#4F46E5' },
      { id: 'timeline', icon: '/assets/icons/timeline-active.png',  title: '时间线',   color: '#10B981' },
      { id: 'showcase', icon: '/assets/icons/showcase-active.png',  title: '展示',     color: '#8B5CF6' },
      { id: 'profile',  icon: '/assets/icons/user-active.png',      title: '我的',     color: '#F59E0B' },
    ],
  },

  onShow() {
    this.checkLogin();
    if (!this.data.userInfo) {
      this.loadUserInfo();
    }
    // 每次 show 时刷新故事列表（创建/删除后回来需要更新）
    this.refreshData();
  },

  onPullDownRefresh() {
    this.refreshData();
  },

  onReachBottom() {
    this.loadMore();
  },

  // 检查登录状态
  checkLogin() {
    const app = getApp();
    if (!app.isLoggedIn()) {
      wx.redirectTo({ url: '/pages/login/login' });
    }
  },

  // 加载用户信息
  async loadUserInfo() {
    try {
      const app = getApp();
      const userInfo = app.getUserInfo();
      this.setData({ userInfo });
    } catch (error) {
      console.error('加载用户信息失败:', error);
    }
  },

  // 加载故事列表
  async loadStories(refresh = false) {
    if (this.data.loading) return;

    const page = refresh ? 1 : this.data.page;
    this.setData({ loading: true });

    try {
      const app = getApp();
      const result = await app.request('/stories/', 'GET', {
        page,
        page_size: this.data.pageSize,
        sort_by: 'happened_at',
        sort_order: 'desc',
      });

      const newStories = result.items || [];
      const processed = this.processStories(newStories);
      const stories = refresh ? processed : [...this.data.stories, ...processed];

      this.setData({
        stories,
        page: page + 1,
        hasMore: newStories.length >= this.data.pageSize,
        loading: false,
      });

      if (refresh) {
        wx.stopPullDownRefresh();
      }
    } catch (error) {
      console.error('加载故事失败:', error);
      this.setData({ loading: false });
      if (refresh) wx.stopPullDownRefresh();
    }
  },

  // 刷新数据
  refreshData() {
    this.setData({ page: 1 });
    this.loadStories(true);
  },

  // 加载更多
  loadMore() {
    if (this.data.hasMore && !this.data.loading) {
      this.loadStories();
    }
  },

  // 快速操作点击
  handleQuickAction(e) {
    const { id } = e.currentTarget.dataset;
    switch (id) {
      case 'create':
        wx.navigateTo({ url: '/pages/create/create' });
        break;
      case 'timeline':
        wx.switchTab({ url: '/pages/timeline/timeline' });
        break;
      case 'showcase':
        wx.navigateTo({ url: '/pages/showcase/showcase' });
        break;
      case 'profile':
        wx.switchTab({ url: '/pages/profile/profile' });
        break;
    }
  },

  // 预处理故事列表，给每条故事生成宫格数据 mediaGrid
  processStories(stories) {
    const MAX_GRID = 9;
    return stories.map(story => {
      const media = story.media_files || [];
      if (media.length <= 2) return story; // 1、2张单独处理，无需 mediaGrid
      // 超过9张时：显示前8张 + 最后一格显示 +N
      const show = media.slice(0, MAX_GRID);
      const moreCount = media.length - MAX_GRID;
      const hasMore = moreCount > 0;
      const mediaGrid = show.map((m, idx) => {
        const isLastAndMore = hasMore && idx === MAX_GRID - 1;
        return {
          ...m,
          storyId: story.id,
          origIndex: idx,
          allMedia: media,
          isMore: isLastAndMore,
          moreCount: isLastAndMore ? moreCount + 1 : 0, // +1 因为最后一格自己也是媒体
        };
      });
      return { ...story, mediaGrid };
    });
  },

  // 查看故事详情
  viewStoryDetail(e) {
    const { id } = e.currentTarget.dataset;
    wx.navigateTo({ url: `/pages/detail/detail?id=${id}` });
  },

  // 宫格点击：直接预览当前索引对应的媒体
  onGridItemTap(e) {
    const { storyId, index, media } = e.currentTarget.dataset;
    if (!media || media.length === 0) return;
    const item = media[index];
    const baseUrl = getApp().config.mediaBaseUrl || this.data.apiBaseUrl;
    if (item.file_type === 'video') {
      wx.previewMedia({
        sources: [{ url: baseUrl + item.file_url, type: 'video' }],
        current: 0,
      });
    } else {
      const photoUrls = media.filter(m => m.file_type === 'photo').map(m => baseUrl + m.file_url);
      const photos = media.filter(m => m.file_type === 'photo');
      // 找到当前图在纯图列表中的排名
      const photoIdx = photos.findIndex(m => m.id === item.id);
      wx.previewImage({
        urls: photoUrls,
        current: photoUrls[photoIdx >= 0 ? photoIdx : 0],
      });
    }
  },

  // +N 格点击：跳转详情页查看所有媒体
  onGridMoreTap(e) {
    const { id } = e.currentTarget.dataset;
    wx.navigateTo({ url: `/pages/detail/detail?id=${id}` });
  },

  // 宫格区域点击（外层防冒泡占位，不做实际操作）
  onGridTap() {},



  // 跳转到创建页
  goCreate() {
    wx.navigateTo({ url: '/pages/create/create' });
  },

  // 跳转到时间线
  goTimeline() {
    wx.switchTab({ url: '/pages/timeline/timeline' });
  },

  // 跳转到个人中心
  goProfile() {
    wx.switchTab({ url: '/pages/profile/profile' });
  },

  // 格式化日期显示
  formatDate(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    return `${d.getFullYear()}-${(d.getMonth()+1).toString().padStart(2,'0')}-${d.getDate().toString().padStart(2,'0')}`;
  },

  // 分享
  onShareAppMessage() {
    return {
      title: 'MyStory - 记录美好瞬间',
      path: '/pages/index/index',
    };
  },
});
