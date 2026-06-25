import java.sql.Connection;
import java.sql.PreparedStatement;

public class QuestionDAO {

    public static void addQuestion(Question q) {

        try {
            Connection con = DBConnection.getConnection();

            String sql = "INSERT INTO question " +
                    "(question_text, optionA, optionB, optionC, optionD, correct_option, marks, exam_id) " +
                    "VALUES (?, ?, ?, ?, ?, ?, ?, ?)";

            PreparedStatement ps = con.prepareStatement(sql);
            ps.setString(1, q.questionText);
            ps.setString(2, q.optionA);
            ps.setString(3, q.optionB);
            ps.setString(4, q.optionC);
            ps.setString(5, q.optionD);
            ps.setString(6, String.valueOf(q.correctOption));
            ps.setInt(7, q.marks);
            ps.setInt(8, q.examId);

            ps.executeUpdate();
            System.out.println("Question added successfully");

        } catch (Exception e) {
            e.printStackTrace();
        }
    }
}
