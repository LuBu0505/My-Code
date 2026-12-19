// pages/profile/profile.js
Page({
  data: {
    userInfo: null,
    stats: {
      total_stories: 0,
      total_photos: 0,
      total_videos: 0,
      total_locations: 0,
    },
    loading: true,
    editingNickname: false,
    newNickname: '',
    apiBaseUrl: 'http://localhost:8000',
    // 邀请码
    showInviteModal: false,
    inviteCodes: [],
    genLoading: false,
  },

  onShow() {
    const app = getApp();
    if (!app.isLoggedIn()) {
      wx.redirectTo({ url: '/pages/login/login' });
      return;
    }
    this.loadUserInfo();
    this.loadStats();
  },

  // 加载用户信息
  async loadUserInfo() {
    try {
      const app = getApp();
      const cached = app.getUserInfo();
      if (cached) this.setData({ userInfo: cached });

      const remote = await app.request('/auth/me', 'GET');
      app.setUserInfo(remote, app.getToken());
      this.setData({ userInfo: remote, loading: false });
    } catch (err) {
      console.error('加载用户信息失败:', err);
      this.setData({ loading: false });
    }
  },

  // 加载统计数据
  async loadStats() {
    try {
      const app = getApp();
      const stats = await app.request('/stories/stats', 'GET');
      this.setData({ stats });
    } catch (err) {
      console.error('加载统计失败:', err);
    }
  },

  // ── 修改昵称 ────────────────────────────────────────
  startEditNickname() {
    this.setData({
      editingNickname: true,
      newNickname: this.data.userInfo ? (this.data.userInfo.nickname || '') : '',
    });
  },

  cancelEditNickname() {
    this.setData({ editingNickname: false });
  },

  onNicknameInput(e) {
    this.setData({ newNickname: e.detail.value });
  },

  async saveNickname() {
    const nickname = this.data.newNickname.trim();
    if (!nickname) {
      wx.showToast({ title: '昵称不能为空', icon: 'none' });
      return;
    }
    try {
      wx.showLoading({ title: '保存中...' });
      const app = getApp();
      const updated = await app.request('/auth/me', 'PUT', { nickname });
      app.setUserInfo(updated, app.getToken());
      this.setData({ userInfo: updated, editingNickname: false });
      wx.hideLoading();
      wx.showToast({ title: '昵称已更新', icon: 'success' });
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: '保存失败', icon: 'none' });
    }
  },

  goCreate() {
    wx.navigateTo({ url: '/pages/create/create' });
  },

  goTimeline() {
    wx.switchTab({ url: '/pages/timeline/timeline' });
  },

  // ── 邀请码 ──────────────────────────────────────────
  async openInviteModal() {
    this.setData({ showInviteModal: true });
    await this.loadInviteCodes();
  },

  closeInviteModal() {
    this.setData({ showInviteModal: false });
  },

  noop() {},

  async loadInviteCodes() {
    try {
      const app = getApp();
      const codes = await app.request('/invite/my', 'GET');
      this.setData({ inviteCodes: Array.isArray(codes) ? codes : [] });
    } catch (err) {
      console.error('加载邀请码失败:', err);
    }
  },

  async generateInvite() {
    if (this.data.genLoading) return;
    this.setData({ genLoading: true });
    try {
      const app = getApp();
      const code = await app.request('/invite/generate', 'POST', {});
      wx.showToast({ title: `邀请码 ${code.code}`, icon: 'none', duration: 3000 });
      await this.loadInviteCodes();
    } catch (err) {
      wx.showToast({ title: '生成失败', icon: 'none' });
    } finally {
      this.setData({ genLoading: false });
    }
  },

  copyCode(e) {
    const code = e.currentTarget.dataset.code;
    wx.setClipboardData({
      data: code,
      success: () => wx.showToast({ title: '已复制邀请码', icon: 'success' }),
    });
  },

  // ── 菜单项点击 ──────────────────────────────────────
  handleMenu(e) {
    const { action } = e.currentTarget.dataset;
    switch (action) {
      case 'my_stories':
        wx.switchTab({ url: '/pages/timeline/timeline' });
        break;
      case 'invite':
        this.openInviteModal();
        break;
      case 'about':
        wx.showModal({
          title: '关于 MyStory',
          content: 'MyStory v1.0\n记录美好瞬间，珍藏难忘记忆。\n\n用照片和文字，写下属于你的故事。',
          showCancel: false,
        });
        break;
      case 'feedback':
        wx.showToast({ title: '感谢您的反馈', icon: 'none' });
        break;
      case 'clear_cache':
        this.clearCache();
        break;
      case 'logout':
        this.confirmLogout();
        break;
    }
  },

  // 清除缓存
  clearCache() {
    wx.showModal({
      title: '清除缓存',
      content: '将清除本地缓存数据（不影响云端故事），确认？',
      success: (res) => {
        if (res.confirm) {
          wx.clearStorageSync();
          const app = getApp();
          if (app.globalData.token) {
            wx.setStorageSync('token', app.globalData.token);
            wx.setStorageSync('userInfo', app.globalData.userInfo);
          }
          wx.showToast({ title: '缓存已清除', icon: 'success' });
        }
      },
    });
  },

  // 退出登录
  confirmLogout() {
    wx.showModal({
      title: '退出登录',
      content: '确认退出当前账号？',
      confirmColor: '#EF4444',
      success: (res) => {
        if (res.confirm) {
          const app = getApp();
          app.clearUserInfo();
          wx.reLaunch({ url: '/pages/login/login' });
        }
      },
    });
  },
});

