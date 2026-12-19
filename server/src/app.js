const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const AppError = require('./utils/AppError');
const errorHandler = require('./middleware/errorHandler');

const app = express();
app.use(cors());
app.use(express.json());
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

app.get('/api/health', (req, res) => res.json({ success: true, status: 'ok' }));
app.use('/api/auth', require('./routes/authRoutes'));

app.use('/api/projects', require('./routes/projectRoutes'));
app.use('/api', require('./routes/bugRoutes'));

app.use((req, res, next) => next(new AppError(`Route not found: ${req.originalUrl}`, 404)));
app.use(errorHandler);

module.exports = app;