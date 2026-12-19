// pages/login/login.js
Page({
  data: {
    loading: false,
    userInfo: {},
    showInviteInput: false,
    inviteCode: '',
  },

  onLoad() {
    // 检查是否已登录
    const app = getApp();
    if (app.isLoggedIn()) {
      wx.switchTab({ url: '/pages/index/index' });
    }
  },

  // 切换邀请码输入框显隐
  toggleInviteInput() {
    this.setData({
      showInviteInput: !this.data.showInviteInput,
      inviteCode: '',
    });
  },

  onInviteInput(e) {
    this.setData({ inviteCode: e.detail.value.trim().toUpperCase() });
  },

  // 微信登录
  async handleWxLogin() {
    if (this.data.loading) return;
    this.setData({ loading: true });

    try {
      // 1. 获取微信登录 code
      const { code } = await wx.login();

      // 2. 获取用户信息
      const { userInfo } = await new Promise((resolve, reject) => {
        wx.getUserProfile({
          desc: '用于完善您的个人资料',
          success: resolve,
          fail: reject,
        });
      });

      // 3. 调用后端登录接口（携带邀请码，如果有）
      const app = getApp();
      const loginData = {
        code,
        nickname: userInfo.nickName,
        avatar_url: userInfo.avatarUrl,
        invite_code: this.data.inviteCode || undefined,
      };

      const result = await app.request('/auth/wx-login', 'POST', loginData);

      // 4. 保存用户信息和 token
      app.setUserInfo(result.user, result.access_token);

      wx.showToast({
        title: '登录成功',
        icon: 'success',
        duration: 1500,
        success: () => {
          setTimeout(() => wx.switchTab({ url: '/pages/index/index' }), 1500);
        },
      });

    } catch (error) {
      console.error('登录失败:', error);
      const msg = error?.data?.detail || error?.message || '登录失败';
      wx.showToast({ title: msg, icon: 'none', duration: 3000 });
    } finally {
      this.setData({ loading: false });
    }
  },

  // 开发者测试登录（仅开发环境）
  async handleTestLogin() {
    if (this.data.loading) return;
    this.setData({ loading: true });

    try {
      const app = getApp();
      const testData = {
        code: 'test_code_12345',
        nickname: '测试用户',
        avatar_url: 'https://via.placeholder.com/150',
      };

      const result = await app.request('/auth/wx-login', 'POST', testData);
      app.setUserInfo(result.user, result.access_token);

      wx.showToast({
        title: '测试登录成功',
        icon: 'success',
        duration: 1500,
        success: () => {
          setTimeout(() => wx.switchTab({ url: '/pages/index/index' }), 1500);
        },
      });

    } catch (error) {
      console.error('测试登录失败:', error);
      wx.showToast({ title: '测试登录失败，请先启动后端服务', icon: 'none' });
    } finally {
      this.setData({ loading: false });
    }
  },

  viewPrivacyPolicy() {
    wx.showModal({
      title: '用户协议',
      content: '我们承诺保护您的隐私，仅收集必要信息用于为您提供更好的服务体验。',
      showCancel: false,
    });
  },
});

