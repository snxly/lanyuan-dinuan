const { get } = require('../../utils/api');
const { isLoggedIn } = require('../../utils/auth');

Page({
  data: {
    feeds: [],
    page: 1,
    hasMore: true,
    loading: false,
  },

  onLoad() {
    this.fetchFeeds();
  },

  async fetchFeeds() {
    if (this.data.loading) return;
    this.setData({ loading: true });

    try {
      const data = await get('/feed', { page: this.data.page, page_size: 20 });
      this.setData({
        feeds: this.data.page === 1 ? data : [...this.data.feeds, ...data],
        hasMore: data.length === 20,
        loading: false,
      });
    } catch (err) {
      this.setData({ loading: false });
    }
  },

  onPullDownRefresh() {
    this.setData({ page: 1 });
    this.fetchFeeds().finally(() => wx.stopPullDownRefresh());
  },

  onReachBottom() {
    if (!this.data.hasMore || this.data.loading) return;
    this.setData({ page: this.data.page + 1 });
    this.fetchFeeds();
  },

  onFabTap() {
    if (!isLoggedIn()) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }
    wx.navigateTo({ url: '/pages/publish/index' });
  },

  onFeedTap(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/pages/feed-detail/index?id=${id}` });
  },

  async onLike(e) {
    if (!isLoggedIn()) { wx.showToast({ title: '请先登录', icon: 'none' }); return; }
    const id = e.currentTarget.dataset.id;
    try {
      await require('../../utils/api').post(`/feed/${id}/like`);
      const feeds = this.data.feeds.map(f =>
        f.id === id ? { ...f, like_count: f.like_count + 1 } : f
      );
      this.setData({ feeds });
    } catch (err) { /* handled */ }
  },
});
