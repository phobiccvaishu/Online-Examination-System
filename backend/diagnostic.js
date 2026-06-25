const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
dotenv.config();

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME,
});

async function check() {
    try {
        console.log('--- TABLE STRUCTURE DIAGNOSTIC ---');
        
        const tables = ['exam', 'question', 'result', 'student_answers', 'ai_alerts', 'alerts'];
        for (const table of tables) {
            try {
                const [cols] = await pool.execute(`DESCRIBE ${table}`);
                console.log(`\nTABLE: ${table}`);
                cols.forEach(c => console.log(` - ${c.Field}: ${c.Type}`));
            } catch (e) {
                console.log(`\nTABLE: ${table} - DOES NOT EXIST`);
            }
        }
    } catch (err) {
        console.error(err);
    } finally {
        process.exit();
    }
}

check();
