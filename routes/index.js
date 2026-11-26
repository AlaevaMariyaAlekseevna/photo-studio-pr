const express = require('express');
const router = express.Router();

// Главная
router.get('/', (req, res) => {
  res.render('index', { title: 'Главная', page: 'home' });
});

// Каталог
router.get('/catalog', (req, res) => {
  res.render('catalog', { title: 'Каталог', page: 'catalog' });
});

// Контакты
router.get('/contacts', (req, res) => {
  res.render('contacts', { title: 'Контакты', page: 'contacts' });
});

// Авторизация
router.get('/login', (req, res) => {
  res.render('login', { title: 'Авторизация', page: 'login' });
});

// Регистрация
router.get('/register', (req, res) => {
  res.render('register', { title: 'Регистрация', page: 'register' });
});

module.exports = router;