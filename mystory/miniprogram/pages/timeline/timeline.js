// pages/timeline/timeline.js
Page({
  data: {
    // 时间线数据
    timelineData: [],
    loading: false,
    hasMore: true,
    page: 1,
    pageSize: 20,
    // 媒体访问根地址
    mediaBaseUrl: getApp().config.mediaBaseUrl || 'http://localhost:8000',
    // 分类 Tab
    categories: [
      { key: '', label: '全部' },
      { key: '生活', label: '生活' },
      { key: '工作', label: '工作' },
      { key: '学习', label: '学习' },
      { key: '运动', label: '运动' },
      { key: '杂项', label: '杂项' },
    ],
    activeCategory: '',   // 当前选中分类，空串=全部
    // 筛选条件
    filterYear: null,
    filterMonth: null,
    // 当前年份和月份
    currentYear: new Date().getFullYear(),
    currentMonth: new Date().getMonth() + 1,
    // 年份列表
    years: [],
    // 月份列表
    months: [
      { value: 1, label: '一月' },
      { value: 2, label: '二月' },
      { value: 3, label: '三月' },
      { value: 4, label: '四月' },
      { value: 5, label: '五月' },
      { value: 6, label: '六月' },
      { value: 7, label: '七月' },
      { value: 8, label: '八月' },
      { value: 9, label: '九月' },
      { value: 10, label: '十月' },
      { value: 11, label: '十一月' },
      { value: 12, label: '十二月' }
    ],
    // 统计信息
    stats: {
      total_stories: 0,
      total_photos: 0,
      total_videos: 0,
      total_locations: 0
    },
    // 富文本相关
    richNodes: {},   // { [storyId]: nodes }
  },

  onShow() {
    this.checkLogin();
    this.initYears();
    this.loadTimeline(true);
    this.loadStats();
  },

  onPullDownRefresh() {
    this.refreshTimeline();
  },

  // scroll-view 触底事件（替代 onReachBottom，用于 scroll-view 内部）
  onScrollToLower() {
    this.loadMore();
  },

  // 页面级触底（备用）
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

  // 初始化年份列表（最近5年）
  initYears() {
    const currentYear = new Date().getFullYear();
    const years = [];
    for (let i = currentYear; i >= currentYear - 4; i--) {
      years.push(i);
    }
    this.setData({ years });
  },

  // 切换分类 Tab
  onCategoryTap(e) {
    const key = e.currentTarget.dataset.key;
    if (key === this.data.activeCategory) return;
    this.setData({ activeCategory: key, page: 1, timelineData: [] }, () => {
      this.loadTimeline(true);
    });
  },

  // 加载时间线数据
  async loadTimeline(refresh = false) {
    if (this.data.loading) return;

    const page = refresh ? 1 : this.data.page;

    this.setData({ loading: true });

    try {
      const app = getApp();
      const params = {
        page,
        page_size: this.data.pageSize,
        sort_by: 'happened_at',
        sort_order: 'desc',
      };

      if (this.data.filterYear) params.year = this.data.filterYear;
      if (this.data.filterMonth) params.month = this.data.filterMonth;
      if (this.data.activeCategory) params.category = this.data.activeCategory;

      const result = await app.request('/stories', 'GET', params);

      const newStories = result.items || [];

      // 追加或替换
      let allStories;
      if (refresh) {
        allStories = newStories;
      } else {
        // 从现有分组中还原扁平列表，再合并
        const existing = this._flattenGroups(this.data.timelineData);
        allStories = [...existing, ...newStories];
      }

      // 按日期分组
      const groupedData = this.groupByDate(allStories);

      this.setData({
        timelineData: groupedData,
        page: page + 1,
        hasMore: newStories.length >= this.data.pageSize,
        loading: false,
      });

      if (refresh) {
        wx.stopPullDownRefresh();
      }

    } catch (error) {
      console.error('加载时间线失败:', error);
      this.setData({ loading: false });
      if (refresh) wx.stopPullDownRefresh();
    }
  },

  // 从分组数据还原扁平故事列表
  _flattenGroups(groups) {
    const stories = [];
    groups.forEach(g => g.stories.forEach(s => stories.push(s)));
    return stories;
  },

  // 按日期分组
  groupByDate(stories) {
    const groups = {};

    stories.forEach(story => {
      const date = new Date(story.happened_at);
      const year = date.getFullYear();
      const month = date.getMonth() + 1;
      const day = date.getDate();
      const dateKey = `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;

      if (!groups[dateKey]) {
        groups[dateKey] = {
          date: dateKey,
          displayDate: this.formatDisplayDate(date),
          stories: [],
        };
      }

      groups[dateKey].stories.push(story);
    });

    return Object.values(groups).sort((a, b) => b.date.localeCompare(a.date));
  },

  // 格式化显示日期
  formatDisplayDate(date) {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const todayStr = today.toDateString();
    const yesterdayStr = yesterday.toDateString();
    const inputStr = new Date(date).toDateString();

    if (inputStr === todayStr) return '今天';
    if (inputStr === yesterdayStr) return '昨天';

    const d = new Date(date);
    return `${d.getMonth() + 1}月${d.getDate()}日`;
  },

  // 刷新时间线
  refreshTimeline() {
    this.setData({ page: 1 });
    this.loadTimeline(true);
  },

  // 加载更多
  loadMore() {
    if (this.data.hasMore && !this.data.loading) {
      this.loadTimeline(false);
    }
  },

  // 加载统计信息
  async loadStats() {
    try {
      const app = getApp();
      const stats = await app.request('/stories/stats', 'GET');
      this.setData({ stats });
    } catch (error) {
      console.error('加载统计失败:', error);
    }
  },

  // 选择年份
  selectYear(e) {
    const year = e.detail.value;
    this.setData({ filterYear: year, page: 1 }, () => {
      this.loadTimeline(true);
    });
  },

  // 选择月份
  selectMonth(e) {
    const month = e.detail.value;
    this.setData({ filterMonth: month, page: 1 }, () => {
      this.loadTimeline(true);
    });
  },

  // 清除筛选
  clearFilter() {
    this.setData({ filterYear: null, filterMonth: null, page: 1 }, () => {
      this.loadTimeline(true);
    });
  },

  // 跳转到故事详情
  viewStoryDetail(e) {
    const { id } = e.currentTarget.dataset;
    wx.navigateTo({ url: `/pages/detail/detail?id=${id}` });
  },

  // 跳转到创建页面（带日期）
  createStoryWithDate(e) {
    const { date } = e.currentTarget.dataset;
    wx.navigateTo({ url: `/pages/create/create?date=${date}` });
  },

  // 跳转创建页（无日期）
  goCreate() {
    wx.navigateTo({ url: '/pages/create/create' });
  },

  // 分享
  onShareAppMessage() {
    return {
      title: '我的时间线 - MyStory',
      path: '/pages/timeline/timeline',
    };
  },
});
