const express = require('express');
const path = require('path');
const mysql = require('mysql2/promise');

const app = express();
const port = process.env.PORT || 3000;

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
};

const databaseName = process.env.DB_NAME || 'script';
let pool;

async function initDatabase() {
  const initPool = await mysql.createPool(dbConfig);
  await initPool.query(`
    CREATE DATABASE IF NOT EXISTS \`${databaseName}\`
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci
  `);
  await initPool.end();

  pool = await mysql.createPool({
    ...dbConfig,
    database: databaseName
  });

  await pool.query(`USE \`${databaseName}\``);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS user_locations (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      email VARCHAR(150) NOT NULL UNIQUE,
      latitude DOUBLE NOT NULL,
      longitude DOUBLE NOT NULL,
      accuracy DOUBLE NULL,
      created_at DATETIME NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/home', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'home.html'));
});

app.post('/api/account', async (req, res) => {
  try {
    const { name, email, latitude, longitude, accuracy } = req.body;

    if (!name || !email || latitude === undefined || longitude === undefined) {
      return res.status(400).json({ success: false, message: 'Dados incompletos.' });
    }

    const createdAt = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const [existingRows] = await pool.query('SELECT id FROM user_locations WHERE email = ?', [email]);

    if (existingRows.length > 0) {
      await pool.query(
        'UPDATE user_locations SET name = ?, latitude = ?, longitude = ?, accuracy = ?, created_at = ? WHERE email = ?',
        [name, latitude, longitude, accuracy || null, createdAt, email]
      );
    } else {
      await pool.query(
        'INSERT INTO user_locations (name, email, latitude, longitude, accuracy, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        [name, email, latitude, longitude, accuracy || null, createdAt]
      );
    }

    res.json({
      success: true,
      message: 'Conta criada com sucesso e localização registrada.',
      user: { name, email, latitude, longitude, accuracy, created_at: createdAt }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Erro ao salvar no banco.' });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ success: false, message: 'Informe seu e-mail.' });
    }

    const [rows] = await pool.query(
      'SELECT name, email, latitude, longitude, accuracy, created_at FROM user_locations WHERE email = ? LIMIT 1',
      [email]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Conta não encontrada. Crie uma conta primeiro.' });
    }

    res.json({ success: true, user: rows[0], message: 'Login realizado com sucesso.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Erro ao fazer login.' });
  }
});

app.get('/api/locations', async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT name, email, latitude, longitude, accuracy, created_at FROM user_locations ORDER BY created_at DESC LIMIT 10'
    );
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Erro ao buscar localizações.' });
  }
});

app.listen(port, async () => {
  try {
    await initDatabase();
    console.log(`Servidor rodando em http://localhost:${port}`);
  } catch (error) {
    console.error('Erro ao conectar com o banco:', error);
    process.exit(1);
  }
});
