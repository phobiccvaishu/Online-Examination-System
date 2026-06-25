const mysql = require('mysql2/promise');
require('dotenv').config();

async function check() {
    try {
        const pool = await mysql.createConnection({ 
            host: process.env.DB_HOST || 'localhost', 
            user: process.env.DB_USER || 'root', 
            password: process.env.DB_PASS || '', 
            database: process.env.DB_NAME || 'online_exam'
        });
        const [rows] = await pool.execute('DESCRIBE result');
        console.log('SCHEMA_START');
        console.log(JSON.stringify(rows));
        console.log('SCHEMA_END');
        await pool.end();
    } catch (e) {
        console.error(e);
    }
}
check();
