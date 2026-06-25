const mysql = require('mysql2/promise');
require('dotenv').config();

async function migrate() {
    try {
        const pool = await mysql.createConnection({ 
            host: process.env.DB_HOST || 'localhost', 
            user: process.env.DB_USER || 'root', 
            password: process.env.DB_PASS || '', 
            database: process.env.DB_NAME || 'online_exam'
        });
        
        console.log('Starting migration...');
        
        // 1. result.created_at
        const [resultCols] = await pool.execute('DESCRIBE result');
        if (!resultCols.some(c => c.Field === 'created_at')) {
            await pool.execute('ALTER TABLE result ADD COLUMN created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP');
            console.log('Added created_at to result table.');
        }

        // 2. behavior_logs
        await pool.execute(`
            CREATE TABLE IF NOT EXISTS behavior_logs (
                id INT AUTO_INCREMENT PRIMARY KEY,
                student_id INT NOT NULL,
                exam_id INT NOT NULL,
                event_type VARCHAR(50) NOT NULL,
                confidence_score FLOAT,
                details TEXT,
                timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (student_id) REFERENCES student(student_id)
            )
        `);
        console.log('Table behavior_logs ensured.');

        // 3. alerts
        await pool.execute(`
            CREATE TABLE IF NOT EXISTS alerts (
                id INT AUTO_INCREMENT PRIMARY KEY,
                student_id INT NOT NULL,
                exam_id INT NOT NULL,
                alert_type VARCHAR(50) NOT NULL,
                status ENUM('pending', 'resolved') DEFAULT 'pending',
                admin_action VARCHAR(255),
                snapshot_url TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (student_id) REFERENCES student(student_id)
            )
        `);
        console.log('Table alerts ensured.');
        
        console.log('Migration completed successfully.');
        await pool.end();
    } catch (e) {
        console.error('Migration failed:', e.message);
    }
}
migrate();
