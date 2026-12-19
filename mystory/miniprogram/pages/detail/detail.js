// pages/detail/detail.js
Page({
  data: {
    story: null,
    loading: true,
    storyId: null,
    // 编辑状态
    editing: false,
    editTitle: '',
    editDesc: '',
    // 宫格数据
    mediaGrid: [],
    // 内嵌视频播放
    playingVideoUrl: '',
    // 媒体文件访问根地址（不含 /api/v1）
    mediaBaseUrl: getApp().config.mediaBaseUrl || 'http://localhost:8000',
    // 当前用户信息
    currentUserId: null,
  },

  onLoad(options) {
    const { id } = options;
    if (!id) {
      wx.showToast({ title: '参数错误', icon: 'none' });
      wx.navigateBack();
      return;
    }
    this.setData({ storyId: parseInt(id) });

    // 获取当前用户ID
    const app = getApp();
    const userInfo = app.getUserInfo();
    if (userInfo) {
      this.setData({ currentUserId: userInfo.id });
    }

    this.loadStory();
  },

  onShow() {
    if (this.data.storyId && !this.data.loading) {
      this.loadStory();
    }
  },

  navigateBack() {
    wx.navigateBack();
  },

  // 加载故事详情
  async loadStory() {
    this.setData({ loading: true });
    try {
      const app = getApp();
      const story = await app.request(`/stories/${this.data.storyId}`, 'GET');
      this.setData({
        story,
        loading: false,
        editTitle: story.title || '',
        editDesc: story.description || '',
        mediaGrid: this.buildMediaGrid(story.media_files || []),
      });
      // 设置导航栏标题
      wx.setNavigationBarTitle({ title: story.title || '故事详情' });
      // 如有富文本内容，延迟初始化只读编辑器
      if (story.rich_content) {
        const self = this;
        setTimeout(() => {
          wx.createSelectorQuery()
            .select('#detailEditor')
            .context((res) => {
              if (res.context) {
                try {
                  const delta = JSON.parse(story.rich_content);
                  res.context.setContents({ delta, success() {} });
                } catch (e) {
                  console.warn('rich_content parse error', e);
                }
              }
            })
            .exec();
        }, 300);
      }
    } catch (err) {
      console.error('加载故事失败:', err);
      this.setData({ loading: false });
      wx.showToast({ title: '加载失败', icon: 'none' });
    }
  },

  // 格式化时间显示
  formatTime(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    const y = d.getFullYear();
    const mo = (d.getMonth() + 1).toString().padStart(2, '0');
    const day = d.getDate().toString().padStart(2, '0');
    const hh = d.getHours().toString().padStart(2, '0');
    const mm = d.getMinutes().toString().padStart(2, '0');
    return `${y}年${mo}月${day}日 ${hh}:${mm}`;
  },

  // ── 宫格数据预处理 ────────────────────────────────────
  buildMediaGrid(media) {
    if (media.length <= 2) return [];
    const MAX = 9;
    const show = media.slice(0, MAX);
    const moreCount = media.length - MAX;
    const hasMore = moreCount > 0;
    return show.map((m, idx) => {
      const isLastAndMore = hasMore && idx === MAX - 1;
      return {
        ...m,
        origIndex: idx,
        isMore: isLastAndMore,
        moreCount: isLastAndMore ? moreCount + 1 : 0,
      };
    });
  },

  // 详情页宫格点击
  onDetailMediaTap(e) {
    const { index } = e.currentTarget.dataset;
    const media = this.data.story.media_files || [];
    if (!media[index]) return;
    const item = media[index];
    const baseUrl = this.data.mediaBaseUrl;

    if (item.file_type === 'video') {
      // 视频：内嵌播放器
      this.setData({ playingVideoUrl: baseUrl + item.file_url });
    } else {
      // 图片：系统预览
      const photos = media.filter(m => m.file_type === 'photo');
      const photoUrls = photos.map(m => baseUrl + m.file_url);
      const photoIdx = photos.findIndex(m => m.id === item.id);
      wx.previewImage({
        urls: photoUrls,
        current: photoUrls[photoIdx >= 0 ? photoIdx : 0],
      });
    }
  },

  // 关闭内嵌视频
  closeVideo() {
    // 先暂停视频再关闭
    try {
      const ctx = wx.createVideoContext('detailVideo');
      if (ctx) ctx.pause();
    } catch (e) {}
    this.setData({ playingVideoUrl: '' });
  },

  // 视频播放结束
  onVideoEnded() {
    this.setData({ playingVideoUrl: '' });
  },

  // 点击 +N：滚动到页面底部（或导航到全部媒体）
  viewAllMedia() {
    // 已在详情页，+N 只是提示媒体超出，全部媒体就在宫格中
    // 可以用系统图片预览展示所有图片
    const media = this.data.story.media_files || [];
    const baseUrl = this.data.mediaBaseUrl;
    const photoUrls = media.filter(m => m.file_type === 'photo').map(m => baseUrl + m.file_url);
    if (photoUrls.length > 0) {
      wx.previewImage({ urls: photoUrls, current: photoUrls[0] });
    } else {
      wx.showToast({ title: '仅含视频，请点击视频格子播放', icon: 'none' });
    }
  },

  // 预览媒体（兼容旧调用）
  previewMedia(e) {
    this.onDetailMediaTap(e);
  },



  // 打开地图
  openMap() {
    const { story } = this.data;
    if (!story || !story.latitude) return;
    wx.openLocation({
      latitude: story.latitude,
      longitude: story.longitude,
      name: story.location_name || '故事发生地',
      address: story.address || '',
      scale: 16,
    });
  },

  // ── 编辑功能 ────────────────────────────────────────
  startEdit() {
    this.setData({
      editing: true,
      editTitle: this.data.story.title || '',
      editDesc: this.data.story.description || '',
    });
  },

  cancelEdit() {
    this.setData({ editing: false });
  },

  onEditTitleInput(e) {
    this.setData({ editTitle: e.detail.value });
  },

  onEditDescInput(e) {
    this.setData({ editDesc: e.detail.value });
  },

  async saveEdit() {
    const app = getApp();
    try {
      wx.showLoading({ title: '保存中...' });
      const updated = await app.request(`/stories/${this.data.storyId}`, 'PUT', {
        title: this.data.editTitle || null,
        description: this.data.editDesc || null,
      });
      wx.hideLoading();
      this.setData({ story: updated, editing: false });
      wx.showToast({ title: '保存成功', icon: 'success' });
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: '保存失败', icon: 'none' });
    }
  },

  // ── 删除故事 ────────────────────────────────────────
  confirmDelete() {
    wx.showModal({
      title: '删除故事',
      content: '删除后无法恢复，确认删除？',
      confirmColor: '#EF4444',
      success: async (res) => {
        if (res.confirm) {
          await this.deleteStory();
        }
      }
    });
  },

  async deleteStory() {
    const app = getApp();
    try {
      wx.showLoading({ title: '删除中...' });
      await app.request(`/stories/${this.data.storyId}`, 'DELETE');
      wx.hideLoading();
      wx.showToast({ title: '已删除', icon: 'success' });
      setTimeout(() => wx.navigateBack(), 1000);
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: '删除失败', icon: 'none' });
    }
  },

  // ── 分享 ────────────────────────────────────────────
  onShareAppMessage() {
    const { story } = this.data;
    return {
      title: story ? (story.title || '我的故事') : 'MyStory',
      path: `/pages/detail/detail?id=${this.data.storyId}`,
    };
  },
});
