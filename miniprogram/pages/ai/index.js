const { isLoggedIn, getToken } = require('../../utils/auth');
const { BASE_URL } = require('../../utils/api');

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
      let buffer = '';
      const task = wx.request({
        url: `${BASE_URL}/ai/query`,
        method: 'POST',
        header: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        data: { question: text },
        enableChunked: true,
        responseType: 'text',
        complete: () => {
          this.setData({ loading: false });
        },
      });

      let fullText = '';
      task.onChunkReceived(res => {
        buffer += res.data;
        // Parse complete SSE events (separated by \n\n)
        const parts = buffer.split('\n\n');
        buffer = parts.pop(); // Keep incomplete part in buffer

        for (const part of parts) {
          const lines = part.split('\n');
          let eventType = '';
          for (const line of lines) {
            if (line.startsWith('event: ')) {
              eventType = line.slice(7).trim();
            } else if (line.startsWith('data: ')) {
              try {
                const data = JSON.parse(line.slice(6).trim());
                if (eventType === 'done' || data.total !== undefined) {
                  fullText += `\n\n查询完成，共 ${data.total} 条结果。`;
                  this.updateAIMessage(aiMsgIndex, fullText, null);
                } else if (eventType === 'thinking' || data.sql) {
                  fullText += `[SQL] ${data.sql}\n\n`;
                  this.updateAIMessage(aiMsgIndex, fullText, null);
                } else if (eventType === 'data') {
                  if (!this.data.messages[aiMsgIndex].data) {
                    this.updateAIMessage(aiMsgIndex, fullText, [data]);
                  } else {
                    const arr = [...this.data.messages[aiMsgIndex].data, data];
                    this.updateAIMessage(aiMsgIndex, fullText, arr);
                  }
                } else if (eventType === 'error') {
                  fullText += `\n\n查询出错: ${data.error}`;
                  this.updateAIMessage(aiMsgIndex, fullText, null);
                }
              } catch (e) { /* skip parse errors */ }
            }
          }
        }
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
