import { useLanguage } from '../lib/language-context';
import { LegalPageShell, LegalSection } from '../components/LegalPageShell';
import { ConductRules } from '../components/ConductRules';

const EFFECTIVE_DATE = '30 December 2026';
const EFFECTIVE_DATE_AR = '٣٠ ديسمبر ٢٠٢٦';

const CONTENT = {
  en: [
    {
      heading: '1. Acceptance of Terms',
      body: ['By creating an account or using Anees, you agree to these Terms and to our Privacy Policy. If you are a child, your parent or guardian agrees for you: a student account starts only once a parent or guardian has given their consent (see the Privacy Policy).'],
    },
    {
      heading: '2. Who Can Use Anees',
      body: [
        'Anees is made for school students in Qatar and their teachers. Sign-up asks for an account type (student or teacher); students also choose their grade, and a student account needs a parent\'s or guardian\'s email address.',
        'Teacher accounts are checked by the Anees team before they can post lessons or send worksheets.',
      ],
    },
    {
      heading: '3. Your Account',
      body: [
        'You are responsible for keeping your password private. Use a real, appropriate username and display name — both are checked by an automatic content filter and inappropriate ones will be rejected.',
        'Accounts are for individual use — do not share your login with others.',
      ],
    },
    {
      heading: '4. Acceptable Use',
      body: [
        'Do not attempt to bypass the content filter, impersonate another person, share personal contact information through the app, or attempt to access another student\'s account or a teacher-only feature.',
        'Teachers who upload lesson videos are responsible for the content being appropriate for the intended student audience.',
      ],
    },
    {
      heading: '5. Educational Content',
      body: [
        'Lessons and quizzes are written to be accurate, but Anees is a learning tool, not a substitute for a teacher or an official curriculum. Some parts of Anees are still being built and may change.',
      ],
    },
    {
      heading: '6. Intellectual Property',
      body: [
        'The Anees name, logo, design, features, source code, videos, pictures, and lesson, quiz and worksheet content belong to its developer and are protected by copyright. All rights are reserved.',
        'You may use the app for your own learning. Without written permission you may not copy, reproduce, republish or sell any part of Anees, build a similar service from its design, features or content, or scrape, bulk-download or automatically collect its questions, answers, videos or other content.',
        'Breaking these rules can lead to the suspension of your account and to legal action.',
      ],
    },
    {
      heading: '7. No Warranty',
      body: [
        'Anees is provided "as is" and "as available". We work to keep it running and accurate, but we cannot guarantee that it will always be available or free of errors.',
      ],
    },
    {
      heading: '8. Changes',
      body: ['These Terms may change as the app changes; the "last updated" date above will reflect that.'],
    },
    {
      heading: '9. Contact',
      body: ['Questions about these Terms? Write to info@anees-qa.site.'],
    },
  ],
  ar: [
    {
      heading: '١. الموافقة على الشروط',
      body: ['بإنشاء حساب أو استخدام أنيس، فإنك توافق على هذه الشروط وعلى سياسة الخصوصية. وإن كنت طفلًا فإن ولي أمرك يوافق نيابةً عنك: لا يبدأ حساب الطالب إلا بعد موافقة ولي الأمر (راجع سياسة الخصوصية).'],
    },
    {
      heading: '٢. من يمكنه استخدام أنيس',
      body: [
        'صُمّم أنيس لطلاب المدارس في قطر ومعلميهم. يطلب التسجيل اختيار نوع الحساب (طالب أو معلم)؛ ويختار الطلاب صفهم الدراسي أيضًا، ويحتاج حساب الطالب إلى البريد الإلكتروني لولي أمره.',
        'يراجع فريق أنيس حسابات المعلمين قبل أن يتمكّنوا من نشر الدروس أو إرسال أوراق العمل.',
      ],
    },
    {
      heading: '٣. حسابك',
      body: [
        'أنت مسؤول عن الحفاظ على سرية كلمة مرورك. استخدم اسم مستخدم واسمًا ظاهرًا حقيقيين ومناسبين — يتم فحص كليهما تلقائيًا وسيُرفض أي منهما غير لائق.',
        'الحسابات للاستخدام الفردي — لا تشارك بيانات دخولك مع أحد.',
      ],
    },
    {
      heading: '٤. الاستخدام المقبول',
      body: [
        'لا تحاول تجاوز فلتر المحتوى، أو انتحال شخصية شخص آخر، أو مشاركة معلومات تواصل شخصية عبر التطبيق، أو محاولة الوصول لحساب طالب آخر أو ميزة مخصصة للمعلمين فقط.',
        'المعلمون الذين يرفعون مقاطع دروس مسؤولون عن ملاءمة المحتوى للطلاب المستهدفين.',
      ],
    },
    {
      heading: '٥. المحتوى التعليمي',
      body: [
        'محتوى الدروس والاختبارات مكتوب ليكون دقيقًا، لكن أنيس أداة تعليمية وليس بديلًا عن معلم أو منهج رسمي. بعض أجزاء أنيس ما زالت قيد البناء وقد تتغيّر.',
      ],
    },
    {
      heading: '٦. الملكية الفكرية',
      body: [
        'اسم أنيس وشعاره وتصميمه وميزاته وشيفرته البرمجية وفيديوهاته وصوره ومحتوى الدروس والاختبارات وأوراق العمل مملوكة لمطوّره ومحمية بحقوق النشر. جميع الحقوق محفوظة.',
        'يمكنك استخدام التطبيق لتعلّمك الخاص. ولا يجوز دون إذن كتابي نسخ أي جزء من أنيس أو إعادة نشره أو بيعه، ولا بناء خدمة مشابهة اعتمادًا على تصميمه أو ميزاته أو محتواه، ولا سحب أسئلته وإجاباته وفيديوهاته ومحتواه الآخر أو تحميله بالجملة أو جمعه آليًا.',
        'مخالفة هذه القواعد قد تؤدي إلى إيقاف حسابك وإلى إجراءات قانونية.',
      ],
    },
    {
      heading: '٧. عدم وجود ضمان',
      body: [
        'يُقدَّم أنيس "كما هو" و"حسب توفّره". نعمل على أن يبقى متاحًا ودقيقًا، لكن لا يمكننا ضمان توفّره دائمًا أو خلوّه من الأخطاء.',
      ],
    },
    {
      heading: '٨. التغييرات',
      body: ['قد تتغير هذه الشروط مع تطوّر التطبيق؛ وسيعكس تاريخ "آخر تحديث" أعلاه ذلك.'],
    },
    {
      heading: '٩. التواصل',
      body: ['لديك أسئلة حول هذه الشروط؟ راسلنا على info@anees-qa.site.'],
    },
  ],
};

export function TermsPage() {
  const { t, lang } = useLanguage();
  return (
    <LegalPageShell title={t('legal.terms')} lastUpdated={lang === 'ar' ? EFFECTIVE_DATE_AR : EFFECTIVE_DATE}>
      {CONTENT[lang].map((s) => (
        <LegalSection key={s.heading} heading={s.heading} body={s.body} />
      ))}
      <ConductRules />
    </LegalPageShell>
  );
}
