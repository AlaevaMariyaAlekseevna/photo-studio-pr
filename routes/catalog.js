const express = require('express');
const db = require('../db');

const router = express.Router();

/* ===================== КАТАЛОГ ===================== */

router.get('/', async (req, res, next) => {
  try {
    // Параметры из query: ?category=laser&sort=price&order=asc
    const { category, sort } = req.query;

    // Базовый запрос: только опубликованные и в наличии
    let query = db('products as p')
      .join('categories as c', 'c.id', 'p.category_id')
      .select(
        'p.id', 'p.name', 'p.price', 'p.image', 'p.year',
        'p.stock', 'c.value as category_value', 'c.label as category_label'
      )
      .where('p.published', true)
      .andWhere('p.stock', '>', 0);          // ← только есть в наличии

    // Фильтр по категории
    if (category && ['laser', 'inkjet', 'thermal'].includes(category)) {
      query = query.andWhere('c.value', category);
    }

    // Сортировка
    switch (sort) {
      case 'year':      query.orderBy('p.year', 'desc'); break;
      case 'name':      query.orderBy('p.name', 'asc');  break;
      case 'price':     query.orderBy('p.price', 'asc'); break;
      default:          query.orderBy('p.created_at', 'desc'); // по новизне
    }

    const products = await query;
    const categories = await db('categories').select('*').orderBy('label');

    res.render('catalog', {
      title: 'Каталог',
      page: 'catalog',
      products,
      categories,
      currentCategory: category || '',
      currentSort: sort || 'new'
    });
  } catch (err) {
    next(err);
  }
});

/* ===================== СТРАНИЦА ТОВАРА ===================== */

router.get('/product/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(404).render('404', { title: 'Не найдено' });

    const product = await db('products as p')
      .join('categories as c', 'c.id', 'p.category_id')
      .select('p.*', 'c.label as category_label', 'c.value as category_value')
      .where('p.id', id)
      .andWhere('p.published', true)
      .first();

    if (!product) {
      return res.status(404).render('404', { title: 'Товар не найден', page: '' });
    }

    res.render('product', {
      title: product.name,
      page: 'catalog',
      product
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;