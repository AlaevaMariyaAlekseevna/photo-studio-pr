require('dotenv').config();

module.exports = {
  development: {
    client: 'pg',
    connection: {
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT) || 5432,
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || '2804',
      database: process.env.DB_NAME || 'photo_studio'
    },
    migrations: { directory: './db/migrations' },
    seeds:      { directory: './db/seeds' }
  }
};