const { getToken } = require('./utils/auth');

App({
  globalData: {
    token: null,
    userInfo: null,
  },

  onLaunch() {
    const token = getToken();
    if (token) {
      this.globalData.token = token;
    }
  },

  checkLogin() {
    if (!this.globalData.token) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return false;
    }
    return true;
  },
});
