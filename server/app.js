const express = require('express');
const cors = require('cors');
const { port } = require('./config');

const paymentRoutes = require('./routes/payment');
const feedRoutes = require('./routes/feed');
const authRoutes = require('./routes/auth');
const roomRoutes = require('./routes/room');
const aiRoutes = require('./routes/ai');

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/payment', paymentRoutes);
app.use('/api/feed', feedRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/room', roomRoutes);
app.use('/api/ai', aiRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});

module.exports = app;
