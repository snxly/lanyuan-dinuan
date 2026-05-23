const { get } = require('../../utils/api');

Page({
  data: {
    communities: ['东方兰园', '格调壹品', '天虹菁英汇', '金泰悦城'],
    communityIndex: 0,
    dashboard: { total_households: 0, paid_count: 0, paid_percentage: 0, today_new_count: 0, total_amount: 0 },
    trend: [],
    payments: [],
    chartMax: 1,
  },

  onLoad() {
    this.fetchDashboard();
    this.fetchTrend();
    this.fetchRecent();
  },

  async fetchDashboard() {
    try {
      const data = await get('/payment/dashboard', { community_id: this.data.communityIndex + 1 });
      this.setData({ dashboard: data });
    } catch (err) { /* handled by api.js */ }
  },

  async fetchTrend() {
    try {
      const data = await get('/payment/trend', { days: 30 });
      const max = Math.max(...data.map(d => d.count), 1);
      this.setData({ trend: data, chartMax: max });
    } catch (err) { /* handled by api.js */ }
  },

  async fetchRecent() {
    try {
      const data = await get('/payment/recent', { limit: 20 });
      this.setData({ payments: data });
    } catch (err) { /* handled by api.js */ }
  },

  onCommunityChange(e) {
    const idx = parseInt(e.detail.value);
    this.setData({ communityIndex: idx });
    this.fetchDashboard();
  },

  onPullDownRefresh() {
    Promise.all([this.fetchDashboard(), this.fetchTrend(), this.fetchRecent()])
      .finally(() => wx.stopPullDownRefresh());
  },
});
