const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
const path = require('path');

// Load .env from backend folder
dotenv.config({ path: path.join(__dirname, '../backend/.env') });

async function seed() {
    console.log('Connecting to database...');
    const pool = mysql.createPool({
        host: process.env.DB_HOST,
        user: process.env.DB_USER,
        password: process.env.DB_PASS,
        database: process.env.DB_NAME,
    });
    
    try {
        // First check if student exists
        const [rows] = await pool.execute('SELECT * FROM student WHERE email = ?', ['student@gmail.com']);
        
        if (rows.length === 0) {
            await pool.execute('INSERT INTO student (email, password) VALUES (?, ?)', ['student@gmail.com', 'student123']);
            console.log('Test student created: student@gmail.com / student123');
        } else {
            console.log('Test student already exists: student@gmail.com / student123');
        }
        process.exit(0);
    } catch (err) {
        console.error('Error seeding student:', err.message);
        process.exit(1);
    }
}

seed();
