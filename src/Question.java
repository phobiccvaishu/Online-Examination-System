public class Question {

    int questionId;
    String questionText;
    String optionA;
    String optionB;
    String optionC;
    String optionD;
    char correctOption;
    int marks;
    int examId;

    public Question(String questionText, String optionA, String optionB,
                    String optionC, String optionD, char correctOption,
                    int marks, int examId) {

        this.questionText = questionText;
        this.optionA = optionA;
        this.optionB = optionB;
        this.optionC = optionC;
        this.optionD = optionD;
        this.correctOption = correctOption;
        this.marks = marks;
        this.examId = examId;
    }
}
