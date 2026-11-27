const express = require('express');
const bcrypt = require('bcrypt');
const { body, validationResult } = require('express-validator');
const db = require('../db/knex');

const router = express.Router();

const registerValidation = [
  body('name').trim().notEmpty().withMessage('Имя обязательно')
    .matches(/^[А-Яа-яЁё\s-]+$/).withMessage('Имя: только кириллица, пробел и тире'),
  body('surname').trim().notEmpty().withMessage('Фамилия обязательна')
    .matches(/^[А-Яа-яЁё\s-]+$/).withMessage('Фамилия: только кириллица, пробел и тире'),
  body('patronymic').optional({ checkFalsy: true }).trim()
    .matches(/^[А-Яа-яЁё\s-]+$/).withMessage('Отчество: только кириллица, пробел и тире'),
  body('login').trim().notEmpty().withMessage('Логин обязателен')
    .matches(/^[A-Za-z0-9-]+$/).withMessage('Логин: только латиница, цифры и тире')
    .custom(async v => {
      if (await db('users').where({ login: v }).first()) throw new Error('Такой логин уже занят');
      return true;
    }),
  body('email').trim().notEmpty().withMessage('Email обязателен').isEmail().withMessage('Некорректный email')
    .custom(async v => {
      if (await db('users').where({ email: v }).first()) throw new Error('Этот email уже зарегистрирован');
      return true;
    }),
  body('password').notEmpty().withMessage('Пароль обязателен').isLength({ min: 6 }).withMessage('Пароль — не менее 6 символов'),
  body('password_repeat').notEmpty().withMessage('Повторите пароль')
    .custom((v, { req }) => {
      if (v !== req.body.password) throw new Error('Пароли не совпадают');
      return true;
    }),
  body('rules').notEmpty().withMessage('Нужно согласиться с правилами')
];

router.post('/register', registerValidation, async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const fieldErrors = {};
    errors.array().forEach(e => { if (!fieldErrors[e.path]) fieldErrors[e.path] = e.msg; });
    return res.status(422).json({ ok: false, errors: fieldErrors });
  }
  const { name, surname, patronymic, login, email, password } = req.body;
  const hash = await bcrypt.hash(password, 10);
  await db('users').insert({ name, surname, patronymic: patronymic || null, login, email, password: hash });
  res.json({ ok: true, message: 'Регистрация успешна! Теперь можно войти.' });
});

router.post('/login', async (req, res) => {
  const { login, password } = req.body;
  const user = await db('users').where({ login }).first();
  if (!user) return res.status(401).json({ ok: false, errors: { form: 'Неверный логин или пароль' } });
  const match = await bcrypt.compare(password || '', user.password);
  if (!match) return res.status(401).json({ ok: false, errors: { form: 'Неверный логин или пароль' } });

  req.session.user = {
    id: user.id, name: user.name, login: user.login, email: user.email, isAdmin: user.is_admin
  };
  res.json({ ok: true, message: 'Вы вошли!', redirect: '/' });
});

router.post('/logout', (req, res) => req.session.destroy(() => res.json({ ok: true, redirect: '/' })));

module.exports = router;