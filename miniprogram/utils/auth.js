const TOKEN_KEY = 'lanyuan_token';
const USER_KEY = 'lanyuan_user';

function getToken() {
  return wx.getStorageSync(TOKEN_KEY) || null;
}

function setToken(token) {
  wx.setStorageSync(TOKEN_KEY, token);
}

function clearToken() {
  wx.removeStorageSync(TOKEN_KEY);
  wx.removeStorageSync(USER_KEY);
}

function getUser() {
  return wx.getStorageSync(USER_KEY) || null;
}

function setUser(user) {
  wx.setStorageSync(USER_KEY, user);
}

function isLoggedIn() {
  return !!getToken();
}

module.exports = { getToken, setToken, clearToken, getUser, setUser, isLoggedIn };
