const { isLoggedIn, getToken } = require('../../utils/auth');

Page({
  data: {
    messages: [],
    inputText: '',
    loading: false,
  },

  onLoad() {
    if (isLoggedIn()) {
      this.addMessage('ai', '你好！我是缴费数据查询助手。你可以问我：\n\n"3号楼的缴费率是多少？"\n"有哪些业主还没缴费？"\n"各楼栋的缴费情况如何？"');
    }
  },

  addMessage(role, text, data) {
    const messages = [...this.data.messages, { role, text, data, id: Date.now() }];
    this.setData({ messages });
  },

  onInput(e) {
    this.setData({ inputText: e.detail.value });
  },

  async sendMessage() {
    const text = this.data.inputText.trim();
    if (!text || this.data.loading) return;
    if (!isLoggedIn()) { wx.showToast({ title: '请先登录', icon: 'none' }); return; }

    this.setData({ inputText: '', loading: true });
    this.addMessage('user', text);

    this.addMessage('ai', '', null);
    const aiMsgIndex = this.data.messages.length - 1;

    try {
      const token = getToken();
      const task = wx.request({
        url: 'https://your-domain.com/api/ai/query',
        method: 'POST',
        header: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'Accept': 'text/event-stream',
        },
        data: { question: text },
        enableChunked: true,
        responseType: 'text',
        success: () => {},
      });

      let fullText = '';
      task.onChunkReceived(res => {
        const chunk = res.data;
        const lines = chunk.split('\n');
        for (const line of lines) {
          if (line.startsWith('event: ')) {
            // event type line, handled below
          } else if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6).trim());
              if (data.total !== undefined) {
                fullText += `\n\n查询完成，共 ${data.total} 条结果。`;
                this.updateAIMessage(aiMsgIndex, fullText, null);
              } else if (data.sql) {
                fullText += `[SQL] ${data.sql}\n\n`;
                this.updateAIMessage(aiMsgIndex, fullText, null);
              } else {
                if (!this.data.messages[aiMsgIndex].data) {
                  this.updateAIMessage(aiMsgIndex, fullText, [data]);
                } else {
                  const arr = [...this.data.messages[aiMsgIndex].data, data];
                  this.updateAIMessage(aiMsgIndex, fullText, arr);
                }
              }
            } catch (e) { /* partial chunk, ignore */ }
          }
        }
      });

      task.onChunkReceived(() => {
        this.setData({ loading: false });
      });

    } catch (err) {
      this.updateAIMessage(aiMsgIndex, '抱歉，查询出错了，请稍后重试。', null);
      this.setData({ loading: false });
    }
  },

  updateAIMessage(index, text, data) {
    const messages = [...this.data.messages];
    messages[index] = { ...messages[index], text, data };
    this.setData({ messages });
  },
});
