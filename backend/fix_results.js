const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
dotenv.config();

async function fix() {
    const pool = mysql.createPool({
        host: process.env.DB_HOST,
        user: process.env.DB_USER,
        password: process.env.DB_PASS,
        database: process.env.DB_NAME,
    });
    try {
        const [results] = await pool.execute('SELECT * FROM result');
        for (const r of results) {
            if (r.score > 0) {
                const [questions] = await pool.execute('SELECT SUM(marks) as tm FROM question WHERE exam_id = ?', [r.exam_id]);
                const tm = questions[0].tm || 1;
                const newPct = (r.score / tm) * 100;
                await pool.execute('UPDATE result SET percentage = ? WHERE result_id = ?', [newPct, r.result_id]);
                console.log(`Updated result ${r.result_id}: ${r.percentage}% -> ${newPct}%`);
            }
        }
        console.log("Done");
    } catch (e) { console.error(e); }
    process.exit();
}
fix();
