// pages/create/create.js
Page({
  data: {
    // 表单数据
    title: '',
    description: '',     // 纯文本模式时使用
    richContent: null,   // 富文本模式：存储 delta JSON 字符串
    editorMode: 'plain', // 'plain' | 'rich'
    happened_at: '',
    displayDate: '',
    displayTime: '',
    location_name: '',
    address: '',
    latitude: null,
    longitude: null,
    tags: [],
    tagInput: '',
    category: '',        // 故事分类

    // 分类选项
    categories: [
      { key: '', label: '不分类' },
      { key: '生活', label: '🌟 生活' },
      { key: '工作', label: '💼 工作' },
      { key: '学习', label: '📚 学习' },
      { key: '运动', label: '🏃 运动' },
      { key: '杂项', label: '📦 杂项' },
    ],

    // 媒体文件
    mediaList: [],
    uploadedFileIds: [],

    // 富文本工具栏状态
    formats: {},
    editorReady: false,

    // UI状态
    loading: false,
    uploading: false,
    uploadProgress: 0,
    showDatePicker: false,
    datePickerValue: '',
    timePickerValue: '',
  },

  // ── 返回 ────────────────────────────────────────────────
  // 判断上一页是否是 add 跳板页（tabBar 中间按钮进入的情况）
  _goBack() {
    const pages = getCurrentPages();
    // 如果只有1层，或上一页是 add 跳板页，直接 switchTab 回首页
    if (pages.length <= 1) {
      wx.switchTab({ url: '/pages/index/index' });
      return;
    }
    const prevPage = pages[pages.length - 2];
    if (prevPage && prevPage.route === 'pages/add/add') {
      wx.switchTab({ url: '/pages/index/index' });
    } else {
      wx.navigateBack();
    }
  },

  onBack() {
    if (this.data.mediaList.length > 0 || this.data.title || this.data.description || this.data.richContent) {
      wx.showModal({
        title: '放弃编辑',
        content: '确认放弃当前编辑内容？',
        confirmColor: '#EF4444',
        success: (res) => { if (res.confirm) this._goBack(); }
      });
    } else {
      this._goBack();
    }
  },

  onLoad(options) {
    const { date } = options;
    if (date) {
      const now = new Date();
      const hh = now.getHours().toString().padStart(2, '0');
      const mm = now.getMinutes().toString().padStart(2, '0');
      this.setData({
        displayDate: date,
        displayTime: `${hh}:${mm}`,
        datePickerValue: date,
        timePickerValue: `${hh}:${mm}`,
      });
      this._updateHappenedAt(date, `${hh}:${mm}`);
    } else {
      const now = new Date();
      const dateStr = this._formatDate(now);
      const timeStr = this._formatTime(now);
      this.setData({
        displayDate: dateStr,
        displayTime: timeStr,
        datePickerValue: dateStr,
        timePickerValue: timeStr,
      });
      this._updateHappenedAt(dateStr, timeStr);
    }
  },

  // ── 表单输入 ─────────────────────────────────────────────
  onTitleInput(e) { this.setData({ title: e.detail.value }); },

  onDescInput(e) { this.setData({ description: e.detail.value }); },

  onDateChange(e) {
    const dateStr = e.detail.value;
    this.setData({ displayDate: dateStr, datePickerValue: dateStr });
    this._updateHappenedAt(dateStr, this.data.displayTime);
  },

  onTimeChange(e) {
    const timeStr = e.detail.value;
    this.setData({ displayTime: timeStr, timePickerValue: timeStr });
    this._updateHappenedAt(this.data.displayDate, timeStr);
  },

  _updateHappenedAt(dateStr, timeStr) {
    if (dateStr && timeStr) {
      this.setData({ happened_at: `${dateStr}T${timeStr}:00` });
    }
  },

  // ── 分类选择 ─────────────────────────────────────────────
  onCategoryTap(e) {
    const key = e.currentTarget.dataset.key;
    this.setData({ category: key });
  },

  // ── 编辑模式切换 ─────────────────────────────────────────
  switchToRich() {
    this.setData({ editorMode: 'rich' });
  },

  switchToPlain() {
    wx.showModal({
      title: '切换到纯文本',
      content: '切换后富文本格式将丢失，确认切换？',
      success: (res) => {
        if (res.confirm) {
          this.setData({ editorMode: 'plain', richContent: null, formats: {} });
        }
      }
    });
  },

  // ── 富文本编辑器事件 ─────────────────────────────────────
  onEditorReady() {
    const self = this;
    wx.createSelectorQuery()
      .select('#editor')
      .context((res) => {
        self.editorCtx = res.context;
        self.setData({ editorReady: true });
      })
      .exec();
  },

  onEditorInput(e) {
    // 将 delta 存储起来
    this.setData({ richContent: JSON.stringify(e.detail.delta) });
  },

  onEditorStatusChange(e) {
    this.setData({ formats: e.detail });
  },

  // 富文本工具栏操作
  formatBold() {
    this.editorCtx && this.editorCtx.format('bold');
  },
  formatItalic() {
    this.editorCtx && this.editorCtx.format('italic');
  },
  formatUnderline() {
    this.editorCtx && this.editorCtx.format('underline');
  },
  formatHeader(e) {
    const val = e.currentTarget.dataset.value;
    this.editorCtx && this.editorCtx.format('header', val);
  },
  formatAlign(e) {
    const val = e.currentTarget.dataset.value;
    this.editorCtx && this.editorCtx.format('align', val);
  },
  insertDivider() {
    this.editorCtx && this.editorCtx.insertDivider({
      success() { console.log('插入分割线成功'); }
    });
  },

  // 在富文本编辑器中插入图片
  insertEditorImage() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sizeType: ['compressed'],
      success: (res) => {
        const path = res.tempFiles[0].tempFilePath;
        // 先上传图片，拿到URL后再插入
        this._uploadImageForEditor(path);
      }
    });
  },

  async _uploadImageForEditor(tempPath) {
    wx.showLoading({ title: '上传图片...' });
    try {
      const app = getApp();
      const result = await new Promise((resolve, reject) => {
        wx.uploadFile({
          url: app.config.uploadUrl,
          filePath: tempPath,
          name: 'file',
          formData: {},
          header: { Authorization: `Bearer ${app.getToken()}` },
          success: (res) => {
            if (res.statusCode >= 200 && res.statusCode < 300) {
              resolve(JSON.parse(res.data));
            } else {
              reject(new Error(`上传失败：${res.statusCode}`));
            }
          },
          fail: reject,
        });
      });
      wx.hideLoading();
      // 插入图片到编辑器
      const imgUrl = app.config.mediaBaseUrl + result.file_url;
      this.editorCtx && this.editorCtx.insertImage({
        src: imgUrl,
        width: '100%',
        success() { console.log('插入图片成功'); }
      });
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: '图片上传失败', icon: 'none' });
      console.error('editor image upload fail:', err);
    }
  },

  // ── 标签 ─────────────────────────────────────────────
  onTagInput(e) { this.setData({ tagInput: e.detail.value }); },

  addTag() {
    const tag = this.data.tagInput.trim();
    if (!tag) return;
    if (this.data.tags.includes(tag)) {
      wx.showToast({ title: '标签已存在', icon: 'none' });
      return;
    }
    if (this.data.tags.length >= 10) {
      wx.showToast({ title: '最多添加10个标签', icon: 'none' });
      return;
    }
    this.setData({ tags: [...this.data.tags, tag], tagInput: '' });
  },

  removeTag(e) {
    const { index } = e.currentTarget.dataset;
    const tags = [...this.data.tags];
    tags.splice(index, 1);
    this.setData({ tags });
  },

  // ── 地点 ─────────────────────────────────────────────
  chooseLocation() {
    wx.chooseLocation({
      success: (res) => {
        this.setData({
          location_name: res.name,
          address: res.address,
          latitude: res.latitude,
          longitude: res.longitude,
        });
      },
      fail: (err) => {
        if (err.errMsg && err.errMsg.indexOf('cancel') === -1) {
          wx.showToast({ title: '获取位置失败', icon: 'none' });
        }
      }
    });
  },

  clearLocation() {
    this.setData({ location_name: '', address: '', latitude: null, longitude: null });
  },

  // ── 媒体选择 ──────────────────────────────────────────
  chooseMedia() {
    const remaining = 9 - this.data.mediaList.length;
    if (remaining <= 0) {
      wx.showToast({ title: '最多选择9个文件', icon: 'none' });
      return;
    }
    wx.showActionSheet({
      itemList: ['选择照片', '拍照', '选择视频'],
      success: (res) => {
        if (res.tapIndex === 0) this._chooseImage('album', remaining);
        else if (res.tapIndex === 1) this._chooseImage('camera', remaining);
        else if (res.tapIndex === 2) this._chooseVideo(remaining);
      }
    });
  },

  _chooseImage(sourceType, count) {
    wx.chooseMedia({
      count,
      mediaType: ['image'],
      sourceType: [sourceType],
      sizeType: ['compressed'],
      success: (res) => {
        const newItems = res.tempFiles.map(f => ({
          tempPath: f.tempFilePath,
          fileType: 'photo',
          uploadedId: null,
          fileUrl: null,
          size: f.size,
        }));
        this.setData({ mediaList: [...this.data.mediaList, ...newItems] });
      }
    });
  },

  _chooseVideo(count) {
    wx.chooseMedia({
      count: Math.min(count, 1),
      mediaType: ['video'],
      sourceType: ['album', 'camera'],
      maxDuration: 60,
      success: (res) => {
        const newItems = res.tempFiles.map(f => ({
          tempPath: f.tempFilePath,
          fileType: 'video',
          uploadedId: null,
          fileUrl: null,
          size: f.size,
          duration: f.duration,
          thumbTempFilePath: f.thumbTempFilePath,
        }));
        this.setData({ mediaList: [...this.data.mediaList, ...newItems] });
      }
    });
  },

  removeMedia(e) {
    const { index } = e.currentTarget.dataset;
    const mediaList = [...this.data.mediaList];
    mediaList.splice(index, 1);
    this.setData({ mediaList });
  },

  previewMedia(e) {
    const { index } = e.currentTarget.dataset;
    const item = this.data.mediaList[index];
    if (item.fileType === 'photo') {
      const urls = this.data.mediaList.filter(m => m.fileType === 'photo').map(m => m.tempPath);
      wx.previewImage({ current: item.tempPath, urls });
    } else {
      wx.previewMedia({ sources: [{ url: item.tempPath, type: 'video' }], current: 0 });
    }
  },

  // ── 上传媒体（传入 story_id）────────────────────────────
  async _uploadAllMedia(storyId) {
    const app = getApp();
    const toUpload = this.data.mediaList.filter(m => !m.uploadedId);
    if (toUpload.length === 0) return [];

    this.setData({ uploading: true, uploadProgress: 0 });

    const uploadedIds = [];
    for (let i = 0; i < toUpload.length; i++) {
      const item = toUpload[i];
      try {
        const result = await new Promise((resolve, reject) => {
          const task = wx.uploadFile({
            url: app.config.uploadUrl,
            filePath: item.tempPath,
            name: 'file',
            formData: { story_id: String(storyId) },
            header: { Authorization: `Bearer ${app.getToken()}` },
            success: (res) => {
              if (res.statusCode >= 200 && res.statusCode < 300) {
                try { resolve(JSON.parse(res.data)); }
                catch (e) { reject(new Error('响应解析失败')); }
              } else {
                reject(new Error(`上传失败：${res.statusCode}`));
              }
            },
            fail: reject,
          });
          task.onProgressUpdate((p) => {
            const total = toUpload.length;
            const progress = Math.round(((i + p.progress / 100) / total) * 100);
            this.setData({ uploadProgress: progress });
          });
        });

        uploadedIds.push(result.file_id);
        const mediaList = this.data.mediaList.map(m =>
          m.tempPath === item.tempPath
            ? { ...m, uploadedId: result.file_id, fileUrl: result.file_url }
            : m
        );
        this.setData({ mediaList });
      } catch (err) {
        console.error('文件上传失败:', err);
        wx.showToast({ title: `第${i + 1}个文件上传失败`, icon: 'none' });
      }
    }

    this.setData({ uploading: false, uploadProgress: 100 });
    return uploadedIds;
  },

  // ── 提交故事 ──────────────────────────────────────────
  async submitStory() {
    if (this.data.loading || this.data.uploading) return;

    const hasContent = this.data.description || this.data.title
      || this.data.mediaList.length > 0 || this.data.richContent;

    if (!hasContent) {
      wx.showToast({ title: '请添加内容后再提交', icon: 'none' });
      return;
    }

    this.setData({ loading: true });

    try {
      wx.showLoading({ title: '正在保存...' });

      const app = getApp();

      // 1. 先创建故事（不含媒体）
      const payload = {
        title: this.data.title || null,
        description: this.data.description || null,
        rich_content: this.data.richContent || null,
        happened_at: this.data.happened_at || new Date().toISOString(),
        latitude: this.data.latitude,
        longitude: this.data.longitude,
        location_name: this.data.location_name || null,
        address: this.data.address || null,
        tags: this.data.tags,
        category: this.data.category || null,
      };

      const story = await app.request('/stories/', 'POST', payload);

      // 2. 上传媒体文件，传入刚创建的 story_id
      if (this.data.mediaList.length > 0) {
        wx.showLoading({ title: '上传媒体中...' });
        await this._uploadAllMedia(story.id);
      }

      wx.hideLoading();
      wx.showToast({ title: '保存成功 🎉', icon: 'success' });

      setTimeout(() => {
        wx.redirectTo({ url: `/pages/detail/detail?id=${story.id}` });
      }, 1200);

    } catch (err) {
      wx.hideLoading();
      console.error('保存故事失败:', err);
      wx.showToast({ title: '保存失败，请重试', icon: 'none' });
      this.setData({ loading: false });
    }
  },

  // ── 工具函数 ──────────────────────────────────────────
  _formatDate(d) {
    const y = d.getFullYear();
    const m = (d.getMonth() + 1).toString().padStart(2, '0');
    const day = d.getDate().toString().padStart(2, '0');
    return `${y}-${m}-${day}`;
  },

  _formatTime(d) {
    const hh = d.getHours().toString().padStart(2, '0');
    const mm = d.getMinutes().toString().padStart(2, '0');
    return `${hh}:${mm}`;
  },
});
