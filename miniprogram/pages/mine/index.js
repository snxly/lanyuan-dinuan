const { isLoggedIn, setToken, setUser, clearToken, getUser } = require('../../utils/auth');
const { post } = require('../../utils/api');

const app = getApp();

Page({
  data: {
    loggedIn: false,
    user: null,
    myFeeds: [],
  },

  onShow() {
    const loggedIn = isLoggedIn();
    this.setData({ loggedIn, user: getUser() });
    if (loggedIn) {
      this.fetchMyFeeds();
    }
  },

  async onLogin() {
    wx.showLoading({ title: '登录中…' });
    try {
      const { code } = await new Promise((resolve, reject) => {
        wx.login({ success: resolve, fail: reject });
      });

      const res = await post('/auth/login', { code });
      setToken(res.token);
      setUser(res.user);

      app.globalData.token = res.token;
      app.globalData.userInfo = res.user;

      this.setData({ loggedIn: true, user: res.user });
      wx.hideLoading();
      wx.showToast({ title: '登录成功', icon: 'success' });

      this.fetchMyFeeds();
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: '登录失败，请重试', icon: 'none' });
    }
  },

  onLogout() {
    clearToken();
    app.globalData.token = null;
    app.globalData.userInfo = null;
    this.setData({ loggedIn: false, user: null, myFeeds: [] });
  },

  async fetchMyFeeds() {
    try {
      const { get } = require('../../utils/api');
      const feeds = await get('/feed', { page: 1, page_size: 50 });
      this.setData({ myFeeds: feeds });
    } catch (err) { /* handled */ }
  },
});
