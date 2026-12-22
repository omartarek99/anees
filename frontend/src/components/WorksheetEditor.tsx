import { useLanguage } from '../lib/language-context';
import { choiceLabel } from '../lib/bidi';
import { QFigure } from './QFigure';

/** A question as the teacher edits it: both languages, and which choice is right. */
export type EditQuestion = {
  id: number;
  text: string;
  textAr: string;
  choices: string[];
  choicesAr: string[];
  correctIndex: number;
  explanation: string;
  explanationAr: string;
  image?: string | null;
};

/** The editor for a worksheet (the teacher's own before it is sent, or the admin's for a sent one): every question and answer in English and Arabic, and the right answer. */
export function WorksheetEditor({ draft, onChange }: { draft: EditQuestion[]; onChange: (next: EditQuestion[]) => void }) {
  const { t, lang } = useLanguage();
  const patch = (qi: number, p: Partial<EditQuestion>) => onChange(draft.map((q, i) => (i === qi ? { ...q, ...p } : q)));
  const setChoice = (qi: number, ci: number, key: 'choices' | 'choicesAr', value: string) =>
    patch(qi, { [key]: draft[qi][key].map((c, i) => (i === ci ? value : c)) });
  return (
    <ol className="ws-preview ws-editor">
      {draft.map((q, qi) => (
        <li key={q.id} className="card stack" style={{ gap: 10 }}>
          <strong>{qi + 1}.</strong>
          <QFigure image={q.image} />
          <div className="field" style={{ margin: 0 }}>
            <label htmlFor={`we-${qi}-q`}>{t('worksheets.editQuestionEn')}</label>
            <textarea id={`we-${qi}-q`} dir="ltr" rows={2} maxLength={300} value={q.text} onChange={(e) => patch(qi, { text: e.target.value })} />
          </div>
          <div className="field" style={{ margin: 0 }}>
            <label htmlFor={`we-${qi}-q-ar`}>{t('worksheets.editQuestionAr')}</label>
            <textarea id={`we-${qi}-q-ar`} dir="rtl" rows={2} maxLength={300} value={q.textAr} onChange={(e) => patch(qi, { textAr: e.target.value })} />
          </div>
          <div className="stack" style={{ gap: 8 }}>
            {q.choices.map((_, ci) => (
              <div key={ci} className={`ws-edit-choice${q.correctIndex === ci ? ' is-correct' : ''}`}>
                <label className="ws-edit-radio" title={t('worksheets.editMarkCorrect')}>
                  <input type="radio" name={`correct-${q.id}`} checked={q.correctIndex === ci} onChange={() => patch(qi, { correctIndex: ci })} aria-label={t('worksheets.editMarkCorrect')} />
                  <span aria-hidden className="ws-choice-label">{choiceLabel(ci, lang)}</span>
                </label>
                <input
                  dir="ltr"
                  maxLength={120}
                  value={q.choices[ci]}
                  placeholder={t('worksheets.editChoiceEn', { n: ci + 1 })}
                  aria-label={t('worksheets.editChoiceEn', { n: ci + 1 })}
                  onChange={(e) => setChoice(qi, ci, 'choices', e.target.value)}
                />
                <input
                  dir="rtl"
                  maxLength={120}
                  value={q.choicesAr[ci]}
                  placeholder={t('worksheets.editChoiceAr', { n: ci + 1 })}
                  aria-label={t('worksheets.editChoiceAr', { n: ci + 1 })}
                  onChange={(e) => setChoice(qi, ci, 'choicesAr', e.target.value)}
                />
              </div>
            ))}
          </div>
          <div className="field" style={{ margin: 0 }}>
            <label htmlFor={`we-${qi}-why`}>{t('worksheets.editExplanationEn')}</label>
            <input id={`we-${qi}-why`} dir="ltr" maxLength={500} value={q.explanation} onChange={(e) => patch(qi, { explanation: e.target.value })} />
          </div>
          <div className="field" style={{ margin: 0 }}>
            <label htmlFor={`we-${qi}-why-ar`}>{t('worksheets.editExplanationAr')}</label>
            <input id={`we-${qi}-why-ar`} dir="rtl" maxLength={500} value={q.explanationAr} onChange={(e) => patch(qi, { explanationAr: e.target.value })} />
          </div>
        </li>
      ))}
    </ol>
  );
}
