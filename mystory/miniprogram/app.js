// app.js
App({
  onLaunch() {
    // 初始化
    this.initStorage();
    this.checkLogin();
  },

  onShow() {
    // 检查新消息等
  },

  // 初始化本地存储
  initStorage() {
    const userInfo = wx.getStorageSync('userInfo');
    const token = wx.getStorageSync('token');
    
    if (!userInfo) {
      wx.setStorageSync('userInfo', {});
    }
    if (!token) {
      wx.setStorageSync('token', '');
    }
  },

  // 检查登录状态
  checkLogin() {
    const token = wx.getStorageSync('token');
    if (token) {
      // token存在，验证是否有效（可选）
      console.log('已登录，token:', token.substring(0, 10) + '...');
    }
  },

  // 全局配置
  config: {
    // API 基础地址（开发环境）//https://mystory-aphhgeashcdtejh2.eastasia-01.azurewebsites.net/
    //apiBaseUrl: 'http://localhost:8000/api/v1',
    
    apiBaseUrl: 'https://mystory-aphhgeashcdtejh2.eastasia-01.azurewebsites.net/api/v1',
    // 媒体文件（图片/视频）访问根地址 —— /uploads/* 挂在这里，不含 /api/v1
    //mediaBaseUrl: 'http://localhost:8000',
    mediaBaseUrl: 'https://mystory-aphhgeashcdtejh2.eastasia-01.azurewebsites.net/',
    // 文件上传地址
    //uploadUrl: 'http://localhost:8000/api/v1/stories/upload-media',
    uploadUrl: 'https://mystory-aphhgeashcdtejh2.eastasia-01.azurewebsites.net/api/v1/stories/upload-media',
    
    // 地图相关
    mapApiKey: 'your-qq-map-key',
    // 分页大小
    pageSize: 10
  },

  // 用户信息
  globalData: {
    userInfo: null,
    token: null,
    isLogin: false
  },

  // 设置用户信息
  setUserInfo(userInfo, token) {
    this.globalData.userInfo = userInfo;
    this.globalData.token = token;
    this.globalData.isLogin = true;
    
    wx.setStorageSync('userInfo', userInfo);
    wx.setStorageSync('token', token);
  },

  // 清除用户信息
  clearUserInfo() {
    this.globalData.userInfo = null;
    this.globalData.token = null;
    this.globalData.isLogin = false;
    
    wx.removeStorageSync('userInfo');
    wx.removeStorageSync('token');
  },

  // 获取用户信息
  getUserInfo() {
    return this.globalData.userInfo;
  },

  // 获取token
  getToken() {
    return this.globalData.token;
  },

  // 检查是否登录
  isLoggedIn() {
    return !!this.globalData.token;
  },

  // 通用请求封装
  async request(url, method = 'GET', data = {}, header = {}) {
    const token = this.getToken();
    const config = this.config;
    
    const defaultHeader = {
      'Content-Type': 'application/json',
      ...header
    };
    
    if (token) {
      defaultHeader['Authorization'] = `Bearer ${token}`;
    }
    
    return new Promise((resolve, reject) => {
      wx.request({
        url: `${config.apiBaseUrl}${url}`,
        method,
        data,
        header: defaultHeader,
        success: (res) => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(res.data);
          } else {
            // 处理错误
            this.handleRequestError(res);
            reject(res);
          }
        },
        fail: (err) => {
          console.error('请求失败:', err);
          wx.showToast({
            title: '网络错误',
            icon: 'none'
          });
          reject(err);
        }
      });
    });
  },

  // 处理请求错误
  handleRequestError(res) {
    const { statusCode, data } = res;
    
    if (statusCode === 401) {
      // 未授权，清除登录状态
      this.clearUserInfo();
      wx.showModal({
        title: '登录已过期',
        content: '请重新登录',
        showCancel: false,
        success: () => {
          wx.reLaunch({
            url: '/pages/login/login'
          });
        }
      });
    } else {
      const errorMsg = data?.detail || data?.message || '请求失败';
      wx.showToast({
        title: errorMsg,
        icon: 'none'
      });
    }
  },

  // 文件上传封装
  async uploadFile(filePath, formData = {}) {
    const token = this.getToken();
    const config = this.config;
    
    return new Promise((resolve, reject) => {
      const uploadTask = wx.uploadFile({
        url: config.uploadUrl,
        filePath,
        name: 'file',
        formData: {
          ...formData,
          token: token || ''
        },
        header: token ? { 'Authorization': `Bearer ${token}` } : {},
        success: (res) => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            try {
              const data = JSON.parse(res.data);
              resolve(data);
            } catch (e) {
              console.error('解析上传响应失败:', e);
              reject(new Error('上传响应格式错误'));
            }
          } else {
            this.handleRequestError(res);
            reject(new Error('上传失败'));
          }
        },
        fail: (err) => {
          console.error('上传失败:', err);
          wx.showToast({
            title: '上传失败',
            icon: 'none'
          });
          reject(err);
        }
      });

      // 监听上传进度
      uploadTask.onProgressUpdate((res) => {
        console.log(`上传进度: ${res.progress}%`);
      });
    });
  }
});
