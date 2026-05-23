const { get, post } = require('../../utils/api');

Page({
  data: {
    communities: ['东方兰园', '格调壹品', '天虹菁英汇', '金泰悦城'],
    communityIndex: 0,
    building: '', unit: '', room: '',
    roomValidated: false,
    roomValidating: false,
    roomId: null,
    validationMsg: '',

    tempRanges: ['18度以下', '18-20', '20-22', '22-24', '24度以上'],
    tempIndex: 2,
    satisfactions: ['满意', '还行', '不满意', '很生气'],
    satisIndex: 0,
    locations: ['客厅', '南向房间', '北向房间'],
    locIndex: 0,

    notes: '',
    imagePath: '',
    imageRequired: false,
    submitting: false,
  },

  async validateRoom() {
    const { communityIndex, building, unit, room } = this.data;
    if (!building || !unit || !room) return;

    this.setData({ roomValidating: true });
    try {
      const res = await get('/room/validate', {
        community_id: communityIndex + 1,
        building, unit, room,
      });
      this.setData({
        roomValidated: res.exists,
        roomId: res.room_id,
        validationMsg: res.exists ? '✅ 房间验证通过' : '❌ 房间不存在',
        roomValidating: false,
      });
    } catch (err) {
      this.setData({ roomValidating: false, validationMsg: '验证失败，请重试' });
    }
  },

  onBuildingInput(e) { this.setData({ building: e.detail.value }); },
  onUnitInput(e) { this.setData({ unit: e.detail.value }); },
  onRoomInput(e) { this.setData({ room: e.detail.value }); },

  onCommunityChange(e) {
    this.setData({ communityIndex: parseInt(e.detail.value) });
  },

  onTempChange(e) {
    this.setData({ tempIndex: parseInt(e.detail.value) });
  },

  onSatisChange(e) {
    const idx = parseInt(e.detail.value);
    const satis = this.data.satisfactions[idx];
    this.setData({
      satisIndex: idx,
      imageRequired: satis === '不满意' || satis === '很生气',
    });
  },

  onLocChange(e) {
    this.setData({ locIndex: parseInt(e.detail.value) });
  },

  onNotesInput(e) {
    this.setData({ notes: e.detail.value });
  },

  onChooseImage() {
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        this.setData({ imagePath: res.tempFilePaths[0] });
      },
    });
  },

  onRemoveImage() {
    this.setData({ imagePath: '' });
  },

  async onSubmit() {
    const { roomId, roomValidated, imageRequired, imagePath, notes, submitting } = this.data;
    if (submitting) return;
    if (!roomValidated) {
      wx.showToast({ title: '请先验证房间号', icon: 'none' }); return;
    }
    if (imageRequired && !imagePath) {
      wx.showToast({ title: '吐槽温度低必须上传照片', icon: 'none' }); return;
    }

    this.setData({ submitting: true });

    try {
      let imageUrl = null;
      if (imagePath) {
        imageUrl = imagePath;
      }

      await post('/feed', {
        room_id: roomId,
        temperature_range: this.data.tempRanges[this.data.tempIndex],
        satisfaction_level: this.data.satisfactions[this.data.satisIndex],
        room_location: this.data.locations[this.data.locIndex],
        notes,
        image_url: imageUrl,
      });

      wx.showToast({ title: '发布成功', icon: 'success' });
      setTimeout(() => wx.navigateBack(), 1500);
    } catch (err) {
      wx.showToast({ title: '发布失败', icon: 'none' });
      this.setData({ submitting: false });
    }
  },
});
