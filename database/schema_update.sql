-- New tables for AI Proctoring

CREATE TABLE IF NOT EXISTS behavior_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    exam_id INT NOT NULL,
    event_type VARCHAR(50) NOT NULL, -- e.g., 'HEAD_DOWN', 'EYES_AWAY', 'HANDS_HIDDEN'
    confidence_score FLOAT,
    details TEXT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES student(student_id)
);

CREATE TABLE IF NOT EXISTS alerts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    exam_id INT NOT NULL,
    alert_type VARCHAR(50) NOT NULL, -- e.g., 'SUSPICIOUS_BEHAVIOR', 'HIGH_RISK'
    status ENUM('pending', 'resolved') DEFAULT 'pending',
    admin_action VARCHAR(255),
    snapshot_url TEXT, -- Base64 or path
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES student(student_id)
);
