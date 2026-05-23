const { get, post } = require('../../utils/api');
const { isLoggedIn } = require('../../utils/auth');

Page({
  data: {
    feed: null,
    comments: [],
    commentText: '',
  },

  onLoad(options) {
    const id = options.id;
    if (id) this.fetchDetail(id);
  },

  async fetchDetail(id) {
    try {
      const data = await get(`/feed/${id}`);
      this.setData({ feed: data, comments: data.comments || [] });
    } catch (err) { /* handled */ }
  },

  onCommentInput(e) {
    this.setData({ commentText: e.detail.value });
  },

  async onSubmitComment() {
    if (!isLoggedIn()) { wx.showToast({ title: '请先登录', icon: 'none' }); return; }
    const text = this.data.commentText.trim();
    if (!text) return;

    try {
      await post(`/feed/${this.data.feed.id}/comment`, { content: text });
      wx.showToast({ title: '评论成功', icon: 'success' });
      this.setData({ commentText: '' });
      this.fetchDetail(this.data.feed.id);
    } catch (err) { /* handled */ }
  },
});
