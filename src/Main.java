public class Main {

    public static void main(String[] args) {

        int studentId = StudentLogin.login();

        if (studentId != -1) {
            StudentExam.startExam(1, 2); // use real exam_id
        }
    }
}
