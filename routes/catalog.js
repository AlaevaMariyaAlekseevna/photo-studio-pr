const express = require('express');
const paginate = require('express-paginate');
const db = require('../db/knex');

const router = express.Router();
router.use(paginate.middleware(6, 24));

router.get('/', async (req, res) => {
  const { category = '', sort = 'new', page = 1 } = req.query;

  let q = db('products as p')
    .join('categories as c', 'c.id', 'p.category_id')
    .select('p.*', 'c.value as category_value', 'c.label as category_label')
    .where('p.published', true)
    .where('p.stock', '>', 0);

  if (category) q = q.where('c.value', category);

  switch (sort) {
    case 'year':  q = q.orderBy('p.year', 'desc'); break;
    case 'name':  q = q.orderBy('p.name', 'asc'); break;
    case 'price': q = q.orderBy('p.price', 'asc'); break;
    default:      q = q.orderBy('p.created_at', 'desc');
  }

  const limit = 6;
  const offset = req.skip;

  const [{ count }] = await q.clone().clearSelect().clearOrder().count('p.id as count');
  const itemCount = Number(count);
  const pageCount = Math.ceil(itemCount / limit);

  const products = await q.limit(limit).offset(offset);
  const categories = await db('categories').select('*');

  res.render('catalog', {
    title: 'Каталог', page: 'catalog',
    products, categories,
    sorts: [
      { value: 'new',   label: 'По новизне' },
      { value: 'year',  label: 'По году производства' },
      { value: 'name',  label: 'По наименованию' },
      { value: 'price', label: 'По цене' }
    ],
    current: { category, sort, page: Number(page) },
    pagination: {
      pageCount, itemCount, currentPage: Number(page),
      pages: paginate.getArrayPages(req)(3, pageCount, Number(page))
    }
  });
});

router.get('/:id', async (req, res, next) => {
  const product = await db('products').where({ id: req.params.id, published: true }).first();
  if (!product) return next();
  const category = await db('categories').where({ id: product.category_id }).first();
  res.render('product', { title: product.name, page: 'catalog', product, category });
});

module.exports = router;