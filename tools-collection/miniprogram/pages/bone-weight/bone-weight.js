// pages/bone-weight/bone-weight.js
const boneWeightData = require('../../data/boneWeightData.js');
const themesData = require('../../data/themes.js');

Page({
  data: {
    // 主题相关
    currentTheme: 'mystic',
    themeColors: {
      primary: '#d4af37',
      secondary: '#7b68ee',
      background: '#0a0a14',
      text: '#e8d5b7'
    },
    
    // 日历类型
    calendarType: 'lunar', // lunar 或 solar
    calendarTypeName: '农历',
    
    // 性别
    gender: 'male',
    
    // 年份选择
    years: [],
    months: [
      { id: 1, name: '正月' },
      { id: 2, name: '二月' },
      { id: 3, name: '三月' },
      { id: 4, name: '四月' },
      { id: 5, name: '五月' },
      { id: 6, name: '六月' },
      { id: 7, name: '七月' },
      { id: 8, name: '八月' },
      { id: 9, name: '九月' },
      { id: 10, name: '十月' },
      { id: 11, name: '十一月' },
      { id: 12, name: '腊月' }
    ],
    days: [
      { id: 1, name: '初一' },
      { id: 2, name: '初二' },
      { id: 3, name: '初三' },
      { id: 4, name: '初四' },
      { id: 5, name: '初五' },
      { id: 6, name: '初六' },
      { id: 7, name: '初七' },
      { id: 8, name: '初八' },
      { id: 9, name: '初九' },
      { id: 10, name: '初十' },
      { id: 11, name: '十一' },
      { id: 12, name: '十二' },
      { id: 13, name: '十三' },
      { id: 14, name: '十四' },
      { id: 15, name: '十五' },
      { id: 16, name: '十六' },
      { id: 17, name: '十七' },
      { id: 18, name: '十八' },
      { id: 19, name: '十九' },
      { id: 20, name: '二十' },
      { id: 21, name: '廿一' },
      { id: 22, name: '廿二' },
      { id: 23, name: '廿三' },
      { id: 24, name: '廿四' },
      { id: 25, name: '廿五' },
      { id: 26, name: '廿六' },
      { id: 27, name: '廿七' },
      { id: 28, name: '廿八' },
      { id: 29, name: '廿九' },
      { id: 30, name: '三十' }
    ],
    hours: [
      { id: 23, name: '子时 (23:00-00:59)' },
      { id: 1, name: '丑时 (01:00-02:59)' },
      { id: 3, name: '寅时 (03:00-04:59)' },
      { id: 5, name: '卯时 (05:00-06:59)' },
      { id: 7, name: '辰时 (07:00-08:59)' },
      { id: 9, name: '巳时 (09:00-10:59)' },
      { id: 11, name: '午时 (11:00-12:59)' },
      { id: 13, name: '未时 (13:00-14:59)' },
      { id: 15, name: '申时 (15:00-16:59)' },
      { id: 17, name: '酉时 (17:00-18:59)' },
      { id: 19, name: '戌时 (19:00-20:59)' },
      { id: 21, name: '亥时 (21:00-22:59)' }
    ],
    
    selectedYear: '',
    selectedMonth: '',
    selectedDay: '',
    selectedHour: '',
    yearIndex: -1,
    monthIndex: -1,
    dayIndex: -1,
    hourIndex: -1,
    
    showResult: false,
    result: {
      totalWeight: '--',
      yearGz: '--',
      monthLabel: '--',
      dayLabel: '--',
      hourGz: '--',
      yearWeight: 0,
      monthWeight: 0,
      dayWeight: 0,
      hourWeight: 0,
      song: '',
      description: ''
    },
    
    // 权重详情弹窗
    showWeightDetail: false,
    weightDetailTitle: '',
    weightDetailContent: '',
    
    // 主题选择弹窗
    showThemePicker: false,
    themes: themesData.themes
  },

  onLoad() {
    this.initYears();
    this.loadTheme();
  },

  // 初始化年份 (1949-2029)
  initYears() {
    const years = [];
    for (let year = 2029; year >= 1949; year--) {
      const ganZhi = boneWeightData.getGanZhi(year);
      years.push({
        id: year,
        name: `${year}年 (${ganZhi})`
      });
    }
    this.setData({ years });
  },

  // 加载保存的主题
  loadTheme() {
    const savedTheme = wx.getStorageSync('currentTheme') || 'mystic';
    const theme = themesData.themes.find(t => t.id === savedTheme) || themesData.themes[0];
    this.setData({
      currentTheme: savedTheme,
      themeColors: theme.colors
    });
  },

  // 切换性别
  switchGender(e) {
    const gender = e.currentTarget.dataset.gender;
    this.setData({ gender });
  },

  // 切换日历类型
  switchCalendarType(e) {
    const type = e.currentTarget.dataset.type;
    const typeName = type === 'lunar' ? '农历' : '公历';
    this.setData({
      calendarType: type,
      calendarTypeName: typeName
    });
  },

  // 打开主题选择器
  openThemePicker() {
    this.setData({ showThemePicker: true });
  },

  // 关闭主题选择器
  closeThemePicker() {
    this.setData({ showThemePicker: false });
  },

  // 选择主题
  selectTheme(e) {
    const themeId = e.currentTarget.dataset.id;
    const theme = themesData.themes.find(t => t.id === themeId);
    if (theme) {
      wx.setStorageSync('currentTheme', themeId);
      this.setData({
        currentTheme: themeId,
        themeColors: theme.colors,
        showThemePicker: false
      });
    }
  },

  onYearChange(e) {
    const index = e.detail.value;
    const year = this.data.years[index];
    this.setData({
      selectedYear: year.name,
      yearIndex: index
    });
  },

  onMonthChange(e) {
    const index = e.detail.value;
    const month = this.data.months[index];
    this.setData({
      selectedMonth: month.name,
      monthIndex: index
    });
  },

  onDayChange(e) {
    const index = e.detail.value;
    const day = this.data.days[index];
    this.setData({
      selectedDay: day.name,
      dayIndex: index
    });
  },

  onHourChange(e) {
    const index = e.detail.value;
    const hour = this.data.hours[index];
    this.setData({
      selectedHour: hour.name,
      hourIndex: index
    });
  },

  onCalculate() {
    const { yearIndex, monthIndex, dayIndex, hourIndex, years, months, days, hours } = this.data;

    if (yearIndex === -1 || monthIndex === -1 || dayIndex === -1 || hourIndex === -1) {
      wx.showToast({
        title: '请完整选择出生年月日时',
        icon: 'none'
      });
      return;
    }

    const year = years[yearIndex].id;
    const month = months[monthIndex].id;
    const day = days[dayIndex].id;
    const hour = hours[hourIndex].id;

    const result = boneWeightData.calculateBoneWeight(year, month, day, hour, this.data.gender);
    
    this.setData({
      showResult: true,
      result: result
    });

    // 保存计算日志
    this.saveCalculationLog(year, month, day, hour, result);

    wx.pageScrollTo({
      scrollTop: 800,
      duration: 500
    });
  },

  // 保存计算日志
  saveCalculationLog(year, month, day, hour, result) {
    const logs = wx.getStorageSync('calculationLogs') || [];
    const log = {
      timestamp: new Date().toISOString(),
      calendarType: this.data.calendarType,
      input: { year, month, day, hour },
      result: result
    };
    logs.unshift(log);
    // 只保留最近100条记录
    if (logs.length > 100) {
      logs.pop();
    }
    wx.setStorageSync('calculationLogs', logs);
  },

  // 显示四柱详情
  showPillarDetail(e) {
    const type = e.currentTarget.dataset.type;
    const { result } = this.data;
    
    const details = {
      year: {
        title: `年柱 · ${result.yearGz}`,
        content: `祖荫根基之重\n天干地支：${result.yearGz}\n权重值：${result.yearWeight} 两\n\n此柱代表先天禀赋、祖上荫庇，为命运之根基。`
      },
      month: {
        title: `月柱 · ${result.monthLabel}`,
        content: `命运兴衰之重\n农历月份：${result.monthLabel}\n权重值：${result.monthWeight} 两\n\n此柱代表人生际遇、事业发展，为命运之枢纽。`
      },
      day: {
        title: `日柱 · ${result.dayLabel}`,
        content: `自身贵贱之重\n农历日期：${result.dayLabel}\n权重值：${result.dayWeight} 两\n\n此柱代表个人能力、本身贵贱，为命运之核心。`
      },
      hour: {
        title: `时柱 · ${result.hourGz}时`,
        content: `归宿结局之重\n时辰：${result.hourGz}时\n权重值：${result.hourWeight} 两\n\n此柱代表晚年归宿、子孙运程，为命运之归处。`
      }
    };

    const info = details[type];
    this.setData({
      showWeightDetail: true,
      weightDetailTitle: info.title,
      weightDetailContent: info.content
    });
  },

  // 关闭权重详情
  closeWeightDetail() {
    this.setData({ showWeightDetail: false });
  },

  onReset() {
    this.setData({
      selectedYear: '',
      selectedMonth: '',
      selectedDay: '',
      selectedHour: '',
      yearIndex: -1,
      monthIndex: -1,
      dayIndex: -1,
      hourIndex: -1,
      showResult: false
    });

    wx.pageScrollTo({
      scrollTop: 0,
      duration: 300
    });
  }
});
