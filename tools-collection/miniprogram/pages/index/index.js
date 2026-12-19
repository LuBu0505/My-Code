// pages/index/index.js
Page({
  data: {
    tools: [
      {
        id: 'bone-weight',
        name: '称骨游戏',
        description: '根据出生年月日时，计算专属骨重',
        icon: '../../images/bone.png',
        color: '#8B4513',
        path: '/pages/bone-weight/bone-weight',
        enabled: true
      },
      {
        id: 'more',
        name: '更多工具',
        description: '更多有趣的工具即将上线...',
        icon: '../../images/plus.png',
        color: '#6B7280',
        path: '',
        enabled: false
      }
    ]
  },
  
  onLoad() {
  },
  
  goToTool(e) {
    const tool = e.currentTarget.dataset.tool;
    if (!tool.enabled) {
      wx.showToast({
        title: '敬请期待',
        icon: 'none'
      });
      return;
    }
    wx.navigateTo({
      url: tool.path
    });
  }
})
