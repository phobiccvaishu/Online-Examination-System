const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
dotenv.config();

async function check() {
    const pool = mysql.createPool({
        host: process.env.DB_HOST,
        user: process.env.DB_USER,
        password: process.env.DB_PASS,
        database: process.env.DB_NAME,
    });
    try {
        const [exams] = await pool.execute('SELECT * FROM exam');
        console.log("EXAMS:", exams);
        const [questions] = await pool.execute('SELECT * FROM question');
        console.log("QUESTIONS:", questions);
        const [results] = await pool.execute('SELECT * FROM result');
        console.log("RESULTS:", results);
    } catch (e) { console.error(e); }
    process.exit();
}
check();
