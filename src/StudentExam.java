import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.util.Scanner;

public class StudentExam {

    public static void startExam(int studentId, int examId) {

        long startTime = System.currentTimeMillis();
        long duration = 60 * 1000;

        int score = 0;
        Scanner sc = new Scanner(System.in);

        try {
            Connection con = DBConnection.getConnection();

            String sql = "SELECT * FROM question WHERE exam_id = ?";
            PreparedStatement ps = con.prepareStatement(sql);
            ps.setInt(1, examId);

            ResultSet rs = ps.executeQuery();

            while (rs.next()) {

                System.out.println("\n" + rs.getString("question_text"));
                System.out.println("A. " + rs.getString("optionA"));
                System.out.println("B. " + rs.getString("optionB"));
                System.out.println("C. " + rs.getString("optionC"));
                System.out.println("D. " + rs.getString("optionD"));

                System.out.print("Enter your answer (A/B/C/D): ");
                char answer = sc.next().toUpperCase().charAt(0);

                char correct = rs.getString("correct_option").charAt(0);
                if (System.currentTimeMillis() - startTime > duration) {
                    System.out.println("Time up!");
                    break;
                }


                if (answer == correct) {
                    score += rs.getInt("marks");
                }
            }

            saveResult(studentId, examId, score);
            System.out.println("\nExam completed!");
            System.out.println("Your Score: " + score);

        } catch (Exception e) {
            e.printStackTrace();
        }
    }

    private static void saveResult(int studentId, int examId, int score) {

        try {
            Connection con = DBConnection.getConnection();

            String sql = "INSERT INTO result (student_id, exam_id, score, percentage, status) " +
                    "VALUES (?, ?, ?, ?, ?)";

            PreparedStatement ps = con.prepareStatement(sql);
            ps.setInt(1, studentId);
            ps.setInt(2, examId);
            ps.setInt(3, score);
            ps.setFloat(4, score * 2); // example percentage logic
            ps.setString(5, "Completed");

            ps.executeUpdate();

        } catch (Exception e) {
            e.printStackTrace();
        }
    }
}
