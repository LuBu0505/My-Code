// pages/add/add.js
// 这是 tabBar 中间"+"按钮的跳板页
// 用 navigateTo 跳转，让 add 留在栈中作为"返回点"
// create 页面返回后回到 add，add 的 onShow 检测到是返回状态就 switchTab 回首页
Page({
  _jumped: false,

  onLoad() {
    this._jumped = false;
  },

  onShow() {
    if (!this._jumped) {
      // 第一次展示：跳转到 create
      this._jumped = true;
      wx.navigateTo({ url: '/pages/create/create' });
    } else {
      // 从 create 返回到 add：直接 switchTab 回首页，不让用户停留在空白页
      wx.switchTab({ url: '/pages/index/index' });
    }
  },
});
