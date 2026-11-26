require('dotenv').config();
const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Шаблонизатор EJS
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Статика (css, img)
app.use(express.static(path.join(__dirname, 'public')));

// Парсер форм (пригодится для логина/регистрации)
app.use(express.urlencoded({ extended: true }));

// Маршруты
const indexRouter = require('./routes/index');
app.use('/', indexRouter);

app.listen(PORT, () => {
  console.log(`Сервер запущен: http://localhost:${PORT}`);
});