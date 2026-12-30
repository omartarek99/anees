import { useLanguage } from '../lib/language-context';
import { LegalPageShell, LegalSection } from '../components/LegalPageShell';

const EFFECTIVE_DATE = '30 December 2026';
const EFFECTIVE_DATE_AR = '٣٠ ديسمبر ٢٠٢٦';

const CONTENT = {
  en: [
    {
      heading: "1. Who We Are",
      body: [
        "Anees (anees-qa.site) is a bilingual learning platform for students in Qatar: short video lessons from teachers, a quiz after each one, worksheets and an adventure map. It is run by the Anees team, who are responsible for the information described here. You can reach us at info@anees-qa.site.",
        "This policy explains what information Anees collects, why, who helps us handle it, and the choices you and your parent or guardian have.",
      ],
    },
    {
      heading: "2. Information We Collect",
      body: [
        "Account details given at sign-up: username, email address, password, display name, avatar (or a profile photo, if you upload one), account type (student or teacher), school name, grade (students) and subject taught (teachers). For a student account, the email address is a parent's or guardian's. Email addresses are stored encrypted. Passwords are never stored in plain text: they are handled by our sign-in provider, Google Firebase Authentication, or kept only as a one-way hash.",
        "For teachers: a photo or PDF of their teaching certificate or licence, kept in private storage and seen only by the Anees team, to confirm that the account belongs to a teacher.",
        "What you do in Anees: lesson, quiz and map progress, points and rank, worksheet attempts, friends, your 3D character, the certificates you receive and, for teachers, the lesson videos and questions they post.",
        "When a worksheet is made from a lesson, the lesson's name or description, with the subject and grade, is sent to Google Gemini, an AI service, to write the practice questions. Nothing that identifies you is sent with it.",
        "We do not collect payment details, precise location or contacts.",
      ],
    },
    {
      heading: "3. How We Use Information",
      body: [
        "Only to run Anees: to sign you in, save your progress, show your points and rank, run the leaderboard and friends list, give certificates, and send account emails (sign-up and password-reset codes, certificates).",
        "We do not show ads, do not build profiles of you for marketing, and never sell or rent your information.",
      ],
    },
    {
      heading: "4. What Other Users See",
      body: [
        "Your display name, avatar, points and rank can be seen by other users, for example on the leaderboard and in friends lists. A teacher's school and subject appear on their profile, so students know who made a lesson.",
        "Email addresses are never shown to other users, and a student's school is not shown on their profile.",
      ],
    },
    {
      heading: "5. Children and Parental Consent",
      body: [
        "Anees is made for school students, most of whom are children. A student's account is created with a parent's or guardian's email address. We send the parent a code, and the account starts only once that code is entered: giving the code to the child, or entering it, is the parent's agreement to the account and to this policy. When a student signs up with a Google account, a parent or guardian must confirm their agreement during sign-up.",
        "A parent or guardian can ask at any time to see, correct or delete their child's information by writing to info@anees-qa.site. There is no need to go through a teacher or a school.",
        "Anees shows no ads and has no public messaging between students.",
      ],
    },
    {
      heading: "6. Service Providers",
      body: [
        "Anees relies on a few providers to run: Google Firebase Authentication (sign-in), Supabase (storage for lesson videos, profile photos, teacher certificates and backups of the database), Google Gemini (practice questions), Resend (account emails), and Vercel and Render (which host the website and its server). They handle information only to provide their service to Anees, and some of them store or process it outside Qatar.",
        "The site's fonts and pictures are served by Anees itself, and the site has no advertising or tracking scripts.",
      ],
    },
    {
      heading: "7. Cookies and Local Storage",
      body: [
        "Anees uses one cookie: a session cookie that keeps you signed in. It is strictly necessary, and page scripts cannot read it. If you accept the cookie notice, Anees also counts which pages are visited, anonymously and without a cookie; if you decline, nothing is counted. Your language, theme and cookie-notice choices are saved on your own device only. See the Cookie Policy for details.",
      ],
    },
    {
      heading: "8. Keeping and Deleting Information",
      body: [
        "Information is kept for as long as the account exists. To get a copy of it, correct it, or delete the account and its information, write to info@anees-qa.site from the account's email address (for a student account, that is the parent's). We will confirm once it is done.",
      ],
    },
    {
      heading: "9. Security",
      body: [
        "Passwords are hashed and email addresses encrypted, sessions use httpOnly cookies, everything sent to the server is checked there, and every username and display name is filtered for inappropriate words and attempts to share contact details.",
      ],
    },
    {
      heading: "10. Changes to This Policy",
      body: [
        "If this policy changes, the \"last updated\" date at the top of this page changes too.",
      ],
    },
    {
      heading: "11. Contact",
      body: [
        "Questions about this policy or your information? Write to info@anees-qa.site.",
      ],
    },
  ],
  ar: [
    {
      heading: "١. من نحن",
      body: [
        "أنيس (anees-qa.site) منصة تعليمية بالعربية والإنجليزية لطلاب قطر: دروس فيديو قصيرة من معلمين، واختبار بعد كل درس، وأوراق عمل، وخريطة مغامرات. يدير المنصةَ فريقُ أنيس، وهو المسؤول عن المعلومات الموضّحة هنا. يمكنك مراسلتنا على info@anees-qa.site.",
        "توضّح هذه السياسة ما المعلومات التي يجمعها أنيس، ولماذا، ومن يساعدنا في التعامل معها، والخيارات المتاحة لك ولولي أمرك.",
      ],
    },
    {
      heading: "٢. المعلومات التي نجمعها",
      body: [
        "بيانات الحساب عند التسجيل: اسم المستخدم، والبريد الإلكتروني، وكلمة المرور، والاسم الظاهر، والصورة الرمزية (أو صورة شخصية إن رفعتها)، ونوع الحساب (طالب أو معلم)، واسم المدرسة، والصف (للطلاب)، والمادة التي يدرّسها (للمعلمين). في حساب الطالب يكون البريد الإلكتروني بريدَ ولي الأمر. تُحفظ عناوين البريد الإلكتروني مشفّرة، ولا تُحفظ كلمات المرور كنص صريح أبدًا: تتولاها جهة تسجيل الدخول لدينا، Google Firebase Authentication، أو تُحفظ كبصمة تشفير أحادية الاتجاه فقط.",
        "للمعلمين: صورة أو ملف PDF لشهادة التدريس أو الرخصة، تُحفظ في تخزين خاص ولا يطّلع عليها إلا فريق أنيس، للتأكد من أن الحساب لمعلم.",
        "ما تفعله في أنيس: تقدّمك في الدروس والاختبارات والخريطة، ونقاطك ورتبتك، ومحاولات أوراق العمل، والأصدقاء، وشخصيتك ثلاثية الأبعاد، والشهادات التي تحصل عليها، وللمعلمين مقاطع الدروس والأسئلة التي ينشرونها.",
        "عند إنشاء ورقة عمل من درس، يُرسل اسم الدرس أو وصفه مع المادة والصف إلى Google Gemini، وهي خدمة ذكاء اصطناعي، لكتابة الأسئلة التدريبية. ولا يُرسل معه أي شيء يحدّد هويتك.",
        "لا نجمع بيانات الدفع ولا الموقع الدقيق ولا جهات الاتصال.",
      ],
    },
    {
      heading: "٣. كيف نستخدم المعلومات",
      body: [
        "لتشغيل أنيس فقط: لتسجيل دخولك، وحفظ تقدّمك، وعرض نقاطك ورتبتك، وتشغيل لوحة المتصدرين وقائمة الأصدقاء، ومنح الشهادات، وإرسال رسائل الحساب (رموز التسجيل وإعادة تعيين كلمة المرور، والشهادات).",
        "لا نعرض إعلانات، ولا ننشئ عنك ملفات لأغراض تسويقية، ولا نبيع معلوماتك أو نؤجّرها أبدًا.",
      ],
    },
    {
      heading: "٤. ما يراه المستخدمون الآخرون",
      body: [
        "يمكن للمستخدمين الآخرين رؤية اسمك الظاهر وصورتك الرمزية ونقاطك ورتبتك، مثلًا في لوحة المتصدرين وقوائم الأصدقاء. وتظهر مدرسة المعلم ومادته في ملفه ليعرف الطلاب من أعدّ الدرس.",
        "لا تظهر عناوين البريد الإلكتروني لأي مستخدم آخر أبدًا، ولا تظهر مدرسة الطالب في ملفه.",
      ],
    },
    {
      heading: "٥. الأطفال وموافقة ولي الأمر",
      body: [
        "صُمّم أنيس لطلاب المدارس، ومعظمهم أطفال. يُنشأ حساب الطالب بالبريد الإلكتروني لولي أمره، فنرسل إلى ولي الأمر رمزًا، ولا يبدأ الحساب إلا بعد إدخال هذا الرمز: إعطاء الرمز للطفل أو إدخاله هو موافقة ولي الأمر على الحساب وعلى هذه السياسة. وعند تسجيل الطالب بحساب Google، يجب أن يؤكّد ولي الأمر موافقته أثناء التسجيل.",
        "يحق لولي الأمر في أي وقت أن يطلب الاطلاع على معلومات طفله أو تصحيحها أو حذفها بمراسلتنا على info@anees-qa.site، دون الحاجة إلى المرور عبر معلم أو مدرسة.",
        "لا يعرض أنيس إعلانات، ولا توجد فيه مراسلة عامة بين الطلاب.",
      ],
    },
    {
      heading: "٦. مزوّدو الخدمات",
      body: [
        "يعتمد أنيس في عمله على عدد من المزوّدين: Google Firebase Authentication (تسجيل الدخول)، وSupabase (تخزين مقاطع الدروس والصور الشخصية وشهادات المعلمين والنسخ الاحتياطية لقاعدة البيانات)، وGoogle Gemini (الأسئلة التدريبية)، وResend (رسائل الحساب)، وVercel وRender (استضافة الموقع وخادمه). يتعاملون مع المعلومات فقط لتقديم خدمتهم لأنيس، وبعضهم يخزّنها أو يعالجها خارج قطر.",
        "تُقدَّم خطوط الموقع وصوره من أنيس نفسه، ولا يحتوي الموقع على أي إعلانات أو أدوات تتبّع.",
      ],
    },
    {
      heading: "٧. ملفات تعريف الارتباط والتخزين المحلي",
      body: [
        "يستخدم أنيس ملف تعريف ارتباط واحدًا: ملف جلسة يبقيك مسجّلًا للدخول، وهو ضروري ولا تستطيع برامج الصفحة قراءته. وإذا وافقت على إشعار ملفات تعريف الارتباط، يُحصي أنيس أيضًا الصفحات التي تُزار دون معرفة هويتك ودون أي ملف تعريف ارتباط؛ وإذا رفضت فلن يُحصى شيء. ويُحفظ اختيارك للغة والمظهر وإشعار ملفات تعريف الارتباط على جهازك فقط. راجع سياسة ملفات تعريف الارتباط للتفاصيل.",
      ],
    },
    {
      heading: "٨. الاحتفاظ بالمعلومات وحذفها",
      body: [
        "تُحفظ المعلومات ما دام الحساب موجودًا. للحصول على نسخة منها أو تصحيحها أو حذف الحساب ومعلوماته، راسلنا على info@anees-qa.site من البريد الإلكتروني للحساب (وهو في حساب الطالب بريد ولي الأمر)، وسنؤكّد لك عند إتمام الطلب.",
      ],
    },
    {
      heading: "٩. الأمان",
      body: [
        "كلمات المرور محفوظة كبصمات تشفير وعناوين البريد الإلكتروني مشفّرة، وتستخدم الجلسات ملفات تعريف ارتباط httpOnly، ويُتحقّق على الخادم من كل ما يُرسل إليه، ويمر كل اسم مستخدم واسم ظاهر عبر فلتر يمنع الألفاظ غير اللائقة ومحاولات مشاركة معلومات التواصل.",
      ],
    },
    {
      heading: "١٠. التغييرات على هذه السياسة",
      body: [
        "إذا تغيّرت هذه السياسة، يتغيّر تاريخ \"آخر تحديث\" أعلى هذه الصفحة.",
      ],
    },
    {
      heading: "١١. التواصل",
      body: [
        "لديك أسئلة حول هذه السياسة أو معلوماتك؟ راسلنا على info@anees-qa.site.",
      ],
    },
  ],
};

export function PrivacyPolicyPage() {
  const { t, lang } = useLanguage();
  return (
    <LegalPageShell title={t('legal.privacy')} lastUpdated={lang === 'ar' ? EFFECTIVE_DATE_AR : EFFECTIVE_DATE}>
      {CONTENT[lang].map((s) => (
        <LegalSection key={s.heading} heading={s.heading} body={s.body} />
      ))}
    </LegalPageShell>
  );
}
