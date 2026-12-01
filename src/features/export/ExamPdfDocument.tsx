import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import type { ExamPdfModel } from './examPdfModel';

/* Print palette only: the screen tokens are theme-dependent and a PDF is
   always on white paper. Sizes are in points. */
const COLORS = { text: '#1D2226', muted: '#56606A', accent: '#0A66C2', rule: '#E3E1DC' };

const styles = StyleSheet.create({
  // lineHeight is set per text style, never on the Page. A page-level
  // lineHeight combined with the fixed footer makes the layout engine emit
  // "unsupported number: -3.7e+22" once the document passes ~30 pages.
  page: { paddingTop: 56, paddingBottom: 56, paddingHorizontal: 56, fontSize: 10.5, color: COLORS.text },
  title: { fontSize: 22, fontWeight: 'bold', marginBottom: 6 },
  subtitle: { fontSize: 13, color: COLORS.muted, marginBottom: 18 },
  meta: { fontSize: 10, color: COLORS.muted, marginBottom: 4 },
  coverRule: { borderBottomWidth: 2, borderBottomColor: COLORS.accent, marginTop: 14, marginBottom: 22 },
  sectionHeading: { fontSize: 15, fontWeight: 'bold', marginBottom: 14, color: COLORS.accent },
  questionBlock: { marginBottom: 18 },
  questionNumber: { fontSize: 11.5, fontWeight: 'bold', marginBottom: 6 },
  domain: { fontSize: 9.5, fontWeight: 'normal', color: COLORS.muted },
  scenario: { marginBottom: 7, color: COLORS.text, lineHeight: 1.25 },
  stem: { marginBottom: 8, fontWeight: 'bold', lineHeight: 1.25 },
  optionsLabel: { fontSize: 9, fontWeight: 'bold', color: COLORS.muted, marginBottom: 4 },
  optionsTable: { borderWidth: 1, borderColor: COLORS.rule },
  optionRow: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: COLORS.rule },
  optionRowFirst: { borderTopWidth: 0 },
  letterCell: {
    width: 26,
    paddingVertical: 5,
    alignItems: 'center',
    borderRightWidth: 1,
    borderRightColor: COLORS.rule,
    backgroundColor: '#F7F5F1',
  },
  letterText: { fontWeight: 'bold', lineHeight: 1.2 },
  textCell: { flex: 1, paddingVertical: 5, paddingHorizontal: 8 },
  optionText: { lineHeight: 1.2 },
  answerBlock: { marginBottom: 14, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: COLORS.rule, lineHeight: 1.25 },
  answerLine: { marginBottom: 4, lineHeight: 1.25 },
  label: { fontWeight: 'bold' },
  footer: { position: 'absolute', bottom: 28, left: 56, right: 56, fontSize: 8.5, color: COLORS.muted, flexDirection: 'row', justifyContent: 'space-between' },
});

function Footer({ title }: { title: string }) {
  return (
    <View style={styles.footer} fixed>
      <Text>{title}</Text>
      <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
    </View>
  );
}

export function ExamPdfDocument({ model }: { model: ExamPdfModel }) {
  return (
    <Document title={model.title} subject={model.subtitle} author="CCAR-F Exam Simulator">
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>{model.title}</Text>
        <Text style={styles.subtitle}>{model.subtitle}</Text>
        <Text style={styles.meta}>Total questions: {model.totalQuestions}</Text>
        <Text style={styles.meta}>Generated {model.generatedAt}</Text>
        <View style={styles.coverRule} />

        <Text style={styles.sectionHeading}>Questions</Text>
        {model.questions.map((q) => (
          // minPresenceAhead, not wrap={false}: forbidding the break outright
          // pushed almost every question onto its own page (139 pages for the
          // full bank). This keeps a heading from being stranded at a page
          // foot while still letting a long question flow.
          <View key={q.id} style={styles.questionBlock} minPresenceAhead={90}>
            <Text style={styles.questionNumber}>
              Question {q.number}: <Text style={styles.domain}>{q.domain}</Text>
            </Text>
            {q.scenario.trim() !== '' && <Text style={styles.scenario}>{q.scenario}</Text>}
            <Text style={styles.stem}>{q.question}</Text>
            <Text style={styles.optionsLabel}>Options</Text>
            <View style={styles.optionsTable}>
              {q.options.map((o, i) => (
                <View key={o.letter} style={i === 0 ? [styles.optionRow, styles.optionRowFirst] : styles.optionRow}>
                  <View style={styles.letterCell}>
                    <Text style={styles.letterText}>{o.letter}</Text>
                  </View>
                  <View style={styles.textCell}>
                    <Text style={styles.optionText}>{o.text}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        ))}

        <Footer title={model.title} />
      </Page>

      <Page size="A4" style={styles.page}>
        <Text style={styles.sectionHeading}>Correct answers</Text>
        {model.answers.map((a) => (
          <View key={a.number} style={styles.answerBlock} minPresenceAhead={70}>
            <Text style={styles.answerLine}>
              <Text style={styles.label}>Question {a.number}: </Text>
              {a.question}
            </Text>
            <Text style={styles.answerLine}>
              <Text style={styles.label}>
                {a.correctLetters.length > 1 ? 'Correct answers: ' : 'Correct answer: '}
              </Text>
              {a.correctLetters.join(', ')}
            </Text>
            <Text>
              <Text style={styles.label}>Explanation: </Text>
              {a.explanation}
            </Text>
          </View>
        ))}

        <Footer title={model.title} />
      </Page>
    </Document>
  );
}
